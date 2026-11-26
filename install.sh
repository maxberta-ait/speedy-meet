#!/bin/sh
# Registers the native messaging helper with Chrome for the current user.
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
EXT_ID=fjhomleenopcmjpamoinfideeliibbfk
DEST="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
mkdir -p "$DEST"
chmod +x "$DIR/host/meet_opener.py"
cat > "$DEST/com.mberta.meet_opener.json" <<JSON
{
  "name": "com.mberta.meet_opener",
  "description": "Opens Google Meet links in the Meet app",
  "path": "$DIR/host/meet_opener.py",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXT_ID/"]
}
JSON
echo "Registered helper at $DEST/com.mberta.meet_opener.json"
echo "Now load $DIR/extension in chrome://extensions (Developer mode > Load unpacked)."
