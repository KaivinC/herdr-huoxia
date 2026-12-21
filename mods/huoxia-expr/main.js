// 活俠傳：設定。兩個分頁：
// 「換表情」：隨時幫每個角色挑四種狀態（修練中／功成／求援／歇息）用哪張立繪。
// 「角色分配」：新 agent 出現時怎麼挑角色（可分配的角色、輪流順序、依序／隨機、sub-agent 用誰），
//   存在 shared("huoxia.assign")，huoxia-agents 的 assignRule() 讀。
// 從指令面板「活俠傳：設定」或頭像選角色視窗的「設定…」打開（props.key = 先顯示哪個角色，props.tab = 先開哪頁）。
// 選擇存在 shared("huoxia.expr") = { [key]: { [status]: expr } }，各 mod 的 chars.js exprOf() 會優先用它；
// 「還原」刪掉這個角色的選擇，回到 chars.js 的預設。表情清單直接讀 assets/huoxia/<group>/<key>/ 裡有哪些圖。
// chars.js 是 huoxia-agents/chars.js 的複本（mod 不能跨資料夾 import）。

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, shared, setShared, appHome, theme, checking } from "herdr";
import * as fs from "fs/promises";
import { CHARS, GIRLS, BOYS, STATES, exprOf, faceFile } from "./chars.js";

const ROTATION = [...GIRLS, ...BOYS]; // 預設輪流順序（跟 huoxia-agents 一樣）
const SUB_DEFAULT = "player";
// 目前的分配設定，缺的補預設（跟 huoxia-agents assignRule 同一套規則）。
function assignNow() {
  const r = shared("huoxia.assign") ?? {};
  return {
    order: [...new Set([...(r.order ?? []).filter((k) => CHARS[k]), ...ROTATION])],
    off: (r.off ?? []).filter((k) => CHARS[k]),
    random: Boolean(r.random),
    sub: CHARS[r.sub] ? r.sub : SUB_DEFAULT,
  };
}
function setAssign(patch) { setShared("huoxia.assign", { ...assignNow(), ...patch }); }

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
  section: "段落", crazy: "劍鬼", drawn: "憔悴", brown: "褐衣", cry_laugh: "破涕為笑", close_eye_laugh: "閉眼笑" };
function label(e) {
  if (WORD[e]) return WORD[e];
  return e.split("_").map((p) => { const m = /^([a-z]+?)(\d*)$/.exec(p); return m ? (WORD[m[1]] ?? m[1]) + (m[2] || "") : p; }).join("");
}

function face(key, e, box, border) {
  const c = CHARS[key];
  return div().relative().size(box).flex_none().overflow_hidden().bg(c.tile).border(border ? 2 : 1).border_color(border ?? "#33373e")
    .child(image(faceFile(key, e, box)).size_full());
}

export default class HuoxiaExpr extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.key = CHARS[p.key] ? p.key : "girl_0";
    this.tab = p.tab === "assign" ? "assign" : "expr";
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

  // 「角色分配」分頁。
  assignPage(t) {
    const a = assignNow();
    const off = new Set(a.off);
    const btn = (id, label, on, action) => div().id(id).px(10).py(3).text_size(12.5).border(1).cursor_pointer()
      .border_color(on ? ACCENT : t.input).when(on, (el) => el.bg(ACCENT + "33").text_color(CREAM)).when(!on, (el) => el.text_color(DIM))
      .hover((s) => s.bg(t.hover)).on_click((_e, cx) => { action(); cx.notify(); }).child(label);
    const move = (i, d) => {
      const j = i + d;
      if (j < 0 || j >= a.order.length) return;
      const order = [...a.order];
      [order[i], order[j]] = [order[j], order[i]];
      setAssign({ order });
    };
    // ‹ › 做成有框的小按鈕，文字用奶油色，才看得出能按；到頭的那顆只留淡框。
    const arrow = (id, label, ok, action) => div().id(id).w(26).h(20).text_size(15).font_bold().flex().items_center().justify_center()
      .border(1).rounded(3)
      .when(ok, (el) => el.cursor_pointer().text_color(CREAM).border_color("#6a6f78").bg("#2a2e35")
        .hover((s) => s.bg(ACCENT + "55").border_color(ACCENT))
        .on_click((_e, cx) => { action(); cx.notify(); }))
      .when(!ok, (el) => el.text_color("#4a4d54").border_color("#2c2f35")).child(label);

    let n = 0;
    const cards = div().flex().flex_wrap().gap(8).children(a.order.map((k, i) => {
      const on = !off.has(k);
      const num = on ? ++n : null;
      return v_flex().id(`as-${k}`).w(132).gap(4).p(6).bg(on ? "#1d2026" : "#121418").border(1).border_color(on ? "#3a3f48" : "#26292e")
        .child(h_flex().items_center().gap(6)
          .child(div().id(`as-on-${k}`).cursor_pointer().hover((s) => s.opacity(0.85)).when(!on, (el) => el.opacity(0.35))
            .on_click((_e, cx) => { setAssign({ off: on ? [...a.off, k] : a.off.filter((x) => x !== k) }); cx.notify(); })
            .child(face(k, "normal", 44, on ? null : "#26292e")))
          .child(v_flex().flex_1().min_w(0)
            .child(div().text_size(12.5).text_color(on ? CREAM : DIM).truncate().child(CHARS[k].name))
            .child(div().text_size(10.5).text_color(on ? ACCENT : "#5a5d63").child(on ? (a.random ? "可分配" : `第 ${num} 順位`) : "不分配"))))
        .child(h_flex().items_center().justify_between()
          .child(arrow(`as-up-${k}`, "‹", i > 0, () => move(i, -1)))
          .child(div().text_size(10.5).text_color(DIM).child(on ? "點頭像關掉" : "點頭像打開"))
          .child(arrow(`as-dn-${k}`, "›", i < a.order.length - 1, () => move(i, 1))));
    }));

    const subRow = h_flex().gap(4).flex_wrap().children(Object.keys(CHARS).map((k) =>
      v_flex().id(`sub-${k}`).items_center().gap(2).cursor_pointer().hover((s) => s.opacity(0.85))
        .on_click((_e, cx) => { setAssign({ sub: k }); cx.notify(); })
        .child(face(k, "normal", 34, k === a.sub ? ACCENT : null))
        .child(div().text_size(10).text_color(k === a.sub ? CREAM : DIM).child(CHARS[k].name))));

    return v_flex().id("hx-assign").flex_1().min_h(0).gap(10).overflow_y_scrollbar()
      .child(div().text_size(12).text_color(DIM).child("新的 agent 出現時，從亮著的角色裡挑一位目前沒人在用的；都有人用時挑用的人最少的。已經分好的不會變，點卡片頭像還是可以手動換成任何人。"))
      .child(h_flex().items_center().gap(8)
        .child(div().w(76).text_size(13).font_bold().child("怎麼挑"))
        .child(btn("as-seq", "依序", !a.random, () => setAssign({ random: false })))
        .child(btn("as-rand", "隨機", a.random, () => setAssign({ random: true })))
        .child(div().flex_1())
        .child(btn("as-reset", "還原預設", false, () => setShared("huoxia.assign", null))))
      .child(h_flex().items_baseline().gap(8)
        .child(div().w(76).text_size(13).font_bold().child("角色"))
        .child(div().text_size(11.5).text_color(DIM).child(a.random ? "點頭像決定能不能被分到；隨機時順序不影響。" : "點頭像決定能不能被分到，‹ › 調整先分給誰。")))
      .child(cards)
      .child(h_flex().items_baseline().gap(8)
        .child(div().w(76).text_size(13).font_bold().child("sub-agent"))
        .child(div().text_size(11.5).text_color(DIM).child(`agent 叫出來的 sub-agent 都用這位（不佔輪流名額）。現在：${CHARS[a.sub].name}`)))
      .child(subRow);
  }

  render() {
    const p = props() ?? {};
    const t = theme();
    const tabBtn = (id, label) => div().id(`tab-${id}`).px(12).py(3).text_size(13).cursor_pointer()
      .when(this.tab === id, (el) => el.bg(ACCENT).text_color("#15171b"))
      .when(this.tab !== id, (el) => el.text_color(CREAM).hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => { this.tab = id; cx.notify(); }).child(label);
    const header = h_flex().items_center().gap(10)
      .child(div().text_size(20).font_bold().child("設定"))
      .child(h_flex().border(1).border_color(t.input).child(tabBtn("expr", "換表情")).child(tabBtn("assign", "角色分配")))
      .child(div().flex_1().text_size(12).text_color(DIM).child(this.tab === "expr" ? "點上面的狀態格，再點下面一張表情；選了就生效。" : "改了就生效，只影響之後新分配的 agent。"))
      .child(div().id("hx-close").px(10).py(3).border(1).border_color(t.input).cursor_pointer().text_size(12.5)
        .hover((s) => s.bg(t.hover)).on_click(() => { if (p.overlay) closeOverlay(p.overlay); }).child("關閉"));
    if (this.tab === "assign") return v_flex().size_full().p(14).gap(10).bg("#15171b").text_color(CREAM).child(header).child(this.assignPage(t));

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
      .child(header)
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
