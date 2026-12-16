"""Pflanzen als kleine Pixelbilder für die Regionskarten (karte_malen.py): mehrere Baumarten in mehreren
Größen, Büsche, Pilze und Farne. Gezeichnet in der Auflösung des Tilesets (16 px je Feld) und in dessen
Farben, damit sie neben den Kacheln von ArMM1998 nicht fremd wirken. Fußpunkt ist immer unten in der Mitte.

    baum("eiche", "m", rnd) → PIL-Bild (RGBA)
"""
import math

from PIL import Image, ImageDraw

# Umriss, dunkel, mittel, Grundton, Licht
FARBEN = {
    "eiche": ["#1c1d26", "#2d5b43", "#299750", "#2eca5c", "#50eb6c"],
    "linde": ["#1d2420", "#2d5b3f", "#29973b", "#3abe41", "#6add4b"],
    "birke": ["#20261c", "#4a7a2a", "#7fb53a", "#a8d84a", "#d4f06a"],
    "tanne": ["#141a22", "#1d4a3c", "#1f6b4a", "#249058", "#3db86a"],
    "dunkel": ["#10131a", "#1a3a34", "#1e5544", "#22704e", "#2e8e5c"],
    "kirsche": ["#2a1a2a", "#a8487a", "#d868a0", "#f090c0", "#ffc0e0"],
    "herbst": ["#2a1a14", "#a8501e", "#d8802a", "#f0a838", "#ffd060"],
    "weide": ["#1c2218", "#4a7a34", "#6aa040", "#8cc050", "#b4e070"],
    "silber": ["#1c2430", "#4a8a8a", "#6ab8b0", "#90dcc8", "#c8f8e8"],
    "dschungel": ["#0f2a1c", "#146a3a", "#1fa04a", "#38d060", "#7cf08a"],   # Regenwald: satt und leuchtend
    "palme": ["#1c2a1c", "#3a7a3a", "#58a840", "#86d058", "#c0f080"],       # Küste
    "frost": ["#2a3a52", "#7aa0c0", "#a8c8e0", "#d0e4f4", "#f8fcff"],       # Eis: bereifte Büsche
    "schneetanne": ["#10202e", "#1d4a4a", "#2a7a6a", "#8cc0b8", "#f4fbff"],  # Eis: Tanne unter Schnee
    "wolke": ["#6a6a9a", "#b4b4dc", "#d4d4f0", "#eeeefc", "#ffffff"],       # Himmel: Wolkenbäume
    "dorn": ["#2a2218", "#6a5a30", "#8c7a3c", "#b0a050", "#d4c870"],   # Dornbusch der Trockengebiete
    "kaktus": ["#1c2a22", "#2c6a44", "#3c8a52", "#56aa62", "#86cc7c"],
}
STAMM = ["#1c1d26", "#484744", "#6b5a4a"]
BIRKENSTAMM = ["#3a3a40", "#c8c8c0", "#f0f0e8"]
TOT = ["#1a1820", "#3a3440", "#5a5060"]
# Kronenradius in px je Größe
RADIUS = {"s": 6, "m": 9, "l": 13, "xl": 17}


def _rgb(h):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)


def _streu(x, y, s):
    """Fester Zufallswert 0..1 je Gitterpunkt (für Blattbüschel)."""
    n = (x * 374761393 + y * 668265263 + s * 982451653) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535


def _krone(px, b, h, kleckse, pal, saat, licht=(-0.4, -0.9)):
    """Malt eine Krone aus überlappenden Kreisen: Büschel-Schattierung in vier Tönen, dunkler Rand."""
    drin = [[False] * b for _ in range(h)]
    hell = [[0.0] * b for _ in range(h)]
    for y in range(h):
        for x in range(b):
            best = None
            for cx, cy, r in kleckse:
                d = math.hypot(x - cx, y - cy) / r
                if d <= 1:
                    v = ((cx - x) * -licht[0] + (cy - y) * -licht[1]) / r
                    if best is None or v > best:
                        best = v
            if best is not None:
                drin[y][x] = True
                hell[y][x] = best + (_streu(x // 2, y // 2, saat) - 0.5) * 0.9
    for y in range(h):
        for x in range(b):
            if not drin[y][x]:
                continue
            kante = any(not (0 <= x + dx < b and 0 <= y + dy < h and drin[y + dy][x + dx]) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            unten = not (y + 1 < h and drin[y + 1][x])
            v = hell[y][x]
            if kante:
                ton = 0 if unten or v < -0.2 else 1
            else:
                ton = 4 if v > 0.62 else 3 if v > 0.05 else 2 if v > -0.5 else 1
            px[x, y] = _rgb(pal[ton])


def _stamm(px, cx, y0, y1, breite, pal):
    for y in range(y0, y1):
        w = breite + (1 if y >= y1 - 2 else 0)
        for x in range(cx - w, cx + w + 1):
            rand = x in (cx - w, cx + w)
            px[x, y] = _rgb(pal[0] if rand else pal[2] if x < cx else pal[1])


def _laubbaum(art, groesse, rnd, hoch=1.0, stammhoehe=None, stamm=STAMM):
    r = RADIUS[groesse]
    pal = FARBEN[art]
    sh = stammhoehe if stammhoehe is not None else max(2, r // 3)
    b, kh = 2 * r + 6, int(2 * r * hoch) + 4
    h = kh + sh
    bild = Image.new("RGBA", (b, h), (0, 0, 0, 0))
    px = bild.load()
    cx, cy = b // 2, kh // 2 + 1
    _stamm(px, cx, kh - max(3, r // 2), h, max(1, r // 6), stamm)
    kleckse = [(cx, cy, r * 0.72)]
    n = 5 + r // 3
    for i in range(n):
        w = 2 * math.pi * i / n + rnd.uniform(-0.3, 0.3)
        d = r * rnd.uniform(0.38, 0.5)
        kleckse.append((cx + math.cos(w) * d, cy + math.sin(w) * d * hoch, r * rnd.uniform(0.46, 0.6)))
    _krone(px, b, kh, kleckse, pal, rnd.randrange(999))
    return bild


def _tanne(art, groesse, rnd):
    hoehe = {"s": 18, "m": 26, "l": 36, "xl": 46}[groesse]
    halb = {"s": 5, "m": 7, "l": 9, "xl": 11}[groesse]
    pal = FARBEN[art]
    b, h = 2 * halb + 4, hoehe + 3
    bild = Image.new("RGBA", (b, h), (0, 0, 0, 0))
    px = bild.load()
    cx = b // 2
    _stamm(px, cx, h - 5, h, 1, STAMM)
    stufen = 3 + hoehe // 12
    sh = (hoehe - 4) / stufen
    drin = {}
    for i in range(stufen):               # von oben nach unten breiter werdende Stufen
        oben = int(i * sh * 0.82)
        unten = int((i + 1) * sh + 2)
        hw = 2 + (halb - 2) * (i + 1) / stufen
        for y in range(oben, unten + 1):
            w = hw * (y - oben + 1) / (unten - oben + 1)
            zack = 1 if y == unten and i < stufen else 0
            for x in range(int(cx - w), int(cx + w) + 1):
                if zack and (x + i) % 2:
                    continue
                drin[(x, y)] = (cx - x) / max(1.0, hw) + (0.25 if y - oben < 2 else -0.15 if y >= unten - 1 else 0)
    for (x, y), v in drin.items():
        kante = any((x + dx, y + dy) not in drin for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        v += (_streu(x, y, 5) - 0.5) * 0.3
        ton = (0 if (x, y + 1) not in drin or v < -0.3 else 1) if kante else 4 if v > 0.55 else 3 if v > 0.05 else 2 if v > -0.4 else 1
        px[x, y] = _rgb(pal[ton])
    return bild


def _weide(groesse, rnd):
    bild = _laubbaum("weide", groesse, rnd, hoch=0.8, stammhoehe=RADIUS[groesse] // 2 + 4)
    px = bild.load()
    pal = FARBEN["weide"]
    for x in range(1, bild.width - 1):    # hängende Zweige unter der Krone
        if x % 2 and rnd.random() < 0.85:
            y = next((y for y in range(bild.height - 1, 0, -1) if px[x, y][3] and px[x, y][:3] != _rgb(STAMM[1])[:3] and px[x, y][:3] != _rgb(STAMM[2])[:3]), None)
            if y is None or abs(x - bild.width // 2) < 2:
                continue
            for i in range(rnd.randint(2, 4 + RADIUS[groesse] // 3)):
                if y + i < bild.height - 1:
                    px[x, y + i] = _rgb(pal[2 if i % 3 else 3])
    return bild


def _toter_baum(groesse, rnd):
    hoehe = {"s": 14, "m": 20, "l": 28, "xl": 34}[groesse]
    b = hoehe
    bild = Image.new("RGBA", (b, hoehe + 2), (0, 0, 0, 0))
    px = bild.load()
    cx = b // 2

    def punkt(x, y, ton):
        if 0 <= x < b and 0 <= y < hoehe + 2:
            px[x, y] = _rgb(TOT[ton])

    for y in range(hoehe // 3, hoehe + 1):
        w = 1 if y < hoehe - 2 else 2
        for x in range(cx - w, cx + w + 1):
            punkt(x, y, 0 if x in (cx - w, cx + w) and w > 1 else 2 if x <= cx else 1)
    for seite in (-1, 1):
        for start in (hoehe // 3 + 1, hoehe // 2 + rnd.randint(0, 2)):
            x, y = float(cx), float(start)
            for i in range(rnd.randint(hoehe // 4, hoehe // 2)):
                x += seite * rnd.uniform(0.5, 1.0)
                y -= rnd.uniform(0.4, 1.0)
                punkt(int(x), int(y), 1 if seite > 0 else 2)
                if i == 3:
                    punkt(int(x), int(y) - 1, 1); punkt(int(x) - seite, int(y) - 2, 1)
    return bild


def _palme(groesse, rnd):
    """Palme: gebogener, geringelter Stamm, darüber hängende Wedel und zwei Nüsse"""
    hoehe = {"s": 18, "m": 26, "l": 34, "xl": 42}[groesse]
    halb = {"s": 9, "m": 13, "l": 17, "xl": 21}[groesse]
    pal = FARBEN["palme"]
    b, h = 2 * halb + 8, hoehe + halb // 2 + 4
    bild = Image.new("RGBA", (b, h), (0, 0, 0, 0))
    px = bild.load()
    d = ImageDraw.Draw(bild)
    bug = rnd.choice((-1, 1)) * rnd.uniform(0.10, 0.18) * hoehe
    fuss, kopf = (b // 2, h - 2), (b // 2 + int(bug), halb // 2 + 4)
    stamm = [(fuss[0] + (kopf[0] - fuss[0]) * t * t, fuss[1] + (kopf[1] - fuss[1]) * t) for t in (i / 10 for i in range(11))]
    d.line(stamm, fill=_rgb("#2a2018"), width=5 if groesse in ("l", "xl") else 4)
    d.line(stamm, fill=_rgb("#9a7446"), width=3 if groesse in ("l", "xl") else 2)
    for i in range(1, 10, 2):
        x, y = stamm[i]
        d.line((x - 1, y, x + 1, y), fill=_rgb("#6a4a2c"))
    for n, w in enumerate((-170, -130, -92, -48, -10, 165, 15)):
        lang = halb * rnd.uniform(0.85, 1.05)
        r = math.radians(w)
        punkte = [(kopf[0] + math.cos(r) * lang * t, kopf[1] + math.sin(r) * lang * t * 0.6 + lang * 0.55 * t * t) for t in (i / 8 for i in range(9))]
        d.line(punkte, fill=_rgb(pal[0]), width=5)
        d.line(punkte, fill=_rgb(pal[2 if n % 2 else 3]), width=3)
        d.line(punkte[:6], fill=_rgb(pal[4 if n % 2 == 0 else 1]), width=1)
    for dx in (-2, 2):
        d.ellipse((kopf[0] + dx - 2, kopf[1], kopf[0] + dx + 2, kopf[1] + 4), fill=_rgb("#7a4a24"), outline=_rgb("#2a2018"))
    return bild


def _kaktus(groesse, rnd):
    """Säulenkaktus mit ein, zwei Armen"""
    hoehe = {"s": 14, "m": 20, "l": 26, "xl": 32}[groesse]
    b, h = hoehe + 4, hoehe + 3
    pal = FARBEN["kaktus"]
    bild = Image.new("RGBA", (b, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    cx, unten = b // 2, h - 2

    def saeule(punkte, breit):
        d.line(punkte, fill=_rgb(pal[0]), width=breit + 2, joint="curve")
        for x, y in (punkte[0], punkte[-1]):
            d.ellipse((x - breit // 2 - 1, y - breit // 2 - 1, x + breit // 2 + 1, y + breit // 2 + 1), fill=_rgb(pal[0]))
        d.line(punkte, fill=_rgb(pal[2]), width=breit, joint="curve")
        d.ellipse((punkte[-1][0] - breit // 2, punkte[-1][1] - breit // 2, punkte[-1][0] + breit // 2, punkte[-1][1] + breit // 2), fill=_rgb(pal[2]))
        d.line([(x - breit // 4, y) for x, y in punkte], fill=_rgb(pal[3]), width=1)

    breit = 5 if groesse in ("l", "xl") else 4
    for seite in rnd.sample((-1, 1), rnd.choice((1, 2, 2))):
        y = unten - int(hoehe * rnd.uniform(0.35, 0.55))
        aus = seite * max(4, hoehe // 4)
        saeule([(cx, y), (cx + aus, y), (cx + aus, y - int(hoehe * rnd.uniform(0.22, 0.34)))], breit - 1)
    saeule([(cx, unten), (cx, unten - hoehe + breit)], breit + 1)
    if rnd.random() < 0.4:
        d.ellipse((cx - 2, unten - hoehe - 1, cx + 2, unten - hoehe + 3), fill=_rgb("#e84a6a"))
    return bild


def baum(art, groesse, rnd):
    """Baum einer Art (eiche, linde, birke, tanne, dunkel, kirsche, herbst, weide, silber, tot) in s/m/l/xl."""
    if art in ("tanne", "dunkeltanne", "schneetanne"):
        return _tanne({"tanne": "tanne", "dunkeltanne": "dunkel", "schneetanne": "schneetanne"}[art], groesse, rnd)
    if art == "weide":
        return _weide(groesse, rnd)
    if art == "tot":
        return _toter_baum(groesse, rnd)
    if art == "palme":
        return _palme(groesse, rnd)
    if art == "kaktus":
        return _kaktus(groesse, rnd)
    if art == "birke":
        return _laubbaum("birke", groesse, rnd, hoch=1.15, stammhoehe=RADIUS[groesse] // 2 + 5, stamm=BIRKENSTAMM)
    return _laubbaum(art, groesse, rnd)


def busch(art, rnd, schmuck=None):
    """Niedriger Busch; schmuck = Farbe für Beeren oder Blüten."""
    r = rnd.choice([5, 6, 7])
    b, h = 2 * r + 4, int(r * 1.5) + 3
    bild = Image.new("RGBA", (b, h), (0, 0, 0, 0))
    px = bild.load()
    cx, cy = b // 2, h // 2
    kleckse = [(cx, cy + 1, r * 0.7)] + [(cx + dx * r * 0.5, cy + rnd.uniform(-1, 1), r * 0.55) for dx in (-1, 1)]
    _krone(px, b, h, kleckse, FARBEN[art], rnd.randrange(999))
    if schmuck:
        for _ in range(r):
            x, y = rnd.randrange(2, b - 2), rnd.randrange(2, h - 2)
            if px[x, y][3] and px[x, y] != _rgb(FARBEN[art][0]):
                px[x, y] = _rgb(schmuck)
    return bild


def pilz(rnd, leuchtend=False):
    hut = rnd.choice(["#d83838", "#e8a030", "#c05a30"]) if not leuchtend else rnd.choice(["#60e8ff", "#c890ff", "#90ffc0"])
    bild = Image.new("RGBA", (5, 5), (0, 0, 0, 0))
    px = bild.load()
    for x in range(1, 4):
        px[x, 0] = _rgb(hut)
    for x in range(5):
        px[x, 1] = _rgb(hut)
    px[1, 1] = px[3, 0] = _rgb("#fff8f0")
    for y in (2, 3, 4):
        px[2, y] = _rgb("#f0e8d8")
    return bild


def farn(rnd, dunkel=False):
    pal = FARBEN["dunkel" if dunkel else "linde"]
    bild = Image.new("RGBA", (9, 6), (0, 0, 0, 0))
    px = bild.load()
    for seite in (-1, 1):
        for i in range(4):
            x, y = 4 + seite * i, 5 - i if i < 3 else 3
            px[x, y] = _rgb(pal[2 if seite < 0 else 1])
            if y > 0:
                px[x, y - 1] = _rgb(pal[3 if seite < 0 else 2])
    px[4, 5] = px[4, 4] = px[4, 3] = _rgb(pal[3])
    return bild
