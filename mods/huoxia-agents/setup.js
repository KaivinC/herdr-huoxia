// 時限／氣力需要 Claude Code 的 statusline 寫用量檔。沒設定的人條子會是空的，
// 這裡負責：檢查某台機器的 ~/.claude/settings.json 有沒有指向 huoxia 的 statusline，以及一鍵設定。
// Windows 本機用 setup-statusline.ps1。Linux/macOS（本機或遠端）在這裡改：讀 settings.json、用 JS 換掉
// "statusLine" 那一項（其他內容和格式不動），再用 sh 寫回去——不靠 jq，Mac 預設沒有。
// 先備份 settings.json（.bak-huoxia），原本的 statusline 存到 data/huoxia/statusline-next.txt 繼續顯示。
// 遠端：statusline.sh 也一起寫到那台的 ~/.config/herdr-app/data/huoxia/。

import { exec, home, appHome, readTextFile, window as hostWindow } from "herdr";

const MOD = () => `${appHome()}/mods/huoxia-agents`;

export const isClaude = (a) => /claude/i.test(`${a.app ?? ""} ${a.program?.name ?? ""}`);
export const machineOf = (address) => { const i = address.lastIndexOf("/"); return i < 0 ? null : address.slice(0, i); };

const pointsHere = (txt) => {
  try { return /huoxia/.test(JSON.parse(txt || "{}")?.statusLine?.command ?? ""); } catch { return false; }
};

// 那台機器的 Claude statusline 有沒有接上 huoxia。讀不到（沒裝、斷線）回 null，不提示。
export async function statuslineReady(machine) {
  try {
    if (!machine) return pointsHere(await readTextFile(`${home()}/.claude/settings.json`));
    const r = await exec("sh", ["-c", 'cat "$HOME/.claude/settings.json" 2>/dev/null || true'], { on: machine, timeout: 8000 });
    return r.code === 0 ? pointsHere(r.stdout) : null;
  } catch { return null; }
}

// 把 settings.json 的 "statusLine" 換成 command（跟 setup-statusline.ps1 同一套）：
// 有 "statusLine": {...}（裡面沒有巢狀物件）就原地換掉，不然插在第一個 { 後面。改完要還是合法 JSON。
// 回 { already } | { text, old } | { error }。
function editSettings(txt, command) {
  if (!txt?.trim()) txt = "{}";
  let j;
  try { j = JSON.parse(txt); } catch { return { error: "settings.json is not valid JSON" }; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return { error: "settings.json is not a JSON object" };
  const old = typeof j.statusLine?.command === "string" ? j.statusLine.command : "";
  if (/huoxia/.test(old)) return { already: true };
  const entry = `"statusLine": { "type": "command", "command": ${JSON.stringify(command)} }`;
  const re = /"statusLine"\s*:\s*\{[^{}]*\}/;
  let text;
  if (re.test(txt)) text = txt.replace(re, () => entry);
  else {
    const i = txt.indexOf("{"), rest = txt.slice(i + 1);
    text = txt.slice(0, i + 1) + "\n  " + entry + (rest.trim().startsWith("}") ? "" : ",") + rest;
  }
  try { if (JSON.parse(text)?.statusLine?.command !== command) throw 0; } catch { return { error: "edit did not apply" }; }
  return { text, old };
}

// 寫回去：$1 新的 settings.json，$2 舊 statusline（空＝沒有），$3 statusline.sh 內容（空＝本機，不用寫）。
const WRITE = `f="$HOME/.claude/settings.json"; d="$HOME/.config/herdr-app/data/huoxia"
mkdir -p "$HOME/.claude" "$d" || exit 1
[ -n "$3" ] && { printf '%s' "$3" > "$d/statusline.sh" || exit 1; }
[ -f "$f" ] && cp "$f" "$f.bak-huoxia"
if [ -n "$2" ]; then printf '%s' "$2" > "$d/statusline-next.txt"; else rm -f "$d/statusline-next.txt"; fi
printf '%s' "$1" > "$f.tmp-huoxia" && mv "$f.tmp-huoxia" "$f" && echo done || echo "error:could not write settings.json"`;

async function setupSh(machine) {
  const on = { on: machine, timeout: 20000 };
  const r = await exec("sh", ["-c", 'cat "$HOME/.claude/settings.json" 2>/dev/null || true'], on);
  if (r.code !== 0) return `error:${(r.stderr ?? "").trim() || "could not read settings.json"}`;
  // 本機指向 mod 資料夾裡的 statusline.sh；遠端指向寫過去的那份（$HOME 由 Claude Code 跑指令的 shell 展開）。
  const command = machine ? 'bash "$HOME/.config/herdr-app/data/huoxia/statusline.sh"' : `bash "${MOD()}/statusline.sh"`;
  const e = editSettings(r.stdout, command);
  if (e.already) return "already";
  if (e.error) return `error:${e.error}`;
  const sl = machine ? await readTextFile(`${MOD()}/statusline.sh`) : "";
  const w = await exec("sh", ["-c", WRITE, "sh", e.text, e.old, sl ?? ""], on);
  return (w.stdout ?? "").trim() || (w.stderr ?? "").trim();
}

// 一鍵設定。回傳 { ok, msg }。
export async function setupStatusline(machine) {
  let out;
  try {
    if (!machine && hostWindow()?.platform === "windows") {
      const r = await exec("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", `${MOD()}/setup-statusline.ps1`,
        "-Script", `${MOD()}/statusline.ps1`], { timeout: 20000 });
      out = (r.stdout ?? "").trim() || (r.stderr ?? "").trim();
    } else out = await setupSh(machine);
  } catch (e) { out = `error:${e}`; }
  const last = out.split(/\r?\n/).pop() ?? "";
  if (last === "done" || last === "already") return { ok: true, msg: "已設定：重開那台的 Claude session 後，條子就會有數字" };
  const why = last.startsWith("error:") ? last.slice(6) : last || "沒有回應";
  return { ok: false, msg: `設定失敗：${why}` };
}
