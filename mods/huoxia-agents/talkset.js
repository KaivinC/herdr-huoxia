// 報信設定（「活俠傳：報信設定」打開的小視窗）。存在 shared("huoxia.talk")：
//   { on: true,           // 要不要跳報信對話框
//     source: "ai",       // "ai"＝叫本機 Claude Code 依角色個性寫一句；"fixed"＝固定句，不呼叫 Claude
//     model: "haiku" }    // source 是 ai 時用哪個模型
// talk.js 讀它決定怎麼寫台詞；main.js 讀 on 決定要不要報。

import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { shared, setShared, closeOverlay, props, theme } from "herdr";

export const TALK_DEFAULT = { on: true, source: "ai", model: "haiku" };
export const talkSettings = () => ({ ...TALK_DEFAULT, ...(shared("huoxia.talk") ?? {}) });

const MODELS = [["haiku", "Haiku", "快、省額度（建議）"], ["sonnet", "Sonnet", "比較會寫，較慢、較耗額度"]];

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
      .child(label("台詞怎麼來"))
      .child(opt("ts-ai", s.source === "ai", "本機 Claude Code 寫",
        "終端機最後 60 行交給 claude -p，每則用一點額度、約 5 秒", () => set({ source: "ai" })))
      .child(opt("ts-fixed", s.source === "fixed", "固定句", "不呼叫 Claude、不送出終端機內容，馬上跳出", () => set({ source: "fixed" })))
      .when(s.source === "ai", (el) => el
        .child(label("模型"))
        .child(h_flex().gap(6).children(MODELS.map(([m, name, sub]) =>
          opt(`ts-m-${m}`, s.model === m, name, sub, () => set({ model: m })).flex_1())))));
}
