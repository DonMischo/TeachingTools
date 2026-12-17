"""Raster der Hauptstadt »Aldermark« → frontend/src/lib/bestiarium/karten/city.json

Die Stadt ist der Knotenpunkt: Von jedem Teleportstein kommt man hierher zurück. Eine mittelalterliche Burgstadt:
Im Norden thront die Burg in ihrem eigenen Mauerring (Burghof, Tor, Rampe hinab zum Markt), darunter der
gepflasterte Marktplatz mit Brunnen und Ständen zwischen Rathaus und Gildenhaus, im Nordwesten die Kathedrale
am Domplatz, östlich des Kanals die Große Bibliothek (Lexi). Dicht gereihte Fachwerkhäuser an Gassen, die nicht
alle gerade laufen: Die Hauptstraße knickt zwischen Südtor und Markt, kleine Gassen verbinden die Zeilen.
Ringsum die Stadtmauer mit runden Wehrtürmen, davor Kornfelder, Wiese und Bäume; durch das Südtor geht es ins Dorf.

Zeichen: . Wiese  , Weg  s Pflaster  b Brücke  f Kornfeld  * Blumen  (begehbar)
         # Mauer  ~ Kanal  T Baum  g Garten/Hof hinter den Häusern  H Gebäude  Y Wehrturm  w Brunnen  W Marktstand
         o Straßenmöbel (Laterne, Fahne, Heu, Karren)
Alle Häuser blicken nach Süden: Die Tür liegt an der Gasse (Feld x + b // 2 unter der Vorderkante), der hohe
Baukörper ragt nach Norden über den Hof. Wie hoch ein Haus wird, richtet sich danach, wie viel Hof hinter ihm liegt:
So verdeckt kein Dach die nächste Gasse ganz.
Am Ende wird geprüft, dass man vom Start jede Tür, den Stein, das Tor und den Ausgang erreicht, ohne über ein
Türfeld laufen zu müssen, und dass es keine abgeschnittenen begehbaren Felder gibt.

Danach: python scripts/bestiarium/welt_verbinden.py && python scripts/bestiarium/karte_malen.py city

Aufruf: python scripts/bestiarium/stadt_raster.py
"""
import json
import os
import random

B, H = 76, 58
BODEN = set(".,bf:*sxyu/")
rnd = random.Random(1203)
g = [["." for _ in range(B)] for _ in range(H)]
objekte = []
tueren = []        # Türfelder aller betretbaren Gebäude (zur Prüfung)


def rect(x0, y0, x1, y1, z, nur=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if nur is None or g[y][x] in nur:
                g[y][x] = z


def streue(x0, y0, x1, y1, z, anteil, nur="g"):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if g[y][x] in nur and rnd.random() < anteil:
                g[y][x] = z


# ── Umland: Waldsaum am Kartenrand, Kornfelder, Wiese ──
MX0, MY0, MX1, MY1 = 6, 6, 69, 50          # Stadtmauer
TOR = (37, 38)                              # Durchfahrt des Südtors (zwei Felder)
for y in range(H):
    for x in range(B):
        d = min(x, y, B - 1 - x, H - 1 - y)
        if d == 0 or (d == 1 and rnd.random() < 0.6):
            g[y][x] = "T"
streue(22, 1, 51, 4, "T", 0.8, nur=".")     # Wald hinter der Burg
for x0, y0, x1, y1 in ((2, 8, 4, 15), (2, 19, 4, 27), (2, 31, 4, 38), (2, 42, 4, 48),            # Westen
                       (71, 8, 73, 15), (71, 19, 73, 26), (71, 30, 73, 38), (71, 42, 73, 48),    # Osten
                       (8, 2, 20, 4), (58, 2, 67, 4),                                            # Norden
                       (8, 54, 20, 56), (23, 54, 34, 56), (41, 54, 49, 56), (56, 54, 67, 56)):   # Süden
    rect(x0, y0, x1, y1, "f", nur=".T" if y0 > 50 else ".")
for y in range(H):
    for x in range(B):
        if g[y][x] == "." and not (MX0 <= x <= MX1 and MY0 <= y <= MY1):
            w = rnd.random()
            g[y][x] = "T" if w < 0.10 else "*" if w < 0.22 else "."

# ── Stadtmauer, dahinter erst einmal alles Garten ──
rect(MX0, MY0, MX1, MY1, "#")
rect(MX0 + 1, MY0 + 1, MX1 - 1, MY1 - 1, "g")

# ── Gassen und Plätze (Pflaster) ──
S = lambda x0, y0, x1, y1: rect(x0, y0, x1, y1, "s")
S(7, 24, 68, 25)            # Obere Gasse: Domplatz – Markt – Brücke – Bibliothek
S(8, 20, 22, 23)            # Domplatz
S(22, 14, 22, 19); S(22, 14, 26, 15)   # Domhof: Gässchen und Höfchen neben der Kathedrale
S(28, 15, 47, 18)           # Burghof
S(37, 19, 38, 23)           # Burgtor und Rampe hinab zum Markt
S(29, 24, 46, 31)           # Marktplatz
S(48, 26, 51, 29)           # Steinplatz am Kanal
S(47, 30, 53, 31)           # Fischgasse: Markt – Kai
S(52, 24, 53, 31); S(50, 30, 51, 49)   # Westkai (folgt dem Knick des Kanals)
S(56, 14, 57, 35); S(54, 34, 55, 49)   # Ostkai
S(56, 24, 68, 27)           # Bibliotheksplatz
S(56, 14, 68, 15)           # Kanalgasse
S(56, 32, 68, 33); S(56, 38, 68, 39); S(56, 44, 68, 45); S(68, 28, 68, 45)   # Ostviertel mit Mauergasse
S(7, 30, 28, 31)            # Bäckergasse
S(7, 36, 51, 37)            # Mittelgasse
S(9, 36, 14, 39)            # Brunnenplatz
S(7, 42, 51, 43)            # Untere Gasse
S(33, 32, 34, 43)           # Hauptstraße: Markt – Untere Gasse (versetzt zum Tor)
S(33, 44, 42, 48)           # Torplatz
S(TOR[0], 49, TOR[1], MY1)  # Durchfahrt
S(23, 48, 32, 49); S(43, 48, 51, 49)   # Mauergasse im Süden
for x, y0, y1 in ((17, 26, 29), (22, 32, 35), (12, 40, 41), (23, 44, 47), (24, 38, 41), (44, 38, 41), (45, 32, 35)):
    S(x, y0, x, y1)         # schmale Durchgänge zwischen den Zeilen

# ── Kanal: kommt von Norden, knickt auf Höhe des Markts und verlässt die Stadt im Süden; zwei Brücken ──
rect(54, 0, 55, 33, "~")
rect(52, 32, 53, H - 1, "~")
rect(54, 24, 55, 25, "b")
rect(52, 44, 53, 45, "b")

# ── Burgbezirk: eigener Mauerring auf der Anhöhe im Norden ──
BX0, BX1, BY1 = 27, 48, 19
rect(BX0, MY0, BX0, BY1, "#"); rect(BX1, MY0, BX1, BY1, "#"); rect(BX0, BY1, BX1, BY1, "#")
S(37, BY1, 38, BY1)
rect(36, 20, 36, 23, "#"); rect(39, 20, 39, 23, "#")     # Wangenmauern der Rampe


def bau(typ, x, y, b, t=2, tiefe=None, **mehr):
    """Gebäude mit Grundriss b × t an (x, y); die Tür liegt im Feld x + b // 2 unter der Vorderkante.
    tiefe: so weit reicht der Baukörper nach Norden (Kathedrale, Bibliothek, Hallen sind tiefer als ihre zwei
    Felder Fassade); diese Felder werden ebenfalls versperrt, das Objekt selbst bleibt b × 2."""
    oben = y + t - (tiefe or t)
    for yy in range(oben, y + t):
        for xx in range(x, x + b):
            if g[yy][xx] != "g":
                raise SystemExit(f"{typ} bei {x},{y}: Feld {xx},{yy} ist nicht frei ({g[yy][xx]})")
            g[yy][xx] = "H"
    o = {"art": "bau", "typ": typ, "x": x, "y": y, "b": b, "saat": rnd.randrange(10 ** 6), **mehr}
    if t != 2:
        o["t"] = t
    objekte.append(o)
    if mehr.get("innen"):
        tueren.append((x + b // 2, y + t, mehr["innen"]))
    return o


DAECHER = ["rot"] * 9 + ["orange"] * 3 + ["schiefer", "blau", "gruen"]
MARKISEN = [["#d83030", "#f8f0e0"], ["#2a7ad0", "#f8f0e0"], ["#e0a020", "#f8f0e0"], ["#30a060", "#f8f0e0"]]


def hof_dahinter(x, y, b):
    """Wie viele Reihen hinter dem Haus sind versperrt (Hof, Mauer, andere Häuser)?"""
    n = 0
    while n < 8 and y - 1 - n >= 0 and all(g[y - 1 - n][xx] not in BODEN for xx in range(x, x + b)):
        n += 1
    return n


def form(b, hof):
    """Stockwerke und Dachform: so hoch, wie es geht, ohne die Gasse dahinter zu verdecken. Ein Giebel ist oben
    schmal und verdeckt wenig, er zählt deshalb nur mit gut der Hälfte seiner Höhe; jedes vierte Haus darf höher."""
    grenze = hof + (1.7 if rnd.random() < 0.25 else 0.9)
    wahl = [(st, gi) for st in (2, 3, 4) for gi in (False, True) if st + (0.6 * (b / 2 + 0.2) if gi else 1.5) - 2 <= grenze]
    if not wahl:
        return 2, False
    return rnd.choices(wahl, [{2: 1, 3: 3, 4: 4}[st] * (0.8 if gi else 1) for st, gi in wahl])[0]


def zeile(y, x0, x1, laeden=0.3):
    """Füllt die Zeile nördlich einer Gasse lückenlos mit Fachwerkhäusern (3 bis 5 Felder breit)."""
    x = x0
    while x <= x1:
        frei = lambda xx: xx <= x1 and g[y][xx] == "g" and g[y + 1][xx] == "g" and g[y + 2][xx] == "s"
        if not frei(x):
            x += 1
            continue
        n = 0
        while frei(x + n):
            n += 1
        while n >= 3:
            b = rnd.choice([b for b in (3, 3, 4, 4, 5) if n - b == 0 or n - b >= 3])
            stock, giebel = form(b, hof_dahinter(x, y, b))
            mehr = {"stock": stock, "dach": rnd.choice(DAECHER), "giebel": giebel}
            if rnd.random() < laeden:
                mehr["laden"] = rnd.choice(MARKISEN)
            bau("fachwerk", x, y, b, **mehr)
            x += b
            n -= b
        x += max(n, 1)


# ── Große Bauten ──
bau("burg", 32, 7, 12, t=8, innen="rittersaal", kennung="burg", name={"de": "Burg Aldermark: Rittersaal", "en": "Aldermark Castle: great hall"})
bau("kathedrale", 10, 18, 11, tiefe=8, innen="kathedrale", name={"de": "Kathedrale", "en": "Cathedral"})
bau("rathaus", 28, 22, 8, tiefe=3, innen="rathaus", name={"de": "Rathaus", "en": "Town hall"})
bau("gildenhaus", 40, 22, 6, tiefe=3, dach="violett", innen="gildenhaus", name={"de": "Gildenhaus", "en": "Guild hall"})
bau("bibliothek", 59, 22, 9, tiefe=5, innen="bibliothek", name={"de": "Große Bibliothek", "en": "Great Library"})
bau("fachwerk", 28, 40, 5, stock=3, dach="rot", giebel=False, laden=["#e0a020", "#f8f0e0"], innen="wirtshaus",
    name={"de": "Wirtshaus »Zum goldenen Greif«", "en": "The Golden Griffin inn"})
bau("schmiede", 35, 40, 4, stock=2, dach="schiefer", giebel=True, innen="schmiede", name={"de": "Schmiede", "en": "Smithy"})
bau("baeckerei", 23, 22, 5, stock=3, dach="orange", giebel=True, laden=["#d83030", "#f8f0e0"], innen="backstube",
    name={"de": "Bäckerei", "en": "Bakery"})
bau("handwerker", 23, 12, 4, stock=3, dach="gruen", giebel=True)   # Handwerker für Fallen und Köder im Domhof

# ── Häuserzeilen: jede blickt nach Süden auf ihre Gasse ──
zeile(22, 46, 53, laeden=0.6)          # am Markt, östlich des Gildenhauses
zeile(28, 7, 28, laeden=0.45)          # Bäckergasse
zeile(34, 7, 49, laeden=0.35)          # Mittelgasse
zeile(40, 7, 49, laeden=0.3)           # Untere Gasse
zeile(46, 24, 32); zeile(46, 43, 49)   # Mauergasse
zeile(12, 58, 67)                      # Kanalgasse
for o in objekte:                      # Gerberei und Mühle am Kanal (Wasser für Felle und Mühlrad)
    if (o["x"], o["y"]) == (58, 12):
        o["typ"] = "gerberei"
    elif (o["x"], o["y"]) == (63, 12):
        o["typ"] = "muehle"
zeile(30, 58, 67); zeile(36, 56, 67); zeile(42, 56, 67)   # Ostviertel
# Wohnhäuser zum Betreten: jedes fünfte Fachwerkhaus
n = 0
for o in objekte:
    if o["typ"] == "fachwerk" and "innen" not in o:
        n += 1
        if n % 5 == 2:
            o["innen"] = "wohnhaus"
            o["name"] = {"de": "Wohnhaus", "en": "House"}
            tueren.append((o["x"] + o["b"] // 2, o["y"] + 2, "wohnhaus"))

# ── Südtor: Durchfahrt in der Mauer, Torhaus mit zwei Türmen (drei Felder tief) ──
for x0, x1 in ((34, 36), (39, 41)):
    rect(x0, MY1 - 1, x1, MY1, "H")
    rect(x0, MY1 + 1, x1, MY1 + 1, "g")        # die Türme wölben sich vor die Mauer: versperrt, aber Wiese
S(33, 49, 33, 49); S(42, 49, 42, 49)
objekte.append({"art": "bau", "typ": "stadttor", "x": 34, "y": MY1 - 1, "b": 8, "saat": 7, "tor": True})
rect(TOR[0], MY1 + 1, TOR[1], H - 1, ",")      # Weg vom Tor zum Kartenrand: dort liegt der Ausgang ins Dorf
rect(8, 52, 67, 52, ".", nur="T")              # Wiesenstreifen vor der Südmauer
rect(8, 53, 67, 53, ",", nur=".*Tf")           # Feldweg vor der Südmauer
rect(52, 53, 53, 53, "b")                      # Steg über den Fluss
AUSGANG = (TOR[0], H - 1)

# ── Wehrtürme (2 × 2) auf der Mauer: an den Ecken und etwa alle zehn bis zwölf Felder ──
TUERME = ([(x, MY0 - 1) for x in (5, 16, 26, 48, 56, 69)] + [(x, MY1) for x in (5, 16, 26, 50, 54, 62, 69)]
          + [(5, y) for y in (17, 28, 39)] + [(69, y) for y in (17, 28, 39)] + [(26, BY1), (48, BY1)])
for x, y in TUERME:
    rect(x, y, x + 1, y + 1, "Y")
    objekte.append({"art": "bau", "typ": "wehrturm", "x": x, "y": y, "b": 2, "t": 2, "saat": rnd.randrange(10 ** 6)})

# ── Marktplatz: Brunnen, Stände; Brunnen am Brunnenplatz ──
rect(36, 27, 38, 28, "w")
objekte.append({"art": "brunnen", "x": 36, "y": 27})
for x in (30, 41):
    rect(x, 27, x + 4, 30, "W")
    objekte.append({"art": "stand", "x": x, "y": 27})
rect(11, 37, 13, 38, "w")
objekte.append({"art": "brunnen", "x": 11, "y": 37})
STEIN = [49, 27]
START = [37, 30]

# ── Grün: Domgarten, Burggarten, Kanalufer, Obstgarten, Höfe; Bäume auf den Plätzen ──
streue(7, 7, 26, 19, "T", 0.42)
streue(28, 7, 31, 14, "T", 0.35); streue(44, 7, 47, 14, "T", 0.35)
streue(49, 7, 53, 21, "T", 0.45); streue(56, 7, 68, 11, "T", 0.4); streue(56, 16, 58, 23, "T", 0.4)
streue(56, 46, 68, 49, "T", 0.55)
streue(7, 7, 68, 49, "T", 0.05)
for x, y in ((8, 21), (21, 21), (58, 26), (66, 26), (34, 45)):   # je zwei Felder: so wächst ein richtiger Baum
    rect(x, y, x, y + 1, "T")
rect(47, 26, 47, 29, "T")                                       # Baumreihe zwischen Markt und Steinplatz

# ── Park im Südwesten: Hecke, Rundweg um den Teich, dichte Bäume und Blumen ──
rect(7, 44, 22, 49, ".")
rect(7, 44, 22, 44, "g"); rect(7, 49, 22, 49, "T"); rect(7, 45, 7, 48, "T"); rect(22, 45, 22, 48, "T")
rect(8, 45, 21, 45, ","); rect(8, 48, 21, 48, ","); rect(8, 45, 8, 48, ","); rect(21, 45, 21, 48, ",")
rect(14, 44, 15, 44, ","); g[46][22] = ","
rect(10, 46, 13, 47, "~")
for x in range(9, 21):
    for y in (46, 47):
        if g[y][x] == ".":
            w = rnd.random()
            g[y][x] = "T" if w < 0.5 else "*" if w < 0.85 else "."
rect(16, 46, 17, 47, "*")


def moebel(art, x, y):
    """Straßenmöbel auf einem freien begehbaren Feld; es versperrt sein Feld."""
    w = 2 if art == "karren" else 1
    for xx in range(x, x + w):
        if g[y][xx] not in BODEN or (xx, y) in {(tx, ty) for tx, ty, _ in tueren} or [xx, y] in (STEIN, START):
            raise SystemExit(f"{art} bei {xx},{y}: Feld nicht frei ({g[y][xx]})")
        g[y][xx] = "o"
    objekte.append({"art": art, "x": x, "y": y})


def laternen(y, xs):
    """Laternen auf der Südseite einer Gasse, nie gegenüber einer Haustür."""
    for x in xs:
        if g[y][x] == "s" and g[y - 1][x] == "s" and all((x + dx, y - 1) not in {(tx, ty) for tx, ty, _ in tueren} for dx in (-1, 0, 1)):
            moebel("laterne", x, y)


laternen(25, (9, 15, 21, 27, 48))                        # Obere Gasse
laternen(31, (10, 20)); laternen(37, (8, 18, 27, 40, 48)); laternen(43, (10, 19, 27, 46)); laternen(49, (29, 46))
laternen(33, (60, 66)); laternen(39, (61, 67)); laternen(45, (60, 66)); laternen(15, (61, 66))
for x, y in ((35, 26), (39, 26), (35, 31), (39, 31),     # Markt, um den Brunnen
             (48, 26), (50, 26),                         # Steinplatz
             (31, 15), (44, 15), (33, 18), (42, 18),     # Burghof
             (13, 20), (17, 20),                         # Domplatz, beiderseits des Portals
             (61, 27), (65, 27),                         # Bibliotheksplatz
             (34, 39), (33, 47), (42, 44),               # Hauptstraße und Torplatz
             (52, 28), (51, 40), (54, 41), (57, 20)):    # Kais
    moebel("laterne", x, y)
for x, y in ((36, 15), (40, 15), (36, 18), (39, 18),     # Burgtor und Tor zum Burghof
             (36, 46), (39, 46), (36, 52), (39, 52)):    # Südtor innen (vor den Tortürmen) und außen
    moebel("fahne", x, y)
moebel("karren", 42, 31); moebel("heu", 44, 31)          # am Markt
moebel("karren", 29, 17); moebel("heu", 28, 16); moebel("heu", 28, 17)   # Stall im Burghof
moebel("karren", 40, 45); moebel("heu", 42, 45)          # Torplatz
moebel("karren", 43, 52); moebel("heu", 45, 52)          # vor dem Tor
for x, y in ((5, 12), (5, 23), (5, 34), (5, 45), (70, 11), (70, 22), (70, 35), (70, 46), (13, 5), (62, 5), (22, 52), (60, 52)):
    if g[y][x] in ".*T":
        g[y][x] = "."
        moebel("heu", x, y)


# ── Prüfung: alles erreichbar, keine abgeschnittenen Felder ──
def flut(start, gesperrt=()):
    gesehen, offen = {tuple(start)}, [tuple(start)]
    while offen:
        x, y = offen.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if 0 <= n[0] < B and 0 <= n[1] < H and n not in gesehen and n not in gesperrt and g[n[1]][n[0]] in BODEN:
                gesehen.add(n)
                offen.append(n)
    return gesehen


# Abgeschnittene Flecken im Grünen (zwischen Bäumen am Rand, im Park) wachsen zu; im Pflaster wären sie ein Planungsfehler
erreicht = flut(START)
for y in range(H):
    for x in range(B):
        if g[y][x] in BODEN and (x, y) not in erreicht:
            if g[y][x] == "s":
                raise SystemExit(f"Pflaster bei {x},{y} ist vom Start aus nicht erreichbar")
            g[y][x] = "T"
tuerfelder = {(x, y) for x, y, _ in tueren}
for x, y, name in tueren:
    if g[y][x] not in BODEN:
        raise SystemExit(f"Tür {name} bei {x},{y}: Feld davor ist versperrt ({g[y][x]})")
ohne_tueren = flut(START, tuerfelder | {tuple(STEIN)})      # niemand soll durch ein Türfeld oder den Stein laufen müssen
neben = lambda x, y: any((x + dx, y + dy) in ohne_tueren for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
for x, y, name in tueren:
    if not neben(x, y):
        raise SystemExit(f"Tür {name} bei {x},{y} ist nicht erreichbar")
ziele = {"Stein (Ankunftsfeld)": (STEIN[0], STEIN[1] + 1), "Südtor": (TOR[0], MY1), "Ausgang": AUSGANG, "Burghof": (38, 16)}
for name, p in ziele.items():
    if p not in ohne_tueren:
        raise SystemExit(f"{name} bei {p} ist vom Start aus nicht erreichbar, ohne über ein Türfeld zu laufen")
if g[STEIN[1]][STEIN[0]] not in BODEN or g[START[1]][START[0]] not in BODEN:
    raise SystemExit("Stein oder Start stehen nicht frei")
# Der Ausgang muss für welt_verbinden.py die billigste Spalte am Südrand sein: kein anderer Weg reicht bis zum Rand
for x in range(int(0.4 * B), int(0.6 * B) + 1):
    if x not in TOR and (g[H - 1][x] in BODEN or g[H - 2][x] in ",s"):
        raise SystemExit(f"Südrand bei {x}: hier entstünde ein zweiter Ausgang")

karte = {
    "breite": B, "hoehe": H, "raster": ["".join(z) for z in g],
    "gebiete": {}, "objekte": objekte, "start": START, "stein": STEIN,
    "bild": "/bestiarium/karten/city.png",
}
ziel = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "frontend", "src", "lib", "bestiarium", "karten", "city.json")
json.dump(karte, open(ziel, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(ziel, len(objekte), "Objekte,", sum(o.get("typ") == "fachwerk" for o in objekte), "Fachwerkhäuser,", len(tueren), "Türen")
print("\n".join(karte["raster"]))
