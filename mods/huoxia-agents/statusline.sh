#!/usr/bin/env bash
# Claude Code statusline (Linux/macOS) for the huoxia Herdr layout.
# Writes this session's statusline payload (context usage, rate limits) to
#   ~/.config/herdr-app/data/huoxia/usage/$HC_TERMINAL_ID.json   as {"terminal","updated","raw":<payload>}
# (read and parsed by the huoxia-agents mod, usage.js, also over a remote Herdr machine), then prints a status line.
# If HUOXIA_STATUSLINE_NEXT is set, the payload is passed on to that command instead,
# so an existing statusline keeps working:  HUOXIA_STATUSLINE_NEXT="bash /path/to/old.sh"
# Needs nothing beyond sh: the payload is saved as is (newlines removed, so it stays one line for
# the remote reader; JSON strings can't hold raw newlines, so that doesn't change it).
# jq, if installed, only makes the printed line richer.

input=$(cat)

# 一鍵設定時保留的舊 statusline（一鍵設定寫的）
next_file="$HOME/.config/herdr-app/data/huoxia/statusline-next.txt"
[ -z "$HUOXIA_STATUSLINE_NEXT" ] && [ -s "$next_file" ] && HUOXIA_STATUSLINE_NEXT=$(cat "$next_file")

case "$input" in
  *[!\ \	]*)
    if [ -n "$HC_TERMINAL_ID" ]; then
      dir="$HOME/.config/herdr-app/data/huoxia/usage"
      mkdir -p "$dir"
      { printf '{"terminal":"%s","updated":"%s","raw":' "$HC_TERMINAL_ID" "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
        printf '%s' "$input" | tr -d '\r\n'
        printf '}\n'
      } > "$dir/$HC_TERMINAL_ID.json.tmp" 2>/dev/null && mv -f "$dir/$HC_TERMINAL_ID.json.tmp" "$dir/$HC_TERMINAL_ID.json"
    fi ;;
esac

if [ -n "$HUOXIA_STATUSLINE_NEXT" ]; then
  printf '%s' "$input" | sh -c "$HUOXIA_STATUSLINE_NEXT"
elif command -v jq >/dev/null 2>&1; then
  printf '%s' "$input" | jq -r '
    [ .model.display_name,
      (.context_window | select(.context_window_size and .current_usage) |
        "氣力 \(((.context_window_size - ((.current_usage.input_tokens // 0) + (.current_usage.cache_creation_input_tokens // 0) + (.current_usage.cache_read_input_tokens // 0))) / 1000) | floor)k/\((.context_window_size / 1000) | floor)k"),
      (.rate_limits | if .five_hour.used_percentage != null then .five_hour else .seven_day end | select(.used_percentage != null) | "時限 \((100 - .used_percentage) | floor)%")
    ] | map(select(. != null)) | join(" · ")'
else
  # 沒有 jq：只印模型名稱（從 "model":{..."display_name":"…"} 抓）。
  printf '%s' "$input" | tr -d '\r\n' | sed -n 's/.*"display_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'
fi
