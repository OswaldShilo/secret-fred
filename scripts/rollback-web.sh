#!/usr/bin/env bash
# Point the origin back at the previous release (the instance keeps the last 3).
#   bash scripts/rollback-web.sh                    # the release before the live one
#   bash scripts/rollback-web.sh 20261219143000     # a specific release
. "$(dirname "$0")/lib.sh"

INSTANCE=$(stack_output "$WEB_STACK" InstanceId) || die "stack $WEB_STACK not found"
DIST=$(stack_output "$WEB_STACK" DistributionId)
SITE=$(stack_output "$WEB_STACK" SiteUrl)

log "Rolling back"
ssm_run "$INSTANCE" "secret-fredrick web rollback" deploy/remote/rollback.sh "${1:-}"
aws cloudfront create-invalidation --distribution-id "$DIST" --paths '/*' --query 'Invalidation.[Id,Status]' --output text
# no -o /dev/null: with path conversion off, Windows curl can't open it
CODE=$(curl -s -w '\n%{http_code}' "$SITE/" | tail -n 1)
[ "$CODE" = 200 ] || die "$SITE/ returned $CODE"
echo "200 OK, live release: $(curl -s "$SITE/release.txt?rb=$(date +%s)")"
