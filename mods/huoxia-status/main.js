// 活俠傳底部狀態列：「本機 ◆ 分支 ◆ 3 Agent · 1 人求援 …… Ctrl+Shift+P 指令」。
// 從 workspace-status 複製來改的；字改中文、用菱形分隔、底色半透明讓背景圖透出來。
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, agents, terminals, theme, run, window, keys, settings, shared, setShared } from "herdr";

const CREAM = "#ece6d6";
const DIM = "#a9a597";

export default class HuoxiaStatus extends View {
  hint() {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    const key = parts && parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("");
    return key ? `${key}  指令` : "指令";
  }

  render() {
    const t = theme();
    const space = spaces().find((s) => s.active);
    const list = agents();
    // 沒有 pane 的 sub-agent 不在 agents() 裡：卡住的也算進求援人數。
    const listed = new Set(list.map((a) => a.address)), terms = terminals(), byAddr = new Map(terms.map((k) => [k.address, k]));
    const under = (k, n = 0) => n < 20 && Boolean(k?.parent) && (listed.has(k.parent) || under(byAddr.get(k.parent), n + 1));
    const subsBlocked = terms.filter((k) => k.state === "live" && !listed.has(k.address) && (k.status === "blocked" || k.status === "error") && under(k)).length;
    const needs = list.filter((a) => a.status === "blocked").length + subsBlocked;
    const sep = () => div().text_size(8).text_color("#e0782a").child("◆");
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`mods/workspace-chrome/${icon}.svg`).size(13)).child(text);
    // 記下工作區底邊在視窗中的位置（游標一動就量），報信對話框（huoxia-say）照它擺。
    const measure = (e) => {
      const b = e.bounds, z = settings()?.zoom ?? 1;
      if (!b) return;
      // openOverlay 的 at 是視窗原始像素（不乘 zoom），width/height 會乘 zoom：x/y 存原始值，w 存除過 zoom 的。
      const g = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width / z), z };
      const old = shared("huoxia.geom");
      if (!old || old.x !== g.x || old.y !== g.y || old.w !== g.w || old.z !== g.z) setShared("huoxia.geom", g);
    };
    return h_flex().id("hx-status").size_full().px(14).on_window_mouse_move((e) => measure(e)).gap(10).items_center().bg("#0e1013b3").border_t(1).border_color("#c9ccd126")
      .text_size(12).text_color(CREAM)
      .child(label(space?.machine ? "server" : "monitor", space?.machine ?? "本機"))
      .when(Boolean(space?.branch), (el) => el.child(sep()).child(label("branch", space.branch)))
      .child(sep())
      .child(div().child(`${list.length} Agent`))
      .when(needs > 0, (el) => el.child(div().text_color(t.blocked).child(`· ${needs} 人求援`)))
      .child(div().flex_1())
      .child(div().id("palette").cursor_pointer().text_color(DIM).hover((s) => s.text_color(CREAM))
        .on_click(() => run("app.palette")).child(this.hint()));
  }
}
