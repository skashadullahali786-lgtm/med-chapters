#!/bin/bash
# One-time setup for Premium payments (Razorpay) on the live site.
#
#   npm run setup:payments
#
# 1. Read-only backup.  2. Adds the `payments` table (CREATE ... IF NOT EXISTS).
# 3. Saves RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET as Worker secrets.
# Use TEST keys (rzp_test_...) first; switch to live keys only when you are allowed to sell.
set -euo pipefail
cd "$(dirname "$0")/.."
DB_NAME="med-chapters"
WORKER="med-chapters"
WRANGLER="node node_modules/wrangler/bin/wrangler.js"
step() { printf '\n\033[1m%s\033[0m\n' "$1"; }
ask() { read -r -p "$1 [y/N] " answer; [[ "$answer" =~ ^[Yy]$ ]] || { echo "Stopped."; exit 1; }; }

step "1/4 Cloudflare sign-in"
if $WRANGLER whoami 2>&1 | grep -qi "not authenticated"; then $WRANGLER login; fi
$WRANGLER whoami 2>&1 | grep -iv "proxy" | sed -n '1,12p'
ask "Is that your Med Chapters Cloudflare account?"

step "2/4 Backup (read-only)"
if ! node scripts/backup.mjs; then ask "Some images could not be downloaded. Continue anyway?"; fi

step "3/4 Add the payments table"
cat drizzle/0004_premium_payments.sql
echo
ask "Run this on the live database now?"
$WRANGLER d1 execute "$DB_NAME" --remote --file drizzle/0004_premium_payments.sql

step "4/4 Razorpay keys"
read -r -p "Razorpay Key ID (rzp_test_... or rzp_live_...): " key_id
[[ "$key_id" =~ ^rzp_(test|live)_[A-Za-z0-9]+$ ]] || { echo "That is not a Razorpay Key ID. Stopped."; exit 1; }
if [[ "$key_id" == rzp_live_* ]]; then
  echo "LIVE key: real money will be charged."
  ask "Are you allowed to sell (job rules checked) and ready to accept real payments?"
fi
printf '%s' "$key_id" | $WRANGLER secret put RAZORPAY_KEY_ID --name "$WORKER"
echo "Paste the Razorpay Key Secret (hidden) and press Enter:"
read -r -s key_secret
[ ${#key_secret} -ge 16 ] || { echo "That secret looks too short. Stopped."; exit 1; }
printf '%s' "$key_secret" | $WRANGLER secret put RAZORPAY_KEY_SECRET --name "$WORKER"
unset key_secret
echo "Paste the Razorpay Webhook Secret you chose (hidden) and press Enter:"
read -r -s hook_secret
[ ${#hook_secret} -ge 12 ] || { echo "Use a webhook secret of at least 12 characters. Stopped."; exit 1; }
printf '%s' "$hook_secret" | $WRANGLER secret put RAZORPAY_WEBHOOK_SECRET --name "$WORKER"
unset hook_secret

echo
echo "Done. Payments are on at https://medchapters.in/premium"
echo "To switch payments off again: npx wrangler secret delete RAZORPAY_KEY_ID --name $WORKER"
