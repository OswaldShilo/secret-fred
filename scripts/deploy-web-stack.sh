#!/usr/bin/env bash
# Create or update the web hosting stack (infra/web.yaml -> "secret-fredrick-web"): EC2 + Nginx,
# Elastic IP, CloudFront, artifact bucket. Run it once before the first scripts/deploy-web.sh, and
# again whenever infra/web.yaml changes. Updates go through a change set that scripts/changeset-guard.mjs reviews:
# it aborts if any resource would be replaced or deleted (ALLOW_REPLACEMENT=1 only after the owner agrees).
#   bash scripts/deploy-web-stack.sh
#   DOMAIN=fredrick.example.com CERT_ARN=arn:aws:acm:us-east-1:...:certificate/... bash scripts/deploy-web-stack.sh
. "$(dirname "$0")/lib.sh"

node scripts/check-nginx-sync.mjs

API_URL=$(stack_output "$API_STACK" ApiUrl) || die "deploy the backend stack $API_STACK first"
VPC=$(aws ec2 describe-vpcs --region "$REGION" --filters Name=isDefault,Values=true --query 'Vpcs[0].VpcId' --output text)
[ "$VPC" != "None" ] || die "no default VPC in $REGION (create one: aws ec2 create-default-vpc --region $REGION)"
PL=$(aws ec2 describe-managed-prefix-lists --region "$REGION" \
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing \
  --query 'PrefixLists[0].PrefixListId' --output text)
[ "$PL" != "None" ] || die "CloudFront origin-facing prefix list not found in $REGION"

PARAMS=("ApiUrl=$API_URL" "VpcId=$VPC" "CloudFrontPrefixListId=$PL")
# Keep the CSP script hashes in step with the current build if there is one (deploy-web.sh also does this).
if [ -d web/dist ]; then PARAMS+=("ScriptHashes=$(node scripts/csp-hashes.mjs web/dist)"); fi
if [ -n "${DOMAIN:-}" ]; then
  [ -n "${CERT_ARN:-}" ] || die "DOMAIN needs CERT_ARN (an ACM certificate in us-east-1)"
  PARAMS+=("DomainName=$DOMAIN" "CertificateArn=$CERT_ARN")
fi

ROLE_ARGS=()
if [ -n "${CFN_ROLE_ARN:-}" ]; then ROLE_ARGS=(--role-arn "$CFN_ROLE_ARN"); fi

if aws cloudformation describe-stacks --region "$REGION" --stack-name "$WEB_STACK" >/dev/null 2>&1; then
  WAIT=stack-update-complete
else
  WAIT=stack-create-complete
fi
log "Change set for $WEB_STACK (first run: about 5 min for EC2, then CloudFront)"
# --no-execute-changeset: nothing changes until the guard has read the change set and found no
# replacement or deletion (the EC2 instance is never replaced without the owner's OK).
OUT=$(aws cloudformation deploy --region "$REGION" --stack-name "$WEB_STACK" --template-file infra/web.yaml \
  --capabilities CAPABILITY_IAM --tags project=secret-fredrick --no-fail-on-empty-changeset --no-execute-changeset \
  "${ROLE_ARGS[@]}" --parameter-overrides "${PARAMS[@]}" 2>&1) || die "$OUT"
CS=$(grep -oE 'arn:aws:cloudformation:[^ ]+:changeSet/[^ ]+' <<<"$OUT" | head -1 || true)
if [ -z "$CS" ]; then
  echo "$OUT" | tail -2 # "No changes to deploy"
else
  guarded_execute "$WEB_STACK" "$CS" "$WAIT"
fi

aws cloudformation describe-stacks --region "$REGION" --stack-name "$WEB_STACK" \
  --query 'Stacks[0].Outputs[].[OutputKey,OutputValue]' --output table
