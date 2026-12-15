"""Raster für Burgen und Friedhöfe → frontend/src/lib/bestiarium/karten/<region>.json

  castle     Westen alte Ruinen (Mauerreste »%«, Steine, Knochen), Mitte die Burg mit Rittersaal
             und Hof (Pflaster »s«, Mauern »#«), Osten die Vorburg mit Türmen und Zinnen.
  graveyard  Westen Friedhöfe (Zaun, Grabsteinreihen, Gruft) und Hügelgräber, Mitte nächtliche
             Wege mit Kreuzung, Osten die Unterwelt (Höhlenboden »u«, Fels »V«, Statuen).

Zeichen und Raster-Hilfen wie in waldarten_raster.py.
Aufruf: python scripts/bestiarium/burg_friedhof_raster.py castle|graveyard
"""
import json
import os
import sys

from waldarten_raster import GROESSE, Raster

GROESSE.update({"turm": (3, 4, "Y"), "fass": (1, 1, "X"), "kiste": (1, 1, "X"), "grab": (2, 2, "G"),
                "grab2": (2, 2, "G"), "gruft": (2, 2, "K"), "falltuer": (2, 2, "K"), "statue": (1, 1, "X"),
                "statue2": (1, 1, "X"), "brunnen": (3, 2, "w"), "haus": (5, 4, "H")})


def rand(r, baum=0.8):
    for y in range(r.H):
        for x in range(r.B):
            d = min(x, y, r.B - 1 - x, r.H - 1 - y)
            if d == 0 or (d == 1 and r.rnd.random() < baum):
                r.g[y][x] = "T"


def rechteck(r, x0, y0, x1, y1, z, fuellen=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if x in (x0, x1) or y in (y0, y1):
                r.g[y][x] = z
            elif fuellen:
                r.g[y][x] = fuellen


def oeffnen(r, zellen, z):
    for x, y in zellen:
        r.g[y][x] = z
        r.frei.add((x, y))


def streuen(r, x0, x1, y0, y1, z, p, auf=".", ueberall=False):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if r.g[y][x] == auf and (ueberall or (x, y) not in r.frei) and r.rnd.random() < p:
                r.g[y][x] = z


def burg():
    r = Raster(48, 34, 41, lambda x: ".")
    rand(r)
    # Alte Ruinen im Westen: Mauerreste als kurze Winkel, Steine, Knochen, ein paar Bäume
    for x, y, lx, ly in [(4, 4, 5, 3), (10, 8, 3, 4), (3, 24, 4, 4), (9, 27, 5, 2), (11, 20, 3, 3), (5, 11, 3, 2)]:
        for i in range(lx):
            if r.rnd.random() < 0.8:
                r.setze(x + i, y, "%")
        for j in range(ly):
            if r.rnd.random() < 0.8:
                r.setze(x, y + j, "%")
    streuen(r, 1, 15, 1, r.H - 2, "T", 0.07)
    streuen(r, 1, 15, 1, r.H - 2, "O", 0.03)
    streuen(r, 1, 15, 1, r.H - 2, "x", 0.025)
    # Burg: Außenmauer, Rittersaal im Norden, Hof mit Brunnen
    rechteck(r, 16, 5, 33, 28, "#", "s")
    rechteck(r, 19, 7, 30, 13, "#", "s")
    oeffnen(r, [(24, 13), (25, 13)], "s")
    oeffnen(r, [(16, y) for y in (16, 17, 18)], "s")
    oeffnen(r, [(33, y) for y in (16, 17, 18)], "s")
    r.objekt("brunnen", 23, 20)
    for x, y in [(17, 6), (18, 6), (32, 6), (17, 27), (31, 27), (32, 27), (17, 24)]:
        r.objekt("fass" if (x + y) % 2 else "kiste", x, y)
    for x, y in [(20, 8), (29, 8)]:
        r.objekt("statue", x, y)
    # Vorburg im Osten: Mauerring, Türme an den Ecken und in der Mitte, Wiese mit Pflasterwegen
    rechteck(r, 33, 3, 46, 30, "#", ".")
    oeffnen(r, [(33, y) for y in (16, 17, 18)], "s")
    for x, y in [(33, 2), (44, 2), (33, 27), (44, 27), (44, 15)]:
        r.objekt("turm", x, y)
    for y in range(6, 27):
        oeffnen(r, [(39, y)], "s")
    for x in range(34, 44):
        oeffnen(r, [(x, 17)], "s")
    streuen(r, 34, 45, 4, 29, "O", 0.03)
    streuen(r, 34, 45, 4, 29, "x", 0.02)
    # Weg vom Wegweiser zum Tor
    r.weg([(1, 17), (16, 17)])
    r.weg([(6, 17), (6, 9)])
    r.weg([(9, 17), (9, 25)])
    r.runde_baeume(5, 2, 14)
    # Mehrere Wege in jedes Gebiet (nach dem Streuen, damit der Rest der Karte gleich bleibt):
    # Burg mit Toren im Norden und Süden, Vorburg mit Toren nach Norden (Weg zum Pass), Süden (Weg zum Friedhof) und Osten (ins Umland)
    oeffnen(r, [(24, 5), (25, 5), (24, 28), (25, 28)], "s")
    oeffnen(r, [(39, 3), (39, 30), (46, 12), (46, 13)], "s")
    r.weg([(32, 1), (39, 1), (39, 2)])
    oeffnen(r, [(47, 12), (47, 13)], ",")
    start = (2, 17)
    n = r.zuwachsen(start)
    gebiete = {"ruins": [1, 1, 15, r.H - 2], "halls": [16, 1, 32, r.H - 2], "towers": [33, 1, r.B - 2, r.H - 2]}
    return r, start, gebiete, n


def friedhof():
    r = Raster(54, 38, 53, lambda x: ":")
    rand(r)
    # Friedhof im Nordwesten: Zaun, Kapelle, Grabsteinreihen, Gruft
    rechteck(r, 3, 3, 20, 16, "|")
    oeffnen(r, [(11, 16), (12, 16)], ",")
    r.objekt("haus", 9, 4)
    for gy in (9, 12):
        for gx in range(5, 19, 3):
            if not (10 <= gx <= 13):
                r.objekt("grab" if (gx + gy) % 2 else "grab2", gx, gy)
    r.objekt("gruft", 16, 5)
    # zweiter Friedhof im Südwesten
    rechteck(r, 3, 23, 14, 34, "|")
    oeffnen(r, [(8, 23), (9, 23)], ",")
    for gy in (25, 28, 31):
        for gx in (5, 11):
            r.objekt("grab2" if gy % 2 else "grab", gx, gy)
    # Hügelgräber: Steinringe um einen Findling
    for cx, cy in [(18, 27), (18, 33)]:
        r.ring(cx, cy, 3, 3, 6, "O")
        r.objekt("fels", cx - 1, cy - 1)
    streuen(r, 1, 20, 1, r.H - 2, "T", 0.05, auf=":")
    # Nächtliche Wege: Kreuzung in der Mitte, alte Bäume, Steine, Knochen
    streuen(r, 21, 36, 1, r.H - 2, "T", 0.12, auf=":")
    streuen(r, 21, 36, 1, r.H - 2, "O", 0.03, auf=":")
    streuen(r, 21, 36, 1, r.H - 2, "x", 0.02, auf=":")
    r.runde_baeume(6, 22, 35)
    # Schwelle zur Unterwelt im Osten: Höhle aus Fels mit ausgewaschenen Kammern
    for y in range(1, r.H - 1):
        for x in range(37, r.B - 1):
            r.g[y][x] = "V"
    for cx, cy, rx, ry in [(42, 8, 4, 4), (48, 12, 4, 5), (43, 19, 5, 3), (47, 27, 5, 5), (41, 30, 3, 4)]:
        r.lichtung(cx, cy, rx, ry)
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                if 37 < x < r.B - 2 and 1 < y < r.H - 2 and ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.1:
                    r.g[y][x] = "u"
    for a, b in [((42, 8), (48, 12)), ((48, 12), (43, 19)), ((43, 19), (47, 27)), ((47, 27), (41, 30))]:
        for x in range(min(a[0], b[0]), max(a[0], b[0]) + 1):
            r.g[a[1]][x] = "u"
        for y in range(min(a[1], b[1]), max(a[1], b[1]) + 1):
            r.g[y][b[0]] = "u"
    streuen(r, 38, r.B - 2, 1, r.H - 2, "y", 0.05, auf="u", ueberall=True)
    for x, y in [(40, 6), (45, 6), (51, 10), (40, 17), (51, 25), (44, 30)]:
        if r.g[y][x] == "u":
            r.objekt("statue" if x % 2 else "statue2", x, y)
    # Wege: Hauptweg West–Ost bis zum Höhleneingang, Nord–Süd-Weg kreuzt in der Mitte
    r.weg([(1, 19), (38, 19)])
    oeffnen(r, [(38, 19), (39, 19)], "u")
    r.objekt("falltuer", 35, 16)
    r.weg([(28, 2), (28, 35)])
    r.weg([(11, 19), (11, 17)])
    r.weg([(8, 19), (8, 22)])
    r.weg([(28, 8), (33, 8)])
    r.weg([(28, 30), (22, 30)])
    start = (2, 19)
    n = r.zuwachsen(start)
    # Ritualkreis in der nördlichen Kammer (3 × 3 Felder, begehbar: auf den Boden gemalt): Er öffnet den Weg in die Unterwelt
    r.objekte.append({"art": "ritualkreis", "x": 41, "y": 7})
    gebiete = {"graves": [1, 1, 20, r.H - 2], "roads": [21, 1, 36, r.H - 2], "schwelle": [37, 1, r.B - 2, r.H - 2]}
    return r, start, gebiete, n


def main(region):
    r, start, gebiete, n = {"castle": burg, "graveyard": friedhof}[region]()
    raster = ["".join(z) for z in r.g]
    ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", f"{region}.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"breite": r.B, "hoehe": r.H, "raster": raster, "gebiete": gebiete, "objekte": r.objekte,
                   "start": list(start), "bild": f"/bestiarium/karten/{region}.png"}, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"{region}: begehbar {n} Felder, {len(r.objekte)} Objekte")


if __name__ == "__main__":
    main(sys.argv[1])
