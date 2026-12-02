# 活俠傳 Herdr

把 [Herdr](https://herdr.dev) 桌面版變成《活俠傳》的樣子：水墨背景、角色立繪當 Agent 頭像，Agent 做完事時由角色跳出對話框報信。

![活俠傳 Herdr](preview.png)

> 本專案中所有圖片資產皆歸原始開發者**鳥熊**所有。這是非官方、非商業的同人作品，圖片取自 [LoM-wiki](https://github.com/Mr-Smilin/LoM-wiki)。

## 安裝

1. 把 `layouts/`、`themes/`、`mods/`、`fonts/`、`backgrounds/`、`assets/` 複製進 `~/.config/herdr-app/`。
2. 重開 Herdr（字型要重開才會載入）。
3. 按 `Ctrl+Shift+L` 切到 **huoxia** 版面。

## 使用

| 想做什麼 | 怎麼做 |
|---|---|
| 換某個 Agent 的角色 | 點它卡片上的頭像 |
| 換角色各狀態的表情 | `Ctrl+Shift+P` →「活俠傳：換表情」 |
| 換背景 | 點側欄左上的日期，或 `Ctrl+Shift+P` →「活俠傳：換背景」 |
| 看報信長什麼樣 | `Ctrl+Shift+P` →「活俠傳：預覽報信」 |
| 報信要不要用 Claude 寫、用哪個模型、關掉 | `Ctrl+Shift+P` →「活俠傳：報信設定」 |
| 跳到報信的 Agent | 點對話框，或按「前往」 |

Agent 卡片上的兩條：**時限**＝Claude 5 小時額度剩多少（旁邊是重置倒數），**氣力**＝這個 session 的 context 還剩多少。

## 選用設定（Claude Code）

**時限／氣力條**：在 `~/.claude/settings.json` 加上 statusline（Windows）：

```json
"statusLine": {
  "type": "command",
  "command": "powershell -NoProfile -ExecutionPolicy Bypass -File C:/Users/<你>/.config/herdr-app/mods/huoxia-agents/statusline.ps1"
}
```

路徑請用 `/`：有裝 Git for Windows 時，Claude Code 會用 Git Bash 跑 statusline，`\` 會被吃掉。

Linux／macOS（含遠端機器，需要 jq）：把 `mods/huoxia-agents/statusline.sh` 放到那台的 `~/.config/herdr-app/data/huoxia/`，statusline 指向它：

```json
"statusLine": { "type": "command", "command": "bash ~/.config/herdr-app/data/huoxia/statusline.sh" }
```

已經有自己的 statusline 的話，用 `HUOXIA_STATUSLINE_NEXT="bash 舊的.sh" bash …/statusline.sh` 串接，原本的照常顯示。遠端 Agent 的用量會透過 Herdr 從那台機器讀回來。

**報信台詞（會呼叫本機 Claude Code）**：Agent 功成或求援時，預設會在**這台電腦**上執行 `claude -p --model haiku`。它會把該 Agent 終端機最後 60 行（遠端 Agent 也一樣）交給 Claude，用角色的個性寫一句台詞。

- 每則報信都會用到你 Claude 帳號的一點額度，約 5 秒才跳出來。
- 找不到 `claude`（`~/.local/bin/claude`）或寫不出來時，改用固定句。
- 不想送出終端機內容或花額度：`Ctrl+Shift+P` →「活俠傳：報信設定」，可以改成**固定句**（不呼叫 Claude）、換模型（Haiku／Sonnet），或整個關掉報信。

## License

- 程式碼與設定：[MIT](LICENSE)
- 字型：SIL OFL 1.1（`fonts/OFL-*.txt`）
- 圖片（`assets/`、`backgrounds/`）：不在 MIT 範圍內，版權歸鳥熊所有；取自 LoM-wiki（CC BY-NC-SA 4.0），僅限非商業使用。詳見 [assets/LICENSE.md](assets/LICENSE.md)、[backgrounds/LICENSE.md](backgrounds/LICENSE.md)。
