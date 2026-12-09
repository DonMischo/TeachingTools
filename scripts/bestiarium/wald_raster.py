"""Raster der Region »Wald« (forest) → frontend/src/lib/bestiarium/karten/forest.json

Zeichen: . Waldboden  : dunkler Boden (Alter Wald)  , Weg  b Brücke  * Blumen  (alle begehbar)
         T Busch/Baum  D Dickicht  ~ Bach  R runder Baum (2×2)  U Baumstumpf (2×2)  O Stein des Steinkreises
         F Fels (2×2)  L umgestürzter Stamm (3×1)
         H Försterhaus  S Holzfällerhütte
Westlich liegt das Gehölz (woods), östlich der Alte Wald (oldwood) mit Steinkreis.
Am Ende werden Felder, die man vom Start aus nicht erreicht, zu Bäumen: keine eingeschlossenen Lichtungen.
"""
import json
import math
import os
import random
from collections import deque

B, H = 56, 40
OST = 30  # ab hier Alter Wald
rnd = random.Random(11)
g = [["." if x < OST else ":" for x in range(B)] for _ in range(H)]
objekte = []
frei = set()  # Felder, auf die nichts wächst (Lichtungen, Wege)

BODEN = ".:,b*"


def boden(x, y):
    return "." if x < OST else ":"


def rect(x0, y0, x1, y1, z):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            g[y][x] = z


def lichtung(cx, cy, rx, ry):
    for y in range(max(1, cy - ry), min(H - 1, cy + ry + 1)):
        for x in range(max(1, cx - rx), min(B - 1, cx + rx + 1)):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                frei.add((x, y))


GROESSE = {"haus": (5, 4, "H"), "hof": (5, 4, "S"), "baum": (2, 2, "R"), "stumpf": (2, 2, "U"), "fels": (2, 2, "F"), "stamm": (3, 1, "L")}


def objekt(art, x, y):
    w, h, z = GROESSE[art]
    rect(x, y, x + w - 1, y + h - 1, z)
    objekte.append({"art": art, "x": x, "y": y})


def weg(punkte):
    for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
        for x in range(min(x0, x1), max(x0, x1) + 1):
            frei.add((x, y0))
            g[y0][x] = "b" if g[y0][x] == "~" else ","
        for y in range(min(y0, y1), max(y0, y1) + 1):
            frei.add((x1, y))
            g[y][x1] = "b" if g[y][x1] == "~" else ","


# Lichtungen: Försterei, Holzschlag, Mitte, Steinkreis, Hain im Alten Wald, Eingang
lichtung(11, 8, 7, 5)
lichtung(14, 30, 8, 5)
lichtung(25, 20, 5, 4)
lichtung(44, 11, 7, 6)
lichtung(45, 30, 6, 5)
lichtung(4, 20, 4, 3)

# Bäume: im Gehölz locker, im Alten Wald dicht mit Dickicht-Inseln
for y in range(H):
    for x in range(B):
        rand = min(x, y, B - 1 - x, H - 1 - y)
        if rand == 0 or (rand == 1 and rnd.random() < 0.8) or (rand == 2 and rnd.random() < 0.3):
            g[y][x] = "T"
            continue
        if (x, y) in frei:
            continue
        if rnd.random() < (0.16 if x < OST else 0.22):
            g[y][x] = "T"
for _ in range(9):
    cx, cy = rnd.randrange(OST + 2, B - 3), rnd.randrange(3, H - 3)
    for y in range(cy - 2, cy + 3):
        for x in range(cx - 3, cx + 4):
            if 1 <= x < B - 1 and 1 <= y < H - 1 and (x, y) not in frei and rnd.random() < 0.75:
                g[y][x] = "D"

# Bach von Nord nach Süd, geschwungen, an der Grenze der beiden Wälder
for y in range(H):
    x = OST + round(2 * math.sin(y / 5))
    g[y][x] = "~"
    g[y][x + 1] = "~"
    frei.update({(x, y), (x + 1, y)})

# Wege (über den Bach als Brücke)
weg([(1, 20), (52, 20)])
weg([(11, 20), (11, 12)])
weg([(15, 20), (15, 26)])
weg([(44, 20), (44, 17)])
weg([(44, 20), (44, 25)])
weg([(25, 20), (25, 33), (40, 33)])

# Gebäude, Stümpfe, Steinkreis
objekt("haus", 8, 4)
objekt("hof", 17, 27)
for x, y in [(8, 28), (11, 32), (20, 33)]:
    objekt("stumpf", x, y)
for i in range(8):
    a = i * math.pi / 4
    g[11 + round(3.5 * math.sin(a))][44 + round(4.5 * math.cos(a))] = "O"
objekt("fels", 43, 10)  # Altarstein in der Mitte
for x, y in [(4, 14), (22, 36), (37, 27), (49, 36)]:
    if all(g[y][x + i] in ".:" for i in range(3)):
        objekt("stamm", x, y)

# runde Bäume auf freiem Waldboden abseits der Wege
gesetzt = 0
for _ in range(400):
    if gesetzt >= 26:
        break
    x, y = rnd.randrange(2, B - 3), rnd.randrange(2, H - 3)
    felder = [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)]
    umgebung = [(x + dx, y + dy) for dx in range(-1, 3) for dy in range(-1, 3)]
    if all(g[b][a] in ".:" and (a, b) not in frei for a, b in felder) and all(g[b][a] not in "RHSUOFL,b" for a, b in umgebung):
        objekt("baum", x, y)
        gesetzt += 1

# Blumen im Gehölz
for y in range(H):
    for x in range(OST):
        if g[y][x] == "." and rnd.random() < 0.04:
            g[y][x] = "*"

# Alles, was man vom Eingang aus nicht erreicht, zuwachsen lassen
start = (2, 20)
gesehen = {start}
q = deque([start])
while q:
    x, y = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (x + dx, y + dy)
        if 0 <= n[0] < B and 0 <= n[1] < H and n not in gesehen and g[n[1]][n[0]] in BODEN:
            gesehen.add(n)
            q.append(n)
for y in range(H):
    for x in range(B):
        if g[y][x] in BODEN and (x, y) not in gesehen:
            g[y][x] = "T"

raster = ["".join(r) for r in g]
gebiete = {"woods": [1, 1, OST - 1, H - 2], "oldwood": [OST, 1, B - 2, H - 2]}
ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "forest.json")
with open(ziel, "w", encoding="utf-8") as f:
    json.dump({"breite": B, "hoehe": H, "raster": raster, "gebiete": gebiete, "objekte": objekte,
               "start": list(start), "bild": "/bestiarium/karten/forest.png"}, f, ensure_ascii=False, indent=1)
print("\n".join(raster))
print(f"begehbar: {len(gesehen)} Felder, runde Bäume: {gesetzt}")
