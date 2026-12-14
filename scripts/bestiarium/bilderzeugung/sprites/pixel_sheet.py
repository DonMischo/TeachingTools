"""Transparent creature PNG (sprites_final/<id>.png) -> pixel-art sheet in the Ruhe-Safari layout.

Sheet = 8 columns x 3 rows of 256 px cells (public/pixel/kreaturen/<id>.png):
  row 0 idle (loop), row 1 move (loop), row 2 action (once), side-view animations only (rows 3/4 of the old 64 px layout are not used).
Every row has exactly 8 frames and starts/ends near the idle pose, so rows chain without a jump.
First version: procedural whole-figure motion (breathing, hop, sway, squash). Part-wise animation from SVG groups comes later.

Usage: uv run --no-project --with pillow --with numpy python pixel_sheet.py <id> [<id> ...]
Writes sprites_final/<id>_sheet.png and sprites_final/<id>_preview.gif (row 0, 1, 2 chained).
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
FINAL = os.path.join(HERE, "sprites_final")
CELL, COLS, ROWS, FIG = 256, 8, 3, 224    # cell size, columns, rows (idle, move, special), figure height in pixels
OUTLINE_PX = 2
COLORS = 28
OUTLINE = (24, 18, 28, 255)


def load_figure(path):
    a = Image.open(path).convert("RGBA")
    bb = a.getchannel("A").point(lambda v: 255 if v > 30 else 0).getbbox()
    a = a.crop(bb)
    al = a.getchannel("A")  # pixel art reads better with livelier colours and more contrast than the painted card
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(a.convert("RGB")).enhance(1.35)).enhance(1.18)
    rgb = ImageEnhance.Brightness(rgb).enhance(1.12)
    a = rgb.convert("RGBA"); a.putalpha(al)
    return a


def palette_of(fig):
    """One adaptive palette for the creature so all frames use the same colours."""
    rgb = Image.new("RGB", fig.size, (128, 128, 128)); rgb.paste(fig, mask=fig.getchannel("A"))
    return rgb.quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def to_pixels(frame_rgba, pal):
    """Hard alpha, shared palette, 1 px dark outline (outside the figure)."""
    a = np.array(frame_rgba.getchannel("A")) > 110
    rgb = frame_rgba.convert("RGB").quantize(palette=pal, dither=Image.Dither.NONE).convert("RGB")
    arr = np.array(rgb); out = np.zeros(arr.shape[:2] + (4,), np.uint8)
    out[a] = np.concatenate([arr[a], np.full((a.sum(), 1), 255, np.uint8)], axis=1)
    cur = a
    for _ in range(OUTLINE_PX):
        pad = np.pad(cur, 1)
        cur = cur | pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    out[cur & ~a] = OUTLINE
    return Image.fromarray(out, "RGBA")


def pose(fig, sx=1.0, sy=1.0, dx=0.0, dy=0.0, rot=0.0):
    """Place the figure into a 4x supersampled cell, feet anchored at the bottom line, then downsample."""
    S = 2
    h = FIG * S; w = max(1, round(fig.width * h / fig.height))
    big = fig.resize((max(1, round(w * sx)), max(1, round(h * sy))), Image.LANCZOS)
    if rot:
        big = big.rotate(rot, resample=Image.BICUBIC, expand=True, center=(big.width / 2, big.height))
    cell = Image.new("RGBA", (CELL * S, CELL * S), (0, 0, 0, 0))
    x = round((CELL * S - big.width) / 2 + dx * S * 4); y = round(CELL * S - 12 * S - big.height + dy * S * 4)
    cell.alpha_composite(big, (x, y)) if (0 <= x and 0 <= y) else cell.paste(big, (x, y), big)
    return cell.resize((CELL, CELL), Image.BOX)


def frames(kind):
    """Per-frame transform parameters; each loop starts and ends at the neutral pose."""
    n = 8; out = []
    for k in range(n):
        t = 2 * math.pi * k / n
        if kind == "idle":    # breathing
            out.append(dict(sy=1 + 0.025 * math.sin(t), sx=1 - 0.012 * math.sin(t)))
        elif kind == "move":  # walk-hop with sway
            out.append(dict(dy=-2.2 * abs(math.sin(t / 2 * 2)) , dx=1.2 * math.sin(t), rot=2.5 * math.sin(t), sy=1 - 0.02 * abs(math.cos(t))))
        else:                 # action: crouch, spring up, land
            c = [0, 1, 2, 3, 4, 5, 6, 7][k]
            sq = [0, .06, .12, -.04, -.08, .04, .02, 0][c]
            up = [0, 0, 0, -6, -9, -4, -1, 0][c]
            out.append(dict(sy=1 - sq, sx=1 + sq * .6, dy=up))
    return out


def build(i):
    fig = load_figure(os.path.join(FINAL, i + ".png"))
    pal = palette_of(fig)
    sheet = Image.new("RGBA", (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
    gif = []
    for r, kind in enumerate(("idle", "move", "action")):
        for c, p in enumerate(frames(kind)):
            px = to_pixels(pose(fig, **p), pal)
            sheet.paste(px, (c * CELL, r * CELL))
            
            gif.append(px)
    sheet.save(os.path.join(FINAL, i + "_sheet.png"))
    bg = (112, 150, 110, 255)
    seq = []
    for px in gif:
        f = Image.new("RGBA", (CELL, CELL), bg); f.alpha_composite(px)
        seq.append(f.resize((CELL, CELL), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
    seq[0].save(os.path.join(FINAL, i + "_preview.gif"), save_all=True, append_images=seq[1:], duration=120, loop=0, disposal=2)


if __name__ == "__main__":
    for i in sys.argv[1:]:
        build(i); print("ok", i)
