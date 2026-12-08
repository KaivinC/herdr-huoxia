// 活俠傳底部狀態列：「本機 ◆ 分支 ◆ 3 Agent · 1 人求援 …… Ctrl+Shift+P 指令」。
// 從 workspace-status 複製來改的；字改中文、用菱形分隔、底色半透明讓背景圖透出來。
// 點「本機」→ 往上彈出機器／space 選單，點一個就切過去；點「N Agent」→ 彈出 huoxia-agents 的 agent 選單。
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { spaces, machines, agents, terminals, panes, theme, run, window, keys, settings, shared, setShared, props, openOverlay, closeOverlay, exec } from "herdr";

const CREAM = "#ece6d6";
const DIM = "#a9a597";

// space 現在在哪：它第一個終端的目前資料夾，沒有就用開 space 時的資料夾（同 huoxia-spaces 的 place）。
function placeOf(s) {
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return panes().find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder;
}
// 比路徑用：斜線統一，Windows 本機不分大小寫。
const samePath = (a, b, local) => {
  const n = (p) => { const x = (p ?? "").replace(/\\/g, "/").replace(/\/+$/, ""); return local && window()?.platform === "windows" ? x.toLowerCase() : x; };
  return n(a) === n(b);
};

// 分支選單的資料：本地分支（最近 commit 的在前）、各 worktree 在哪個分支、目前資料夾有沒有沒 commit 的改動。
async function branchInfo(cwd, on) {
  const git = (args) => exec("git", args, { cwd, on, timeout: 10000 });
  const [top, heads, wt, st] = await Promise.all([
    git(["rev-parse", "--show-toplevel"]),
    git(["for-each-ref", "--sort=-committerdate", "--count=40", "--format=%(refname:short)", "refs/heads"]),
    git(["worktree", "list", "--porcelain"]),
    git(["status", "--porcelain", "--untracked-files=no"]),
  ]);
  if (top.code !== 0) return null;
  const trees = [];
  for (const block of wt.stdout.split(/\n\n/)) {
    const path = block.match(/^worktree (.+)$/m)?.[1], br = block.match(/^branch refs\/heads\/(.+)$/m)?.[1];
    if (path && br) trees.push({ path, branch: br });
  }
  return { top: top.stdout.trim(), branches: heads.stdout.split("\n").map((x) => x.trim()).filter(Boolean), trees, dirty: st.stdout.trim().length > 0 };
}

// 選單要列的機器：本機在前，再來是連過的遠端（machines()）和有 space 的，照名字排。
function knownMachines() {
  return [null, ...[...new Set([...machines().map((k) => k.name), ...spaces().map((s) => s.machine)].filter(Boolean))].sort()];
}

// 從狀態列往上彈出的選單：左邊對齊游標、底邊貼著狀態列上緣。
// at 是視窗原始像素，height 會乘 zoom（見 talk.js 的 say）。
function popUp(spec, px) {
  const g = shared("huoxia.geom");
  if (g?.z) spec.at = { x: Math.max(0, Math.round((px ?? g.x) - 16 * g.z)), y: Math.max(0, Math.round(g.y - (spec.height + 6) * g.z)) };
  return openOverlay({ kind: "popup", ...spec });
}

export default class HuoxiaStatus extends View {
  // 機器／space 選單（props().menu === "where"）：本機在前，遠端照名字排；目前的 space 打勾。
  whereMenu(t) {
    const close = () => { const o = props()?.overlay; if (o) closeOverlay(o); };
    const all = spaces();
    const names = knownMachines();
    const state = (m) => m ? machines().find((k) => k.name === m)?.layout : "ready";
    const row = (id, left, text, sub, on, action, color) => h_flex().id(id).h(28).px(8).gap(8).items_center().rounded(6).cursor_pointer()
      .when(on, (el) => el.bg(t.accent + "33"))
      .hover((s) => s.bg(t.hover))
      .on_click(() => { action(); close(); })
      .child(div().w(14).flex_none().text_color(t.accent).child(left))
      .child(div().flex_1().min_w(0).truncate().text_color(on ? t.foreground : (color ?? t.muted)).child(text))
      .when(Boolean(sub), (el) => el.child(div().flex_none().max_w(120).truncate().text_size(11).text_color(t.dim).child(sub)));
    return v_flex().id("hx-where").size_full().p(6).gap(1).bg(t.popover).text_color(t.foreground).text_size(12.5).overflow_y_scrollbar()
      .children(names.flatMap((m) => {
        const mine = all.filter((s) => (s.machine ?? null) === m);
        const st = state(m);
        const note = st === "loading" ? "連線中…" : st === "unavailable" ? "離線" : null;
        const head = h_flex().h(24).px(6).gap(7).items_center().text_size(11).text_color(t.dim)
          .child(svg(`mods/workspace-chrome/${m ? "server" : "monitor"}.svg`).size(12))
          .child(div().flex_1().truncate().child(m ?? "本機"))
          .when(Boolean(note), (el) => el.child(div().flex_none().child(note)))
          .when(!note && mine.length > 0, (el) => el.child(div().id(`new-${m ?? "local"}`).flex_none().px(5).rounded(4).cursor_pointer()
            .tooltip(`在${m ?? "本機"}開新 space`).hover((h) => h.bg(t.hover).text_color(t.foreground))
            .on_click(() => { run("space.new", { machine: m ?? "" }); close(); }).child("+")));
        const empty = note ? [] : [row(`new-row-${m ?? "local"}`, "+", "在這裡開新 space", null, false, () => run("space.new", { machine: m ?? "" }), t.dim)];
        return [head, ...(mine.length ? mine.map((s) => row(`sp-${s.id}`, s.active ? "✓" : "", s.name, s.branch,
          s.active, () => run("space.select", { id: s.id }), s.status ? t[s.status] : null)) : empty)];
      }))
      .child(div().h(1).my(4).bg(t.border))
      .child(row("visit", "+", "拜訪他處…", null, false, () => run("mod.open", { name: "machine-add" })));
  }

  hint() {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    const key = parts && parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("");
    return key ? `${key}  指令` : "指令";
  }

  // 分支選單（props().menu === "branch"）：目前的打勾；在別的 worktree 的 → 跳到那個 space（沒有就開一個）；
  // 其他分支 → 在目前資料夾 git switch。有沒 commit 的改動、或這個 space 有 agent 正在修練時不切，免得蓋掉東西。
  branchMenu(t) {
    const p = props(), info = p.info, close = () => { if (p.overlay) closeOverlay(p.overlay); };
    const space = spaces().find((s) => s.id === p.space);
    const local = !p.on;
    const cur = space?.branch;
    const busy = agents().some((a) => a.space === p.space && a.status === "working");
    const why = info.dirty ? "有還沒 commit 的改動，先 commit 或 stash 再切" : busy ? "這個 space 有 agent 正在修練，等它做完再切" : null;
    const treeOf = (b) => info.trees.find((w) => w.branch === b && !samePath(w.path, info.top, local));
    const row = (b) => {
      const tree = treeOf(b), on = b === cur, blocked = !on && !tree && why;
      return h_flex().id(`br-${b}`).h(28).px(8).gap(8).items_center().rounded(6).flex_none()
        .when(on, (el) => el.bg(t.accent + "33"))
        .when(!on && !blocked, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)))
        .when(Boolean(tree), (el) => el.tooltip(`在 worktree：${tree.path}`))
        .when(Boolean(blocked), (el) => el.tooltip(why))
        .on_click((_e, cx) => {
          if (on || blocked || this.switching) return;
          if (tree) {
            const sp = spaces().find((s) => (s.machine ?? null) === (p.on ?? null) && samePath(placeOf(s), tree.path, local));
            if (sp) run("space.select", { id: sp.id });
            else run("space.new", { folder: tree.path, machine: p.on ?? "" });
            close();
            return;
          }
          this.switching = b; this.err = null; cx.notify();
          cx.spawn(async (cx) => {
            const r = await exec("git", ["switch", b], { cwd: p.cwd, on: p.on, timeout: 20000 }).catch((e) => ({ code: 1, stderr: String(e) }));
            this.switching = null;
            if (r.code === 0) { close(); return; }
            this.err = (r.stderr || r.stdout || "切換失敗").trim().split("\n").slice(-2).join(" ");
            cx.notify();
          });
        })
        .child(div().w(14).flex_none().text_color(t.accent).child(on ? "✓" : tree ? "⑂" : ""))
        .child(div().flex_1().min_w(0).truncate().text_color(on ? t.foreground : blocked ? t.dim : t.muted).child(b))
        .when(this.switching === b, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("切換中…")))
        .when(Boolean(tree) && this.switching !== b, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("worktree")));
    };
    return v_flex().size_full().p(6).gap(1).bg(t.popover).text_color(t.foreground).text_size(12.5)
      .child(h_flex().h(24).px(6).gap(7).items_center().text_size(11).text_color(t.dim)
        .child(svg("mods/workspace-chrome/branch.svg").size(12)).child(div().flex_1().truncate().child(info.top.replace(/^.*[\\/]/, ""))))
      .when(Boolean(why), (el) => el.child(div().px(8).pb(3).text_size(11).text_color("#e0782a").child(why)))
      .when(Boolean(this.err), (el) => el.child(div().px(8).pb(3).text_size(11).text_color(t.blocked).child(this.err)))
      .child(v_flex().id("hx-branches").flex_1().min_h(0).gap(1).overflow_y_scrollbar().children(info.branches.map(row)));
  }

  // 狀態列上可以點的一段：滑過變亮、底下淡淡一層。
  button(id, content, tip, action) {
    return div().id(`hx-${id}`).px(5).py(1).mx(-5).rounded(4).cursor_pointer().tooltip(tip)
      .hover((s) => s.bg("#ece6d61a")).on_click((_e, cx) => action(cx)).child(content);
  }

  render() {
    const t = theme();
    if (props()?.menu === "where") return this.whereMenu(t);
    if (props()?.menu === "branch") return this.branchMenu(t);
    const space = spaces().find((s) => s.active);
    const list = agents();
    // 沒有 pane 的 sub-agent 不在 agents() 裡：卡住的也算進求援人數。
    const listed = new Set(list.map((a) => a.address)), terms = terminals(), byAddr = new Map(terms.map((k) => [k.address, k]));
    const under = (k, n = 0) => n < 20 && Boolean(k?.parent) && (listed.has(k.parent) || under(byAddr.get(k.parent), n + 1));
    const subsBlocked = terms.filter((k) => k.state === "live" && !listed.has(k.address) && (k.status === "blocked" || k.status === "error") && under(k)).length;
    const needs = list.filter((a) => a.status === "blocked").length + subsBlocked;
    const unread = (shared("huoxia.reports") ?? []).filter((r) => !r.read).length;
    const sep = () => div().text_size(8).text_color("#e0782a").child("◆");
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`mods/workspace-chrome/${icon}.svg`).size(13)).child(text);
    // 記下工作區底邊在視窗中的位置（游標一動就量），報信對話框（huoxia-say）照它擺。
    const measure = (e) => {
      this.px = e.position?.x;
      const b = e.bounds, z = settings()?.zoom ?? 1;
      if (!b) return;
      // openOverlay 的 at 是視窗原始像素（不乘 zoom），width/height 會乘 zoom：x/y 存原始值，w 存除過 zoom 的。
      const g = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width / z), z };
      const old = shared("huoxia.geom");
      if (!old || old.x !== g.x || old.y !== g.y || old.w !== g.w || old.z !== g.z) setShared("huoxia.geom", g);
    };
    return h_flex().id("hx-status").size_full().px(14).on_window_mouse_move((e) => measure(e)).gap(10).items_center().bg("#0e1013b3").border_t(1).border_color("#c9ccd126")
      .text_size(12).text_color(CREAM)
      .child(this.button("where", label(space?.machine ? "server" : "monitor", space?.machine ?? "本機"), "切換機器／space", () => {
        const ms = knownMachines(), sp = spaces();
        const rows = ms.reduce((n, m) => n + Math.max(1, sp.filter((s) => (s.machine ?? null) === m).length), 0);
        popUp({ mod: "huoxia-status", width: 300, height: Math.min(420, 12 + ms.length * 25 + rows * 29 + 9 + 28), props: { menu: "where" } }, this.px);
      }))
      .when(Boolean(space?.branch), (el) => el.child(sep()).child(this.button("branch", label("branch", space.branch), "切換分支", (cx) => {
        if (this.loadingBranches) return;
        const px = this.px, cwd = placeOf(space), on = space.machine ?? null;
        this.loadingBranches = true;
        cx.spawn(async () => {
          const info = await branchInfo(cwd, on).catch(() => null);
          this.loadingBranches = false;
          if (!info?.branches.length) return;
          const extra = (info.dirty || agents().some((a) => a.space === space.id && a.status === "working")) ? 20 : 0;
          popUp({ mod: "huoxia-status", width: 300, height: Math.min(420, 12 + 24 + extra + info.branches.length * 29 + 20), props: { menu: "branch", info, cwd, on, space: space.id } }, px);
        });
      })))
      .child(sep())
      .child(this.button("agents", h_flex().gap(4).child(div().child(`${list.length} Agent`))
        .when(needs > 0, (el) => el.child(div().text_color(t.blocked).child(`· ${needs} 人求援`))), "切換 agent", () => {
        if (!list.length) return;
        popUp({ mod: "huoxia-agents", width: 320, height: Math.min(440, 12 + list.length * 46), props: { agentMenu: true } }, this.px);
      }))
      .child(sep())
      .child(this.button("reports", div().whitespace_nowrap().child(unread ? `報信簿 · ${unread} 未讀` : "報信簿"),
        "查看歷次報信", () => run("huoxia-agents.report-book")))
      .child(div().flex_1())
      .child(div().id("palette").cursor_pointer().text_color(DIM).hover((s) => s.text_color(CREAM))
        .on_click(() => run("app.palette")).child(this.hint()));
  }
}
