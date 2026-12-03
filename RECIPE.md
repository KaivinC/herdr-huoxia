# 活俠傳 Herdr

The Herdr desktop app dressed as the wuxia game 《活俠傳》 (Legend of Mortal): an ink-wash Tang-clan panorama behind translucent panels, every coding agent played by a character from the game (portrait avatar, HP/qi bars from the battle HUD), and when an agent finishes or needs you, its character steps into a game-style dialogue box at the bottom and tells you, in their own voice.

![活俠傳 Herdr](preview.png)

## What you see

Left sidebar (268px, translucent dark `chrome` `#12161da0`) over a full-window background picture (`backgrounds/tangmen-day.webp`, cover); right is the work column.

- **Sidebar HUD** (top): a black framed big number (agent count, label `Agent`), the in-game date in brush type (Zhi Mang Xing 23px, `#f4efe2`, e.g. 「十二月・上旬」: month + 上/中/下旬 from today), and below it 「待命 ◆◇◇◇◇」 plus 「N 人求援」 when agents are blocked. Clicking the date opens the background picker.
- **Terminal** heading with a framed `+`, then spaces grouped by machine (本機, then each remote machine). Each space is a two-line card (name, branch under it) with corner brackets (top-left, bottom-right); the selected one gets a red gradient.
- **Agent list** (below, `Agent N`): one card per agent, pinned first, then by when each agent first appeared (newest on top, remembered in `localStorage`); a status change never moves a card (`seq` is "changed most recently", so it is not used). Each card: a 56px square avatar (the character's face, a pre-cut thumbnail centered on the detected face, see `tools/faces.py`), the session title (bold 12.5px), the status word on the right (修練中 working / 求援 blocked / 功成 done / 歇息 idle), a small dim line with the pane's current folder (`panes()` cwd; home shown as `~`, also `/root` and `/home/<user>` on remote machines; deeper than three levels shows `…/` plus the last two) and two bars: **時限** (HP: Claude's 5-hour limit left, orange→red, thick then tapering into a thin wedge at ~3/4, reset countdown like `4.2h` at its right) and **氣力** (qi: context tokens left, thin silver). Card tints: blocked `#be2d2338` with a `#ff7a66` border, working `#e0782a1f`, done `#9cc49a1a`, idle transparent with a dimmed avatar.
- **Sidebar footer** (69px): 系統 (settings) and 拜訪他處 (add machine).
- **Tab bar** (66px, transparent): tabs are 50px cards with a 22px numbered badge top-left (`#e0782a`, red when blocked) and "name / program status" (e.g. `Claude Code 修練中`); the current tab is a cream card (`#ece6d6`) with a 3px orange underline. Top right: + button, vertical 卷宗 (Files) / 變更 (Changes) buttons and window buttons, each on a dark translucent plate.
- **Panes**: transparent terminals (`terminal_opacity` 0.5) with a thin border (focus: 2px accent `#e8823a`), padding 12, gap 12. Each pane has a 48px **name plate** header: a black block fading out to the right with the avatar, the session name in big cream serif, the status word, then a slanted guide line from the bottom of that divider into the same HP / qi bars with numbers (`97/100 · 4.2h`, `906k/1000k`) at the right. Split / zoom / close appear on hover.
- **Status bar** (28px, `#0e1013b3`): `本機 ◆ branch ◆ N Agent · N 人求援 … Ctrl+Shift+P 指令`.
- **Dialogue box (報信)**: a borderless window 380px tall spanning the work area just above the status bar. The upper part is transparent and the character's half-body portrait rises on the right; the lower 132px is a dark gradient band with the character's epithet (e.g. 點蒼明珠) and name in brush type (LXGW WenKai TC), the line in cream 18px ending with `　◆`, and two diamond buttons 前往 / 略過.
- Working spinner: a spinning Tang-clan kunai (`kunai.svg`, diamond blade, wrapped grip, ring pommel, tinted, 1.1 s per turn) in tabs and name plates. The agent list is separated from the spaces above by a vermilion (`#c8402c`) ink brush stroke (`ink-line.svg`, 260×16, heavy start breaking into dry-brush strands) instead of a line.
- Fonts: UI in Noto Serif TC; names in LXGW WenKai TC; the date in Zhi Mang Xing (simplified-Chinese font: never use it for names).
- Theme: `huoxia-day` only, used in both light and dark appearance (a separate dark theme looked the same and was dropped); dark-panelled with translucent `canvas` so the background shows through.

## How it behaves

- **Statuses**: working = 修練中 (orange), blocked = 求援 (red card, red border, glow), done = 功成 (green tint), idle = 歇息 (dimmed). Each status shows its own expression of the character (e.g. laughing when done, nervous when blocked).
- **Characters**: every agent address gets a character; a new agent takes the first character no open agent is using (9 heroines, then 6 men; if all 15 are in use, the least used). Closed agents give their character back (pruned only once their machine is connected), and a reused terminal address in a new pane (`shared("huoxia.charPane")`) counts as a new agent. Click a card's avatar → popup to pick another (女角 / 男角 tabs); 「換表情…」 opens the expression picker. Sub-agents (`hc run` children, listed under their parent) are 趙活 by default, each with an expression picked from his face-safe ones (`SUB_EXPR`: no back view, childhood or move art) by a hash of its address, so it stays the same.
- **Expression picker** (`Ctrl+Shift+P` → 活俠傳：換表情): roster of 15 characters, four status slots, a grid of every expression for that character; click a slot, then an expression. 「重設」 restores defaults.
- **Click an agent card** → focus its pane. Click the date → background picker (thumbnails of `backgrounds/`, 「加入圖片…」 copies a picked image in). Palette: 活俠傳：換背景.
- **Reporting**: when an agent turns done (or blocked while you're not looking at it), its character opens the dialogue box. By default the line is written by the **local Claude Code**: `claude -p --model haiku --tools "" --no-session-persistence` with the character's persona and the terminal's last 60 lines (≤15 s, else a fixed line). The box closes after 12 s; clicking the band focuses the agent, clicking the transparent part closes it. Herdr's own "X finished / needs you" toasts are hidden; other notifications are drawn by the character toast.
- **報信設定** (palette): dialogue on/off; **your name** (default 趙活) and an optional **common address**; lines by Claude or fixed lines (no Claude call, nothing sent); model Haiku / Sonnet. **預覽報信** shows a sample box for 60 s.
- **Form of address**: each persona has a `call` template (`{姓}師兄`, `阿{名}`, `{全}`, `師弟`…) filled from your name, with compound surnames like 歐陽 handled, so 王小明 becomes 王師兄 / 阿明. A common address replaces every call except `fixed` ones (唐錚 keeps 廢物). When the name isn't 趙活, the Claude prompt says the 趙活 in the persona text is you and must not be said. The dialog previews a few characters live.
- **Remote agents** (`machine/tN`): their usage is read from that machine over `exec({on})`, once per machine every 8 s.
- **No usage yet**: when no Claude agent on a machine has usage data and that machine's `~/.claude/settings.json` statusline doesn't point at huoxia (checked at most once a minute), a tinted box above the agent cards says so with a 「一鍵設定」 button. It backs up `settings.json`, keeps an existing statusline (saved to `data/huoxia/statusline-next.txt` and chained), then says to restart that machine's Claude session. Remote machines get `statusline.sh` written over `exec({on})` and need `jq`.

## Built from

- `layouts/huoxia.json`: root row, `titlebar: none`, `toast: "huoxia-toast"`, theme `huoxia-day`, `ui_font: Noto Serif TC`, background image, `terminal_opacity: 0.5`. Sidebar column → `huoxia-spaces` (window_drag) + `huoxia-agents` + footer `huoxia-chrome {footer: true}`. Work column → `huoxia-tabs` (66px, window_drag), a row with the active tab (pane frame: transparent background, `veil: 0.2`, `lone: true`, header `{mod: huoxia-agents, height: 48}`) and a hidden Files/Changes stack (shipped `files`, `changes`), then `huoxia-status`.
- `huoxia-spaces`, `huoxia-tabs`, `huoxia-chrome`, `huoxia-status`: clones of the shipped `spaces`, `tabs`, `workspace-chrome`, `workspace-status`, restyled. `huoxia-status` also measures the work area (`on_window_mouse_move` bounds) into `shared("huoxia.geom")` for the dialogue box.
- `huoxia-agents`: the agent list (`main.js`), the pane name plate (`pane.js`, used when `props().pane` is set), bars (`hud.js`, `window.paint_path` polygons), characters (`chars.js`: face center, zoom, aspect, default expressions, per-expression face overrides), personas (`persona.js`), lines (`talk.js`), usage reading (`usage.js`), settings (`talkset.js`). Uses `agents()`, `panes()`, `setAgentOrder`, `shared`/`setShared` (`huoxia.chars`, `huoxia.expr`, `huoxia.talk`), `openOverlay`, `hc read`, `exec`, `readTextFile`, `nextCommand`.
- `tools/faces.py`: avatar thumbnails. Detects the face in every portrait (`dghs-imgutils` anime face detector; head box when there is no face; `MANUAL` for the umbrella pose), cuts a square with the face at the same size and place in every one, and saves it with Lanczos at 48 / 96 / 128 px to `assets/huoxia/faces/<px>/<key>/<expr>.webp`. Avatars (cards, name plates, expression picker) use the smallest size of at least 2× the box (`faceFile`), so the GPU never shrinks a 1700px portrait (that left jagged edges). Run it again after adding or changing portraits.
- `huoxia-say` (dialogue window), `huoxia-toast` (layout toast), `huoxia-expr` (expression picker), `huoxia-bg` (background picker: rewrites the root `background.image` path in the shown layout file).
- Usage data: Claude Code's statusline runs `mods/huoxia-agents/statusline.ps1` (Windows) or `statusline.sh` (Linux/macOS, needs jq), which writes `~/.config/herdr-app/data/huoxia/usage/$HC_TERMINAL_ID.json` (`context.used/size`, `rate_limits`). `HUOXIA_STATUSLINE_NEXT` or `data/huoxia/statusline-next.txt` chains an existing statusline (the .ps1 runs it through Git Bash if present, else `cmd /c`, as Claude Code does). `setup.js` + `setup-statusline.ps1` / `setup-statusline.sh` do the one-click setup, editing only the `statusLine` entry.
- Art: character sprites (`assets/huoxia/{girls,boys}/<key>/<expression>.webp`, 311 files) and backgrounds from LoM-wiki; © 鳥熊, see `assets/LICENSE.md`. Fonts: Noto Serif TC, LXGW WenKai TC, Zhi Mang Xing (OFL).

## Watch out

- The `spaces` and `tabs` blocks are `window_drag`: anything there that must get its own drag or press (space rows, tabs, buttons) calls `cx.stop_propagation()` on left mouse down, or the press moves the window instead.
- Mods can't import across folders: `chars.js` is copied into `huoxia-agents`, `huoxia-toast`, `huoxia-say`, `huoxia-expr` (and `persona.js` into the first three). Change them together.
- Sprite expressions differ in width and composition (child, full-body, action art). A single face center crops some of them to hair only; `chars.js` keeps `ASPECT` and `FACE` overrides per expression.
- gpui-base `InputState.new` throws during render: create text inputs in the View's `init()` (`initTalkInputs`).
- `openOverlay` `at` is in raw window pixels while `width`/`height` are multiplied by zoom.
- The toast size is fixed by Herdr (~400×84); the dialogue therefore lives in a `kind: "window"` overlay, not the toast.
- Hair height above the face varies a lot (about 80–240px at the 864px portrait size). The dialogue window is 288px plus a per-character head room (`sayHeight` in `chars.js`, measured from each sprite's top opaque row); a fixed height clips tall hair and hats.
- Calling `claude` from Herdr takes ~5–6 s, longer than a toast lives, so lines are written first and then shown. Herdr's PATH may lack `~/.local/bin`; `talk.js` tries the full path.
- In Claude Code's statusline command use forward slashes for the Windows path: with Git for Windows installed it runs through Git Bash, which eats backslashes. Claude Code reads the statusline setting at session start; usage only includes `rate_limits` after the first reply.
- PowerShell 5.1 needs `statusline.ps1` saved as UTF-8 with BOM, and must set `[Console]::InputEncoding` to UTF-8 before reading stdin: once a session has a Chinese `session_name`, the payload read in the system codepage is broken JSON and the script silently writes nothing.
- `.bg()` takes no gradients (use `paint_path` with `Background.linear_gradient`); gradient stop positions are 0..1; `line_height` must be a string (`"26px"`).
- Fonts load only at app start.

## Done when

- `herdr-app check` passes for every `huoxia-*` mod and `layout.switch huoxia` shows the background, HUD date and translucent panels.
- Each agent card shows a face (not hair) and the right status word and tint; clicking the avatar changes the character and it persists across restarts.
- After a Claude Code reply, the card and the pane name plate show 時限 with a countdown and 氣力 numbers, for a local and a remote agent.
- 活俠傳：預覽報信 shows the dialogue box above the status bar with the portrait on the right; with 報信設定 → 固定句 a finished agent reports instantly without running `claude`.
- 活俠傳：換表情 changes the avatar and dialogue portrait for that status immediately.
