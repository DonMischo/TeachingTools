"""Raster der Region »Flüsse und Seen« → frontend/src/lib/bestiarium/karten/waters.json

  Westen  Flüsse und Teiche: ein mäandernder Fluss mit Brücken, Teiche mit Seerosen »l«, Wassermühle
  Osten   Tiefe Seen: großer See mit Inseln, Steg »b« vom Ufer zur Hauptinsel, Fischerhütte

Zeichen und Raster-Hilfen wie in waldarten_raster.py / burg_friedhof_raster.py.
Aufruf: python scripts/bestiarium/gewaesser_raster.py
"""
import math
import os
import json

from burg_friedhof_raster import rand, streuen
from waldarten_raster import GROESSE, Raster

GROESSE.update({"muehle": (3, 4, "M"), "hof": (5, 4, "S")})


def ellipse(r, cx, cy, rx, ry, z, nur=None):
    for y in range(max(1, cy - ry), min(r.H - 1, cy + ry + 1)):
        for x in range(max(1, cx - rx), min(r.B - 1, cx + rx + 1)):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and (nur is None or r.g[y][x] in nur):
                r.g[y][x] = z


def main():
    r = Raster(52, 36, 61, lambda x: ".")
    rand(r)
    # Fluss von Nord nach Süd, drei Felder breit
    fluss = {}
    for y in range(1, r.H - 1):
        x = 15 + round(3 * math.sin(y / 4))
        fluss[y] = x
        for dx in (-1, 0, 1):
            r.g[y][x + dx] = "~"
    # Teiche im Westen, mit Seerosen
    for cx, cy, rx, ry in [(6, 7, 3, 2), (7, 28, 4, 3), (23, 30, 3, 2), (23, 6, 2, 2)]:
        ellipse(r, cx, cy, rx, ry, "~")
        ellipse(r, cx, cy, rx - 1, max(1, ry - 1), "l")
    for y in range(r.H):
        for x in range(r.B):
            if r.g[y][x] == "l" and r.rnd.random() < 0.6:
                r.g[y][x] = "~"
    # Großer See im Osten mit Inseln
    ellipse(r, 39, 18, 10, 13, "~")
    ellipse(r, 37, 13, 3, 3, ".", nur="~")
    ellipse(r, 43, 25, 2, 2, ".", nur="~")
    # Steg vom Westufer zur Hauptinsel, Uferweg
    for x in range(29, 35):
        if r.g[13][x] == "~":
            r.g[13][x] = "b"
            r.frei.add((x, 13))
    # Wege und Brücken
    r.weg([(1, 18), (28, 18)])
    r.weg([(26, 18), (26, 13), (29, 13)])
    r.weg([(26, 18), (26, 33), (48, 33)])
    r.weg([(9, 18), (9, 11)])
    r.weg([(9, 18), (9, 24)])
    r.weg([(15, 18), (20, 18)])
    r.weg([(20, 18), (20, 9), (23, 9)])
    # Mühle am Fluss, Fischerhütte am See
    r.objekt("muehle", fluss[22] + 2, 21)
    r.objekt("hof", 44, 2)
    for x, y in [(36, 12)]:
        r.objekt("baum", x, y)
    streuen(r, 1, r.B - 2, 1, r.H - 2, "T", 0.07)
    streuen(r, 1, r.B - 2, 1, r.H - 2, "*", 0.04)
    streuen(r, 1, r.B - 2, 1, r.H - 2, "O", 0.015)
    r.runde_baeume(8)
    # Zuletzt, damit die Streuung von Bäumen sie nicht wieder zuwächst:
    # Die Mühle steht am Wasser, ihre Tür (unter dem Grundriss) läge sonst im Fluss: ein kurzer Steg führt vor die Tür und ans Ufer
    mx = fluss[22] + 2
    for sx, sy in ((mx + 1, 25), (mx + 1, 26), (mx + 2, 26)):
        r.setze(sx, sy, "b")
    # Die Tür der Hütte (unter dem Grundriss) läge im Wald: ein Pfad führt vor die Tür und an die Westseite zum Ufer
    for px, py in ((46, 6), (45, 6), (44, 6), (43, 6), (43, 5)):
        r.setze(px, py, ".")
    start = (2, 18)
    n = r.zuwachsen(start)
    gebiete = {"rivers": [1, 1, 27, r.H - 2], "lakes": [28, 1, r.B - 2, r.H - 2]}
    raster = ["".join(z) for z in r.g]
    ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "waters.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"breite": r.B, "hoehe": r.H, "raster": raster, "gebiete": gebiete, "objekte": r.objekte,
                   "start": list(start), "bild": "/bestiarium/karten/waters.png"}, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"waters: begehbar {n} Felder, {len(r.objekte)} Objekte")


if __name__ == "__main__":
    main()
