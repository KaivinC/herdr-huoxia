// 活俠傳報信對話框：照遊戲的劇情對話畫面，橫在工作區最下方。
// 由 huoxia-agents/talk.js 用 openOverlay({ kind: "window", frame: "none" }) 打開；同時只開一則，其他排在 shared("huoxia.sayQueue")，
// 這則關掉時（close()）由這裡開下一則（見 openNext）。
// props = { terminal, key, status, text }。window 型浮層不搶鍵盤、不會像 toast 那樣 5 秒被收掉；
// 這裡自己計時關（秒數來自報信設定，預設 30 秒；設成不自動關時只能手動關）。位置／寬度來自 shared("huoxia.geom")（huoxia-status 量到的工作區）。
// 版面：上面透明，只有立繪的頭肩冒出來；下面一條深色對話帶，稱號＋楷書名字、米白大字台詞、句尾「下一句」記號（菱形疊 V 字，會動）、
// 右邊菱形框（frame-*.png）「前往／略過」。點對話帶＝前往，點透明處＝關掉。
// chars.js / persona.js 是 huoxia-agents 的複本（mod 不能跨資料夾 import）。

import { View, div, image, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, openOverlay, run, agents, shared, setShared } from "herdr";
import { CHARS, sprite, aspectOf, exprOf, faceOf, sayHead, sayHeight, SAY_SCALE } from "./chars.js";
import { reportBook, visitReport } from "./reports.js";

// 浮層高度隨角色而定：chars.js 的 sayHeight(key)（talk.js 開浮層時用）。
const FACE_R = 220; // 立繪臉中心離右緣多遠
const BAND = 132; // 對話帶高
const BRUSH = "LXGW WenKai TC";
const CREAM = "#f1ebdc";
const TITLE = {
  girl_0: "唐門小師妹", girl_1: "杏林仙人", girl_2: "點蒼明珠", girl_3: "飛天門", girl_4: "上官世家",
  girl_5: "奪魄幽蘭", girl_6: "裂骨魔", girl_7: "魏才女", girl_8: "錦香宮",
  player: "唐門雜魚", brother1: "飛俠", brother2: "唐門二師兄", brother3: "唐門掌書使", brother4: "無孔不入", master: "唐門掌門", special3: "蒼松劍客", special999: "縞衣劍少",
};

const poly = (pts) => PathBuilder.fill().add_polygon(pts.map(([x, y]) => [`${x}%`, `${y}%`]), true).build();
const RECT = [[0, 0], [100, 0], [100, 100], [0, 100]];
const paint = (bg) => window.paint_path(poly(RECT), bg).size_full();
const grad = (angle, a, b) => Background.linear_gradient(angle, Background.stop(a, 0), Background.stop(b, 1));

// 右邊按鈕的菱形框（frame-*.png，從 菱形框_預覽.png 去掉棋盤格切出來）：平常金框，滑過去換紅框。
const FRAME = 44;
const frameSrc = (hover) => `mods/huoxia-say/frame-${hover ? "red" : "gold"}.png`;
// 菱形中間的圖示（@2x 圖，畫成一半大）：前往＝切換箭頭、略過＝快轉；滑過換 -hover 版（有光暈，尺寸不同，一律置中）。
const ICON = {
  "hx-go": { src: "icon-change", w: 42, h: 38, hw: 54, hh: 46 },
  "hx-skip": { src: "icon-2x", w: 59, h: 57, hw: 59, hh: 57 },
};
// 滑過判斷：overlay 視窗裡 on_hover／.hover 樣式都不可靠（不是沒反應就是一直亮著），
// 改用 on_window_mouse_move 自己算指標在不在框裡，有變才重畫。
function frameIcon(id, blocked, hover, setHover) {
  const ic = ICON[id];
  const w = (hover ? ic.hw : ic.w) / 2, h = (hover ? ic.hh : ic.h) / 2;
  return div().id(`${id}-frame`).relative().size(FRAME).flex_none()
    .on_window_mouse_move((e, cx) => {
      const q = e.local_position;
      setHover(id, !!q && q.x >= 0 && q.y >= 0 && q.x <= FRAME && q.y <= FRAME, cx);
    })
    .child(image(frameSrc(hover)).absolute().inset_0().size(FRAME))
    .child(image(`mods/huoxia-say/${ic.src}${hover ? "-hover" : ""}.png`).absolute()
      .left((FRAME - w) / 2).top((FRAME - h) / 2).w(w).h(h));
}

// 句尾「下一句」記號：小菱形疊在 V 字上，21 格一輪——前 10 格上下浮動、接著 5 格腳下泛一圈漣漪、最後 6 格靜止。
const NEXT_FRAMES = 21;
const NEXT_GEM = PathBuilder.fill().add_polygon([["50%", "0%"], ["80%", "24%"], ["50%", "48%"], ["20%", "24%"]], true).build();
const NEXT_V = PathBuilder.fill()
  .add_polygon([["0%", "44%"], ["15%", "31%"], ["50%", "64%"], ["85%", "31%"], ["100%", "44%"], ["50%", "100%"]], true).build();
const ELLIPSE = PathBuilder.stroke(1.2)
  .add_polygon(Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [`${50 + 46 * Math.cos(a)}%`, `${50 + 40 * Math.sin(a)}%`];
  }), true).build();

function nextMark(frame) {
  const W = 26, H = 30, IW = 16, IH = 18;
  const bob = frame < 10 ? Math.round(Math.sin((frame / 10) * Math.PI * 2) * 2) : 0;
  const mark = div().absolute().left((W - IW) / 2).top(2 + bob).w(IW).h(IH)
    .child(div().absolute().inset_0().child(window.paint_path(NEXT_GEM, CREAM).size_full()))
    .child(div().absolute().inset_0().child(window.paint_path(NEXT_V, CREAM).size_full()));
  let box = div().relative().w(W).h(H).flex_none();
  if (frame >= 10 && frame < 15) {
    const k = (frame - 10) / 4; // 0 → 1：圈越擴越大、越來越淡
    const rw = Math.round(14 + 12 * k), rh = Math.round(4 + 3 * k);
    const alpha = Math.round((1 - 0.75 * k) * 255).toString(16).padStart(2, "0");
    box = box.child(div().absolute().left((W - rw) / 2).top(2 + IH - rh / 2).w(rw).h(rh)
      .child(window.paint_path(ELLIPSE, `${CREAM}${alpha}`).size_full()));
  }
  return box.child(mark);
}

// 排隊的下一則：跳過已經不用報的（那個 Agent 不在了，或狀態變了：功成後已經看過、求援已經解決），開第一則還要報的。
// 開的位置和 talk.js 的 sayOpenSpec 一樣算（mod 不能跨資料夾 import，兩邊一起改）。
function openNext() {
  const queue = [...(shared("huoxia.sayQueue") ?? [])];
  const live = new Map(agents().map((a) => [a.address, a.status]));
  const read = new Set((shared("huoxia.reports") ?? []).filter((r) => r.read).map((r) => r.id));
  let item;
  while ((item = queue.shift())) {
    if (read.has(item.reportId)) continue;
    if (item.preview || !item.terminal || live.get(item.terminal) === item.status) break;
  }
  setShared("huoxia.sayQueue", queue);
  if (!item) return;
  const g = shared("huoxia.geom"), h = sayHeight(item.key);
  const spec = { mod: "huoxia-say", kind: "window", frame: "none", height: h, props: item };
  if (g?.w && g.z) Object.assign(spec, { width: g.w, at: { x: g.x, y: Math.max(0, Math.round(g.y - h * g.z)) } });
  else spec.width = 0.8;
  try { setShared("huoxia.sayOpen", { id: openOverlay(spec), terminal: item.terminal }); } catch {}
}

export default class HuoxiaSay extends View {
  init(_props, cx) {
    const p = props() ?? {};
    if (!p.status) return; // 從狀態列或指令面板開啟的是報信簿。
    if (p.overlay) setShared("huoxia.sayOpen", { id: p.overlay, terminal: p.terminal ?? null });
    // ms：停多久自動關（報信設定的「對話框停留」）；0＝不自動關，要使用者按略過、前往或點透明處。
    if (p.overlay && p.ms !== 0) cx.timer.after(p.ms ?? 30000, () => closeOverlay(p.overlay));
    this.frame = 0;
    cx.timer.every(80, (cx) => { this.frame = (this.frame + 1) % NEXT_FRAMES; cx.notify(); });
  }

  // 這則關掉了（不管怎麼關的）：清掉「開著」的紀錄，換排隊的下一則。
  async close() {
    const p = props() ?? {};
    if (!p.status || !p.overlay || shared("huoxia.sayOpen")?.id !== p.overlay) return;
    setShared("huoxia.sayOpen", null);
    openNext();
  }

  render() {
    const p = props() ?? {};
    if (!p.status) return reportBook(this);
    const key = CHARS[p.key] ? p.key : "girl_2";
    const c = CHARS[key];
    const m = p.status === "blocked" ? "blocked" : "done";
    const close = () => { if (p.overlay) closeOverlay(p.overlay); };
    const waiting = (shared("huoxia.sayQueue") ?? []).length;
    const go = () => {
      if (p.reportId) visitReport(p.reportId);
      else if (p.terminal) run("agent.focus", { terminal: p.terminal });
      close();
    };

    // 半身立繪放右邊：臉中心離右緣 FACE_R，頭在浮層上緣下方一點，身體往下被對話帶蓋住、超出的裁掉。
    // 立繪放大 SAY_SCALE 倍；浮層高＝頭頂空間 sayHead(key)＋臉到對話帶＋對話帶（chars.js sayHeight）。
    const ex = exprOf(key, m), f = faceOf(key, ex);
    const sh = Math.round(864 * f.z * SAY_SCALE), sw = Math.round(sh * aspectOf(key, ex));
    const headY = sayHead(key); // 頭髮高的角色浮層比較高（talk.js 用 sayHeight 開）
    const face = image(sprite(key, m)).absolute()
      .right(Math.round(FACE_R - (1 - f.cx) * sw)).top(Math.round(headY - f.hy * sh)).w(sw).h(sh);

    const ink = m === "blocked" ? "#2a0c09" : "#050505";
    const setHover = (id, inside, cx) => {
      const next = inside ? id : (this.hover === id ? null : this.hover);
      if (next !== this.hover) { this.hover = next; cx.notify(); }
    };
    const button = (id, label, action) => v_flex().id(id).w(52).gap(3).items_center().cursor_pointer()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); action(); })
      .child(frameIcon(id, m === "blocked", this.hover === id, setHover))
      .child(div().text_size(13).text_color(CREAM).child(label));

    return div().id("hx-say").relative().size_full().overflow_hidden()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()) // 不要讓按一下變成拖動浮層
      .on_click(() => close())
      .child(face)
      // 對話帶：上緣 36px 柔邊，下面實色
      .child(div().id("hx-band").absolute().left(0).right(0).bottom(0).h(BAND).cursor_pointer()
        .on_click((_e, cx) => { cx.stop_propagation(); go(); })
        .child(div().absolute().left(0).right(0).top(0).h(36).child(paint(grad(180, `${ink}00`, `${ink}d0`))))
        .child(div().absolute().left(0).right(0).top(36).bottom(0).child(paint(grad(180, `${ink}d0`, `${ink}f0`))))
        // 稱號＋名字（立繪在右，字從左邊開始）
        .child(h_flex().absolute().left(56).top(16).gap(12).items_end()
          .child(div().font_family(BRUSH).text_size(30).line_height("34px").whitespace_nowrap().text_color("#f6f0e2").child(c.name))
          .child(div().font_family(BRUSH).text_size(14).line_height("22px").text_color(m === "blocked" ? "#ff9a85" : "#e0a464").child(TITLE[key] ?? "")))
        // 台詞
        .child(div().absolute().left(56).right(FACE_R + 300).top(58)
          .child(h_flex().items_end().gap(6)
            .child(div().max_w(820).text_size(18).line_height("28px").max_h(56).overflow_hidden().text_color(CREAM)
              .child(p.text ?? ""))
            .child(div().mb(-2).child(nextMark(this.frame ?? 0)))))
        // 排隊中的報信數（略過或前往後會接著跳出來）
        .when(waiting > 0, (el) => el.child(div().absolute().right(FACE_R + 150).top(12).w(114).text_center()
          .text_size(12).text_color("#cfc6b0").child(`後面還有 ${waiting} 則`)))
        // 菱形按鈕
        .child(h_flex().absolute().right(FACE_R + 150).top(0).bottom(0).gap(10).items_center()
          .child(button("hx-go", "前往", go))
          .child(button("hx-skip", "略過", close))));
  }
}
