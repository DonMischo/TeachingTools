"""Topografie: Höhenstufen, Klippen und Treppen für eine Regionskarte (docs/bestiarium-topografie-iso.md, Abschnitt 1).

Liest frontend/src/lib/bestiarium/karten/<region>.json und schreibt sie zurück mit
  stufen        je Feld eine Ziffer 0–3 (Höhenstufe), gleich groß wie das Raster
  raster        mit Klippen »K« (nicht begehbar) und Treppen »/« (begehbar) an den Stufenkanten
  raster_eben   das Raster ohne Stufen: Davon geht jeder neue Lauf aus, so lässt sich das Skript beliebig oft aufrufen

Regeln:
  - Ein Feld wird Klippe, wenn eines seiner acht Nachbarfelder tiefer liegt. Das Klippenband liegt also auf der oberen Stufe und ist ein Feld
    breit; acht Nachbarn, damit man nicht schräg zwischen zwei Klippenfeldern hindurchschlüpft.
  - Wege und Brücken, die die Stufe wechseln, werden Treppen. Bauwerke (Häuser, Bäume, Stümpfe …) bleiben, was sie sind: Sie sperren ohnehin.
  - Eben bleibt: der Rand (das Umland in umland.ts liegt auf Stufe 0), Wasser samt Ufer, Bauwerke samt einem Feld Rand, Start, Teleportstein,
    Türen, Ausgänge, die Leute (DORFLEUTE in welt.ts) und Ereignisorte (ereignisse.ts).
  - Zum Schluss: Ist etwas Begehbares vom Start aus nicht mehr erreichbar, wird eine Klippe zwischen ihm und dem Erreichbaren zur Treppe.

Aufruf: python scripts/bestiarium/topografie.py forest   danach: python scripts/bestiarium/karte_malen.py forest
"""
import json
import os
import re
import sys
from collections import deque

import numpy as np

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KARTEN = os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "karten")
LIB = os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium")

BEGEHBAR = set(".,bf:*sxyu/")
WEG = set(",b")
#: Grundriss der Objekte (wie GROESSE in wald_raster.py und den anderen Rasterskripten); unbekannte zählen als ein Feld
GROESSE = {"haus": (5, 4), "hof": (5, 4), "baum": (2, 2), "stumpf": (2, 2), "fels": (2, 2), "stamm": (3, 1), "brunnen": (3, 2),
           "turm": (3, 4), "gruft": (2, 2), "tropfstein": (2, 2), "kristall": (2, 2), "grab": (2, 2), "grab2": (2, 2), "falltuer": (2, 2),
           "ritualkreis": (3, 3)}

#: Höhenprofile je Region: höchste Stufe, Körnung des Rauschens (Felder), Mindestgröße einer Stufeninsel, Abstand zum Rand mit Stufe 0,
#: Breite des Tals am Wasser (tal), Saat, Verstärkung des Rauschens (hub), Mindestbreite einer Stufe (breite); optional Rundung der Umrisse
#: (rund, Radius) und Wackeln der Abstände zu Wasser und Rand (wackel, Felder)
PROFILE = {
    "forest": {"max": 2, "koernung": 11, "insel": 14, "rand": 4, "tal": 6, "saat": 42, "hub": 1.45, "breite": 5},
    # dichte Wälder: Hügel wie im Wald
    "dark_forest": {"max": 2, "koernung": 11, "insel": 14, "rand": 4, "tal": 6, "saat": 7, "hub": 1.45, "breite": 5},
    "mythic_forest": {"max": 2, "koernung": 12, "insel": 14, "rand": 4, "tal": 6, "saat": 11, "hub": 1.4, "breite": 5},
    "rainforest": {"max": 2, "koernung": 10, "insel": 14, "rand": 4, "tal": 5, "saat": 23, "hub": 1.45, "breite": 5},
    # offene Weiten: Dünen und Schneefelder in breiten Stufen
    "desert": {"max": 2, "koernung": 14, "insel": 18, "rand": 4, "tal": 5, "saat": 5, "hub": 1.35, "breite": 6},
    "ice": {"max": 2, "koernung": 13, "insel": 18, "rand": 4, "tal": 5, "saat": 9, "hub": 1.35, "breite": 6},
    # nass oder still: nur eine Stufe, flache Hügel
    "moor": {"max": 1, "koernung": 12, "insel": 16, "rand": 4, "tal": 4, "saat": 3, "hub": 1.3, "breite": 5},
    # (Gewässer: fast nur Wasser und Ufer, dort bleibt alles eben)
    # Gebirge: Wiese im Westen, eine Stufe höher der Fels im Osten (die Karte ist schon ein Labyrinth aus Felswänden)
    "mountains": {"max": 1, "koernung": 12, "insel": 8, "rand": 1, "tal": 1, "saat": 31, "hub": 1.0, "breite": 3, "kante": 25.5},
    "graveyard": {"max": 1, "koernung": 12, "insel": 16, "rand": 4, "tal": 4, "saat": 17, "hub": 1.3, "breite": 5},
}


def leute_und_ereignisse(region):
    """Feste Felder aus dem Spielcode: Leute der Region (DORFLEUTE in welt.ts) und Ereignisorte (ereignisse.ts)"""
    punkte = []
    welt = open(os.path.join(LIB, "welt.ts"), encoding="utf-8").read()
    m = re.search(r"^  %s: \[\n(.*?)^  \],?$" % re.escape(region), welt, re.S | re.M)
    if m:
        punkte += [(int(a), int(b)) for a, b in re.findall(r"\bp: \[(\d+), (\d+)\]", m.group(1))]
    ereignisse = open(os.path.join(LIB, "ereignisse.ts"), encoding="utf-8").read()
    punkte += [(int(a), int(b)) for a, b in re.findall(r'ort: "%s", p: \[(\d+), (\d+)\]' % re.escape(region), ereignisse)]
    return punkte


def rauschen(rng, h, w, koernung):
    """Weiches Rauschen 0 … 1: grobes Zufallsgitter, bikubisch-ähnlich (geglättet) hochgerechnet, zwei Oktaven"""
    def oktave(k):
        gh, gw = h // k + 3, w // k + 3
        g = rng.random((gh, gw))
        ys, xs = np.arange(h) / k, np.arange(w) / k
        y0, x0 = ys.astype(int), xs.astype(int)
        ty, tx = ys - y0, xs - x0
        ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
        a, b = g[y0][:, x0], g[y0][:, x0 + 1]
        c, d = g[y0 + 1][:, x0], g[y0 + 1][:, x0 + 1]
        oben = a + (b - a) * tx[None, :]
        unten = c + (d - c) * tx[None, :]
        return oben + (unten - oben) * ty[:, None]
    r = oktave(koernung) * 0.7 + oktave(max(2, koernung // 2)) * 0.3
    return (r - r.min()) / max(1e-6, r.max() - r.min())


def abstand_zu(maske):
    """Schachbrett-Abstand (Felder) jedes Feldes zur nächsten markierten Zelle"""
    H, W = maske.shape
    d = np.full((H, W), 10 ** 6, dtype=int)
    q = deque()
    for y, x in zip(*np.nonzero(maske)):
        d[y, x] = 0
        q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                a, b = y + dy, x + dx
                if 0 <= a < H and 0 <= b < W and d[a, b] > d[y, x] + 1:
                    d[a, b] = d[y, x] + 1
                    q.append((a, b))
    return d


def kleine_inseln(stufe, mindest):
    """Stufeninseln unter `mindest` Feldern gehen in der häufigsten Nachbarstufe auf (sonst stünden überall einzelne Klippenfelder)"""
    H, W = stufe.shape
    for _ in range(4):
        gesehen = np.zeros((H, W), dtype=bool)
        geaendert = False
        for y in range(H):
            for x in range(W):
                if gesehen[y, x]:
                    continue
                s, teil, q = stufe[y, x], [], deque([(y, x)])
                gesehen[y, x] = True
                nachbarn = {}
                while q:
                    a, b = q.popleft()
                    teil.append((a, b))
                    for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= c < H and 0 <= d < W:
                            if stufe[c, d] == s and not gesehen[c, d]:
                                gesehen[c, d] = True
                                q.append((c, d))
                            elif stufe[c, d] != s:
                                nachbarn[stufe[c, d]] = nachbarn.get(stufe[c, d], 0) + 1
                if len(teil) < mindest and nachbarn:
                    neu = max(nachbarn, key=nachbarn.get)
                    for a, b in teil:
                        stufe[a, b] = neu
                    geaendert = True
        if not geaendert:
            break
    return stufe


def erreichbar(R, start):
    H, W = len(R), len(R[0])
    da = {tuple(start)}
    q = deque([tuple(start)])
    while q:
        x, y = q.popleft()
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= a < W and 0 <= b < H and (a, b) not in da and R[b][a] in BEGEHBAR:
                da.add((a, b))
                q.append((a, b))
    return da


def topografie(karte, region, profil):
    eben = karte["raster"]
    if karte.get("raster_eben"):
        # Was später am Raster geändert wurde (welt_verbinden.py), bleibt; nur Klippen und Treppen kommen aus dem ebenen Raster
        eben = ["".join(e if r in "K/" else r for r, e in zip(zr, ze)) for zr, ze in zip(karte["raster"], karte["raster_eben"])]
    R = [list(z) for z in eben]
    H, W = len(R), len(R[0])
    rng = np.random.default_rng(profil["saat"])
    # 1. Höhenfeld: Rauschen, im Tal am Wasser und zum Rand hin flach
    h = rauschen(rng, H, W, profil["koernung"])
    wasser = np.array([[z == "~" or z == "b" for z in zeile] for zeile in R])
    rand = np.zeros((H, W), dtype=bool)
    rand[0, :] = rand[-1, :] = rand[:, 0] = rand[:, -1] = True
    # Die Abstände zu Wasser und Rand wackeln mit eigenem Rauschen, sonst laufen die Stufenkanten schnurgerade neben Fluss und Kartenrand her
    wackel = profil.get("wackel", 5)
    w1, w2 = (rauschen(rng, H, W, 7) - 0.5) * 2 * wackel, (rauschen(rng, H, W, 6) - 0.5) * 2 * wackel
    if wasser.any():
        tal = np.clip((abstand_zu(wasser) - 1 + w1) / max(1, profil["tal"]), 0, 1)
        h = h * (0.1 + 0.9 * tal * tal * (3 - 2 * tal))
    if profil.get("kante") is not None:   # Gebirge: westlich der Spalte `kante` Tal, östlich ein Stockwerk höher (das Rauschen wackelt nur am Übergang)
        ost = np.clip((np.arange(W)[None, :] - profil["kante"] + w1 * 0.4) / 3 + 0.5, 0, 1)
        h = np.minimum(ost * ost * (3 - 2 * ost), 1.0) * 0.99
    r = np.clip((abstand_zu(rand) - profil["rand"] + w2) / 4, 0, 1)
    h = h * r * r * (3 - 2 * r)
    stufe = np.clip(np.floor(h * (profil["max"] + 1) * profil.get("hub", 1.15)), 0, profil["max"]).astype(int)
    stufe[wasser] = 0
    # Runde Umrisse: je Stufe erst schließen (Buchten füllen), dann öffnen (Zipfel kappen), mit einer runden Scheibe. Vor der Schleife darf
    # das auch heben; danach wird nur noch gesenkt
    r = profil.get("rund", 2)
    for L in range(1, profil["max"] + 1):
        m = schrumpfen(wachsen(stufe >= L, r), r)
        m = wachsen(schrumpfen(m, r), r)
        stufe = np.where(m, np.maximum(stufe, L), np.minimum(stufe, L - 1))
    stufe = kleine_inseln(stufe, profil["insel"])
    # 2.–4. Senken bis nichts mehr geschieht. Jeder Schritt senkt nur, also endet die Schleife.
    fest = [tuple(karte["start"])] + ([tuple(karte["stein"])] if karte.get("stein") else [])
    fest += [tuple(t["p"]) for t in karte.get("tueren", [])] + [tuple(a["p"]) for a in karte.get("ausgaenge", [])]
    fest += leute_und_ereignisse(region)
    # Flächen, die eben liegen: feste Felder als runde Scheibe (Radius 2), Bauwerke mit einem Feld Rand (eckig: auch die Ecken des Bauwerks
    # dürfen keinen tieferen Nachbarn haben)
    rechtecke = [[(x + dx, y + dy) for dx, dy in scheibe(2)] for x, y in fest]
    objekt_felder = set()
    for o in karte.get("objekte", []):
        b, t = GROESSE.get(o["art"], (1, 1))
        rechtecke.append([(xx, yy) for yy in range(o["y"] - 1, o["y"] + t + 1) for xx in range(o["x"] - 1, o["x"] + b + 1)])
        objekt_felder |= {(xx, yy) for yy in range(o["y"], o["y"] + t) for xx in range(o["x"], o["x"] + b)}
    ufer = abstand_zu(wasser) <= 1 if wasser.any() else np.zeros((H, W), dtype=bool)
    nullen = ufer | (abstand_zu(rand) < 2)
    E = [list(z) for z in eben]
    geht = np.array([[z in BEGEHBAR for z in zeile] for zeile in E])
    weg = np.array([[z in WEG for z in zeile] for zeile in E])
    vorher = erreichbar(E, karte["start"])

    while True:
        alt = stufe.copy()
        senken(stufe, nullen, rechtecke, profil.get("breite", 5))
        band = klippenband(stufe)
        # Wege an der Kante: Treppe nur, wenn sie geradeaus von unten nach oben führt, sonst sinkt das Wegfeld
        for y, x in zip(*np.nonzero(band & weg)):
            if (x, y) not in objekt_felder and not durchgang(stufe, band, geht, x, y):
                stufe[y, x] -= 1
        if (stufe == alt).all():
            R = [zeile[:] for zeile in E]
            for y, x in zip(*np.nonzero(band)):
                if (x, y) in objekt_felder:
                    continue
                if weg[y, x]:
                    R[y][x] = "/"
                elif geht[y, x]:   # Bäume und Bauwerke an der Kante bleiben, was sie sind (sie sperren ohnehin)
                    R[y][x] = "K"
            # Erreichbarkeit: eine Klippe, die früher begehbar war und geradeaus durchführt, wird Treppe; sonst sinkt das abgeschnittene Stück
            da = erreichbar(R, karte["start"])
            fehlt = {p for p in vorher if p not in da and R[p[1]][p[0]] in BEGEHBAR}
            if not fehlt:
                break
            treppe = None
            for y, x in zip(*np.nonzero(band & geht)):
                if (x, y) in objekt_felder:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a2, b2 = (x + dx, y + dy), (x - dx, y - dy)
                    if (a2 in da and b2 in fehlt or a2 in fehlt and b2 in da) and durchgang(stufe, band, geht, x, y):
                        treppe = (x, y)
                        break
                if treppe:
                    break
            if treppe:
                weg[treppe[1], treppe[0]] = True    # zählt ab jetzt als Weg: bleibt Treppe
                continue
            # kein Durchgang: das abgeschnittene Stück (samt seinem Rand) eine Stufe tiefer
            stueck = teil_von(R, next(iter(fehlt)))
            for xx, yy in stueck:
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if 0 <= yy + dy < H and 0 <= xx + dx < W:
                            stufe[yy + dy, xx + dx] = max(0, min(stufe[yy + dy, xx + dx], stufe[yy, xx] - 1))
    pruefe(region, R, E, stufe, fest, objekt_felder)
    karte["raster_eben"] = eben
    karte["raster"] = ["".join(z) for z in R]
    karte["stufen"] = ["".join(str(v) for v in zeile) for zeile in stufe]
    return karte


def senken(stufe, nullen, rechtecke, breite):
    """Bedingungen, Hang und Mindestbreite, bis sie gelten; senkt nur"""
    H, W = stufe.shape
    while True:
        alt = stufe.copy()
        stufe[nullen] = 0
        for felder in rechtecke:   # Bauwerke samt Rand und feste Felder: eben, auf der tiefsten Stufe darunter
            ys = np.array([y for x, y in felder if 0 <= x < W and 0 <= y < H], dtype=int)
            xs = np.array([x for x, y in felder if 0 <= x < W and 0 <= y < H], dtype=int)
            if ys.size:
                stufe[ys, xs] = stufe[ys, xs].min()
        # Hang: höchstens eine Stufe über dem tiefsten der acht Nachbarn
        stufe[:] = np.minimum(stufe, nachbar_min(stufe) + 1)
        # Mindestbreite: Jede Stufe ab 1 ist mindestens `breite` Felder breit (Öffnung: erst schrumpfen, dann wachsen)
        r = breite // 2
        for L in range(1, stufe.max() + 1):
            m = stufe >= L
            offen = wachsen(schrumpfen(m, r), r)
            stufe[m & ~offen] = L - 1
        if (stufe == alt).all():
            return


def scheibe(r):
    """Versätze einer runden Scheibe mit Radius r (ganzzahlig, etwas aufgerundet: bei r = 2 ohne die vier Ecken des 5 × 5-Quadrats)"""
    return [(dx, dy) for dy in range(-r, r + 1) for dx in range(-r, r + 1) if dx * dx + dy * dy <= r * r + r]


def verschiebungen(a, r, wert, f, rund=False):
    H, W = a.shape
    p = np.pad(a, r, constant_values=wert)
    erg = a.copy()
    for dx, dy in scheibe(r) if rund else [(dx, dy) for dy in range(-r, r + 1) for dx in range(-r, r + 1)]:
        erg = f(erg, p[r + dy:r + dy + H, r + dx:r + dx + W])
    return erg


def nachbar_min(s):
    return verschiebungen(s, 1, 10 ** 6, np.minimum)


def schrumpfen(m, r):
    return verschiebungen(m, r, False, np.logical_and, rund=True)


def wachsen(m, r):
    return verschiebungen(m, r, False, np.logical_or, rund=True)


def klippenband(stufe):
    """Felder mit einem tieferen der acht Nachbarn (der Rand der Karte zählt nicht als tiefer)"""
    return nachbar_min(stufe) < stufe


def durchgang(stufe, band, geht, x, y):
    """Führt das Kantenfeld (x, y) geradeaus von einem begehbaren Feld eine Stufe tiefer auf ein begehbares Feld seiner Stufe, beide keine Kante?"""
    H, W = stufe.shape
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ux, uy, ox, oy = x + dx, y + dy, x - dx, y - dy
        if not (0 <= ux < W and 0 <= uy < H and 0 <= ox < W and 0 <= oy < H):
            continue
        if stufe[uy, ux] == stufe[y, x] - 1 and stufe[oy, ox] == stufe[y, x] and geht[uy, ux] and geht[oy, ox] \
                and not band[uy, ux] and not band[oy, ox]:
            return True
    return False


def teil_von(R, start):
    H, W = len(R), len(R[0])
    da, q = {start}, deque([start])
    while q:
        x, y = q.popleft()
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= a < W and 0 <= b < H and (a, b) not in da and R[b][a] in BEGEHBAR:
                da.add((a, b))
                q.append((a, b))
    return da


def pruefe(region, R, E, stufe, fest, objekt_felder):
    H, W = stufe.shape
    assert (stufe - nachbar_min(stufe) <= 1).all(), f"{region}: Sprung über mehr als eine Stufe"
    band = klippenband(stufe)
    geht = np.array([[z in BEGEHBAR for z in zeile] for zeile in E])
    for y in range(H):
        for x in range(W):
            if R[y][x] == "/":
                assert durchgang(stufe, band, geht, x, y), f"{region}: Treppe {(x, y)} führt nicht geradeaus"
            if band[y, x]:
                assert R[y][x] == "/" or R[y][x] not in BEGEHBAR, f"{region}: Kante {(x, y)} ist {R[y][x]!r}"
    for x, y in objekt_felder:
        assert not band[y, x], f"{region}: Bauwerk auf der Kante {(x, y)}"
    for x, y in fest:
        assert R[y][x] in BEGEHBAR and not band[y, x], f"{region}: festes Feld {(x, y)} ist {R[y][x]!r}"
    # jede Stufeninsel, auf der man stehen könnte, hat begehbare Felder abseits der Kante
    gesehen = np.zeros((H, W), dtype=bool)
    for y in range(H):
        for x in range(W):
            if gesehen[y, x]:
                continue
            teil, q = [(x, y)], deque([(x, y)])
            gesehen[y, x] = True
            while q:
                a, b = q.popleft()
                for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                    if 0 <= c < W and 0 <= d < H and not gesehen[d, c] and stufe[d, c] == stufe[y, x]:
                        gesehen[d, c] = True
                        teil.append((c, d))
                        q.append((c, d))
            if any(geht[b, a] for a, b in teil):
                assert any(R[b][a] in BEGEHBAR and R[b][a] != "/" and not band[b, a] for a, b in teil), \
                    f"{region}: Stufe {stufe[y, x]} bei {(x, y)} hat nur Kante"


def main(region):
    pfad = os.path.join(KARTEN, f"{region}.json")
    karte = json.load(open(pfad, encoding="utf-8"))
    karte = topografie(karte, region, PROFILE[region])
    with open(pfad, "w", encoding="utf-8") as f:
        json.dump(karte, f, ensure_ascii=False, indent=1)
    for z, s in zip(karte["raster"], karte["stufen"]):
        print(z, s)
    n = sum(z.count("K") for z in karte["raster"]), sum(z.count("/") for z in karte["raster"])
    print(f"{region}: {n[0]} Klippenfelder, {n[1]} Treppen")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "forest")
