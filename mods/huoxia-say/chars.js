// 活俠傳角色：立繪在 assets/huoxia/<group>/<key>/<expr>.webp（LoM-wiki 原圖，透明底、直式）。
// a = 寬/高，cx/cy = 臉中心佔圖寬/高的比例；hy = 整顆頭（含頭髮）中心的高度比例，沒填就用 cy - 0.035。z = 個別縮放。
// expr：各狀態（working 修練中 / done 功成 / blocked 求援 / idle 歇息）預設用哪張表情，沒有的就退回 normal。
// 女角的預設是 2026-12-02 在「活俠傳表情挑選」網頁上選的。
// 使用者在 Herdr 裡隨時可以改（huoxia-expr 視窗）：存在 shared("huoxia.expr")[key][status]，比這裡的預設優先。
// 這個檔有四份（huoxia-agents / huoxia-toast / huoxia-say / huoxia-expr），mod 不能跨資料夾 import，改時一起改。

import { shared, settings } from "herdr";

export const CHARS = {
  girl_0: { name: "唐默鈴", group: "girls", a: 0.428, cx: 0.48, cy: 0.52, tile: "#5a2a2e", expr: { working: "special3", done: "proud", blocked: "special2", idle: "normal" } },
  girl_1: { name: "瑞杏", group: "girls", a: 0.753, cx: 0.50, cy: 0.49, tile: "#5e3a4e", expr: { working: "special", done: "laugh1", blocked: "gloomy", idle: "normal" } },
  girl_2: { name: "葉雲裳", group: "girls", a: 0.535, cx: 0.49, cy: 0.52, tile: "#3f5a4c", expr: { working: "stick", done: "laugh3", blocked: "nervous4", idle: "close_eye" } },
  girl_3: { name: "虞小梅", group: "girls", a: 0.618, cx: 0.49, cy: 0.43, tile: "#5e2f2f", expr: { working: "angry3", done: "shy4", blocked: "berserk_normal", idle: "normal" } },
  girl_4: { name: "上官螢", group: "girls", a: 0.541, cx: 0.47, cy: 0.42, tile: "#4a3a5e", expr: { working: "endure", done: "laugh2", blocked: "shy", idle: "normal" } },
  girl_5: { name: "夏侯蘭", group: "girls", a: 0.618, cx: 0.46, cy: 0.42, tile: "#2c3c6a", expr: { working: "block", done: "love", blocked: "cry", idle: "normal" } },
  girl_6: { name: "郁竹", group: "girls", a: 0.588, cx: 0.47, cy: 0.49, tile: "#4d5232", expr: { working: "angry2", done: "swim", blocked: "sad2", idle: "normal" } },
  girl_7: { name: "魏菊", group: "girls", a: 0.618, cx: 0.47, cy: 0.52, tile: "#6a5326", expr: { working: "special", done: "drunk", blocked: "messy_nervous2", idle: "normal" } },
  girl_8: { name: "龍湘", group: "girls", a: 0.588, cx: 0.45, cy: 0.37, tile: "#2f4f58", expr: { working: "angry3", done: "girl8_drumstick", blocked: "sad", idle: "normal" } },
  player: { name: "趙活", group: "boys", a: 0.618, cx: 0.47, cy: 0.41, tile: "#34495a", expr: { done: "laugh1", blocked: "nervous1", idle: "close_eye" } },
  brother1: { name: "唐布衣", group: "boys", a: 0.765, cx: 0.44, cy: 0.40, tile: "#2f3e4a", expr: { done: "laugh1", blocked: "nervous1", idle: "serious" } },
  brother2: { name: "唐錚", group: "boys", a: 0.706, cx: 0.46, cy: 0.45, tile: "#2c3a52", expr: { done: "laugh1", blocked: "nervous1", idle: "close_eye" } },
  brother3: { name: "唐陞", group: "boys", z: 0.85, a: 0.488, cx: 0.47, cy: 0.43, tile: "#34483f", expr: { done: "laugh1", blocked: "nervous1", idle: "sad1" } },
  brother4: { name: "唐惟元", group: "boys", z: 0.8, a: 0.541, cx: 0.52, cy: 0.51, tile: "#2f4650", expr: { done: "laugh1", blocked: "nervous1", idle: "gloomy2" } },
  master: { name: "唐中翎", group: "boys", z: 0.85, a: 0.618, cx: 0.50, cy: 0.38, tile: "#3a4656", expr: { done: "laugh1", blocked: "nervous1", idle: "sad1" } },
  special3: { name: "葉雲舟", group: "boys", a: 0.624, cx: 0.46, cy: 0.41, tile: "#3b5048", expr: { done: "laugh1", blocked: "nervous1", idle: "special1" } },
  special999: { name: "瑞笙", group: "boys", a: 0.706, cx: 0.46, cy: 0.40, tile: "#4a4458", expr: { done: "laugh2", blocked: "nervous1", idle: "close_eye" } },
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

// 構圖跟 normal 不同的表情圖（小時候、全身、動作）：臉的位置（cx 佔圖寬、cy 佔圖高）和放大倍率 z。
// 兒時圖的頭比較小、比較低，不覆寫的話頭像框裡只剩頭髮。
const KID = (cx, cy) => ({ cx, cy, z: 1.3 });
const FACE = {
  girl_2: { childhood_nervous2: KID(0.48, 0.62), childhood_normal: KID(0.48, 0.62), childhood_stick: KID(0.48, 0.62) },
  girl_3: {
    child_laugh1: KID(0.5, 0.64), child_normal: KID(0.5, 0.64),
    backstage: { cx: 0.47, cy: 0.68 }, special5: { cx: 0.69, cy: 0.66 }, special5_2: { cx: 0.66, cy: 0.62 },
    berserk_caught: { cx: 0.09, cy: 0.43 }, berserk_kick: { cx: 0.76, cy: 0.30 }, kick: { cx: 0.71, cy: 0.27 },
  },
  girl_5: { child_angry1: KID(0.52, 0.64), child_laugh1: KID(0.52, 0.64), child_normal: KID(0.52, 0.64) },
  girl_6: Object.fromEntries(["child_haggard", "child_map", "child_nervous", "child_nervous3", "child_normal", "child_sad"].map((e) => [e, KID(0.45, 0.63)])),
  girl_8: { angry4: { cx: 0.52 } },
  player: { child: KID(0.49, 0.65) },
  special999: Object.fromEntries(["hurt2", "hurt3", "hurt_close_eye"].map((e) => [e, { cx: 0.42, cy: 0.43 }])),
};

// 報信對話框（huoxia-say）：臉中心以上要留多少 px 才不會切到頭髮（立繪高 864 時，量各表情的髮頂，特殊立繪除外）。
// 對話框高度跟著角色變：頭髮高的角色浮層就高一點，對話帶位置不變。
const HEAD_ROOM = {
  girl_0: 78, girl_1: 89, girl_2: 76, girl_3: 138, girl_4: 159, girl_5: 161, girl_6: 131, girl_7: 197, girl_8: 156,
  player: 236, brother1: 135, brother2: 224, brother3: 134, brother4: 106, master: 88, special3: 121, special999: 150,
};
// 立繪放大 SAY_SCALE 倍；臉中心離對話帶上緣固定 SAY_LIFT px（照遊戲劇情畫面 ≈ 對話帶高的 1.75 倍），
// 兩個分開調：人物大小、人物站多高。對話帶高 SAY_BAND 不變。
export const SAY_SCALE = 1.25;
const SAY_HEAD = 92, SAY_LIFT = 330, SAY_BAND = 132; // 頭頂空間下限（原比例）、臉中心到對話帶上緣、對話帶高
export const sayHead = (key) => Math.round(Math.max(SAY_HEAD, (HEAD_ROOM[key] ?? 0) + 14) * SAY_SCALE);
export const sayHeight = (key) => sayHead(key) + SAY_LIFT + SAY_BAND;

// 這張表情圖的臉位置：{ cx, hy, z }（hy＝整顆頭中心，佔圖高）。
export function faceOf(key, e) {
  const c = CHARS[key], f = FACE[key]?.[e] ?? {};
  const cy = f.cy ?? c.cy;
  return { cx: f.cx ?? c.cx, hy: f.cy != null ? cy - 0.035 : (c.hy ?? cy - 0.035), z: (c.z ?? 1) * (f.z ?? 1) };
}

// 頭像用 tools/faces.py 裁好的臉（邊長跟它的 SIZES 一起改），挑不小於 box × Herdr zoom × 2 的最小那份。
// mod 拿不到系統縮放，2 是假設最差的 200%／Retina 螢幕，圖才不會被放大。
export function faceFile(key, e, box) {
  const px = box * (settings()?.zoom ?? 1) * 2;
  const n = [48, 64, 96, 128].find((n) => n >= px) ?? 128;
  return `assets/huoxia/faces/${n}/${key}/${e}.webp`;
}
