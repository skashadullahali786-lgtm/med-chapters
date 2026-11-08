#!/bin/bash
# Weekly Med Chapters backup on macOS (launchd).
#
#   bash scripts/install-backup-schedule.sh              install, sign in if needed, run a first backup
#   bash scripts/install-backup-schedule.sh --uninstall  remove the weekly schedule (keeps backups)
#
# The job runs every Sunday at 21:07 local time (or at the next wake if the Mac was asleep).
# It only READS production: see scripts/backup.mjs. Backups go to ~/MedChapters-Backups.
# The tool is copied there too, because macOS blocks background jobs from ~/Documents.
set -euo pipefail

LABEL="com.medchapters.backup"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
BACKUPS="$HOME/MedChapters-Backups"
TOOL="$BACKUPS/.tool"
REPO="$(cd "$(dirname "$0")/.." && pwd)"

if [ "$(uname)" != "Darwin" ]; then
  echo "This installer is for macOS. Elsewhere, schedule: node scripts/backup.mjs" >&2
  exit 1
fi

if [ "${1:-}" = "--uninstall" ]; then
  launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Weekly backup removed. Existing backups in $BACKUPS were kept."
  exit 0
fi

NODE="$(command -v node || true)"
if [ -z "$NODE" ]; then
  echo "Node.js is not installed. Install it first (https://nodejs.org)." >&2
  exit 1
fi
WRANGLER_VERSION="$("$NODE" -p "require('$REPO/package.json').devDependencies.wrangler")"

mkdir -p "$TOOL/scripts" "$HOME/Library/LaunchAgents"
chmod 700 "$BACKUPS"
cp "$REPO/scripts/backup.mjs" "$TOOL/scripts/backup.mjs"
if [ ! -f "$TOOL/package.json" ]; then
  printf '{\n  "private": true,\n  "type": "module"\n}\n' > "$TOOL/package.json"
fi
echo "Installing Wrangler $WRANGLER_VERSION for the backup tool..."
(cd "$TOOL" && npm install --no-audit --no-fund --save-exact "wrangler@$WRANGLER_VERSION" >/dev/null)
WRANGLER=("$NODE" "$TOOL/node_modules/wrangler/bin/wrangler.js")

if ! "${WRANGLER[@]}" whoami 2>/dev/null | grep -qi "associated with the email\|logged in"; then
  echo "Sign in to Cloudflare in the browser window that opens (read access is all the backup uses)."
  "${WRANGLER[@]}" login
fi

ACCOUNT_LINE=""
if [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  ACCOUNT_LINE="<key>CLOUDFLARE_ACCOUNT_ID</key><string>$CLOUDFLARE_ACCOUNT_ID</string>"
fi

cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>-c</string>
    <string>"$NODE" "$TOOL/scripts/backup.mjs" &gt;&gt; "$BACKUPS/backup.log" 2&gt;&amp;1 || /usr/bin/osascript -e 'display notification "Weekly backup failed. See ~/MedChapters-Backups/backup.log" with title "Med Chapters"'</string>
  </array>
  <key>WorkingDirectory</key><string>$TOOL</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$(dirname "$NODE"):/usr/bin:/bin:/usr/sbin:/sbin</string>
    $ACCOUNT_LINE
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Weekday</key><integer>0</integer>
    <key>Hour</key><integer>21</integer>
    <key>Minute</key><integer>7</integer>
  </dict>
</dict>
</plist>
PLIST
plutil -lint "$PLIST" >/dev/null
launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Weekly backup scheduled: Sundays 21:07. Log: $BACKUPS/backup.log"

echo "Running the first backup now..."
(cd "$TOOL" && "$NODE" scripts/backup.mjs)
echo "Backups are in $BACKUPS. Each one ends with a restore drill."
