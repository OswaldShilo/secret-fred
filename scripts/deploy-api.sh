#!/usr/bin/env bash
# Build and deploy the backend stack (infra/template.yaml, config in infra/samconfig.toml: Stage=prod),
# then refresh .env.production.
#   bash scripts/deploy-api.sh
#   CI=true bash scripts/deploy-api.sh     # no changeset prompt
. "$(dirname "$0")/lib.sh"

ARGS=(--no-fail-on-empty-changeset)
if [ "${CI:-}" = "true" ]; then ARGS+=(--no-confirm-changeset); fi
if [ -n "${CFN_ROLE_ARN:-}" ]; then ARGS+=(--role-arn "$CFN_ROLE_ARN"); fi

log "sam build"
(cd infra && sam_cli build)
log "sam deploy ($API_STACK)"
(cd infra && sam_cli deploy "${ARGS[@]}")

if stack_output "$WEB_STACK" SiteUrl >/dev/null; then
  bash scripts/env-from-stacks.sh
else
  echo "(web stack $WEB_STACK not deployed yet: skipping .env.production)"
fi
