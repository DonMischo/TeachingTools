"""Begleiterin Lexi: chibi librarian companion (64x64 pixel art, twin tails).

Draws every frame in code. Writes frontend/public/begleiterin/begleiterin.png
(sprite sheet, one row, 64 px per frame), frontend/src/lib/begleiterinSprite.json
(animations -> frame indices), frontend/src/lib/pixel/bibliothekarin.json (palette + frames for
the Pixel-Studio example) and a scaled preview GIF next to this script.

Run: python scripts/begleiterin/zeichne.py
"""
from PIL import Image, ImageDraw, ImageFont
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, "..", "..", "frontend", "public", "begleiterin")
META = os.path.join(HERE, "..", "..", "frontend", "src", "lib", "begleiterinSprite.json")
STUDIO = os.path.join(HERE, "..", "..", "frontend", "src", "lib", "pixel", "bibliothekarin.json")
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

C = {
    "H0": "#ffffff", "H1": "#f4f2ea", "H2": "#d9d5c8", "H3": "#aaa596", "HL": "#6b6676",
    "S1": "#ffe9dc", "S2": "#f7cbb6", "S3": "#e0a48e", "BL": "#f7a1b0",
    "E0": "#2a1d33", "E1": "#33388f", "E2": "#5873e0", "E3": "#9fd0ff", "EW": "#ffffff",
    "ML": "#9a4b55", "MO": "#7a2e3c", "MT": "#e0707e",
    "G0": "#c0506c", "GG": "#ffffff",
    "N1": "#34447a", "N2": "#232d55",
    "W1": "#fbf9f4", "W2": "#d8d6e0", "R1": "#e0485e", "R2": "#a42e42",
    "BW": "#ff9ebd", "BD": "#d9668a", "BH": "#ffd3e2",
    "B1": "#4f8fa8", "B2": "#2f5f75", "P1": "#fff8e4", "P2": "#e6d7b2", "PT": "#b5a37f",
    "OL": "#2b2230",
}
RGB = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) + (255,) for k, v in C.items()}
NAME = {v: k for k, v in RGB.items()}


def frame(dy=0, blink=False, mouth="smile", flip=0, sway=0):
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    P = lambda pts: [(x, y + dy) for x, y in pts]
    poly = lambda pts, c: d.polygon(P(pts), fill=RGB[c])
    ell = lambda x0, y0, x1, y1, c: d.ellipse((x0, y0 + dy, x1, y1 + dy), fill=RGB[c])
    rect = lambda x0, y0, x1, y1, c: d.rectangle((x0, y0 + dy, x1, y1 + dy), fill=RGB[c])
    line = lambda pts, c, w=1: d.line(P(pts), fill=RGB[c], width=w)

    def px(x, y, c):
        if 0 <= y + dy < 64:
            im.putpixel((x, y + dy), RGB[c])

    s = sway
    # ---------- hair behind
    for m in (lambda x: x, lambda x: 64 - x):
        poly([(m(15), 10), (m(8), 14), (m(3), 26), (m(2), 40), (m(5 + s), 52), (m(9 + s), 57),
              (m(10), 46), (m(12), 32), (m(16), 22)], "H1")
        line([(m(7), 22), (m(5), 36), (m(7 + s), 50)], "H2")
        line([(m(10), 18), (m(8), 30)], "H0")
    d.ellipse((10, 5 + dy, 54, 46 + dy), fill=RGB["H2"], outline=RGB["HL"])

    # ---------- tiny body
    ell(19, 47, 45, 66, "W1")
    poly([(19, 53), (27, 47), (32, 55), (37, 47), (45, 53), (46, 58), (18, 58)], "N1")
    line([(18, 57), (46, 57)], "W1")
    line([(27, 48), (31, 55)], "N2")
    line([(37, 48), (33, 55)], "N2")
    poly([(29, 50), (35, 50), (32, 55)], "R1")
    rect(31, 49, 33, 50, "R2")
    rect(29, 44, 35, 48, "S2")

    # ---------- big round face
    ell(14, 14, 50, 46, "S1")

    # ---------- front hair
    poly([(12, 30), (13, 18), (19, 10), (32, 7), (45, 10), (51, 18), (52, 30),
          (49, 24), (47, 28), (44, 21), (41, 26), (38, 19), (35, 24), (32, 18), (29, 23),
          (26, 17), (23, 24), (20, 19), (17, 26), (15, 22)], "H1")
    lockL = [(11, 20), (17, 22), (18, 36), (16, 46), (13 + s, 49), (11, 40)]
    poly(lockL, "H1")
    poly([(64 - x, y) for x, y in lockL], "H1")
    line([(14, 28), (14, 44)], "H2")
    line([(50, 28), (50, 44)], "H2")
    for a, b in [((26, 16), (25, 11)), ((32, 17), (32, 12)), ((38, 18), (40, 13)),
                 ((20, 18), (18, 14)), ((44, 20), (46, 16))]:
        line([a, b], "H2")
    for x, y in [(18, 14), (19, 13), (20, 12), (21, 12), (22, 11), (42, 11), (43, 12),
                 (44, 12), (45, 13), (46, 14)]:
        px(x, y, "H0")
    # ahoge
    line([(31, 7), (32, 3), (35, 1), (37, 2)], "H1")
    px(32, 5, "H0")

    # hair bows
    for m in (lambda x: x, lambda x: 64 - x):
        poly([(m(9), 8), (m(14), 11), (m(9), 15)], "BW")
        poly([(m(19), 8), (m(14), 11), (m(19), 15)], "BW")
        rect(min(m(13), m(15)), 10, max(m(13), m(15)), 12, "BD")
        px(m(10), 10, "BH"); px(m(18), 10, "BH")

    # ---------- huge eyes
    def eye(cx, outer):
        if blink:
            for x in range(cx - 3, cx + 4):
                px(x, 33, "E0")
            px(cx - 4, 32, "E0"); px(cx + 4, 32, "E0")
            px(cx + 5 * outer, 31, "E0")
            return
        for x in range(cx - 3, cx + 4):
            px(x, 27, "E0")
        for x in range(cx - 4, cx + 5):
            px(x, 28, "E0")
        px(cx + 5 * outer, 27, "E0"); px(cx + 5 * outer, 28, "E0")
        rows = {29: "E1", 30: "E1", 31: "E2", 32: "E2", 33: "E2", 34: "E3"}
        for y, c in rows.items():
            for x in range(cx - 4, cx + 5):
                px(x, y, c)
        for x in range(cx - 3, cx + 4):
            px(x, 35, "E3")
        for y in (31, 32, 33):
            for x in (cx - 1, cx, cx + 1):
                px(x, y, "E1")
        for x, y in [(cx - 3, 30), (cx - 2, 30), (cx - 3, 31), (cx - 2, 31)]:
            px(x, y, "EW")
        px(cx + 2, 34, "EW"); px(cx + 3, 33, "EW"); px(cx - 2, 35, "EW")
        for x in range(cx - 2, cx + 3):
            px(x, 36, "S3")

    eye(24, -1)
    eye(40, 1)
    for cx in (24, 40):
        d.ellipse((cx - 7, 25 + dy, cx + 7, 39 + dy), outline=RGB["G0"])
        px(cx - 5, 35, "GG"); px(cx - 4, 36, "GG"); px(cx - 5, 36, "GG")
    px(32, 31, "G0")

    # ---------- blush + mouth
    for x in (15, 16, 17, 47, 48, 49):
        px(x, 40, "BL"); px(x, 41, "BL")
    if mouth == "smile":
        px(30, 41, "ML"); px(34, 41, "ML")
        for x in (31, 32, 33):
            px(x, 42, "ML")
    else:
        for x in (31, 32, 33):
            px(x, 41, "MO")
        px(31, 42, "MO"); px(32, 42, "MT"); px(33, 42, "MO")
        px(32, 43, "MO")

    # ---------- small book
    poly([(23, 55), (41, 55), (42, 62), (22, 62)], "B1")
    line([(22, 62), (42, 62)], "B2")
    poly([(24, 54), (31, 56), (31, 61), (24, 60)], "P1")
    poly([(33, 56), (40, 54), (40, 60), (33, 61)], "P1")
    line([(32, 56), (32, 62)], "B2")
    for y in (57, 59):
        line([(26, y), (29, y + 1)], "PT")
        line([(35, y + 1), (38, y)], "PT")
    if flip == 1:
        poly([(33, 56), (38, 51), (39, 57), (33, 61)], "P1")
        line([(38, 51), (39, 57)], "P2")
    elif flip == 2:
        poly([(31, 49), (33, 49), (33, 61), (31, 61)], "P1")
        line([(33, 49), (33, 61)], "P2")
    elif flip == 3:
        poly([(31, 56), (26, 51), (25, 57), (31, 61)], "P1")
        line([(26, 51), (25, 57)], "P2")
    ell(19, 56, 24, 61, "S1")
    ell(40, 56, 45, 61, "S1")
    return outline(im)


def outline(im):
    w, h = im.size
    src = im.copy()
    g = lambda x, y: src.getpixel((x, y)) if 0 <= x < w and 0 <= y < h else (0, 0, 0, 0)
    mat = lambda p: NAME.get(p, "  ")[0] if p[3] else None
    for y in range(h):
        for x in range(w):
            p = g(x, y)
            nb = [g(x + 1, y), g(x - 1, y), g(x, y + 1), g(x, y - 1)]
            if not p[3]:
                if any(q[3] for q in nb):
                    im.putpixel((x, y), RGB["OL"])
                continue
            m = mat(p)
            if m == "H" and any(mat(q) == "S" for q in nb):
                im.putpixel((x, y), RGB["HL"])
            elif NAME.get(p) == "S1" and mat(g(x, y - 1)) == "H":
                im.putpixel((x, y), RGB["S2"])
    return im


# unique frames; animations reference them by index
FRAMES = {
    "ruhe": dict(),
    "ruhe_tief": dict(dy=1),
    "blinzeln": dict(blink=True),
    "reden": dict(dy=1, mouth="open"),
    "reden_zu": dict(dy=1),
    "blaettern1": dict(flip=1),
    "blaettern2": dict(flip=2, sway=1),
    "blaettern3": dict(flip=3, sway=1),
}
NAMES = list(FRAMES)
ANIM = {  # name -> (frame names, ms per frame, loop)
    "idle": (["ruhe"] * 3 + ["ruhe_tief"] * 3 + ["ruhe"] * 2 + ["blinzeln"] + ["ruhe"] * 2, 150, True),
    "reden": (["reden", "reden_zu"], 140, True),
    "blaettern": (["blaettern1", "blaettern2", "blaettern3", "ruhe"], 130, False),
}
BG = (236, 232, 245, 255)


def main():
    os.makedirs(PUBLIC, exist_ok=True)
    imgs = [frame(**FRAMES[n]) for n in NAMES]
    sheet = Image.new("RGBA", (64 * len(imgs), 64))
    for i, f in enumerate(imgs):
        sheet.alpha_composite(f, (64 * i, 0))
    sheet.save(os.path.join(PUBLIC, "begleiterin.png"))
    meta = {"groesse": 64, "frames": NAMES,
            "animationen": {k: {"frames": [NAMES.index(n) for n in fs], "ms": ms, "schleife": lp}
                            for k, (fs, ms, lp) in ANIM.items()}}
    with open(META, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=2)

    # Pixel-Studio-Beispiel: Palette + jedes Bild als Zeichenkette (ein Zeichen je Pixel, "." = durchsichtig)
    palette, zeichen = [], {}
    bilder = []
    for f in imgs:
        zeilen = []
        for y in range(64):
            z = ""
            for x in range(64):
                r, g, b, a = f.getpixel((x, y))
                if a < 128:
                    z += "."
                    continue
                farbe = "#%02x%02x%02x" % (r, g, b)
                if farbe not in zeichen:
                    zeichen[farbe] = ALPHABET[len(palette)]
                    palette.append(farbe)
                z += zeichen[farbe]
            zeilen.append(z)
        bilder.append(zeilen)
    with open(STUDIO, "w", encoding="utf-8") as fh:
        json.dump({"palette": palette, "alphabet": ALPHABET[:len(palette)], "bilder": dict(zip(NAMES, bilder))}, fh)

    seq = ANIM["idle"][0] + ["reden", "reden_zu"] * 3 + ANIM["blaettern"][0] + ANIM["idle"][0]
    gif = []
    for n in seq:
        c = Image.new("RGBA", (64, 64), BG)
        c.alpha_composite(imgs[NAMES.index(n)])
        gif.append(c.resize((384, 384), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
    gif[0].save(os.path.join(HERE, "vorschau.gif"), save_all=True, append_images=gif[1:],
                duration=150, loop=0, disposal=2)


if __name__ == "__main__":
    main()
