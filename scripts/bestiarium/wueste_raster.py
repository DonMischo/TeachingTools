"""Region »Wüste« (Stufe 4) → frontend/src/lib/bestiarium/karten/desert.json

Drei Gebiete auf Sand (karte_malen.py malt »desert« mit Sandkacheln statt Gras, wie den Friedhof mit Erde):

  desert   Westen und Mitte: Dünen aus Findlingsreihen »O«, eine Oase mit Teich und Bäumen, die Karawanenstraße von Westen nach Osten.
  temples  Nordosten: ein verfallener Tempel mit Pflasterhof »s«, Statuenreihen, zwei Pylonen (Türme) und einer Gruft.
  savanna  Südosten: lichte Akazien »T« (die herbstfarbenen Bäume), eine Wasserstelle, Felsen, dürres Gras (malt der Maler als Flecken).

Wege am Kartenrand legt welt_verbinden.py (Westen: Oase und Basar, Süden: Dorf in Afrika).
Zeichen wie in burg_friedhof_raster.py. Feste Felder der Leute stehen in LEUTE (dieselben Koordinaten wie DORFLEUTE.desert in lib/bestiarium/welt.ts).

Aufruf: python scripts/bestiarium/wueste_raster.py   danach: python scripts/bestiarium/welt_verbinden.py, dann karte_malen.py desert
"""
import json
import os

from burg_friedhof_raster import oeffnen, rand, rechteck, streuen
from gewaesser_raster import ellipse
from waldarten_raster import Raster

B, H = 64, 44
START = (3, 22)
STEIN = (7, 19)
LEUTE = {"haendler": (13, 21), "oasenwaechterin": (25, 15), "tempelwaechter": (46, 16), "savannenjaeger": (38, 33), "hueter": (55, 8)}


def wueste():
    r = Raster(B, H, 4141, lambda x: ".")
    rand(r, baum=0.5)
    # Dünen: lange Felsrippen und Findlinge, dazwischen offener Sand
    for x0, y0, laenge, dx, dy in [(5, 6, 11, 1, 0), (9, 10, 9, 1, 0), (3, 31, 10, 1, 0), (14, 35, 9, 1, 0), (22, 4, 8, 1, 0), (24, 28, 7, 1, 0),
                                     (27, 17, 6, 1, 0), (28, 38, 6, 1, 0)]:
        for i in range(laenge):
            x, y = x0 + i * dx, y0 + i * dy + (1 if i % 5 == 4 else 0)
            if r.rnd.random() < 0.9:
                r.setze(x, y, "O")
    # Oase: Teich mit Ufer, Bäume ringsum
    ellipse(r, 18, 14, 4, 3, "~")
    for x, y in [(14, 12), (15, 10), (21, 10), (23, 13), (22, 17), (16, 17), (13, 15), (24, 11), (19, 9), (10, 19), (15, 23), (10, 23)]:
        if r.g[y][x] == ".":
            r.g[y][x] = "T"
    # Karawanenstraße von Westen nach Osten, Abzweige zu Oase, Tempel und Wasserstelle
    r.weg([(1, 22), (34, 22), (34, 8), (44, 8)])
    r.weg([(34, 22), (60, 22)])
    r.weg([(16, 22), (16, 18)])
    r.weg([(46, 22), (46, 40)])
    r.weg([(34, 33), (46, 33)])
    r.weg([(46, 8), (56, 8)])
    # Tempel: Pflasterhof mit Mauerrand, Statuenreihen, zwei Pylonen und die Gruft
    rechteck(r, 40, 3, 59, 14, "s", fuellen="s")
    for x in range(41, 59, 3):
        for y in (5, 12):
            r.objekt("statue" if (x + y) % 2 else "statue2", x, y)
    r.objekt("turm", 41, 14)
    r.objekt("turm", 55, 14)
    r.objekt("gruft", 52, 4)
    r.objekt("brunnen", 47, 9)
    oeffnen(r, [(x, 14) for x in (46, 47, 48, 49, 50)], "s")
    r.weg([(46, 15), (46, 22)])
    r.weg([(50, 14), (50, 15), (47, 15)])
    # Savanne: lichte Akazien, Wasserstelle, Felsen
    ellipse(r, 52, 33, 4, 2, "~")
    ellipse(r, 38, 38, 3, 2, "~")
    r.objekt("fels", 56, 28)
    r.objekt("fels", 30, 40)
    r.objekt("fels", 58, 38)
    frei = {START, STEIN, *LEUTE.values()}
    frei |= {(x + dx, y + dy) for x, y in frei for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    streuen(r, 32, B - 2, 24, H - 2, "T", 0.05, auf=".")
    streuen(r, 1, B - 2, 1, H - 2, "O", 0.012, auf=".")

    for x, y in frei:
        if r.g[y][x] in "OT*":
            r.g[y][x] = "."
    return r


def main():
    r = wueste()
    n = r.zuwachsen(START)
    raster = ["".join(z) for z in r.g]
    for name, (x, y) in [("start", START), ("stein", STEIN), *LEUTE.items()]:
        assert raster[y][x] in ".,s", f"desert: {name} bei {(x, y)} steht auf {raster[y][x]!r}"
    karte = {"breite": B, "hoehe": H, "raster": raster,
             "gebiete": {"desert": [1, 1, 33, H - 2], "temples": [34, 1, B - 2, 20], "savanna": [34, 21, B - 2, H - 2]},
             "objekte": r.objekte, "start": list(START), "bild": "/bestiarium/karten/desert.png", "stein": list(STEIN), "ausgaenge": [], "tueren": []}
    ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "desert.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump(karte, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"desert: begehbar {n} Felder, {len(r.objekte)} Objekte")


if __name__ == "__main__":
    main()
