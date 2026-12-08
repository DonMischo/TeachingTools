"""Raster der Region »Dorf und Hof« (village) → frontend/src/lib/bestiarium/karten/village.json

Zeichen: . Gras  , Weg  b Brücke  f Feld  (alle begehbar)
         T Baum  ~ Wasser  | Zaun  H Haus  S Scheune  W Werkstatt/Wirtshaus  L Bibliothek  w Brunnen  M Mühle
Gebiete als Rechtecke [x0, y0, x1, y1] (einschließlich). Blender (blender_karte.py) baut daraus die Bildkarte.
"""
import json
import os
import random

B, H = 56, 40
g = [["." for _ in range(B)] for _ in range(H)]
objekte = []  # {art, x, y}: linke obere Ecke des Kollisionsblocks, Maße je Art in GROESSE


def rect(x0, y0, x1, y1, z):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            g[y][x] = z


GROESSE = {"haus": (5, 4, "H"), "hof": (5, 4, "S"), "bibliothek": (4, 3, "L"), "stand": (5, 4, "W"),
           "brunnen": (3, 2, "w"), "muehle": (3, 4, "M")}


def objekt(art, x, y):
    w, h, z = GROESSE[art]
    rect(x, y, x + w - 1, y + h - 1, z)
    objekte.append({"art": art, "x": x, "y": y})


def weg(punkte):
    for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
        for x in range(min(x0, x1), max(x0, x1) + 1):
            if g[y0][x] in ".f":
                g[y0][x] = ","
        for y in range(min(y0, y1), max(y0, y1) + 1):
            if g[y][x1] in ".f":
                g[y][x1] = ","


# Waldrand
rnd = random.Random(7)
for y in range(H):
    for x in range(B):
        rand = min(x, y, B - 1 - x, H - 1 - y)
        if rand == 0 or (rand == 1 and rnd.random() < 0.7) or (rand == 2 and rnd.random() < 0.2):
            g[y][x] = "T"
# ein paar Bäume im Dorf
for x, y in [(16, 14), (31, 6), (32, 20), (8, 30), (25, 35), (44, 33), (52, 24), (2, 14)]:
    g[y][x] = "T"

# Fluss von Nord nach Süd, leicht geschwungen
for y in range(H):
    x = 35 + (1 if 12 <= y <= 22 else 0)
    g[y][x] = "~"
    g[y][x + 1] = "~"
rect(47, 28, 50, 31, "~")  # Teich

# Felder und Zäune (Hof)
rect(40, 4, 48, 9, "f")
rect(40, 13, 45, 21, "f")
rect(48, 13, 52, 20, "f")
rect(39, 11, 53, 11, "|")
rect(46, 12, 46, 21, "|")

# Häuser, Bibliothek, Brunnen
for x in (4, 11, 18):
    objekt("haus", x, 4)
for x in (4, 11, 18):
    objekt("haus", x, 12)
for x in (4, 11):
    objekt("haus", x, 19)
objekt("bibliothek", 26, 4)
objekt("brunnen", 26, 11)
# Werkstätten und Wirtshaus
for x in (5, 13, 21):
    objekt("stand", x, 29)
objekt("hof", 28, 29)
# Hof: Scheune, Mühle
objekt("hof", 40, 26)
objekt("muehle", 50, 4)

# Wege
weg([(3, 9), (39, 9), (39, 12)])
g[11][39] = ","
weg([(27, 7), (27, 33)])
weg([(3, 17), (27, 17)])
weg([(3, 25), (52, 25)])
weg([(10, 25), (10, 34), (27, 34)])
weg([(43, 25), (43, 35)])
weg([(19, 25), (19, 34)])
for (x, y) in [(6, 8), (13, 8), (20, 8), (6, 16), (13, 16), (20, 16), (6, 23), (6, 24), (13, 23), (13, 24),
               (7, 33), (15, 33), (23, 33), (30, 33), (42, 30), (42, 31), (42, 32)]:
    if g[y][x] in ".f":
        g[y][x] = ","
for y in (9, 25):
    for x in range(B):
        if g[y][x] == "~":
            g[y][x] = "b"

raster = ["".join(r) for r in g]
gebiete = {
    "homes": [1, 1, 34, 26],
    "workshops": [1, 27, 34, 38],
    "farm": [37, 1, 54, 38],
}
start = [27, 8]
ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "village.json")
os.makedirs(os.path.dirname(ziel), exist_ok=True)
with open(ziel, "w", encoding="utf-8") as f:
    json.dump({"breite": B, "hoehe": H, "raster": raster, "gebiete": gebiete, "objekte": objekte,
               "start": start, "bild": "/bestiarium/karten/village.png"}, f, ensure_ascii=False, indent=1)
print("\n".join(raster))
