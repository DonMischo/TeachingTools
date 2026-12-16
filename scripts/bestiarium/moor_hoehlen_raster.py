"""Raster für »Moor und Marsch« und »Höhlen und Minen« → frontend/src/lib/bestiarium/karten/<region>.json

  moor   Westen Heide mit Steinkreisen und Hügelgräbern (hell, voller Heidekraut), Osten die Marsch: dunkler Boden,
         Tümpel mit Seerosen, Bohlenwege über das Wasser, kahle Bäume, Nebel. Eine Torfstecherhütte im Nordosten.
  caves  Alles liegt im Berg (Fels »V«, Höhlenboden »u«). Westen die Minen: gerade, zwei Felder breite Stollen mit
         Kammern, Kisten und Fässern. Mitte die tiefen Höhlen: runde Hallen mit einem unterirdischen See und Tropfsteinen.
         Osten das Labyrinth mit einer Kammer in der Mitte. Der Eingang im Westen ist eine kleine Wiese am Berghang.

Feste Felder für die Leute der Region stehen in LEUTE (dieselben Koordinaten wie DORFLEUTE in lib/bestiarium/welt.ts).
Zeichen und Raster-Hilfen wie in waldarten_raster.py / burg_friedhof_raster.py.
Danach: python scripts/bestiarium/welt_verbinden.py && python scripts/bestiarium/karte_malen.py alle

Aufruf: python scripts/bestiarium/moor_hoehlen_raster.py moor|caves
"""
import json
import math
import os
import random
import sys
from collections import deque

from burg_friedhof_raster import rand, streuen
from gewaesser_raster import ellipse
from waldarten_raster import BODEN, GROESSE, Raster

GROESSE.update({"hof": (5, 4, "S"), "fass": (1, 1, "X"), "kiste": (1, 1, "X"), "statue": (1, 1, "X"), "statue2": (1, 1, "X"), "fels": (2, 2, "F"),
                "lore": (1, 1, "X"), "grubenlampe": (1, 1, "X"), "erzhaufen": (1, 1, "X")})
LEUTE = {
    "moor": [(6, 17), (13, 12), (30, 17), (41, 27), (47, 17)],
    "caves": [(4, 17), (13, 17), (29, 8), (33, 31), (47, 17)],
}


def schreibe(region, r, gebiete, start, mehr=None):
    raster = ["".join(z) for z in r.g]
    ziel = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", f"{region}.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"breite": r.B, "hoehe": r.H, "raster": raster, "gebiete": gebiete, "objekte": r.objekte,
                   "start": list(start), "bild": f"/bestiarium/karten/{region}.png", **(mehr or {})}, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    for x, y in LEUTE[region]:
        assert raster[y][x] in BODEN, f"{region}: Platz für Leute bei {x},{y} ist versperrt ({raster[y][x]})"


def moor():
    r = Raster(52, 36, 77, lambda x: "." if x < 26 else ":")
    rand(r)
    boden = lambda x: "." if x < 26 else ":"
    # Marsch: Tümpel mit Seerosen
    for cx, cy, rx, ry in [(31, 7, 3, 2), (39, 10, 4, 3), (46, 8, 2, 2), (33, 25, 4, 3), (44, 24, 3, 3), (29, 30, 2, 2), (38, 31, 3, 2), (47, 30, 2, 2), (36, 17, 2, 2)]:
        ellipse(r, cx, cy, rx, ry, "~")
        ellipse(r, cx, cy, max(1, rx - 2), max(1, ry - 1), "l")
    # Heide: zwei Steinkreise mit Altarstein, Hügelgräber
    for cx, cy, rx, ry, n in [(13, 9, 4, 3, 10), (15, 27, 3, 2, 8)]:
        r.lichtung(cx, cy, rx + 1, ry + 1)
        r.ring(cx, cy, rx, ry, n, "O")
        r.setze(cx, cy, "O")
    for x, y in [(4, 5), (21, 20), (6, 29)]:
        r.objekt("fels", x, y)
    # Wege: Hauptweg von West nach Ost (in der Marsch als Bohlenweg über das Wasser), Abzweige
    r.weg([(1, 18), (50, 18)])
    r.weg([(8, 18), (8, 9), (10, 9)])
    r.weg([(14, 18), (14, 25)])
    r.weg([(34, 18), (34, 12), (44, 12), (44, 7)])
    r.weg([(42, 18), (42, 28), (36, 28)])
    r.objekt("hof", 42, 2)              # Torfstecherhütte
    r.weg([(44, 6), (44, 7)])
    for x, y in LEUTE["moor"]:
        r.g[y][x] = boden(x)
        r.frei.add((x, y))
    streuen(r, 1, 25, 1, r.H - 2, "*", 0.16)                    # Heidekraut
    streuen(r, 1, 25, 1, r.H - 2, "T", 0.04)
    streuen(r, 1, 25, 1, r.H - 2, "O", 0.012)
    streuen(r, 26, r.B - 2, 1, r.H - 2, "T", 0.08, auf=":")     # kahle Bäume, Birken, Weiden
    streuen(r, 26, r.B - 2, 1, r.H - 2, "D", 0.03, auf=":")
    start = (2, 18)
    n = r.zuwachsen(start)
    schreibe("moor", r, {"moorland": [1, 1, 25, r.H - 2], "marsh": [26, 1, r.B - 2, r.H - 2]}, start)
    print(f"moor: begehbar {n} Felder, {len(r.objekte)} Objekte")


def hoehlen():
    B, H = 56, 38
    r = Raster(B, H, 91, lambda x: "V")
    rnd = r.rnd

    def grab(x0, y0, x1, y1, z="u"):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                if 0 < x < B - 1 and 0 < y < H - 1 and r.g[y][x] in "Vu":
                    r.g[y][x] = z

    # Eingang: kleine Wiese am Berghang
    ellipse(r, 3, 19, 3, 4, ".")
    for y in range(H):
        for x in range(0, 2):
            if r.g[y][x] == ".":
                r.g[y][x] = "T" if (x == 0 or rnd.random() < 0.6) else "."
    # Minen: drei Felder breite Stollen (in 3D sonst sehr eng), Kammern an den Kreuzungen
    for y in (8, 19, 30):
        grab(6, y, 22, y + 2)
    for x in (9, 17):
        grab(x, 8, x + 2, 31)
    grab(4, 19, 6, 20)
    for cx, cy in [(9, 8), (17, 8), (9, 30), (17, 30), (13, 19)]:
        grab(cx - 2, cy - 2, cx + 3, cy + 3)
    for art, x, y in [("kiste", 7, 6), ("fass", 8, 6), ("kiste", 19, 6), ("fass", 15, 33), ("kiste", 20, 33), ("kiste", 7, 33), ("fass", 11, 21), ("kiste", 21, 8)]:
        if r.g[y][x] == "u":
            r.objekt(art, x, y)
    # Bergwerk: Grubengleise in den Stollen (begehbar, gemalt von karte_malen.py, in 3D die Gleise der Tropfsteinhöhle), Loren darauf,
    # Grubenlampen und Erzhaufen in den Kammern. Die senkrechten Gleise lassen den Teleportstein (9, 10) frei.
    gleise = [(x, 9) for x in range(11, 22)] + [(x, 19) for x in range(7, 23)] + [(x, 31) for x in range(7, 22)] \
        + [(10, y) for y in range(13, 31)] + [(18, y) for y in range(10, 31)]
    gleise = [p for p in dict.fromkeys(gleise) if r.g[p[1]][p[0]] == "u"]
    for art, x, y in [("lore", 15, 9), ("lore", 14, 31), ("grubenlampe", 12, 6), ("grubenlampe", 16, 6), ("grubenlampe", 12, 33),
                      ("grubenlampe", 16, 33), ("erzhaufen", 20, 6), ("erzhaufen", 19, 33)]:
        if r.g[y][x] == "u":
            r.objekt(art, x, y)
    # Tiefe Höhlen: runde Hallen, unterirdischer See, Tropfsteine
    for cx, cy, rx, ry in [(30, 9, 6, 4), (29, 21, 5, 5), (33, 31, 5, 3), (25, 31, 2, 2)]:
        ellipse(r, cx, cy, rx, ry, "u", nur="V")
    grab(22, 19, 26, 21); grab(30, 10, 32, 19); grab(32, 23, 34, 31); grab(25, 30, 30, 32); grab(22, 30, 25, 32); grab(22, 8, 26, 10)
    ellipse(r, 31, 22, 2, 2, "~", nur="u")
    streuen(r, 23, 38, 1, H - 2, "O", 0.05, auf="u", ueberall=True)
    streuen(r, 5, 38, 1, H - 2, "y", 0.02, auf="u", ueberall=True)
    # Labyrinth: Kammern im Dreierraster (je 2×2), verbunden durch einen Irrgarten; Mittelkammer mit Standbildern
    zellen = [(i, j) for i in range(5) for j in range(11)]
    ort = lambda i, j: (40 + 3 * i, 3 + 3 * j)
    gesehen, stapel = {(0, 5)}, [(0, 5)]
    for i, j in zellen:
        x, y = ort(i, j)
        grab(x, y, x + 1, y + 1)
    while stapel:
        i, j = stapel[-1]
        nachbarn = [(i + di, j + dj) for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)) if (i + di, j + dj) in zellen and (i + di, j + dj) not in gesehen]
        if not nachbarn:
            stapel.pop()
            continue
        ni, nj = rnd.choice(nachbarn)
        (x0, y0), (x1, y1) = ort(i, j), ort(ni, nj)
        grab(min(x0, x1), min(y0, y1), max(x0, x1) + 1, max(y0, y1) + 1)
        gesehen.add((ni, nj))
        stapel.append((ni, nj))
    grab(45, 16, 49, 20)                      # Mittelkammer
    grab(34, 19, 41, 21)                      # Gang von den Höhlen ins Labyrinth
    for x, y in [(45, 16), (49, 16), (45, 20), (49, 20)]:
        r.objekt("statue" if x == 45 else "statue2", x, y)
    for x, y in LEUTE["caves"]:
        if r.g[y][x] not in ".u":
            r.g[y][x] = "u"
    grab(13, 17, 13, 18)
    # Unerreichbares wird wieder Fels
    start = (2, 19)
    r.g[19][2] = "."
    gesehen = {start}
    q = deque([start])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if 0 <= n[0] < B and 0 <= n[1] < H and n not in gesehen and r.g[n[1]][n[0]] in BODEN:
                gesehen.add(n)
                q.append(n)
    for y in range(H):
        for x in range(B):
            if r.g[y][x] in BODEN and (x, y) not in gesehen:
                r.g[y][x] = "V"
    schreibe("caves", r, {"mines": [5, 1, 22, H - 2], "deep_caves": [23, 1, 38, H - 2], "labyrinth": [39, 1, B - 2, H - 2]}, start,
             {"gleise": [list(p) for p in gleise if r.g[p[1]][p[0]] in "uX"]})
    print(f"caves: begehbar {len(gesehen)} Felder, {len(r.objekte)} Objekte")


if __name__ == "__main__":
    {"moor": moor, "caves": hoehlen}[sys.argv[1] if len(sys.argv) > 1 else "moor"]()
