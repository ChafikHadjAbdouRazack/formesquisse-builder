#!/usr/bin/env bash
# Exécution par le propriétaire depuis le dépôt, avec GitHub CLI.
set -euo pipefail
repo=${1:?Indiquez le dépôt cible sous la forme propriétaire/nom.}
[[ "$(gh repo view --json nameWithOwner --jq .nameWithOwner)" == "$repo" ]] || {
  echo "Dépôt attendu : $repo" >&2
  exit 1
}
api="repos/$repo"
visibility=$(gh api "$api" --jq .visibility)
if [[ "$visibility" == public ]]; then
  gh api --method PUT "$api/private-vulnerability-reporting"
  gh api "$api/private-vulnerability-reporting" | jq -e '.enabled == true' >/dev/null
  echo "Signalement privé activé."
else
  echo "Dépôt privé. Le signalement privé doit être activé sur le dépôt public séparé."
fi

# Créer uniquement les règles absentes. Ne jamais remplacer une règle personnalisée.
ensure_ruleset() {
  local spec name existing
  spec=$(cat)
  name=$(jq -r .name <<< "$spec")
  existing=$(gh api --paginate "$api/rulesets?per_page=100" | jq -r --arg name "$name" '.[] | select(.name == $name) | .id')
  if [[ -n "$existing" ]]; then
    echo "$name existe déjà. Vérifiez ses paramètres dans Settings → Rules → Rulesets."
  else
    gh api --method POST "$api/rulesets" --input - --jq '[.name, .enforcement] | @tsv' <<< "$spec"
  fi
}

ensure_ruleset <<'JSON'
{
  "name": "Formesquisse main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
      "required_approving_review_count": 0,
      "dismiss_stale_reviews_on_push": false,
      "require_code_owner_review": false,
      "require_last_push_approval": false,
      "required_review_thread_resolution": true
    } },
    { "type": "required_status_checks", "parameters": {
      "strict_required_status_checks_policy": true,
      "required_status_checks": [{ "context": "Installation, types et compilation", "integration_id": 15368 }]
    } }
  ]
}
JSON

ensure_ruleset <<'JSON'
{
  "name": "Formesquisse versions",
  "target": "tag",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/tags/v*"], "exclude": [] } },
  "rules": [{ "type": "deletion" }, { "type": "update" }]
}
JSON
