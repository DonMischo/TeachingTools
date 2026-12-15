"""Gebäude der Hauptstadt als Pixelbilder (16 px je Feld, wie das Tileset): hohe Fachwerkhäuser mit
Giebel oder Traufdach, Läden mit Markise, dazu die großen Steinbauten — Kathedrale, Bibliothek, Rathaus,
Stadttor. Maße in Feldern; das Bild steht mit der Unterkante auf der Vorderkante des Grundrisses.

Die Proportionen folgen echten Bauten (Kathedrale: Westfassade mit zwei Türmen, Rosette und drei Portalen;
Bibliothek: Säulenhalle mit Giebel und Kuppel), nur höher und bunter.

    bau("fachwerk", breite=4, stock=3, dach="rot", rnd=rnd) → PIL-Bild (RGBA)
"""
import math

from PIL import Image, ImageDraw

import inspect

import bauten_japan as japan
import bauten_kultur as kultur
import bergwerk

T = 16
DACH = {  # dunkel, Grundton, Licht
    "rot": ("#7a2a22", "#b8442e", "#e0704a"),
    "orange": ("#8a4a1c", "#c87830", "#eaa050"),
    "blau": ("#28386a", "#4060a0", "#6c90d0"),
    "gruen": ("#1f5040", "#2f7a5a", "#58a880"),
    "schiefer": ("#2c3040", "#4a5068", "#747c98"),
    "violett": ("#4a2a5a", "#74468a", "#a070b8"),
    "kupfer": ("#1f5a54", "#3a9080", "#78c8b0"),
}
PUTZ = ["#efe4c8", "#e8d4a8", "#f0d8d0", "#dce4e8", "#e8e0b0", "#f4ecd8"]
BALKEN, BALKEN_HELL = "#3e2a20", "#6a4a34"
STEIN = ("#70727e", "#a4a6b0", "#c8cad2", "#e4e6ea")  # Fuge, Schatten, Grundton, Licht
GLAS = ("#3a6a94", "#8cc4e4", "#d8f0fc")
BUNTGLAS = ["#e04848", "#f0b838", "#48a8e0", "#58c878", "#a868d8"]
TUER = ("#3a2418", "#7a5234", "#a87848")
UMRISS = "#1c1d26"


def _schindeln(d, x0, y0, x1, y1, farbe, versatz=0):
    dkl, mid, hell = DACH[farbe]
    d.rectangle((x0, y0, x1, y1), fill=mid)
    for i, y in enumerate(range(y0, y1 + 1, 4)):
        d.line((x0, y + 3, x1, y + 3), fill=dkl)
        for x in range(x0 + (2 if (i + versatz) % 2 else 0), x1 + 1, 4):
            d.point((x, y + 2), fill=dkl)
            d.point((x + 1, y), fill=hell)
    d.line((x0, y0, x1, y0), fill=hell)


def _fenster(d, x, y, w=5, h=7, bogen=False, bunt=None, rnd=None):
    d.rectangle((x - 1, y - 1, x + w, y + h), fill=BALKEN)
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=GLAS[1])
    if bunt and rnd:
        for yy in range(y, y + h, 2):
            for xx in range(x, x + w, 2):
                d.rectangle((xx, yy, xx + 1, yy + 1), fill=rnd.choice(bunt))
    else:
        d.line((x, y, x + w - 1, y), fill=GLAS[2])
        d.line((x, y + h - 1, x + w - 1, y + h - 1), fill=GLAS[0])
    d.line((x + w // 2, y, x + w // 2, y + h - 1), fill=BALKEN)
    if h > 6:
        d.line((x, y + h // 2, x + w - 1, y + h // 2), fill=BALKEN)
    if bogen:
        d.point((x, y), fill=BALKEN); d.point((x + w - 1, y), fill=BALKEN)


def _spitzfenster(d, x, y, w, h, rnd):
    """Gotisches Fenster mit Spitzbogen und Buntglas."""
    cx = x + w / 2
    for yy in range(h):
        f = 1.0 if yy > w * 0.8 else math.sin(min(1.0, (yy + 1) / (w * 0.8)) * math.pi / 2)
        hw = max(0.5, w / 2 * f)
        for xx in range(int(cx - hw), int(cx + hw + 0.5)):
            rand = xx in (int(cx - hw), int(cx + hw + 0.5) - 1) or yy == h - 1 or (yy <= w * 0.8 and abs(xx - cx) >= hw - 1)
            d.point((xx, y + yy), fill=STEIN[0] if rand else rnd.choice(BUNTGLAS) if (xx + yy) % 3 else GLAS[2])
    d.line((int(cx), y + 2, int(cx), y + h - 1), fill=STEIN[0])


def _tuer(d, cx, y1, w=7, h=11, bogen=True):
    x0 = cx - w // 2
    d.rectangle((x0 - 1, y1 - h - 1, x0 + w, y1), fill=TUER[0])
    d.rectangle((x0, y1 - h, x0 + w - 1, y1), fill=TUER[1])
    d.line((x0 + w // 2, y1 - h, x0 + w // 2, y1), fill=TUER[0])
    d.line((x0, y1 - h, x0 + w - 1, y1 - h), fill=TUER[2])
    d.point((x0 + w // 2 + 1, y1 - h // 2), fill="#f0d060")
    if bogen:
        d.point((x0, y1 - h), fill=TUER[0]); d.point((x0 + w - 1, y1 - h), fill=TUER[0])


def _tuerversatz(breite):
    """Die Tür steht mitten in einem Feld: bei gerader Breite ein halbes Feld rechts der Mitte (Türfeld x + b/2),
    genau wie im 3D-Bausatz und in welt_verbinden.py."""
    return T // 2 if breite % 2 == 0 else 0


def _mauerwerk(d, x0, y0, x1, y1, rnd, farben=STEIN):
    d.rectangle((x0, y0, x1, y1), fill=farben[2])
    for i, y in enumerate(range(y0, y1 + 1, 5)):
        d.line((x0, y, x1, y), fill=farben[1])
        for x in range(x0 + (4 if i % 2 else 0), x1 + 1, 8):
            d.line((x, y, x, min(y1, y + 4)), fill=farben[1])
            if rnd.random() < 0.25 and y + 3 <= y1 and x + 2 <= x1:
                d.rectangle((x + 1, y + 1, min(x1, x + 6), y + 3), fill=farben[3])
    d.rectangle((x0, y0, x1, y1), outline=farben[0])


def fachwerk(breite, stock, dach, rnd, giebel=None, laden=None, putz=None):
    """Fachwerkhaus: Erdgeschoss aus Stein oder Holz, Obergeschosse kragen vor, Giebel- oder Traufdach."""
    giebel = rnd.random() < 0.55 if giebel is None else giebel
    putz = putz or rnd.choice(PUTZ)
    W = breite * T
    wand = stock * T
    dachh = (W // 2 + 2) if giebel else 22
    H = wand + dachh + 2
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = 2, W + 1, H - 1
    tx = x0 + W // 2 + _tuerversatz(breite)
    for s in range(stock):
        y1, y0 = boden - s * T, boden - (s + 1) * T + 1
        vor = 1 if s else 0                       # Obergeschosse kragen 1 px vor
        if s == 0 and rnd.random() < 0.5:
            _mauerwerk(d, x0, y0, x1, y1, rnd)
        else:
            d.rectangle((x0 - vor, y0, x1 + vor, y1), fill=putz)
            for x in range(x0 - vor, x1 + vor + 1, 8):
                d.line((x, y0, x, y1), fill=BALKEN)
            d.line((x1 + vor, y0, x1 + vor, y1), fill=BALKEN)
            for x in (x0 - vor, x1 + vor - 8):    # Streben in den Eckfeldern
                d.line((x, y1, x + 8, y0), fill=BALKEN) if x == x0 - vor else d.line((x, y0, x + 8, y1), fill=BALKEN)
        d.line((x0 - vor, y0, x1 + vor, y0), fill=BALKEN)
        d.line((x0 - vor, y0 + 1, x1 + vor, y0 + 1), fill=BALKEN_HELL)
        d.line((x0 - vor, y1, x1 + vor, y1), fill=BALKEN)
        n = max(1, breite - (1 if s == 0 else 0))
        for i in range(n):
            fx = x0 + (i + 0.5) * W / n - 2
            if s == 0 and abs(fx + 2 - tx) < 7:
                continue
            _fenster(d, int(fx), y0 + 4, 5, 7 if s else 6)
    _tuer(d, tx, boden)
    if laden:                                     # Markise über dem Erdgeschoss
        a, b = laden
        for x in range(x0 - 1, x1 + 2):
            f = a if (x // 3) % 2 else b
            d.line((x, boden - T - 1, x, boden - T + 4), fill=f)
        d.line((x0 - 1, boden - T + 5, x1 + 1, boden - T + 5), fill=UMRISS)
    top = boden - wand
    if giebel:
        mitte = x0 + W / 2
        for y in range(dachh):
            hw = (W / 2 + 2) * (1 - y / dachh)
            ya = top - y
            if hw >= 2:
                d.line((mitte - hw + 2, ya, mitte + hw - 2, ya), fill=putz)
            d.line((mitte - hw - 1, ya, mitte - hw + 2, ya), fill=DACH[dach][1])
            d.line((mitte + hw - 2, ya, mitte + hw + 1, ya), fill=DACH[dach][0])
            d.point((mitte - hw - 1, ya), fill=DACH[dach][2])
        for y in range(6, dachh - 4, 8):          # Kehlbalken und Ständer im Giebel
            hw = (W / 2) * (1 - y / dachh)
            d.line((mitte - hw + 2, top - y, mitte + hw - 2, top - y), fill=BALKEN)
        d.line((mitte, top, mitte, top - dachh + 5), fill=BALKEN)
        if dachh > 20:
            _fenster(d, int(mitte) - 2, top - 15, 5, 6)
        d.rectangle((mitte - 1, top - dachh - 1, mitte + 1, top - dachh + 2), fill=DACH[dach][0])
    else:
        _schindeln(d, x0 - 2, top - dachh, x1 + 2, top, dach)
        d.line((x0 - 2, top + 1, x1 + 2, top + 1), fill=UMRISS)
        for i in range(max(1, breite // 2)):      # Gauben
            gx = int(x0 + (i + 0.5) * W / max(1, breite // 2)) - 4
            d.polygon([(gx - 1, top - 6), (gx + 4, top - 13), (gx + 9, top - 6)], fill=DACH[dach][0])
            d.rectangle((gx, top - 6, gx + 8, top - 1), fill=putz, outline=BALKEN)
            d.rectangle((gx + 2, top - 5, gx + 6, top - 2), fill=GLAS[1])
        cx = x0 + rnd.randint(4, W - 8)           # Schornstein
        d.rectangle((cx, top - dachh - 5, cx + 4, top - dachh + 3), fill=STEIN[1], outline=STEIN[0])
    return bild


def kathedrale(breite, rnd):
    """Westfassade nach echtem Vorbild: drei Portale, Rosette, zwei Türme mit Spitzhelm, dahinter das Langhaus."""
    W = breite * T
    turm_b = max(26, W // 4)
    schiff_h, turm_h, helm = 5 * T, 7 * T, 3 * T
    H = turm_h + helm + 4
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = 2, W + 1, H - 1
    # Langhaus mit Giebel
    _mauerwerk(d, x0 + turm_b - 2, boden - schiff_h, x1 - turm_b + 2, boden, rnd)
    mitte = (x0 + x1) // 2
    gh = (W - 2 * turm_b) // 2
    for y in range(gh):
        hw = gh * (1 - y / gh)
        d.line((mitte - hw, boden - schiff_h - y, mitte + hw, boden - schiff_h - y), fill=STEIN[2])
        d.point((mitte - hw, boden - schiff_h - y), fill=DACH["schiefer"][1]); d.point((mitte + hw, boden - schiff_h - y), fill=DACH["schiefer"][0])
    # Rosette
    r = min(11, gh - 4)
    cy = boden - schiff_h + r + 2
    d.ellipse((mitte - r, cy - r, mitte + r, cy + r), fill=STEIN[0])
    for w in range(0, 360, 30):
        for rr in range(2, r - 1):
            d.point((mitte + math.cos(math.radians(w + 15)) * rr, cy + math.sin(math.radians(w + 15)) * rr), fill=BUNTGLAS[(w // 30 + rr) % 5])
    d.ellipse((mitte - 2, cy - 2, mitte + 2, cy + 2), fill="#f8e8a0", outline=STEIN[0])
    # drei Portale
    for dx, w, h in ((_tuerversatz(breite), 13, 22), (-(W // 2 - turm_b // 2 - 2), 9, 15), ((W // 2 - turm_b // 2 - 2), 9, 15)):
        cx = mitte + dx
        d.pieslice((cx - w // 2 - 3, boden - h - w // 2 - 3, cx + w // 2 + 3, boden - h + w // 2 + 3), 180, 360, fill=STEIN[1], outline=STEIN[0])
        d.pieslice((cx - w // 2 - 1, boden - h - w // 2, cx + w // 2 + 1, boden - h + w // 2), 180, 360, fill=BUNTGLAS[2])
        _tuer(d, cx, boden, w, h, bogen=False)
    # Türme
    for tx in (x0, x1 - turm_b + 1):
        _mauerwerk(d, tx, boden - turm_h, tx + turm_b - 1, boden, rnd)
        for s in range(2, 7):
            if s in (3, 5, 6):
                _spitzfenster(d, tx + turm_b // 2 - 4, boden - s * T - 12, 8, 14, rnd)
        d.rectangle((tx - 1, boden - turm_h - 2, tx + turm_b, boden - turm_h + 1), fill=STEIN[3], outline=STEIN[0])
        for y in range(helm):                      # Spitzhelm
            hw = (turm_b / 2) * (1 - y / helm)
            cx = tx + turm_b / 2
            d.line((cx - hw, boden - turm_h - 3 - y, cx, boden - turm_h - 3 - y), fill=DACH["schiefer"][2 if y % 4 == 0 else 1])
            d.line((cx, boden - turm_h - 3 - y, cx + hw, boden - turm_h - 3 - y), fill=DACH["schiefer"][0])
        d.line((tx + turm_b / 2, boden - turm_h - helm - 3, tx + turm_b / 2, boden - turm_h - helm + 1), fill="#f0d060")
    for x in range(x0 + turm_b + 4, x1 - turm_b - 8, 14):   # Fenster im Langhaus
        if abs(x + 3 - mitte) > 14:
            _spitzfenster(d, x, boden - 3 * T - 6, 7, 16, rnd)
    return bild


def bibliothek(breite, rnd):
    """Säulenhalle mit Dreiecksgiebel; dahinter wächst ein Tambour (Trommel) aus dem Dach und trägt die Kuppel."""
    W = breite * T
    wand, gieb, kuppel, tamb = 3 * T, 14, 2 * T + 6, 12
    H = wand + gieb + tamb + kuppel + 6
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = 2, W + 1, H - 1
    mitte = (x0 + x1) // 2
    top = boden - wand
    kr = W // 4
    basis = top - gieb - tamb        # Oberkante des Tambours: darauf sitzt die Kuppel
    d.rectangle((mitte - kr, basis, mitte + kr, top - gieb // 2), fill="#e4dcc8", outline="#8a8478")
    for dx in range(-kr + 6, kr - 3, 9):      # Rundbogenfenster im Tambour
        d.rectangle((mitte + dx, basis + 4, mitte + dx + 3, basis + 10), fill=GLAS[1], outline="#8a8478")
    d.pieslice((mitte - kr, basis - kuppel + 2, mitte + kr, basis + kuppel - 2), 180, 360, fill=DACH["kupfer"][1], outline=DACH["kupfer"][0])
    for dx in range(-kr + 4, kr, 6):
        d.arc((mitte - abs(dx), basis - kuppel + 2, mitte + abs(dx), basis + kuppel - 2), 180, 360, fill=DACH["kupfer"][2 if dx < 0 else 0])
    d.rectangle((mitte - kr - 1, basis - 1, mitte + kr + 1, basis + 2), fill="#f4f0e4", outline="#8a8478")   # Kranzgesims
    d.rectangle((mitte - 2, basis - kuppel - 4, mitte + 2, basis - kuppel + 3), fill="#f0d060", outline=UMRISS)
    _mauerwerk(d, x0, top, x1, boden, rnd, ("#8a8478", "#c8c0b0", "#e4dcc8", "#f4f0e4"))
    d.polygon([(x0 - 2, top), (mitte, top - gieb), (x1 + 2, top)], fill="#e4dcc8", outline="#8a8478")
    d.ellipse((mitte - 4, top - 9, mitte + 4, top - 2), fill=BUNTGLAS[1], outline="#8a8478")
    d.rectangle((x0 - 2, top, x1 + 2, top + 3), fill="#f4f0e4", outline="#8a8478")
    tx = mitte + _tuerversatz(breite)
    for i in range(breite + 1):                    # Säulen
        x = x0 + i * (W - 4) // breite
        if abs(x + 2 - tx) < 6:
            continue
        d.rectangle((x, top + 4, x + 3, boden - 3), fill="#f4f0e4", outline="#8a8478")
        d.line((x + 1, top + 5, x + 1, boden - 4), fill="#ffffff")
        d.rectangle((x - 1, boden - 3, x + 4, boden), fill="#c8c0b0", outline="#8a8478")
    for i in range(breite):
        x = x0 + int((i + 0.5) * W / breite) - 2
        if abs(x + 2 - tx) > 9:
            _fenster(d, x, top + 12, 5, 12, bogen=True)
    _tuer(d, tx, boden, 11, 20)
    return bild


def halle(breite, rnd, dach="blau", stock=3, turm=True):
    """Rathaus oder Gildenhaus: Steinbau mit Arkaden, Staffelgiebel und Uhrturm."""
    W = breite * T
    wand = stock * T
    gieb, turmh = 20, 3 * T if turm else 0
    H = wand + gieb + turmh + 14
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = 2, W + 1, H - 1
    mitte = (x0 + x1) // 2
    top = boden - wand
    if turm:
        _mauerwerk(d, mitte - 9, top - gieb - turmh, mitte + 9, top, rnd)
        d.ellipse((mitte - 5, top - gieb - turmh + 6, mitte + 5, top - gieb - turmh + 16), fill="#f8f4e8", outline=UMRISS)
        d.line((mitte, top - gieb - turmh + 11, mitte, top - gieb - turmh + 8), fill=UMRISS)
        d.line((mitte, top - gieb - turmh + 11, mitte + 3, top - gieb - turmh + 11), fill=UMRISS)
        for y in range(14):
            hw = 11 * (1 - y / 14)
            d.line((mitte - hw, top - gieb - turmh - y, mitte + hw, top - gieb - turmh - y), fill=DACH[dach][1 if y % 3 else 2])
    _mauerwerk(d, x0, top, x1, boden, rnd, ("#7a6a5a", "#b8a890", "#d8c8a8", "#ece0c8"))
    for i, stufe in enumerate(range(0, gieb, 5)):   # Staffelgiebel
        hw = (W // 2) * (1 - stufe / gieb)
        d.rectangle((mitte - hw, top - stufe - 5, mitte + hw, top - stufe), fill="#d8c8a8", outline="#7a6a5a")
    _schindeln(d, x0 - 2, top - 4, x1 + 2, top + 1, dach)
    tx = mitte + _tuerversatz(breite)
    for i in range(breite):                         # Arkaden im Erdgeschoss, Fenster darüber
        x = x0 + int((i + 0.5) * W / breite)
        if abs(x - tx) > 6:
            d.pieslice((x - 5, boden - 16, x + 5, boden - 4), 180, 360, fill="#3a3040")
            d.rectangle((x - 5, boden - 10, x + 5, boden), fill="#3a3040")
        for s in range(1, stock):
            _fenster(d, x - 3, boden - (s + 1) * T + 4, 5, 8, bogen=True)
    _tuer(d, tx, boden, 9, 14)
    for x in (x0 + 5, x1 - 9):                      # Banner
        d.rectangle((x, top + 6, x + 4, top + 22), fill=DACH[dach][1], outline=UMRISS)
        d.point((x + 2, top + 12), fill="#f0d060")
    return bild


EISEN = ("#24262e", "#4a4d5a", "#7c8090", "#b0b4c2")   # Umriss, Schatten, Grundton, Licht
TOR_SCHATTEN = (16, 10, 22)


def _torbogen(bild, d, mx, boden, r, h):
    """Offene Durchfahrt mit Rundbogen (Mitte mx, Unterkante boden, Halbmesser r, lichte Höhe h).

    Steinkranz mit Fugen und Schlussstein. Die Öffnung ist durchsichtig: Auf der Karte liegt sie über begehbaren Feldern
    und damit über der Spielfigur, darum zeigt sie den Weg dahinter und legt nur Schatten darauf (unter dem Gewölbe dunkel,
    vorn hell, an den Laibungen etwas dunkler). Oben hängt ein halb hochgezogenes Fallgitter mit Querstreben und Spitzen.
    """
    my = boden - h + r          # Mittelpunkt des Bogens
    k = 3                       # Breite des Steinkranzes
    d.pieslice((mx - r - k, my - r - k, mx + r + k, my + r + k), 180, 360, fill=STEIN[2], outline=STEIN[0])
    d.rectangle((mx - r - k, my, mx + r + k, boden), fill=STEIN[2], outline=STEIN[0])
    for i in range(1, 8):       # Fugen der Bogensteine
        w = math.pi + i * math.pi / 8
        d.line((mx + math.cos(w) * r, my + math.sin(w) * r, mx + math.cos(w) * (r + k), my + math.sin(w) * (r + k)), fill=STEIN[0])
    for y in range(my + 5, boden - 1, 6):      # Fugen der Gewände
        d.line((mx - r - k, y, mx - r, y), fill=STEIN[0])
        d.line((mx + r, y, mx + r + k, y), fill=STEIN[0])
    d.rectangle((mx - 2, my - r - k - 1, mx + 2, my - r + 1), fill=STEIN[3], outline=STEIN[0])   # Schlussstein
    # Öffnung: dieselbe Form wie früher die dunkle Füllung, jetzt Schatten mit Durchsicht
    maske = Image.new("L", bild.size, 0)
    dm = ImageDraw.Draw(maske)
    dm.pieslice((mx - r, my - r, mx + r, my + r), 180, 360, fill=255)
    dm.rectangle((mx - r, my, mx + r, boden), fill=255)
    offen = lambda x, y: 0 <= x < bild.width and 0 <= y < bild.height and maske.getpixel((x, y)) > 0
    oben = my - r
    for y in range(oben, boden + 1):
        for x in range(mx - r, mx + r + 1):
            if not offen(x, y):
                continue
            t = (y - oben) / h
            rand = r - (math.hypot(x - mx, y - my) if y < my else abs(x - mx))
            a = 200 - 130 * t + (35 if rand < 2.5 else 0)
            bild.putpixel((x, y), (*TOR_SCHATTEN, int(max(0, min(255, a)))))
    # Fallgitter, halb hochgezogen: Querstreben, senkrechte Stäbe mit Licht links, unten Spitzen
    unten = my + 3              # untere Querstrebe
    farbe = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    setze = lambda x, y, s: offen(x, y) and bild.putpixel((x, y), farbe(s))
    for y in (oben + 6, my - 4, unten):
        for x in range(mx - r, mx + r + 1):
            setze(x, y - 1, EISEN[2])
            setze(x, y, EISEN[0])
    for x in range(mx - r + 2, mx + r - 1, 5):
        for y in range(oben, unten + 2):
            setze(x, y, EISEN[3] if y in (oben + 5, my - 5, unten - 1) else EISEN[2])
            setze(x + 1, y, EISEN[1])
        setze(x, unten + 2, EISEN[2])          # Spitze
        for y in (oben + 6, my - 4, unten):     # Niete an den Kreuzungen
            setze(x, y, EISEN[3])


def stadttor(breite, rnd):
    """Torhaus zwischen zwei Rundtürmen mit Zinnen; die Durchfahrt bleibt offen."""
    W = breite * T
    H = 5 * T + 10
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = 2, W + 1, H - 1
    mitte = (x0 + x1) // 2
    tb = W // 3
    _mauerwerk(d, x0 + tb - 2, boden - 3 * T, x1 - tb + 2, boden, rnd)
    for x in range(x0 + tb, x1 - tb, 6):
        d.rectangle((x, boden - 3 * T - 4, x + 3, boden - 3 * T), fill=STEIN[2], outline=STEIN[0])
    _torbogen(bild, d, mitte, boden, 15, 40)
    for tx in (x0, x1 - tb + 1):
        _mauerwerk(d, tx, boden - 4 * T, tx + tb - 1, boden, rnd)
        for x in range(tx, tx + tb - 2, 6):
            d.rectangle((x, boden - 4 * T - 4, x + 3, boden - 4 * T), fill=STEIN[2], outline=STEIN[0])
        d.rectangle((tx + tb // 2 - 1, boden - 3 * T, tx + tb // 2 + 1, boden - 3 * T + 7), fill="#241c28")
        for y in range(18):
            hw = (tb / 2 + 1) * (1 - y / 18)
            d.line((tx + tb / 2 - hw, boden - 4 * T - 5 - y, tx + tb / 2 + hw, boden - 4 * T - 5 - y), fill=DACH["rot"][1 if y % 3 else 2])
    return bild


def teleportstein():
    """Teleportstein: zweistufiger Sockel mit leuchtendem Runenring, fünf verzierte Pfeiler im Bogen (Goldbänder, Runen, Kristallspitzen),
    zwei Kristallpfosten vorn und schwebende Splitter. Die Mitte bleibt dunkel und leer: Dort wirbelt im Spiel der Nexus (CSS)."""
    from PIL import ImageFilter
    W, H = 60, 64
    CX, CY = 30, 51                      # Mitte der Standfläche
    bild = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    CYAN, EIS, VIOLETT, GOLD_ = "#68c0ff", "#bfe6ff", "#a98cff", "#e0bc50"
    # Sockel: zwei Stufen mit Fugen
    d.ellipse((2, 44, 57, 62), fill="#4a5068", outline=UMRISS)
    d.ellipse((2, 41, 57, 58), fill="#6a7088", outline=UMRISS)
    d.arc((4, 43, 55, 57), 20, 160, fill="#8a90a8")
    for k in range(10):                  # Fugen der unteren Stufe
        a = math.radians(15 + k * 16)
        x = CX + 26 * math.cos(a)
        y = 50 + 8 * math.sin(a)
        d.line((x, y, x, y + 3), fill="#3a3e52")
    d.ellipse((7, 41, 52, 56), fill="#8a90a8", outline="#4a5068")
    d.ellipse((9, 42, 50, 54), fill="#7a8098")
    # leuchtender Runenring und dunkle Mitte
    glanz = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glanz).ellipse((10, 42, 49, 55), fill=(104, 192, 255, 170))
    bild.alpha_composite(glanz.filter(ImageFilter.GaussianBlur(2)))
    d = ImageDraw.Draw(bild)
    d.ellipse((12, 43, 47, 54), fill="#2a6ad8", outline="#1c3a8a")
    d.ellipse((15, 44, 44, 52), fill="#161a4e")
    d.ellipse((19, 45, 40, 51), fill="#241a6a")
    d.ellipse((23, 46, 36, 50), fill="#3a2a9a")
    d.ellipse((27, 47, 32, 49), fill="#c8b8ff")
    for k in range(14):                  # Runen auf dem Ring
        a = math.radians(k * 360 / 14 + 8)
        x, y = CX + 16.5 * math.cos(a), 48.5 + 5.2 * math.sin(a)
        d.point((x, y), fill=EIS if k % 2 else CYAN)
        if k % 2 == 0:
            d.point((x + 1, y), fill=CYAN)

    def pfeiler(cx, fuss, b, h, alt):
        """Verjüngter Obelisk mit Kristallspitze, Goldband, Runen und Moos am Fuß."""
        x0, x1, top = cx - b // 2, cx + b // 2, fuss - h
        d.polygon([(x0, fuss), (x0 + 1, top + 4), (cx, top), (x1 - 1, top + 4), (x1, fuss)], fill="#8e94ac", outline=UMRISS)
        d.polygon([(cx + 1, top + 1), (x1 - 1, top + 4), (x1, fuss), (cx + 1, fuss)], fill="#646a84")
        d.line((x0 + 1, top + 5, x0 + 1, fuss - 1), fill="#b8bdd4")
        d.rectangle((x0, top + 7, x1, top + 8), fill=GOLD_, outline="#8a6a20")
        d.rectangle((x0, fuss - 4, x1, fuss - 3), fill="#8a90a8")            # Fußband
        for k in range(max(1, (h - 16) // 5)):                               # Runen
            y = top + 12 + k * 5
            d.point((cx, y), fill=CYAN)
            d.point((cx - 1 + (k % 2) * 2, y + 1), fill=EIS if alt else CYAN)
        d.polygon([(cx - 1, top), (cx, top - 5), (cx + 1, top)], fill=EIS)   # Kristallspitze
        d.line((cx - 2, top, cx, top - 6), fill="#3a7ad8")
        d.line((cx + 2, top, cx, top - 6), fill="#3a7ad8")
        d.point((cx, top - 3), fill="#ffffff")
        for x in (x0, x1 - 1):                                              # Moos am Fuß
            d.point((x, fuss - 1), fill="#4a8a4a")

    # fünf Pfeiler im Bogen hinten: außen kurz, in der Mitte am höchsten
    for ang, h, b in ((200, 22, 7), (236, 31, 7), (270, 38, 8), (304, 31, 7), (340, 22, 7)):
        a = math.radians(ang)
        pfeiler(round(CX + 19 * math.cos(a)), round(49 + 6 * math.sin(a)), b, h, ang % 2 == 0)

    # zwei Kristallpfosten vorn links und rechts (niedrig, damit man sie überblickt)
    for x in (9, 50):
        d.rectangle((x - 2, 50, x + 2, 54), fill="#7a8098", outline=UMRISS)
        d.polygon([(x - 2, 50), (x, 41), (x + 2, 50)], fill=CYAN, outline="#3a7ad8")
        d.line((x, 43, x, 48), fill="#ffffff")
    # schwebende Splitter über der Mitte
    for x, y in ((21, 17), (39, 14), (30, 6), (14, 26), (46, 27)):
        d.polygon([(x, y - 2), (x + 1, y), (x, y + 2), (x - 1, y)], fill=EIS, outline="#3a7ad8")
    for x, y in ((26, 11), (35, 20), (19, 22), (42, 20)):
        d.point((x, y), fill="#ffffff")
    return bild


# ── Burg, Wehrtürme und Straßenmöbel der Hauptstadt ──
DUNKEL = "#241c28"
TUCH = {"rot": ("#8a1f2a", "#c8323a", "#e8605a"), "blau": ("#243a7a", "#3a5ab0", "#6a8ad8")}
GOLD = "#f0d060"
HEU = ("#8a6420", "#c89430", "#e4b648", "#f6dc80")
HOLZ = ("#3a2418", "#7a5234", "#a87848", "#c89a68")


def _zinnen(d, x0, x1, y, b=4, luecke=3, h=4, farben=STEIN):
    """Zinnenkranz, der auf der Linie y steht."""
    x = x0
    while x <= x1:
        d.rectangle((x, y - h, min(x1, x + b - 1), y), fill=farben[2], outline=farben[0])
        d.point((x + 1, y - h + 1), fill=farben[3])
        x += b + luecke


def _wimpel(d, x, y, farbe="rot", nach_rechts=True):
    """Fahnenstange mit Wimpel; (x, y) ist der Fuß der Stange."""
    d.line((x, y, x, y - 11), fill=HOLZ[0])
    d.point((x, y - 12), fill=GOLD)
    v = 1 if nach_rechts else -1
    d.polygon([(x + v, y - 11), (x + v * 8, y - 9), (x + v, y - 6)], fill=TUCH[farbe][1])
    d.line((x + v, y - 11, x + v * 7, y - 9), fill=TUCH[farbe][2])


def _kegeldach(d, cx, y, hw, h, dach):
    """Kegel- oder Pyramidendach: Traufe auf der Linie y, halbe Breite hw, Höhe h; links Licht, rechts Schatten."""
    dkl, mid, hell = DACH[dach]
    for i in range(h):
        w = hw * (1 - i / h)
        ya = y - i
        d.line((cx - w, ya, cx, ya), fill=hell if i % 4 == 0 else mid)
        d.line((cx, ya, cx + w, ya), fill=dkl)
        d.point((cx - w, ya), fill=hell)
    d.line((cx - hw, y + 1, cx + hw, y + 1), fill=UMRISS)
    d.rectangle((cx - 0.5, y - h - 2, cx + 0.5, y - h + 1), fill=GOLD)


def _rundturm(d, cx, fy, r, h, rnd, dach="rot", kegel=20, fahne=None):
    """Runder Turm mit Fußpunkt (cx, fy): gerundeter Schaft, vorkragender Wehrgang mit Zinnen, Kegeldach."""
    top = fy - h
    for x in range(cx - r, cx + r + 1):
        t = (x - cx) / r
        rund = int(round(3 * (1 - max(0.0, 1 - t * t) ** 0.5)))
        f = STEIN[1] if t < -0.84 else STEIN[3] if t < -0.35 else STEIN[2] if t < 0.38 else STEIN[1] if t < 0.8 else "#8c8e9a"
        d.line((x, top, x, fy - rund), fill=f)
        for i, y in enumerate(range(top + 3, fy - rund, 5)):          # Fugen
            if -0.84 <= t < 0.8:
                d.point((x, y), fill=STEIN[1] if t < 0.38 else STEIN[0])
            if (x - cx + (4 if i % 2 else 0)) % 8 == 0 and abs(t) < 0.8:
                d.line((x, y, x, min(fy - rund, y + 4)), fill=STEIN[1] if t < 0.38 else STEIN[0])
        d.point((x, fy - rund), fill=STEIN[0])
    d.line((cx - r, top, cx - r, fy - 3), fill=STEIN[0])
    d.line((cx + r, top, cx + r, fy - 3), fill=STEIN[0])
    for y in (top + h * 0.28, top + h * 0.62):                         # Schießscharten
        if h > 24 or y < top + h * 0.5:
            d.rectangle((cx - 1, y, cx, y + 6), fill=DUNKEL)
    for x in range(cx - r - 1, cx + r + 2, 4):                         # Kragsteine
        d.point((x, top + 1), fill=STEIN[0])
    d.rectangle((cx - r - 2, top - 5, cx + r + 2, top), fill=STEIN[2], outline=STEIN[0])
    d.line((cx - r - 1, top - 4, cx - 2, top - 4), fill=STEIN[3])
    _zinnen(d, cx - r - 2, cx + r + 2, top - 5)
    if kegel:
        _kegeldach(d, cx, top - 7, r, kegel, dach)
        if fahne:
            _wimpel(d, cx, top - 7 - kegel - 1, fahne)


def wehrturm(breite, rnd, dach="blau"):
    """Runder Mauerturm (2 × 2 Felder): Zinnenkranz, Kegeldach, Wimpel."""
    W = breite * T
    h, kegel = 36, 20
    H = h + 7 + kegel + 16
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    _rundturm(d, 2 + W // 2, H - 1, W // 2 - 3, h, rnd, dach, kegel, fahne="rot")
    return bild


def burg(breite, rnd, tiefe=8, dach="schiefer"):
    """Burg von schräg oben (Grundriss breite × tiefe Felder, das Bild ragt sieben Felder darüber hinaus):
    hinten die Ringmauer mit zwei Ecktürmen, links der Bergfried mit Zinnen und Pyramidendach, rechts der Palas
    (Rittersaal) mit steilem Dach, vorn die Ringmauer mit Torhaus zwischen zwei runden Türmen mit Kegeldach.
    Der Torbogen liegt über dem Türfeld x + b/2."""
    W, TF = breite * T, tiefe * T
    H = TF + 7 * T
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = 2, W + 1, H - 1
    tx = x0 + (breite // 2) * T + T // 2
    hinten = boden - TF + 1
    mh = 40                                           # Höhe der Ringmauer
    # Burghof
    d.rectangle((x0 + 9, hinten + 8, x1 - 9, boden - 20), fill="#b9b3a4")
    for _ in range(W * 2):
        x, y = rnd.randint(x0 + 10, x1 - 10), rnd.randint(hinten + 10, boden - 22)
        d.point((x, y), fill=rnd.choice(["#a39d8e", "#cbc5b6", "#a39d8e"]))
    # hintere Ringmauer mit zwei kleinen Ecktürmen
    yb = hinten + 14
    _mauerwerk(d, x0 + 10, yb - mh, x1 - 10, yb, rnd)
    d.rectangle((x0 + 10, yb - mh - 4, x1 - 10, yb - mh), fill=STEIN[3], outline=STEIN[0])
    _zinnen(d, x0 + 10, x1 - 10, yb - mh)
    d.rectangle((x0 + 10, yb + 1, x1 - 10, yb + 3), fill="#9a9486")
    for cx in (x0 + 13, x1 - 13):
        _rundturm(d, cx, yb + 8, 10, 58, rnd, dach, 20)
    # seitliche Ringmauern: Wehrgang von oben
    for xa in (x0 + 8, x1 - 18):
        d.rectangle((xa, yb + 6, xa + 10, boden - 30), fill=STEIN[2], outline=STEIN[0])
        d.line((xa + 3, yb + 6, xa + 3, boden - 30), fill=STEIN[3])
        for y in range(yb + 8, boden - 32, 7):
            d.rectangle((xa, y, xa + 2, y + 3), fill=STEIN[3], outline=STEIN[0])
            d.rectangle((xa + 8, y, xa + 10, y + 3), fill=STEIN[1], outline=STEIN[0])
    # Bergfried
    kx0, kb, kfy, kh = x0 + 30, 50, hinten + 52, 110
    kx1, ktop = kx0 + kb, kfy - kh
    d.rectangle((kx0, kfy + 1, kx1 + 4, kfy + 4), fill="#9a9486")
    _mauerwerk(d, kx0, ktop, kx1, kfy, rnd)
    d.rectangle((kx1 - 7, ktop, kx1, kfy), fill=STEIN[1], outline=STEIN[0])
    for y in range(ktop + 5, kfy, 5):
        d.line((kx1 - 6, y, kx1 - 1, y), fill=STEIN[0])
    for y in (ktop + 16, ktop + 46, ktop + 76):
        _spitzfenster(d, kx0 + kb // 2 - 8, y, 8, 15, rnd)
    d.rectangle((kx0 + 9, ktop + 22, kx0 + 10, ktop + 29), fill=DUNKEL)
    d.rectangle((kx0 + 9, ktop + 52, kx0 + 10, ktop + 59), fill=DUNKEL)
    _tuer(d, kx0 + kb // 2 - 4, kfy, 7, 11)
    for x in range(kx0 - 1, kx1 + 2, 5):
        d.rectangle((x, ktop + 1, x + 1, ktop + 3), fill=STEIN[0])
    d.rectangle((kx0 - 3, ktop - 6, kx1 + 3, ktop), fill=STEIN[2], outline=STEIN[0])
    d.line((kx0 - 2, ktop - 5, kx1 - 8, ktop - 5), fill=STEIN[3])
    _zinnen(d, kx0 - 3, kx1 + 3, ktop - 6, b=5, luecke=3, h=5)
    _kegeldach(d, kx0 + kb // 2, ktop - 9, kb // 2 - 2, 30, dach)
    _wimpel(d, kx0 + kb // 2, ktop - 9 - 31, "rot")
    # Palas: Rittersaal mit steilem Dach, Giebelseiten gemauert
    px0, px1, pfy, ph, pd = x0 + 92, x1 - 20, hinten + 68, 42, 44
    ptop = pfy - ph
    d.rectangle((px0, pfy + 1, px1 + 4, pfy + 4), fill="#9a9486")
    _mauerwerk(d, px0, ptop, px1, pfy, rnd)
    _schindeln(d, px0 - 2, ptop - pd, px1 + 2, ptop, dach)
    d.line((px0 - 2, ptop + 1, px1 + 2, ptop + 1), fill=UMRISS)
    for x in (px0 - 2, px1 - 2):                       # Giebelkanten als Staffeln
        for i in range(0, pd, 6):
            d.rectangle((x, ptop - i - 6, x + 4, ptop - i), fill=STEIN[2], outline=STEIN[0])
    for i in range(3):                                 # Gauben
        gx = px0 + 10 + i * ((px1 - px0 - 28) // 2)
        d.polygon([(gx - 1, ptop - 12), (gx + 4, ptop - 20), (gx + 9, ptop - 12)], fill=DACH[dach][0])
        d.rectangle((gx, ptop - 12, gx + 8, ptop - 6), fill=STEIN[2], outline=STEIN[0])
        d.rectangle((gx + 2, ptop - 11, gx + 6, ptop - 7), fill=GLAS[1])
    n = 4
    for i in range(n):
        fx = px0 + 6 + i * (px1 - px0 - 19) // (n - 1)
        if i == 1:
            _tuer(d, fx + 4, pfy, 9, 15)
        else:
            _spitzfenster(d, fx, ptop + 10, 8, 22, rnd)
    cx = px0 + 14                                      # Schornstein
    d.rectangle((cx, ptop - pd - 6, cx + 5, ptop - pd + 3), fill=STEIN[1], outline=STEIN[0])
    # vordere Ringmauer
    vtop = boden - mh
    _mauerwerk(d, x0 + 14, vtop, x1 - 14, boden, rnd)
    d.rectangle((x0 + 14, vtop - 5, x1 - 14, vtop), fill=STEIN[3], outline=STEIN[0])
    _zinnen(d, x0 + 14, x1 - 14, vtop)
    for x in range(x0 + 34, x1 - 30, 22):              # Schießscharten
        if abs(x - tx) > 26:
            d.rectangle((x, vtop + 12, x + 1, vtop + 19), fill=DUNKEL)
    # Torhaus
    gb, gh = 21, mh + 18
    gtop = boden - gh
    _mauerwerk(d, tx - gb, gtop, tx + gb, boden, rnd)
    d.rectangle((tx - gb - 2, gtop - 5, tx + gb + 2, gtop), fill=STEIN[2], outline=STEIN[0])
    d.line((tx - gb - 1, gtop - 4, tx + gb - 6, gtop - 4), fill=STEIN[3])
    _zinnen(d, tx - gb - 2, tx + gb + 2, gtop - 5, b=5, luecke=3, h=5)
    d.pieslice((tx - 10, boden - 31, tx + 10, boden - 11), 180, 360, fill=STEIN[1], outline=STEIN[0])
    d.pieslice((tx - 8, boden - 29, tx + 8, boden - 13), 180, 360, fill=DUNKEL)
    d.rectangle((tx - 8, boden - 21, tx + 8, boden), fill=DUNKEL)
    for x in range(tx - 6, tx + 7, 4):                 # Fallgitter, halb hochgezogen
        d.line((x, boden - 27, x, boden - 17), fill="#5a5a66")
    d.line((tx - 7, boden - 17, tx + 7, boden - 17), fill="#5a5a66")
    d.polygon([(tx - 4, gtop + 6), (tx + 4, gtop + 6), (tx + 4, gtop + 12), (tx, gtop + 16), (tx - 4, gtop + 12)], fill=TUCH["rot"][1], outline=UMRISS)   # Wappen
    d.point((tx, gtop + 10), fill=GOLD); d.point((tx - 1, gtop + 9), fill=GOLD); d.point((tx + 1, gtop + 9), fill=GOLD)
    for x in (tx - gb + 3, tx + gb - 8):               # Banner am Torhaus
        d.rectangle((x, gtop + 6, x + 5, gtop + 26), fill=TUCH["rot"][1], outline=UMRISS)
        d.line((x + 1, gtop + 7, x + 1, gtop + 25), fill=TUCH["rot"][2])
        d.rectangle((x + 2, gtop + 13, x + 3, gtop + 16), fill=GOLD)
    # vordere Rundtürme
    for cx, f in ((x0 + 15, "rot"), (x1 - 15, "rot")):
        _rundturm(d, cx, boden, 14, 78, rnd, dach, 30, fahne=f)
    return bild


def laterne(rnd=None):
    """Straßenlaterne: Steinsockel, Eisenmast, warm leuchtendes Glas unter einem kleinen Dach."""
    bild = Image.new("RGBA", (16, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    eisen, glanz = "#2a2c38", "#5a5e70"
    d.rectangle((5, 31, 10, 35), fill=STEIN[1], outline=STEIN[0])
    d.rectangle((7, 13, 8, 31), fill=eisen)
    d.line((7, 14, 7, 30), fill=glanz)
    d.line((5, 13, 10, 13), fill=eisen)
    d.rectangle((4, 5, 11, 12), fill="#ffd86a", outline=eisen)
    d.rectangle((6, 7, 9, 10), fill="#fff6c0")
    d.line((7, 5, 7, 12), fill=eisen)
    d.polygon([(3, 5), (7, 1), (8, 1), (12, 5)], fill=eisen)
    d.line((4, 4, 7, 2), fill=glanz)
    d.point((7, 0), fill=GOLD)
    return bild


def fahne(rnd=None, farbe=None):
    """Banner an einer Stange: Tuch mit Schwalbenschwanz und goldenem Zeichen."""
    farbe = farbe or (rnd.choice(["rot", "rot", "blau"]) if rnd else "rot")
    dkl, mid, hell = TUCH[farbe]
    bild = Image.new("RGBA", (20, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    d.rectangle((2, 40, 7, 43), fill=STEIN[1], outline=STEIN[0])
    d.rectangle((4, 3, 5, 40), fill=HOLZ[1])
    d.line((4, 3, 4, 40), fill=HOLZ[3])
    d.rectangle((3, 0, 6, 3), fill=GOLD, outline="#a88420")
    d.line((4, 6, 17, 6), fill=HOLZ[0])
    d.polygon([(6, 7), (17, 7), (17, 28), (12, 23), (6, 28)], fill=mid, outline=dkl)
    d.line((8, 8, 8, 24), fill=hell)
    d.line((15, 8, 15, 25), fill=dkl)
    d.polygon([(11, 11), (14, 15), (11, 19), (9, 15)], fill=GOLD)
    return bild


def heu(rnd):
    """Heuhaufen: goldgelber Hügel mit Halmen, von einem Strick gehalten."""
    bild = Image.new("RGBA", (16, 20), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    d.pieslice((1, 3, 14, 31), 180, 360, fill=HEU[2], outline=HEU[0])
    d.rectangle((1, 17, 14, 19), fill=HEU[1], outline=HEU[0])
    d.line((2, 17, 13, 17), fill=HEU[1])
    for _ in range(26):
        x, y = rnd.randint(3, 12), rnd.randint(6, 18)
        if (x - 7.5) ** 2 / 42 + (y - 17) ** 2 / 180 < 1:
            d.line((x, y, x + rnd.choice((-1, 1)), y + 2), fill=rnd.choice([HEU[3], HEU[1], HEU[3]]))
    d.arc((1, 9, 14, 15), 0, 180, fill=HEU[0])
    for x in (3, 8, 12):
        d.line((x, 4 + abs(x - 7) // 2, x + rnd.choice((-2, 2)), 1 + abs(x - 7) // 2), fill=HEU[2])
    return bild


def karren(rnd):
    """Zweirädriger Karren (2 Felder breit) von der Seite: Bretterkasten, Speichenräder, Deichsel; beladen mit Heu oder Säcken."""
    bild = Image.new("RGBA", (32, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    if rnd.random() < 0.6:                              # Ladung
        d.pieslice((4, 1, 25, 23), 180, 360, fill=HEU[2], outline=HEU[0])
        for _ in range(22):
            x, y = rnd.randint(7, 22), rnd.randint(4, 11)
            d.line((x, y, x + rnd.choice((-1, 1)), y + 2), fill=rnd.choice([HEU[3], HEU[1]]))
    else:
        for x, f in ((5, "#c8b088"), (12, "#b89c70"), (19, "#c8b088")):
            d.ellipse((x, 3, x + 7, 13), fill=f, outline="#6a5438")
            d.line((x + 2, 4, x + 5, 4), fill="#6a5438")
    d.rectangle((3, 11, 26, 17), fill=HOLZ[2], outline=HOLZ[0])
    d.line((4, 14, 25, 14), fill=HOLZ[1])
    d.line((4, 12, 25, 12), fill=HOLZ[3])
    for x in (3, 10, 18, 26):
        d.line((x, 9, x, 17), fill=HOLZ[0])
    d.line((26, 15, 31, 19), fill=HOLZ[0])              # Deichsel
    d.line((26, 16, 31, 20), fill=HOLZ[1])
    for cx in (9, 21):                                  # Räder
        d.ellipse((cx - 5, 13, cx + 5, 23), fill=HOLZ[1], outline=HOLZ[0])
        d.ellipse((cx - 3, 15, cx + 3, 21), fill=HOLZ[3], outline=HOLZ[0])
        d.line((cx - 3, 18, cx + 3, 18), fill=HOLZ[0])
        d.line((cx, 15, cx, 21), fill=HOLZ[0])
        d.rectangle((cx - 1, 17, cx + 1, 19), fill=HOLZ[0])
    return bild


# Straßenmöbel: Art → Breite in Feldern (alle ein Feld tief; sie versperren ihr Feld)
KLEIN = {"laterne": 1, "fahne": 1, "heu": 1, "karren": 2, **japan.KLEIN, **kultur.KLEIN, **bergwerk.KLEIN}


def klein(art, rnd):
    if art in japan.KLEIN_BAUER:
        return japan.KLEIN_BAUER[art](rnd)
    if art in kultur.KLEIN_BAUER:
        return kultur.KLEIN_BAUER[art](rnd)
    if art in bergwerk.KLEIN_BAUER:
        return bergwerk.KLEIN_BAUER[art](rnd)
    return {"laterne": laterne, "fahne": fahne, "heu": heu, "karren": karren}[art](rnd)


# ── Handwerkshäuser: Schmiede, Handwerker (Fallen und Köder), Gerberei, Mühle, Bäckerei ──────────────────────────────────────
# Alle bauen auf dem Fachwerkhaus auf (gleiche Maße und Tür), tragen aber ihr Handwerk sichtbar nach außen: Esse und Amboss,
# Fallen und Netze, Felle auf Rahmen, Mühlenflügel, Backofen und Brotauslage. Die Tür steht wie bei jedem Haus (Feld x + b // 2).

def _fass(d, cx, fy, h=9, w=8, farbe="#7a5234", inhalt=None):
    d.rectangle((cx - w // 2, fy - h, cx + w // 2, fy), fill=farbe, outline=HOLZ[0])
    for y in (fy - h + 2, fy - 2):
        d.line((cx - w // 2, y, cx + w // 2, y), fill="#4a4a56")
    d.line((cx - w // 2 + 1, fy - h + 1, cx - w // 2 + 1, fy - 1), fill=HOLZ[3])
    if inhalt:
        d.ellipse((cx - w // 2 + 1, fy - h - 2, cx + w // 2 - 1, fy - h + 2), fill=inhalt, outline=HOLZ[0])


def _sack(d, cx, fy, farbe="#d8c8a0", w=7, h=8):
    d.polygon([(cx - w // 2, fy), (cx - w // 2 - 1, fy - h + 3), (cx - 2, fy - h), (cx + 2, fy - h), (cx + w // 2 + 1, fy - h + 3), (cx + w // 2, fy)], fill=farbe, outline="#7a6a48")
    d.line((cx - 2, fy - h + 2, cx + 2, fy - h + 2), fill="#7a6a48")
    d.point((cx - 1, fy - h // 2), fill="#f4ecd0")


def _rauch(d, x, y, n=5, rnd=None, farbe=(200, 200, 208, 150)):
    for i in range(n):
        r = 2 + i // 2
        ox = (i % 2) * 2 - 1 + (i // 2)
        d.ellipse((x + ox - r, y - i * 4 - r, x + ox + r, y - i * 4 + r), fill=farbe)


def _schild(d, x, y, w, h, zeichen, farbe="#7a5234"):
    """Hängeschild an einem Arm: Arm von der Wand bei (x, y), Schild darunter; zeichen(d, x0, y0, x1, y1) malt das Bild darauf."""
    d.line((x, y, x + w + 1, y), fill="#4a4a56")
    d.line((x + 1, y, x + 1, y + 2), fill="#4a4a56")
    d.line((x + w, y, x + w, y + 2), fill="#4a4a56")
    d.rectangle((x, y + 3, x + w + 1, y + 3 + h), fill=farbe, outline=HOLZ[0])
    zeichen(d, x + 1, y + 4, x + w, y + 2 + h)


def _hufeisen(d, cx, cy, farbe="#c8ccd8"):
    for dx, dy in ((-2, 0), (-3, 1), (-3, 2), (-2, 3), (2, 0), (3, 1), (3, 2), (2, 3)):
        d.point((cx + dx, cy + dy), fill=farbe)


def _esse(d, x, top, h, rnd, glut=True):
    """Backsteinschornstein, der über das Dach ragt: Kappe, Fugen, oben Rauch."""
    d.rectangle((x, top - h, x + 6, top), fill="#a85a42", outline="#5a2a22")
    for y in range(top - h + 3, top, 4):
        d.line((x + 1, y, x + 5, y), fill="#7a3a2c")
    d.rectangle((x - 1, top - h - 2, x + 7, top - h), fill="#7a6a62", outline="#3a3036")
    if glut:
        d.point((x + 3, top - h - 1), fill="#ff8a30")


def _grund(breite, stock, dach, rnd, giebel, putz):
    return fachwerk(breite, stock, dach, rnd, giebel=giebel, putz=putz)


def schmiede(breite, rnd, dach="schiefer"):
    """Schmiede: dunkles Steinerdgeschoss, offene Esse mit Glut neben der Tür, Amboss auf dem Klotz, Hufeisen über der Tür, Esse mit Rauch."""
    bild = _grund(breite, 2, dach, rnd, False, "#d8c8b0")
    d = ImageDraw.Draw(bild)
    W, H = breite * T, bild.height
    x0, x1, boden = 2, W + 1, H - 1
    tx = x0 + W // 2 + _tuerversatz(breite)
    _mauerwerk(d, x0, boden - T + 1, x1, boden, rnd, farben=("#3a3a46", "#5a5a68", "#7a7a88", "#a0a0b0"))   # dunkler Stein
    _tuer(d, tx, boden)
    _hufeisen(d, tx, boden - 17)
    # offene Esse links von der Tür: Bogen, Glut, Funken
    ex = x0 + 4
    d.rectangle((ex, boden - 12, ex + 9, boden), fill="#2a2430", outline="#1c1d26")
    d.rectangle((ex + 1, boden - 5, ex + 8, boden - 1), fill="#ff6a20")
    d.rectangle((ex + 2, boden - 4, ex + 7, boden - 2), fill="#ffc040")
    d.point((ex + 4, boden - 3), fill="#fff0a0")
    for fx, fy in ((ex + 2, boden - 8), (ex + 6, boden - 10), (ex + 4, boden - 7)):
        d.point((fx, fy), fill="#ffd060")
    # Amboss rechts davor: Baumklotz, Amboss, Hammer
    ax = x1 - 7
    d.rectangle((ax - 3, boden - 4, ax + 3, boden), fill=HOLZ[1], outline=HOLZ[0])
    d.rectangle((ax - 5, boden - 8, ax + 5, boden - 5), fill="#5a5a68", outline="#1c1d26")
    d.polygon([(ax + 5, boden - 8), (ax + 9, boden - 7), (ax + 5, boden - 6)], fill="#5a5a68")
    d.line((ax - 4, boden - 8, ax + 4, boden - 8), fill="#9a9aa8")
    d.line((ax - 1, boden - 12, ax + 3, boden - 9), fill=HOLZ[1])
    d.rectangle((ax - 3, boden - 14, ax, boden - 11), fill="#6a6a78", outline="#1c1d26")
    # Hängeschild mit Amboss
    def amboss(dd, a0, b0, a1, b1):
        dd.rectangle((a0 + 2, b0 + 3, a1 - 2, b0 + 5), fill="#c8ccd8")
        dd.rectangle((a0 + 4, b0 + 6, a1 - 4, b0 + 7), fill="#c8ccd8")
    _schild(d, x0 - 1, boden - T - 6, 12, 8, amboss, "#3a3a46")
    # Esse: hoher Backsteinschornstein mit Rauch
    top = H - 1 - 2 * T - 1
    _esse(d, x1 - 12, top + 6, 20, rnd)
    big = Image.new("RGBA", (bild.width, bild.height + 28), (0, 0, 0, 0))
    big.alpha_composite(bild, (0, 28))
    _rauch(ImageDraw.Draw(big), x1 - 9, 22, 5, rnd)
    return big


def handwerker(breite, rnd, dach="gruen"):
    """Handwerker für Fallen und Köder: Bretterwand mit Hakenbrett (Bärenfalle, Netz, Reuse), Angelruten und bunte Köder, Geweih über der Tür."""
    bild = _grund(breite, 2, dach, rnd, True, "#c8a878")
    d = ImageDraw.Draw(bild)
    W, H = breite * T, bild.height
    x0, x1, boden = 2, W + 1, H - 1
    tx = x0 + W // 2 + _tuerversatz(breite)
    d.rectangle((x0, boden - T + 1, x1, boden), fill=HOLZ[2])                  # Bretterwand statt Putz
    for x in range(x0 + 3, x1, 4):
        d.line((x, boden - T + 1, x, boden), fill=HOLZ[1])
    d.line((x0, boden - T + 1, x1, boden - T + 1), fill=BALKEN)
    _tuer(d, tx, boden)
    # Geweih über der Tür
    gy = boden - 17
    d.line((tx - 5, gy, tx + 5, gy), fill="#d8c8a0")
    for sx in (-1, 1):
        d.line((tx + sx * 5, gy, tx + sx * 7, gy - 4), fill="#e8dcb8")
        d.line((tx + sx * 3, gy, tx + sx * 4, gy - 3), fill="#e8dcb8")
    # Hakenbrett links: Bärenfalle (Zähne), Netz, Reuse
    bx = x0 + 3
    d.rectangle((bx, boden - 15, bx + 12, boden - 3), fill=HOLZ[1], outline=HOLZ[0])
    d.ellipse((bx + 1, boden - 8, bx + 11, boden - 4), outline="#9a9aa8", fill="#4a4a56")
    for zx in range(bx + 2, bx + 11, 2):
        d.point((zx, boden - 9), fill="#e8ecf4")
    d.line((bx + 6, boden - 14, bx + 6, boden - 9), fill="#7a6a48")             # Kette
    for gx in range(bx + 2, bx + 11, 3):
        d.line((gx, boden - 14, gx + 1, boden - 11), fill="#c8b890")             # Netz
    # Angelruten und Köder rechts von der Tür
    rx = x1 - 12
    d.line((rx, boden, rx + 9, boden - 22), fill=HOLZ[0])
    d.line((rx + 4, boden, rx + 12, boden - 20), fill=HOLZ[1])
    for kx, ky, f in ((rx + 9, boden - 14, "#e04848"), (rx + 11, boden - 10, "#f0d040"), (rx + 7, boden - 8, "#48a8e0")):
        d.line((kx, boden - 21, kx, ky), fill="#c8c8d0")
        d.ellipse((kx - 1, ky, kx + 1, ky + 3), fill=f, outline=UMRISS)
    # Fallenkäfig und Seilrolle auf dem Boden
    d.rectangle((tx + 6, boden - 6, tx + 14, boden), outline=HOLZ[0], fill=None)
    for kx in range(tx + 8, tx + 14, 2):
        d.line((kx, boden - 6, kx, boden), fill=HOLZ[1])
    d.ellipse((tx - 14, boden - 5, tx - 8, boden), fill="#c8b070", outline="#7a6a38")
    d.line((tx - 14, boden - 3, tx - 8, boden - 3), fill="#7a6a38")
    # Schild mit Fisch und Haken
    def fisch(dd, a0, b0, a1, b1):
        dd.ellipse((a0 + 2, b0 + 2, a1 - 4, b1 - 2), fill="#78b8e8")
        dd.polygon([(a1 - 4, (b0 + b1) // 2), (a1, b0 + 2), (a1, b1 - 2)], fill="#78b8e8")
        dd.point((a0 + 4, (b0 + b1) // 2 - 1), fill=UMRISS)
    _schild(d, x1 - 14, boden - T - 7, 11, 8, fisch)
    return bild


def gerberei(breite, rnd, dach="orange"):
    """Gerberei: Felle auf Spannrahmen, Trockenstange mit Lederstreifen, Gerberfässer, braunes Dach und ein Schild in Fellform."""
    bild = _grund(breite, 2, dach, rnd, False, "#d8c098")
    d = ImageDraw.Draw(bild)
    W, H = breite * T, bild.height
    x0, x1, boden = 2, W + 1, H - 1
    tx = x0 + W // 2 + _tuerversatz(breite)
    _tuer(d, tx, boden)
    # Felle auf Rahmen an der linken Wand
    for i, (fx, f) in enumerate(((x0 + 3, "#b88a58"), (x0 + 13, "#9a6a40"))):
        d.rectangle((fx, boden - 17, fx + 8, boden - 2), outline=HOLZ[0])
        d.polygon([(fx + 1, boden - 16), (fx + 7, boden - 16), (fx + 6, boden - 11), (fx + 7, boden - 3), (fx + 1, boden - 3), (fx + 2, boden - 11)], fill=f)
        for y in range(boden - 15, boden - 3, 4):                                # Spannschnüre
            d.line((fx - 1, y, fx + 1, y), fill="#e8dcb8"); d.line((fx + 7, y, fx + 9, y), fill="#e8dcb8")
        d.point((fx + 3, boden - 9), fill="#d8b888")
    # Trockenstange mit Streifen rechts
    sx = x1 - 20
    d.line((sx, boden - 20, sx, boden), fill=HOLZ[0]); d.line((sx + 17, boden - 20, sx + 17, boden), fill=HOLZ[0])
    d.line((sx - 1, boden - 19, sx + 18, boden - 19), fill=HOLZ[1])
    for lx, h, f in ((sx + 3, 10, "#a8764a"), (sx + 7, 13, "#c89a68"), (sx + 11, 8, "#8a5a34"), (sx + 14, 11, "#b8864e")):
        d.rectangle((lx, boden - 18, lx + 2, boden - 18 + h), fill=f, outline="#5a3a20")
    # Gerberfässer
    _fass(d, tx - 12, boden, 8, 7, "#6a4a30", "#7a5a2a")
    _fass(d, tx + 11, boden, 9, 8, "#7a5234", "#8a4a20")
    # Schild mit Fell
    def fell(dd, a0, b0, a1, b1):
        dd.polygon([(a0 + 1, b0 + 1), (a1 - 1, b0 + 1), (a1 - 2, b0 + 4), (a1 - 1, b1 - 1), (a0 + 1, b1 - 1), (a0 + 2, b0 + 4)], fill="#c89a68")
        dd.line((a0 + 3, b0 + 3, a1 - 3, b0 + 3), fill="#8a5a34")
    _schild(d, tx - 3, boden - T - 6, 10, 8, fell)
    return bild


def muehle_bau(breite, rnd):
    """Mühle: gemauerter Turm mit Holzkopf, Kegeldach und vier Flügeln, Mehlsäcke und Karrenrad an der Tür."""
    W = max(3, breite) * T
    stock_h = 4 * T
    H = stock_h + 52
    bild = Image.new("RGBA", (W + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    cx, boden = 2 + W // 2, H - 1
    hw0, hw1 = W // 2 - 6, W // 2 - 14
    # Turm: nach oben schmaler
    for y in range(stock_h):
        hw = hw0 - (hw0 - hw1) * y / stock_h
        yy = boden - y
        d.line((cx - hw, yy, cx + hw, yy), fill=STEIN[2] if (y // 5) % 2 == 0 else STEIN[1])
        d.point((cx - hw, yy), fill=STEIN[0]); d.point((cx + hw, yy), fill=STEIN[0])
    for y in range(4, stock_h, 5):                                                # Fugen
        hw = hw0 - (hw0 - hw1) * y / stock_h
        for x in range(int(cx - hw) + (3 if (y // 5) % 2 else 0), int(cx + hw), 7):
            d.line((x, boden - y, x, boden - y - 3), fill=STEIN[0])
    for y in range(stock_h):                                                      # Lichtkante links, dem Verjüngen folgend
        d.point((cx - (hw0 - (hw0 - hw1) * y / stock_h) + 2, boden - y), fill=STEIN[3])
    # Holzkopf und Kegeldach
    top = boden - stock_h
    d.rectangle((cx - hw1 - 2, top - 8, cx + hw1 + 2, top), fill=HOLZ[2], outline=HOLZ[0])
    for x in range(int(cx - hw1), int(cx + hw1) + 1, 4):
        d.line((x, top - 8, x, top), fill=HOLZ[1])
    d.polygon([(cx - hw1 - 5, top - 8), (cx, top - 28), (cx + hw1 + 5, top - 8)], fill=DACH["rot"][1], outline=UMRISS)
    d.polygon([(cx, top - 28), (cx + hw1 + 5, top - 8), (cx, top - 8)], fill=DACH["rot"][0])
    d.line((cx - hw1 - 3, top - 9, cx, top - 27), fill=DACH["rot"][2])
    # Flügel: vier Gitterarme um die Nabe
    nx, ny = cx, top - 14
    for ang in range(4):
        dx, dy = ((0, -1), (1, 0), (0, 1), (-1, 0))[ang]
        px, py = -dy, dx
        for s in range(3, 25):
            x, y = nx + dx * s, ny + dy * s
            d.point((x, y), fill=HOLZ[0]); d.point((x + (1 if dx else 0), y + (1 if dy else 0)), fill=HOLZ[1])
        for s in range(8, 25, 4):                                                 # Sprossen
            x, y = nx + dx * s, ny + dy * s
            d.line((x - px * 4, y - py * 4, x + px * 4, y + py * 4), fill=HOLZ[1])
        # Segeltuch
        x0, y0 = nx + dx * 9 - px * 4, ny + dy * 9 - py * 4
        x1, y1 = nx + dx * 23 + px * 4, ny + dy * 23 + py * 4
        d.rectangle((min(x0, x1) + (3 if dy else 0), min(y0, y1) + (3 if dx else 0), max(x0, x1) - (3 if dy else 0), max(y0, y1) - (3 if dx else 0)), fill="#e8dcc0", outline="#8a7a58")
    d.ellipse((nx - 3, ny - 3, nx + 3, ny + 3), fill="#4a4a56", outline=UMRISS)
    # Tür mit Bogen, Fenster, Mehlsäcke, Wagenrad
    _tuer(d, cx + _tuerversatz(breite), boden, 7, 12)
    _fenster(d, cx - 2, boden - 28, 5, 6)
    _sack(d, cx - 13, boden)
    _sack(d, cx - 8, boden, h=7)
    _sack(d, cx + 12, boden, "#e8dcb8")
    d.ellipse((cx + 15, boden - 9, cx + 24, boden), outline=HOLZ[0], fill=None)
    d.line((cx + 19, boden - 9, cx + 19, boden), fill=HOLZ[0]); d.line((cx + 15, boden - 4, cx + 24, boden - 4), fill=HOLZ[0])
    return bild


def baeckerei(breite, rnd, dach="orange"):
    """Bäckerei: gelber Putz, Backsteinschornstein mit Rauch, rot-weiße Markise, Brotauslage im Fenster, Brezelschild, Brotkörbe und Mehlsack."""
    bild = _grund(breite, 3, dach, rnd, True, "#f0dc9c")
    d = ImageDraw.Draw(bild)
    W, H = breite * T, bild.height
    x0, x1, boden = 2, W + 1, H - 1
    tx = x0 + W // 2 + _tuerversatz(breite)
    # Markise rot-weiß, Schaufenster mit Broten
    for x in range(x0 - 1, x1 + 2):
        f = "#d83030" if (x // 3) % 2 else "#f8f0e0"
        d.line((x, boden - T - 1, x, boden - T + 5), fill=f)
    d.line((x0 - 1, boden - T + 6, x1 + 1, boden - T + 6), fill=UMRISS)
    wx = tx - 18
    d.rectangle((wx, boden - 12, wx + 11, boden - 2), fill=BALKEN)
    d.rectangle((wx + 1, boden - 11, wx + 10, boden - 3), fill="#fff0c0")
    for bx, f in ((wx + 2, "#c8883c"), (wx + 6, "#b0742c"), (wx + 4, "#d8a050")):
        d.ellipse((bx, boden - 8 + (1 if f == "#d8a050" else 3), bx + 4, boden - 4), fill=f, outline="#6a4418")
    d.line((wx + 1, boden - 6, wx + 10, boden - 6), fill=HOLZ[2])
    # Brezelschild
    def brezel(dd, a0, b0, a1, b1):
        cx, cy = (a0 + a1) // 2, (b0 + b1) // 2
        dd.ellipse((cx - 4, cy - 3, cx + 4, cy + 3), outline="#c8883c")
        dd.line((cx - 3, cy + 2, cx + 3, cy - 2), fill="#c8883c"); dd.line((cx - 3, cy - 2, cx + 3, cy + 2), fill="#c8883c")
        dd.point((cx - 1, cy - 1), fill="#f8f0e0")
    _schild(d, x1 - 14, boden - T - 8, 11, 8, brezel, "#a87848")
    # Brotkörbe und Mehlsack neben der Tür
    for bx in (tx + 10, tx + 18):
        d.rectangle((bx - 4, boden - 5, bx + 4, boden), fill="#c8a060", outline="#6a4418")
        for k in (-2, 0, 2):
            d.ellipse((bx + k - 2, boden - 8, bx + k + 2, boden - 4), fill="#d8a050", outline="#8a5a20")
    _sack(d, x0 + 6, boden, "#f0ead0")
    # Schornstein: großer Backofen-Kamin, Rauch
    top = H - 1 - 3 * T - 1
    _esse(d, x1 - 14, top + 8, 22, rnd, glut=False)
    big = Image.new("RGBA", (bild.width, bild.height + 26), (0, 0, 0, 0))
    big.alpha_composite(bild, (0, 26))
    _rauch(ImageDraw.Draw(big), x1 - 11, 20, 5, rnd, (240, 236, 228, 150))
    return big


HANDWERK = {"schmiede": schmiede, "handwerker": handwerker, "gerberei": gerberei, "baeckerei": baeckerei}


def bau(art, breite, rnd, **mehr):
    # Kulturdörfer (bauten_japan.py, bauten_kultur.py): jede Form nimmt nur die Angaben, die sie kennt (wand, dach, stock …)
    for modul in (kultur, japan):
        if art in modul.GEBAEUDE:
            fn = modul.GEBAEUDE[art]
            ok = inspect.signature(fn).parameters
            return fn(breite, rnd, **{k: v for k, v in mehr.items() if k in ok and k not in ("breite", "rnd")})
    if art == "burg":
        return burg(breite, rnd, tiefe=mehr.get("t", 8), dach=mehr.get("dach", "schiefer"))
    if art == "wehrturm":
        return wehrturm(breite, rnd)
    if art == "kathedrale":
        return kathedrale(breite, rnd)
    if art == "bibliothek":
        return bibliothek(breite, rnd)
    if art in ("rathaus", "gildenhaus"):
        return halle(breite, rnd, dach=mehr.get("dach", "blau"), turm=art == "rathaus")
    if art == "stadttor":
        return stadttor(breite, rnd)
    if art in HANDWERK:
        return HANDWERK[art](breite, rnd, **({"dach": mehr["dach"]} if mehr.get("dach") else {}))
    if art == "muehle":
        return muehle_bau(breite, rnd)
    return fachwerk(breite, mehr.get("stock", 3), mehr.get("dach", "rot"), rnd, giebel=mehr.get("giebel"), laden=mehr.get("laden"))
