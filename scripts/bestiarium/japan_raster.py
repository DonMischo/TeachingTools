"""Raster der Region »Bergdorf in Japan« (village_japan) → frontend/src/lib/bestiarium/karten/village_japan.json

Zeichen wie in dorf_raster.py: . Gras  , Weg  b Brücke  f Feld (begehbar) · T Baum  ~ Wasser  | Zaun  H Gebäude
Die Gebäude sind `bau`-Objekte (bauten_japan.py: minka, schrein, teehaus, pagode); Torii und Steinlaternen stehen auf ihrem Feld.

Aufteilung (Gebiete als Rechtecke, einschließlich):
  wald    [1, 1, 9, 16]     Bambushain und Kirschbäume im Nordwesten
  schrein [10, 1, 34, 16]   Berghang mit Schrein, Pagode und der Treppe, die hinaufführt
  farm    [37, 1, 54, 15]   Reisfelder im Nordosten
  homes   [1, 17, 34, 42]   die Häuser des Dorfes
  teich   [36, 16, 54, 42]  Teich mit Teehaus, Fluss und Steg
"""
import json
import os
import random

B, H = 56, 44
g = [["." for _ in range(B)] for _ in range(H)]
objekte = []


def rect(x0, y0, x1, y1, z):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            g[y][x] = z


def bau(typ, x, y, b, t, dach=None):
    """Gebäude: Grundriss b × t (blockiert), Tür auf der Vorderseite"""
    rect(x, y, x + b - 1, y + t - 1, "H")
    o = {"art": "bau", "typ": typ, "x": x, "y": y, "b": b, "t": t, "saat": x * 131 + y * 17}
    if dach:
        o["dach"] = dach
    objekte.append(o)


def klein(art, x, y, breit=1):
    objekte.append({"art": art, "x": x, "y": y})
    if art == "torii":
        pass   # das Tor ist begehbar: man geht hindurch


def weg(punkte):
    for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
        for x in range(min(x0, x1), max(x0, x1) + 1):
            if g[y0][x] in ".f":
                g[y0][x] = ","
        for y in range(min(y0, y1), max(y0, y1) + 1):
            if g[y][x1] in ".f":
                g[y][x1] = ","


# Waldrand
rnd = random.Random(11)
for y in range(H):
    for x in range(B):
        rand = min(x, y, B - 1 - x, H - 1 - y)
        if rand == 0 or (rand == 1 and rnd.random() < 0.75) or (rand == 2 and rnd.random() < 0.25):
            g[y][x] = "T"
# Bambushain und Kirschbäume im Nordwesten: dichter Wald mit Lichtungen
for y in range(2, 17):
    for x in range(2, 10):
        if rnd.random() < 0.62:
            g[y][x] = "T"
for y in range(2, 17):
    g[y][5] = "."      # ein Pfad durch den Hain
# Berghang: Bäume am oberen Rand des Schreins
for x in range(11, 34):
    if rnd.random() < 0.55:
        g[2][x] = "T"
    if rnd.random() < 0.25:
        g[3][x] = "T"

# Fluss von Nord nach Süd, am Schrein vorbei, mit Teich im Südosten
for y in range(H):
    x = 35 + (1 if 18 <= y <= 30 else 0) + (1 if y >= 34 else 0)
    g[y][x] = "~"
    g[y][x + 1] = "~"
rect(43, 30, 48, 35, "~")      # Teich
rect(49, 30, 49, 35, ".")
# Reisfelder
rect(38, 3, 53, 6, "f")
rect(38, 8, 53, 11, "f")
rect(38, 13, 47, 14, "f")
rect(37, 7, 53, 7, "|")
rect(37, 12, 53, 12, "|")
g[7][44] = ","    # Tore in den Zäunen: Man kommt vom Weg in die Felder
g[12][44] = ","

# Schreinanlage oben: Pagode, Schrein, Torii und eine Steintreppe (Weg) vom Dorf herauf
bau("pagode", 22, 4, 3, 3)
bau("schrein", 12, 5, 5, 4)
bau("schrein", 27, 7, 4, 3)
klein("torii", 14, 12)
klein("torii", 24, 14)
for x, y in [(12, 13), (16, 13), (23, 13), (27, 13), (19, 10), (20, 10), (11, 10), (31, 11)]:
    klein("steinlaterne", x, y)
# Dorf: zwei Reihen Minka, Teehaus am Teich, Händlerhaus
for x in (4, 11, 18):
    bau("minka", x, 20, 5, 4, dach=["schiefer", "stroh", "blau"][x % 3])
for x in (4, 11, 18):
    bau("minka", x, 29, 5, 4, dach=["stroh", "schiefer", "blau"][x % 3])
bau("minka", 25, 29, 5, 4, dach="schiefer")
bau("teehaus", 39, 21, 4, 3)
bau("minka", 4, 37, 5, 3, dach="stroh")
bau("minka", 12, 37, 5, 3, dach="blau")
bau("minka", 24, 37, 5, 3, dach="schiefer")
for x, y in [(10, 25), (17, 25), (24, 25), (10, 34), (17, 34), (30, 34), (38, 29), (50, 28)]:
    klein("steinlaterne", x, y)
klein("torii", 3, 17)      # Dorfeingang

# Brücke über den Fluss (zwei Felder), Steg über den Teichausfluss
weg([(2, 17), (33, 17)])
weg([(27, 17), (27, 41)])       # Hauptweg zum Dorf
weg([(5, 16), (5, 18)])
weg([(2, 26), (52, 26)])
weg([(2, 35), (33, 35)])
weg([(13, 14), (13, 17)])       # Treppe zum Schrein
weg([(24, 15), (24, 17)])
weg([(15, 13), (27, 13)])
weg([(27, 10), (27, 17)])
weg([(36, 9), (53, 9)])         # zwischen den Reisfeldern
weg([(44, 9), (44, 26)])
weg([(36, 20), (52, 20)])
for y in (26, 35):
    for x in range(B):
        if g[y][x] == "~":
            g[y][x] = "b"

# Wegkanten und Zugänge vor den Häusern
for x in (6, 13, 20):
    for y in (24, 33):
        if g[y][x] in ".f":
            g[y][x] = ","
for x in (6, 13, 20, 27):
    if g[28][x] in ".f":
        g[28][x] = ","
for x in (6, 14, 26):
    if g[40][x] in ".f":
        g[40][x] = ","

raster = ["".join(r) for r in g]
gebiete = {
    "wald": [1, 1, 9, 16],
    "schrein": [10, 1, 34, 16],
    "farm": [37, 1, 54, 15],
    "homes": [1, 17, 34, 42],
    "teich": [36, 16, 54, 42],
}
start = [27, 18]
ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "village_japan.json")
os.makedirs(os.path.dirname(ziel), exist_ok=True)
with open(ziel, "w", encoding="utf-8") as f:
    json.dump({"breite": B, "hoehe": H, "raster": raster, "gebiete": gebiete, "objekte": objekte,
               "start": start, "bild": "/bestiarium/karten/village_japan.png"}, f, ensure_ascii=False, indent=1)
print("\n".join(raster))
