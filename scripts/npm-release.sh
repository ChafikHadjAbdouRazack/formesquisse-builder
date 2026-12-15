#!/usr/bin/env bash
set -euo pipefail

fail() { echo "::error::$*" >&2; exit 1; }

name=$(node -p "require('./packages/builder/package.json').name")
version=$(node -p "require('./packages/builder/package.json').version")
tag="v$version"
file="$name-$version.tgz"
registry=https://registry.npmjs.org/

check_version() {
  local versions
  versions=$(npm view "$name" versions --json --registry="$registry")
  jq -e 'type == "array" and all(.[]; type == "string")' <<< "$versions" >/dev/null ||
    fail "Réponse inattendue du registre npm."
  if jq -e --arg version "$version" 'index($version) != null' <<< "$versions" >/dev/null; then
    if [[ "$1" == ci ]]; then
      echo "$name@$version déjà publiée. Simulation ignorée." >> "$GITHUB_STEP_SUMMARY"
      exit 0
    fi
    fail "Version $name@$version déjà publiée."
  fi
}

check_release() {
  if [[ "$GITHUB_REF" != refs/heads/main && "$GITHUB_REF" != "refs/tags/$tag" ]]; then
    fail "Lancez Publication npm depuis main ou le tag $tag."
  fi
  [[ "$(git rev-parse HEAD)" == "$GITHUB_SHA" && "$(git rev-parse refs/remotes/origin/main)" == "$GITHUB_SHA" ]] ||
    fail "Le commit sélectionné ne correspond plus à la tête de main."
  if git show-ref --verify --quiet "refs/tags/$tag"; then
    [[ "$(git rev-parse "refs/tags/$tag^{commit}")" == "$GITHUB_SHA" ]] ||
      fail "Le tag $tag existe sur un autre commit. Aucun tag ne sera déplacé."
  elif [[ "$GITHUB_REF" != refs/heads/main ]]; then
    fail "Le tag sélectionné n’existe plus."
  fi
  check_version release
}

case "$1" in
  check)
    check_release
    printf 'fichier=%s\ntag=%s\n' "$file" "$tag" >> "$GITHUB_OUTPUT"
    ;;
  ci|simulate)
    if [[ "$1" == ci ]]; then check_version ci; fi
    archive="./dist/npm/$file"
    npm publish "$archive" --registry="$registry" --access public --ignore-scripts --dry-run
    digest=$(shasum -a 256 "$archive" | cut -d ' ' -f 1)
    printf 'sha256=%s\n' "$digest" >> "$GITHUB_OUTPUT"
    printf '### Simulation de %s@%s\n\n- Tag cible `%s`\n- Commit `%s`\n- SHA-256 `%s`\n' \
      "$name" "$version" "$tag" "$GITHUB_SHA" "$digest" >> "$GITHUB_STEP_SUMMARY"
    ;;
  tag)
    [[ "${PUBLISH:-}" == true && "$GITHUB_EVENT_NAME" == workflow_dispatch ]] ||
      fail "La création du tag nécessite une publication explicitement demandée."
    check_release
    [[ "$(git ls-remote --exit-code origin refs/heads/main | cut -f1)" == "$GITHUB_SHA" ]] ||
      fail "La tête de main a changé avant la création du tag."
    if git show-ref --verify --quiet "refs/tags/$tag"; then
      echo "Tag $tag déjà présent sur $GITHUB_SHA."
    else
      git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
        tag -a "$tag" "$GITHUB_SHA" -m "$name $version"
      git push origin "refs/tags/$tag"
    fi
    ;;
  *) fail "Commande attendue : ci, check, simulate ou tag." ;;
esac
