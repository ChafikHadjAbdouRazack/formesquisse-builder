#!/usr/bin/env bash
# Isolated origin and fake registry. Never touch the project's refs or npm account.
set -euo pipefail
script="$PWD/scripts/npm-release.sh"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GITHUB_OUTPUT="$tmp/output" GITHUB_STEP_SUMMARY="$tmp/summary"
export GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main PUBLISH=false

npm() {
  case "$1" in
    view) echo "$REGISTRY_VERSIONS" ;;
    publish) [[ " $* " == *" --dry-run "* ]] ;;
    *) return 1 ;;
  esac
}
export -f npm
export REGISTRY_VERSIONS='["0.1.0"]'

expect_failure() {
  if bash "$script" "$1" >"$tmp/error" 2>&1; then
    echo "Expected rejection of $1" >&2
    exit 1
  fi
  grep -Fq "$2" "$tmp/error" || { cat "$tmp/error" >&2; exit 1; }
}

git init -q --bare --initial-branch=main "$tmp/origin"
git init -q --initial-branch=main "$tmp/work"
cd "$tmp/work"
git config user.name test
git config user.email test@example.com
git config commit.gpgsign false
git config tag.gpgsign false
git remote add origin "$tmp/origin"
mkdir -p packages/builder dist/npm
echo '{"name":"formesquisse-builder","version":"0.2.0"}' > packages/builder/package.json
git add packages/builder/package.json
git commit -qm initial
git push -q origin main
export GITHUB_SHA
GITHUB_SHA=$(git rev-parse HEAD)

bash "$script" check
grep -qx 'tag=v0.2.0' "$GITHUB_OUTPUT"
touch dist/npm/formesquisse-builder-0.2.0.tgz
bash "$script" simulate
grep -Eq '^sha256=[0-9a-f]{64}$' "$GITHUB_OUTPUT"
expect_failure tag 'publication explicitement demandée'
GITHUB_REF=refs/heads/other expect_failure check 'depuis main'
GITHUB_REF=refs/tags/v0.1.0 expect_failure check 'depuis main'
REGISTRY_VERSIONS='["0.2.0"]' expect_failure check 'déjà publiée'
REGISTRY_VERSIONS='{}' expect_failure ci 'Réponse inattendue'
REGISTRY_VERSIONS='["0.2.0"]' bash "$script" ci
grep -q 'Simulation ignorée' "$GITHUB_STEP_SUMMARY"
test -z "$(git ls-remote --tags origin)"

export PUBLISH=true
bash "$script" tag
original=$(git rev-parse refs/tags/v0.2.0)
test "$(git rev-parse 'refs/tags/v0.2.0^{commit}')" = "$GITHUB_SHA"
GITHUB_REF=refs/tags/v0.2.0 bash "$script" check
bash "$script" tag
test "$(git rev-parse refs/tags/v0.2.0)" = "$original"

git commit -qm next --allow-empty
GITHUB_SHA=$(git rev-parse HEAD)
expect_failure tag 'tête de main'
git push -q origin main
expect_failure tag 'autre commit'
test "$(git ls-remote origin refs/tags/v0.2.0 | cut -f1)" = "$original"
echo 'Contrôles de publication npm réussis.'
