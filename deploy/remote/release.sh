# Runs as root on the EC2 origin through SSM Run Command (scripts/deploy-web.sh). Args: bucket ts region
# Unpacks releases/<ts>/site.tgz into /var/www/secret-fredrick/releases/<ts>, installs nginx.conf if it
# changed, switches the "current" symlink atomically, reloads Nginx and keeps the newest 3 releases.
set -euo pipefail
BUCKET="$1" TS="$2" REGION="$3"
BASE=/var/www/secret-fredrick
REL="$BASE/releases/$TS"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP" "$REL.partial"' EXIT

aws s3 cp "s3://$BUCKET/releases/$TS/site.tgz" "$TMP/site.tgz" --region "$REGION" --only-show-errors
aws s3 cp "s3://$BUCKET/releases/$TS/nginx.conf" "$TMP/nginx.conf" --region "$REGION" --only-show-errors

rm -rf "$REL.partial"
mkdir -p "$REL.partial"
tar -xzf "$TMP/site.tgz" -C "$REL.partial" --no-same-owner --no-same-permissions
test -s "$REL.partial/index.html" || { echo "release $TS has no index.html" >&2; exit 1; }
chmod -R u=rwX,go=rX "$REL.partial"
rm -rf "$REL"
mv -T "$REL.partial" "$REL"

if ! cmp -s "$TMP/nginx.conf" /etc/nginx/nginx.conf; then
  cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.prev
  install -m 644 "$TMP/nginx.conf" /etc/nginx/nginx.conf
  if ! nginx -t; then
    mv /etc/nginx/nginx.conf.prev /etc/nginx/nginx.conf
    echo "the new nginx.conf failed nginx -t; kept the old one, release not switched" >&2
    exit 1
  fi
  echo "nginx.conf updated"
fi

# rename(2) over the old symlink: requests see either the old release or the new one, never neither.
ln -sfn "$REL" "$BASE/current.next"
mv -Tf "$BASE/current.next" "$BASE/current"
nginx -t
systemctl reload nginx

CUR=$(readlink -f "$BASE/current")
for d in $(ls -1d "$BASE"/releases/*/ | sed 's#/$##' | sort | head -n -3); do
  [ "$(readlink -f "$d")" = "$CUR" ] || { rm -rf "$d"; echo "pruned $(basename "$d")"; }
done
echo "live: $TS"
echo "releases: $(ls -1 "$BASE/releases" | tr '\n' ' ')"
