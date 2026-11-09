#!/bin/bash
# One-time setup for public reader accounts on the live site.
#
#   npm run setup:readers
#
# 1. Read-only backup of live articles and images.
# 2. Adds the `readers` table to the live D1 database (CREATE ... IF NOT EXISTS; nothing else changes).
# 3. Saves three Worker secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and MED_SESSION_SECRET
#    (generated here, never shown). Secrets are typed into Wrangler, never stored in files.
# Cloudflare Access is NOT changed, so the site stays private until that is done separately.
set -euo pipefail

cd "$(dirname "$0")/.."
DB_NAME="med-chapters"
WORKER="med-chapters"
WRANGLER="node node_modules/wrangler/bin/wrangler.js"

step() { printf '\n\033[1m%s\033[0m\n' "$1"; }
ask() {
  read -r -p "$1 [y/N] " answer
  [[ "$answer" =~ ^[Yy]$ ]] || { echo "Stopped."; exit 1; }
}

step "1/4 Cloudflare sign-in"
if $WRANGLER whoami 2>&1 | grep -qi "not authenticated"; then $WRANGLER login; fi
$WRANGLER whoami 2>&1 | grep -iv "proxy" | sed -n '1,12p'
ask "Is that your Med Chapters Cloudflare account?"

step "2/4 Backup of live articles and images (read-only)"
if ! node scripts/backup.mjs; then
  echo "The database was backed up, but some images could not be downloaded (reasons above)."
  ask "Continue anyway?"
fi

step "3/4 Add the readers table to the live database"
cat drizzle/0003_reader_accounts.sql
echo
ask "Run this on the live database now?"
$WRANGLER d1 execute "$DB_NAME" --remote --file drizzle/0003_reader_accounts.sql
$WRANGLER d1 execute "$DB_NAME" --remote --command "SELECT COUNT(*) AS readers FROM readers"

step "4/4 Save sign-in secrets on the Worker"
read -r -p "Paste the Google Client ID (ends with .apps.googleusercontent.com): " client_id
[[ "$client_id" =~ ^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$ ]] || {
  echo "That does not look like a Google Client ID. Stopped."
  exit 1
}
printf '%s' "$client_id" | $WRANGLER secret put GOOGLE_CLIENT_ID --name "$WORKER"
echo "Now paste the Google Client secret (input is hidden) and press Enter:"
read -r -s client_secret
[ ${#client_secret} -ge 20 ] || { echo "That secret looks too short. Stopped."; exit 1; }
printf '%s' "$client_secret" | $WRANGLER secret put GOOGLE_CLIENT_SECRET --name "$WORKER"
unset client_secret
if $WRANGLER secret list --name "$WORKER" 2>/dev/null | grep -q MED_SESSION_SECRET; then
  echo "MED_SESSION_SECRET already exists; keeping it so readers stay signed in."
else
  openssl rand -base64 48 | tr -d '\n=+/' | $WRANGLER secret put MED_SESSION_SECRET --name "$WORKER"
fi
$WRANGLER secret list --name "$WORKER" 2>/dev/null | grep -o '"name": *"[A-Z_]*"' || true

echo
echo "Done. Next: npm run deploy:production (the site stays private until Access is narrowed)."
