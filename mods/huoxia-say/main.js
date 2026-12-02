// 活俠傳報信對話框：照遊戲的劇情對話畫面，橫在工作區最下方。
// 由 huoxia-agents/talk.js 用 openOverlay({ kind: "window", frame: "none", key: "huoxia-say" }) 打開，
// props = { terminal, key, status, text }。window 型浮層不搶鍵盤、不會像 toast 那樣 5 秒被收掉；
// 這裡自己計時 12 秒關。位置／寬度來自 shared("huoxia.geom")（huoxia-status 量到的工作區）。
// 版面：上面透明，只有立繪的頭肩冒出來；下面一條深色對話帶，稱號＋楷書名字、米白大字台詞、句尾 ◆、
// 右邊菱形「前往／略過」。點對話帶＝前往，點透明處＝關掉。
// chars.js / persona.js 是 huoxia-agents 的複本（mod 不能跨資料夾 import）。

import { View, div, image, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, run } from "herdr";
import { CHARS, sprite, aspectOf, exprOf, faceOf, sayHead } from "./chars.js";

// 浮層高度隨角色而定：chars.js 的 sayHeight(key)（talk.js 開浮層時用）。
const FACE_R = 220; // 立繪臉中心離右緣多遠
const BAND = 132; // 對話帶高
const BRUSH = "LXGW WenKai TC";
const CREAM = "#f1ebdc";
const TITLE = {
  girl_0: "唐門小師妹", girl_1: "杏林仙人", girl_2: "點蒼明珠", girl_3: "飛天門", girl_4: "上官世家",
  girl_5: "奪魄幽蘭", girl_6: "裂骨魔", girl_7: "魏才女", girl_8: "錦香宮",
  player: "唐門雜魚", brother1: "飛俠", brother2: "唐門二師兄", brother3: "唐門掌書使", brother4: "無孔不入", master: "唐門掌門",
};

const poly = (pts) => PathBuilder.fill().add_polygon(pts.map(([x, y]) => [`${x}%`, `${y}%`]), true).build();
const RECT = [[0, 0], [100, 0], [100, 100], [0, 100]];
const paint = (bg) => window.paint_path(poly(RECT), bg).size_full();
const grad = (angle, a, b) => Background.linear_gradient(angle, Background.stop(a, 0), Background.stop(b, 1));

function diamond(size) {
  const fill = PathBuilder.fill().add_polygon([["50%", "0%"], ["100%", "50%"], ["50%", "100%"], ["0%", "50%"]], true).build();
  const edge = PathBuilder.stroke(1.5).add_polygon([["50%", "4%"], ["96%", "50%"], ["50%", "96%"], ["4%", "50%"]], true).build();
  return div().relative().size(size).flex_none()
    .child(div().absolute().inset_0().child(window.paint_path(fill, grad(135, "#5b6068", "#2a2d31")).size_full()))
    .child(div().absolute().inset_0().child(window.paint_path(edge, "#d9dce0").size_full()));
}

export default class HuoxiaSay extends View {
  init(_props, cx) {
    const p = props() ?? {};
    if (p.overlay) cx.timer.after(p.ms ?? 12000, () => closeOverlay(p.overlay));
  }

  render() {
    const p = props() ?? {};
    const key = CHARS[p.key] ? p.key : "girl_2";
    const c = CHARS[key];
    const m = p.status === "blocked" ? "blocked" : "done";
    const close = () => { if (p.overlay) closeOverlay(p.overlay); };
    const go = () => { if (p.terminal) run("agent.focus", { terminal: p.terminal }); close(); };

    // 半身立繪放右邊：臉中心離右緣 FACE_R，頭在浮層上緣下方一點，身體往下被對話帶蓋住、超出的裁掉。
    // 立繪大小固定；浮層高＝頭以下固定 288px＋頭頂空間 sayHead(key)。
    const ex = exprOf(key, m), f = faceOf(key, ex);
    const sh = Math.round(864 * f.z), sw = Math.round(sh * aspectOf(key, ex));
    const headY = sayHead(key); // 頭髮高的角色浮層比較高（talk.js 用 sayHeight 開）
    const face = image(sprite(key, m)).absolute()
      .right(Math.round(FACE_R - (1 - f.cx) * sw)).top(Math.round(headY - f.hy * sh)).w(sw).h(sh);

    const ink = m === "blocked" ? "#2a0c09" : "#050505";
    const button = (id, label, action) => v_flex().id(id).w(46).gap(5).items_center().cursor_pointer()
      .hover((s) => s.opacity(0.8))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); action(); })
      .child(diamond(30))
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
          .child(div().max_w(820).text_size(18).line_height("28px").max_h(56).overflow_hidden().text_color(CREAM)
            .child(`${p.text ?? ""}　◆`)))
        // 菱形按鈕
        .child(h_flex().absolute().right(FACE_R + 150).top(0).bottom(0).gap(10).items_center()
          .child(button("hx-go", "前往", go))
          .child(button("hx-skip", "略過", close))));
  }
}
