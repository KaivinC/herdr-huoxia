# 活俠傳 Herdr

把 [Herdr](https://herdr.dev) 桌面版改成《活俠傳》（Legend of Mortal）的樣子：唐門水墨背景、角色立繪當 Agent 頭像、時限／氣力條、遊戲對話框式的報信。

> **圖片資產聲明：本專案中所有圖片資產（`assets/`、`backgrounds/` 內的角色立繪、背景圖等）皆歸原始開發者鳥熊（鳥熊遊戲工作室 / Kotobuki Studio）所有。**
> 本專案為非官方、非商業的同人作品，與鳥熊無任何關係。立繪取自 [LoM-wiki](https://smilin.net/LoM-wiki/)。若權利人要求移除，會立即撤下。

## 有什麼

- **側欄 Terminal**：唐門日期（十二月・上旬）、待命 Agent 數，點日期可換背景。
- **Agent 卡片**：每個 Agent 由一位角色代表（女角／男角任選），依狀態換表情。
  - **時限**（HP）＝ Claude 帳號 5 小時額度剩多少，旁邊是重置倒數。
  - **氣力** ＝ 這個 session 的 context 還剩多少。
  - 修練中（工作）／功成（做完）／求援（需要你）／歇息（閒置）四種狀態。
- **窗格名牌**：每個 pane 上方顯示角色頭像、工作名稱與完整數字。
- **報信**：Agent 做完或卡住時，由它的角色在工作區底部跳出遊戲對話框，台詞由 Claude（Haiku）依角色個性和終端機內容即時寫一句。寫不出來就用固定句。
- **換表情**：指令面板「活俠傳：換表情」，每個角色四種狀態各選一張（wiki 上全部表情都在）。
- **換背景**：指令面板「活俠傳：換背景」，或點側欄的日期。
- 日夜兩套主題（`huoxia-day` / `huoxia-night`），跟系統深淺色切換。

## 安裝

1. 把這個 repo 的 `layouts/`、`themes/`、`mods/`、`fonts/`、`backgrounds/`、`assets/` 複製到 Herdr 的設定資料夾 `~/.config/herdr-app/`（同名資料夾合併）。
2. **重開 Herdr**（字型只在啟動時載入），按 `Ctrl+Shift+L` 切到「huoxia」版面，或 `herdr-app do layout.switch --name huoxia`。

### 時限／氣力條（選用，Claude Code）

條的數字來自 Claude Code 的 statusline。在 `~/.claude/settings.json` 加上：

```json
"statusLine": {
  "type": "command",
  "command": "powershell -NoProfile -ExecutionPolicy Bypass -File \"%USERPROFILE%\\.config\\herdr-app\\mods\\huoxia-agents\\statusline.ps1\""
}
```

（`%USERPROFILE%` 換成你的實際路徑。）之後在 Herdr 裡開的 Claude Code session 都會把用量寫到 `data/huoxia/usage/`，卡片就有數字了。腳本目前是 PowerShell（Windows）。

### 報信台詞（選用）

報信會呼叫 `~/.local/bin/claude`（Claude Code CLI，`-p --model haiku`，不開工具、不存 session）。沒裝或呼叫失敗就用固定句，不影響其他功能。每則報信會用到一點 Claude 額度。

## 檔案

| 路徑 | 內容 |
|---|---|
| `layouts/huoxia.json` | 版面：側欄、分頁列、窗格名牌、狀態列、背景、報信 |
| `themes/huoxia-*.json` | 日／夜主題色 |
| `mods/huoxia-spaces` | 側欄 Terminal 清單與日期 HUD |
| `mods/huoxia-agents` | Agent 卡片、窗格名牌、報信台詞（`talk.js`）、角色人設（`persona.js`）、statusline 腳本 |
| `mods/huoxia-say` | 遊戲對話框式報信 |
| `mods/huoxia-toast` | 取代 Herdr 原本的通知 |
| `mods/huoxia-expr` | 換表情視窗 |
| `mods/huoxia-bg` | 換背景視窗 |
| `mods/huoxia-tabs` / `huoxia-chrome` / `huoxia-status` | 分頁列、側欄底部、狀態列 |
| `assets/huoxia/` | 角色立繪（鳥熊所有） |
| `backgrounds/` | 背景圖（鳥熊所有） |
| `fonts/` | 霞鶩文楷 TC、Noto Serif TC、Zhi Mang Xing（皆 SIL OFL 1.1） |

`chars.js` 有四份（huoxia-agents / toast / say / expr），因為 Herdr 的 mod 不能跨資料夾 import，改角色表時要一起改。

## License

- Source code and theme configurations (`layouts/`, `themes/`, `mods/`): [MIT License](LICENSE).
  部分 mod（含其中的圖示）改自 Herdr 內建 mod。
- Fonts (`fonts/`): SIL Open Font License 1.1, see `fonts/OFL-*.txt`.
- Artwork and character assets (`assets/`, `backgrounds/`): excluded from the MIT License.
  Copyright belongs to 鳥熊 Studio. Character sprites and backgrounds were obtained from
  [LoM-wiki](https://github.com/Mr-Smilin/LoM-wiki) (CC BY-NC-SA 4.0) and are shared here
  with attribution, non-commercially and under the same terms as far as LoM-wiki's rights go.
  See [assets/LICENSE.md](assets/LICENSE.md) and [backgrounds/LICENSE.md](backgrounds/LICENSE.md).

This is an unofficial fan project inspired by Legend of Mortal (活俠傳).

All original game characters and artwork belong to their respective copyright holders.
本專案中所有圖片資產皆歸原始開發者鳥熊所有。
