import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, terminals, run, props, closeOverlay, shared, setShared, theme } from "herdr";
import { CHARS, exprOf, faceFile } from "./chars.js";

const PAGE_SIZE = 30;
const FACE_SIZE = 44;
// 舊報信只存角色名字，仍可用當時的角色與狀態找回頭像。
const keyByName = new Map(Object.entries(CHARS).map(([key, c]) => [c.name, key]));
const reports = () => shared("huoxia.reports") ?? [];

// 終端位址會重用。優先比對建立時間，舊版 core 沒提供時用當時的 pane。
function available(record, agent, term) {
  if (record.created != null && term?.created_ms != null) {
    return record.created === term.created_ms && term.state === "live";
  }
  return Boolean(record.pane && agent?.pane === record.pane);
}

export function visitReport(id) {
  const all = reports(), record = all.find((r) => r.id === id);
  if (!record) return false;
  if (!record.read) setShared("huoxia.reports", all.map((r) => r.id === id ? { ...r, read: true } : r));
  const agent = agents().find((a) => a.address === record.terminal);
  const term = terminals().find((t) => t.address === record.terminal);
  if (!available(record, agent, term)) return false;
  run("agent.focus", { terminal: record.terminal });
  return true;
}

function timestamp(ms) {
  const d = new Date(ms), pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function reportBook(view) {
  const t = theme(), all = reports();
  const live = new Map(agents().map((a) => [a.address, a]));
  const terms = new Map(terminals().map((k) => [k.address, k]));
  const page = view.page ?? 0, start = page * PAGE_SIZE;
  const close = () => { if (props()?.overlay) closeOverlay(props().overlay); };
  const button = (id, label, action) => div().id(id).px(6).py(2).rounded(4).cursor_pointer()
    .hover((s) => s.bg(t.hover)).on_click((_e, cx) => action(cx)).child(label);
  const row = (r) => {
    const canGo = available(r, live.get(r.terminal), terms.get(r.terminal));
    const key = CHARS[r.characterKey] ? r.characterKey : keyByName.get(r.character);
    const details = v_flex().flex_1().min_w(0).gap(4)
      .child(h_flex().gap(8).items_center().text_size(12)
        .child(div().flex_none().text_color(t.dim).child(timestamp(r.at)))
        .child(div().flex_none().text_color(r.status === "blocked" ? t.blocked : t.done).child(r.status === "blocked" ? "求援" : "功成"))
        .child(div().flex_1().min_w(0).truncate().tooltip(r.task).font_bold().child(`${r.character} · ${r.task}`))
        .when(!r.read, (el) => el.child(div().text_color(t.accent).child("未讀"))))
      .child(div().text_size(14).whitespace_normal().child(r.text))
      .child(div().text_size(11).text_color(t.dim).child(canGo ? "前往 Agent ›"
        : r.read ? "Agent 目前不在線上" : "Agent 目前不在線上 · 點此標為已讀"));
    return h_flex().id(`report-${r.id}`).flex_none().items_center().gap(10).px(10).py(8).border_b(1).border_color(t.border)
      .when(canGo || !r.read, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click(() => { if (visitReport(r.id)) close(); }))
      .when(Boolean(key), (el) => el.child(div().size(FACE_SIZE).flex_none().overflow_hidden()
        .bg(CHARS[key].tile).border(1).border_color(t.input)
        .child(image(faceFile(key, r.expression ?? exprOf(key, r.status), FACE_SIZE)).size_full())))
      .child(details);
  };
  return v_flex().size_full().p(12).gap(8).bg(t.popover).text_color(t.foreground)
    .child(h_flex().items_center().child(div().flex_1().text_size(16).font_bold().child("報信簿"))
      .when(all.some((r) => !r.read), (el) => el.child(button("book-read-all", "全部標為已讀", () => {
        setShared("huoxia.reports", reports().map((r) => r.read ? r : { ...r, read: true }));
      })))
      .child(button("book-close", "關閉", close)))
    .when(!all.length, (el) => el.child(div().px(10).py(12).text_color(t.dim).child("尚無報信紀錄。")))
    .child(v_flex().id(`report-page-${page}`).flex_1().min_h(0).overflow_y_scrollbar()
      .children(all.slice(start, start + PAGE_SIZE).map(row)))
    .when(all.length > PAGE_SIZE, (el) => el.child(h_flex().gap(8).items_center().text_size(12)
      .when(page > 0, (bar) => bar.child(button("book-prev", "上一頁", (cx) => { view.page = page - 1; cx.notify(); })))
      .child(div().flex_1().child(`第 ${page + 1} / ${Math.ceil(all.length / PAGE_SIZE)} 頁`))
      .when(start + PAGE_SIZE < all.length, (bar) => bar.child(button("book-next", "下一頁", (cx) => { view.page = page + 1; cx.notify(); })))));
}
