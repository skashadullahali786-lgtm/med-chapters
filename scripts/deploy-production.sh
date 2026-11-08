#!/bin/bash
# Deploy the current source to the existing production Worker (med-chapters on workers.dev).
#
#   npm run deploy:production
#
# Steps: Cloudflare sign-in check -> read-only backup + restore drill -> find the existing
# med-chapters D1 database -> production build -> confirmation -> deploy with --keep-vars
# (keeps the Access settings stored in the dashboard). No database migrations are run and
# no resources are created. Roll back with:
#   npx wrangler rollback --config dist/server/wrangler.direct.json
set -euo pipefail

cd "$(dirname "$0")/.."
DB_NAME="med-chapters"
BUCKET="med-chapters-private"
WRANGLER="node node_modules/wrangler/bin/wrangler.js"

step() { printf '\n\033[1m%s\033[0m\n' "$1"; }
ask() {
  read -r -p "$1 [y/N] " answer
  [[ "$answer" =~ ^[Yy]$ ]] || { echo "Stopped. Nothing was deployed."; exit 1; }
}

step "1/5 Source"
echo "Branch: $(git rev-parse --abbrev-ref HEAD)  Commit: $(git rev-parse --short HEAD)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Warning: there are uncommitted changes; they will be deployed too."
  ask "Continue anyway?"
fi

step "2/5 Cloudflare sign-in"
if $WRANGLER whoami 2>&1 | grep -qi "not authenticated"; then
  echo "Opening the browser to sign Wrangler in to Cloudflare…"
  $WRANGLER login
fi
$WRANGLER whoami 2>&1 | grep -iv "proxy" | sed -n '1,12p'
ask "Is that your Med Chapters Cloudflare account?"

step "3/5 Backup of live articles and images (read-only)"
if ! node scripts/backup.mjs; then
  echo "The database was backed up, but some images could not be downloaded (reasons above)."
  echo "Deploying does not change or delete any images or articles."
  ask "Deploy anyway?"
fi

step "4/5 Production build"
ID=$($WRANGLER d1 list --json 2>/dev/null | node -e '
  let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
    const list = JSON.parse(s.slice(s.indexOf("[")));
    const db = list.find((item) => item.name === process.argv[1]);
    if (!db) { console.error("No D1 database named " + process.argv[1] + " in this account."); process.exit(1); }
    console.log(db.uuid);
  });' "$DB_NAME")
echo "Using existing D1 database $DB_NAME ($ID) and R2 bucket $BUCKET."
node scripts/prepare-cloudflare.mjs "$ID" "$DB_NAME" "$BUCKET"

step "5/5 Deploy"
ask "Deploy this build to the live site now?"
$WRANGLER deploy --config dist/server/wrangler.direct.json --no-experimental-provision --keep-vars

echo
echo "Done. Open https://med-chapters.med-chapters.workers.dev/ and check a topic and the editor."
echo "If anything is wrong: npx wrangler rollback --config dist/server/wrangler.direct.json"
