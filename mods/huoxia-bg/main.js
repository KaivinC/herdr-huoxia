// 換背景：列出 backgrounds/ 裡的圖片縮圖，點一下就把目前 layout 根節點的背景換成那張。
// 也可以「加入圖片…」從電腦挑圖複製進 backgrounds/。
// 入口：左上角毛筆日期（huoxia-spaces）、指令面板「活俠傳：換背景」。
// 改的是 layouts/<目前 layout>.json 裡第一個 "background": { "image": ... }（根節點），其他格式不動。

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, appHome, readTextFile, writeTextFile, pickFiles, shared, checking } from "herdr";
import * as fs from "fs/promises";

const IMG = /\.(jpe?g|png|webp|gif|bmp)$/i;
const CREAM = "#ece6d6";

export default class HuoxiaBg extends View {
  init(_props, cx) {
    this.files = [];
    this.current = null;
    this.msg = "";
    if (checking()) return;
    this.load(cx);
  }

  layoutPath() {
    return `${appHome()}/layouts/${shared("layout") ?? "huoxia"}.json`;
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const names = await fs.readdir(`${appHome()}/backgrounds`);
        this.files = names.filter((n) => IMG.test(n)).sort();
      } catch (e) { this.msg = `讀不到 backgrounds/：${e}`; }
      try {
        const txt = await readTextFile(this.layoutPath());
        this.current = /"background"\s*:\s*\{\s*"image"\s*:\s*"([^"]*)"/.exec(txt ?? "")?.[1] ?? null;
      } catch {}
      cx.notify();
    });
  }

  choose(name, cx) {
    cx.spawn(async (cx) => {
      const path = this.layoutPath();
      try {
        const txt = await readTextFile(path);
        const rel = `backgrounds/${name}`;
        const re = /("background"\s*:\s*\{\s*"image"\s*:\s*")[^"]*(")/;
        let next;
        if (re.test(txt)) next = txt.replace(re, `$1${rel}$2`);
        else next = txt.replace(/^\{/, `{\n  "background": { "image": "${rel}", "fit": "cover" },`);
        await writeTextFile(path, next, txt);
        this.current = rel;
        this.msg = `已換成 ${name}`;
      } catch (e) { this.msg = `換不了：${e}`; }
      cx.notify();
    });
  }

  add(cx) {
    cx.spawn(async (cx) => {
      try {
        const picked = await pickFiles({ prompt: "選要加入的背景圖", multiple: true });
        if (!picked?.length) return;
        for (const src of picked) {
          const name = src.split(/[\\/]/).pop();
          if (!IMG.test(name)) continue;
          await fs.writeFile(`${appHome()}/backgrounds/${name}`, await fs.readFile(src));
        }
        this.msg = `加入了 ${picked.length} 張`;
      } catch (e) { this.msg = `加入失敗：${e}`; }
      this.load(cx);
    });
  }

  render(cx) {
    const close = () => { const o = props()?.overlay; if (o) closeOverlay(o); };
    const thumb = (name) => {
      const on = this.current === `backgrounds/${name}`;
      return v_flex().id(`bg-${name}`).w(164).gap(4).cursor_pointer()
        .on_click((_e, cx) => this.choose(name, cx))
        .child(div().w(164).h(92).overflow_hidden().bg("#000000")
          .border(on ? 2 : 1).border_color(on ? "#e0782a" : "#c9ccd140")
          .hover((s) => s.border_color("#e0782a"))
          .child(image(`backgrounds/${name}`).w(164).h(92)))
        .child(div().truncate().text_size(11.5).text_color(on ? "#f3a25a" : "#bdb6a4").child(name));
    };
    return v_flex().size_full().p(14).gap(10).bg("#14161af5").text_color(CREAM)
      .child(h_flex().items_center().gap(10)
        .child(div().flex_1().text_size(16).font_weight(700).child("換背景"))
        .child(div().id("bg-add").px(10).py(3).text_size(12.5).border(1).border_color("#c9ccd159").cursor_pointer()
          .hover((s) => s.bg("#ffffff14")).on_click((_e, cx) => this.add(cx)).child("加入圖片…"))
        .child(div().id("bg-close").px(10).py(3).text_size(12.5).cursor_pointer().text_color("#a9a597")
          .hover((s) => s.text_color(CREAM)).on_click(() => close()).child("關閉")))
      .when(Boolean(this.msg), (el) => el.child(div().text_size(11.5).text_color("#9cc49a").child(this.msg)))
      .child(div().id("bg-grid").flex_1().min_h(0).overflow_y_scroll()
        .child(div().flex().flex_wrap().gap(12).children(this.files.map(thumb))))
      .when(this.files.length === 0, (el) => el.child(div().text_size(12).text_color("#8d8a80").child("backgrounds/ 裡還沒有圖片。")));
  }
}
