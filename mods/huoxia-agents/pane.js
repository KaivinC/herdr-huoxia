// 活俠傳風格的窗格名牌（照遊戲戰鬥 HUD）：
// 左邊黑色名字塊（48px 頭像、米白大字 session 名、狀態字），右邊導引線＋兩條血條（畫法在 hud.js）：
// 時限（5 小時額度剩餘）與氣力（context 剩餘）；滑過時右端出現分割／放大／關閉。
// 由 main.js 在 props 有 pane 時使用（layout 的 pane header 指向 huoxia-agents）。
// 角色與 Agent 列表共用 shared("huoxia.chars")，用量讀 data/huoxia/usage/<terminal>.json。

import { div, svg, image, PathBuilder, Background } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { panes, props, run, theme, home, layout, shared, readTextFile, appHome, checking } from "herdr";
import { CHARS, exprOf, faceFile } from "./chars.js";
import { isCodex, readUsage } from "./usage.js";
import { gaugeRows, guideLine, hpOf, qiOf, CREAM, NAME_BG } from "./hud.js";

const WORD = { working: "修練中", blocked: "求援", done: "功成", idle: "歇息" };
const SUB = "#a9a597";
const H = 48;                     // 名牌高度＝頭像大小（layout 的 header height 也是 48）

function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter(child => !child.hidden);
    children = [visible.find(child => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) {
    const frame = paneFrame(child);
    if (frame) return frame;
  }
  return null;
}

const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[^\p{L}\p{N}\p{Ps}\p{Pi}])+/u, "").trim();

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

function avatar(key, status, box, outerCorner) {
  const c = CHARS[key];
  return outerCorner(div().relative().size(box).flex_none().overflow_hidden().bg(c.tile))
    .child(outerCorner(image(faceFile(key, exprOf(key, status), box)).size_full()));
}

export class PaneHead {
  init(_props, cx) {
    this.hovered = false;
    this.usage = null;
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(8000, (cx) => this.refresh(cx));
  }

  me() {
    return panes().find((p) => p.pane === props()?.pane);
  }

  refresh(cx) {
    const p = this.me();
    const addr = p?.terminal ?? props()?.terminal;
    if (!p?.program?.agent || !addr) return;
    cx.spawn(async (cx) => {
      try { this.usage = await readUsage(addr, p); } catch { this.usage = null; }
      cx.notify();
    });
  }

  button(t, id, icon, command, args) {
    return div().id(id).p(4).text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); run(command, args); })
      .child(svg(`mods/pane/${icon}.svg`).size(14));
  }

  render(cx) {
    const t = theme();
    const p = this.me();
    if (!p) return div();
    const pane = p.pane;
    const addr = p.terminal ?? props()?.terminal;
    const agent = Boolean(p.program?.agent);
    const st = p.status ?? "idle";
    const key = agent ? (shared("huoxia.chars") ?? {})[addr] : null;
    const hasChar = Boolean(key && CHARS[key]);
    const name = p.name || (agent && clean(p.title)) || ((p.program?.agent || p.program?.shell) && p.program.name) || p.title || p.program?.name || "shell";
    const frame = paneFrame(layout());
    const bottom = frame?.header?.position === "bottom";
    const borderWidth = (p.focused ? frame?.focus?.width : undefined) ?? frame?.border?.width ?? 0;
    const radius = Math.max(0, (frame?.radius ?? 0) - borderWidth);
    const outerCorner = el => bottom ? el.rounded_bl(radius) : el.rounded_tl(radius);
    const sub = agent ? (WORD[st] ?? st) : folder(p.cwd);
    const subColor = st === "blocked" ? t.blocked : st === "working" ? t.working : SUB;

    // 名牌：遊戲裡的黑色名字塊（頭像＋米白大字），狀態字小字跟在後面。
    const plate = h_flex().relative().h_full().flex_none().w("30%").min_w(0).gap(10).pr(14).items_center()
      // 黑底從左邊實色漸漸淡出到右緣，不要一整塊黑
      .when(!hasChar, el => el.child(outerCorner(div().absolute().left(0).top(0).bottom(0).w(radius).bg("#0b0b09f2"))))
      .child(div().absolute().left(hasChar ? H - 1 : radius).top(0).right(0).bottom(0).child(window.paint_path(
        PathBuilder.fill().add_polygon([["0%", "0%"], ["100%", "0%"], ["100%", "100%"], ["0%", "100%"]], true).build(),
        Background.linear_gradient(90, Background.stop("#0b0b09f2", 0.45), Background.stop("#0b0b0900", 1))).size_full()))
      .border_b(1).border_color("#d8d4cc")
      .when(hasChar, (el) => el.child(avatar(key, st, H - 1, outerCorner)))
      .when(!hasChar, (el) => el.pl(12).when(Boolean(p.program?.icon), (el) =>
        el.child(p.program.tint ? svg(p.program.icon).size(18).text_color(SUB) : image(p.program.icon).size(18))))
      .child(div().min_w(0).truncate().text_size(18).font_weight(700).text_color(CREAM).child(name))
      .child(div().flex_none().text_size(11.5).text_color(subColor).child(sub))
      .when(st === "working", (el) => el.child(svg("mods/huoxia-agents/kunai.svg").size(16).flex_none().text_color(t.working).spin(1100)));

    const u = this.usage;
    const { pct: qi, text: qiText } = qiOf(u);
    const { hp, label } = hpOf(u); // 5 小時額度，沒有就用每週額度
    const hpText = hp != null ? `${Math.round(hp)}/100` + (label ? ` · ${label}` : "") : "—/100";

    // 血條區：導引線墊底，上面 HP（粗、橘紅）＋數字，下面氣力（細、銀）＋數字。
    const bars = div().relative().flex_1().min_w(0).h_full().overflow_hidden()  // 其餘約 70%
      .when(isCodex(p) && (hp == null || qi == null), (el) => el.tooltip("Codex：在 /statusline 選取 Context remaining、5-hour limit 和 Weekly limit"))
      .child(guideLine())
      // 左端離導引線斜線的底部（guideLine 的 2.5%）再往右一點，右端往左留 48px
      .child(div().absolute().left("3%").right(48).top(7).child(gaugeRows(hp, hpText, qi, qiText, { hpH: 10, qiH: 4, size: 11 })));
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .pr(12)
      .gap(0)
      .items_center()
      .when(bottom, (el) => el.border_t(1))
      .when(!bottom, (el) => el.border_b(1))
      .border_color(st === "blocked" ? t.blocked : t.border)
      .tooltip(folder(p.cwd) || name)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .child(plate)
      .when(agent, (el) => el.child(bars))
      .when(!agent, (el) => el.child(div().flex_1()))
      .when(this.hovered, (el) => el.child(h_flex().flex_none().gap(2)
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane }))));
  }
}
