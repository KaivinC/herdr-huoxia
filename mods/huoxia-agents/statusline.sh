#!/usr/bin/env bash
# Claude Code statusline (Linux/macOS) for the huoxia Herdr layout.
# Writes this session's context usage and rate limits to
#   ~/.config/herdr-app/data/huoxia/usage/$HC_TERMINAL_ID.json
# (read by the huoxia-agents mod, also over a remote Herdr machine), then prints a status line.
# If HUOXIA_STATUSLINE_NEXT is set, the payload is passed on to that command instead,
# so an existing statusline keeps working:  HUOXIA_STATUSLINE_NEXT="bash /path/to/old.sh"
# Needs jq.

input=$(cat)

# 一鍵設定時保留的舊 statusline（setup-statusline.sh 寫的）
next_file="$HOME/.config/herdr-app/data/huoxia/statusline-next.txt"
[ -z "$HUOXIA_STATUSLINE_NEXT" ] && [ -s "$next_file" ] && HUOXIA_STATUSLINE_NEXT=$(cat "$next_file")

if [ -n "$HC_TERMINAL_ID" ] && command -v jq >/dev/null 2>&1; then
  dir="$HOME/.config/herdr-app/data/huoxia/usage"
  mkdir -p "$dir"
  printf '%s' "$input" | jq -c --arg t "$HC_TERMINAL_ID" --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '
    (.context_window // {}) as $cw
    | ($cw.context_window_size) as $size
    | (if $cw.current_usage then
         (($cw.current_usage.input_tokens // 0) + ($cw.current_usage.cache_creation_input_tokens // 0) + ($cw.current_usage.cache_read_input_tokens // 0))
       elif ($cw.used_percentage != null and $size != null) then ($size * $cw.used_percentage / 100 | floor)
       else null end) as $used
    | { terminal: $t, session: .session_id, model: .model.display_name,
        context: { used: $used, size: $size }, limits: .rate_limits, updated: $now }
  ' > "$dir/$HC_TERMINAL_ID.json.tmp" 2>/dev/null && mv -f "$dir/$HC_TERMINAL_ID.json.tmp" "$dir/$HC_TERMINAL_ID.json"
fi

if [ -n "$HUOXIA_STATUSLINE_NEXT" ]; then
  printf '%s' "$input" | sh -c "$HUOXIA_STATUSLINE_NEXT"
elif command -v jq >/dev/null 2>&1; then
  printf '%s' "$input" | jq -r '
    [ .model.display_name,
      (.context_window | select(.context_window_size and .current_usage) |
        "氣力 \(((.context_window_size - ((.current_usage.input_tokens // 0) + (.current_usage.cache_creation_input_tokens // 0) + (.current_usage.cache_read_input_tokens // 0))) / 1000) | floor)k/\((.context_window_size / 1000) | floor)k"),
      (.rate_limits | if .five_hour.used_percentage != null then .five_hour else .seven_day end | select(.used_percentage != null) | "時限 \((100 - .used_percentage) | floor)%")
    ] | map(select(. != null)) | join(" · ")'
fi
