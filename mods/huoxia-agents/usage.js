// 讀 Agent 的用量檔（statusline 寫的 data/huoxia/usage/<terminal>.json）。
// 本機：直接讀 appHome() 底下。遠端（address 像 "vps/t1"）：用 exec({ on: 機器 }) 在那台機器上 cat，
// 檔案在那台的 ~/.config/herdr-app/data/huoxia/usage/（statusline.sh 寫的）。

import { readTextFile, appHome, exec } from "herdr";

const DIR = ".config/herdr-app/data/huoxia/usage";
const ID = /^[A-Za-z0-9_.-]+$/;

function split(address) {
  const i = address.lastIndexOf("/");
  return i < 0 ? { machine: null, id: address } : { machine: address.slice(0, i), id: address.slice(i + 1) };
}

// 一個 Agent。
export async function readUsage(address) {
  const { machine, id } = split(address);
  if (!ID.test(id)) return null;
  if (!machine) {
    const txt = await readTextFile(`${appHome()}/data/huoxia/usage/${id}.json`);
    return txt ? JSON.parse(txt) : null;
  }
  const r = await exec("sh", ["-c", `cat "$HOME/${DIR}/${id}.json" 2>/dev/null`], { on: machine, timeout: 8000 });
  return r.code === 0 && r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

// 一群 Agent：本機各讀各的，遠端每台機器只跑一次 exec（一行一個檔：「id<TAB>json」）。
export async function readUsageMany(addresses) {
  const out = {}, remote = {};
  for (const a of addresses) {
    const { machine, id } = split(a);
    if (!ID.test(id)) continue;
    if (!machine) {
      try { const u = await readUsage(a); if (u) out[a] = u; } catch {}
    } else (remote[machine] ??= []).push(id);
  }
  for (const [machine, ids] of Object.entries(remote)) {
    try {
      const script = `for t in ${ids.join(" ")}; do f="$HOME/${DIR}/$t.json"; [ -f "$f" ] && printf '%s\\t%s\\n' "$t" "$(cat "$f")"; done; true`;
      const r = await exec("sh", ["-c", script], { on: machine, timeout: 8000 });
      for (const line of (r.stdout ?? "").split("\n")) {
        const tab = line.indexOf("\t");
        if (tab < 0) continue;
        try { out[`${machine}/${line.slice(0, tab)}`] = JSON.parse(line.slice(tab + 1)); } catch {}
      }
    } catch {}
  }
  return out;
}
