# Runs as root on the EC2 origin through SSM Run Command (scripts/rollback-web.sh). Optional arg: release.
# Points "current" at the release before the live one (or at the one named), then reloads Nginx.
set -euo pipefail
BASE=/var/www/secret-fredrick
CUR=$(basename "$(readlink -f "$BASE/current")")
if [ -n "${1:-}" ]; then
  TARGET="$1"
else
  TARGET=$(ls -1 "$BASE/releases" | sort | awk -v c="$CUR" '$0 < c' | tail -n 1)
fi
[ -n "$TARGET" ] || { echo "no release before $CUR to roll back to" >&2; exit 1; }
[ -s "$BASE/releases/$TARGET/index.html" ] || { echo "release $TARGET not found" >&2; exit 1; }
ln -sfn "$BASE/releases/$TARGET" "$BASE/current.next"
mv -Tf "$BASE/current.next" "$BASE/current"
nginx -t
systemctl reload nginx
echo "rolled back: $CUR -> $TARGET"
echo "releases: $(ls -1 "$BASE/releases" | tr '\n' ' ')"
