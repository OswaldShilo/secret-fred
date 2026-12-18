#!/usr/bin/env bash
# Build the web app and ship web/dist to an EC2 instance running Nginx.
#   EC2_HOST=1.2.3.4 SSH_KEY=~/.ssh/key.pem bash deploy/deploy-ec2.sh            # deploy
#   EC2_HOST=1.2.3.4 SSH_KEY=~/.ssh/key.pem bash deploy/deploy-ec2.sh --setup    # first time: install Nginx + config
# Values can also come from .env in the repo root (EC2_HOST, EC2_USER, SSH_KEY).
# This script does not create the instance (Amazon Linux 2023, t4g.micro/t3.micro, ports 22/80/443 open).
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then set -a; . ./.env; set +a; fi
: "${EC2_HOST:?Set EC2_HOST to the public DNS name or IP of the instance}"
EC2_USER="${EC2_USER:-ec2-user}"
REMOTE_DIR=/var/www/secret-fredrick
SSH=(ssh -o StrictHostKeyChecking=accept-new)
if [ -n "${SSH_KEY:-}" ]; then SSH+=(-i "${SSH_KEY/#\~/$HOME}"); fi
TARGET="$EC2_USER@$EC2_HOST"

if [ "${1:-}" = "--setup" ]; then
  echo "==> First-time setup on $EC2_HOST"
  "${SSH[@]}" "$TARGET" "sudo dnf install -y nginx rsync && sudo systemctl enable --now nginx && sudo mkdir -p $REMOTE_DIR && sudo chown $EC2_USER $REMOTE_DIR"
  "${SSH[@]}" "$TARGET" "sudo tee /etc/nginx/conf.d/secret-fredrick.conf >/dev/null" < deploy/nginx.conf
  # conf.d/*.conf is included before the stock server block in nginx.conf, so this site answers on :80.
fi

echo "==> Building web/dist"
npm run build -w web

echo "==> Uploading to $TARGET:$REMOTE_DIR"
if command -v rsync >/dev/null 2>&1; then
  rsync -az --delete -e "${SSH[*]}" web/dist/ "$TARGET:$REMOTE_DIR/"
else
  # Git Bash on Windows has no rsync: stream a tarball instead.
  tar -C web/dist -czf - . | "${SSH[@]}" "$TARGET" "find $REMOTE_DIR -mindepth 1 -delete && tar -xzf - -C $REMOTE_DIR"
fi

if [ "${1:-}" = "--nginx" ]; then
  "${SSH[@]}" "$TARGET" "sudo tee /etc/nginx/conf.d/secret-fredrick.conf >/dev/null" < deploy/nginx.conf
fi

echo "==> Reloading Nginx"
"${SSH[@]}" "$TARGET" "sudo nginx -t && sudo systemctl reload nginx"
echo "Done: http://$EC2_HOST/  (add HTTPS: sudo certbot --nginx -d <your-domain>)"
