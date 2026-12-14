"""Bauformen der Kulturdörfer als Pixelbilder (16 px je Feld, wie bauten.py). Eine Form, viele Dörfer: Farben und Maße kommen aus dem Aufruf
(kulturdorf.py). Das Bild steht mit der Unterkante auf der Vorderkante des Grundrisses.

Häuser:  rundhaus, speicher, stelzenhaus, flachhaus, moschee, tempelturm, jurte, blockhaus, tipi, langhaus, hofhaus
Kleines: totem, pailou, baobab, stufenbrunnen   (KLEIN: Breite in Feldern)
"""
import random

from PIL import Image, ImageDraw

import bauten_japan as japan

T = 16
UMRISS = "#1c1d26"
PAL = {  # dunkel, Grundton, Licht
    "lehm": ("#8a4a28", "#c47a45", "#e6a56a"), "ocker": ("#9a6a2a", "#d49a46", "#f0c878"), "kalk": ("#b8ae98", "#ece4cf", "#fbf7ea"),
    "sand": ("#a8884e", "#dcc088", "#f2e0b0"), "rot": ("#7a2a22", "#b8442e", "#e0704a"), "holz": ("#3a2418", "#7a5234", "#a87848"),
    "bambus": ("#7a7a2a", "#b8b84a", "#dcdc7a"), "reet": ("#6a4c1c", "#a9802f", "#d9b458"), "palme": ("#2a6a30", "#4a9a48", "#80c870"),
    "stein": ("#5c5e6a", "#8e909c", "#b4b6c0"), "filz": ("#9a9484", "#d8d2bc", "#f4efdc"), "tuch": ("#8a2a2a", "#c83c3c", "#e86a5a"),
    "blau": ("#1d2a64", "#2f5ab0", "#5f8ad4"), "gruen": ("#1f5040", "#2f7a5a", "#58a880"), "gold": ("#8a6a1c", "#d8aa30", "#f4d868"),
    "rosa": ("#8a3a5a", "#d8688a", "#f4a0b8"), "weiss": ("#c8c2b0", "#f4f0e4", "#ffffff"), "schiefer": ("#22262f", "#3c4252", "#6a7288"),
    "orange": ("#8a4a1c", "#d87a2c", "#f4a850"), "violett": ("#4a2a5a", "#74468a", "#a070b8"), "tuerkis": ("#1f5a54", "#3a9a8a", "#78d0bc"),
}

# glasierte Ziegel für die Dächer des Hofhauses, des Pailou und der Pagode (japan._dach kennt sie sonst nicht)
japan.ZIEGEL.setdefault("rot", PAL["rot"])
japan.ZIEGEL.setdefault("gelb", PAL["gold"])
japan.ZIEGEL.setdefault("gruen", PAL["gruen"])


def _bild(w, h):
    b = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return b, ImageDraw.Draw(b)


def _wand(d, x0, y0, x1, y1, pal, muster=None, rnd=None):
    """Wandfläche mit Schattenkante rechts, Lichtkante links und feiner Körnung."""
    dkl, mid, hell = PAL[pal]
    d.rectangle((x0, y0, x1, y1), fill=mid, outline=UMRISS)
    d.line((x0 + 1, y0 + 1, x0 + 1, y1 - 1), fill=hell)
    d.line((x1 - 1, y0 + 1, x1 - 1, y1 - 1), fill=dkl)
    if rnd:
        for _ in range(max(4, (x1 - x0) * (y1 - y0) // 40)):
            d.point((rnd.randint(x0 + 2, x1 - 2), rnd.randint(y0 + 2, y1 - 2)), fill=dkl if rnd.random() < 0.5 else hell)
    if muster == "band":
        d.line((x0 + 1, y0 + 6, x1 - 1, y0 + 6), fill=PAL["gold"][1])
        for x in range(x0 + 3, x1 - 2, 6):
            d.polygon([(x, y0 + 7), (x + 2, y0 + 10), (x + 4, y0 + 7)], fill=PAL["tuch"][1])


def _kegel(d, cx, y_trauf, rx, h, pal, ueber=4, struktur="reet"):
    """Kegeldach mit Überstand und Struktur (Reet: senkrechte Strähnen)."""
    dkl, mid, hell = PAL[pal]
    d.polygon([(cx - rx - ueber, y_trauf), (cx, y_trauf - h), (cx + rx + ueber, y_trauf)], fill=mid, outline=UMRISS)
    for i in range(-rx - ueber + 2, rx + ueber - 1, 3):
        t = abs(i) / (rx + ueber)
        d.line((cx + i, y_trauf - 1, cx + int(i * 0.12), y_trauf - h + 3 + int(t * 4)), fill=dkl if (i // 3) % 2 else hell)
    d.line((cx - rx - ueber, y_trauf, cx + rx + ueber, y_trauf), fill=UMRISS)


def _tuer(d, cx, fuss, w=8, h=13, bogen=True, farbe="#2a1a1a"):
    d.rectangle((cx - w // 2, fuss - h, cx + w // 2, fuss), fill=farbe, outline=UMRISS)
    if bogen:
        d.pieslice((cx - w // 2, fuss - h - w // 2, cx + w // 2, fuss - h + w // 2), 180, 360, fill=farbe, outline=UMRISS)


def _fenster(d, x, y, w=5, h=6, farbe="#2a1a1a", rahmen=None):
    d.rectangle((x, y, x + w, y + h), fill=farbe, outline=rahmen or UMRISS)


def rundhaus(breite, rnd, wand="lehm", dach="reet", muster="band"):
    """Rundhütte aus Lehm mit Kegeldach aus Reet; bunte Bänder, dunkle Tür."""
    W = breite * T
    hw, hd = 22, 24 + breite * 2
    b, d = _bild(W + 16, hw + hd + 14)
    cx, fuss = (W + 16) // 2, hw + hd + 12
    x0, x1 = cx - W // 2 + 4, cx + W // 2 - 4
    _wand(d, x0, fuss - hw, x1, fuss, wand, muster, rnd)
    d.ellipse((x0, fuss - 3, x1, fuss + 3), fill=PAL[wand][0])
    _tuer(d, cx, fuss, 9, 14, True)
    _fenster(d, x0 + 4, fuss - hw + 7, 4, 5)
    _kegel(d, cx, fuss - hw, (x1 - x0) // 2, hd, dach, 5)
    d.rectangle((cx - 1, fuss - hw - hd - 3, cx + 1, fuss - hw - hd), fill=PAL["holz"][0])
    return b


def speicher(breite, rnd, wand="lehm", dach="reet"):
    """Kornspeicher auf Stelzen: bauchiger Korb, kleines Kegeldach, Leiter."""
    W = max(2, breite) * T
    b, d = _bild(W + 10, 70)
    cx, fuss = (W + 10) // 2, 69
    for px in (cx - W // 3, cx + W // 3 - 3, cx - 1):
        d.rectangle((px, fuss - 14, px + 3, fuss), fill=PAL["holz"][1], outline=UMRISS)
    d.ellipse((cx - W // 2 + 2, fuss - 44, cx + W // 2 - 2, fuss - 12), fill=PAL[wand][1], outline=UMRISS)
    for y in range(fuss - 40, fuss - 14, 5):
        d.arc((cx - W // 2 + 3, y - 6, cx + W // 2 - 3, y + 8), 20, 160, fill=PAL[wand][0])
    d.rectangle((cx - 3, fuss - 26, cx + 3, fuss - 17), fill="#2a1a1a", outline=UMRISS)
    _kegel(d, cx, fuss - 38, W // 2 - 2, 20, dach, 4)
    d.line((cx + W // 2 - 8, fuss - 14, cx + W // 2 - 2, fuss), fill=PAL["holz"][0], width=2)
    return b


def stelzenhaus(breite, rnd, wand="bambus", dach="palme", lang=False):
    """Pfahlhaus: Pfosten, Plattform, geflochtene Wand, hohes Giebeldach mit aufgebogenen Enden, Leiter."""
    W = breite * T
    dachh = 30 if not lang else 26
    ueber = 7
    b, d = _bild(W + 2 * ueber + 6, 34 + dachh + 24)
    x0, x1, fuss = ueber + 3, ueber + 3 + W, 34 + dachh + 22
    plat = fuss - 16
    for px in range(x0 + 2, x1, 10):
        d.rectangle((px, plat, px + 3, fuss), fill=PAL["holz"][1], outline=UMRISS)
    d.rectangle((x0 - 2, plat - 3, x1 + 2, plat + 1), fill=PAL["holz"][2], outline=UMRISS)
    top = plat - 24
    _wand(d, x0, top, x1, plat - 3, wand, None, rnd)
    for x in range(x0 + 3, x1 - 1, 4):
        d.line((x, top + 1, x, plat - 4), fill=PAL[wand][0])
    for y in range(top + 4, plat - 3, 5):
        d.line((x0 + 1, y, x1 - 1, y), fill=PAL[wand][2])
    _tuer(d, x0 + W // 2, plat - 3, 8, 14, False)
    dkl, mid, hell = PAL[dach]
    d.polygon([(x0 - ueber, top + 2), (x0 - ueber - 5, top - 6), (x0 + 6, top - dachh), (x1 - 6, top - dachh), (x1 + ueber + 5, top - 6), (x1 + ueber, top + 2)], fill=mid, outline=UMRISS)
    for y in range(top - dachh + 3, top + 1, 4):
        t = (y - (top - dachh)) / dachh
        d.line((x0 + 6 - (ueber + 4) * t, y, x1 - 6 + (ueber + 4) * t, y), fill=dkl)
    d.line((x0 + 6, top - dachh, x1 - 6, top - dachh), fill=hell)
    d.line((x1 - 6, plat + 1, x1 + 4, fuss), fill=PAL["holz"][0], width=2)       # Leiter
    return b


def flachhaus(breite, rnd, wand="sand", stock=2, bogen=True, markise=None):
    """Haus mit Flachdach: Brüstung, kleine Fenster, Torbogen, Dachterrasse; optional Markise vor dem Erdgeschoss."""
    W = breite * T
    H = stock * 22 + 14
    b, d = _bild(W + 8, H + 8)
    x0, x1, fuss = 4, 4 + W, H + 6
    for s in range(stock):
        y1, y0 = fuss - s * 22, fuss - (s + 1) * 22 + 1
        _wand(d, x0 + s * 2, y0, x1 - s * 2, y1, wand, None, rnd)
        for i in range(max(1, breite - 1)):
            fx = x0 + 8 + s * 2 + i * (W - 16) // max(1, breite - 1)
            if s == 0 and abs(fx + 2 - (x0 + W // 2)) < 8:
                continue
            _fenster(d, fx, y0 + 6, 4, 6)
            if bogen:
                d.pieslice((fx, y0 + 3, fx + 4, y0 + 9), 180, 360, fill="#2a1a1a")
    _tuer(d, x0 + W // 2, fuss, 10, 15, bogen)
    ty = fuss - stock * 22
    d.rectangle((x0 + (stock - 1) * 2 - 1, ty - 4, x1 - (stock - 1) * 2 + 1, ty + 1), fill=PAL[wand][2], outline=UMRISS)
    for x in range(x0 + stock * 2, x1 - stock * 2, 6):
        d.rectangle((x, ty - 6, x + 3, ty - 4), fill=PAL[wand][1], outline=UMRISS)
    if markise:
        a, c = PAL[markise][1], PAL["weiss"][1]
        for x in range(x0 + 3, x1 - 2):
            d.line((x, fuss - 20, x, fuss - 14), fill=a if (x // 4) % 2 else c)
        d.line((x0 + 3, fuss - 13, x1 - 3, fuss - 13), fill=UMRISS)
    return b


def moschee(breite, rnd, wand="kalk", kuppel="blau"):
    """Gebetshaus: Sockelhalle mit Torbogen, große Kuppel mit Halbmond und ein schlankes Minarett."""
    W = breite * T
    b, d = _bild(W + 40, 100)
    x0, x1, fuss = 4, 4 + W, 99
    _wand(d, x0, fuss - 36, x1, fuss, wand, None, rnd)
    for i in range(3):
        d.pieslice((x0 + 6 + i * (W - 12) // 3, fuss - 22, x0 + 6 + i * (W - 12) // 3 + 14, fuss - 8), 180, 360, fill="#2a1a1a")
    _tuer(d, x0 + W // 2, fuss, 12, 18, True)
    cx = x0 + W // 2
    r = W // 3
    d.pieslice((cx - r, fuss - 36 - r - 4, cx + r, fuss - 36 + r - 4), 180, 360, fill=PAL[kuppel][1], outline=UMRISS)
    d.arc((cx - r + 4, fuss - 36 - r, cx + r - 6, fuss - 36 + r - 8), 200, 290, fill=PAL[kuppel][2])
    d.line((cx, fuss - 36 - r - 4, cx, fuss - 36 - r - 12), fill=PAL["gold"][1], width=2)
    d.ellipse((cx - 3, fuss - 36 - r - 17, cx + 3, fuss - 36 - r - 11), outline=PAL["gold"][1])
    mx = x1 + 14                                           # Minarett
    d.rectangle((mx - 5, fuss - 82, mx + 5, fuss), fill=PAL[wand][1], outline=UMRISS)
    d.rectangle((mx - 8, fuss - 66, mx + 8, fuss - 62), fill=PAL[wand][2], outline=UMRISS)
    d.polygon([(mx - 6, fuss - 82), (mx, fuss - 96), (mx + 6, fuss - 82)], fill=PAL[kuppel][1], outline=UMRISS)
    return b


def tempelturm(breite, rnd, wand="sand", spitze="gold"):
    """Tempelturm (Shikhara): Sockelhalle mit Säulen und ein gestufter Turm mit Nischen, Scheibenkrone und Goldspitze."""
    W = breite * T
    stufen = 5
    b, d = _bild(W + 12, 40 + stufen * 16 + 28)
    cx, fuss = (W + 12) // 2, 40 + stufen * 16 + 26
    _wand(d, cx - W // 2, fuss - 34, cx + W // 2, fuss, wand, "band", rnd)
    for i in range(4):
        px = cx - W // 2 + 6 + i * (W - 12) // 3
        d.rectangle((px, fuss - 30, px + 3, fuss), fill=PAL[wand][2], outline=UMRISS)
    _tuer(d, cx, fuss, 10, 18, True)
    y = fuss - 34
    for e in range(stufen):
        w = int(W * (0.8 - 0.14 * e))
        d.rectangle((cx - w // 2, y - 16, cx + w // 2, y), fill=PAL[wand][1], outline=UMRISS)
        d.rectangle((cx - w // 2 - 2, y - 3, cx + w // 2 + 2, y), fill=PAL[wand][2], outline=UMRISS)
        d.pieslice((cx - 3, y - 14, cx + 3, y - 6), 180, 360, fill="#2a1a1a")
        y -= 16
    d.ellipse((cx - 8, y - 6, cx + 8, y + 2), fill=PAL[wand][2], outline=UMRISS)
    d.polygon([(cx - 3, y - 4), (cx, y - 18), (cx + 3, y - 4)], fill=PAL[spitze][1], outline=UMRISS)
    return b


def jurte(breite, rnd, dach="filz", tuch="tuch"):
    """Jurte: niedrige Rundwand aus Filz, flaches Kegeldach mit Rauchloch, Tür aus Tuch, Gürtelband."""
    W = breite * T
    b, d = _bild(W + 12, 70)
    cx, fuss = (W + 12) // 2, 69
    x0, x1 = cx - W // 2 + 2, cx + W // 2 - 2
    _wand(d, x0, fuss - 24, x1, fuss, dach, None, rnd)
    d.line((x0 + 1, fuss - 12, x1 - 1, fuss - 12), fill=PAL[tuch][1], width=2)
    d.polygon([(x0 - 4, fuss - 24), (cx, fuss - 52), (x1 + 4, fuss - 24)], fill=PAL[dach][2], outline=UMRISS)
    for i in range(-W // 2, W // 2, 5):
        d.line((cx + i // 4, fuss - 50, cx + i, fuss - 25), fill=PAL[dach][0])
    d.ellipse((cx - 4, fuss - 54, cx + 4, fuss - 49), fill="#2a1a1a", outline=UMRISS)
    d.polygon([(cx - 6, fuss), (cx - 5, fuss - 14), (cx + 5, fuss - 14), (cx + 6, fuss)], fill=PAL[tuch][1], outline=UMRISS)
    return b


def blockhaus(breite, rnd, dach="holz"):
    """Blockhaus aus liegenden Stämmen mit steilem Giebeldach aus Holzschindeln, kleine Fenster, Rauch."""
    W = breite * T
    wand = 30
    dachh = 22
    b, d = _bild(W + 12, wand + dachh + 20)
    x0, x1, fuss = 6, 6 + W, wand + dachh + 18
    top = fuss - wand
    for y in range(top, fuss, 5):
        d.rectangle((x0, y, x1, y + 4), fill=PAL["holz"][1 + (y // 5) % 2 - 1 + 0] if False else PAL["holz"][1], outline=UMRISS)
        d.ellipse((x0 - 2, y, x0 + 3, y + 5), fill=PAL["holz"][2], outline=UMRISS)
        d.ellipse((x1 - 3, y, x1 + 2, y + 5), fill=PAL["holz"][2], outline=UMRISS)
    _tuer(d, x0 + W // 2, fuss, 9, 15, False, PAL["holz"][0])
    _fenster(d, x0 + 5, top + 8, 5, 6, "#d8e8f0")
    d.polygon([(x0 - 4, top), (x0 + W // 2, top - dachh), (x1 + 4, top)], fill=PAL[dach][1], outline=UMRISS)
    for y in range(top - dachh + 4, top, 4):
        t = (top - y) / dachh
        d.line((x0 + W // 2 - (W / 2 + 4) * (1 - t) + 2, y, x0 + W // 2 + (W / 2 + 4) * (1 - t) - 2, y), fill=PAL[dach][0])
    d.rectangle((x1 - 12, top - dachh + 6, x1 - 7, top - dachh + 14), fill=PAL["stein"][1], outline=UMRISS)
    for i, (dx, dy, r) in enumerate(((2, -6, 3), (5, -13, 4), (2, -21, 5))):
        d.ellipse((x1 - 10 + dx - r, top - dachh + 6 + dy - r, x1 - 10 + dx + r, top - dachh + 6 + dy + r), fill=(236, 236, 242, 150 - i * 30))
    return b


def tipi(breite, rnd, tuch="filz", muster="tuch"):
    """Tipi: Kegelzelt aus Leder mit gekreuzten Stangen, farbigem Band und Eingangsklappe."""
    W = breite * T
    h = 56 + breite * 4
    b, d = _bild(W + 12, h + 14)
    cx, fuss = (W + 12) // 2, h + 12
    d.polygon([(cx - W // 2, fuss), (cx, fuss - h + 8), (cx + W // 2, fuss)], fill=PAL[tuch][1], outline=UMRISS)
    d.polygon([(cx, fuss - h + 8), (cx + W // 2, fuss), (cx + 4, fuss)], fill=PAL[tuch][0])
    for dx in (-3, 3):
        d.line((cx + dx, fuss - h + 8, cx + dx * 3, fuss - h - 4), fill=PAL["holz"][1], width=2)
    d.line((cx - W // 3, fuss - 22, cx + W // 3, fuss - 22), fill=PAL[muster][1], width=3)
    for x in range(cx - W // 3 + 2, cx + W // 3, 7):
        d.polygon([(x, fuss - 26), (x + 2, fuss - 30), (x + 4, fuss - 26)], fill=PAL["gold"][1])
    d.polygon([(cx - 6, fuss), (cx - 3, fuss - 18), (cx + 3, fuss - 18), (cx + 6, fuss)], fill="#2a1a1a", outline=UMRISS)
    return b


def langhaus(breite, rnd, dach="holz", wand="holz"):
    """Langhaus: lange Rindenwand, flach gewölbtes Dach, mehrere Türen, Schädel- oder Maskenzier am Giebel."""
    W = breite * T
    b, d = _bild(W + 12, 70)
    x0, x1, fuss = 6, 6 + W, 69
    top = fuss - 26
    _wand(d, x0, top, x1, fuss, wand, None, rnd)
    for x in range(x0 + 4, x1, 8):
        d.line((x, top + 2, x, fuss - 1), fill=PAL[wand][0])
    d.pieslice((x0 - 6, top - 26, x1 + 6, top + 14), 180, 360, fill=PAL[dach][1], outline=UMRISS)
    for i in range(0, W, 6):
        d.arc((x0 - 6, top - 26, x1 + 6, top + 14), 200 + i * 140 // W, 205 + i * 140 // W, fill=PAL[dach][0])
    for i in range(max(2, breite // 2)):
        _tuer(d, x0 + int((i + 0.5) * W / max(2, breite // 2)), fuss, 7, 13, True)
    return b


def hofhaus(breite, rnd, dach="rot", wand="kalk"):
    """Hofhaus (China): weiße Wand mit roten Pfosten und Gitterfenstern, Mondtor, geschwungenes Walmdach (glasierte Ziegel)."""
    W = breite * T
    b, d = _bild(W + 24, 94)
    x0, x1, fuss = 12, 12 + W, 93
    top = fuss - 34
    _wand(d, x0, top, x1, fuss, wand, None, rnd)
    n = max(3, breite)
    for i in range(n + 1):
        px = x0 + int(i * W / n)
        d.rectangle((px - 2, top, px + 2, fuss), fill=PAL["rot"][1], outline=PAL["rot"][0])
    for i in range(n):
        fx = x0 + int((i + 0.5) * W / n)
        if i == n // 2:
            d.ellipse((fx - 9, fuss - 26, fx + 9, fuss), fill="#2a1a1a", outline=PAL["rot"][0])
            continue
        d.rectangle((fx - 5, top + 8, fx + 5, top + 22), fill=PAL["holz"][1], outline=UMRISS)
        for gx in range(fx - 3, fx + 5, 3):
            d.line((gx, top + 9, gx, top + 21), fill=PAL["holz"][2])
        d.line((fx - 4, top + 15, fx + 4, top + 15), fill=PAL["holz"][2])
    japan._dach(d, x0, x1, top, 30, 10, dach if dach in japan.ZIEGEL else "gelb", schwung=8)
    return b


def pailou(rnd=None):
    """Pailou: Ehrentor mit drei Durchgängen, roten Pfosten und grünen Dächern."""
    b, d = _bild(64, 62)
    for px in (6, 22, 38, 54):
        d.rectangle((px - 2, 22, px + 2, 61), fill=PAL["rot"][1], outline=PAL["rot"][0])
        d.rectangle((px - 4, 56, px + 4, 61), fill=PAL["stein"][1], outline=UMRISS)
    d.rectangle((4, 24, 58, 29), fill=PAL["rot"][1], outline=PAL["rot"][0])
    d.rectangle((24, 16, 40, 24), fill=PAL["gold"][1], outline=UMRISS)
    japan._dach(d, 4, 58, 24, 8, 4, "gruen", schwung=4)
    japan._dach(d, 22, 42, 16, 8, 4, "gruen", schwung=4)
    return b


def totem(rnd=None):
    """Totempfahl: übereinander geschnitzte Gesichter und ein Vogel mit Schwingen, bunt bemalt."""
    b, d = _bild(24, 78)
    farben = [PAL["rot"][1], PAL["blau"][1], PAL["gold"][1], PAL["gruen"][1]]
    d.rectangle((6, 6, 17, 77), fill=PAL["holz"][1], outline=UMRISS)
    for i, y in enumerate(range(10, 70, 15)):
        f = farben[i % 4]
        d.rectangle((7, y, 16, y + 12), fill=f, outline=UMRISS)
        d.rectangle((9, y + 3, 11, y + 5), fill="white"), d.rectangle((13, y + 3, 15, y + 5), fill="white")
        d.rectangle((10, y + 8, 14, y + 10), fill="#2a1a1a")
    d.polygon([(0, 14), (6, 8), (6, 18)], fill=PAL["rot"][1], outline=UMRISS)
    d.polygon([(24, 14), (18, 8), (18, 18)], fill=PAL["rot"][1], outline=UMRISS)
    d.polygon([(8, 6), (12, 0), (16, 6)], fill=PAL["gold"][1], outline=UMRISS)
    return b


def baobab(rnd=None):
    """Affenbrotbaum: dicker Stamm, kahle Äste, nur oben ein Schirm aus Laub; Versammlungsbaum des Dorfs."""
    b, d = _bild(64, 84)
    d.polygon([(18, 83), (22, 40), (42, 40), (46, 83)], fill="#8a6a50", outline=UMRISS)
    for y in range(44, 82, 6):
        d.line((22 + (y - 44) // 8, y, 42 - (y - 44) // 8, y + 2), fill="#6a4e3a")
    for x0, y0, x1, y1 in ((22, 42, 6, 22), (30, 40, 28, 16), (42, 42, 58, 22), (36, 40, 46, 14)):
        d.line((x0, y0, x1, y1), fill="#8a6a50", width=4)
    for cx, cy, r in ((8, 20, 9), (28, 14, 11), (46, 13, 10), (58, 20, 8), (18, 10, 8), (38, 8, 9)):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=PAL["palme"][1], outline=UMRISS)
        d.ellipse((cx - r + 3, cy - r + 2, cx + r - 5, cy + r - 6), fill=PAL["palme"][2])
    return b


def stufenbrunnen(rnd=None):
    """Stufenbrunnen: quadratisches Becken mit umlaufenden Stufen und Wasser darin."""
    b, d = _bild(48, 34)
    for i in range(4):
        d.rectangle((i * 4, 6 + i * 4, 47 - i * 4, 33 - i * 0), outline=UMRISS, fill=PAL["sand"][2 - i % 2])
    d.rectangle((16, 20, 31, 30), fill="#3a78c8", outline=UMRISS)
    d.line((18, 24, 29, 24), fill="#8cc4f0")
    return b


# Name → (Funktion, Breite in Feldern für KLEIN-Teile)
GEBAEUDE = {"rundhaus": rundhaus, "speicher": speicher, "stelzenhaus": stelzenhaus, "flachhaus": flachhaus, "moschee": moschee,
            "tempelturm": tempelturm, "jurte": jurte, "blockhaus": blockhaus, "tipi": tipi, "langhaus": langhaus, "hofhaus": hofhaus}
KLEIN = {"totem": 1, "pailou": 4, "baobab": 4, "stufenbrunnen": 3}
KLEIN_BAUER = {"totem": totem, "pailou": pailou, "baobab": baobab, "stufenbrunnen": stufenbrunnen}
