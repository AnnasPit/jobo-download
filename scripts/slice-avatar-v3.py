"""Build character-01 from the clean base sheets and character-03 from the overview.

The overview is a labeled contact sheet. Frames are located from the dark
sprite columns, not by slicing the page into equal cells. Every frame of a
character uses one scale. Flight frames keep their own foot height.
"""

import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "avatar"
BASE = OUT / "base-v1"
OVERVIEW = ROOT / "attachments" / "JoBo Avatar V1 Sprite-Sheet Übersicht-2.png"
TARGET_FOOT = 248
BODY = 220

DIRS = ["south", "south-east", "east", "north-east", "north"]
ANIMS = ["idle", "walk", "run"]

# First-column sprite windows measured on the overview. Same pitch for all 8 columns.
X0 = [268, 428, 585, 740, 896, 1052, 1207, 1362]
X1 = [309, 469, 626, 781, 937, 1094, 1247, 1403]
# Row tops, three animations per direction, 58px windows.
ROW_TOPS = [
    [6, 64, 124],
    [198, 256, 314],
    [378, 436, 494],
    [546, 604, 662],
    [722, 780, 838],
]
ROW_H = 58


def copy_character_01() -> None:
    dest = OUT / "character-01"
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(BASE, dest)
    # North-east was never drawn. The back view is the documented stand-in.
    src = dest / "north"
    dst = dest / "north-east"
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)


def clear_background(cell: Image.Image) -> Image.Image:
    im = cell.convert("RGBA")
    px = im.load()
    w, h = im.size

    def background(x: int, y: int) -> bool:
        r, g, b, a = px[x, y]
        if a == 0:
            return False
        return max(r, g, b) - min(r, g, b) < 26 and (r + g + b) / 3 > 96

    seen = bytearray(w * h)
    stack = [(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)]
    stack += [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)]
    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if seen[i] or not background(x, y):
            continue
        seen[i] = 1
        px[x, y] = (0, 0, 0, 0)
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im


def cut_sprite(sheet: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    im = clear_background(sheet.crop(box))
    bbox = im.getbbox()
    if not bbox:
        return Image.new("RGBA", (8, 8), (0, 0, 0, 0))
    return im.crop(bbox)


def foot_y(im: Image.Image) -> int:
    px = im.load()
    for y in range(im.height - 1, -1, -1):
        if sum(1 for x in range(im.width) if px[x, y][3] > 40) >= 2:
            return y
    return im.height - 1


def build_character_03() -> None:
    sheet = Image.open(OVERVIEW).convert("RGB")
    raw: dict[tuple[str, str, int], Image.Image] = {}
    for d, tops in enumerate(ROW_TOPS):
        for a, top in enumerate(tops):
            for i, (x0, x1) in enumerate(zip(X0, X1)):
                raw[(DIRS[d], ANIMS[a], i)] = cut_sprite(sheet, (x0, top, x1 + 1, top + ROW_H))
    sample = raw[("south", "idle", 0)]
    scale = BODY / max(1, sample.height)
    dest = OUT / "character-03"
    if dest.exists():
        shutil.rmtree(dest)
    for direction in DIRS:
        idle = raw[(direction, "idle", 0)].resize(
            (max(1, round(raw[(direction, "idle", 0)].width * scale)), max(1, round(raw[(direction, "idle", 0)].height * scale))),
            Image.Resampling.NEAREST,
        )
        shift = TARGET_FOOT - foot_y(idle)
        for anim in ANIMS:
            folder = dest / direction / anim
            folder.mkdir(parents=True, exist_ok=True)
            for i in range(8):
                src = raw[(direction, anim, i)]
                grown = src.resize(
                    (max(1, round(src.width * scale)), max(1, round(src.height * scale))),
                    Image.Resampling.NEAREST,
                )
                frame = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
                x = (256 - grown.width) // 2
                frame.paste(grown, (x, shift), grown)
                frame.save(folder / f"{i + 1:02d}.png")
    print(f"character-03 scale {scale:.2f} from {sample.size[1]}px")


def main() -> None:
    copy_character_01()
    build_character_03()
    for name in ("character-01", "character-03"):
        n = len(list((OUT / name).rglob("*.png")))
        print(name, n)


if __name__ == "__main__":
    main()
