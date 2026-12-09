"""Raster der Regionen »Moor und Marsch« und »Gebirge« → frontend/src/lib/bestiarium/karten/<region>.json

  moor       Westen Marsch: viele Tümpel »~«, Bohlenstege »b« darüber, Nebel (karte_malen.py).
             Osten Heide und Steinkreise: offene Heide mit Blumen, zwei Steinkreise aus »O«, Hügelgrab.
  mountains  Westen Hänge und Pässe: Serpentinen zwischen Felsrippen »V«, Hirtenhütte.
             Osten Gipfel: Felsboden »u« zwischen großen Felsmassen, Schneeschimmer (karte_malen.py).

Zeichen und Raster-Hilfen wie in waldarten_raster.py / burg_friedhof_raster.py.
Aufruf: python scripts/bestiarium/moor_gebirge_raster.py moor|mountains
"""
import json
import math
import os
import sys

from burg_friedhof_raster import rand, streuen
from gewaesser_raster import ellipse
from waldarten_raster import Raster


def speichern(r, region, start, gebiete, fels_ab=None):
    n = r.zuwachsen(start)
    if fels_ab is not None:  # im Felsland wächst Unerreichbares zu Fels statt zu Wald
        for y in range(r.H):
            for x in range(fels_ab, r.B):
                if r.g[y][x] == "T":
                    r.g[y][x] = "V"
    raster = ["".join(z) for z in r.g]
    ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", f"{region}.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"breite": r.B, "hoehe": r.H, "raster": raster, "gebiete": gebiete, "objekte": r.objekte,
                   "start": list(start), "bild": f"/bestiarium/karten/{region}.png"}, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"{region}: begehbar {n} Felder, {len(r.objekte)} Objekte")


def moor():
    r = Raster(52, 36, 71, lambda x: ".")
    schnitt = 26
    for y in range(r.H):  # dunkler Marschboden, ausgefranster Rand zur Heide
        schnitt = max(23, min(28, schnitt + r.rnd.choice((-1, 0, 1))))
        for x in range(schnitt):
            r.g[y][x] = ":"
    rand(r)
    # Marsch: viele unregelmäßige Tümpel, einige mit Seerosen
    for _ in range(26):
        cx, cy = r.rnd.randrange(3, 25), r.rnd.randrange(3, r.H - 3)
        ellipse(r, cx, cy, r.rnd.randint(1, 3), r.rnd.randint(1, 2), "~")
    for y in range(r.H):
        for x in range(26):
            if r.g[y][x] == "~" and r.rnd.random() < 0.08:
                r.g[y][x] = "l"
    # Bohlenwege durch die Marsch (über Wasser »b«), Pfade in die Heide
    r.weg([(1, 18), (26, 18)])
    r.weg([(8, 18), (8, 6), (18, 6)])
    r.weg([(14, 18), (14, 30), (22, 30)])
    r.weg([(26, 18), (48, 18)])
    r.weg([(36, 18), (36, 9)])
    r.weg([(40, 18), (40, 27)])
    # Heide: zwei Steinkreise mit Lücken, ein Hügelgrab (Fels) im Kreis
    for cx, cy, rx, ry in [(36, 8, 4, 3), (41, 27, 4, 3)]:
        for i in range(12):
            if i % 4 == 3:
                continue
            a = i * 2 * math.pi / 12
            r.setze(cx + round(rx * math.cos(a)), cy + round(ry * math.sin(a)), "O")
    r.objekt("fels", 35, 7)
    r.objekt("fels", 40, 26)
    r.objekt("hof", 44, 3)
    streuen(r, 1, 25, 1, r.H - 2, "T", 0.05, auf=":")
    streuen(r, 27, r.B - 2, 1, r.H - 2, "*", 0.10)
    streuen(r, 27, r.B - 2, 1, r.H - 2, "T", 0.03)
    streuen(r, 27, r.B - 2, 1, r.H - 2, "O", 0.012)
    r.runde_baeume(4, 27)
    speichern(r, "moor", (2, 18), {"marsh": [1, 1, 25, r.H - 2], "moorland": [26, 1, r.B - 2, r.H - 2]})


def gebirge():
    r = Raster(52, 36, 83, lambda x: "." if x < 26 else "u")
    rand(r)
    for y in range(r.H):
        for x in range(r.B):
            if r.g[y][x] == "T" and x >= 26:
                r.g[y][x] = "V"
    # Hänge: Felsrippen von oben und unten, dazwischen Serpentinen
    for x0, oben in [(6, True), (12, False), (18, True), (23, False)]:
        for y in range(1, 24) if oben else range(12, r.H - 1):
            for dx in (0, 1):
                if r.rnd.random() < 0.9:
                    r.setze(x0 + dx, y, "V")
    # Gipfel: große Felsmassen
    for cx, cy, rx, ry in [(33, 6, 5, 4), (46, 9, 4, 6), (36, 27, 6, 5), (47, 28, 3, 4), (40, 17, 2, 2)]:
        ellipse(r, cx, cy, rx, ry, "V")
    r.weg([(1, 18), (4, 18), (4, 28), (10, 28), (10, 8), (16, 8), (16, 28), (21, 28), (21, 8), (26, 8)])
    r.weg([(26, 8), (26, 17), (50, 17)])
    r.weg([(26, 17), (26, 32), (42, 32)])
    r.weg([(42, 17), (42, 13)])
    for y in range(r.H):  # Pfade im Felsland bleiben Felsboden
        for x in range(26, r.B):
            if r.g[y][x] == ",":
                r.g[y][x] = "u"
    r.objekt("haus", 1, 3)
    r.objekt("fels", 30, 13)
    r.objekt("fels", 44, 22)
    streuen(r, 1, 25, 1, r.H - 2, "T", 0.06)
    streuen(r, 1, 25, 1, r.H - 2, "*", 0.03)
    streuen(r, 1, 25, 1, r.H - 2, "O", 0.03)
    streuen(r, 27, r.B - 2, 1, r.H - 2, "V", 0.05, auf="u")
    speichern(r, "mountains", (2, 18), {"slopes": [1, 1, 25, r.H - 2], "peaks": [26, 1, r.B - 2, r.H - 2]}, fels_ab=26)


if __name__ == "__main__":
    {"moor": moor, "mountains": gebirge}[sys.argv[1]]()
