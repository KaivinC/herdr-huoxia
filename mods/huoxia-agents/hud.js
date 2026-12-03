// 活俠傳戰鬥 HUD 的血條，照遊戲截圖（Steam 商店第一張戰鬥圖）畫：
// - HP：橘→紅漸層，左邊粗，約 3/4 處斜斜收成上緣一條細紅楔形，尾端斜切。
// - 氣力：細的銀灰條，深色軌道。
// - 數字在條的右下方，米白色，格式「目前/上限」。
// 形狀用 window.paint_path（座標可用百分比，會跟著元素大小縮放）。

import { div, PathBuilder, Background } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";

export const CREAM = "#e8dcc8";
export const NAME_BG = "#0b0b09";

// HP 外形（x%, y%）：上緣到底，粗段底邊到 75%，斜上去接細段（上 38%），尾端斜切。
const HP_SHAPE = [[0, 0], [100, 0], [98.4, 38], [78.5, 38], [75.5, 100], [0, 100]];
const RECT = [[0, 0], [100, 0], [100, 100], [0, 100]];

// 把多邊形裁到 x <= p（Sutherland–Hodgman，只裁右邊）。
function clipRight(poly, p) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ain = a[0] <= p, bin = b[0] <= p;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (p - a[0]) / (b[0] - a[0]);
      out.push([p, a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

function shape(points, bg) {
  if (points.length < 3) return null;
  const path = PathBuilder.fill().add_polygon(points.map(([x, y]) => [`${x}%`, `${y}%`]), true).build();
  return window.paint_path(path, bg).size_full();
}

function layered(h, poly, pct, track, fill) {
  const p = Math.max(0, Math.min(100, pct ?? 0));
  const el = div().relative().w_full().h(h);
  const back = shape(poly, track);
  const front = p > 0 ? shape(clipRight(poly, p), fill) : null;
  return el
    .when(Boolean(back), (e) => e.child(div().absolute().inset_0().child(back)))
    .when(Boolean(front), (e) => e.child(div().absolute().inset_0().child(front)));
}

export function hpBar(pct, h = 9) {
  return layered(h, HP_SHAPE, pct, "#00000080",
    Background.linear_gradient(90, Background.stop("#ee7d0e", 0), Background.stop("#d41a0c", 1)));
}

export function qiBar(pct, h = 4) {
  return layered(h, RECT, pct, "#3a3d42",
    Background.linear_gradient(180, Background.stop("#e4e4e2", 0), Background.stop("#8d9094", 1)));
}

// 一條血條＋右下角數字。
export function gauge(kind, pct, text, opts = {}) {
  const bar = kind === "hp" ? hpBar(pct, opts.h ?? 9) : qiBar(pct, opts.h ?? 4);
  return v_flex().w_full().gap(0)
    .child(bar)
    .child(h_flex().justify_end().child(div().text_size(opts.size ?? 10.5).text_color(kind === "hp" ? CREAM : "#cfcac0").child(text)));
}

// 兩條一組：HP 條一整行；下一行左邊氣力條、右邊只放額度重置倒數（例：2.4h）。其他數字都不顯示（使用者要的）。
export function gaugePair(hp, reset, qi, opts = {}) {
  const hpH = opts.hpH ?? 9, qiH = opts.qiH ?? 4, size = opts.size ?? 10.5, gap = opts.gap ?? 3;
  return v_flex().w_full().min_w(0).overflow_hidden().gap(gap)
    .child(hpBar(hp, hpH))
    .child(h_flex().w_full().items_center().gap(8)
      .child(div().flex_1().min_w(0).child(qiBar(qi, qiH)))
      .when(Boolean(reset), (el) => el.child(div().flex_none().text_size(size).text_color(CREAM).child(reset))));
}
// 寬的版本（窗格名牌用）：每條血條右邊直接跟著自己的完整數字。
export function gaugeRows(hp, hpText, qi, qiText, opts = {}) {
  const hpH = opts.hpH ?? 10, qiH = opts.qiH ?? 4, size = opts.size ?? 11, labelW = opts.labelW ?? 104;
  const label = (text, color) => div().w(labelW).flex_none().text_right().text_size(size).text_color(color).child(text);
  return v_flex().w_full().min_w(0).overflow_hidden().gap(3)
    .child(h_flex().w_full().items_center().gap(10).child(div().flex_1().min_w(0).child(hpBar(hp, hpH))).child(label(hpText, CREAM)))
    .child(h_flex().w_full().items_center().gap(10).child(div().flex_1().min_w(0).child(qiBar(qi, qiH))).child(label(qiText, "#cfcac0")));
}

// 額度還剩幾小時重置。Claude Code 給的 resets_at 是 Unix「秒」；也接受毫秒或日期字串。
export function hoursLeft(reset) {
  if (reset == null || reset === "") return null;
  const ms = typeof reset === "number" ? (reset < 1e12 ? reset * 1000 : reset) : new Date(reset).getTime();
  if (!Number.isFinite(ms)) return null;
  return Math.max(0, (ms - Date.now()) / 3600000);
}

// 剩餘時間：兩天內用小時（3.5h），再久用天（3.2d，週額度）。
export const fmtLeft = (h) => (h == null ? null : h >= 48 ? `${(h / 24).toFixed(1)}d` : `${h.toFixed(1)}h`);

// HP（時限）用哪個額度：有 5 小時的就用它；只有每週額度的方案（例如 Ultra）就用 seven_day。
export function hpOf(u) {
  const l = u?.limits;
  const lim = l?.five_hour?.used_percentage != null ? l.five_hour : l?.seven_day?.used_percentage != null ? l.seven_day : null;
  if (!lim) return { hp: null, left: null, label: null, weekly: false };
  const left = hoursLeft(lim.resets_at);
  return { hp: 100 - lim.used_percentage, left, label: fmtLeft(left), weekly: lim !== l.five_hour };
}

export function qiOf(u) {
  if (u?.codex) {
    const pct = u.codex.context ?? null;
    return { pct, text: pct == null ? "—" : `${pct}%` };
  }
  const { size, used } = u?.context ?? {};
  if (!(size > 0) || used == null) return { pct: null, text: "—" };
  const left = Math.max(0, size - used);
  const fmt = (n) => n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
  return { pct: left / size * 100, text: `${fmt(left)}/${fmt(size)}` };
}

// 名牌下那條細白導引線：從左邊名牌底下出發，斜斜往下，再延伸到最右邊。
export function guideLine(color = "#d8d4cc") {
  const path = PathBuilder.stroke(1).move_to("0%", "18%").line_to("2.5%", "96%").line_to("100%", "96%").build();
  return div().absolute().inset_0().child(window.paint_path(path, color).size_full());
}
