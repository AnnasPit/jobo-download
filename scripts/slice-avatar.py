"""Cut the JoBo base-v1 sheets into foot-aligned 256px frames.

Sheets are 8 columns by 3 rows: idle, walk, run. The glow around the
figure is semi-transparent and is dropped. Frames are shifted, not scaled,
so a run's flight phase stays intact.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "avatar" / "base-v1"
ATTACH = ROOT / "attachments"
TARGET_FOOT = 248
ALPHA_KEEP = 200

SHEETS = {
    "south": ATTACH / "ChatGPT-Bild 2. Dez. 2026, 19_45_54-2.png",
    "south-east": ATTACH / "ChatGPT-Bild 2. Dez. 2026, 19_45_54-3.png",
    "east": ATTACH / "ChatGPT-Bild 2. Dez. 2026, 19_45_55-4.png",
    "north": ATTACH / "ChatGPT-Bild 2. Dez. 2026, 19_45_55-5.png",
}

# Facing left. West is the runtime mirror of east, so this sheet is not used.
UNUSED = ATTACH / "ChatGPT-Bild 2. Dez. 2026, 19_45_53-1.png"


def foot_y(cell: Image.Image) -> int:
    px = cell.load()
    for y in range(cell.height - 1, -1, -1):
        if sum(1 for x in range(cell.width) if px[x, y][3] >= ALPHA_KEEP) >= 4:
            return y
    return cell.height - 1


def strip_glow(cell: Image.Image) -> None:
    px = cell.load()
    for y in range(cell.height):
        for x in range(cell.width):
            r, g, b, a = px[x, y]
            if a < ALPHA_KEEP:
                px[x, y] = (0, 0, 0, 0)


def slice_sheet(name: str, path: Path) -> None:
    sheet = Image.open(path).convert("RGBA")
    idle = sheet.crop((0, 0, 256, 256))
    shift = TARGET_FOOT - foot_y(idle)
    for row, anim in enumerate(("idle", "walk", "run")):
        folder = OUT / name / anim
        folder.mkdir(parents=True, exist_ok=True)
        for col in range(8):
            cell = sheet.crop((col * 256, row * 256, col * 256 + 256, row * 256 + 256))
            strip_glow(cell)
            frame = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            frame.paste(cell, (0, shift), cell)
            frame.save(folder / f"{col + 1:02d}.png")
    print(f"{name}: shift {shift}px from {path.name}")


def main() -> None:
    if not UNUSED.exists():
        raise SystemExit(f"missing unused west sheet: {UNUSED}")
    for name, path in SHEETS.items():
        if not path.exists():
            raise SystemExit(f"missing sheet: {path}")
        slice_sheet(name, path)


if __name__ == "__main__":
    main()
