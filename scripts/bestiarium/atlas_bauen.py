"""Baut den Sprite-Atlas, mit dem das Spiel zur Laufzeit Land um die gemalten Karten herum im selben Pixelstil malt.

Ausgabe:  frontend/public/bestiarium/karten/atlas.png       ein Bogen (RGBA), 16 px je Feld (unvergrößert, nicht ×2)
          frontend/src/lib/bestiarium/karten/atlas.json     { "kachel": 16, "kacheln": {...}, "sprites": {...} }

  kacheln: Name → [[x, y], …]   linke obere Ecke jeder 16×16-Bodenkachel. Dieselben Kacheln und dieselbe Gewichtung wie
           in karte_malen.py (steht eine Kachel dort mehrfach in der Liste, steht sie auch hier mehrfach).
  sprites: Name → [{x, y, w, h, fx, fy}, …]   Varianten. (fx, fy) ist der Fußpunkt im Sprite: der Punkt, der auf der Mitte
           der Unterkante des Feldes liegt, auf dem das Ding steht (bei Größerem: Mitte der Unterkante des Grundrisses).
           Gemalt wird also mit  draw(sprite, feldMitteX − fx, feldUnterkanteY − fy).

Bäume, Büsche, Pilze und Farne kommen aus pflanzen.py, Findlinge und Gräber aus dem Tileset, die Erde aus
karte_malen.erdkacheln() — alles wie in den gemalten Karten. Die versteckten Orte (uralter Baum, Höhleneingang, Steinkreis …)
sind hier neu gezeichnet, im Stil von pflanzen.py: dunkler Umriss, drei bis vier Töne je Material, Licht von oben links.
Schatten sind nicht dabei (der Maler legt sie getrennt). Nachtfärbung ebenso wenig (karte_malen.NACHT, ABDUNKELN).

Aufruf: python atlas_bauen.py [uebersicht.png]      mit Pfad zusätzlich ein Übersichtsblatt aller Sprites (×3, auf Gras)
"""
import json
import math
import os
import random
import sys

from PIL import Image, ImageDraw

import karte_malen as km
import pflanzen
from pflanzen import FARBEN, _krone, _rgb, _streu

T = 16
BREITE = 512    # Breite des Bogens; die Höhe ergibt sich
BAUMARTEN = ["eiche", "linde", "birke", "tanne", "dunkeltanne", "dunkel", "kirsche", "herbst", "weide", "silber", "tot"]
VARIANTEN = {"s": 2, "m": 3, "l": 3, "xl": 2}
# Bodenkacheln: Name → Nummern wie im Maler
BODEN = {"gras": km.GRAS, "dunkelgras": km.DUNKELGRAS, "weg": km.KACHELN["weg"], "feld": km.KACHELN["feld"], "wasser": km.KACHELN["wasser"],
         "fels": km.KACHELN["fels"], "hoehle": km.KACHELN["hoehle"], "pflaster": km.KACHELN["pflaster"]}
FINDLINGE = [207, 208, 209]   # Raster-Zeichen »O«

# Umriss, dunkel, mittel, Grundton, Licht
UMRISS = "#1c1d26"
STEIN = [UMRISS, "#4c4a5a", "#74727e", "#9c9aa2", "#c8c8cc"]
RINDE = [UMRISS, "#3a3634", "#544a42", "#6b5a4a", "#8a7458"]
HOLZ = [UMRISS, "#8a6a48", "#b08a5c", "#d0aa74", "#e8cc98"]
ERDREICH = [UMRISS, "#4a3438", "#6a4c46", "#866855", "#a88868"]
KALK = [UMRISS, "#5c4a52", "#8a7272", "#b49c94", "#e0d0c4"]
STROH = [UMRISS, "#6a4c2a", "#9a7438", "#c8a050", "#e8cc78"]
KRISTALL = ["#1c2450", "#3858b8", "#58a8e8", "#98e8f8", "#f0ffff"]
WASSER = ["#18557f", "#1e7cb8", "#2996db", "#5aaee4", "#e8f8ff"]
LOCH, LOCH_RAND = "#12101a", "#2a2434"


# ── Zeichenhilfen ──
def licht(x0, y0, x1, y1, lx=0.55, ly=0.75):
    """Helligkeit −1..1 über einem Rechteck: hell oben links, dunkel unten rechts."""
    mx, my, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, max(1.0, (x1 - x0) / 2), max(1.0, (y1 - y0) / 2)
    return lambda x, y: (mx - x) / rx * lx + (my - y) / ry * ly


def toenen(px, drin, pal, saat=1, rausch=0.3, block=(2, 2), voll=False):
    """Färbt die Fläche drin {(x, y): Helligkeit} in vier Tönen, mit Umriss wie die Kronen in pflanzen.py."""
    bx, by = block
    for (x, y), v in drin.items():
        kante = any(n not in drin for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
        v += (_streu(x // bx, y // by, saat) - 0.5) * rausch
        if kante:
            ton = 0 if voll or (x, y + 1) not in drin or v < -0.2 else 1
        else:
            ton = 4 if v > 0.55 else 3 if v > 0.05 else 2 if v > -0.45 else 1
        px[x, y] = _rgb(pal[ton])


class Blatt:
    """Kleines Zeichenblatt: Formen werden als Maske gezeichnet und dann getönt."""

    def __init__(self, b, h):
        self.b, self.h = b, h
        self.bild = Image.new("RGBA", (b, h), (0, 0, 0, 0))
        self.px = self.bild.load()

    def maske(self, male):
        m = Image.new("L", (self.b, self.h), 0)
        male(ImageDraw.Draw(m))
        a = m.load()
        return {(x, y) for y in range(self.h) for x in range(self.b) if a[x, y]}, m.getbbox()

    def form(self, male, pal, v=None, **mehr):
        punkte, box = self.maske(male)
        if not punkte:
            return {}
        v = v or licht(box[0], box[1], box[2] - 1, box[3] - 1)
        drin = {p: v(*p) for p in punkte}
        toenen(self.px, drin, pal, **mehr)
        return drin

    def ellipse(self, cx, cy, rx, ry, pal, **mehr):
        return self.form(lambda d: d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255), pal, **mehr)

    def vieleck(self, punkte, pal, **mehr):
        return self.form(lambda d: d.polygon(punkte, fill=255), pal, **mehr)

    def loch(self, male):
        """Dunkle Öffnung; die Wand unten rechts fängt etwas Licht."""
        punkte, _ = self.maske(male)
        for x, y in punkte:
            rand = (x + 1, y) not in punkte or (y + 1 < self.h and (x, y + 1) not in punkte)
            self.px[x, y] = _rgb(LOCH_RAND if rand else LOCH)
        return punkte

    def punkt(self, x, y, farbe):
        if 0 <= x < self.b and 0 <= y < self.h:
            self.px[int(x), int(y)] = _rgb(farbe) if isinstance(farbe, str) else farbe

    def linie(self, punkte, farbe):
        ImageDraw.Draw(self.bild).line(punkte, fill=_rgb(farbe))

    def wurzel(self, punkte):
        """Wurzel oder Ast, zwei Pixel breit: links Licht, rechts Schatten."""
        for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(n + 1):
                x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
                self.punkt(x, y, RINDE[4])
                self.punkt(x + 1, y, RINDE[2])

    def gras(self, punkte, pal=FARBEN["linde"]):
        """Grasbüschel: kurze Halme nach oben."""
        for x, y in punkte:
            self.punkt(x, y, pal[2])
            self.punkt(x, y - 1, pal[4])
            self.punkt(x + 1, y, pal[3])
            self.punkt(x - 1, y, pal[3])


def _laub(blatt, cx, cy, r, rnd, art, hoehe, breit=1.0, hoch=1.0):
    """Krone wie pflanzen._laubbaum."""
    kleckse = [(cx, cy, r * 0.72)]
    n = 5 + r // 3
    for i in range(n):
        w = 2 * math.pi * i / n + rnd.uniform(-0.3, 0.3)
        d = r * rnd.uniform(0.38, 0.5)
        kleckse.append((cx + math.cos(w) * d * breit, cy + math.sin(w) * d * hoch, r * rnd.uniform(0.46, 0.6)))
    _krone(blatt.px, blatt.b, hoehe, kleckse, FARBEN[art], rnd.randrange(999))


# ── Versteckte Orte ──
def uralt(rnd, art="eiche"):
    """2×2: uralte Eiche mit dunkler Höhlung im Stamm."""
    B = Blatt(52, 66)
    rinde = dict(v=lambda x, y: (26 - x) / 9 * 0.8, rausch=0.7, block=(1, 5))
    B.ellipse(12, 63, 6, 3.4, RINDE, rausch=0.2)        # Wurzelanläufe
    B.ellipse(40, 63, 6, 3.4, RINDE, rausch=0.2)
    B.vieleck([(18, 28), (34, 28), (35, 48), (37, 57), (42, 65), (10, 65), (15, 57), (17, 48)], RINDE, **rinde)
    B.loch(lambda d: d.polygon([(22, 64), (22, 55), (23, 51), (26, 48), (29, 51), (30, 55), (30, 64)], fill=255))
    for x, y in ((21, 53), (21, 54), (22, 51), (23, 49), (24, 48)):   # Wulst um die Höhlung, im Licht
        B.punkt(x, y, RINDE[4])
    B.wurzel([(33, 50), (35, 56), (38, 61)])
    _laub(B, 26, 22, 21, rnd, art, 46, breit=1.12, hoch=0.9)
    return B.bild


def baumhoehle(rnd, art="linde"):
    """1×1: Baum mit rundem Astloch."""
    B = Blatt(30, 44)
    B.vieleck([(10, 20), (20, 20), (20, 38), (22, 43), (8, 43), (10, 38)], RINDE, v=lambda x, y: (15 - x) / 5 * 0.8, rausch=0.6, block=(1, 4))
    cx, cy = 15, 33
    for dx in range(-3, 4):       # Astloch: dunkles Rund, Wulst oben links im Licht, unten rechts im Schatten
        for dy in range(-3, 4):
            d = math.hypot(dx, dy)
            if d < 2.3:
                B.punkt(cx + dx, cy + dy, LOCH_RAND if dx + dy >= 2 else LOCH)
            elif d < 3.3:
                B.punkt(cx + dx, cy + dy, RINDE[4] if dx + dy < 0 else UMRISS if dx + dy > 1 else RINDE[1])
    _laub(B, 15, 13, 12, rnd, art, 28)
    return B.bild


def wurzelhoehle(rnd):
    """2×2: Erdhügel, Wurzeln über einem dunklen Bau."""
    B = Blatt(32, 26)
    huegel = B.form(lambda d: d.ellipse((0, 3, 31, 44), fill=255), ERDREICH, v=licht(0, 3, 31, 28), rausch=0.5)
    gruen = FARBEN["linde"]
    for x in range(32):       # Grasnarbe oben auf dem Hügel
        oben = min((y for (xx, y) in huegel if xx == x), default=None)
        if oben is None or oben > 15:
            continue
        dick = 2 + int(_streu(x, 0, 3) * 2.4)
        for i in range(dick):
            B.punkt(x, oben + i, gruen[1] if i == 0 else gruen[4] if i == 1 and _streu(x, 1, 5) > 0.5 else gruen[3] if i < dick - 1 else gruen[2])
        if _streu(x, 2, 9) > 0.72 and oben > 0:
            B.punkt(x, oben - 1, gruen[3])
    B.loch(lambda d: d.ellipse((10, 14, 22, 34), fill=255))
    for x, y in ((11, 17), (12, 15), (13, 14), (14, 14)):
        B.punkt(x, y - 1, ERDREICH[4])
    B.wurzel([(8, 6), (7, 12), (8, 18), (6, 25)])
    B.wurzel([(15, 5), (14, 9), (11, 12), (9, 16)])
    B.wurzel([(19, 5), (22, 10), (23, 17), (25, 25)])
    B.wurzel([(18, 8), (17, 13)])
    for y in range(13, 22):       # dünne Wurzel hängt vor dem Bau
        B.punkt(17 if y % 4 else 16, y, RINDE[3])
    B.gras([(3, 24), (28, 24)])
    return B.bild


def hohlstamm(rnd):
    """3×1: liegender hohler Stamm, links offen."""
    B = Blatt(48, 18)
    B.form(lambda d: d.rounded_rectangle((5, 3, 46, 16), radius=5, fill=255), RINDE, v=lambda x, y: (8.5 - y) / 6 * 0.9, rausch=0.7, block=(6, 1))
    B.ellipse(7, 9.5, 6, 7.5, HOLZ, rausch=0.15)
    B.loch(lambda d: d.ellipse((4, 5, 10, 14), fill=255))
    gruen = FARBEN["linde"]
    for x in range(15, 42):       # Moos obenauf
        w = _streu(x // 3, 0, 11)
        if w > 0.45:
            B.punkt(x, 3, gruen[1])
            B.punkt(x, 4, gruen[4] if _streu(x, 1, 2) > 0.6 else gruen[3])
            if w > 0.7:
                B.punkt(x, 5, gruen[2])
    for x, y in ((30, 2), (31, 2), (31, 1), (30, 1)):   # Aststumpf
        B.punkt(x, y, RINDE[3])
    B.punkt(32, 2, UMRISS)
    B.punkt(32, 1, UMRISS)
    B.punkt(29, 1, RINDE[4])
    B.gras([(14, 16), (26, 17), (39, 16)])
    return B.bild


def hoehleneingang(rnd):
    """3×2: Felsstock mit dunklem Höhlenmund."""
    B = Blatt(48, 40)
    stein = dict(rausch=0.7, block=(3, 3))
    B.vieleck([(1, 39), (0, 27), (4, 15), (12, 7), (23, 2), (34, 4), (42, 11), (46, 24), (47, 39)], STEIN, saat=4, **stein)
    B.vieleck([(8, 20), (15, 9), (25, 5), (33, 8), (38, 18), (36, 26), (12, 27)], STEIN, saat=8, v=licht(8, 5, 38, 30), **stein)   # Stirn über dem Eingang
    B.ellipse(8, 32, 8, 9, STEIN, saat=2, **stein)
    B.ellipse(40, 33, 7.5, 8, STEIN, saat=3, **stein)
    mund = B.loch(lambda d: d.polygon([(15, 39), (15, 27), (17, 22), (20, 19), (24, 18), (28, 19), (31, 22), (33, 27), (33, 39)], fill=255))
    for x, y in mund:             # Rand des Mundes: oben links heller Stein, sonst Umriss
        for dx, dy in ((-1, 0), (0, -1), (1, 0)):
            p = (x + dx, y + dy)
            if p not in mund and 0 <= p[0] < 48:
                B.punkt(p[0], p[1], STEIN[4] if dx <= 0 and x < 24 and y < 26 else UMRISS)
    for x in range(16, 33):       # Erdboden am Eingang
        B.punkt(x, 39, ERDREICH[1] if x % 3 else ERDREICH[2])
    B.linie([(36, 10), (38, 15), (37, 19)], STEIN[1])    # Risse
    B.linie([(6, 18), (9, 22)], STEIN[1])
    gruen = FARBEN["linde"]
    for x in range(9, 39):        # Gras und Moos auf der Kuppe
        oben = next((y for y in range(40) if B.px[x, y][3]), None)
        if oben is not None and _streu(x // 2, 0, 6) > 0.35:
            B.punkt(x, oben, gruen[1])
            B.punkt(x, oben + 1, gruen[4] if _streu(x, 1, 6) > 0.6 else gruen[3])
            if _streu(x, 2, 6) > 0.6:
                B.punkt(x, oben + 2, gruen[2])
    B.gras([(4, 38), (44, 38)])
    return B.bild


def felsnadel(rnd):
    """2×2: steile Felsnadel mit einem Nest obenauf."""
    B = Blatt(32, 60)
    stein = dict(rausch=0.6, block=(2, 3))
    B.vieleck([(0, 59), (1, 49), (5, 39), (9, 43), (12, 59)], STEIN, saat=2, **stein)
    B.vieleck([(20, 59), (22, 47), (27, 41), (30, 50), (31, 59)], STEIN, saat=3, **stein)
    B.vieleck([(5, 59), (7, 43), (9, 27), (11, 14), (13, 9), (21, 9), (23, 15), (24, 29), (26, 44), (27, 59)], STEIN, saat=5,
              v=lambda x, y: (15.5 - x) / 9 * 0.95 + (0.25 if y < 14 else 0), **stein)
    for y, x0, x1 in ((22, 11, 17), (34, 14, 23), (46, 8, 15), (52, 17, 25)):    # Simse
        B.linie([(x0, y), (x1, y)], STEIN[1])
        B.linie([(x0, y + 1), (x1 - 1, y + 1)], STEIN[4])
    B.ellipse(17, 7.5, 7, 3.2, STROH, rausch=0.9, block=(1, 1))   # Nest
    for x, y in ((9, 6), (25, 5), (11, 4), (23, 4)):
        B.punkt(x, y, STROH[3])
    for x in (15, 18):            # Eier
        B.punkt(x, 5, "#f4f4f8")
        B.punkt(x + 1, 5, "#c8ccd8")
        B.punkt(x, 4, "#f4f4f8")
    B.gras([(3, 58), (29, 58)])
    return B.bild


def steinkreis(rnd):
    """3×3: Ring aus stehenden Steinen, in der Mitte eine flache Platte."""
    B = Blatt(48, 52)
    cx, cy, rx, ry = 24, 31, 20.5, 16.5
    steine = []
    for i in range(9):
        w = 2 * math.pi * (i + 0.5) / 9 + math.pi / 2
        steine.append((cy + math.sin(w) * ry, cx + math.cos(w) * rx, rnd.choice([5, 5, 6]), rnd.randint(9, 12), i))
    mitte = False
    for y, x, b, h, i in sorted(steine):
        if not mitte and y > cy:
            B.ellipse(cx, cy - 1, 5, 2.6, STEIN, saat=9, rausch=0.3)
            mitte = True
        x, y, l, r = round(x), round(y), round(x) - b // 2, round(x) - b // 2 + b
        B.vieleck([(l, y), (l, y - h + 3), (l + 1, y - h + 1), (l + 2, y - h), (r - 2, y - h + (i % 2)), (r, y - h + 3 + (i % 3)), (r, y)], STEIN,
                  saat=i + 1, rausch=0.5, block=(2, 3), v=lambda xx, yy, m=x, o=y - h: (m - xx) / 3.5 * 0.7 + (0.3 if yy < o + 3 else 0))
        B.gras([(l - 1, y), (r + 1, y)] if i % 2 else [(l, y)])
    return B.bild


def pilzring(rnd):
    """3×3: Hexenring aus kleinen Pilzen, flach am Boden."""
    B = Blatt(48, 48)
    cx, cy, rx, ry = 24, 26, 18, 15
    gruen = FARBEN["linde"]
    for i in range(150):          # sattes Gras im Ring
        w = 2 * math.pi * i / 150
        d = 1 + (_streu(i, 0, 4) - 0.5) * 0.22
        x, y = round(cx + math.cos(w) * rx * d), round(cy + math.sin(w) * ry * d)
        B.punkt(x, y, gruen[2] if _streu(i, 1, 4) < 0.6 else gruen[1])
        if _streu(i, 2, 4) > 0.8:
            B.punkt(x, y - 1, gruen[4])
    n = 12
    for i in sorted(range(n), key=lambda i: math.sin(2 * math.pi * (i + 0.5) / n)):
        w = 2 * math.pi * (i + 0.5) / n + rnd.uniform(-0.08, 0.08)
        p = pflanzen.pilz(_Wahl(0 if i % 3 else 1))
        x, y = round(cx + math.cos(w) * rx), round(cy + math.sin(w) * ry)
        B.punkt(x, y + 1, gruen[1])   # kleiner Schatten am Fuß
        B.punkt(x + 1, y + 1, gruen[1])
        B.bild.alpha_composite(p, (x - 2, y - 4))
    return B.bild


def quelle(rnd):
    """2×2: Quellbecken zwischen Felsen."""
    B = Blatt(32, 30)
    stein = dict(rausch=0.6, block=(2, 2))
    B.ellipse(8, 11, 6.5, 6.5, STEIN, saat=1, **stein)
    B.ellipse(18, 8, 7.5, 7.5, STEIN, saat=2, **stein)
    B.ellipse(26, 13, 5.5, 6, STEIN, saat=3, **stein)
    becken, _ = B.maske(lambda d: d.ellipse((4, 12, 28, 26), fill=255))
    for x, y in becken:
        kante = any(n not in becken for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
        innen = any(n not in becken for n in ((x + 2, y), (x - 2, y), (x, y + 2), (x, y - 2), (x + 1, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1)))
        B.punkt(x, y, WASSER[0] if kante else WASSER[3] if innen and (x + y) % 3 else WASSER[1])
    for x0, x1, y in ((9, 13, 21), (18, 23, 22), (12, 16, 18), (20, 22, 17)):    # Wellen
        B.linie([(x0, y), (x1, y)], WASSER[2])
    for y in range(11, 17):       # Rinnsal aus dem Fels
        B.punkt(17, y, WASSER[4] if y % 2 else WASSER[3])
        B.punkt(18, y, WASSER[2])
    for x, y in ((15, 17), (20, 17), (16, 18), (19, 18), (17, 17), (18, 17), (14, 19), (21, 19)):
        B.punkt(x, y, WASSER[4])
    B.ellipse(4, 20, 4, 4.5, STEIN, saat=4, **stein)
    B.ellipse(28, 21, 3.8, 4.5, STEIN, saat=5, **stein)
    B.ellipse(9, 26.5, 3.5, 2.6, STEIN, saat=6, rausch=0.3)
    B.ellipse(23, 27, 3, 2.4, STEIN, saat=7, rausch=0.3)
    B.gras([(1, 26), (15, 28), (30, 27)])
    gruen = FARBEN["linde"]
    for x, y in ((12, 3), (13, 2), (14, 2), (22, 2), (23, 3), (5, 6)):   # Moos auf den Felsen
        B.punkt(x, y, gruen[3])
    return B.bild


def dickicht(rnd):
    """2×2: Dornendickicht mit einer dunklen Lücke."""
    B = Blatt(32, 30)
    pal = FARBEN["dunkel"]
    kleckse = [(16, 13, 10.5), (8, 16, 7.5), (24, 16, 7.5), (11, 8, 6.5), (21, 8, 6.5), (6, 23, 5.5), (26, 23, 5.5), (16, 21, 8)]
    _krone(B.px, 32, 30, kleckse, pal, 17)
    B.loch(lambda d: d.polygon([(12, 29), (12, 22), (14, 18), (16, 17), (18, 18), (20, 22), (20, 29)], fill=255))
    ast, hell, dorn = "#4a3430", "#7a5a48", "#c8b090"
    for strecke in ([(2, 28), (6, 19), (11, 12), (14, 5)], [(29, 28), (26, 20), (21, 13), (19, 6)], [(4, 13), (11, 15), (17, 13), (27, 15)],
                    [(9, 27), (11, 21), (15, 17)], [(23, 27), (21, 21), (18, 18)]):
        for (x0, y0), (x1, y1) in zip(strecke, strecke[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(n + 1):
                x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
                B.punkt(x, y, hell if (x + y) % 3 else ast)
                if (x * 3 + y * 5) % 7 == 0:      # Dornen
                    seite = 1 if (x + y) % 2 else -1
                    if abs(y1 - y0) >= abs(x1 - x0):
                        B.punkt(x + seite, y - 1, dorn)
                    else:
                        B.punkt(x + 1, y + seite, dorn)
    for x, y in ((7, 9), (24, 11), (13, 24), (27, 21), (5, 20)):   # dunkle Beeren
        B.punkt(x, y, "#a02840")
        B.punkt(x, y - 1, "#d85068")
    return B.bild


def ruinenbogen(rnd):
    """3×1: verfallener Steinbogen mit Efeu."""
    B = Blatt(48, 46)

    def bogen(d):                 # linker Pfeiler und der Bogen, der über dem rechten Pfeiler abgebrochen ist
        d.pieslice((3, 2, 45, 44), 180, 318, fill=255)
        d.rectangle((3, 23, 13, 45), fill=255)
        d.ellipse((13, 12, 35, 34), fill=0)
        d.rectangle((14, 23, 47, 45), fill=0)
        d.polygon([(33, 16), (35, 11), (33, 9), (36, 5), (41, 5), (41, 12), (36, 18)], fill=0)   # gezackte Bruchkante
        d.rectangle((0, 0, 2, 45), fill=0)
        d.rectangle((40, 0, 47, 22), fill=0)

    drin = B.form(bogen, STEIN, rausch=0.6, block=(3, 3), saat=6)
    drin.update(B.vieleck([(35, 45), (35, 29), (37, 26), (39, 28), (41, 24), (44, 25), (45, 28), (45, 45)], STEIN, rausch=0.6, block=(3, 3), saat=2))
    fuge = STEIN[1]
    for y in (28, 34, 40):        # Lagerfugen der Pfeiler, versetzte Stoßfugen
        for x in list(range(4, 13)) + list(range(36, 45)):
            if (x, y) in drin and (x + 1, y) in drin and (x - 1, y) in drin:
                B.punkt(x, y, fuge)
    for y0, x in ((23, 8), (29, 6), (35, 9), (41, 7), (29, 39), (35, 41), (41, 38)):
        for y in range(y0, y0 + 5):
            if (x, y) in drin and (x, y + 1) in drin and B.px[x, y] != _rgb(UMRISS):
                B.punkt(x, y, fuge)
    for grad in range(195, 350, 22):   # Keilsteine
        for r in range(12, 21):
            x, y = round(24 + math.cos(math.radians(grad)) * r), round(23 + math.sin(math.radians(grad)) * r)
            if all(p in drin for p in ((x, y), (x + 1, y), (x - 1, y), (x, y - 1), (x, y + 1))):
                B.punkt(x, y, fuge)
    B.vieleck([(30, 41), (34, 41), (34, 45), (29, 45)], STEIN, saat=3, rausch=0.3)     # herabgefallene Steine
    B.vieleck([(18, 42), (22, 42), (23, 45), (17, 45)], STEIN, saat=4, rausch=0.3)
    efeu = FARBEN["linde"]
    _krone(B.px, 48, 46, [(6, 17, 4.6), (10, 11, 4.2), (4, 24, 3.4), (16, 6, 3.6), (22, 3.5, 2.8), (8, 31, 2.6), (42, 38, 3.2), (38, 43, 2.4)], efeu, 23)
    for x, y0, n in ((3, 27, 9), (6, 33, 7), (11, 15, 8), (13, 9, 6), (19, 9, 5), (44, 40, 3)):   # hängende Ranken
        for i in range(n):
            B.punkt(x + (1 if i % 4 == 3 else 0), y0 + i, efeu[3] if i % 2 else efeu[1])
    B.gras([(1, 44), (16, 45), (47, 44)])
    return B.bild


def kristall(rnd):
    """2×2: leuchtende Kristallstufe auf Fels."""
    B = Blatt(32, 36)
    B.form(lambda d: d.ellipse((1, 25, 30, 41), fill=255), STEIN, v=licht(1, 25, 30, 36), rausch=0.6, block=(2, 2))
    kristalle = set()
    for bx, by, tx, ty, w in ((9, 30, 4, 12, 3), (23, 30, 28, 9, 3), (16, 30, 17, 3, 4.5), (12, 32, 10, 21, 2.2), (21, 33, 23, 23, 2.2)):
        sl = (bx - w + (tx - bx) * 0.8, by + (ty - by) * 0.8)
        sr = (bx + w + (tx - bx) * 0.8, by + (ty - by) * 0.8)

        def v(x, y, bx=bx, by=by, tx=tx, ty=ty, w=w):
            d = (bx + (tx - bx) * (by - y) / (by - ty) - x) / w
            return 0.75 if d > 0.5 else 0.25 if d > 0 else -0.25 if d > -0.55 else -0.7

        kristalle |= set(B.vieleck([(bx - w, by), sl, (tx, ty), sr, (bx + w, by)], KRISTALL, v=v, rausch=0.0))
        B.punkt(tx, ty, KRISTALL[4])
    B.ellipse(6, 33, 4.5, 2.6, STEIN, saat=3, rausch=0.3)
    B.ellipse(27, 33.5, 4, 2.4, STEIN, saat=4, rausch=0.3)
    for x, y in ((15, 12), (14, 18), (7, 20), (26, 17), (16, 8)):     # Glanzlichter
        if (x, y) in kristalle:
            B.punkt(x, y, KRISTALL[4])
    for weit, alpha in ((1, 120), (2, 60)):                             # Lichtschein
        for x in range(32):
            for y in range(36):
                if B.px[x, y][3] == 0 and any((x + dx, y + dy) in kristalle for dx in range(-weit, weit + 1) for dy in range(-weit, weit + 1) if abs(dx) + abs(dy) <= weit):
                    B.px[x, y] = (150, 230, 250, alpha)
    return B.bild


def tropfstein(rnd):
    """2×2: Stalagmiten."""
    B = Blatt(32, 40)
    B.form(lambda d: d.ellipse((0, 33, 31, 44), fill=255), KALK, v=licht(0, 33, 31, 40), rausch=0.4)
    for cx, unten, spitze, halb, saat in ((7, 38, 17, 5, 2), (25, 38, 12, 5.5, 3), (16, 39, 2, 6.5, 1), (11, 39, 27, 3, 4), (21, 39, 29, 2.8, 5)):
        drin = {}
        for y in range(spitze, unten + 1):
            t = (y - spitze + 1) / (unten - spitze + 1)
            wulst = _streu(saat, y // 2, 7)
            w = halb * t ** 0.75 + (0.55 if wulst > 0.6 else 0)
            for x in range(math.ceil(cx - w), math.floor(cx + w) + 1):
                drin[(x, y)] = (cx - x) / max(1.5, w) * 0.85 + (0.25 if wulst > 0.6 and y % 2 == 0 else -0.2 if wulst < 0.25 else 0)
        toenen(B.px, {p: v for p, v in drin.items() if 0 <= p[0] < 32 and p[1] < 40}, KALK, saat=saat, rausch=0.35, block=(1, 2))
        B.punkt(cx, spitze, KALK[4])
    for x, y in ((14, 12), (5, 24), (23, 20)):     # nasser Glanz
        B.punkt(x, y, "#f8f0e8")
    return B.bild


class _Wahl:
    """»Zufall«, der immer das i-te Element wählt: so kommt jede Hutfarbe der Pilze genau einmal vor."""

    def __init__(self, i):
        self.i = i

    def choice(self, liste):
        return liste[self.i % len(liste)]


ORTE = {"uralt": uralt, "baumhoehle": baumhoehle, "wurzelhoehle": wurzelhoehle, "hohlstamm": hohlstamm, "hoehleneingang": hoehleneingang,
        "felsnadel": felsnadel, "steinkreis": steinkreis, "pilzring": pilzring, "quelle": quelle, "dickicht": dickicht,
        "ruinenbogen": ruinenbogen, "kristall": kristall, "tropfstein": tropfstein}
# zweite Variante in Nachtfarben, wo es nur eine andere Laubfarbe kostet
NACHTLAUB = {"uralt": "dunkel", "baumhoehle": "dunkel"}


# ── Sammeln ──
def kachelbilder():
    """Name → Liste von 16×16-Bildern (Reihenfolge und Wiederholungen wie im Maler)."""
    bogen = {"": Image.open(os.path.join(km.GFX, "Overworld.png")).convert("RGBA"), "hoehle": Image.open(os.path.join(km.GFX, "cave.png")).convert("RGBA")}

    def kachel(nr):
        b = bogen["hoehle" if nr >= km.HB else ""]
        nr %= km.HB
        x, y = (nr % km.SPALTEN) * T, (nr // km.SPALTEN) * T
        return b.crop((x, y, x + T, y + T))

    aus = {name: [kachel(nr) for nr in nummern] for name, nummern in BODEN.items()}
    erde = km.erdkacheln()
    aus["erde"] = [erde["kahl"][0], erde["kahl"][1], erde["kiesel"][0], erde["gras"][0]]
    sand = km.erdkacheln(km.SANDE)   # Wüste: dieselbe Auswahl in Sand
    aus["sand"] = [sand["kahl"][0], sand["kahl"][1], sand["kiesel"][0], sand["gras"][0]]
    for name, pal in (("strand", km.STRAND), ("schnee", km.SCHNEE), ("wolke", km.WOLKE)):   # Meer, Eis, Himmel
        k = km.erdkacheln(pal)
        aus[name] = [k["kahl"][0], k["kahl"][1], k["kiesel"][0], k["gras"][0]]
    return aus, kachel, bogen[""]


def spritebilder():
    """Name → Liste (Bild, fx, fy)."""
    _, kachel, bogen = kachelbilder()
    aus = {}

    def pflanze(bild):
        # Maler.pflanze: Bild mittig über dem Feld, Unterkante 1 px (im 16-px-Maß) über der Unterkante des Feldes
        assert bild.width % 2 == 0, bild.size
        return bild, bild.width // 2, bild.height + 1

    for art in BAUMARTEN:
        for groesse, n in VARIANTEN.items():
            aus[f"baum_{art}_{groesse}"] = [pflanze(pflanzen.baum(art, groesse, random.Random(f"{art}/{groesse}/{i}"))) for i in range(n)]
    aus["busch"] = [pflanze(pflanzen.busch(art, random.Random(f"busch/{i}"), schmuck)) for i, (art, schmuck) in enumerate((("linde", None), ("eiche", "#e83838"), ("linde", "#f0c040")))]
    aus["busch_dunkel"] = [pflanze(pflanzen.busch("dunkel", random.Random(f"busch_dunkel/{i}"))) for i in range(3)]
    farn = pflanzen.farn(random.Random(0), True)          # in den Karten nur der dunkle Farn; zweite Variante gespiegelt
    aus["farn"] = [(f, f.width // 2, f.height) for f in (farn, farn.transpose(Image.FLIP_LEFT_RIGHT))]
    aus["pilz"] = [(p, p.width // 2, p.height) for p in (pflanzen.pilz(_Wahl(i)) for i in range(3))]
    aus["pilz_leuchtend"] = [(p, p.width // 2, p.height) for p in (pflanzen.pilz(_Wahl(i), True) for i in range(3))]
    aus["fels"] = [(kachel(nr), T // 2, T) for nr in FINDLINGE]
    for name in ("stumpf", "grab", "grab2"):               # Ausschnitte aus dem Tileset, Grundriss 2×2
        x, y, w, h = km.OBJEKTE[name][0]
        aus[name] = [(bogen.crop((x, y, x + w, y + h)), w // 2, h)]
    for name, male in ORTE.items():
        bilder = [male(random.Random(f"ort/{name}"))]
        if name in NACHTLAUB:
            bilder.append(male(random.Random(f"ort/{name}"), NACHTLAUB[name]))
        aus[name] = [(b, b.width // 2, b.height) for b in bilder]
    return aus


def packen(kacheln, sprites):
    """Kacheln oben im 16er-Raster, darunter die Sprites in Regalen (nach Höhe sortiert, 1 px Abstand). Gleiche Bilder nur einmal."""
    plaetze, rechtecke = {}, []      # Bildinhalt → (x, y); (Bild, x, y)

    def schluessel(b):
        return b.size, b.tobytes()

    kjson, x, y = {}, 0, 0
    for name, bilder in kacheln.items():
        kjson[name] = []
        for b in bilder:
            k = schluessel(b)
            if k not in plaetze:
                if x + T > BREITE:
                    x, y = 0, y + T
                plaetze[k] = (x, y)
                rechtecke.append((b, x, y))
                x += T
            kjson[name].append(list(plaetze[k]))
    einzeln = {}
    for name, varianten in sprites.items():
        for b, _, _ in varianten:
            einzeln.setdefault(schluessel(b), b)
    x, y, zeile = 0, y + T + 1, 0
    for k, b in sorted(einzeln.items(), key=lambda e: (-e[1].height, -e[1].width, e[0][1])):
        if x + b.width > BREITE:
            x, y, zeile = 0, y + zeile + 1, 0
        plaetze[k] = (x, y)
        rechtecke.append((b, x, y))
        x += b.width + 1
        zeile = max(zeile, b.height)
    hoehe = -(-(y + zeile) // T) * T
    assert BREITE <= 2048 and hoehe <= 2048, (BREITE, hoehe)
    atlas = Image.new("RGBA", (BREITE, hoehe), (0, 0, 0, 0))
    for b, x, y in rechtecke:
        atlas.paste(b, (x, y))
    sjson = {name: [{"x": plaetze[schluessel(b)][0], "y": plaetze[schluessel(b)][1], "w": b.width, "h": b.height, "fx": fx, "fy": fy}
                    for b, fx, fy in varianten] for name, varianten in sprites.items()}
    return atlas, kjson, sjson


def schreibe_json(pfad, kjson, sjson):
    """Eine Zeile je Name, damit Änderungen im Diff lesbar bleiben."""
    kurz = lambda wert: json.dumps(wert, separators=(",", ":"))
    zeilen = ['{', ' "kachel": %d,' % T, ' "kacheln": {']
    zeilen += ["  %s: %s%s" % (json.dumps(n), kurz(v), "," if i < len(kjson) - 1 else "") for i, (n, v) in enumerate(kjson.items())]
    zeilen += [' },', ' "sprites": {']
    zeilen += ["  %s: %s%s" % (json.dumps(n), kurz(v), "," if i < len(sjson) - 1 else "") for i, (n, v) in enumerate(sjson.items())]
    zeilen += [' }', '}']
    with open(pfad, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(zeilen) + "\n")


def uebersicht(pfad, kacheln, sprites, mal=3, breite=1500):
    """Alle Kacheln und Sprites vergrößert auf Gras, mit Namen und Fußpunkt (roter Punkt)."""
    gras = Image.open(os.path.join(km.GFX, "Overworld.png")).convert("RGBA").crop((0, 0, T, T))
    bloecke = []
    for name, bilder in kacheln.items():
        einmal = []
        for b in bilder:
            if all(b.tobytes() != e.tobytes() for e in einmal):
                einmal.append(b)
        block = Image.new("RGBA", (len(einmal) * T, T), (0, 0, 0, 0))
        for i, b in enumerate(einmal):
            block.paste(b, (i * T, 0))
        bloecke.append((name, block, None))
    for name, varianten in sprites.items():
        block = Image.new("RGBA", (sum(b.width + 3 for b, _, _ in varianten), max(b.height for b, _, _ in varianten) + 2), (0, 0, 0, 0))
        x, fuss = 0, []
        for b, fx, fy in varianten:
            y = block.height - 2 - b.height
            block.alpha_composite(b, (x, y))
            fuss.append((x + fx, y + fy))
            x += b.width + 3
        bloecke.append((name, block, fuss))
    setz, x, y, zeile = [], 8, 8, 0
    for name, block, fuss in bloecke:
        w = max(block.width * mal, len(name) * 6 + 4) + 14
        if x + w > breite:
            x, y, zeile = 8, y + zeile + 22, 0
        setz.append((name, block, fuss, x, y))
        x += w
        zeile = max(zeile, block.height * mal)
    blatt = Image.new("RGBA", (breite, y + zeile + 24), (0, 0, 0, 255))
    for yy in range(0, blatt.height, T * mal):
        for xx in range(0, breite, T * mal):
            blatt.paste(gras.resize((T * mal, T * mal), Image.NEAREST), (xx, yy))
    d = ImageDraw.Draw(blatt)
    reihen = {}
    for name, block, fuss, x, y in setz:
        reihen[y] = max(reihen.get(y, 0), block.height * mal)
    for name, block, fuss, x, y in setz:
        gross = block.resize((block.width * mal, block.height * mal), Image.NEAREST)
        oben = y + reihen[y] - gross.height
        blatt.alpha_composite(gross, (x, oben))
        for fx, fy in fuss or []:
            d.rectangle((x + fx * mal - 1, oben + fy * mal - 2, x + fx * mal + 1, oben + fy * mal), fill=(255, 40, 40, 255))
        d.rectangle((x - 1, y + reihen[y] + 5, x + len(name) * 6 + 2, y + reihen[y] + 17), fill=(20, 40, 24, 255))
        d.text((x + 1, y + reihen[y] + 5), name, fill=(255, 255, 255, 255))
    blatt.convert("RGB").save(pfad)
    print(pfad, blatt.size)


def main():
    kacheln, _, _ = kachelbilder()
    sprites = spritebilder()
    atlas, kjson, sjson = packen(kacheln, sprites)
    ziel = os.path.join(km.ZIEL, "atlas.png")
    atlas.save(ziel, optimize=True)
    schreibe_json(os.path.join(km.KARTEN, "atlas.json"), kjson, sjson)
    print("atlas.png", atlas.size, os.path.getsize(ziel) // 1024, "KB,", sum(len(v) for v in kjson.values()), "Kacheln,",
          len(sjson), "Sprites,", sum(len(v) for v in sjson.values()), "Varianten")
    if len(sys.argv) > 1:
        uebersicht(sys.argv[1], kacheln, sprites)


if __name__ == "__main__":
    main()
