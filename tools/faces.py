# 頭像小圖：偵測每張立繪的臉，裁成以臉為中心的正方形，存成 assets/huoxia/faces/<邊長>/<角色>/<表情>.webp。
# 新增或換掉立繪後要重跑：pip install dghs-imgutils onnxruntime && python3 tools/faces.py
import glob, os
from PIL import Image
from imgutils.detect import detect_faces, detect_heads

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "huoxia")
SIZES = (48, 64, 96, 128)  # 跟 chars.js 的 faceFile 一起改
FACE, CY = 0.68, 0.63  # 臉框邊長佔頭像邊長的比例、臉中心在頭像的高度（照原本手調的頭像量出來的中位數）
MANUAL = {"girl_5/block": (660, 700, 520)}  # 偵測不到臉的圖：臉中心 x、y 與臉框邊長（原圖 px）


def face(path, key):
    if key in MANUAL:
        return MANUAL[key]
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    bg.paste(im, mask=im.getchannel("A"))
    found = detect_faces(bg)
    if found:
        (x0, y0, x1, y1), _, _ = max(found, key=lambda f: f[2])
        return (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0)
    # 背影之類沒有臉：用頭框推（臉框高約頭框的 1/1.48，臉中心約在頭頂下一個臉高）
    (x0, y0, x1, y1), _, _ = max(detect_heads(bg), key=lambda f: f[2])
    s = (y1 - y0) / 1.48
    return (x0 + x1) / 2, y0 + s, s


def main():
    for path in sorted(glob.glob(os.path.join(ROOT, "*", "*", "*.webp"))):
        key = "/".join(path.replace("\\", "/").split("/")[-2:])[:-5]
        cx, cy, s = face(path, key)
        side = s / FACE
        left, top = round(cx - side / 2), round(cy - CY * side)
        sq = Image.open(path).convert("RGBA").crop((left, top, left + round(side), top + round(side)))
        for n in SIZES:
            out = os.path.join(ROOT, "faces", str(n), key + ".webp")
            os.makedirs(os.path.dirname(out), exist_ok=True)
            sq.resize((n, n), Image.LANCZOS).save(out, quality=90, method=6)
        print(key)


if __name__ == "__main__":
    main()
