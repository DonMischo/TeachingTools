"""Raster der kleinen Waldregionen → frontend/src/lib/bestiarium/karten/<region>.json

  mythic_forest  Mythischer Wald: Feenhügel (Blumen- und Steinringe) im Westen, heilige Haine
                 (Ringe aus runden Bäumen um Altarstein und Quelle) im Osten. Hell, viele Blumen.
  dark_forest    Finsterwald: Nebelwald im Westen, tiefes Dickicht im Osten, enge Wege,
                 verlassene Hütte. karte_malen.py dunkelt alles ab und legt Nebel über den Westen.

Zeichen wie in wald_raster.py. Unerreichbares wächst am Ende zu.
Aufruf: python scripts/bestiarium/waldarten_raster.py mythic_forest|dark_forest
"""
import json
import math
import os
import random
import sys
from collections import deque

BODEN = ".:,b*sxyu"  # begehbar (s Pflaster, x/y Knochen, u Höhlenboden)
GROESSE = {"haus": (5, 4, "H"), "hof": (5, 4, "S"), "baum": (2, 2, "R"), "stumpf": (2, 2, "U"), "fels": (2, 2, "F"), "stamm": (3, 1, "L")}


class Raster:
    def __init__(self, b, h, seed, boden):
        self.B, self.H = b, h
        self.rnd = random.Random(seed)
        self.g = [[boden(x) for x in range(b)] for _ in range(h)]
        self.boden = boden
        self.objekte = []
        self.frei = set()

    def setze(self, x, y, z):
        if 0 < x < self.B - 1 and 0 < y < self.H - 1:
            self.g[y][x] = z

    def lichtung(self, cx, cy, rx, ry):
        for y in range(max(1, cy - ry), min(self.H - 1, cy + ry + 1)):
            for x in range(max(1, cx - rx), min(self.B - 1, cx + rx + 1)):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                    self.frei.add((x, y))

    def baeume(self, dichte):
        """Waldrand und Bäume außerhalb der Lichtungen; `dichte(x)` je Spalte."""
        for y in range(self.H):
            for x in range(self.B):
                rand = min(x, y, self.B - 1 - x, self.H - 1 - y)
                if rand == 0 or (rand == 1 and self.rnd.random() < 0.8) or (rand == 2 and self.rnd.random() < 0.3):
                    self.g[y][x] = "T"
                elif (x, y) not in self.frei and self.rnd.random() < dichte(x):
                    self.g[y][x] = "T"

    def dickicht(self, n, x0, x1):
        for _ in range(n):
            cx, cy = self.rnd.randrange(x0, x1), self.rnd.randrange(3, self.H - 3)
            for y in range(cy - 2, cy + 3):
                for x in range(cx - 3, cx + 4):
                    if 1 <= x < self.B - 1 and 1 <= y < self.H - 1 and (x, y) not in self.frei and self.rnd.random() < 0.75:
                        self.g[y][x] = "D"

    def objekt(self, art, x, y):
        w, h, z = GROESSE[art]
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.g[yy][xx] = z
                self.frei.add((xx, yy))
        self.objekte.append({"art": art, "x": x, "y": y})

    def weg(self, punkte):
        for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                self.frei.add((x, y0))
                self.g[y0][x] = "b" if self.g[y0][x] == "~" else ","
            for y in range(min(y0, y1), max(y0, y1) + 1):
                self.frei.add((x1, y))
                self.g[y][x1] = "b" if self.g[y][x1] == "~" else ","

    def ring(self, cx, cy, rx, ry, n, z):
        for i in range(n):
            a = i * 2 * math.pi / n
            x, y = cx + round(rx * math.cos(a)), cy + round(ry * math.sin(a))
            self.setze(x, y, z)
            self.frei.add((x, y))

    def runde_baeume(self, anzahl, x0=2, x1=None):
        x1 = x1 or self.B - 3
        gesetzt = 0
        for _ in range(400):
            if gesetzt >= anzahl:
                break
            x, y = self.rnd.randrange(x0, x1), self.rnd.randrange(2, self.H - 3)
            felder = [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)]
            umgebung = [(x + dx, y + dy) for dx in range(-1, 3) for dy in range(-1, 3)]
            if all(self.g[b][a] in ".:" and (a, b) not in self.frei for a, b in felder) and \
                    all(self.g[b][a] not in "RHSUOFL,b~" for a, b in umgebung):
                self.objekt("baum", x, y)
                gesetzt += 1

    def zuwachsen(self, start):
        gesehen = {start}
        q = deque([start])
        while q:
            x, y = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if 0 <= n[0] < self.B and 0 <= n[1] < self.H and n not in gesehen and self.g[n[1]][n[0]] in BODEN:
                    gesehen.add(n)
                    q.append(n)
        for y in range(self.H):
            for x in range(self.B):
                if self.g[y][x] in BODEN and (x, y) not in gesehen:
                    self.g[y][x] = "T"
        return len(gesehen)


def mythisch():
    r = Raster(44, 32, 23, lambda x: ".")
    # Feenhügel (Westen): Lichtungen mit Blumenring und Steinen; heilige Haine (Osten): Baumringe
    for cx, cy in [(9, 8), (8, 23), (19, 15)]:
        r.lichtung(cx, cy, 5, 4)
    for cx, cy in [(32, 9), (33, 23)]:
        r.lichtung(cx, cy, 7, 6)
    r.lichtung(3, 15, 3, 3)
    r.baeume(lambda x: 0.12 if x < 24 else 0.17)
    r.weg([(1, 15), (40, 15)])
    r.weg([(9, 15), (9, 11)])
    r.weg([(8, 15), (8, 20)])
    r.weg([(32, 15), (32, 13)])
    r.weg([(33, 15), (33, 18)])
    # Feenringe: Steinkreis mit Blumen innen
    for cx, cy in [(9, 7), (8, 24), (19, 12)]:
        r.ring(cx, cy, 3, 2, 10, "O")
        for dy in (-1, 0, 1):
            for dx in (-2, -1, 0, 1, 2):
                r.setze(cx + dx, cy + dy, "*")
    # Haine: runde Bäume im Ring um Altarstein bzw. Quelle
    for i in range(6):
        a = i * math.pi / 3
        r.objekt("baum", 32 + round(5 * math.cos(a)) - 1, 8 + round(3.5 * math.sin(a)) - 1)
    r.objekt("fels", 31, 7)
    for i in range(6):
        a = i * math.pi / 3 + math.pi / 6
        r.objekt("baum", 33 + round(5.5 * math.cos(a)) - 1, 24 + round(3.5 * math.sin(a)) - 1)
    for y in (23, 24):
        for x in (32, 33, 34):
            r.setze(x, y, "~")
    r.runde_baeume(10)
    for y in range(r.H):
        for x in range(r.B):
            if r.g[y][x] == "." and (x, y) not in r.frei and r.rnd.random() < 0.09:
                r.g[y][x] = "*"
    start = (2, 15)
    n = r.zuwachsen(start)
    gebiete = {"fairy_mounds": [1, 1, 23, r.H - 2], "sacred_groves": [24, 1, r.B - 2, r.H - 2]}
    return r, start, gebiete, n


def finster():
    r = Raster(44, 32, 31, lambda x: ":")
    for cx, cy, rx, ry in [(3, 16, 3, 3), (11, 7, 5, 4), (12, 24, 5, 4), (24, 16, 4, 3), (35, 8, 5, 4), (35, 24, 5, 4)]:
        r.lichtung(cx, cy, rx, ry)
    r.baeume(lambda x: 0.22 if x < 22 else 0.28)
    r.dickicht(7, 24, r.B - 3)
    # enge, verwinkelte Wege
    r.weg([(1, 16), (6, 16), (6, 13), (14, 13), (14, 17), (24, 17), (24, 12), (30, 12), (30, 16), (40, 16)])
    r.weg([(11, 13), (11, 10)])
    r.weg([(14, 17), (14, 21)])
    r.weg([(30, 12), (34, 12), (34, 10)])
    r.weg([(30, 16), (30, 22), (34, 22)])
    r.objekt("hof", 9, 4)  # verlassene Hütte
    for x, y in [(15, 25), (7, 22)]:
        r.objekt("stumpf", x, y)
    for x, y in [(19, 8), (27, 26), (38, 5)]:
        if all(r.g[y][x + i] in ".:" for i in range(3)):
            r.objekt("stamm", x, y)
    r.objekt("fels", 36, 24)
    r.ring(36, 25, 4, 3, 10, "O")
    r.runde_baeume(12)
    start = (2, 16)
    n = r.zuwachsen(start)
    gebiete = {"mist": [1, 1, 21, r.H - 2], "deep": [22, 1, r.B - 2, r.H - 2]}
    return r, start, gebiete, n


def main(region):
    r, start, gebiete, n = {"mythic_forest": mythisch, "dark_forest": finster}[region]()
    raster = ["".join(z) for z in r.g]
    ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", f"{region}.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"breite": r.B, "hoehe": r.H, "raster": raster, "gebiete": gebiete, "objekte": r.objekte,
                   "start": list(start), "bild": f"/bestiarium/karten/{region}.png"}, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"{region}: begehbar {n} Felder, {len(r.objekte)} Objekte")


if __name__ == "__main__":
    main(sys.argv[1])
