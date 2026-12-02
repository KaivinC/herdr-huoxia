// 時限／氣力需要 Claude Code 的 statusline 寫用量檔。沒設定的人條子會是空的，
// 這裡負責：檢查某台機器的 ~/.claude/settings.json 有沒有指向 huoxia 的 statusline，以及一鍵設定。
// 設定用 setup-statusline.ps1（Windows 本機）或 setup-statusline.sh（Linux/macOS、遠端；要 jq）：
// 先備份 settings.json（.bak-huoxia），原本的 statusline 存到 data/huoxia/statusline-next.txt 繼續顯示。
// 遠端：把 statusline.sh 和 setup-statusline.sh 寫到那台的 ~/.config/herdr-app/data/huoxia/ 再執行。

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

// 一鍵設定。回傳 { ok, msg }。
export async function setupStatusline(machine) {
  let out;
  try {
    if (!machine && hostWindow()?.platform === "windows") {
      const r = await exec("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", `${MOD()}/setup-statusline.ps1`,
        "-Script", `${MOD()}/statusline.ps1`], { timeout: 20000 });
      out = (r.stdout ?? "").trim() || (r.stderr ?? "").trim();
    } else if (!machine) {
      const r = await exec("sh", [`${MOD()}/setup-statusline.sh`, `${MOD()}/statusline.sh`], { timeout: 20000 });
      out = (r.stdout ?? "").trim() || (r.stderr ?? "").trim();
    } else {
      const sl = await readTextFile(`${MOD()}/statusline.sh`);
      const setup = await readTextFile(`${MOD()}/setup-statusline.sh`);
      const d = '"$HOME/.config/herdr-app/data/huoxia"';
      const script = `mkdir -p ${d} && printf '%s' "$1" > ${d}/statusline.sh && printf '%s' "$2" > ${d}/setup-statusline.sh`
        + ` && sh ${d}/setup-statusline.sh "$HOME/.config/herdr-app/data/huoxia/statusline.sh"`;
      const r = await exec("sh", ["-c", script, "sh", sl, setup], { on: machine, timeout: 20000 });
      out = (r.stdout ?? "").trim() || (r.stderr ?? "").trim();
    }
  } catch (e) { out = `error:${e}`; }
  const last = out.split(/\r?\n/).pop() ?? "";
  if (last === "done" || last === "already") return { ok: true, msg: "已設定：重開那台的 Claude session 後，條子就會有數字" };
  const why = last.startsWith("error:") ? last.slice(6) : last || "沒有回應";
  return { ok: false, msg: /jq/.test(why) ? "那台機器要先裝 jq" : `設定失敗：${why}` };
}
