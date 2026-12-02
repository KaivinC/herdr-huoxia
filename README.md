# 活俠傳 Herdr

把 [Herdr](https://herdr.dev) 桌面版變成《活俠傳》的樣子：水墨背景、角色立繪當 Agent 頭像，Agent 做完事時由角色跳出對話框報信。

![活俠傳 Herdr](preview.png)

> 本專案中所有圖片資產皆歸原始開發者**鳥熊**所有。這是非官方、非商業的同人作品，圖片取自 [LoM-wiki](https://github.com/Mr-Smilin/LoM-wiki)。

## 安裝與更新

需要 [git](https://git-scm.com)（或 [GitHub CLI](https://cli.github.com)），以及這個 repo 的存取權限。

**Windows（PowerShell）**

```powershell
git clone https://github.com/KaivinC/herdr-huoxia; cd herdr-huoxia
powershell -ExecutionPolicy Bypass -File install.ps1
```

**macOS／Linux**

```sh
git clone https://github.com/KaivinC/herdr-huoxia && cd herdr-huoxia && sh install.sh
```

**更新**：在同一個資料夾執行 `git pull`，再跑一次 `install.ps1`／`install.sh`。

- 選的角色、表情、背景、報信設定、用量資料都會保留。只有 `mods/huoxia-*` 裡自己改過的檔案會被新版蓋掉。
- 第一次裝或有新字型時，要把 Herdr 整個關掉再打開。終端機和 agent 不會中斷。
- Herdr 開著的話，腳本會自動切到 **huoxia** 版面；不然打開後按 `Ctrl+Shift+L` 切過去。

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

## 設定（Claude Code）

**時限／氣力條要先接上 Claude Code 的 statusline**，不然條子會是空的。

最簡單：Agent 列表上方出現「時限／氣力沒有資料」時，按 **一鍵設定**。本機和遠端機器都可以。它會：

- 備份 `~/.claude/settings.json`（存成 `settings.json.bak-huoxia`），只改 `statusLine` 那一項。
- 你原本有 statusline 的話，會存到 `~/.config/herdr-app/data/huoxia/statusline-next.txt` 繼續顯示。
- 設定好之後，**重開那台的 Claude session** 才會生效。條子在 Claude 回第一則訊息後出現數字。
- Linux／macOS 和遠端機器需要 `jq`。

<details>
<summary>手動設定</summary>

Windows（路徑要用 `/`：有裝 Git for Windows 時 Claude Code 用 Git Bash 跑 statusline，`\` 會被吃掉）：

```json
"statusLine": {
  "type": "command",
  "command": "powershell -NoProfile -ExecutionPolicy Bypass -File \"C:/Users/<你>/.config/herdr-app/mods/huoxia-agents/statusline.ps1\""
}
```

Linux／macOS（含遠端機器）：把 `mods/huoxia-agents/statusline.sh` 放到那台的 `~/.config/herdr-app/data/huoxia/`，然後：

```json
"statusLine": { "type": "command", "command": "bash ~/.config/herdr-app/data/huoxia/statusline.sh" }
```

原本的 statusline 要繼續顯示：把它的指令寫進 `~/.config/herdr-app/data/huoxia/statusline-next.txt`。
</details>

**報信台詞（會呼叫本機 Claude Code）**：Agent 功成或求援時，預設會在**這台電腦**上執行 `claude -p --model haiku`。它會把該 Agent 終端機最後 60 行（遠端 Agent 也一樣）交給 Claude，用角色的個性寫一句台詞。

- 每則報信都會用到你 Claude 帳號的一點額度，約 5 秒才跳出來。
- 找不到 `claude`（`~/.local/bin/claude`）或寫不出來時，改用固定句。
- 不想送出終端機內容或花額度：`Ctrl+Shift+P` →「活俠傳：報信設定」，可以改成**固定句**（不呼叫 Claude）、換模型（Haiku／Sonnet），或整個關掉報信。

**稱呼**：角色預設照遊戲裡的叫法稱呼你（葉雲裳叫「趙哥哥」、虞小梅叫「阿活」、郁竹叫「趙郎」、龍湘叫「弟」⋯）。在「活俠傳：報信設定」填**你的名字**，各角色會照自己的叫法換上你的姓名（例如王小明 → 王哥哥、阿明、王郎）。填**統一稱呼**的話，所有角色都改這樣叫你。唐錚的「廢物」是口頭禪，不會改。

## License

- 程式碼與設定：[MIT](LICENSE)
- 字型：SIL OFL 1.1（`fonts/OFL-*.txt`）
- 圖片（`assets/`、`backgrounds/`）：不在 MIT 範圍內，版權歸鳥熊所有；取自 LoM-wiki（CC BY-NC-SA 4.0），僅限非商業使用。詳見 [assets/LICENSE.md](assets/LICENSE.md)、[backgrounds/LICENSE.md](backgrounds/LICENSE.md)。
