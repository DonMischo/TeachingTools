"""Begleiterin Lexi: chibi librarian companion (64x64 pixel art, twin tails).

Draws every frame in code. Writes frontend/public/begleiterin/begleiterin.png
(sprite sheet, one row, 64 px per frame), frontend/src/lib/begleiterinSprite.json
(animations -> frame indices), frontend/src/lib/pixel/bibliothekarin.json (palette + frames for
the Pixel-Studio example) and a scaled preview GIF next to this script.

Run: python scripts/begleiterin/zeichne.py [uebersicht.png]
(no Python here? Pillow is in the API container: copy the scripts in, run, copy back)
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
    # Musik-Outfits (musik.py)
    "K0": "#1d1b25", "K1": "#3b3747", "KS": "#cfd3dc", "RD": "#d7263d",
    "D1": "#c03fd9", "D2": "#7e2aa0", "DS": "#fff3a0",
    "O1": "#e98a2b", "O2": "#b4621a", "GC": "#f2c14e", "CB": "#8f1426",
    "RG": "#2e9e4f", "RY": "#f7d038",
    "LR": "#e0313f", "L2": "#a3192a", "FL": "#ff5a7a", "FY": "#ffe066",
    "MR": "#c8323c", "MB": "#1f2f6b", "MG": "#f0b93a", "MW": "#f4f6fb",
    "WB": "#9fd3f0", "W3": "#c9e8fa", "TG": "#e8c45a", "TI": "#e04ea0",
    # Zeichen über dem Kopf (Ausrufezeichen, Funkeln, Sterne, Fragezeichen, Zzz)
    "AY": "#ffd23f", "AO": "#d99a12", "QF": "#9cc8ff", "ZZ": "#d6e6ff",
}
RGB = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) + (255,) for k, v in C.items()}
NAME = {v: k for k, v in RGB.items()}


class Stift:
    """Zeichnet mit Versatz (ox, oy): der Kopf bewegt sich beim Headbangen eigens."""

    def __init__(self, im, d, ox=0, oy=0):
        self.im, self.d, self.ox, self.oy = im, d, ox, oy

    def P(self, pts):
        return [(x + self.ox, y + self.oy) for x, y in pts]

    def poly(self, pts, c):
        self.d.polygon(self.P(pts), fill=RGB[c])

    def ell(self, x0, y0, x1, y1, c=None, rand=None):
        self.d.ellipse((x0 + self.ox, y0 + self.oy, x1 + self.ox, y1 + self.oy),
                       fill=RGB[c] if c else None, outline=RGB[rand] if rand else None)

    def rect(self, x0, y0, x1, y1, c):
        self.d.rectangle((x0 + self.ox, y0 + self.oy, x1 + self.ox, y1 + self.oy), fill=RGB[c])

    def arc(self, x0, y0, x1, y1, von, bis, c):
        self.d.arc((x0 + self.ox, y0 + self.oy, x1 + self.ox, y1 + self.oy), von, bis, fill=RGB[c])

    def line(self, pts, c, w=1):
        self.d.line(self.P(pts), fill=RGB[c], width=w)

    def px(self, x, y, c):
        x, y = x + self.ox, y + self.oy
        if 0 <= x < 64 and 0 <= y < 64:
            self.im.putpixel((x, y), RGB[c])


SPIEGEL = (lambda x: x, lambda x: 64 - x)


# Eine Hand am Buch, die andere winkt, zeigt oder stützt das Kinn.
EINHAENDIG = {"winken1", "winken2", "winken_hoch", "zeigen1", "zeigen2", "kinn"}


def frame(dy=0, blink=False, mouth="smile", flip=0, sway=0, kopf=(0, 0), flug=0, outfit="schule", arme="buch",
          augen="offen", blick=(0, 0), lid=0, effekt="", wangen=False):
    """Ein Bild. kopf: Versatz des Kopfes, flug: Zöpfe fliegen hoch (Headbangen),
    outfit: Kleidung je Musikstil (musik.py), arme: buch | unten | hoch | rock | klatsch
    oder eine der Posen in EINHAENDIG (rechte Hand weg vom Buch).
    augen: offen | zu | froh (^^) | gross (staunt) | spirale | schlaf;
    blick: Pupillen verschoben (x −2…2, y −1…1); lid: Oberlid tiefer (0–2);
    effekt: Zeichen über ihr (EFFEKTE); wangen: kräftiger rot."""
    if blink:
        augen = "zu"
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    h = Stift(im, d, kopf[0], dy + kopf[1])   # Kopf
    b = Stift(im, d, 0, dy)                    # Körper
    s = sway

    # ---------- hair behind
    for m in SPIEGEL:
        # Fliegende Zöpfe: die Spitzen gehen hoch und nach außen.
        def f(x, y, k=1.0, m=m):
            return (m(x - flug * 2 * k), y - flug * 7 * k)
        h.poly([(m(15), 10), (m(8), 14), (m(3), 26), (m(2), 40), f(5 + s, 52), f(9 + s, 57),
                f(10, 46, 0.6), (m(12), 32), (m(16), 22)], "H1")
        h.line([(m(7), 22), (m(5), 36), f(7 + s, 50)], "H2")
        h.line([(m(10), 18), (m(8), 30)], "H0")
    h.ell(10, 5, 54, 46, "H2", "HL")

    # ---------- tiny body
    koerper(b, outfit)
    b.rect(29, 44, 35, 48, "S2")
    halsschmuck(b, outfit)
    if arme in ("unten", "klatsch"):
        arm_posen(b, arme, outfit)

    # ---------- big round face, chin with outline (else it melts into neck and collar)
    h.ell(14, 14, 50, 46, "S1")
    h.arc(14, 14, 50, 46, 38, 142, "OL")

    # ---------- front hair
    h.poly([(12, 30), (13, 18), (19, 10), (32, 7), (45, 10), (51, 18), (52, 30),
            (49, 24), (47, 28), (44, 21), (41, 26), (38, 19), (35, 24), (32, 18), (29, 23),
            (26, 17), (23, 24), (20, 19), (17, 26), (15, 22)], "H1")
    lockL = [(11, 20), (17, 22), (18, 36), (16, 46), (13 + s, 49), (11, 40)]
    h.poly(lockL, "H1")
    h.poly([(64 - x, y) for x, y in lockL], "H1")
    h.line([(14, 28), (14, 44)], "H2")
    h.line([(50, 28), (50, 44)], "H2")
    for a, c in [((26, 16), (25, 11)), ((32, 17), (32, 12)), ((38, 18), (40, 13)),
                 ((20, 18), (18, 14)), ((44, 20), (46, 16))]:
        h.line([a, c], "H2")
    for x, y in [(18, 14), (19, 13), (20, 12), (21, 12), (22, 11), (42, 11), (43, 12),
                 (44, 12), (45, 13), (46, 14)]:
        h.px(x, y, "H0")
    # ahoge
    h.line([(31, 7), (32, 3), (35, 1), (37, 2)], "H1")
    h.px(32, 5, "H0")

    kopfschmuck(h, outfit)

    # ---------- huge eyes
    def eye(cx, outer):
        P = lambda pts, c: [h.px(cx + x, y, c) for x, y in pts]  # noqa: E731
        if augen == "zu":
            for x in range(cx - 3, cx + 4):
                h.px(x, 33, "E0")
            h.px(cx - 4, 32, "E0"); h.px(cx + 4, 32, "E0")
            h.px(cx + 5 * outer, 31, "E0")
            return
        if augen == "froh":   # ^^
            P([(-4, 33), (-4, 32), (-3, 32), (-3, 31), (-2, 31), (-2, 30), (-1, 30), (-1, 29), (0, 29),
               (1, 29), (1, 30), (2, 30), (2, 31), (3, 31), (3, 32), (4, 32), (4, 33)], "E0")
            return
        if augen == "schlaf":   # ‿ mit Wimper
            P([(-4, 31), (-3, 32), (-2, 33), (-1, 33), (0, 33), (1, 33), (2, 33), (3, 32), (4, 31)], "E0")
            h.px(cx + 5 * outer, 30, "E0")
            return
        if augen in ("gross", "spirale"):   # weit offen: Weiß, oben die Wimpern einen Pixel höher
            for x in range(cx - 3, cx + 4):
                h.px(x, 26, "E0")
            for x in range(cx - 4, cx + 5):
                h.px(x, 27, "E0")
            h.px(cx + 5 * outer, 26, "E0"); h.px(cx + 5 * outer, 27, "E0")
            for y in range(28, 35):
                for x in range(cx - 4, cx + 5):
                    h.px(x, y, "EW")
            for x in range(cx - 3, cx + 4):
                h.px(x, 35, "EW")
            if augen == "spirale":
                P([(x, 31 + y) for x, y in SPIRALE], "E1")
                return
            P([(-1, 29), (0, 29), (1, 29)], "E1")
            P([(x, y) for y in (30, 31, 32) for x in range(-2, 3)], "E2")
            P([(-1, 33), (0, 33), (1, 33)], "E3")
            P([(0, 30), (0, 31), (1, 31)], "E1")
            h.px(cx - 1, 30, "EW")
            for x in range(cx - 2, cx + 3):
                h.px(x, 36, "S3")
            return
        # offen: Oberlid nach lid, Pupille nach blick
        t = 27 + lid
        bx, by = blick
        for x in range(cx - 3, cx + 4):
            h.px(x, t, "E0")
        for x in range(cx - 4, cx + 5):
            h.px(x, t + 1, "E0")
        h.px(cx + 5 * outer, t, "E0"); h.px(cx + 5 * outer, t + 1, "E0")
        rows = {29: "E1", 30: "E1", 31: "E2", 32: "E2", 33: "E2", 34: "E3"}
        for y, c in rows.items():
            if y > t + 1:
                for x in range(cx - 4, cx + 5):
                    h.px(x, y, c)
        for x in range(cx - 3, cx + 4):
            h.px(x, 35, "E3")
        for y in (31 + by, 32 + by, 33 + by):
            if t + 1 < y <= 35:
                for x in (cx - 1 + bx, cx + bx, cx + 1 + bx):
                    h.px(x, y, "E1")
        for x, y in [(cx - 3, 30), (cx - 2, 30), (cx - 3, 31), (cx - 2, 31)]:
            if y > t + 1:
                h.px(x, y, "EW")
        h.px(cx + 2, 34, "EW"); h.px(cx + 3, 33, "EW"); h.px(cx - 2, 35, "EW")
        for x in range(cx - 2, cx + 3):
            h.px(x, 36, "S3")

    eye(24, -1)
    eye(40, 1)
    for cx in (24, 40):
        h.ell(cx - 7, 25, cx + 7, 39, None, "G0")
        h.px(cx - 5, 35, "GG"); h.px(cx - 4, 36, "GG"); h.px(cx - 5, 36, "GG")
    h.px(32, 31, "G0")

    # ---------- blush + mouth
    for x in (15, 16, 17, 47, 48, 49):
        h.px(x, 40, "BL"); h.px(x, 41, "BL")
    if wangen:
        for x in (18, 19, 45, 46):
            h.px(x, 40, "BL"); h.px(x, 41, "BL")
        for x in (16, 17, 18, 46, 47, 48):
            h.px(x, 42, "BL")
    mund(h, mouth)

    # Erhobene Arme vor Haar und Gesicht
    if arme in ("hoch", "rock"):
        arm_posen(b, arme, outfit)
    elif arme in EINHAENDIG:
        ein_arm(b, arme, outfit)

    # ---------- small book (right hand only when it is not busy)
    if arme == "buch" or arme in EINHAENDIG:
        b.poly([(23, 55), (41, 55), (42, 62), (22, 62)], "B1")
        b.line([(22, 62), (42, 62)], "B2")
        b.poly([(24, 54), (31, 56), (31, 61), (24, 60)], "P1")
        b.poly([(33, 56), (40, 54), (40, 60), (33, 61)], "P1")
        b.line([(32, 56), (32, 62)], "B2")
        for y in (57, 59):
            b.line([(26, y), (29, y + 1)], "PT")
            b.line([(35, y + 1), (38, y)], "PT")
        if flip == 1:
            b.poly([(33, 56), (38, 51), (39, 57), (33, 61)], "P1")
            b.line([(38, 51), (39, 57)], "P2")
        elif flip == 2:
            b.poly([(31, 49), (33, 49), (33, 61), (31, 61)], "P1")
            b.line([(33, 49), (33, 61)], "P2")
        elif flip == 3:
            b.poly([(31, 56), (26, 51), (25, 57), (31, 61)], "P1")
            b.line([(26, 51), (25, 57)], "P2")
        b.ell(19, 56, 24, 61, "S1")
        if arme == "buch":
            b.ell(40, 56, 45, 61, "S1")

    effekt_zeichnen(Stift(im, d, 0, 0), effekt)
    return outline(im)


def mund(h, m):
    if m == "smile":
        h.px(30, 41, "ML"); h.px(34, 41, "ML")
        for x in (31, 32, 33):
            h.px(x, 42, "ML")
    elif m == "schrei":   # Rock: weit offen
        h.rect(30, 40, 34, 43, "MO")
        h.rect(31, 42, 33, 43, "MT")
    elif m == "lachen":   # offen und froh (D)
        for x in range(30, 35):
            h.px(x, 41, "MO")
        h.px(30, 42, "MO"); h.px(34, 42, "MO")
        for x in (31, 32, 33):
            h.px(x, 42, "MT"); h.px(x, 43, "MO")
    elif m == "o":   # staunt
        for x in (31, 32, 33):
            h.px(x, 41, "MO"); h.px(x, 42, "MT"); h.px(x, 43, "MT"); h.px(x, 44, "MO")
        for y in (42, 43):
            h.px(30, y, "MO"); h.px(34, y, "MO")
    elif m == "welle":   # schwindelig
        for x, y in [(29, 42), (30, 41), (31, 41), (32, 42), (33, 43), (34, 43), (35, 42)]:
            h.px(x, y, "ML")
    elif m == "hm":   # nachdenklich, schief
        for x in (30, 31, 32, 33):
            h.px(x, 42, "ML")
        h.px(34, 41, "ML")
    elif m == "schlaf":
        h.px(31, 42, "ML"); h.px(32, 42, "MO"); h.px(33, 42, "ML"); h.px(32, 43, "ML")
    elif m == "katze":   # verschmitzt ω
        for x, y in [(29, 41), (30, 42), (31, 42), (32, 41), (33, 42), (34, 42), (35, 41)]:
            h.px(x, y, "ML")
    else:   # open
        for x in (31, 32, 33):
            h.px(x, 41, "MO")
        h.px(31, 42, "MO"); h.px(32, 42, "MT"); h.px(33, 42, "MO")
        h.px(32, 43, "MO")


def _spirale():
    """Eckige Spirale mit Lücken, Mitte (0, 0), passt in 7 × 7 (Augen bei Schwindel)."""
    pts, x, y = [(0, 0)], 0, 0
    for i, n in enumerate([1, 1, 2, 2, 3, 3, 4]):
        dx, dy = [(1, 0), (0, 1), (-1, 0), (0, -1)][i % 4]
        for _ in range(2 * n if i < 6 else 2 * n - 1):
            x, y = x + dx, y + dy
            pts.append((x, y))
    return [(x - 1, y - 1) for x, y in pts if -3 <= x - 1 <= 4 and -3 <= y - 1 <= 3]


SPIRALE = _spirale()


def stempel(st, bild, x0, y0, farben, rand="OL"):
    """Kleines Pixelbild (Zeilen, "." = frei) mit Rand ringsum, damit es auch vor Haar und Gesicht steht."""
    punkte = [(x0 + i, y0 + j, farben[c]) for j, z in enumerate(bild) for i, c in enumerate(z) if c != "."]
    if rand:
        for x, y, _ in punkte:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                st.px(x + dx, y + dy, rand)
    for x, y, c in punkte:
        st.px(x, y, c)


HAUT = {"#": "S1", "s": "S2"}
HAND_OFFEN = [".#.#.#", ".#.#.#", ".#####", "######", ".#####", "..sss."]
HAND_WINK = ["..#.#.#", ".#.#.#.", ".#####.", "######.", ".#####.", "..sss.."]
HAND_ZEIGEN = ["..#..", "..#..", "..#..", ".###.", "#####", "#####", ".sss."]
FAUST = [".###.", "#####", "#####", ".sss."]
# Pose: (Hand, Hand oben links, Armende)
EIN_ARM = {
    "winken1": (HAND_OFFEN, (50, 29), (52, 36)),
    "winken2": (HAND_WINK, (52, 30), (54, 37)),
    "winken_hoch": (HAND_OFFEN, (51, 25), (53, 32)),
    "zeigen1": (HAND_ZEIGEN, (49, 31), (51, 39)),
    "zeigen2": (HAND_ZEIGEN, (50, 30), (52, 38)),
    "kinn": (FAUST, (34, 44), (37, 48)),
}


def ein_arm(b, arme, outfit):
    """Rechter Arm (im Bild) von der Schulter zur Hand: Ärmel mit Rand, Manschette, Hand."""
    hand, (hx, hy), ende = EIN_ARM[arme]
    a = AERMEL.get(outfit, "W1")
    sch = (42, 54)
    b.line([sch, ende], "OL", 6)
    b.line([sch, ende], a, 4)
    mitte = (sch[0] + (ende[0] - sch[0]) * 0.7, sch[1] + (ende[1] - sch[1]) * 0.7)
    b.line([mitte, ende], "W1", 4)
    stempel(b, hand, hx, hy, HAUT)


def zett(n):
    return ["#" * n] + ["." * (n - 2 - i) + "#" + "." * (i + 1) for i in range(n - 2)] + ["#" * n]


AUSRUF = ["#o", "#o", "#o", "#o", "#o", "..", "#o", "#o"]
AUSRUF_KLEIN = ["#o", "#o", "#o", "..", "#o"]
FRAGE = [".###.", "##.##", "...##", "..##.", "..#..", ".....", "..#.."]
FUNKE = ["..#..", "..#..", "##w##", "..#..", "..#.."]
FUNKE_KLEIN = [".#.", "#w#", ".#."]
STERN = ["..#..", ".###.", "#####", ".###.", ".#.#."]
GELB = {"#": "AY", "o": "AO", "w": "EW"}


def _sterne(phase):
    import math
    out = []
    for i in range(3):
        w = math.radians(phase * 40 + i * 120)
        out.append((STERN, round(32 + 22 * math.cos(w)) - 2, round(5 + 3 * math.sin(w)) - 2, GELB))
    return out


EFFEKTE = {
    "ausruf": [(AUSRUF, 57, 1, GELB)],
    "ausruf_klein": [(AUSRUF_KLEIN, 58, 3, GELB)],
    "frage1": [(FRAGE, 2, 2, {"#": "QF"})],
    "frage2": [(FRAGE, 2, 1, {"#": "QF"})],
    "funkeln1": [(FUNKE, 1, 1, GELB), (FUNKE_KLEIN, 59, 22, GELB), (FUNKE, 57, 41, GELB), (FUNKE_KLEIN, 2, 44, GELB)],
    "funkeln2": [(FUNKE_KLEIN, 3, 3, GELB), (FUNKE, 57, 17, GELB), (FUNKE_KLEIN, 59, 46, GELB), (FUNKE, 0, 37, GELB)],
    "sterne1": _sterne(0), "sterne2": _sterne(1), "sterne3": _sterne(2),
    # Zzz steigen auf: klein, dann ein größeres darüber, das weiter hoch wandert
    "zzz1": [(zett(3), 56, 12, {"#": "ZZ"})],
    "zzz2": [(zett(3), 56, 12, {"#": "ZZ"}), (zett(4), 59, 6, {"#": "ZZ"})],
    "zzz3": [(zett(3), 56, 12, {"#": "ZZ"}), (zett(5), 58, 0, {"#": "ZZ"})],
}


def effekt_zeichnen(e, effekt):
    for bild, x, y, farben in EFFEKTE.get(effekt, []):
        stempel(e, bild, x, y, farben)


# ── Kleidung je Musikstil ────────────────────────────────────────────────────

AERMEL = {"schule": "N1", "rock": "K0", "disco": "D1", "hiphop": "O1", "reggae": "RG",
          "latin": "S1", "marsch": "MR", "walzer": "WB"}


def koerper(b, outfit):
    if outfit == "schule":
        b.ell(19, 47, 45, 66, "W1")
        b.poly([(19, 53), (27, 47), (32, 55), (37, 47), (45, 53), (46, 58), (18, 58)], "N1")
        b.line([(18, 57), (46, 57)], "W1")
        b.line([(27, 48), (31, 55)], "N2")
        b.line([(37, 48), (33, 55)], "N2")
        b.poly([(29, 50), (35, 50), (32, 55)], "R1")
        b.rect(31, 49, 33, 50, "R2")
    elif outfit == "rock":  # Hard Rock: Lederjacke mit Nieten, Bandshirt, Nietenhalsband
        b.ell(18, 46, 46, 67, "K0")
        b.poly([(28, 47), (36, 47), (35, 64), (29, 64)], "W1")
        b.poly([(33, 50), (30, 55), (32, 55), (30, 60), (34, 54), (32, 54), (34, 50)], "RD")  # Blitz
        b.line([(28, 47), (25, 58)], "K1")
        b.line([(36, 47), (39, 58)], "K1")
        for x, y in [(21, 51), (23, 49), (25, 48), (43, 51), (41, 49), (39, 48), (22, 56), (42, 56)]:
            b.px(x, y, "KS")
    elif outfit == "disco":
        b.ell(19, 47, 45, 66, "D1")
        b.poly([(27, 47), (37, 47), (32, 53)], "S1")
        b.line([(20, 58), (44, 58)], "D2")
        for x, y in [(22, 52), (26, 56), (31, 60), (36, 55), (41, 52), (39, 61), (24, 61), (33, 57)]:
            b.px(x, y, "DS")
    elif outfit == "hiphop":  # Kapuzenpulli + Goldkette
        b.ell(21, 42, 43, 51, "O2")   # Kapuze im Nacken
        b.ell(17, 47, 47, 67, "O1")
        b.line([(29, 50), (29, 58)], "W1")
        b.line([(35, 50), (35, 58)], "W1")
        b.line([(24, 53), (27, 56), (32, 57), (37, 56), (40, 53)], "GC")
        b.rect(31, 57, 33, 59, "GC")
        b.line([(22, 62), (42, 62)], "O2")
    elif outfit == "reggae":
        b.ell(19, 47, 45, 66, "RG")
        b.rect(19, 52, 45, 53, "RY")
        b.rect(19, 54, 45, 55, "RD")
    elif outfit == "latin":  # Rüschen über den Schultern
        b.ell(19, 47, 45, 66, "LR")
        b.poly([(19, 50), (23, 48), (27, 51), (32, 48), (37, 51), (41, 48), (45, 50), (45, 53), (19, 53)], "L2")
        b.line([(22, 58), (42, 58)], "L2")
    elif outfit == "marsch":  # Uniform mit Schulterstücken und Knöpfen
        b.ell(19, 47, 45, 66, "MR")
        b.line([(22, 49), (40, 63)], "MW", 2)
        b.line([(42, 49), (24, 63)], "MW", 2)
        b.rect(18, 48, 23, 50, "MG")
        b.rect(41, 48, 46, 50, "MG")
        for y in (52, 56, 60):
            b.px(32, y, "MG")
    elif outfit == "walzer":  # Ballkleid mit Puffärmeln
        b.ell(19, 47, 45, 66, "WB")
        b.poly([(26, 47), (38, 47), (32, 52)], "S1")
        b.ell(16, 47, 24, 54, "W3")
        b.ell(40, 47, 48, 54, "W3")
        b.px(32, 53, "TG")


def halsschmuck(b, outfit):
    """Nach dem Hals: Nietenhalsband (Rock)."""
    if outfit == "rock":
        b.rect(29, 46, 35, 47, "K0")
        for x in (29, 31, 33, 35):
            b.px(x, 45, "KS")


def arm_posen(b, arme, outfit):
    a = AERMEL.get(outfit, "W1")

    def hand(x0, y0):
        b.ell(x0, y0, x0 + 5, y0 + 5, "S1")

    if arme == "unten":
        for m in SPIEGEL:
            b.line([(m(22), 52), (m(18), 60)], a, 4)
        hand(15, 58); hand(44, 58)
    elif arme == "hoch":
        for m in SPIEGEL:
            b.line([(m(22), 51), (m(10), 39)], a, 4)
        hand(6, 33); hand(53, 33)
    elif arme == "klatsch":
        b.line([(22, 52), (29, 58)], a, 4)
        b.line([(42, 52), (35, 58)], a, 4)
        hand(29, 55)
    elif arme == "rock":  # links unten, rechts die Pommesgabel
        b.line([(22, 52), (18, 60)], a, 4)
        hand(15, 58)
        b.line([(42, 51), (53, 39)], a, 4)
        hand(51, 34)
        for y in (30, 31, 32, 33):
            b.px(51, y, "S1"); b.px(56, y, "S1")
        # Nietenarmband
        b.line([(50, 41), (55, 43)], "K0", 3)
        b.px(51, 41, "KS"); b.px(53, 42, "KS")


def kopfschmuck(h, outfit):
    if outfit == "schule":
        for m in SPIEGEL:
            h.poly([(m(9), 8), (m(14), 11), (m(9), 15)], "BW")
            h.poly([(m(19), 8), (m(14), 11), (m(19), 15)], "BW")
            h.rect(min(m(13), m(15)), 10, max(m(13), m(15)), 12, "BD")
            h.px(m(10), 10, "BH"); h.px(m(18), 10, "BH")
    elif outfit == "rock":  # rotes Bandana, Zopfbänder mit Nieten
        h.poly([(12, 13), (52, 13), (52, 17), (12, 17)], "RD")
        for x in range(14, 52, 4):
            h.px(x, 15, "W1")
        h.poly([(52, 14), (58, 18), (55, 20), (51, 17)], "RD")
        for m in SPIEGEL:
            h.rect(min(m(11), m(16)), 9, max(m(11), m(16)), 13, "K0")
            h.px(m(12), 11, "KS"); h.px(m(14), 11, "KS")
    elif outfit == "disco":  # Sternspangen
        for m in SPIEGEL:
            cx = m(14)
            h.poly([(cx, 6), (cx + 1, 9), (cx + 4, 10), (cx + 1, 11), (cx, 14), (cx - 1, 11), (cx - 4, 10), (cx - 1, 9)], "DS")
    elif outfit == "hiphop":  # Cap mit Schirm zur Seite
        h.ell(13, 1, 51, 18, "RD")
        h.line([(32, 2), (32, 11)], "CB")
        h.poly([(46, 12), (61, 9), (61, 13), (47, 16)], "CB")
    elif outfit == "reggae":  # gestreifte Strickmütze
        h.ell(8, 0, 56, 16, "RD")
        h.poly([(10, 6), (54, 6), (55, 10), (9, 10)], "RY")
        h.poly([(9, 10), (55, 10), (53, 14), (11, 14)], "RG")
    elif outfit == "latin":  # Blüte im Haar, Schleife rechts
        for dx, dy in [(-3, 0), (3, 0), (0, -3), (0, 3), (-2, -2), (2, 2), (-2, 2), (2, -2)]:
            h.ell(13 + dx - 2, 11 + dy - 2, 13 + dx + 2, 11 + dy + 2, "FL")
        h.ell(11, 9, 15, 13, "FY")
        m = SPIEGEL[1]
        h.poly([(m(9), 8), (m(14), 11), (m(9), 15)], "L2")
        h.poly([(m(19), 8), (m(14), 11), (m(19), 15)], "L2")
    elif outfit == "marsch":  # Tschako mit Federbusch
        h.rect(21, 1, 43, 12, "MB")
        h.rect(21, 10, 43, 12, "MG")
        h.rect(19, 12, 45, 13, "K0")
        h.ell(29, -2, 35, 4, "MW")
    elif outfit == "walzer":  # Diadem
        h.line([(22, 9), (25, 6), (28, 9), (32, 4), (36, 9), (39, 6), (42, 9)], "TG", 2)
        h.px(32, 6, "TI"); h.px(25, 8, "TI"); h.px(39, 8, "TI")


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
    # Winken (Begrüßung)
    "winken1": dict(arme="winken1", mouth="open"),
    "winken2": dict(arme="winken2", mouth="smile"),
    # »Hi! Listen!«: hüpft mit Ausrufezeichen, winkt
    "hi_sprung": dict(dy=-2, arme="winken_hoch", mouth="open", effekt="ausruf"),
    "hi_oben": dict(dy=-2, arme="winken_hoch", mouth="lachen", effekt="ausruf"),
    "hi_land": dict(dy=1, arme="winken1", mouth="open", effekt="ausruf"),
    "hi_winken1": dict(arme="winken1", mouth="lachen", effekt="ausruf"),
    "hi_winken2": dict(arme="winken2", mouth="open", effekt="ausruf"),
    # Freuen ^^
    "freu_oben": dict(dy=-2, augen="froh", mouth="lachen", effekt="funkeln1", wangen=True),
    "freu_unten": dict(augen="froh", mouth="lachen", effekt="funkeln2", wangen=True),
    # Staunen / Aufwachen
    "staun_auf": dict(dy=-1, augen="gross", mouth="o", effekt="ausruf_klein"),
    "staunen": dict(augen="gross", mouth="o"),
    "wach_auf": dict(dy=-2, augen="gross", mouth="o", effekt="ausruf"),
    # Nicken
    "nick1": dict(kopf=(0, 1), lid=1),
    "nick2": dict(kopf=(0, 2), augen="froh"),
    # Erklären mit Zeigefinger
    "zeigen1": dict(arme="zeigen1", mouth="open"),
    "zeigen2": dict(arme="zeigen2"),
    # Nachdenken: Hand am Kinn, Blick nach oben, Fragezeichen
    "denken1": dict(arme="kinn", blick=(-2, -1), mouth="hm", effekt="frage1"),
    "denken2": dict(arme="kinn", blick=(-2, -1), mouth="hm", effekt="frage2"),
    # Schwindelig nach vielen Klicks
    "schwindel1": dict(kopf=(-1, 0), augen="spirale", mouth="welle", effekt="sterne1"),
    "schwindel2": dict(augen="spirale", mouth="welle", effekt="sterne2"),
    "schwindel3": dict(kopf=(1, 0), augen="spirale", mouth="welle", effekt="sterne3"),
    # Lesen (lange keine Eingabe): Blick ins Buch, ab und zu eine Seite
    "lesen": dict(kopf=(0, 1), lid=2, blick=(0, 1)),
    "lesen_tief": dict(dy=1, kopf=(0, 1), lid=2, blick=(0, 1)),
    "lesen_b1": dict(kopf=(0, 1), lid=2, blick=(1, 1), flip=1),
    "lesen_b2": dict(kopf=(0, 1), lid=2, blick=(0, 1), flip=2, sway=1),
    "lesen_b3": dict(kopf=(0, 1), lid=2, blick=(-1, 1), flip=3, sway=1),
    # Schlafen (noch länger nichts): Zzz
    "schlaf1": dict(kopf=(0, 2), augen="schlaf", mouth="schlaf", effekt="zzz1"),
    "schlaf2": dict(dy=1, kopf=(0, 2), augen="schlaf", mouth="schlaf", effekt="zzz2"),
    "schlaf3": dict(dy=1, kopf=(0, 2), augen="schlaf", mouth="schlaf", effekt="zzz3"),
    # Zuhören (Menü offen): Blick zur Sprechblase
    "hoeren": dict(kopf=(-1, 0), blick=(-2, -1)),
    "hoeren_tief": dict(dy=1, kopf=(-1, 0), blick=(-2, -1)),
    "hoeren_blinzeln": dict(kopf=(-1, 0), blink=True),
    # Umschauen: halb geschlossene Lider beim Blick zur Seite und nach unten
    "schau_halb_l": dict(lid=1, blick=(-2, 0)),
    "schau_halb_u": dict(lid=1, blick=(1, 1)),
    # Maus über ihr: verschmitzt
    "schmunzeln": dict(lid=1, mouth="katze", wangen=True),
    "schmunzeln_tief": dict(dy=1, lid=1, mouth="katze", wangen=True),
}
# Augen folgen der Maus: Ruhebilder mit verschobenen Pupillen (l/r = links/rechts, o/u = oben/unten).
BLICKE = {"l": (-2, 0), "r": (2, 0), "o": (0, -1), "u": (0, 1), "lo": (-2, -1), "ro": (2, -1), "lu": (-2, 1), "ru": (2, 1)}
for _k, _v in BLICKE.items():
    FRAMES[f"ruhe_{_k}"] = dict(blick=_v)
    FRAMES[f"ruhe_tief_{_k}"] = dict(dy=1, blick=_v)
NAMES = list(FRAMES)
ANIM = {  # name -> (frame names, ms per frame, loop)
    "idle": (["ruhe"] * 3 + ["ruhe_tief"] * 3 + ["ruhe"] * 2 + ["blinzeln"] + ["ruhe"] * 2, 150, True),
    "reden": (["reden", "reden_zu"], 140, True),
    "blaettern": (["blaettern1", "blaettern2", "blaettern3", "ruhe"], 130, False),
    "hallo": (["winken1", "winken2"] * 3 + ["ruhe"], 150, False),
    "hiListen": (["hi_sprung", "hi_oben", "hi_land"] + ["hi_winken1", "hi_winken2"] * 3 + ["ruhe"], 120, False),
    "freuen": (["freu_oben", "freu_unten"] * 3 + ["ruhe"], 140, False),
    "staunen": (["staun_auf"] + ["staunen"] * 4 + ["blinzeln", "ruhe"], 150, False),
    "nicken": (["nick1", "nick2", "nick1", "ruhe"] * 2, 110, False),
    "erklaeren": (["zeigen1", "zeigen2"] * 4 + ["ruhe"], 220, False),
    "nachdenken": (["denken1", "denken1", "denken2", "denken2"] * 2 + ["ruhe"], 220, False),
    "schwindelig": (["schwindel1", "schwindel2", "schwindel3", "schwindel2"] * 3 + ["blinzeln", "ruhe"], 120, False),
    "aufwachen": (["wach_auf", "staunen", "staunen", "blinzeln", "ruhe"], 160, False),
    "lesen": (["lesen"] * 6 + ["lesen_tief"] * 3 + ["lesen"] * 6 + ["lesen_b1", "lesen_b2", "lesen_b3"]
              + ["lesen"] * 4, 220, True),
    "schlafen": (["schlaf1", "schlaf1", "schlaf2", "schlaf2", "schlaf3", "schlaf3"], 450, True),
    "zuhoeren": (["hoeren"] * 4 + ["hoeren_tief"] * 3 + ["hoeren"] * 2 + ["hoeren_blinzeln"] + ["hoeren"] * 2, 160, True),
    "schmunzeln": (["schmunzeln"] * 5 + ["schmunzeln_tief"] * 3 + ["blinzeln"], 160, True),
    # Schaut sich um (Maus still): links, blinzeln, rechts, hoch, halb zu, runter, blinzeln
    "umschauen": (["ruhe_l"] * 3 + ["blinzeln", "ruhe"] + ["ruhe_r"] * 3 + ["ruhe_ro", "ruhe_o", "ruhe_lo"]
                  + ["schau_halb_l"] * 2 + ["ruhe", "blinzeln", "ruhe_u"] + ["schau_halb_u"] * 2 + ["ruhe"], 230, False),
}
# Pixel-Studio-Beispiel: nur diese Tags, zusammen 56 Bilder (das Studio fasst 64, etwas Platz bleibt).
STUDIO_TAGS = ["idle", "reden", "blaettern", "hallo", "freuen", "umschauen", "schlafen"]
BG = (236, 232, 245, 255)


def main(uebersicht=None):
    os.makedirs(PUBLIC, exist_ok=True)
    imgs = [frame(**FRAMES[n]) for n in NAMES]
    sheet = Image.new("RGBA", (64 * len(imgs), 64))
    for i, f in enumerate(imgs):
        sheet.alpha_composite(f, (64 * i, 0))
    sheet.save(os.path.join(PUBLIC, "begleiterin.png"))
    meta = {"groesse": 64, "frames": NAMES,
            "animationen": {k: {"frames": [NAMES.index(n) for n in fs], "ms": ms, "schleife": lp}
                            for k, (fs, ms, lp) in ANIM.items()},
            # Bild -> Blickrichtung -> Bild mit verschobenen Pupillen
            "blick": {n: {k: NAMES.index(f"{n}_{k}") for k in BLICKE} for n in ("ruhe", "ruhe_tief")}}
    with open(META, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=2)

    # Pixel-Studio-Beispiel: Palette + die Bilder der STUDIO_TAGS als Zeichenketten
    # (ein Zeichen je Pixel, "." = durchsichtig), dazu die Tags.
    studio = {n for t in STUDIO_TAGS for n in ANIM[t][0]}
    palette, zeichen = [], {}
    bilder = {}
    for n, f in zip(NAMES, imgs):
        if n not in studio:
            continue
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
        bilder[n] = zeilen
    with open(STUDIO, "w", encoding="utf-8") as fh:
        json.dump({"palette": palette, "alphabet": ALPHABET[:len(palette)], "bilder": bilder,
                   "animationen": {t: {"bilder": ANIM[t][0], "ms": ANIM[t][1]} for t in STUDIO_TAGS}}, fh)

    seq = (ANIM["idle"][0] + ANIM["hallo"][0] + ["reden", "reden_zu"] * 3 + ANIM["blaettern"][0]
           + ANIM["freuen"][0] + ANIM["umschauen"][0] + ANIM["staunen"][0] + ANIM["idle"][0])
    gif = []
    for n in seq:
        c = Image.new("RGBA", (64, 64), BG)
        c.alpha_composite(imgs[NAMES.index(n)])
        gif.append(c.resize((384, 384), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
    gif[0].save(os.path.join(HERE, "vorschau.gif"), save_all=True, append_images=gif[1:],
                duration=150, loop=0, disposal=2)

    if uebersicht:  # zum Ansehen: je Animation eine Reihe (verschiedene Bilder), dazu die Blicke, 3-fach
        reihen = [(k, list(dict.fromkeys(fs))) for k, (fs, _, _) in ANIM.items()]
        reihen.append(("blick", ["ruhe"] + [f"ruhe_{k}" for k in BLICKE]))
        breit = max(len(fs) for _, fs in reihen)
        bild = Image.new("RGBA", (70 + 66 * breit, 66 * len(reihen)), BG)
        stift = ImageDraw.Draw(bild)
        for z, (k, fs) in enumerate(reihen):
            stift.text((2, 66 * z + 28), k, fill=(40, 30, 60, 255))
            for sp, n in enumerate(fs):
                bild.alpha_composite(imgs[NAMES.index(n)], (70 + 66 * sp, 66 * z + 1))
        bild.resize((bild.width * 3, bild.height * 3), Image.NEAREST).save(uebersicht)


if __name__ == "__main__":
    import sys
    main(sys.argv[1] if len(sys.argv) > 1 else None)
