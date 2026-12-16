"""Region »Gebirge« und ihre Höhlen → frontend/src/lib/bestiarium/karten/mountains.json und berghoehlen.json

  mountains  Westen Hänge und Pässe: Almwiese mit Berghütte und Lagerfeuer, Serpentinen zwischen Felsrippen »V«,
             am Hang der alte Stollen. Osten Gipfel: Felsboden »u« zwischen großen Felsmassen, Schneegipfel,
             Gipfelkreuz, Steinmänner am Weg, im Norden der Mund der Eishöhle.
             Feste Felder für die Leute stehen in LEUTE (dieselben Koordinaten wie DORFLEUTE in lib/bestiarium/welt.ts).

Die Höhlen:

Zwei kleine begehbare Karten im Berg, im selben Format wie die Innenräume in innen.json (Kennung → Karte mit
`region`, `gebiet`, `name`, `tueren`), aber ohne `innen`: Sie werden wie die Region »caves« als Fels »V« mit
Höhlenboden »u« gezeichnet.

  mountains-eishoehle  hinter dem Modell `berghoehle` (Gebiet Gipfel): gewundener Gang, große Halle mit gefrorenem
                       See »~«, Kristallkammer im Westen, Tropfsteinkammer im Osten, Galerie im Norden.
  mountains-stollen    hinter dem Modell `stollen` (Gebiet Hänge und Pässe): gerade, zwei Felder breite Stollen mit
                       Kammern, Kisten und Fässern, ein abgesoffener Schacht, ein Lagerplatz der Bergleute.

Zeichen: V Fels, u Höhlenboden, ~ Wasser/Eis, O Felsbrocken, y Knochen, X Feld unter einem Objekt.
Objekte: kiste, fass (1 × 1), lagerfeuer (1 × 1), tropfstein, kristall (2 × 2; x, y = linke obere Ecke).
Die Tür jeder Karte führt nach »mountains«; das Feld `an` draußen trägt ein, wer die Eingänge auf die Gebirgskarte setzt.

Danach: python scripts/bestiarium/welt_verbinden.py && python scripts/bestiarium/karte_malen.py alle
(welt_verbinden.py setzt die Türen vor `berghoehle` und `stollen` und nimmt die Höhlen in innen.json auf).

Aufruf: python scripts/bestiarium/gebirge_hoehlen_raster.py
"""
import json
import os
import random
from collections import deque

from burg_friedhof_raster import rand, streuen
from gewaesser_raster import ellipse
from waldarten_raster import BODEN as FREI, GROESSE as GROSS, Raster

BODEN = "uy"
LEUTE = [(8, 6), (13, 18), (21, 24), (34, 17), (47, 17)]
# Grundriss der Gebirgsdinge und ihr Zeichen im Raster (nicht begehbar)
GROSS.update({"berghuette": (3, 2, "H"), "berghoehle": (3, 2, "F"), "stollen": (3, 2, "F"), "gipfel1": (4, 4, "F"), "gipfel2": (3, 3, "F"), "findling": (2, 2, "F"),
              "steinmann": (1, 1, "X"), "wegweiser": (1, 1, "X"), "gipfelkreuz": (1, 1, "X"), "lagerfeuer": (1, 1, "X"), "bergkiefer": (2, 2, "R"), "schneetanne": (2, 2, "R")})
GROESSE = {"kiste": (1, 1), "fass": (1, 1), "lagerfeuer": (1, 1), "tropfstein": (2, 2), "kristall": (2, 2)}


class Hoehle:
    def __init__(self, b, h, saat):
        self.B, self.H, self.rnd = b, h, random.Random(saat)
        self.g = [["V"] * b for _ in range(h)]
        self.objekte = []

    def innen(self, x, y):
        return 0 < x < self.B - 1 and 0 < y < self.H - 1

    def grab(self, x0, y0, x1, y1, z="u"):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                if self.innen(x, y):
                    self.g[y][x] = z

    def halle(self, cx, cy, rx, ry, z="u", nur=None):
        """Runde Halle mit ausgefranstem Rand"""
        for y in range(cy - ry - 1, cy + ry + 2):
            for x in range(cx - rx - 1, cx + rx + 2):
                d = ((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2
                if self.innen(x, y) and d < 1.0 + self.rnd.uniform(-0.12, 0.12) and (nur is None or self.g[y][x] in nur):
                    self.g[y][x] = z

    def gang(self, punkte, breit=3):
        """Gewundener Gang durch die Punkte, `breit` Felder stark"""
        for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(n + 1):
                x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
                self.grab(x, y, x + breit - 1, y + breit - 1)

    def objekt(self, art, x, y):
        b, t = GROESSE[art]
        if all(self.g[y + dy][x + dx] == "u" for dy in range(t) for dx in range(b)):
            for dy in range(t):
                for dx in range(b):
                    self.g[y + dy][x + dx] = "X"
            self.objekte.append({"art": art, "x": x, "y": y})
            return True
        return False

    def streuen(self, z, anteil, frei=()):
        for y in range(1, self.H - 1):
            for x in range(1, self.B - 1):
                if self.g[y][x] == "u" and (x, y) not in frei and self.rnd.random() < anteil:
                    # Brocken nur mitten in einer Halle: In einem Gang würden sie den Weg versperren
                    if z in BODEN or all(0 <= x + dx < self.B and 0 <= y + dy < self.H and self.g[y + dy][x + dx] in BODEN for dy in (-1, 0, 1) for dx in (-2, -1, 0, 1, 2)):
                        self.g[y][x] = z

    def erreichbar(self, start):
        gesehen, q = {start}, deque([start])
        while q:
            x, y = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if n not in gesehen and 0 <= n[0] < self.B and 0 <= n[1] < self.H and self.g[n[1]][n[0]] in BODEN:
                    gesehen.add(n)
                    q.append(n)
        return gesehen

    def karte(self, kennung, start, gebiet, name):
        """Unerreichbares wird wieder Fels. start = Feld der Tür am Höhlenmund; man kommt zwei Felder dahinter an"""
        tuer, start = start, (start[0], start[1] - 2)
        da = self.erreichbar(start)
        for y in range(self.H):
            for x in range(self.B):
                if self.g[y][x] in BODEN and (x, y) not in da:
                    self.g[y][x] = "V"
        raster = ["".join(z) for z in self.g]
        print(kennung, f"begehbar {len(da)} Felder, {len(self.objekte)} Objekte")
        print("\n".join(raster))
        return {"breite": self.B, "hoehe": self.H, "raster": raster, "gebiete": {}, "objekte": self.objekte, "start": list(start),
                "bild": f"/bestiarium/karten/innen/{kennung}.png", "region": "mountains", "gebiet": gebiet, "name": name, "stimmung": "caves",
                "tueren": [{"p": list(tuer), "ziel": "mountains", "name": {"de": "Hinaus ins Gebirge", "en": "Out to the mountains"}}]}


def eishoehle():
    h = Hoehle(34, 24, 211)
    start = (17, 22)
    h.gang([(16, 22), (16, 19), (14, 17), (15, 15)])                 # vom Mund hinauf in die Halle
    h.halle(17, 12, 7, 4)
    h.halle(7, 8, 4, 3); h.gang([(10, 11), (8, 9)])                  # Kristallkammer
    h.halle(27, 7, 4, 3); h.gang([(23, 10), (26, 8)])                # Tropfsteinkammer
    h.halle(17, 4, 5, 2); h.gang([(16, 9), (16, 5)])                 # Galerie
    h.halle(27, 17, 3, 2); h.gang([(23, 14), (26, 16)])              # stille Nebenkammer
    h.halle(6, 17, 3, 2); h.gang([(11, 14), (7, 16)])
    h.halle(20, 12, 3, 2, "~", nur="u")                              # gefrorener See
    frei = {start, (17, 21), (16, 21), (16, 22), (17, 20), (16, 20)}
    for art, x, y in [("kristall", 5, 6), ("kristall", 8, 9), ("kristall", 15, 3), ("tropfstein", 27, 5), ("tropfstein", 29, 8), ("tropfstein", 25, 8),
                      ("tropfstein", 12, 11), ("kristall", 27, 17), ("tropfstein", 5, 16), ("kristall", 19, 4)]:
        h.objekt(art, x, y)
    h.streuen("O", 0.09, frei)
    h.streuen("y", 0.02, frei)
    h.g[start[1]][start[0]] = "u"
    return h.karte("mountains-eishoehle", start, "peaks", {"de": "Eishöhle", "en": "Ice cave"})


def stollen():
    h = Hoehle(34, 24, 223)
    start = (6, 22)
    h.grab(6, 4, 7, 22)                                              # Hauptstollen vom Mundloch nach Norden
    for y in (5, 12, 19):
        h.grab(6, y, 28, y + 1)                                      # Querschläge
    h.grab(16, 5, 17, 20); h.grab(27, 5, 28, 20)
    for cx, cy in [(6, 5), (16, 12), (27, 5), (27, 19), (16, 19)]:   # Kammern an den Kreuzungen
        h.grab(cx - 2, cy - 2, cx + 3, cy + 3)
    h.grab(20, 8, 24, 10); h.grab(22, 6, 23, 8)                      # Abbaukammer
    h.grab(10, 15, 13, 17); h.grab(11, 13, 12, 15)                   # Lagerplatz
    h.grab(30, 11, 32, 14); h.grab(28, 12, 30, 13)                   # Schachtkammer
    h.grab(31, 12, 32, 13, "~")                                      # abgesoffener Schacht
    frei = {start, (6, 21), (7, 21), (7, 22), (6, 20), (7, 20)}
    for art, x, y in [("kiste", 4, 3), ("fass", 5, 3), ("kiste", 9, 3), ("kiste", 25, 3), ("fass", 30, 3), ("kiste", 30, 7), ("fass", 14, 10), ("kiste", 19, 15),
                      ("kiste", 20, 8), ("fass", 24, 8), ("kiste", 24, 10), ("fass", 25, 22), ("kiste", 30, 22), ("kiste", 14, 22), ("fass", 19, 22),
                      ("lagerfeuer", 12, 16), ("kiste", 10, 15), ("fass", 13, 17), ("tropfstein", 29, 16), ("kristall", 21, 9)]:
        h.objekt(art, x, y)
    h.streuen("O", 0.06, frei)
    h.streuen("y", 0.012, frei)
    h.g[start[1]][start[0]] = "u"
    return h.karte("mountains-stollen", start, "slopes", {"de": "Alter Stollen", "en": "Old mine"})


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
    r.weg([(4, 18), (4, 8), (3, 8)])                                 # zur Berghütte
    r.weg([(10, 8), (8, 8), (8, 6)])
    for y in range(r.H):  # Pfade im Felsland bleiben Felsboden
        for x in range(26, r.B):
            if r.g[y][x] == ",":
                r.g[y][x] = "u"

    def stelle(art, x, y, frei_davor=False):
        """Objekt setzen; frei_davor: Die Felder vor der Vorderkante (Tür) bleiben begehbar"""
        w, h, _ = GROSS[art]
        r.objekt(art, x, y)
        if frei_davor:
            for xx in range(x, x + w):
                r.g[y + h][xx] = "," if x < 26 else "u"
                r.frei.add((xx, y + h))

    stelle("berghuette", 2, 5, True)                                 # Almhütte am Ende des Hüttenwegs
    stelle("lagerfeuer", 6, 9)
    for xx in range(13, 16):                                         # der Stollen sitzt in der Felsrippe: Fels dahinter und daneben
        for yy in range(19, 22):
            r.setze(xx, yy, "V")
    stelle("stollen", 13, 20, True)
    r.weg([(14, 22), (14, 24), (16, 24)])
    for xx in range(27, 32):                                         # die Eishöhle öffnet sich im Fels des Nordgipfels
        for yy in range(10, 12):
            r.setze(xx, yy, "V")
    stelle("berghoehle", 28, 11, True)
    for xx in (29, 29):
        for yy in range(13, 17):
            r.g[yy][xx] = "u"
    stelle("gipfel1", 44, 20)
    stelle("gipfel2", 30, 20)
    stelle("gipfel2", 37, 10)
    stelle("findling", 30, 14) if r.g[14][30] == "u" and r.g[15][31] == "u" else None
    stelle("findling", 44, 25)
    stelle("gipfelkreuz", 42, 12)
    for x, y in [(27, 19), (38, 16), (25, 31), (41, 31), (22, 7)]:
        if r.g[y][x] in "u.":
            stelle("steinmann", x, y)
    stelle("wegweiser", 5, 19)
    stelle("wegweiser", 27, 16)
    for art, x, y in [("bergkiefer", 2, 13), ("bergkiefer", 14, 4), ("bergkiefer", 19, 31), ("schneetanne", 28, 3), ("schneetanne", 48, 15), ("schneetanne", 30, 30),
                      ("bergkiefer", 8, 31), ("schneetanne", 40, 21)]:
        if all(r.g[y + dy][x + dx] in ".u" and (x + dx, y + dy) not in r.frei for dy in (0, 1) for dx in (0, 1)):
            stelle(art, x, y)
    for x, y in LEUTE:
        if r.g[y][x] not in FREI:
            r.g[y][x] = "." if x < 26 else "u"
        r.frei.add((x, y))
    streuen(r, 1, 25, 1, r.H - 2, "T", 0.06)
    streuen(r, 1, 25, 1, r.H - 2, "*", 0.05)
    streuen(r, 1, 25, 1, r.H - 2, "O", 0.03)
    streuen(r, 27, r.B - 2, 1, r.H - 2, "V", 0.05, auf="u")
    start = (2, 18)
    n = r.zuwachsen(start)
    for y in range(r.H):                                             # im Felsland wächst Unerreichbares zu Fels statt zu Wald
        for x in range(26, r.B):
            if r.g[y][x] == "T":
                r.g[y][x] = "V"
    raster = ["".join(z) for z in r.g]
    for x, y in LEUTE:
        assert raster[y][x] in FREI, f"mountains: Platz für Leute bei {x},{y} ist versperrt ({raster[y][x]})"
    for o in r.objekte:                                              # vor Hütte, Stollen und Höhle muss man stehen können
        if o["art"] in ("berghuette", "stollen", "berghoehle"):
            assert raster[o["y"] + 2][o["x"] + 1] in FREI, f"mountains: kein Platz vor {o['art']}"
    print("\n".join(raster))
    print(f"mountains: begehbar {n} Felder, {len(r.objekte)} Objekte")
    ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "mountains.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"breite": r.B, "hoehe": r.H, "raster": raster, "gebiete": {"slopes": [1, 1, 25, r.H - 2], "peaks": [26, 1, r.B - 2, r.H - 2]},
                   "objekte": r.objekte, "start": list(start), "bild": "/bestiarium/karten/mountains.png"}, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    gebirge()
    karten = {k["bild"].rsplit("/", 1)[1][:-4]: k for k in (eishoehle(), stollen())}
    ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", "berghoehlen.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump(karten, f, ensure_ascii=False, indent=1)
    for kennung, k in karten.items():      # Prüfung: Die Tür liegt auf Boden, kein Objekt versperrt den Weg dorthin
        for x, y in (k["start"], k["tueren"][0]["p"]):
            assert k["raster"][y][x] in BODEN, kennung
        assert sum(z.count("u") + z.count("y") for z in k["raster"]) > 150, kennung
    print(len(karten), "Höhlen nach", os.path.normpath(ziel))
