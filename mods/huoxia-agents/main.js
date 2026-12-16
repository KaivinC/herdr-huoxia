// 活俠傳風格的 Agent 列表：角色頭像、session 名稱、時限（額度）與氣力（session token）兩條。
// 點卡片 → 跳到那個 pane；點頭像 → 選角色（女角／男角），選好記在 shared("huoxia.chars")。
// sub-agent（agent 用 hc run 開出來的終端機）列在它的 parent 卡片底下：點一下，有 pane 的跳過去，沒有的開 peek。
// Claude Code 讀 statusline 用量檔，Codex 讀對應終端的狀態列。

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, machines, panes, focused, window as herdrWindow, home, run, theme, shared, setShared, setAgentOrder, openOverlay, closeOverlay, props, readTextFile, appHome, checking, nextCommand, layout } from "herdr";
import { CHARS, GIRLS, BOYS, exprOf, faceFile } from "./chars.js";
import { PaneHead } from "./pane.js";
import { gaugePair, hpOf, qiOf } from "./hud.js";
import { writeTalk, say } from "./talk.js";
import { readUsageMany } from "./usage.js";
import { talkSettingsView, initTalkInputs } from "./talkset.js";
import { isClaude, machineOf, statuslineReady, setupStatusline } from "./setup.js";

const WORD = { working: "修練中", blocked: "求援", done: "功成", idle: "歇息" };
const ROTATION = [...GIRLS, ...BOYS];
const SUB_CHAR = "player"; // 趙活：sub-agent 預設的角色；他的表情隨機抽（subExpr）
// 角色分配設定（設定視窗的「角色分配」分頁，huoxia-expr 寫）：shared("huoxia.assign") =
//   { order: [角色…] 輪流順序, off: [角色…] 不自動分配, random: 從沒人用的裡隨機挑, sub: sub-agent 用的角色 }
// order 裡沒有的角色（之後新增的）接在後面；全部都關掉時退回全部角色。
function assignRule() {
  const r = shared("huoxia.assign") ?? {};
  const order = [...new Set([...(r.order ?? []).filter((k) => CHARS[k]), ...ROTATION])];
  const off = new Set(r.off ?? []);
  const pool = order.filter((k) => !off.has(k));
  return { pool: pool.length ? pool : order, random: Boolean(r.random), sub: CHARS[r.sub] ? r.sub : SUB_CHAR };
}
// sub-agent 的趙活表情從這些裡抽（去掉背影、童年、招式圖這些臉裁不好的），依位址固定，不會每次重抽。
const SUB_EXPR = ["angry1", "angry2", "angry3", "blood", "caught", "close_eye", "close_eye_laugh", "close_eye_nervous", "determined", "doubt", "eye_mask_nervous1", "gloomy2", "hurt", "hurt2", "laugh1", "laugh2", "mask", "nervous1", "nervous2", "nervous3", "normal", "normal2", "normal3", "old", "oraora", "revel", "sad1", "shock", "special1", "stupid", "suck1", "suck3", "suck4"];
const subExpr = (addr) => {
  let h = [...addr].reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0), 0x9e3779b1) >>> 0, 0x811c9dc5);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return SUB_EXPR[((h ^ (h >>> 13)) >>> 0) % SUB_EXPR.length];
};

// 沒有 pane 的 sub-agent 不在 agents() 裡，要從 terminals() 的 parent 找。它的狀態是原始字：
// error 當求援；done 當歇息（它是向 parent 回報，parent 的功成才是消息）。
// 有 pane 的（被 keep 的）也在 agents() 裡，用它自己的狀態。
const kidStatus = (k, listed) => {
  if (listed.has(k.address)) return listed.get(k.address);
  const s = k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : (s ?? "idle");
};
const kidName = (k) => k.name || k.template || k.program?.name || k.address;

// addr 底下還活著的 sub-agent，深度優先，每個帶著畫在前面的樹狀線。
function tree(all, addr, lead = [], seen = new Set()) {
  if (seen.has(addr)) return [];
  seen.add(addr);
  const kids = all.filter((k) => k.parent === addr && k.state === "live");
  return kids.flatMap((k, i) => {
    const last = i === kids.length - 1;
    return [{ t: k, lines: [...lead, last ? "└" : "├"] }, ...tree(all, k.address, [...lead, last ? "" : "│"], seen)];
  });
}

function findNode(node, id) {
  if (node?.id === id) return node;
  for (const c of node?.children ?? []) { const f = findNode(c, id); if (f) return f; }
  return null;
}

// 去掉 agent 放在標題前的狀態符號（✳、⠋、[ ! ] …）。
const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[^\p{L}\p{N}\p{Ps}\p{Pi}])+/u, "").trim();

// 選中框的光暈（像霓虹燈管）：[離框線的距離（負＝往外）, 顏色]
const GLOW = [[-1, "#f0a0a0b3"], [-2, "#e8909070"], [-3, "#e0868645"], [-4, "#d87c7c26"], [-5, "#d07a7a12"], [0, "#f0a0a099"], [1, "#e8909055"], [2, "#e0868628"], [3, "#d87c7c10"]];

function avatar(key, status, box, t, dim, e) {
  const c = CHARS[key];
  return div()
    .relative()
    .size(box)
    .flex_none()
    .overflow_hidden()
    .bg(c.tile)
    .border(1)
    .border_color(t.input)
    .child(image(faceFile(key, e ?? exprOf(key, status), box)).size_full())
    .when(dim, (el) => el.child(div().absolute().inset_0().bg("#0c0f14a0")));
}

function bar(t, pct, color, height) {
  const p = Math.max(0, Math.min(100, pct ?? 0));
  return div().flex_1().h(height).bg(t.border + "aa").child(div().h_full().w(`${p}%`).bg(color));
}

// 卡片上的小字路徑：家目錄縮成 ~，太長只留最後兩層（…/repo/src）。遠端的 /root、/home/<人> 也縮成 ~。
function shortPath(p) {
  if (!p) return "";
  const h = home().replace(/\\/g, "/").replace(/\/$/, "");
  let s = p.replace(/\\/g, "/");
  if (h && (s === h || s.startsWith(h + "/"))) s = "~" + s.slice(h.length);
  else s = s.replace(/^(\/root|\/home\/[^/]+)(?=\/|$)/, "~");
  const seg = s.split("/").filter(Boolean);
  return seg.length > 3 ? "…/" + seg.slice(-2).join("/") : s;
}

export default class HuoxiaAgents extends View {
  init(_props, cx) {
    // 當作窗格名牌用（layout 的 pane header）：交給 pane.js。
    if (props()?.pane) {
      this.head = new PaneHead();
      this.head.init(_props, cx);
      return;
    }
    if (props()?.talkSettings) { initTalkInputs(); return; }
    if (props()?.agentMenu) return; // 狀態列「N Agent」彈出的選單（agentMenu()）
    this.tab = "girls";
    if (props()?.picker) {
      const cur = (shared("huoxia.chars") ?? {})[props().address];
      if (cur && CHARS[cur]?.group === "boys") this.tab = "boys";
      return;
    }
    // 報信看守（layout 裡一個看不見的區塊，props().watch）：盯著 agent 狀態發報信、接「預覽報信」等指令。
    // 不放在側欄裡，側欄收起來時才不會跟著停掉。
    if (props()?.watch) {
      this.lastStatus = {}; // 上次看到的狀態，用來抓「剛變成功成／求援」的那一刻
      if (checking()) return;
      this.talking = true;
      // shared 會存到硬碟，但對話框（window 浮層）不會跟著重開。上次關 Herdr 時開著的那則
      // （尤其設成不自動關閉時）會留下 huoxia.sayOpen，重開後 say() 以為還有一則開著，新報信全排進隊伍、永遠不跳。
      // 看守一啟動就清掉；排隊裡的舊報信也一起丟掉，免得重開機後跳出一串過時的話。
      // （切版面會關掉所有 window，所以看守重新 init 時不會有對話框開著。）
      if (shared("huoxia.sayOpen")) setShared("huoxia.sayOpen", null);
      if ((shared("huoxia.sayQueue") ?? []).length) setShared("huoxia.sayQueue", []);
      // 「活俠傳：預覽報信」：不用等 agent 做完，直接秀一則對話框（停 60 秒，點掉就關）。
      cx.spawn(async (cx) => {
        for (;;) {
          const c = await nextCommand();
          if (c === "report-book") {
            openOverlay({ mod: "huoxia-say", key: "huoxia-report-book", kind: "dialog", width: 590, height: 480 });
            continue;
          }
          if (c === "talk-settings") {
            openOverlay({ mod: "huoxia-agents", kind: "dialog", width: 460, height: 840, props: { talkSettings: true } });
            continue;
          }
          if (c !== "preview") continue;
          const list = agents();
          const a = list.find((x) => x.focused) ?? list[0];
          const map = shared("huoxia.chars") ?? {};
          const key = (a && map[a.address]) || "girl_2";
          const blocked = (this.previewN = (this.previewN ?? 0) + 1) % 2 === 0;
          say(a?.address ?? null, key, blocked ? "blocked" : "done",
            blocked ? "這是求援時的樣子：我卡在一個問題上，等你回話。" : "這是功成時的樣子：交代的活兒做完了，回來看看吧。", 60000, true);
        }
      });
      return;
    }
    this.usage = {};
    this.sl = {}; this.slAt = {}; this.slMsg = {}; this.slBusy = {}; // statusline 檢查／一鍵設定（setup.js）
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(8000, (cx) => this.refresh(cx));
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      // 本機和遠端都讀（遠端每台機器一次 exec，見 usage.js）
      this.usage = await readUsageMany(agents());
      // 有 Claude agent 卻沒有用量的機器：檢查它的 statusline 有沒有接上（每台每分鐘最多一次）。
      const now = Date.now();
      for (const m of this.noData()) {
        const k = m ?? "";
        if (now - (this.slAt[k] ?? 0) < 60000) continue;
        this.slAt[k] = now;
        this.sl[k] = await statuslineReady(m);
      }
      cx.notify();
    });
  }

  // 有 Claude agent、但沒有任何一個讀得到用量的機器（null＝本機）。
  noData() {
    const seen = new Map();
    for (const a of agents()) {
      if (!isClaude(a)) continue;
      const m = machineOf(a.address), k = m ?? "";
      if (!seen.has(k)) seen.set(k, { m, any: false });
      if (this.usage[a.address]) seen.get(k).any = true;
    }
    return [...seen.values()].filter((x) => !x.any).map((x) => x.m);
  }

  // 「時限／氣力沒資料」提示列：沒接 statusline 的機器各一行，附一鍵設定。
  setupBanner(t) {
    const rows = this.noData().map((m) => m ?? "").filter((k) => this.sl[k] === false || this.slMsg[k]);
    if (!rows.length) return null;
    return v_flex().mx(8).mb(4).px(10).py(7).gap(5).bg("#e0782a1f").border(1).border_color("#e0782a66")
      .children(rows.map((k) => {
        const where = k || "本機";
        const msg = this.slMsg[k];
        return v_flex().gap(4)
          .child(div().text_size(11.5).text_color(t.foreground)
            .child(msg ? `${where}：${msg.text}` : `${where} 的時限／氣力沒有資料：Claude 的 statusline 還沒接上。`))
          .when(!msg?.ok, (el) => el.child(h_flex().gap(8).items_center()
            .child(div().id(`sl-setup-${k}`).px(10).py(3).text_size(12).cursor_pointer().bg(t.accent).text_color(t.accent_foreground)
              .hover((s) => s.opacity(0.85))
              .on_click((_e, cx) => {
                if (this.slBusy[k]) return;
                this.slBusy[k] = true; cx.notify();
                cx.spawn(async (cx) => {
                  const r = await setupStatusline(k || null);
                  this.slBusy[k] = false;
                  this.slMsg[k] = { ok: r.ok, text: r.msg };
                  if (r.ok) this.sl[k] = true;
                  cx.notify();
                });
              })
              .child(this.slBusy[k] ? "設定中…" : "一鍵設定"))
            .child(div().flex_1().min_w(0).text_size(10.5).text_color(t.muted).child("會備份 settings.json，原本的 statusline 照常顯示"))));
      }));
  }

  // 沒選過角色的 agent 依序輪流分配；選過的記住。
  // 每個 agent 一個角色（shared("huoxia.chars")：位址 → 角色）。
  // - 關掉的 agent 從紀錄移除，角色讓出來；只在那台機器連上（layout ready）時才清，剛啟動還沒連上的遠端不會被清掉。
  // - 終端機編號會重複使用：另記位址當時的 pane（shared("huoxia.charPane")），pane 不同就是新的 agent，重新分配。
  // - 新 agent 從可分配的角色裡（角色分配設定，見 assignRule）依序或隨機挑目前沒人在用的；都在用時，挑用的人最少的。
  // sub-agent（subs 裡的位址）用設定的角色（預設趙活），不佔輪流的名額。
  assign(list, subs = new Set()) {
    const map = { ...(shared("huoxia.chars") ?? {}) };
    const paneOf = { ...(shared("huoxia.charPane") ?? {}) };
    const before = JSON.stringify([map, paneOf]);
    const live = new Map(list.map((a) => [a.address, a]));
    const ready = new Set(machines().filter((m) => m.layout === "ready").map((m) => m.name ?? ""));
    for (const addr of Object.keys(map)) {
      const a = live.get(addr);
      const gone = !a && ready.has(machineOf(addr) ?? "");
      const reused = a && paneOf[addr] && paneOf[addr] !== a.pane;
      if (gone || reused || !CHARS[map[addr]]) { delete map[addr]; delete paneOf[addr]; }
    }
    const rule = assignRule();
    for (const a of list) {
      if (!map[a.address] && subs.has(a.address)) map[a.address] = rule.sub;
      if (!map[a.address]) {
        const count = {};
        for (const k of Object.values(map)) count[k] = (count[k] ?? 0) + 1;
        const least = Math.min(...rule.pool.map((k) => count[k] ?? 0));
        const can = rule.pool.filter((k) => (count[k] ?? 0) === least); // 沒人用的（都有人用就挑用的人最少的），照順序
        map[a.address] = rule.random ? can[Math.floor(Math.random() * can.length)] : can[0];
      }
      paneOf[a.address] = a.pane;
    }
    if (JSON.stringify([map, paneOf]) !== before) { setShared("huoxia.chars", map); setShared("huoxia.charPane", paneOf); }
    return map;
  }

  picker(t) {
    const { address, session, overlay } = props();
    const map = shared("huoxia.chars") ?? {};
    const cur = map[address];
    const keys = this.tab === "girls" ? GIRLS : BOYS;
    const tabBtn = (id, label) =>
      div()
        .id(`tab-${id}`)
        .px(12)
        .py(3)
        .text_size(13)
        .cursor_pointer()
        .when(this.tab === id, (el) => el.bg(t.accent).text_color(t.accent_foreground))
        .when(this.tab !== id, (el) => el.text_color(t.foreground).hover((s) => s.bg(t.hover)))
        .on_click((_e, cx) => { this.tab = id; cx.notify(); })
        .child(label);
    return v_flex()
      .size_full()
      .p(12)
      .gap(10)
      .bg(t.popover)
      .text_color(t.foreground)
      .child(
        h_flex()
          .items_center()
          .gap(10)
          .child(div().flex_1().truncate().text_size(14).font_bold().child(`為「${session}」選角色`))
          .child(h_flex().border(1).border_color(t.input).child(tabBtn("girls", "女角")).child(tabBtn("boys", "男角")))
          .child(div().id("to-expr").px(8).py(3).text_size(12.5).border(1).border_color(t.input).cursor_pointer()
            .hover((s) => s.bg(t.hover))
            .on_click(() => {
              closeOverlay(overlay);
              openOverlay({ mod: "huoxia-expr", kind: "dialog", width: 760, height: 600, props: { key: cur } });
            })
            .child("設定…")),
      )
      .child(
        div()
          .flex()
          .flex_wrap()
          .gap(8)
          .children(keys.map((k) => {
            const on = k === cur;
            return v_flex()
              .id(`pick-${k}`)
              .items_center()
              .gap(3)
              .cursor_pointer()
              .on_click(() => {
                setShared("huoxia.chars", { ...(shared("huoxia.chars") ?? {}), [address]: k });
                closeOverlay(overlay);
              })
              .child(
                div()
                  .border(on ? 2 : 0)
                  .border_color(t.accent)
                  .hover((s) => s.opacity(0.85))
                  .child(avatar(k, "idle_none", 60, t, false)),
              )
              .child(div().text_size(12).text_color(on ? t.working : t.muted).child(CHARS[k].name));
          })),
      );
  }

  // 用實際取得焦點的終端判斷，點卡片、分頁或直接點窗格都走這裡。
  readOnFocus(byAddress) {
    const win = herdrWindow();
    const focus = win?.active && win.visible ? focused() : null;
    const address = focus?.shown ?? focus?.terminal ?? null;
    const previous = this.reportFocus;
    this.reportFocus = address;
    if (previous === undefined || previous === address || !address) return;

    const created = byAddress.get(address)?.created_ms;
    const matches = (r) => !r.read && r.terminal === address &&
      (r.created != null && created != null ? r.created === created : Boolean(r.pane && r.pane === focus.pane));
    const all = shared("huoxia.reports") ?? [];
    if (all.some(matches)) setShared("huoxia.reports", all.map((r) => matches(r) ? { ...r, read: true } : r));
  }

  // 報信看守：agent 剛變成功成／求援 → 背景叫 AI 用它的角色寫一句報信台詞（talk.js）。
  watch(cx) {
    // 側欄收起來時才顯示左邊那條「›」細條（sidebar-handle），開著時它整條拿掉、不佔位置（「‹」改畫在側欄裡）。
    // 在這裡同步，Ctrl+Shift+B 開關側欄也跟得上。
    const root = layout(), sb = findNode(root, "sidebar"), strip = findNode(root, "sidebar-handle");
    if (sb && strip && Boolean(sb.hidden) === Boolean(strip.hidden)) run(sb.hidden ? "layout.show" : "layout.hide", { id: "sidebar-handle" });
    if (!this.talking) return;
    const every = agents(), terms = terminals();
    const byAddress = new Map(terms.map((t) => [t.address, t]));
    this.readOnFocus(byAddress);
    this.listed = new Map(every.map((a) => [a.address, a.status]));
    const trees = new Map(every.map((a) => [a.address, tree(terms, a.address)]));
    const kids = [...trees.values()].flatMap((subs) => subs.map((s) => s.t));
    // 側欄收起來時沒人分配角色：這裡也分配（同一份 shared("huoxia.chars")）。
    const map = this.assign([...every, ...kids.filter((k) => !this.listed.has(k.address))], new Set(kids.map((k) => k.address)));
    const nested = new Set(kids.map((k) => k.address));
    const list = every.filter((a) => !nested.has(a.address));
    for (const a of every) {
      const before = this.lastStatus[a.address];
      const term = byAddress.get(a.address);
      // 已被看見的功成會在 agents() 顯示 idle；原始終端仍報 done 時也記一筆。
      const status = a.status === "idle" && term?.status === "done" ? "done" : a.status;
      if (before && before !== status && (status === "done" || status === "blocked") && map[a.address]) {
        const key = map[a.address], snap = { ...a, created_ms: term?.created_ms };
        const show = a.status === "done" || (a.status === "blocked" && !a.focused);
        // sub-agent 沒跳出來的報信只是在跟 parent 回報，不記進報信簿。
        if (show || !nested.has(a.address)) cx.spawn(async () => { await writeTalk(snap, key, status, show); });
      }
      this.lastStatus[a.address] = status;
    }
    // 沒有 pane 的 sub-agent 卡住了：由它自己的角色求援（「前往」會跳到那個 sub-agent）。
    for (const a of list) {
      for (const { t: k } of trees.get(a.address)) {
        if (this.listed.has(k.address)) continue;
        const st = k.status === "error" ? "blocked" : (k.status ?? "idle"), before = this.lastStatus[k.address];
        if (before && before !== st && st === "blocked" && map[k.address]) {
          const key = map[k.address], snap = { ...k, title: kidName(k), tab_name: a.tab_name, space_name: a.space_name };
          cx.spawn(async () => { await writeTalk(snap, key, st); });
        }
        this.lastStatus[k.address] = st;
      }
    }
    for (const address of Object.keys(this.lastStatus)) {
      if (!this.listed.has(address) && !nested.has(address)) delete this.lastStatus[address];
    }
  }

  // 側欄的排序（狀態列的 agent 選單也照這個）：釘選的在最上面，其餘照第一次出現的先後（新的在上），狀態改變不換位置。
  // seq 是「最近變動」，狀態一改就會變，所以不用它；第一次看到的順序記在 localStorage，重開也一樣。
  // 長按卡片可以拖曳換位置（move）：換的是 firstSeen 的編號，所以重開也記得，新出現的照樣排最上面。
  // 已經列在某張卡片底下的（有 pane 的 sub-agent）不再自己佔一張卡片：list 只有最上層，trees 是各自底下的 sub-agent。
  ordered() {
    const every = agents();
    const terms = terminals();
    const trees = new Map(every.map((a) => [a.address, tree(terms, a.address)]));
    const kids = [...trees.values()].flatMap((subs) => subs.map((s) => s.t));
    const nested = new Set(kids.map((k) => k.address));
    if (!this.firstSeen) { try { this.firstSeen = JSON.parse(localStorage.getItem("firstSeen") ?? "{}") || {}; } catch { this.firstSeen = {}; } }
    const fs = this.firstSeen;
    const fresh = every.filter((a) => fs[a.address] == null).sort((x, y) => x.seq - y.seq);
    if (fresh.length) {
      let n = Math.max(0, ...Object.values(fs));
      for (const a of fresh) fs[a.address] = ++n;
      const live = new Set(every.map((a) => a.address));
      // 關掉的只在記太多時才清（剛啟動時遠端機器還沒連上，馬上清會讓它們重連後跑到最上面）
      const keys = Object.keys(fs); if (keys.length > 300) for (const k of keys) if (!live.has(k)) delete fs[k];
      try { localStorage.setItem("firstSeen", JSON.stringify(fs)); } catch {}
    }
    const list = every.filter((a) => !nested.has(a.address)).sort((x, y) => Number(Boolean(y.pinned)) - Number(Boolean(x.pinned)) || fs[y.address] - fs[x.address]);
    return { every, trees, kids, list };
  }

  // 長按拖曳放開：把 from 移到 to 的位置（往下拖放在 to 後面、往上拖放在前面）。釘選和沒釘選的各自排，不能跨組。
  // 做法：列表現有的 firstSeen 編號由大到小，照新順序重新發一遍。
  move(from, to) {
    const { list } = this.ordered();
    const i = list.findIndex((a) => a.address === from), j = list.findIndex((a) => a.address === to);
    if (i < 0 || j < 0 || i === j || Boolean(list[i].pinned) !== Boolean(list[j].pinned)) return;
    const fs = this.firstSeen;
    const nums = list.map((a) => fs[a.address]).sort((x, y) => y - x);
    const next = list.map((a) => a.address);
    next.splice(i, 1);
    next.splice(j, 0, from);
    next.forEach((addr, k) => { fs[addr] = nums[k]; });
    try { localStorage.setItem("firstSeen", JSON.stringify(fs)); } catch {}
  }

  // 拖曳中游標經過的卡片：同一組（釘選／沒釘選）才當放置目標。
  dragOver(a, cx) {
    if (!this.drag || this.over === a.address) return;
    const src = agents().find((x) => x.address === this.drag);
    if (!src || Boolean(src.pinned) !== Boolean(a.pinned)) return;
    this.over = a.address;
    cx.notify();
  }

  // 狀態列點「N Agent」彈出的選單：順序跟側欄一樣，有 pane 的 sub-agent 縮排列在 parent 底下；點一個就跳過去（跨 space 也行）。
  agentMenu(t) {
    const close = () => { const o = props()?.overlay; if (o) closeOverlay(o); };
    const map = shared("huoxia.chars") ?? {};
    const { every, trees, list } = this.ordered();
    const byAddr = new Map(every.map((a) => [a.address, a]));
    const rows = list.flatMap((a) => [{ a, sub: false }, ...trees.get(a.address).filter((s) => byAddr.has(s.t.address)).map((s) => ({ a: byAddr.get(s.t.address), sub: true }))]);
    return v_flex().id("hx-agent-menu").size_full().p(6).gap(2).bg(t.popover).text_color(t.foreground).overflow_y_scrollbar()
      .children(rows.map(({ a, sub }) => {
        const key = CHARS[map[a.address]] ? map[a.address] : "girl_2";
        const session = clean(a.title) || a.tab_name || a.space_name || a.address;
        const idle = a.status === "idle" && !a.focused;
        return h_flex().id(`menu-${a.address}`).h(44).flex_none().px(6).when(sub, (el) => el.pl(26)).gap(8).items_center().rounded(6).cursor_pointer()
          .when(a.focused, (el) => el.bg(t.accent + "33"))
          .when(a.status === "blocked", (el) => el.bg("#be2d2338"))
          .hover((s) => s.bg(t.hover))
          .on_click(() => { run("agent.focus", { terminal: a.address }); close(); })
          .child(avatar(key, a.status, sub ? 28 : 34, t, idle, key === SUB_CHAR ? subExpr(a.address) : undefined))
          .child(v_flex().flex_1().min_w(0)
            .child(div().truncate().text_size(12.5).font_bold().text_color(idle ? t.muted : t.foreground).child(session))
            .child(div().truncate().text_size(10.5).text_color(t.dim).child([a.space_name, a.tab_name].filter(Boolean).join(" · "))))
          .child(div().flex_none().text_size(11).text_color(t[a.status] ?? t.dim).child(WORD[a.status] ?? a.status));
      }));
  }

  // ghost：拖曳時跟著游標的那一份——同樣的樣子，但沒有 id、tooltip 和事件，也不擋下面卡片的滑鼠。
  card(t, a, key, fromIndex, i, ghost = false) {
    const u = this.usage[a.address];
    const session = clean(a.title) || a.tab_name || a.space_name || a.address;
    const cwd = shortPath(panes().find((p) => p.pane === a.pane || p.terminal === a.address)?.cwd);
    const idle = a.status === "idle" && !a.focused;
    const color = t[a.status] ?? t.dim;
    const { pct: qi } = qiOf(u);
    const { hp, label: hpLabel } = hpOf(u);
    const info = v_flex()
      .flex_1()
      .min_w(0)
      .gap(1)
      .child(
        h_flex()
          .gap(6)
          .items_center()
          .child(div().flex_1().min_w(0).truncate().text_size(12.5).line_height("16px").font_bold().text_color(idle ? t.muted : t.foreground).child(session))
          .child(div().flex_none().text_size(11).text_color(color).child(WORD[a.status] ?? a.status)),
      )
      // 目前路徑：肉眼看離名稱約 4px、離血條約 10px（量字跡，不是字框）
      .when(Boolean(cwd), (el) => el.child(div().mt(-1).mb(9.5).truncate().text_size(11.5).line_height("14px").text_color(t.dim).child(cwd)))
      .child(gaugePair(hp, hpLabel, qi, { hpH: 7, qiH: 3, size: 9.5, gap: 0 }));
    // 設計稿的狀態底色：求援紅底紅框發光、修練中淡橘、功成淡綠、歇息透明
    const tint = (el) => el
      .when(a.status === "blocked", (el) => el.bg("#be2d2338").border(1).border_color("#ff7a66"))
      .when(a.status === "working", (el) => el.bg("#e0782a1f"))
      .when(a.status === "done", (el) => el.bg("#9cc49a1a"));

    // 拿起來的卡片：底下墊一層側欄底色（狀態底色是半透明的），加陰影，稍微透明。
    if (ghost) return div().bg(t.chrome).border(1).border_color(t.accent).shadow_lg().opacity(0.92)
      .child(tint(h_flex().gap(8).px(5).py(4).items_center()).child(avatar(key, a.status, 56, t, idle)).child(info));

    return h_flex()
      .id(`card-${a.address}`)
      .flex_none()
      .gap(8)
      .px(5)
      .py(4)
      .items_center()
      .tooltip(`${a.program?.name ?? a.app ?? "agent"} · ${CHARS[key].name}`)
      .cursor_pointer()
      .when(this.drag != null, (el) => el.cursor_grabbing())
      .when(a.status === "blocked", (el) => el.shadow_md())
      .when(true, tint)
      // 選中的 agent：玫瑰粉發光框（照遊戲立繪框）——亮線一條，內外各疊幾圈漸淡的粉線當光暈
      .when(a.focused && a.status !== "blocked", (el) => el.relative().border(1).border_color("#ffe2de")
        .children(GLOW.map(([d, c]) => div().absolute().top(d).left(d).right(d).bottom(d).border(1).border_color(c))))
      .hover((s) => s.bg(t.hover))
      // 長按 0.3 秒拿起來，拖到別張卡片上放開就換位置（放開在 render 的 on_window_mouse_up）。拖過之後那一下不算點擊。
      .when(this.drag === a.address, (el) => el.opacity(0.5))
      .when(this.drag != null && this.drag !== a.address && this.over === a.address, (el) => el.relative().child(
        div().absolute().left(0).right(0).h(2).bg(t.accent)
          .when(fromIndex < i, (line) => line.bottom(-2))
          .when(fromIndex > i, (line) => line.top(-2))))
      .on_mouse_down("left", (e, cx) => {
        this.noClick = false;
        this.grab = e.local_position ?? { x: 40, y: 30 }; // 按在卡片的哪裡：拿起來的卡片照這個對齊游標，不會跳
        const tok = this.hold = a.address;
        cx.timer.after(300, (cx) => {
          if (this.hold !== tok) return;
          this.drag = this.over = tok;
          cx.notify();
        });
      })
      .on_mouse_move((_e, cx) => this.dragOver(a, cx))
      .on_click(() => { if (!this.drag && !this.noClick) run("pane.focus", { pane: a.pane }); })
      .child(
        div()
          .id(`av-${a.address}`)
          .tooltip("換角色")
          .on_click((_e, cx) => {
            cx.stop_propagation();
            if (this.drag || this.noClick) return;
            openOverlay({ mod: "huoxia-agents", kind: "popup", width: 400, height: 300, props: { picker: true, address: a.address, session } });
          })
          .child(avatar(key, a.status, 56, t, idle)),
      )
      .child(info);
  }

  // parent 卡片底下的一列 sub-agent：樹狀線、小頭像（點它換角色）、名稱、狀態字。
  subRow(t, s, key) {
    const k = s.t;
    const st = kidStatus(k, this.listed);
    const kept = this.listed.has(k.address);
    return h_flex()
      .id(`sub-${k.address}`)
      .flex_none()
      .h(28)
      .pl(24)
      .pr(6)
      .items_center()
      .text_size(11.5)
      .cursor_pointer()
      .when(this.drag != null, (el) => el.cursor_grabbing())
      .tooltip(`${k.program?.name ?? "sub-agent"}${key ? ` · ${CHARS[key].name}` : ""} · ${kept ? "前往" : "查看"}`)
      .when(st === "blocked", (el) => el.bg("#be2d2338"))
      .when(st === "done", (el) => el.bg("#9cc49a1a"))
      .hover((h) => h.bg(t.hover))
      .on_click(() => run(kept ? "pane.focus" : "terminal.peek", { terminal: k.address }))
      .children(s.lines.map((l) => div().w(14).flex_none().text_color(t.dim).child(l || " ")))
      .when(Boolean(key), (el) => el.child(div()
        .id(`sub-av-${k.address}`)
        .mr(7)
        .on_click((_e, cx) => {
          cx.stop_propagation();
          openOverlay({ mod: "huoxia-agents", kind: "popup", width: 400, height: 300, props: { picker: true, address: k.address, session: kidName(k) } });
        })
        .child(avatar(key, st, 24, t, st === "idle", key === SUB_CHAR ? subExpr(k.address) : undefined))))
      .child(div().flex_1().min_w(0).truncate().text_color(st === "idle" ? t.muted : t.foreground).child(kidName(k)))
      .child(div().flex_none().text_size(10.5).text_color(t[st] ?? t.dim).child(WORD[st] ?? st));
  }

  render(cx) {
    if (this.head) return this.head.render(cx);
    const t = theme();
    if (props()?.picker) return this.picker(t);
    if (props()?.talkSettings) return talkSettingsView();
    if (props()?.agentMenu) return this.agentMenu(t);
    if (props()?.watch) { this.watch(cx); return div(); }
    const { every, trees, kids, list } = this.ordered();
    this.listed = new Map(every.map((a) => [a.address, a.status]));
    // sub-agent 也各有角色（預設趙活，有沒有 pane 都一樣）。
    const map = this.assign([...every, ...kids.filter((k) => !this.listed.has(k.address))], new Set(kids.map((k) => k.address)));
    setAgentOrder(list.map((a) => a.address));
    const fromIndex = this.drag ? list.findIndex((a) => a.address === this.drag) : -1;
    const lifted = this.drag ? every.find((a) => a.address === this.drag) : null;
    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .relative()
      .when(Boolean(lifted), (el) => el.cursor_grabbing())
      // 拖曳中記下游標位置（相對這個側欄），拿起來的頭像跟著它畫。
      .on_window_mouse_move((e, cx) => {
        if (!this.drag) return;
        this.ghost = e.local_position;
        this.ghostW = e.bounds?.width;
        cx.notify();
      })
      // 長按拖曳的放開：放在哪都會收到（放到卡片外就是取消）。
      .on_window_mouse_up("left", (_e, cx) => {
        const { drag, over } = this;
        this.hold = this.drag = this.over = this.ghost = null;
        if (!drag) return;
        this.noClick = true;
        if (over && over !== drag) this.move(drag, over);
        cx.notify();
      })
      // 收合側欄的「‹」：貼在側欄右緣，中心對齊下面的水墨分隔線（線在第 14＋8＝22px），不另外佔位置。
      // 區塊頂端以外會被裁掉，所以水墨那列上面多留 14px，小籤才能上下等長。
      .child(div().id("sidebar-collapse").absolute().top(0).right(0).w(12).h(44).flex().items_center().justify_center().rounded_l(4)
        .cursor_pointer().tooltip("收合側欄").bg("#c9ccd114").text_color(t.muted).hover((s) => s.bg("#c9ccd138").text_color(t.foreground))
        .on_click(() => run("layout.hide", { id: "sidebar" }))
        .child(svg("mods/huoxia-chrome/chevron-left.svg").size(11)))
      // 跟上面 Terminal 列表的分隔：一筆水墨（ink-line.svg），取代原本的細線。
      .child(div().flex_none().h(30).pt(14).px(4).child(image("mods/huoxia-agents/ink-line.svg").w(260).h(16)))
      .child(
        h_flex()
          .px(14)
          .pt(4)
          .pb(4)
          .flex_none()
          .items_center()
          .justify_between()
          .child(div().text_size(11.5).text_color(t.dim).child(`Agent  ${list.length}`)),
      )
      .when(list.length === 0, (el) => el.child(div().px(16).text_size(12).text_color(t.dim).child("還沒有 agent。")))
      .when(Boolean(this.sl), (el) => { const b = this.setupBanner(t); return b ? el.child(b) : el; })
      .child(
        v_flex()
          .id("hx-list")
          .flex_1()
          .min_h(0)
          .px(8)
          .gap(3)
          .overflow_y_scrollbar()
          .children(list.flatMap((a, i) => [this.card(t, a, map[a.address], fromIndex, i), ...trees.get(a.address).map((s) => this.subRow(t, s, map[s.t.address]))])),
      )
      // 拿起來的整張卡片：寬度跟列表的卡片一樣（側欄寬減掉列表左右各 8），按下去的那一點對齊游標，畫在最上面。
      .when(Boolean(lifted && this.ghost), (el) => el.child(
        div().absolute().w(Math.max(120, (this.ghostW ?? 280) - 16)).left(this.ghost.x - (this.grab?.x ?? 40)).top(this.ghost.y - (this.grab?.y ?? 30))
          .child(this.card(t, lifted, CHARS[map[lifted.address]] ? map[lifted.address] : "girl_2", -1, -1, true))));
  }
}
