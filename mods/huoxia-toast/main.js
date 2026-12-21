// 活俠傳報信：取代 Herdr 的通知（layout 根節點 "toast": "huoxia-toast"）。
// 哪個 agent 做完／求援，就由它在 Agent 列表上的那個角色來報信（shared("huoxia.chars")[terminal]）。
// 不是 agent 發的通知（或找不到角色）就由葉雲裳代報。
// Herdr 給通知的大小是固定的（約 400×85，mod.json 的 overlay 尺寸對 toast 無效），所以排成一條：
// 左邊頭像（同 Agent 卡片的裁切）、中間角色名＋一句台詞、右邊兩顆菱形「前往」「略過」。
// 實際通知長這樣：{ title: "Claude Code finished", body: "~ / 1", level: "info",
//   action: { name: "agent.focus", args: { terminal: "t7" } }, overlay }。
// chars.js 是 huoxia-agents/chars.js 的複本（mod 不能跨資料夾 import），改角色表時兩邊一起改。

import { View, div, image, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, run, shared, setShared, agents, terminals } from "herdr";
import { CHARS, sprite, aspectOf, exprOf, faceOf } from "./chars.js";
import { callOf } from "./persona.js";

const CREAM = "#ece6d6";
const SUB = "#a9a597";
const FALLBACK = "girl_2"; // 葉雲裳
// 名字用楷書（fonts/LXGWWenKaiTC-Medium.ttf，霞鶩文楷 TC，有完整繁體；Zhi Mang Xing 是簡體字型會缺字）。
const BRUSH = "LXGW WenKai TC"; // 新字型檔要 Herdr 重開才會載入
// 名字上方的小稱號（遊戲對話框裡的「點蒼明珠」「唐門雜魚」），依 LoM-wiki。
const TITLE = {
  girl_0: "唐門小師妹", girl_1: "杏林仙人", girl_2: "點蒼明珠", girl_3: "飛天門", girl_4: "上官世家",
  girl_5: "奪魄幽蘭", girl_6: "裂骨魔", girl_7: "魏才女", girl_8: "錦香宮",
  player: "唐門雜魚", brother1: "飛俠", brother2: "唐門二師兄", brother3: "唐門掌書使", brother4: "無孔不入", master: "唐門掌門", special3: "蒼松劍客", special999: "縞衣劍少",
};

const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[^\p{L}\p{N}\p{Ps}\p{Pi}])+/u, "").trim();

// 怎麼稱呼使用者：照 persona.js 的 callOf（名字／統一稱呼在報信設定；趙活自己報信就不叫人）。
const call = (key) => { const c = callOf(key); return c ? `${c}，` : ""; };

function mood(p) {
  const title = p.title ?? "";
  if (/\b(finished|is done|done)\b/i.test(title)) return "done";
  if (/needs you|needs input|is waiting|is blocked/i.test(title)) return "blocked";
  return p.level === "error" || p.level === "warning" ? "blocked" : p.level === "success" ? "done" : "info";
}

function words(key, m, where, p) {
  const to = call(key);
  const w = [...where].length > 10 ? [...where].slice(0, 9).join("") + "…" : where;
  if (m === "done") return `${to}「${w}」做完了，來看看吧。`;
  if (m === "blocked") return `${to}我卡在「${w}」了，等你回話！`;
  const title = (p.title ?? "").trim(), body = (p.body ?? "").trim();
  return `${to}${title}${body ? `——${body}` : ""}`;
}

// 菱形按鈕（灰色漸層、淺色框）。
function diamond(size) {
  const pts = [["50%", "0%"], ["100%", "50%"], ["50%", "100%"], ["0%", "50%"]];
  const fill = PathBuilder.fill().add_polygon(pts, true).build();
  const edge = PathBuilder.stroke(1.5).add_polygon([["50%", "4%"], ["96%", "50%"], ["50%", "96%"], ["4%", "50%"]], true).build();
  return div().relative().size(size).flex_none()
    .child(div().absolute().inset_0().child(window.paint_path(fill, Background.linear_gradient(135, Background.stop("#5b6068", 0), Background.stop("#2a2d31", 1))).size_full()))
    .child(div().absolute().inset_0().child(window.paint_path(edge, "#d9dce0").size_full()));
}

// 兩種通知：
// 1. huoxia-agents/talk.js 自己發的「huoxia-talk <status> <terminal>」，body 就是角色台詞（AI 寫的或固定句）→ 照畫。
// 2. Herdr 原本的「Claude Code finished / needs you」→ 藏起來（talk.js 會接著發第 1 種，約晚 6 秒）。
// 其他通知（非 agent）照畫，由葉雲裳代報。
const OURS = /^huoxia-talk (done|blocked) (\S+)(?: (\d+))?$/;

export default class HuoxiaToast extends View {
  init() {
    const p = props() ?? {};
    // Herdr 自己的 agent 通知：交給 talk.js 重發，這則直接關掉。
    this.hidden = !OURS.test(p.title ?? "") && Boolean(p.action?.args?.terminal) && mood(p) !== "info";
    if (this.hidden && p.overlay) closeOverlay(p.overlay);
  }

  render(cx) {
    if (this.hidden) return div();
    const p = props() ?? {};
    const sample = !p.title && !p.body;
    const ours = OURS.exec(p.title ?? "");
    const terminal = ours?.[2] ?? p.action?.args?.terminal ?? null;
    const agent = terminal ? agents().find((a) => a.address === terminal) : null;
    let key = terminal ? (shared("huoxia.chars") ?? {})[terminal] : null;
    if (!key || !CHARS[key]) key = FALLBACK;
    const c = CHARS[key];
    const m = sample ? "done" : ours ? ours[1] : mood(p);
    const where = clean(agent?.title) || agent?.tab_name || (p.body ?? "").trim() || "那邊";
    const text = ours ? (p.body ?? "") : sample ? words(key, "done", "setup-wizard", p) : words(key, m, where, p);
    const program = agent?.program?.name ?? (/^(.+?) (finished|needs|is )/i.exec(p.title ?? "")?.[1] ?? "");
    const close = () => { if (p.overlay) closeOverlay(p.overlay); };
    const go = () => {
      // 視窗開啟失敗時的備用通知也只讀取這一筆。
      if (ours?.[3]) {
        const all = shared("huoxia.reports") ?? [];
        const r = all.find((entry) => entry.id === Number(ours[3]));
        if (!r) { close(); return; }
        if (!r.read) setShared("huoxia.reports", all.map((entry) => entry.id === r.id ? { ...entry, read: true } : entry));
        const term = terminals().find((k) => k.address === terminal);
        const live = r.created != null && term?.created_ms != null
          ? r.created === term.created_ms && term.state === "live"
          : Boolean(r.pane && agents().some((a) => a.address === terminal && a.pane === r.pane));
        if (!live) { close(); return; }
      }
      if (p.action?.name) run(p.action.name, p.action.args ?? {});
      close();
    };

    // 照遊戲對話畫面：底部深色漸層帶、半身立繪在左、稱號＋毛筆大名壓在立繪上、
    // 米白台詞在右、句尾小 ◆、最右兩顆菱形按鈕。
    const H = 84;
    const ex = exprOf(key, m === "info" ? "normal" : m), f = faceOf(key, ex);
    const sh = Math.round(H * 2.9 * f.z), sw = Math.round(sh * aspectOf(key, ex));
    const face = image(sprite(key, m === "info" ? "normal" : m)).absolute()
      .left(Math.round(48 - f.cx * sw)).top(Math.round(30 - f.hy * sh)).w(sw).h(sh);
    const fill = (pts, bg) => div().absolute().inset_0().child(window.paint_path(
      PathBuilder.fill().add_polygon(pts.map(([x, y]) => [`${x}%`, `${y}%`]), true).build(), bg).size_full());
    const RECT = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const band = m === "blocked" ? "#3a120d" : "#050505";

    const button = (id, label, action) => v_flex().id(id).w(34).gap(3).items_center().cursor_pointer()
      .hover((s) => s.opacity(0.8))
      .on_click((_e, cx) => { cx.stop_propagation(); action(); })
      .child(diamond(20))
      .child(div().text_size(10.5).line_height("13px").text_color(CREAM).child(label));

    return div().id("hx-toast").relative().size_full().overflow_hidden().bg("#2a2e33")
      .cursor_pointer().on_click(() => go())
      // 立繪（左，往下被對話帶蓋住）
      .child(div().absolute().left(0).top(0).w(120).h_full().overflow_hidden().child(face))
      // 對話帶：上淡下深，左邊再往右淡出蓋過立繪下半身
      .child(fill(RECT, Background.linear_gradient(180, Background.stop(`${band}10`, 0), Background.stop(`${band}e6`, 1))))
      .child(div().absolute().left(90).top(0).w(60).h_full().child(window.paint_path(
        PathBuilder.fill().add_polygon(RECT.map(([x, y]) => [`${x}%`, `${y}%`]), true).build(),
        Background.linear_gradient(90, Background.stop(`${band}00`, 0), Background.stop(`${band}cc`, 1))).size_full()))
      .child(div().absolute().left(150).right(0).top(0).bottom(0).bg(`${band}cc`))
      // 稱號＋毛筆名字（壓在立繪右下）
      .child(v_flex().absolute().left(64).bottom(9).items_start().gap(0)
        .child(div().font_family(BRUSH).text_size(11).line_height("14px").text_color(m === "blocked" ? "#ff9a85" : "#d8ccb0").child(TITLE[key] ?? ""))
        .child(div().font_family(BRUSH).text_size(23).line_height("26px").whitespace_nowrap().text_color("#f4efe2").child(c.name)))
      // 台詞
      .child(div().absolute().left(146).right(82).top(0).bottom(0).flex().items_center()
        .child(div().text_size(12).line_height("16px").max_h(48).overflow_hidden().text_color(CREAM).child(text)))
      .child(div().absolute().right(86).bottom(5).text_size(7).text_color("#c9ccd1").child("◆"))
      // 菱形按鈕
      .child(h_flex().absolute().right(8).top(0).bottom(0).gap(4).items_center()
        .child(button("hx-go", "前往", go))
        .child(button("hx-skip", "略過", close)));
  }
}
