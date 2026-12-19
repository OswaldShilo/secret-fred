# Shared helpers for the deploy scripts. Source it: . "$(dirname "$0")/lib.sh"
# Works in Git Bash on Windows and on Linux (GitHub Actions). Needs: aws (v2), node, npm, tar, curl.
set -euo pipefail
# Git Bash rewrites arguments that look like /paths (SSM parameter names, CloudFront paths) into C:\ paths.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
REGION="${AWS_REGION:-ap-south-1}"
API_STACK="${API_STACK:-secret-fredrick}"
WEB_STACK="${WEB_STACK:-secret-fredrick-web}"
# Relative on purpose: on Windows, aws.exe cannot read Git Bash paths like /d/... (scripts run from $ROOT).
TMPD=".deploy"
mkdir -p "$TMPD"

log() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
die() { printf '\033[1;31mError: %s\033[0m\n' "$*" >&2; exit 1; }

# stack_output <stack> <OutputKey>
stack_output() {
  local v
  v=$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$1" \
    --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text 2>/dev/null) || return 1
  [ -n "$v" ] && [ "$v" != "None" ] || return 1
  printf '%s' "$v"
}

# stack_param <stack> <ParameterKey>
stack_param() {
  aws cloudformation describe-stacks --region "$REGION" --stack-name "$1" \
    --query "Stacks[0].Parameters[?ParameterKey=='$2'].ParameterValue" --output text
}

# ssm_run <instance-id> <comment> <script file> [args...]
# Runs the script as root on the instance through SSM Run Command (AWS-RunShellScript), waits, prints
# its output and fails if it failed. The script travels inline, so there's nothing to install on the box.
ssm_run() {
  local instance="$1" comment="$2" file="$3"
  shift 3
  node -e '
    const fs = require("fs");
    const [file, out, ...args] = process.argv.slice(1);
    const q = (s) => "\x27" + String(s).replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
    const body = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    fs.writeFileSync(out, JSON.stringify({ commands: ["set -- " + args.map(q).join(" "), body], executionTimeout: ["600"] }));
  ' "$file" "$TMPD/ssm-params.json" "$@"
  local cid status
  cid=$(aws ssm send-command --region "$REGION" --instance-ids "$instance" --document-name AWS-RunShellScript \
    --comment "$comment" --parameters "file://.deploy/ssm-params.json" --query Command.CommandId --output text)
  echo "SSM command $cid on $instance"
  for _ in $(seq 1 120); do
    status=$(aws ssm get-command-invocation --region "$REGION" --command-id "$cid" --instance-id "$instance" \
      --query Status --output text 2>/dev/null || echo Pending)
    case "$status" in Pending | InProgress | Delayed) sleep 3 ;; *) break ;; esac
  done
  aws ssm get-command-invocation --region "$REGION" --command-id "$cid" --instance-id "$instance" \
    --query '[StandardOutputContent, StandardErrorContent]' --output text | sed 's/^/    /'
  [ "$status" = "Success" ] || die "SSM command ended with status $status"
}

# The SAM CLI may live in a Python venv rather than on PATH.
sam_cli() {
  if [ -n "${SAM:-}" ]; then "$SAM" "$@"
  elif command -v sam >/dev/null 2>&1; then sam "$@"
  elif [ -x "$HOME/.sv/Scripts/sam.exe" ]; then "$HOME/.sv/Scripts/sam.exe" "$@"
  else die "SAM CLI not found. Install it or set SAM=/path/to/sam"; fi
}

# guarded_execute <stack> <change set name or ARN> <wait: stack-update-complete | stack-create-complete>
# Every web-stack change goes through a change set. It is reviewed by scripts/changeset-guard.mjs and
# executed only if nothing would be replaced or deleted (a stack update once replaced the EC2 instance
# because the AMI moved). Blocked change sets are deleted unexecuted. ALLOW_REPLACEMENT=1 overrides,
# and is only for after the owner has agreed to the replacement.
guarded_execute() {
  local stack=$1 cs=$2 wait=$3 reason rc=0
  if ! aws cloudformation wait change-set-create-complete --region "$REGION" --stack-name "$stack" --change-set-name "$cs" 2>/dev/null; then
    reason=$(aws cloudformation describe-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$cs" --query StatusReason --output text)
    aws cloudformation delete-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$cs" >/dev/null 2>&1 || true
    case "$reason" in
      *"didn't contain changes"* | *"No updates are to be performed"*) echo "  no changes to $stack"; return 0 ;;
      *) die "the change set for $stack failed: $reason" ;;
    esac
  fi
  aws cloudformation describe-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$cs" --output json >"$TMPD/changeset.json"
  echo "  change set for $stack:"
  node scripts/changeset-guard.mjs "$TMPD/changeset.json" || rc=$?
  if [ "$rc" -eq 3 ] && [ "${ALLOW_REPLACEMENT:-}" = 1 ]; then
    echo "  ALLOW_REPLACEMENT=1: going ahead with the replacement/deletion listed above"
  elif [ "$rc" -ne 0 ]; then
    aws cloudformation delete-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$cs" >/dev/null 2>&1 || true
    die "stack update for $stack aborted by the change-set guard (nothing changed; the change set was deleted)"
  fi
  aws cloudformation execute-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$cs"
  aws cloudformation wait "$wait" --region "$REGION" --stack-name "$stack"
}
