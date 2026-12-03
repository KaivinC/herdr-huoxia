import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, run, props, window, shared, setShared, updates, layout } from "herdr";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
function toggleSidebar() {
  const sidebar = find(layout(), "sidebar");
  if (!narrow()) setShared("sidebar.width", sidebar?.size?.px);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : (sidebar?.min ?? 84) });
}

export default class WorkspaceChrome extends View {
  button(id, label, action) {
    const t = theme();
    return div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(label);
  }
  render() {
    const t = theme();
    const collapsed = narrow();
    // 側欄和工作區之間的細長條（layout 的 sidebar-handle）：側欄開著時中間一個「‹」小把手，點了收起側欄；
    // 收起來後整條留在最左邊，點哪裡都打開。工作區左邊那條分隔線也由這裡畫（root 的 divider 設成 0）。
    if (props()?.handle) {
      const hidden = Boolean(find(layout(), "sidebar")?.hidden);
      const tab = div().w(12).h(52).flex().items_center().justify_center().rounded(3)
        .bg(this.hoverHandle ? "#c9ccd133" : "#c9ccd114").text_color(this.hoverHandle ? t.foreground : t.muted)
        .child(svg(`mods/huoxia-chrome/chevron-${hidden ? "right" : "left"}.svg`).size(11));
      const hover = (h, cx) => { if (this.hoverHandle !== h) { this.hoverHandle = h; cx.notify(); } };
      return v_flex().size_full().items_center().justify_center().bg(t.chrome).border_r(1).border_color(t.border)
        .when(hidden, el => el.id("sidebar-strip").cursor_pointer().tooltip("打開側欄").on_hover(hover)
          .hover(s => s.bg(t.hover)).on_click(() => run("layout.show", { id: "sidebar" })).child(tab))
        .when(!hidden, el => el.child(tab.id("sidebar-collapse").cursor_pointer().tooltip("收合側欄").on_hover(hover)
          .on_click(() => run("layout.hide", { id: "sidebar" }))));
    }
    if (props()?.footer) {
      const row = (id, icon, label, dim, action) => h_flex().id(id).h(28).px(8).gap(9).items_center().rounded(8)
        .when(collapsed, el => el.relative().w(32).px(0).justify_center().tooltip(label))
        .text_color(dim ? t.dim : t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
        .on_click(action).child(svg(`mods/huoxia-chrome/${icon}.svg`).size(14))
        .when(!collapsed, el => el.child(label));
      const ready = div().size(6).rounded_full().bg(t.accent);
      return v_flex().size_full().bg(t.chrome).border_t(1).border_color(t.border).px(8).pt(4).pb(8).text_size(13)
        .when(collapsed, el => el.px(0).items_center())
        .child(row("settings", "settings", "系統", false, () => run("app.settings"))
          .when(Boolean(updates().app.ready), el => el.child(collapsed ? ready.absolute().top(5).right(6) : ready)))
        .child(row("machine", "plus", "拜訪他處", true, () => run("mod.open", { name: "machine-add" })));
    }
    return h_flex().size_full().bg(t.chrome).pl(collapsed ? 6 : 14).pr(10).gap(4).items_center().text_size(13.5)
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(!collapsed, el => el.child(h_flex().flex_1().gap(8).items_center().child(image("frame/welcome/herdr.png").size(20).rounded(5)).child(div().font_semibold().text_color(t.foreground).child("Herdr"))))
      .when(!collapsed, el => el.child(this.button("search", svg("mods/huoxia-chrome/search.svg").size(15), () => run("mod.open", { name: "picker" }))))
      // On the macOS rail the traffic lights fill the row; the agents list's » unfolds it.
      .when(!(collapsed && window()?.platform === "macos"), el => el.child(this.button("sidebar-toggle", svg("mods/huoxia-chrome/sidebar.svg").size(15), toggleSidebar)));
  }
}
