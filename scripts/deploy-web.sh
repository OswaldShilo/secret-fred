#!/usr/bin/env bash
# Build the site and ship it to the EC2 origin behind CloudFront. No SSH: S3 artifact + SSM Run Command.
#   bash scripts/deploy-web.sh
# 1. .env.production from the stacks   2. npm run build   3. CSP hashes in step with the build
# 4. tar -> s3://<artifact bucket>/releases/<ts>/   5. SSM: unpack, switch "current", nginx -t, reload, keep 3
# 6. CloudFront invalidation   7. curl the site: 200 and the new release marker
. "$(dirname "$0")/lib.sh"

BUCKET=$(stack_output "$WEB_STACK" ArtifactBucket) || die "stack $WEB_STACK not found (run scripts/deploy-web-stack.sh)"
INSTANCE=$(stack_output "$WEB_STACK" InstanceId)
DIST=$(stack_output "$WEB_STACK" DistributionId)
SITE=$(stack_output "$WEB_STACK" SiteUrl)
TS=$(date -u +%Y%m%d%H%M%S)

log "Environment"
bash scripts/env-from-stacks.sh
node scripts/check-nginx-sync.mjs

log "Building web/dist"
npm run build -w web
printf '%s\n' "$TS" > web/dist/release.txt
# Never ship a build that talks to a local API or accepts unsigned local tokens.
if grep -rlq -e '127\.0\.0\.1:8787' -e 'localhost:8787' web/dist/_astro; then die "the build points at the local mock API"; fi

log "CSP script hashes"
HASHES=$(node scripts/csp-hashes.mjs web/dist)
CURRENT=$(stack_param "$WEB_STACK" ScriptHashes)
[ "$CURRENT" = "None" ] && CURRENT=""
if [ "$HASHES" != "$CURRENT" ]; then
  echo "inline scripts changed: updating the CloudFront CSP"
  # Every other parameter keeps its value; the template is the one already deployed.
  KEYS=$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$WEB_STACK" --query 'Stacks[0].Parameters[].ParameterKey' --output text)
  node -e '
    const [hashes, out, ...keys] = process.argv.slice(1);
    const p = keys.map((k) => (k === "ScriptHashes" ? { ParameterKey: k, ParameterValue: hashes } : { ParameterKey: k, UsePreviousValue: true }));
    require("fs").writeFileSync(out, JSON.stringify(p));
  ' "$HASHES" "$TMPD/web-params.json" $KEYS
  ROLE_ARGS=()
  if [ -n "${CFN_ROLE_ARN:-}" ]; then ROLE_ARGS=(--role-arn "$CFN_ROLE_ARN"); fi
  # A change set, not update-stack: the guard refuses it if anything (e.g. the EC2 instance) would be replaced.
  CS="csp-hashes-$(date -u +%Y%m%d%H%M%S)"
  aws cloudformation create-change-set --region "$REGION" --stack-name "$WEB_STACK" --change-set-name "$CS" \
    --change-set-type UPDATE --use-previous-template --capabilities CAPABILITY_IAM "${ROLE_ARGS[@]}" \
    --parameters file://.deploy/web-params.json >/dev/null
  guarded_execute "$WEB_STACK" "$CS" stack-update-complete
else
  echo "unchanged ($HASHES)"
fi

log "Uploading release $TS"
tar -C web/dist -czf "$TMPD/site.tgz" .
aws s3 cp .deploy/site.tgz "s3://$BUCKET/releases/$TS/site.tgz" --region "$REGION" --only-show-errors
aws s3 cp deploy/nginx.conf "s3://$BUCKET/releases/$TS/nginx.conf" --region "$REGION" --only-show-errors
echo "s3://$BUCKET/releases/$TS/ ($(du -h "$TMPD/site.tgz" | cut -f1))"

log "Switching the origin to $TS (SSM Run Command)"
ssm_run "$INSTANCE" "secret-fredrick web $TS" deploy/remote/release.sh "$BUCKET" "$TS" "$REGION"

log "CloudFront invalidation"
# HTML is never cached at the edge (CachingDisabled), and /_astro/* is content-hashed. "/*" (one path,
# wildcards must be last so "/*.html" is not valid) also refreshes fred3d.js and anything else unhashed.
aws cloudfront create-invalidation --distribution-id "$DIST" --paths '/*' --query 'Invalidation.[Id,Status]' --output text

log "Checking $SITE"
# no -o /dev/null: with path conversion off, Windows curl can't open it
CODE=$(curl -s -w '\n%{http_code}' "$SITE/" | tail -n 1)
[ "$CODE" = 200 ] || die "$SITE/ returned $CODE"
LIVE=$(curl -s "$SITE/release.txt?ts=$TS" | tr -d '\r\n')
[ "$LIVE" = "$TS" ] || die "$SITE is serving release '$LIVE', expected $TS"
echo "200 OK, release $LIVE is live at $SITE"
