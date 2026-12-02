// 活俠傳角色：立繪在 assets/huoxia/<group>/<key>/<expr>.webp（LoM-wiki 原圖，透明底、直式）。
// a = 寬/高，cx/cy = 臉中心佔圖寬/高的比例；hy = 整顆頭（含頭髮）中心的高度比例，沒填就用 cy - 0.035。z = 個別縮放、dx = 往右移幾個框寬、dy = 往下移幾個框高（讓頭頂露出來）。
// expr：各狀態（working 修練中 / done 功成 / blocked 求援 / idle 歇息）預設用哪張表情，沒有的就退回 normal。
// 女角的預設是 2026-12-02 在「活俠傳表情挑選」網頁上選的。
// 使用者在 Herdr 裡隨時可以改（huoxia-expr 視窗）：存在 shared("huoxia.expr")[key][status]，比這裡的預設優先。
// 這個檔有四份（huoxia-agents / huoxia-toast / huoxia-say / huoxia-expr），mod 不能跨資料夾 import，改時一起改。

import { shared } from "herdr";

export const CHARS = {
  girl_0: { name: "唐默鈴", group: "girls", dy: 0, a: 0.428, cx: 0.48, cy: 0.52, tile: "#5a2a2e", expr: { working: "special3", done: "proud", blocked: "special2", idle: "normal" } },
  girl_1: { name: "瑞杏", group: "girls", dy: 0.04, a: 0.753, cx: 0.50, cy: 0.49, tile: "#5e3a4e", expr: { working: "special", done: "laugh1", blocked: "gloomy", idle: "normal" } },
  girl_2: { name: "葉雲裳", group: "girls", dx: 0.03, dy: -0.03, a: 0.535, cx: 0.49, cy: 0.52, tile: "#3f5a4c", expr: { working: "stick", done: "laugh3", blocked: "nervous4", idle: "close_eye" } },
  girl_3: { name: "虞小梅", group: "girls", dx: -0.03, dy: 0.06, a: 0.618, cx: 0.49, cy: 0.43, tile: "#5e2f2f", expr: { working: "angry3", done: "shy4", blocked: "berserk_normal", idle: "normal" } },
  girl_4: { name: "上官螢", group: "girls", dy: 0.09, a: 0.541, cx: 0.47, cy: 0.42, tile: "#4a3a5e", expr: { working: "endure", done: "laugh2", blocked: "shy", idle: "normal" } },
  girl_5: { name: "夏侯蘭", group: "girls", dy: 0.03, a: 0.618, cx: 0.46, cy: 0.42, tile: "#2c3c6a", expr: { working: "block", done: "love", blocked: "cry", idle: "normal" } },
  girl_6: { name: "郁竹", group: "girls", dx: -0.06, a: 0.588, cx: 0.47, cy: 0.49, tile: "#4d5232", expr: { working: "angry2", done: "swim", blocked: "sad2", idle: "normal" } },
  girl_7: { name: "魏菊", group: "girls", dx: -0.03, dy: 0.05, a: 0.618, cx: 0.47, cy: 0.52, tile: "#6a5326", expr: { working: "special", done: "drunk", blocked: "messy_nervous2", idle: "normal" } },
  girl_8: { name: "龍湘", group: "girls", dx: -0.06, dy: 0.07, a: 0.588, cx: 0.45, cy: 0.37, tile: "#2f4f58", expr: { working: "angry3", done: "girl8_drumstick", blocked: "sad", idle: "normal" } },
  player: { name: "趙活", group: "boys", a: 0.618, cx: 0.47, cy: 0.41, tile: "#34495a", expr: { done: "laugh1", blocked: "nervous1", idle: "close_eye" } },
  brother1: { name: "唐布衣", group: "boys", dy: 0.06, a: 0.765, cx: 0.44, cy: 0.40, tile: "#2f3e4a", expr: { done: "laugh1", blocked: "nervous1", idle: "serious" } },
  brother2: { name: "唐錚", group: "boys", a: 0.706, cx: 0.46, cy: 0.45, tile: "#2c3a52", expr: { done: "laugh1", blocked: "nervous1", idle: "close_eye" } },
  brother3: { name: "唐陞", group: "boys", z: 0.85, dy: 0.03, a: 0.488, cx: 0.47, cy: 0.43, tile: "#34483f", expr: { done: "laugh1", blocked: "nervous1", idle: "sad1" } },
  brother4: { name: "唐惟元", group: "boys", z: 0.8, dy: 0.06, a: 0.541, cx: 0.52, cy: 0.51, tile: "#2f4650", expr: { done: "laugh1", blocked: "nervous1", idle: "gloomy2" } },
  master: { name: "唐中翎", group: "boys", z: 0.85, dy: 0.04, a: 0.618, cx: 0.50, cy: 0.38, tile: "#3a4656", expr: { done: "laugh1", blocked: "nervous1", idle: "sad1" } },
};

export const GIRLS = Object.keys(CHARS).filter((k) => CHARS[k].group === "girls");
export const BOYS = Object.keys(CHARS).filter((k) => CHARS[k].group === "boys");
export const STATES = ["working", "done", "blocked", "idle"];

// 某角色某狀態現在用哪張表情：使用者的選擇 > 預設 > normal。
export function exprOf(key, status) {
  const mine = (shared("huoxia.expr") ?? {})[key]?.[status];
  return mine ?? CHARS[key]?.expr[status] ?? "normal";
}

export function sprite(key, status) {
  return spriteFile(key, exprOf(key, status));
}

export function spriteFile(key, e) {
  return `assets/huoxia/${CHARS[key].group}/${key}/${e}.webp`;
}

// 寬高比跟 normal 不同的表情圖（其餘同 CHARS[key].a）。臉中心仍以「佔圖寬的比例」cx 計，實測對得上。
const ASPECT = {
  player: { child: 0.353, fist_north_star: 0.706, god_thunder: 0.776, hero_landing: 0.706, hurt_fist: 0.859, mega_player: 1.407, section_special_1: 0.529, section_special_2: 0.529, section_special_3: 0.529, section_special_4: 0.529, section_special_5: 0.529, section_special_6: 0.492, section_special_7: 0.529, section_special_8: 0.492 },
  girl_3: { berserk_caught: 0.882, berserk_kick: 1.247, brother1: 0.765, brother1_hurt: 0.765, child_laugh1: 0.329, child_normal: 0.329, kick: 1.247, ranger1: 0.588, shy1: 0.623, shy3: 0.588, shy4: 0.471 },
  girl_5: { block: 0.684, child_angry1: 0.353, child_laugh1: 0.353, child_normal: 0.353, love: 0.624 },
  girl_6: { angry3: 0.624, full_normal: 1.294, sad2: 0.624 },
  girl_8: { angry3: 0.788, angry4: 0.788, attack: 1.366, hurt2: 0.788, sword: 0.941 },
};
export function aspectOf(key, e) {
  return ASPECT[key]?.[e] ?? CHARS[key].a;
}

// 一個 box×box 的頭像框裡，立繪要放多大、偏多少，臉才會在中間。
// status：哪個狀態的表情（決定寬高比）；e：直接指定表情名（選表情視窗用）。
export function crop(key, box, status, e) {
  const c = CHARS[key];
  const h = Math.round(box * 4.5 * (c.z ?? 1));
  const w = h * aspectOf(key, e ?? (status ? exprOf(key, status) : "normal"));
  return { h, w: Math.round(w), left: Math.round(box / 2 - c.cx * w + (c.dx ?? 0) * box), top: Math.round(box / 2 - (c.hy ?? c.cy - 0.035) * h + ((c.dy ?? 0) - 0.09) * box) };
}
