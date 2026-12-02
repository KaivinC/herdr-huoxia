#!/bin/sh
# Point Claude Code's statusline at huoxia's statusline.sh (Linux/macOS, also remote machines).
# Usage: sh setup-statusline.sh /path/to/statusline.sh
# - Backs up ~/.claude/settings.json to settings.json.bak-huoxia.
# - Keeps an existing statusline: its command is saved to data/huoxia/statusline-next.txt and
#   statusline.sh passes the payload on to it.
# Needs jq. Prints one word: already | done | error:<reason>
script="$1"
f="$HOME/.claude/settings.json"
data="$HOME/.config/herdr-app/data/huoxia"
command -v jq >/dev/null 2>&1 || { echo "error:jq not installed"; exit 0; }
mkdir -p "$HOME/.claude" "$data"
[ -s "$f" ] || echo '{}' > "$f"
jq empty "$f" 2>/dev/null || { echo "error:settings.json is not valid JSON"; exit 0; }
old=$(jq -r '.statusLine.command // empty' "$f")
case "$old" in *huoxia*) echo already; exit 0;; esac
cp "$f" "$f.bak-huoxia"
if [ -n "$old" ]; then printf '%s' "$old" > "$data/statusline-next.txt"; else rm -f "$data/statusline-next.txt"; fi
jq --arg c "bash \"$script\"" '.statusLine = {type: "command", command: $c}' "$f" > "$f.tmp-huoxia" \
  && mv "$f.tmp-huoxia" "$f" && echo done || echo "error:could not write settings.json"
