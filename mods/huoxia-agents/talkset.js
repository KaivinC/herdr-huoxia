// 報信設定（「活俠傳：報信設定」打開的小視窗）。存在 shared("huoxia.talk")：
//   { on: true,           // 要不要跳報信對話框
//     source: "ai",       // "ai"＝用選定模型寫台詞；"fixed"＝固定句
//     model: "gpt-6-luna",
//     name: "",           // 你的名字（空＝趙活）：角色的叫法照它套，例如 {姓}師兄、阿{名}
//     call: "" }          // 統一稱呼（空＝各角色自己的叫法）；唐錚的「廢物」不受影響
// talk.js 讀它決定怎麼寫台詞；main.js 讀 on 決定要不要報。

import { div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { shared, setShared, closeOverlay, props, theme } from "herdr";
import { CHARS } from "./chars.js";
import { callOf } from "./persona.js";

export const TALK_DEFAULT = { on: true, source: "ai", model: "gpt-6-luna", name: "", call: "" };
export function talkSettings() {
  const settings = { ...TALK_DEFAULT, ...(shared("huoxia.talk") ?? {}) };
  if (settings.model !== "sonnet") settings.model = TALK_DEFAULT.model;
  return settings;
}

const MODELS = [["gpt-6-luna", "Codex Luna", "使用 Codex 額度"], ["sonnet", "Claude Sonnet", "使用 Claude Code 額度"]];

export function talkSettingsView() {
  const t = theme(), s = talkSettings();
  const set = (patch) => setShared("huoxia.talk", { ...s, ...patch });
  const opt = (id, on, title, sub, click) => h_flex().id(id).gap(10).px(10).py(7).items_center().cursor_pointer()
    .border(1).border_color(on ? t.accent : t.input).when(on, (el) => el.bg(t.selected)).hover((x) => x.bg(t.hover))
    .on_click(click)
    .child(div().size(10).flex_none().rounded(5).border(1).border_color(on ? t.accent : t.muted).when(on, (el) => el.bg(t.accent)))
    .child(v_flex().gap(1).child(div().text_size(13).child(title)).child(div().text_size(11.5).text_color(t.muted).child(sub)));
  const label = (s) => div().pt(4).text_size(11.5).text_color(t.dim).child(s);

  return v_flex().size_full().p(14).gap(6).bg(t.popover).text_color(t.foreground)
    .child(h_flex().items_center()
      .child(div().flex_1().text_size(15).font_bold().child("報信設定"))
      .child(div().id("ts-close").px(10).py(3).text_size(12).border(1).border_color(t.input).cursor_pointer()
        .hover((x) => x.bg(t.hover)).on_click(() => closeOverlay(props().overlay)).child("關閉")))
    .child(label("Agent 功成／求援時"))
    .child(opt("ts-on", s.on, "跳出角色對話框", "由那個 Agent 的角色來報信", () => set({ on: true })))
    .child(opt("ts-off", !s.on, "不報信", "只保留 Herdr 原本的提示音", () => set({ on: false })))
    .when(s.on, (el) => el
      .child(addressView(label))
      .child(label("台詞怎麼來"))
      .child(opt("ts-ai", s.source === "ai", "由模型寫台詞",
        "把終端機末段交給下方模型，每則會使用該帳號的額度", () => set({ source: "ai" })))
      .child(opt("ts-fixed", s.source === "fixed", "固定句", "直接顯示角色台詞，不傳送終端機內容", () => set({ source: "fixed" })))
      .when(s.source === "ai", (el) => el
        .child(label("模型"))
        .child(h_flex().gap(6).children(MODELS.map(([m, name, sub]) =>
          opt(`ts-m-${m}`, s.model === m, name, sub, () => set({ model: m })).flex_1())))));
}

// 文字欄（名字、統一稱呼）：打字時直接存回 shared("huoxia.talk")。
// InputState 只能在 View 的 init() 建：main.js 開報信設定時呼叫 initTalkInputs()。
const inputs = {};
export function initTalkInputs() {
  for (const [f, ph] of [["name", "趙活"], ["call", "留空＝各角色自己的叫法，例如 老大"]]) {
    const st = inputs[f] = InputState.new({ value: talkSettings()[f] ?? "", placeholder: ph });
    st.on("change", () => setShared("huoxia.talk", { ...talkSettings(), [f]: st.value().trim() }));
  }
}
function field(field) {
  const st = inputs[field];
  if (!st) return div();
  const t = theme();
  return Input.new(st).h(30).px(8).border(1).border_color(t.input).bg(t.background).text_size(13).text_color(t.foreground);
}

const SAMPLE = ["girl_1", "girl_2", "girl_3", "girl_4", "girl_8", "brother1", "brother2"];
function addressView(label) {
  const t = theme();
  return v_flex().gap(6)
    .child(label("怎麼稱呼你"))
    .child(h_flex().gap(8).items_center()
      .child(div().w(64).flex_none().text_size(12.5).child("你的名字"))
      .child(div().flex_1().child(field("name"))))
    .child(h_flex().gap(8).items_center()
      .child(div().w(64).flex_none().text_size(12.5).child("統一稱呼"))
      .child(div().flex_1().child(field("call"))))
    .child(div().text_size(11.5).text_color(t.muted)
      .child(SAMPLE.map((k) => `${CHARS[k].name}→${callOf(k)}`).join("　") + "（唐錚的口頭禪不改）"));
}
