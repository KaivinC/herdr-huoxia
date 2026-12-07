// Codex 讀終端狀態列。Claude Code 讀 statusline 寫的 data/huoxia/usage/<terminal>.json。
// 本機：直接讀 appHome() 底下。遠端（address 像 "vps/t1"）：用 exec({ on: 機器 }) 在那台機器上 cat，
// 檔案在那台的 ~/.config/herdr-app/data/huoxia/usage/（statusline.sh 寫的）。

import { readTextFile, appHome, exec, hc, window } from "herdr";
import { isClaude } from "./setup.js";

const DIR = ".config/herdr-app/data/huoxia/usage";
const ID = /^[A-Za-z0-9_.-]+$/;

// statusline.sh 寫的是 Claude 原始的 statusline 輸入（{terminal, updated, raw}）；這裡換成跟 statusline.ps1 一樣的
// { terminal, session, model, context: { used, size }, limits, updated }。舊格式（已經算好的）原樣回傳。
function normalize(u) {
  const p = u?.raw;
  if (!p || typeof p !== "object") return u;
  const cw = p.context_window ?? {}, size = cw.context_window_size ?? null, cu = cw.current_usage;
  const used = cu ? (cu.input_tokens ?? 0) + (cu.cache_creation_input_tokens ?? 0) + (cu.cache_read_input_tokens ?? 0)
    : cw.used_percentage != null && size != null ? Math.floor(size * cw.used_percentage / 100) : null;
  return { terminal: u.terminal, session: p.session_id, model: p.model?.display_name, context: { used, size },
    limits: p.rate_limits ?? null, updated: u.updated };
}

function split(address) {
  const i = address.lastIndexOf("/");
  return i < 0 ? { machine: null, id: address } : { machine: address.slice(0, i), id: address.slice(i + 1) };
}

export function isCodex(agent) {
  return agent?.program?.key === "codex" || /\bcodex\b/i.test(`${agent?.app ?? ""} ${agent?.program?.name ?? ""}`);
}

// 只比對畫面最下方的完整欄位，避免把上方對話裡提到的百分比算進來。
export function codexFooter(screen) {
  const lines = screen.trimEnd().split(/\r?\n/);
  if (/for shortcuts|for agents/i.test(lines.at(-1)) && !lines.at(-1).includes("%")) lines.pop();
  const fields = (lines.at(-1) ?? "").trim().split(/\s+·\s+/);
  const values = {};
  for (const field of fields) {
    const m = /^(Context|5h|weekly) (\d{1,3})% (left|used)$/i.exec(field);
    if (m && Number(m[2]) <= 100) values[m[1].toLowerCase()] = m[3].toLowerCase() === "left" ? Number(m[2]) : 100 - Number(m[2]);
  }
  if (!Object.keys(values).length) return null;
  return { codex: values };
}

const quotaCache = globalThis[Symbol.for("huoxia.codex.accountQuota")] ??= new Map();

async function fetchQuota(machine) {
  const base = `${appHome()}/mods/huoxia-agents/codex-limits`;
  const opts = { on: machine, timeout: 9000 };
  let reply;
  if (!machine && window()?.platform === "windows") {
    reply = await exec("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", base + ".ps1"], opts);
  } else {
    const args = machine ? ["-c", await readTextFile(base + ".py")] : [base + ".py"];
    reply = await exec("python3", args, opts);
  }
  if (reply.code !== 0 || !reply.stdout.trim()) return null;
  const snapshot = JSON.parse(reply.stdout), limits = {};
  for (const w of [snapshot.primary, snapshot.secondary]) {
    if (!w || !Number.isFinite(w.usedPercent)) continue;
    const key = w.windowDurationMins === 300 ? "five_hour" : w.windowDurationMins === 10080 ? "seven_day" : null;
    if (key) limits[key] = { used_percentage: w.usedPercent, resets_at: w.resetsAt };
  }
  return limits;
}

function accountQuota(machine) {
  const now = Date.now(), cached = quotaCache.get(machine);
  if (cached && now < cached.expires) return cached.request;
  const entry = { expires: now + 12000 };
  entry.request = fetchQuota(machine).catch(() => null).then(limits => {
    const resets = Object.values(limits ?? {}).map(w => w.resets_at * 1000).filter(ms => ms > now);
    entry.expires = Math.min(Date.now() + (resets.length ? 120000 : 30000), ...resets);
    return limits;
  });
  quotaCache.set(machine, entry);
  return entry.request;
}

export async function readUsage(address, agent) {
  const { machine, id } = split(address);
  if (!ID.test(id)) return null;
  if (isCodex(agent)) {
    const [r, account] = await Promise.all([hc(["read", address, "--lines", "0"]).catch(() => null), accountQuota(machine)]);
    const u = (r?.code === 0 && codexFooter(r.stdout ?? "")) || { codex: {} };
    u.limits = { ...account };
    for (const [field, key] of [["5h", "five_hour"], ["weekly", "seven_day"]]) {
      if (u.codex[field] != null) u.limits[key] = { ...u.limits[key], used_percentage: 100 - u.codex[field] };
    }
    return u;
  }
  if (!agent || !isClaude(agent)) return null;
  if (!machine) {
    const txt = await readTextFile(`${appHome()}/data/huoxia/usage/${id}.json`);
    return txt ? normalize(JSON.parse(txt)) : null;
  }
  const r = await exec("sh", ["-c", `cat "$HOME/${DIR}/${id}.json" 2>/dev/null`], { on: machine, timeout: 8000 });
  return r.code === 0 && r.stdout.trim() ? normalize(JSON.parse(r.stdout)) : null;
}

// 一群 Agent：本機各讀各的，遠端每台機器只跑一次 exec（一行一個檔：「id<TAB>json」）。
export async function readUsageMany(agents) {
  const out = {}, remote = {};
  for (const agent of agents) {
    const a = agent.address;
    const { machine, id } = split(a);
    if (!ID.test(id)) continue;
    if (!machine || isCodex(agent)) {
      try { const u = await readUsage(a, agent); if (u) out[a] = u; } catch {}
    } else if (isClaude(agent)) (remote[machine] ??= []).push(id);
  }
  for (const [machine, ids] of Object.entries(remote)) {
    try {
      const script = `for t in ${ids.join(" ")}; do f="$HOME/${DIR}/$t.json"; [ -f "$f" ] && printf '%s\\t%s\\n' "$t" "$(cat "$f")"; done; true`;
      const r = await exec("sh", ["-c", script], { on: machine, timeout: 8000 });
      for (const line of (r.stdout ?? "").split("\n")) {
        const tab = line.indexOf("\t");
        if (tab < 0) continue;
        try { out[`${machine}/${line.slice(0, tab)}`] = normalize(JSON.parse(line.slice(tab + 1))); } catch {}
      }
    } catch {}
  }
  return out;
}
