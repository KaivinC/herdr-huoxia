// 活俠傳：換表情。隨時幫每個角色挑四種狀態（修練中／功成／求援／歇息）用哪張立繪。
// 從指令面板「活俠傳：換表情」或頭像選角色視窗的「換表情…」打開（props.key = 先顯示哪個角色）。
// 選擇存在 shared("huoxia.expr") = { [key]: { [status]: expr } }，各 mod 的 chars.js exprOf() 會優先用它；
// 「還原」刪掉這個角色的選擇，回到 chars.js 的預設。表情清單直接讀 assets/huoxia/<group>/<key>/ 裡有哪些圖。
// chars.js 是 huoxia-agents/chars.js 的複本（mod 不能跨資料夾 import）。

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, shared, setShared, appHome, theme, checking } from "herdr";
import * as fs from "fs/promises";
import { CHARS, STATES, exprOf, spriteFile, crop } from "./chars.js";

const WORD_STATE = { working: "修練中", done: "功成", blocked: "求援", idle: "歇息" };
const HINT = { working: "正在工作", done: "做完了", blocked: "需要你回話", idle: "閒著" };
const COLOR = { working: "#e0a464", done: "#9cc49a", blocked: "#ff7a66", idle: "#8d9096" };
const CREAM = "#ece6d6", DIM = "#a9a597", ACCENT = "#e0782a";

// 表情英文名 → 中文（看不懂的就照原名）
const WORD = { normal: "平常", laugh: "笑", close: "閉", eye: "眼", eyes: "眼", nervous: "緊張", angry: "生氣", sad: "難過", cry: "哭", shy: "害羞",
  gloomy: "陰沉", tired: "疲倦", serious: "認真", shock: "驚", doubt: "疑惑", proud: "得意", hurt: "受傷", blood: "流血", special: "特別",
  dress: "盛裝", child: "小時", childhood: "小時", old: "從前", exciting: "興奮", gamer: "玩家", pray: "祈求", sick: "病", stick: "拿棍",
  down: "垂", norseblood: "鼻血", scary: "可怕", kick: "踢", berserk: "狂暴", messy: "凌亂", drunk: "醉", love: "愛", block: "撐傘",
  droopy: "無精打采", squint: "瞇眼", endure: "忍", fist: "拳", haggard: "憔悴", discouraged: "沮喪", glasses: "眼鏡", swim: "泳裝", bag: "背包",
  full: "全身", sword: "劍", drumstick: "雞腿", diffident: "畏縮", attack: "出手", determined: "決心", revel: "陶醉", suck: "挫", stupid: "呆",
  hat: "戴帽", mask: "面具", head: "頭", back: "背影", caught: "被抓", thief: "賊", ranger: "遊俠", brother: "師兄", hero: "英雄",
  landing: "落地", god: "神", thunder: "雷", unarmed: "空手", map: "地圖", half: "半", backstage: "幕後", girl8: "", mega: "巨大",
  section: "段落", cry_laugh: "破涕為笑", close_eye_laugh: "閉眼笑" };
function label(e) {
  if (WORD[e]) return WORD[e];
  return e.split("_").map((p) => { const m = /^([a-z]+?)(\d*)$/.exec(p); return m ? (WORD[m[1]] ?? m[1]) + (m[2] || "") : p; }).join("");
}

function face(key, e, box, border) {
  const c = CHARS[key], r = crop(key, box, null, e);
  return div().relative().size(box).flex_none().overflow_hidden().bg(c.tile).border(border ? 2 : 1).border_color(border ?? "#33373e")
    .child(image(spriteFile(key, e)).absolute().left(r.left).top(r.top).w(r.w).h(r.h));
}

export default class HuoxiaExpr extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.key = CHARS[p.key] ? p.key : "girl_0";
    this.state = "done";
    this.list = {};
    if (checking()) return;
    cx.spawn(async (cx) => {
      for (const k of Object.keys(CHARS)) {
        try {
          const names = await fs.readdir(`${appHome()}/assets/huoxia/${CHARS[k].group}/${k}`);
          this.list[k] = names.filter((n) => n.endsWith(".webp")).map((n) => n.slice(0, -5))
            .sort((a, b) => (a === "normal" ? -1 : b === "normal" ? 1 : a.localeCompare(b)));
        } catch { this.list[k] = ["normal"]; }
      }
      cx.notify();
    });
  }

  choose(e) {
    const all = { ...(shared("huoxia.expr") ?? {}) };
    all[this.key] = { ...(all[this.key] ?? {}), [this.state]: e };
    setShared("huoxia.expr", all);
    const i = STATES.indexOf(this.state);
    if (i < STATES.length - 1) this.state = STATES[i + 1]; // 選完跳下一個狀態
  }

  reset() {
    const all = { ...(shared("huoxia.expr") ?? {}) };
    delete all[this.key];
    setShared("huoxia.expr", all);
  }

  render() {
    const p = props() ?? {};
    const t = theme();
    const key = this.key, c = CHARS[key];
    const mine = (shared("huoxia.expr") ?? {})[key] ?? {};
    const cur = exprOf(key, this.state);
    const used = {};
    for (const s of STATES) (used[exprOf(key, s)] ??= []).push(s);

    const roster = h_flex().gap(4).flex_wrap().children(Object.keys(CHARS).map((k) =>
      v_flex().id(`who-${k}`).items_center().gap(2).cursor_pointer().hover((s) => s.opacity(0.85))
        .on_click((_e, cx) => { this.key = k; cx.notify(); })
        .child(face(k, "normal", 38, k === key ? ACCENT : null))
        .child(div().text_size(10.5).text_color(k === key ? CREAM : DIM).child(CHARS[k].name))));

    const slots = h_flex().gap(10).children(STATES.map((s) => {
      const e = exprOf(key, s), on = s === this.state;
      return v_flex().id(`slot-${s}`).flex_1().gap(4).p(6).cursor_pointer()
        .bg(on ? COLOR[s] + "26" : "#121418").border(on ? 2 : 1).border_color(on ? COLOR[s] : "#33373e")
        .on_click((_e, cx) => { this.state = s; cx.notify(); })
        .child(h_flex().justify_between().items_baseline()
          .child(div().text_size(15).font_bold().text_color(COLOR[s]).child(WORD_STATE[s]))
          .child(div().text_size(10.5).text_color(DIM).child(HINT[s])))
        .child(h_flex().gap(8).items_center()
          .child(face(key, e, 64))
          .child(v_flex().min_w(0)
            .child(div().text_size(12.5).text_color(CREAM).child(label(e)))
            .child(div().text_size(10.5).text_color(DIM).truncate().child(e))
            .when(Boolean(mine[s]), (el) => el.child(div().text_size(10).text_color(ACCENT).child("你選的")))));
    }));

    const items = this.list[key] ?? [];
    const grid = div().id("hx-grid").flex_1().min_h(0).overflow_y_scrollbar()
      .child(div().flex().flex_wrap().gap(8).pb(4).children(items.map((e) =>
        v_flex().id(`e-${e}`).w(84).gap(2).cursor_pointer().hover((s) => s.opacity(0.85))
          .on_click((_e, cx) => { this.choose(e); cx.notify(); })
          .child(div().relative()
            .child(face(key, e, 84, e === cur ? COLOR[this.state] : null))
            .child(h_flex().absolute().left(2).top(2).gap(2).children((used[e] ?? []).map((s) =>
              div().px(3).text_size(9.5).bg(COLOR[s]).text_color("#15171b").child(WORD_STATE[s])))))
          .child(div().text_size(11.5).text_color(CREAM).truncate().child(label(e)))
          .child(div().text_size(9.5).text_color(DIM).truncate().child(e)))));

    return v_flex().size_full().p(14).gap(10).bg("#15171b").text_color(CREAM)
      .child(h_flex().items_center().gap(10)
        .child(div().text_size(20).font_bold().child("換表情"))
        .child(div().flex_1().text_size(12).text_color(DIM).child("點上面的狀態格，再點下面一張表情；選了就生效。"))
        .child(div().id("hx-close").px(10).py(3).border(1).border_color(t.input).cursor_pointer().text_size(12.5)
          .hover((s) => s.bg(t.hover)).on_click(() => { if (p.overlay) closeOverlay(p.overlay); }).child("關閉")))
      .child(roster)
      .child(h_flex().items_baseline().gap(10)
        .child(div().text_size(22).font_bold().child(c.name))
        .child(div().flex_1().text_size(12).text_color(DIM).child(`${items.length} 種表情`))
        .when(Object.keys(mine).length > 0, (el) => el.child(div().id("hx-reset").px(8).py(2).border(1).border_color(t.input)
          .cursor_pointer().text_size(12).text_color(DIM).hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => { this.reset(); cx.notify(); }).child("還原預設"))))
      .child(slots)
      .child(div().text_size(13).text_color(COLOR[this.state]).child(`幫「${WORD_STATE[this.state]}」選一張`))
      .child(grid);
  }
}
