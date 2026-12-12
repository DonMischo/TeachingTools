"""
Spielfiguren des Bestiariums als Schichten (Körper, Haar, Kleidung, Zubehör) statt eines Bogens je Kombination.

Alle Schichten haben das Format der Figurenbögen (64 × 256: acht Reihen zu je vier Laufbildern, 16 × 32; Reihenfolge der Reihen
runter, runter-rechts, rechts, hoch-rechts, hoch, hoch-links, links, runter-links) und stammen aus demselben Laufbogen der Zelda-Figur
wie figuren_bauen.py (public/challenge/pixel/gfx/character.png, CC0): Aus jedem Bild werden Haut, Haar, Hemd und Hose als Masken
gelesen und daraus Frisuren, Kleidung und Zubehör für jede Blickrichtung und jedes Laufbild abgeleitet.

Umfärbbare Flächen sind in den Schichten Markerfarben (teile.json → "marker"); die Seite färbt sie beim Zusammensetzen
(frontend/src/components/bestiarium/figurBogen.ts). Alles andere (Umriss, Augen, Gürtel, Schuhe, Schatten, Stahl, Gold) ist fest.

Ausgabe: frontend/public/bestiarium/figuren/teile/<schicht>.png und teile.json.
Aufruf (aus dem Repo-Wurzelordner):  uv run --no-project --with pillow python scripts/bestiarium/figuren_teile.py [--vorschau datei.png]
"""
import json
import sys
from pathlib import Path
from PIL import Image

WURZEL = Path(__file__).resolve().parents[2]
QUELLE = WURZEL / "frontend/public/challenge/pixel/gfx/character.png"
ZIEL = WURZEL / "frontend/public/bestiarium/figuren/teile"
W, H = 16, 32

NAMEN = ["haut1", "haut2", "haar1", "haar2", "oberA", "oberB", "oberC", "zier1", "zier2", "hose1", "hose2"]
MARKER = {n: (250, 12 + 9 * i, 20 + 5 * i) for i, n in enumerate(NAMEN)}
UMRISS = (23, 23, 23)
STAHL = [(176, 186, 202), (128, 140, 160), (88, 98, 118)]
GOLD = [(244, 208, 84), (196, 150, 40)]
WANGE = (232, 138, 138)

# Farben des Originalbogens → Klasse
KLASSEN = {
    (232, 212, 178): "k", (191, 167, 135): "d",           # Haut hell, Schatten
    (106, 72, 52): "H", (67, 46, 39): "h",                # Haar (oben) oder Gürtel/Schuhe (unten)
    (196, 60, 60): "S", (136, 46, 46): "s", (104, 28, 28): "z",   # Hemd
    (85, 134, 185): "P", (101, 101, 155): "p",            # Hose
    (248, 248, 248): "w", (23, 23, 23): "#",
}
BLICK = ["runter", "runter-rechts", "rechts", "hoch-rechts", "hoch", "hoch-links", "links", "runter-links"]
RECHTS, LINKS = {1, 2, 3}, {5, 6, 7}

HAARE = ["kurz", "kahl", "locken", "lang", "zopf", "dutt", "igel", "pagen", "hahn"]
KLEIDER = ["hemd", "streifen", "weste", "schuerze", "kleid", "robe", "mantel", "ruestung"]
ZUBEHOER = ["keins", "brille", "bart", "schnauz", "band", "kappe", "spitzhut", "krone", "umhang", "schal"]


def farbe(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


class Bild:
    """Ein Laufbild: Klassen je Pixel, Kopf-/Rumpfgrenze und Augen."""

    def __init__(self, rahmen, richtung):
        self.r = richtung
        self.px = {}      # (x,y) → Klasse oder 'sch' (Schatten) oder 'x' (anderes)
        self.roh = {}
        pix = rahmen.load()
        for y in range(H):
            for x in range(W):
                p = pix[x, y]
                if p[3] == 0:
                    continue
                self.roh[(x, y)] = p
                if p[3] < 200:
                    self.px[(x, y)] = "sch"
                else:
                    self.px[(x, y)] = KLASSEN.get(p[:3], "x")
        self.hals = min(y for (x, y), c in self.px.items() if c in "Ssz")
        self.kopf = {p for p, c in self.px.items() if p[1] < self.hals and c != "sch"}
        self.haar = {p for p in self.kopf if self.px[p] in "Hh"}
        self.haut = {p for p in self.kopf if self.px[p] in "kd"}
        self.oben = min(y for x, y in self.kopf)
        self.gurt = min((y for (x, y), c in self.px.items() if c == "w"), default=self.hals + 3)
        self.hose = min((y for (x, y), c in self.px.items() if c in "Pp"), default=self.gurt + 1)
        # Augen: Umrissfarbe mit mindestens drei Hautnachbarn
        self.augen = set()
        for (x, y) in self.kopf:
            if self.px[(x, y)] == "#" and sum((x + dx, y + dy) in self.haut for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) >= 3:
                self.augen.add((x, y))
        self.auge_u = max((y for x, y in self.augen), default=self.oben + 8)
        self.auge_o = min((y for x, y in self.augen), default=self.oben + 7)
        xs = [x for x, y in self.kopf]
        self.links, self.rechts = min(xs), max(xs)
        self.mitte = (self.links + self.rechts) // 2
        # Rumpf (Hemd) je Zeile
        self.rumpf = {p for p, c in self.px.items() if c in "Ssz"}
        # hinten: Seite, auf der der Hinterkopf liegt
        self.hinten = "r" if richtung in LINKS else "l" if richtung in RECHTS else "m"

    def spalten(self, y, klassen):
        return [x for (x, yy), c in self.px.items() if yy == y and c in klassen]


def nachbarn4(p):
    x, y = p
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def im_bild(p):
    return 0 <= p[0] < W and 0 <= p[1] < H


# ---------------------------------------------------------------- Körper

def koerper(b, weiblich):
    """Alles bis auf Haar: der Kopf kahl, Hemd/Hose/Haut als Marker; Frauen mit Wimpern und Wangen."""
    aus = {}
    for p, c in b.px.items():
        if c == "sch":
            aus[p] = b.roh[p]
        elif p in b.haar:
            rand = any(q not in b.px or b.px[q] == "sch" for q in nachbarn4(p))
            aus[p] = UMRISS if rand else MARKER["haut1"]
        elif c == "k":
            aus[p] = MARKER["haut1"]
        elif c == "d":
            aus[p] = MARKER["haut2"]
        elif c == "S":
            aus[p] = MARKER["oberA"]
        elif c == "s":
            aus[p] = MARKER["oberB"]
        elif c == "z":
            aus[p] = MARKER["oberC"]
        elif c == "P":
            aus[p] = MARKER["hose1"]
        elif c == "p":
            aus[p] = MARKER["hose2"]
        else:
            aus[p] = b.roh[p][:3]
    if weiblich and b.augen:
        mx = sum(x for x, y in b.augen) / len(b.augen)
        for (x, y) in b.augen:
            aussen = 1 if x > mx else -1
            if y == b.auge_o and (x + aussen, y) in b.haut and len(b.augen) > 1:
                aus[(x + aussen, y - 1) if (x + aussen, y - 1) in b.haut else (x + aussen, y)] = UMRISS
            if y == b.auge_u and (x + aussen, y + 1) in b.haut and len(b.augen) > 1:
                aus[(x + aussen, y + 1)] = WANGE
    return aus


# ---------------------------------------------------------------- Haar

def deckung(b, kopfhaut=True):
    """Pixel, die im Körper schon belegt sind und nicht überdeckt werden sollen: das Gesicht."""
    return set(b.haut) if kopfhaut else set()


def haar_schicht(b, stil):
    """Haar-Pixel {pos: Marker} und der Umriss um die neu dazugekommenen."""
    r = b.r
    H0 = set(b.haar)
    gesicht = deckung(b)
    frei = lambda p: im_bild(p) and p not in gesicht and (p not in b.px or b.px[p] in ("#", "sch", "H", "h", "S", "s", "z", "k", "d", "w", "x")) and not (p in b.kopf and b.px[p] in "kd")
    hs = set()
    unten = b.hals - 1
    y0 = b.oben + 5          # Höhe der Ohren: ab hier fällt langes Haar
    if stil == "kahl":
        hs = set()
    elif stil == "kurz":
        hs = set(H0)
    elif stil == "hahn":
        cx = b.mitte
        hs = {p for p in H0 if abs(p[0] - cx - (1 if r in RECHTS else -1 if r in LINKS else 0) * 0) <= 1 or (r in (2, 6) and p[1] <= b.oben + 1)}
        if r in (2, 6):
            hs = {p for p in H0 if p[1] <= b.oben + 3}
        for x, y in list(hs):
            if y <= b.oben + 1:
                hs.add((x, y - 1)); hs.add((x, y - 2))
    elif stil == "igel":
        hs = set(H0)
        for x in range(b.links + 1, b.rechts, 2):
            top = min((y for (xx, y) in H0 if xx == x), default=None)
            if top is not None:
                hs.add((x, top - 1))
                if (x // 2) % 2 == 0:
                    hs.add((x, top - 2))
    elif stil == "dutt":
        hs = set(H0)
        cx = b.mitte + (-2 if r in RECHTS else 2 if r in LINKS else 0)
        cx = min(max(cx, 2), W - 3)
        for dx in range(-2, 2):
            for dy in range(-3, 0):
                if not (abs(dx + 0.5) > 1.2 and dy == -3):
                    hs.add((cx + dx, b.oben + dy))
    elif stil == "locken":
        hs = set(H0)
        kandidaten = set()
        for (x, y) in H0:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    kandidaten.add((x + dx, y + dy))
        for p in kandidaten:
            if p not in H0 and im_bild(p) and p not in b.kopf and p[1] <= b.oben + 7:
                hs.add(p)
        if True:   # Ausbuchtung oben
            for x in range(b.links + 2, b.rechts - 1):
                hs.add((x, b.oben - 2))
    elif stil in ("lang", "pagen", "zopf"):
        hs = set(H0)
        ende = {"lang": b.hals + 4, "pagen": b.hals, "zopf": b.hals + 2}[stil]
        breit = 3 if stil != "zopf" else 2
        if r == 4 or (r in (3, 5) and stil != "zopf"):
            for y in range(y0, ende + 1):
                for x in range(b.links + (1 if stil == "lang" else 0), b.rechts + (0 if stil == "lang" else 1)):
                    if (x, y) in b.px and b.px[(x, y)] in "ksdz" and y >= b.hals and (stil != "lang"):
                        continue
                    if frei((x, y)) and ((x, y) in b.px or y < b.hals + (0 if stil == "pagen" else 2) or stil == "lang"):
                        hs.add((x, y))
        elif r == 0 or (r in (1, 7) and stil != "zopf"):
            for y in range(y0, ende + 1):
                for x in list(range(b.links, b.links + breit)) + list(range(b.rechts - breit + 1, b.rechts + 1)):
                    if frei((x, y)):
                        hs.add((x, y))
        if stil == "zopf" and r in (0, 1, 7):
            for y in range(y0, b.hals + 1):
                x = b.rechts if r != 1 else b.links
                if frei((x, y)):
                    hs.add((x, y))
        if r in (2, 6) or (stil == "zopf" and r in (1, 3, 5, 7)):
            xs = range(b.links, b.links + 3) if b.hinten == "l" or (stil == "zopf" and r in RECHTS) else range(b.rechts - 2, b.rechts + 1)
            if stil == "zopf" and r in LINKS:
                xs = range(b.rechts - 1, b.rechts + 1)
            if stil == "zopf" and r in RECHTS:
                xs = range(b.links, b.links + 2)
            for y in range(y0 if stil != "zopf" else y0 - 1, ende + 1):
                for x in xs:
                    if frei((x, y)):
                        hs.add((x, y))
        if stil == "zopf" and r == 4:
            for y in range(y0, ende + 2):
                for x in (b.mitte, b.mitte + 1):
                    if frei((x, y)):
                        hs.add((x, y))
    # Farben: oben hell, nach unten und im Gewirr dunkler
    farbig = {}
    for (x, y) in hs:
        if (x, y) in H0:
            farbig[(x, y)] = MARKER["haar2"] if b.px[(x, y)] == "h" else MARKER["haar1"]
        else:
            farbig[(x, y)] = MARKER["haar2"] if (x * 2 + y) % 5 == 0 else MARKER["haar1"]
    neu = hs - H0
    # Umriss um die neuen Pixel, wo darunter nichts oder nur Umriss liegt
    for p in neu:
        for q in nachbarn4(p):
            if q in farbig or not im_bild(q):
                continue
            if q not in b.px or b.px[q] in ("sch", "#"):
                farbig[q] = UMRISS
    return farbig


# ---------------------------------------------------------------- Kleidung

def kleid_schicht(b, art):
    """Überlagerung (nur geänderte oder neue Pixel) auf dem Körper."""
    aus = {}
    r = b.r
    zeilen = sorted({y for x, y in b.rumpf})
    rumpf_zeilen = {y: b.spalten(y, "Ssz") for y in zeilen}
    hose = {p for p, c in b.px.items() if c in "Pp"}
    arm = {p for p, c in b.px.items() if c in "kd" and p[1] >= b.hals + 2 and p not in b.kopf}
    belt = {p for p, c in b.px.items() if c in "hHw" and p[1] >= b.hals + 2 and b.hals + 2 <= p[1] <= b.gurt}
    gurtzeile = {p for p in b.px if p[1] == b.gurt and b.px[p] in "hHw"}
    unter = lambda: {p for p, c in b.px.items() if p[1] > b.gurt and c in "PpHh" and p[1] <= b.hose + 1}
    if art == "hemd":
        return aus
    if art == "streifen":
        for p in b.rumpf:
            if (p[1] - b.hals) % 2 == 1:
                aus[p] = MARKER["zier1"] if b.px[p] != "z" else MARKER["zier2"]
    elif art == "weste":
        for y, xs in rumpf_zeilen.items():
            if not xs:
                continue
            a, c = min(xs), max(xs)
            for x in xs:
                if x <= a + 1 or x >= c - 1:
                    aus[(x, y)] = MARKER["zier1"]
                if (x == a + 2 or x == c - 2) and r not in (2, 6):
                    aus[(x, y)] = MARKER["zier2"]
    elif art == "schuerze":
        for y, xs in rumpf_zeilen.items():
            if not xs or y == b.hals:
                continue
            a, c = min(xs), max(xs)
            mid = (a + c) // 2
            for x in xs:
                if abs(x - mid) <= (1 if y < b.gurt - 1 else 2):
                    aus[(x, y)] = MARKER["zier1"] if y % 2 else MARKER["zier2"]
        for p in gurtzeile:
            aus[p] = MARKER["zier2"]
    elif art in ("kleid", "robe", "mantel"):
        farbe_u = {"kleid": "oberB", "robe": "oberB", "mantel": "oberC"}[art]
        for p in hose:
            aus[p] = MARKER[farbe_u]
        saum = max((y for x, y in hose), default=b.gurt + 1)
        for p in hose:
            if p[1] == saum:
                aus[p] = MARKER["zier1"]
        for p in gurtzeile:
            aus[p] = MARKER["zier2" if art != "robe" else "zier1"]
        # Rock weitet sich: je ein Pixel mehr an den Seiten unter dem Gürtel
        for y in range(b.gurt + 1, saum + 1):
            xs = [x for x, yy in b.px if yy == y and (x, yy) in hose or (yy == y and b.px[(x, yy)] in "#")]
            if not xs:
                continue
            for x in (min(xs) - 1, max(xs) + 1):
                if im_bild((x, y)) and (x, y) not in b.px:
                    aus[(x, y)] = UMRISS if abs(x - b.mitte) > 4 else MARKER[farbe_u]
        if art == "robe":
            for p in arm:
                if p[1] <= b.hals + 3:
                    aus[p] = MARKER["oberB"]
            for x in rumpf_zeilen.get(b.hals, []):
                aus[(x, b.hals)] = MARKER["zier1"]
        if art == "mantel":
            for x in rumpf_zeilen.get(b.hals, []):
                aus[(x, b.hals)] = MARKER["zier2"]
            for y, xs in rumpf_zeilen.items():
                if xs and y > b.hals:
                    aus[(min(xs), y)] = MARKER["oberC"]
                    aus[(max(xs), y)] = MARKER["oberC"]
            for p in arm:
                if p[1] <= b.hals + 3:
                    aus[p] = MARKER["oberC"]
    elif art == "ruestung":
        for p in b.rumpf:
            aus[p] = STAHL[0] if (p[1] - b.hals) % 3 == 1 else STAHL[1] if b.px[p] != "z" else STAHL[2]
        for p in hose:
            aus[p] = STAHL[2]
        for p in arm:
            if p[1] <= b.hals + 3:
                aus[p] = STAHL[1]
        for p in gurtzeile:
            aus[p] = GOLD[1] if b.px[p] != "w" else GOLD[0]
        xs = rumpf_zeilen.get(b.hals, [])
        for x in xs:
            aus[(x, b.hals)] = STAHL[0]
    mit_umriss_neu(aus, b)
    return aus


def mit_umriss_neu(aus, b):
    neu = {p for p in aus if p not in b.px}
    for p in neu:
        for q in nachbarn4(p):
            if q not in aus and im_bild(q) and (q not in b.px or b.px[q] in ("sch", "#")):
                aus[q] = UMRISS


# ---------------------------------------------------------------- Zubehör

def zubehoer_schicht(b, art):
    aus = zubehoer_roh(b, art)
    if art in ("kappe", "spitzhut", "krone"):
        mit_umriss(aus, b)
    return aus


def mit_umriss(aus, b):
    for p in list(aus):
        for q in nachbarn4(p):
            if q not in aus and im_bild(q) and (q not in b.px or b.px[q] in ("sch", "#")):
                aus[q] = UMRISS


def zubehoer_roh(b, art):
    aus = {}
    r = b.r
    kopf = set(b.kopf)
    gesicht = b.haut
    ob = b.oben

    def rahmenpunkte(p):
        x, y = p
        return [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx or dy)]

    if art == "keins":
        return aus
    if art == "brille" and b.augen:
        ringe = set()
        for (x, y) in b.augen:
            for dx in (-1, 0, 1):
                for dy in range(-1, 2):
                    q = (x + dx, y + dy)
                    ringe.add(q)
        ringe = {p for p in ringe if all(not (p in b.augen) for _ in [0])}
        for p in ringe:
            if p in gesicht:
                # nur der Rand um das Augenpaar
                if sum(q in b.augen for q in nachbarn4(p)) >= 1 or any(q in b.augen for q in [(p[0] + 1, p[1] + 1), (p[0] - 1, p[1] - 1), (p[0] + 1, p[1] - 1), (p[0] - 1, p[1] + 1)]):
                    aus[p] = (60, 60, 80)
        # Gläser: glänzende Fläche
        for (x, y) in b.augen:
            pass
        if len({x for x, y in b.augen}) >= 2:
            xs = sorted({x for x, y in b.augen})
            for x in range(xs[0] + 2, xs[-1] - 1):
                if (x, b.auge_o) in gesicht:
                    aus[(x, b.auge_o)] = (60, 60, 80)
    elif art in ("bart", "schnauz") and b.augen:
        reihen = range(b.auge_u + 1, b.hals) if art == "bart" else [b.auge_u + 1]
        for (x, y) in gesicht:
            if y in reihen:
                if art == "schnauz" and (x <= b.links + 3 or x >= b.rechts - 3):
                    continue
                aus[(x, y)] = MARKER["haar2"] if (x + y) % 2 else MARKER["haar1"]
        if art == "bart":
            for (x, y) in list(aus):
                pass
    elif art in ("band", "kappe", "spitzhut", "krone"):
        s0 = set(b.kopf)
        zeile = lambda y: sorted(x for x, yy in s0 if yy == y)
        if art == "band":
            y = ob + 5
            for yy, m in ((y, "zier1"), (y + 1, "zier2")):
                for x in zeile(yy):
                    aus[(x, yy)] = MARKER[m]
        elif art == "kappe":
            for y in range(ob, ob + 5):
                for x in zeile(y):
                    aus[(x, y)] = MARKER["zier1"] if (x + y) % 5 else MARKER["zier2"]
            ys = ob + 5
            xs = zeile(ys)
            if xs:
                vor = {"m": range(xs[0] - 1, xs[-1] + 2), "r": range(xs[0] + 1, xs[-1] + 3), "l": range(xs[0] - 2, xs[-1])}[("m" if r in (0, 4) else "r" if r in RECHTS else "l")]
                if r in (3, 4, 5):
                    vor = range(xs[0], xs[-1] + 1)
                for x in vor:
                    if im_bild((x, ys)):
                        aus[(x, ys)] = MARKER["zier2"]
        elif art == "spitzhut":
            for y in range(ob, ob + 5):
                for x in zeile(y):
                    aus[(x, y)] = MARKER["zier1"] if (x + y) % 4 else MARKER["zier2"]
            ys = ob + 5
            xs = zeile(ys)
            if xs:
                for x in range(xs[0] - 2, xs[-1] + 3):
                    if im_bild((x, ys)):
                        aus[(x, ys)] = MARKER["zier2"]
            cx = b.mitte + (-1 if r in RECHTS else 1 if r in LINKS else 0)
            for i, y in enumerate(range(ob - 1, ob - 6, -1)):
                for x in range(cx - max(0, 3 - i) + (0 if i else 0), cx + max(0, 3 - i)):
                    if im_bild((x, y)):
                        aus[(x, y)] = MARKER["zier1"] if (x + y) % 3 else MARKER["zier2"]
            xs0 = zeile(ob)
        elif art == "krone":
            for y in range(ob, ob + 2):
                for x in zeile(y):
                    aus[(x, y)] = GOLD[0] if y == ob else GOLD[1]
            for i, x in enumerate(zeile(ob)):
                if i % 2 == 0:
                    for k in range(1, 3 if i % 4 else 4):
                        aus[(x, ob - k)] = GOLD[0] if k < 2 else (255, 240, 150)
    elif art == "umhang":
        torso = {p for p, c in b.px.items() if p[1] >= b.hals and c not in ("sch",) and p not in b.kopf}
        mitte_y = [y for x, y in b.rumpf]
        unten = max(y for x, y in torso if b.px[(x, y)] != "sch" and y < b.hals + 9) if torso else b.hals + 6
        sicht = {}
        if r in (3, 4, 5):
            for p in torso:
                if p[1] <= b.hose + 1 and b.px[p] not in ("#",):
                    sicht[p] = MARKER["zier1"] if (p[0] + p[1]) % 5 else MARKER["zier2"]
        else:
            for y in range(b.hals, b.hose + 2):
                xs = [x for (x, yy) in torso if yy == y]
                if not xs:
                    continue
                lo, hi = min(xs), max(xs)
                kante = {"l": [lo + 1], "r": [hi - 1], "m": [lo + 1, hi - 1]}[b.hinten] if r not in (1, 7) else [lo + 1, hi - 1]
                for x in kante:
                    sicht[(x, y)] = MARKER["zier2"]
        aus.update(sicht)
    elif art == "schal":
        for y in (b.hals, b.hals + 1):
            xs = b.spalten(y, "Ssz")
            if xs:
                lo, hi = min(xs), max(xs)
                for x in xs:
                    if y == b.hals or x in (lo, lo + 1, hi, hi - 1) and False:
                        aus[(x, y)] = MARKER["zier1"] if x % 2 else MARKER["zier2"]
        xs = b.spalten(b.hals + 1, "Ssz")
        if xs and r in (0, 1, 7):
            x = min(xs) + 1
            aus[(x, b.hals + 1)] = MARKER["zier1"]
            aus[(x, b.hals + 2)] = MARKER["zier2"]
    return aus


# ---------------------------------------------------------------- Bögen

def bogen_aus(funktion, quelle, **kw):
    """Wendet funktion(Bild) auf alle 32 Bilder an und setzt die Pixel in einen Bogen."""
    aus = Image.new("RGBA", (4 * W, 8 * H), (0, 0, 0, 0))
    px = aus.load()
    for i in range(4):
        for r in range(8):
            for (x, y), f in funktion(quelle[i][r]).items():
                if im_bild((x, y)):
                    px[i * W + x, r * H + y] = tuple(f[:3]) + ((f[3],) if len(f) > 3 else (255,))
    return aus


def lade_bilder():
    import figuren_bauen as fb
    bogen = Image.open(QUELLE).convert("RGBA")
    zeilen = []
    for i in range(4):
        runter, rechts, hoch, links = (fb.rahmen(bogen, i, z) for z in (0, 1, 2, 3))
        reihe = [runter, fb.diagonale(runter, rechts, True), rechts, fb.diagonale(hoch, rechts, True), hoch, fb.diagonale(hoch, rechts, True).transpose(Image.FLIP_LEFT_RIGHT), links, fb.diagonale(runter, rechts, True).transpose(Image.FLIP_LEFT_RIGHT)]
        zeilen.append([Bild(f, r) for r, f in enumerate(reihe)])
    return zeilen


def faerbe(schicht, farben):
    """Marker durch Farben ersetzen (Vorschau; die Seite macht dasselbe in figurBogen.ts)."""
    aus = schicht.copy()
    px = aus.load()
    rev = {v: farben[k] for k, v in MARKER.items() if k in farben}
    for y in range(aus.height):
        for x in range(aus.width):
            p = px[x, y]
            if p[3] and p[:3] in rev:
                px[x, y] = rev[p[:3]] + (p[3],)
    return aus


def schatten(f, faktor):
    return tuple(max(0, min(255, int(c * faktor))) for c in f)


def main():
    sys.path.insert(0, str(Path(__file__).parent))
    bilder = lade_bilder()
    ZIEL.mkdir(parents=True, exist_ok=True)
    for geschlecht, weiblich in (("m", False), ("w", True)):
        bogen_aus(lambda b: koerper(b, weiblich), bilder).save(ZIEL / f"koerper_{geschlecht}.png", optimize=True)
    for stil in HAARE:
        bogen_aus(lambda b: haar_schicht(b, stil), bilder).save(ZIEL / f"haar_{stil}.png", optimize=True)
    for art in KLEIDER:
        bogen_aus(lambda b: kleid_schicht(b, art), bilder).save(ZIEL / f"kleid_{art}.png", optimize=True)
    for art in ZUBEHOER:
        bogen_aus(lambda b: zubehoer_schicht(b, art), bilder).save(ZIEL / f"zub_{art}.png", optimize=True)
    (ZIEL / "teile.json").write_text(json.dumps({
        "frame": [W, H], "marker": {k: "#%02x%02x%02x" % v for k, v in MARKER.items()},
        "haar": HAARE, "kleid": KLEIDER, "zubehoer": ZUBEHOER,
    }, indent=1), encoding="utf-8")
    print("Schichten nach", ZIEL)
    if "--vorschau" in sys.argv:
        vorschau(sys.argv[sys.argv.index("--vorschau") + 1])


def setze(geschlecht, haar, kleid, zub, haut="#e8d4b2", hcol="#6a4834", ober="#c43c3c", zier="#e0c040", hose="#5586b9"):
    f = {"haut1": farbe(haut), "haar1": farbe(hcol), "oberA": farbe(ober), "zier1": farbe(zier), "hose1": farbe(hose)}
    f["haut2"] = schatten(f["haut1"], 0.82)
    f["haar2"] = schatten(f["haar1"], 0.65)
    f["oberB"] = schatten(f["oberA"], 0.78)
    f["oberC"] = schatten(f["oberA"], 0.6)
    f["zier2"] = schatten(f["zier1"], 0.7)
    f["hose2"] = schatten(f["hose1"], 0.8)
    ebenen = [f"koerper_{geschlecht}", f"kleid_{kleid}", f"haar_{haar}", f"zub_{zub}"]
    bogen = Image.new("RGBA", (64, 256), (0, 0, 0, 0))
    for e in ebenen:
        bogen.alpha_composite(faerbe(Image.open(ZIEL / f"{e}.png").convert("RGBA"), f))
    return bogen


def vorschau(datei, reihe=0, bild=0):
    """Raster: Zeile je Kombination, acht Blickrichtungen, 4x vergrößert."""
    kombis = [("m", "kurz", "hemd", "keins"), ("w", "lang", "kleid", "keins"), ("m", "igel", "weste", "brille"), ("w", "zopf", "schuerze", "band"), ("m", "locken", "streifen", "bart"),
              ("w", "dutt", "robe", "spitzhut"), ("m", "hahn", "ruestung", "krone"), ("w", "pagen", "mantel", "schal"), ("m", "kahl", "robe", "umhang"), ("w", "locken", "kleid", "kappe"), ("m", "lang", "mantel", "schnauz"), ("m", "zopf", "hemd", "kappe")]
    z = 4
    aus = Image.new("RGBA", (8 * W * z, len(kombis) * H * z), (90, 140, 90, 255))
    for n, k in enumerate(kombis):
        bg = setze(*k)
        for r in range(8):
            f = bg.crop((bild * W, r * H, (bild + 1) * W, (r + 1) * H)).resize((W * z, H * z), Image.NEAREST)
            aus.alpha_composite(f, (r * W * z, n * H * z))
    aus.save(datei)


if __name__ == "__main__":
    main()
