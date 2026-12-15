"""Region »Unterwelt« (Stufe 5) → frontend/src/lib/bestiarium/karten/underworld.json

Man kommt nur durch den Ritualkreis auf dem Friedhof hierher (in der Höhle im Osten des Friedhofs, Stand.ritual: Stufe 5 und
Totenkerzen). Eine Höhle aus Basalt in drei Gebieten:

  styx     Westen: Ankunftshalle mit dem Teleportstein und dem Rückweg zum Friedhof, der Totenfluss »~« von Nord nach Süd,
           eine Steinbrücke »b«, der Fährmann am Ufer. Am Ende der Brücke das Tor, an dem Kerberos wacht (Ereignis).
  gericht  Mitte: Die große Halle des Gerichts mit Säulenreihen (Statuen) und Seelenkristallen.
  abgrund  Osten: Kammern um Lavaseen »~« (östlich von Spalte 37 malt karte_malen.py Wasser als Glut), Knochen, die Hüterin.

Zeichen wie in den Höhlen: V Fels, u Boden, ~ Wasser/Lava, b Brücke, O Felsbrocken, y Knochen, X Feld unter einem Objekt, , Weg.
Feste Felder für die Leute stehen in LEUTE (dieselben Koordinaten wie DORFLEUTE.underworld in lib/bestiarium/welt.ts).

Aufruf: python scripts/bestiarium/unterwelt_raster.py   danach: python scripts/bestiarium/karte_malen.py underworld
"""
import json
import os

import gebirge_hoehlen_raster as hoehlen
from gebirge_hoehlen_raster import Hoehle

hoehlen.GROESSE.update({"statue": (1, 1), "statue2": (1, 1)})
hoehlen.BODEN = "uyb,"   # die Brücke über den Styx und der Rückweg sind begehbar

B, H = 56, 38
GLUT_AB = 37
START = (4, 19)
TUER = (1, 19)
STEIN = (6, 16)
KERBEROS = (19, 17)
LEUTE = {"faehrmann": (8, 22), "seelenfuehrerin": (24, 12), "knochenleser": (32, 26), "glutwaechter": (42, 10), "hueter": (49, 19)}


def unterwelt():
    h = Hoehle(B, H, 666)
    # Styx: Ankunftshalle, Uferpfade, Kammern im Norden und Süden
    h.halle(5, 19, 3, 5)
    h.grab(1, 19, 3, 19, ",")
    h.gang([(7, 5), (7, 33)])
    h.halle(5, 7, 3, 3); h.halle(5, 31, 3, 3)
    h.grab(10, 1, 12, H - 2, "~")                                     # der Totenfluss
    h.grab(10, 19, 12, 20, "b")                                       # Steinbrücke
    h.grab(8, 19, 9, 20)                                              # Brückenkopf am Westufer
    h.gang([(13, 5), (13, 33)])
    h.halle(16, 8, 3, 4); h.halle(16, 30, 3, 4)
    h.gang([(13, 19), (21, 19)])                                      # zum Tor der Halle
    h.grab(19, 17, 20, 18)                                            # Nische, in der Kerberos wacht
    # Gericht: große Halle mit Säulen
    h.halle(28, 19, 7, 12)
    for y in range(9, 30, 4):
        for x in (23, 33):
            h.objekt("statue" if (x + y) % 2 else "statue2", x, y)
    h.objekt("kristall", 27, 8); h.objekt("kristall", 27, 29)
    # Abgrund: Kammern um Lavaseen
    h.gang([(35, 19), (45, 19)])
    h.halle(48, 19, 4, 3)
    h.halle(45, 9, 7, 5); h.gang([(44, 13), (44, 18)])
    h.halle(45, 29, 7, 5); h.gang([(44, 22), (44, 26)])
    h.halle(48, 8, 3, 2, "~", nur="u")
    h.halle(48, 30, 4, 2, "~", nur="u")
    h.grab(40, 27, 41, 31, "~")
    for art, x, y in [("tropfstein", 39, 6), ("kristall", 51, 13), ("tropfstein", 51, 25), ("kristall", 39, 32)]:
        h.objekt(art, x, y)
    # Gänge ins Dunkel ringsum (das Umland der Region, umland.ts): Die Unterwelt hört an der Kartenkante nicht auf
    h.gang([(52, 19), (B - 2, 19)])
    h.gang([(28, 30), (28, H - 2)])
    h.gang([(16, 5), (16, 1)])
    for x, y in [(B - 1, 19), (B - 1, 20), (28, H - 1), (29, H - 1), (16, 0), (17, 0)]:   # Rand: offen (grab lässt ihn stehen)
        h.g[y][x] = "u"
    frei = {START, TUER, STEIN, KERBEROS, *LEUTE.values()}
    frei |= {(x + dx, y + dy) for x, y in frei for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    h.streuen("O", 0.04, frei)
    h.streuen("y", 0.035, frei)
    for x, y in frei:
        if h.g[y][x] in "Oy":
            h.g[y][x] = "u"
    h.g[TUER[1]][TUER[0]] = ","
    return h


def main():
    h = unterwelt()
    da = h.erreichbar(START)
    for y in range(H):
        for x in range(B):
            if h.g[y][x] in "uy" and (x, y) not in da:
                h.g[y][x] = "V"
    raster = ["".join(z) for z in h.g]
    for name, (x, y) in [("start", START), ("stein", STEIN), ("kerberos", KERBEROS), *LEUTE.items()]:
        assert raster[y][x] == "u", f"underworld: {name} bei {(x, y)} steht auf {raster[y][x]!r}"
        assert (x, y) in da, f"underworld: {name} nicht erreichbar"
    karte = {"breite": B, "hoehe": H, "raster": raster,
             "gebiete": {"styx": [1, 1, 18, H - 2], "gericht": [19, 1, 36, H - 2], "abgrund": [37, 1, B - 2, H - 2]},
             "objekte": h.objekte, "start": list(START), "bild": "/bestiarium/karten/underworld.png", "stimmung": "caves",
             "stein": list(STEIN), "glut_ab": GLUT_AB, "ausgaenge": [],
             "tueren": [{"p": list(TUER), "ziel": "graveyard", "an": [42, 11], "name": {"de": "Zurück durch den Ritualkreis", "en": "Back through the ritual circle"}}]}
    ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "underworld.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump(karte, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"underworld: begehbar {len(da)} Felder, {len(h.objekte)} Objekte")


if __name__ == "__main__":
    main()
