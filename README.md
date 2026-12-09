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
| 換角色各狀態的表情、調整新 agent 怎麼分配角色 | 點頭像 →「設定…」，或 `Ctrl+Shift+P` →「活俠傳：設定」 |
| 換背景 | 點側欄左上的日期，或 `Ctrl+Shift+P` →「活俠傳：換背景」 |
| 看報信長什麼樣 | `Ctrl+Shift+P` →「活俠傳：預覽報信」 |
| 選報信模型、改用固定句、調對話框停留秒數或關掉報信 | `Ctrl+Shift+P` →「活俠傳：報信設定」 |
| 跳到報信的 Agent | 點對話框，或按「前往」 |
| 回看過去的報信 | 點底部「報信簿」，或在指令面板選「活俠傳：報信簿」 |

報信簿依時間由新到舊，保存每次功成或求援的角色、任務名稱和當時的台詞，重開 Herdr 也能回看。切到某個 Agent 的窗格時，該 Agent 累積的報信會自動標為已讀。打開報信簿後，可按右上方「全部標為已讀」一次讀取所有分頁的紀錄。點單筆可前往該 Agent，已離線的紀錄也可點選標為已讀。略過、逾時和打開簿子都會保留未讀。關閉報信對話框時以固定句記錄，預覽報信則不會留下紀錄。sub-agent 只在跳出報信時記錄，向 parent 回報的功成不記。

Agent 卡片和窗格名牌上的 **時限（HP）** 顯示剩餘額度，優先顯示 5 小時額度，其次為週額度。**氣力（MP）** 顯示目前工作階段的剩餘上下文。

## 設定（Codex CLI）

在執行 Codex 的終端輸入 `/statusline`，選取 **Context remaining**、**5-hour limit** 和 **Weekly limit**。窄窗格建議把它們排在最前面。Herdr 約每 8 秒讀取該終端的狀態列，MP 顯示剩餘上下文百分比。

HP 的重置時間來自該機器預設登入的 Codex 帳號。角色卡和窗格名牌沿用 Claude 的倒數格式：剩餘 48 小時以上以天顯示，其餘以小時顯示。若無法取得重置時間，角色卡顯示「—」。Windows 本機使用 PowerShell，macOS、Linux 和遠端機器需要 Python 3。

## 設定（Claude Code）

**時限／氣力條要先接上 Claude Code 的 statusline**，不然條子會是空的。

最簡單：Agent 列表上方出現「時限／氣力沒有資料」時，按 **一鍵設定**。本機和遠端機器都可以。它會：

- 備份 `~/.claude/settings.json`（存成 `settings.json.bak-huoxia`），只改 `statusLine` 那一項。
- 你原本有 statusline 的話，會存到 `~/.config/herdr-app/data/huoxia/statusline-next.txt` 繼續顯示。
- 設定好之後，**重開那台的 Claude session** 才會生效。條子在 Claude 回第一則訊息後出現數字。
- 不需要另外裝 jq 之類的工具。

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

## 報信設定

報信預設由 **Codex Luna（`gpt-6-luna`）** 寫，舊版選用 Haiku 的設定也會改用 Luna。可在「活俠傳：報信設定」切換 **Claude Sonnet**。兩者都透過本機已登入的 CLI，把該 Agent 終端最後 60 行的末段交給選定模型，每則會使用該帳號的額度。找不到 CLI、逾時或無法產生台詞時，會用固定句報信。選擇「固定句」可直接顯示台詞，不送出終端內容。

**稱呼**：角色預設照遊戲裡的叫法稱呼你（葉雲裳叫「趙哥哥」、虞小梅叫「阿活」、郁竹叫「趙郎」、龍湘叫「弟」⋯）。在「活俠傳：報信設定」填**你的名字**，各角色會照自己的叫法換上你的姓名（例如王小明 → 王哥哥、阿明、王郎）。填**統一稱呼**的話，所有角色都改這樣叫你。唐錚的「廢物」是口頭禪，不會改。

**排隊**：同時來好幾則報信時會排隊，一則關掉才跳下一則，對話框上會顯示「後面還有 N 則」。輪到時那個 Agent 的狀態已經變了（例如你已經點去看過），就跳過不報。

**對話框停留**：預設 30 秒後自動關。在「活俠傳：報信設定」可改成 1–999 秒，或選「不自動關閉」：那就要按「略過」、「前往」，或點對話框上方透明的地方才會關。

## License

- 程式碼與設定：[MIT](LICENSE)
- 字型：SIL OFL 1.1（`fonts/OFL-*.txt`）
- 圖片（`assets/`、`backgrounds/`）：不在 MIT 範圍內，版權歸鳥熊所有；取自 LoM-wiki（CC BY-NC-SA 4.0），僅限非商業使用。詳見 [assets/LICENSE.md](assets/LICENSE.md)、[backgrounds/LICENSE.md](backgrounds/LICENSE.md)。
