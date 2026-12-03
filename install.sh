#!/bin/sh
# 活俠傳 Herdr：安裝／更新（macOS／Linux）
# 在 repo 資料夾裡執行：  sh install.sh
# 不在 repo 裡執行時，會先用 gh（或 git）把 repo 抓到暫存資料夾。repo 是 private 的話，要有存取權限。
# 更新時保留：選的背景、角色與表情、報信設定、用量資料、Claude statusline 設定。
set -e
REPO=KaivinC/herdr-huoxia

# 1. 來源
src=$(cd "$(dirname "$0")" 2>/dev/null && pwd || true)
tmp=""
if [ ! -f "$src/layouts/huoxia.json" ]; then
  tmp=$(mktemp -d)
  echo "下載 $REPO …"
  if command -v gh >/dev/null 2>&1; then gh repo clone "$REPO" "$tmp/r" -- --depth 1 --quiet
  elif command -v git >/dev/null 2>&1; then git clone --depth 1 --quiet "https://github.com/$REPO.git" "$tmp/r"
  else echo "需要 git 或 gh 才能下載" >&2; exit 1; fi
  [ -f "$tmp/r/layouts/huoxia.json" ] || { echo "下載失敗：請確認你有這個 repo 的存取權限" >&2; exit 1; }
  src="$tmp/r"
fi

# 2. 目的地
dst="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
mkdir -p "$dst/layouts" "$dst/themes" "$dst/mods" "$dst/fonts" "$dst/backgrounds" "$dst/assets"
layout="$dst/layouts/huoxia.json"
fresh=1; [ -f "$layout" ] && fresh=0

# 3. 記下目前選的背景
oldbg=""
[ $fresh = 0 ] && oldbg=$(sed -n 's/.*"background"[[:space:]]*:[[:space:]]*{[[:space:]]*"image"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$layout" | head -1)
fonts_before=$(ls "$dst/fonts" 2>/dev/null | sort)

# 4. 複製
for m in "$src"/mods/huoxia-*/; do
  name=$(basename "$m"); to="$dst/mods/$name"
  if [ -d "$to" ]; then find "$to" -mindepth 1 -maxdepth 1 ! -name '*.d.ts' ! -name jsconfig.json -exec rm -rf {} +; fi
  mkdir -p "$to"; cp -R "$m". "$to/"
done
cp "$src/themes/huoxia-day.json" "$dst/themes/"
rm -f "$dst/themes/huoxia-night.json"  # 舊版的深色主題，已拿掉
cp -R "$src/fonts/." "$dst/fonts/"
cp -R "$src/backgrounds/." "$dst/backgrounds/"
mkdir -p "$dst/assets/huoxia"; cp -R "$src/assets/huoxia/." "$dst/assets/huoxia/"; cp "$src/assets/LICENSE.md" "$dst/assets/"
cp "$src/layouts/huoxia.json" "$layout"

# 5. 背景改回原本選的那張
if [ -n "$oldbg" ] && [ -f "$dst/$oldbg" ]; then
  esc=$(printf '%s' "$oldbg" | sed 's/[&|\\]/\\&/g')
  sed "s|\(\"background\"[[:space:]]*:[[:space:]]*{[[:space:]]*\"image\"[[:space:]]*:[[:space:]]*\"\)[^\"]*\"|\1$esc\"|" "$layout" > "$layout.tmp" && mv "$layout.tmp" "$layout"
fi
[ -n "$tmp" ] && rm -rf "$tmp"

# 6. 結果
echo
if [ $fresh = 1 ]; then echo "安裝完成。"; else echo "更新完成，設定都保留著。"; fi
[ -n "$oldbg" ] && echo "背景：$oldbg"
[ "$fonts_before" != "$(ls "$dst/fonts" | sort)" ] && echo "有新字型：請把 Herdr 整個關掉再打開（終端機和 agent 不會中斷）。"
if command -v herdr-app >/dev/null 2>&1 && herdr-app do layout.switch --name huoxia >/dev/null 2>&1; then echo "已切到 huoxia 版面。"
else echo "打開 Herdr 後按 Ctrl+Shift+L 切到 huoxia 版面。"; fi
echo "時限／氣力：Codex 在 /statusline 勾選 Context remaining、5-hour limit 和 Weekly limit；Claude Code 可按 Agent 列表的「一鍵設定」。"
