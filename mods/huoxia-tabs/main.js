// 活俠傳風格的分頁（照設計稿 Main）：分頁卡＋右上「卷宗／變更」直式按鈕。其餘行為與內建 tabs 相同。
import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { spaces, panes, run, openOverlay, theme, window, shared, layout, settings } from "herdr";

const WORD = { working: "修練中", blocked: "求援", done: "功成", idle: "歇息" };
const BADGE = "#e0782a";
// 角色名（跟 huoxia-agents/chars.js 同一份 key；mod 不能跨資料夾 import，只抄名字）。
const NAMES = { girl_0: "唐默鈴", girl_1: "瑞杏", girl_2: "葉雲裳", girl_3: "虞小梅", girl_4: "上官螢", girl_5: "夏侯蘭", girl_6: "郁竹", girl_7: "魏菊", girl_8: "龍湘",
  player: "趙活", brother1: "唐布衣", brother2: "唐錚", brother3: "唐陞", brother4: "唐惟元", master: "唐中翎" };

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").replace(/^\[ [!.] \] /, "").trim();

function label(tab, lead) {
  const prog = lead?.program?.name;
  const base = tab.named ? tab.name : prog ?? "Terminal";
  if (!lead?.program?.agent) return base;
  const live = clean(lead.title);
  const path = /^[~/]|^[A-Za-z]:\\/.test((lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== lead.terminal && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== lead.program.key;
  return (tab.name === prog || !tab.named) && telling ? live : base;
}

export default class HuoxiaTabs extends View {
  init() {
    this.pressed = null;
    this.scroll = ScrollHandle.new();
    try { this.panels = JSON.parse(localStorage.getItem("panels") ?? "{}"); } catch { this.panels = {}; }
    if (!this.panels || typeof this.panels !== "object" || Array.isArray(this.panels)) this.panels = {};
    this.swipe = { acc: 0, steps: 0, at: 0, last: 0 };
  }

  wheel(e) {
    if (e.delta_lines) {
      if (e.delta_lines.y) run(e.delta_lines.y > 0 ? "tab.prev" : "tab.next");
      return;
    }
    const s = this.swipe, now = Date.now();
    if (e.touch_phase === "started" || now - s.at > 250 || e.delta.y * s.acc < 0) Object.assign(s, { acc: 0, steps: 0 });
    s.at = now;
    s.acc += e.delta.y;
    const need = s.steps ? 60 : 20;
    if (Math.abs(s.acc) < need || now - s.last < 100) return;
    s.acc -= Math.sign(s.acc) * need;
    s.steps++;
    s.last = now;
    run(e.delta.y > 0 ? "tab.prev" : "tab.next");
  }

  syncPanel(space, panel, body, enabled) {
    if (!space || !panel) return;
    const now = panel.hidden ? null : body?.active ?? null;
    if (space.id !== this.space) {
      const first = this.space === undefined;
      this.space = space.id; this.pending = null;
      if (!(first && !(space.id in this.panels))) {
        const stored = this.panels[space.id] ?? null, want = enabled.includes(stored) ? stored : null;
        if (want !== now) {
          this.pending = { want, until: Date.now() + 1000 };
          if (want) { run("layout.select", { stack: "panel-body", child: want }); run("layout.show", { id: "panel" }); }
          else run("layout.hide", { id: "panel" });
          return;
        }
      }
    }
    if (this.pending) {
      if (this.pending.want !== now && Date.now() < this.pending.until) return;
      this.pending = null;
    }
    if (this.panels[space.id] === now) return;
    this.panels[space.id] = now;
    localStorage.setItem("panels", JSON.stringify(this.panels));
  }

  render() {
    const t = theme();
    const space = spaces().find(p => p.active);
    const shown = space?.tabs ?? [];
    const active = shown.findIndex(tab => tab.active);
    const selected = shown[active]?.id;
    if (selected !== this.selected || active !== this.selectedIndex) {
      this.selected = selected;
      this.selectedIndex = active;
      if (active >= 0) this.scroll.scroll_to_item(active);
    }
    const stop = (_e, cx) => cx.stop_propagation();
    const button = (id, label, action) => div().id(id).size(28).flex_none().flex().items_center().justify_center().text_size(17).text_color("#ece6d6").hover(s => s.bg("#ffffff1f").text_color("#ffffff"))
      .on_mouse_down("left", stop).on_click(action).child(label);

    // 設計稿的分頁卡：高 50、最小寬 150；左上角貼一個 22px 編號方塊；名稱 16px，底下一行「角色 狀態」。
    // 目前分頁：米白卡＋橘色底線；求援：深色卡＋紅框發光、編號方塊變紅；其他：深色半透明卡。
    const item = (c, i) => {
      const lead = panes().find(p => p.tab === c.id && p.program?.agent) ?? panes().find(p => p.tab === c.id);
      const program = lead?.program;
      const name = label(c, lead);
      const on = c.active, blocked = c.status === "blocked";
      const who = program?.agent ? program.name : null;  // Agent 名稱（Claude、Codex…），使用者要這個，不是角色名
      const word = program?.agent ? (WORD[c.status] ?? "歇息") : (program?.name ?? "終端");
      const status = [who, word].filter(Boolean).join(" ") + (blocked ? " · 等你回話" : "");
      const statusColor = blocked ? "#ff7a66" : on ? "#b4561a" : c.status === "working" ? "#e8a05a" : c.status === "done" ? "#9cc49a" : "#8d8a80";
      return v_flex().id(`tab-${c.id}`).relative().h(50).min_w(150).max_w(260).pl(30).pr(22).gap(1).justify_center().flex_none()
        .when(i <= active, el => el.on_size_change((_size, cx) => { this.scroll.scroll_to_item(active); cx.notify(); }))
        .when(on, el => el.bg("#ece6d6").text_color("#1d1f22").border_b(3).border_color("#e0782a").shadow_md())
        .when(!on && blocked, el => el.bg("#141619d9").text_color("#ece6d6").border(1).border_color("#ff7a66").shadow_lg())
        .when(!on && !blocked, el => el.bg("#141619c7").text_color("#ece6d6").border(1).border_color("#c9ccd140").hover(s => s.bg("#1f2227d9")))
        .on_mouse_down("left", (e, cx) => { cx.stop_propagation(); this.pressed = i; if (e.click_count === 2) run("tab.rename", { id: c.id }); })
        .on_mouse_up("left", () => {
          const from = this.pressed; this.pressed = null;
          if (from !== null && from !== i) run("tab.move", { id: shown[from].id, index: space.tabs.findIndex(x => x.id === c.id) + 1 });
          else run("tab.select", { id: c.id });
        })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: c.id, space: space.id } } }); })
        // 編號方塊（第 1–9 個分頁對應快捷鍵數字）
        .child(div().absolute().left(-1).top(-1).size(22).flex().items_center().justify_center()
          .bg(blocked ? "#c0392b" : BADGE).text_color("#ffffff").text_size(13).font_weight(600).child(i < 9 ? `${i + 1}` : "·"))
        .child(div().truncate().text_size(15).font_weight(600).child(c.zoomed ? `${name} Z` : name))
        .child(h_flex().gap(5).items_center().text_size(11).text_color(statusColor)
          .child(div().truncate().child(status))
          .when(c.status === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(10).flex_none().text_color(statusColor).spin(900))))
        .when(on, el => el.child(div().id(`close-${c.id}`).absolute().right(5).top(5).text_color("#7a7468").hover(s => s.text_color("#1d1f22")).on_mouse_down("left", stop)
          .on_click((_e, cx) => { cx.stop_propagation(); run("tab.close", { id: c.id }); }).child(svg("mods/pane/close.svg").size(11))));
    };
    const root = layout(), sidebar = find(root, "sidebar"), w = window();
    const lightsPadding = w?.platform === "macos" && w.titlebar === "none" && !w.fullscreen && root?.traffic_lights
      ? Math.max(10, (root.traffic_lights[0] + 64) / settings().zoom - (sidebar?.hidden ? 0 : sidebar?.size?.px ?? 0))
      : 10;
    const panel = find(root, "panel"), body = find(root, "panel-body");
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    this.syncPanel(space, panel, body, enabled);
    // 設計稿：卷宗／變更是一組直式按鈕（圖示在上、字在下），放在深色半透明框裡，對齊上方。
    const panelButton = (id, label, icon) => {
      const on = panel && !panel.hidden && body?.active === id;
      return v_flex().id(`panel-${id}`).w(50).py(2).gap(2).flex_none().items_center()
        .text_size(12.5).text_color(on ? "#f3a25a" : "#ece6d6")
        .when(on, el => el.border_b(2).border_color("#e0782a"))
        .hover(s => s.bg("#ffffff14")).on_mouse_down("left", stop)
        .on_click(() => {
          if (on) run("layout.hide", { id: "panel" });
          else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
        }).child(svg(icon).size(19).text_color(on ? "#f3a25a" : "#c9ccd1")).child(label);
    };
    const panels = h_flex().flex_none().self_start().mt(6).gap(4).px(8).py(4).bg("#141619b8")
      .when(enabled.includes("files"), el => el.child(panelButton("files", "卷宗", "mods/files/file.svg")))
      .when(enabled.includes("changes"), el => el.child(panelButton("changes", "變更", "mods/changes/changes.svg")));
    return h_flex().size_full().min_w(0).px(12).pl(lightsPadding + 6).gap(10).items_end().pb(5)
      .on_mouse_up("left", () => { this.pressed = null; })
      .on_scroll_wheel(e => this.wheel(e))
      .child(h_flex().id("tab-scroll").flex_1().min_w(0).h_full().items_end().gap(10).pt(4).overflow_x_scrollbar().track_scroll(this.scroll)
        .on_size_change((_size, cx) => { if (active >= 0) { this.scroll.scroll_to_item(active); cx.notify(); } })
        .children(shown.map(item)))
      .child(div().self_center().bg("#141619b8").child(button("tab-new", "+", () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }))))
      .child(panels)      .when(w?.buttons, el => el.child(h_flex().self_start().mt(6).bg("#141619b8").child(button("minimize", w.platform === "windows" ? svg("mods/huoxia-tabs/win-min.svg").size(16) : "−", () => run("window.minimize")))
        .child(button("maximize", w.platform === "windows" ? svg(`mods/huoxia-tabs/${w.maximized ? "win-restore" : "win-max"}.svg`).size(16) : "□", () => run("window.maximize")))
        .child(button("close-window", w.platform === "windows" ? svg("mods/huoxia-tabs/win-close.svg").size(16) : svg("mods/pane/close.svg").size(13), () => run("window.close")))));
  }
}
