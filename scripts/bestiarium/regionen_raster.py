"""Die vier Landschaften der Stufen 4 und 5 (neben der Wüste, wueste_raster.py) → frontend/src/lib/bestiarium/karten/<region>.json

  rainforest  Regenwald (Stufe 4): dichter Dschungel, ein Fluss mit Brücken, im Osten die Baumkronen mit Riesenbäumen und einer Ruine.
  sea         Meer (Stufe 4): Festland im Westen, Hafen mit Stegen und zwei Schiffen, im Osten Inseln, durch Stege verbunden.
  ice         Eis (Stufe 5): Tundra, Schneefelder und im Osten ein Gletscher mit gefrorenem See.
  sky         Himmel (Stufe 5): Wolkenfelder, im Osten der Tempelhof des Himmelreichs.

Feste Felder der Leute stehen in LEUTE (dieselben Koordinaten wie DORFLEUTE.<region> in lib/bestiarium/welt.ts).
Wege am Kartenrand legt welt_verbinden.py.

Aufruf: python scripts/bestiarium/regionen_raster.py <region|alle>   danach: welt_verbinden.py, dann karte_malen.py <region>
"""
import json
import os
import sys

from burg_friedhof_raster import oeffnen, rand, rechteck, streuen
from gewaesser_raster import ellipse
from waldarten_raster import Raster

B, H = 64, 44


def ellipse_frei(r, cx, cy, rx, ry, z, nur=None):
    ellipse(r, cx, cy, rx, ry, z, nur)
    for y in range(max(1, cy - ry), min(H - 1, cy + ry + 1)):
        for x in range(max(1, cx - rx), min(B - 1, cx + rx + 1)):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                r.frei.add((x, y))


def lichtung(r, cx, cy, rx, ry, z="."):
    """Räumt Bäume weg (Wasser bleibt)"""
    for y in range(max(1, cy - ry), min(H - 1, cy + ry + 1)):
        for x in range(max(1, cx - rx), min(B - 1, cx + rx + 1)):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and r.g[y][x] != "~":
                r.g[y][x] = z
                r.frei.add((x, y))


def schutz(r, tupel):
    frei = {(x + dx, y + dy) for x, y in tupel for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    for x, y in frei:
        if r.g[y][x] in "OT*":
            r.g[y][x] = "."


# ── Regenwald ──────────────────────────────────────────────────────────────────────────────────────────────────────────
RAINFOREST_START, RAINFOREST_STEIN = (4, 38), (8, 35)
RAINFOREST_LEUTE = {"haendler": (12, 36), "forscherin": (24, 20), "flusswaechter": (27, 37), "schamane": (47, 14), "hueter": (57, 28)}


def regenwald():
    r = Raster(B, H, 5151, lambda x: ".")
    # Fluss von Norden nach Süden
    for y in range(1, H - 1):
        x0 = 29 + round(1.5 * __import__("math").sin(y / 5))
        for x in range(x0, x0 + 3):
            r.g[y][x] = "~"
    # Wege (über dem Fluss entstehen Brücken)
    r.weg([(1, 38), (46, 38)])
    r.weg([(20, 38), (20, 20), (26, 20)])
    r.weg([(20, 20), (20, 14), (46, 14)])
    r.weg([(46, 14), (46, 38)])
    r.weg([(46, 28), (58, 28)])
    r.weg([(46, 14), (52, 14)])
    # Ruine der Baumkronen: Pflaster, Statuen, Gruft
    rechteck(r, 50, 17, 60, 24, "s", fuellen="s")
    for x in (52, 55, 58):
        r.objekt("statue" if x % 2 else "statue2", x, 18)
    r.objekt("gruft", 55, 21)
    oeffnen(r, [(x, 24) for x in (53, 54, 55)], "s")
    r.weg([(54, 25), (54, 28)])
    # Riesenbäume im Osten
    r.runde_baeume(9, 40, 62)
    for cx, cy, rx, ry in [(*RAINFOREST_START, 4, 3), (*RAINFOREST_LEUTE["haendler"], 4, 3), (*RAINFOREST_LEUTE["forscherin"], 3, 3), (27, 37, 3, 2),
                           (47, 14, 4, 3), (57, 28, 4, 3)]:
        lichtung(r, cx, cy, rx, ry)
    # dichter Dschungel
    r.baeume(lambda x: 0.46 if x < 40 else 0.30)
    for _ in range(14):
        cx, cy = r.rnd.randrange(3, 60), r.rnd.randrange(3, H - 3)
        ellipse(r, cx, cy, r.rnd.choice((1, 2)), 1, "~", nur=[".", "T"]) if (cx, cy) not in r.frei and not (28 <= cx <= 34) else None
    schutz(r, {RAINFOREST_START, RAINFOREST_STEIN, *RAINFOREST_LEUTE.values()})
    return r, RAINFOREST_START, RAINFOREST_STEIN, RAINFOREST_LEUTE, {"jungle": [1, 1, 39, H - 2], "canopy": [40, 1, B - 2, H - 2]}


# ── Meer ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
SEA_START, SEA_STEIN = (5, 22), (7, 19)
SEA_LEUTE = {"haendler": (13, 21), "fischerin": (9, 33), "kapitaen": (33, 12), "leuchtturmwaerter": (44, 12), "hueter": (55, 27)}


def meer():
    r = Raster(B, H, 6262, lambda x: "~")
    # Festland im Westen mit Küstenlinie
    ellipse_frei(r, 5, 22, 11, 21, ".")
    ellipse_frei(r, 12, 38, 6, 5, ".")
    ellipse_frei(r, 11, 6, 6, 5, ".")
    # Inseln im Osten
    inseln = [(47, 12, 7, 5), (56, 27, 7, 6), (46, 37, 5, 3), (60, 8, 3, 3)]
    for cx, cy, rx, ry in inseln:
        ellipse_frei(r, cx, cy, rx, ry, ".")
    # Randbäume nur auf Land
    for y in range(H):
        for x in range(B):
            d = min(x, y, B - 1 - x, H - 1 - y)
            innen = (x + (1 if x == 0 else -1 if x == B - 1 else 0), y + (1 if y == 0 else -1 if y == H - 1 else 0))
            if d == 0 and r.g[innen[1]][innen[0]] == "." and 6 < y < H - 7 or d == 0 and x < 14 and r.g[innen[1]][innen[0]] == ".":
                r.g[y][x] = "T"
    # Hauptsteg und Stege zu den Schiffen und Inseln
    r.weg([(14, 22), (42, 22)])
    r.weg([(22, 22), (22, 10), (24, 10)])
    r.weg([(22, 22), (22, 33), (24, 33)])
    r.weg([(38, 22), (38, 12), (41, 12)])
    r.weg([(42, 22), (52, 22), (52, 27), (54, 27)])
    r.weg([(52, 22), (47, 22), (47, 36)])
    r.weg([(54, 27), (54, 8), (57, 8)])
    # Schiffe: Deck aus Planken, Mast, Ladung, Galionsfigur
    for x0, y0 in ((24, 8), (24, 31)):
        rechteck(r, x0, y0, x0 + 12, y0 + 5, "b", fuellen="b")
        r.objekt("turm", x0 + 5, y0 + 1)
        r.objekt("kiste", x0 + 2, y0 + 1)
        r.objekt("fass", x0 + 2, y0 + 3)
        r.objekt("fass", x0 + 10, y0 + 3)
        r.objekt("statue", x0 + 12, y0 + 2)
    # Leuchtturm, Schatz, Brunnen auf Inseln
    r.objekt("turm", 49, 8)
    r.objekt("gruft", 57, 31)
    r.objekt("brunnen", 10, 12)
    r.objekt("haus", 4, 8)
    r.objekt("haus", 3, 30)
    for x, y in [(8, 14), (6, 17), (9, 27), (12, 29), (5, 36), (15, 40), (10, 3), (14, 7)]:
        r.objekt("fels", x, y) if all(r.g[y + dy][x + dx] == "." for dx in (0, 1) for dy in (0, 1)) and (x, y) not in r.frei else None
    streuen(r, 1, 18, 1, H - 2, "T", 0.12, auf=".", ueberall=True)
    for cx, cy, rx, ry in inseln:
        streuen(r, cx - rx, cx + rx, cy - ry, cy + ry, "T", 0.16, auf=".", ueberall=True)
    # Ein Streifen Land rund um die Karte (Sand und Palmen): Das Umland schließt daran an und ist von überall zu erreichen
    for y in range(H):
        for x in range(B):
            d = min(x, y, B - 1 - x, H - 1 - y)
            if d == 0 and (r.g[y][x] == "~" or r.rnd.random() < 0.0):
                r.g[y][x] = "T"
            elif d == 1 and r.g[y][x] == "~":
                r.g[y][x] = "."
                r.frei.add((x, y))
    for x in range(B):
        for y in (0, H - 1):
            r.g[y][x] = "T"
    for y in range(H):
        for x in (0, B - 1):
            r.g[y][x] = "T"
    schutz(r, {SEA_START, SEA_STEIN, *SEA_LEUTE.values()})
    return r, SEA_START, SEA_STEIN, SEA_LEUTE, {"coast": [1, 1, 15, H - 2], "ships": [16, 1, 41, H - 2], "ocean": [42, 1, B - 2, H - 2]}


# ── Eis ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
ICE_START, ICE_STEIN = (3, 22), (7, 19)
ICE_LEUTE = {"haendler": (12, 21), "fallenstellerin": (30, 12), "eisfischer": (36, 31), "schamanin": (49, 12), "hueter": (58, 35)}


def eis():
    r = Raster(B, H, 7373, lambda x: ".")
    rand(r, baum=0.6)
    # Tundra: Findlinge, kleine zugefrorene Tümpel; Schneefelder: Hütten; Gletscher: See und Eisblöcke
    ellipse_frei(r, 54, 22, 7, 9, "~")
    ellipse_frei(r, 18, 33, 3, 2, "~")
    ellipse_frei(r, 36, 35, 4, 2, "~")
    ellipse_frei(r, 26, 6, 3, 2, "~")
    r.weg([(1, 22), (44, 22)])
    r.weg([(12, 22), (12, 40)])
    r.weg([(30, 22), (30, 12)])
    r.weg([(36, 22), (36, 31)])
    r.weg([(44, 22), (44, 12), (49, 12)])
    r.weg([(44, 22), (44, 35), (58, 35)])
    r.objekt("haus", 28, 14)
    r.objekt("hof", 33, 26)
    r.objekt("haus", 52, 5)
    for x, y in [(60, 14), (61, 24), (46, 28), (47, 17), (58, 39), (40, 5), (20, 26), (8, 10)]:
        if all(r.g[y + dy][x + dx] in ".T" for dx in (0, 1) for dy in (0, 1)):
            r.objekt("fels", x, y)
    r.objekt("fass", 13, 23)
    r.objekt("kiste", 14, 23)
    frei = {ICE_START, ICE_STEIN, *ICE_LEUTE.values()}
    streuen(r, 1, B - 2, 1, H - 2, "T", 0.16, auf=".")
    streuen(r, 1, B - 2, 1, H - 2, "O", 0.03, auf=".")
    schutz(r, frei)
    return r, ICE_START, ICE_STEIN, ICE_LEUTE, {"tundra": [1, 1, 23, H - 2], "snow": [24, 1, 43, H - 2], "glacier": [44, 1, B - 2, H - 2]}


# ── Himmel ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
SKY_START, SKY_STEIN = (3, 30), (7, 27)
SKY_LEUTE = {"haendler": (12, 29), "wolkenhirtin": (24, 14), "torwaechter": (35, 21), "mondwaechter": (50, 9), "hueter": (56, 21)}


def himmel():
    r = Raster(B, H, 8484, lambda x: ".")
    rand(r, baum=0.9)
    r.weg([(1, 30), (34, 30), (34, 21), (60, 21)])
    r.weg([(12, 30), (12, 38)])
    r.weg([(24, 30), (24, 14)])
    r.weg([(34, 21), (34, 8), (50, 8)])
    # Tempelhof des Himmelreichs
    rechteck(r, 40, 7, 58, 34, "s", fuellen="s")
    for y in range(10, 33, 4):
        for x in (43, 55):
            r.objekt("statue" if (x + y) % 2 else "statue2", x, y)
    r.objekt("turm", 39, 12)
    r.objekt("turm", 39, 28)
    r.objekt("brunnen", 48, 14)
    r.objekt("gruft", 51, 26)
    r.objekt("statue", 48, 20)
    r.objekt("statue2", 51, 20)
    oeffnen(r, [(x, 21) for x in (36, 37, 38, 39, 40)], "s")
    ellipse_frei(r, 8, 16, 3, 2, "~")
    ellipse_frei(r, 28, 36, 4, 2, "~")
    ellipse_frei(r, 20, 6, 2, 1, "~")
    r.objekt("haus", 3, 8)
    r.objekt("hof", 17, 36)
    frei = {SKY_START, SKY_STEIN, *SKY_LEUTE.values()}
    streuen(r, 1, 37, 1, H - 2, "T", 0.13, auf=".")
    streuen(r, 38, B - 2, 1, H - 2, "T", 0.0, auf=".")
    schutz(r, frei)
    return r, SKY_START, SKY_STEIN, SKY_LEUTE, {"clouds": [1, 1, 37, H - 2], "heavens": [38, 1, B - 2, H - 2]}


REGIONEN = {"rainforest": regenwald, "sea": meer, "ice": eis, "sky": himmel}


def main(name):
    r, start, stein, leute, gebiete = REGIONEN[name]()
    n = r.zuwachsen(start)
    raster = ["".join(z) for z in r.g]
    for wer, (x, y) in [("start", start), ("stein", stein), *leute.items()]:
        assert raster[y][x] in ".,sb", f"{name}: {wer} bei {(x, y)} steht auf {raster[y][x]!r}"
    karte = {"breite": B, "hoehe": H, "raster": raster, "gebiete": gebiete, "objekte": r.objekte, "start": list(start),
             "bild": f"/bestiarium/karten/{name}.png", "stein": list(stein), "ausgaenge": [], "tueren": []}
    ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "src", "lib", "bestiarium", "karten", f"{name}.json")
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump(karte, f, ensure_ascii=False, indent=1)
    print("\n".join(raster))
    print(f"{name}: begehbar {n} Felder, {len(r.objekte)} Objekte")


if __name__ == "__main__":
    wahl = sys.argv[1] if len(sys.argv) > 1 else "alle"
    for n in (REGIONEN if wahl == "alle" else [wahl]):
        main(n)
