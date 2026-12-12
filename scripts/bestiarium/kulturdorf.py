"""Raster der Kulturdörfer (außer Japan: japan_raster.py) → frontend/src/lib/bestiarium/karten/<region>.json

    python scripts/bestiarium/kulturdorf.py [region]     (ohne Angabe: alle)

Alle Dörfer teilen den Grundriss des japanischen Dorfs (56 × 44, ein Fluss von Nord nach Süd, Reihen von Häusern, Heiligtum oben links, Felder oben rechts,
Teich unten rechts) und unterscheiden sich in Bauformen (bauten_kultur.py), Farben, Bäumen, Zubehör und Wasser. Gebiete (gleiche Kennungen wie in Japan):
  wald [1,1,9,16]   schrein [10,1,34,16]   farm [37,1,54,15]   homes [1,17,34,42]   teich [36,16,54,42]
Dorfleute stehen auf Feldern, die der Generator je Rolle aus einem Wunschort sucht (Schlüssel »leute« in der Karte).
"""
import json
import os
import random
import sys

B, H = 56, 44
Z = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "src", "lib", "bestiarium", "karten")
FREI = ".,f"
ANKER = {"hueter": (19, 12), "aeltester": (16, 11), "haendler": (40, 24), "bauer": (45, 9), "waldler": (5, 8)}

# Gebäude: (Form, Breite, Tiefe, Zusatz). Zentrum: Gebäude und Zubehör mit festen Plätzen im Heiligtum.
DOERFER = {
    "village_africa": dict(
        baeume=5, fluss=True, felder="f", teich=(43, 30, 48, 35),
        reihen=[[("rundhaus", 3, 3, dict(wand="lehm", dach="reet")), ("rundhaus", 3, 3, dict(wand="ocker", dach="reet")), ("speicher", 2, 3, {}), ("rundhaus", 3, 3, dict(wand="lehm", dach="reet")), ("rundhaus", 3, 3, dict(wand="ocker", dach="reet"))] * 1,
                [("rundhaus", 3, 3, dict(wand="ocker", dach="reet")), ("rundhaus", 3, 3, dict(wand="lehm", dach="reet")), ("speicher", 2, 3, {}), ("rundhaus", 3, 3, dict(wand="lehm", dach="reet")), ("rundhaus", 3, 3, dict(wand="ocker", dach="reet"))],
                [("rundhaus", 3, 3, dict(wand="lehm", dach="reet")), ("speicher", 2, 3, {}), ("rundhaus", 3, 3, dict(wand="ocker", dach="reet"))]],
        zentrum=[("baobab", 21, 5, 4, 3), ("rundhaus", 12, 6, 5, 4, dict(wand="ocker", dach="reet", muster="band")), ("speicher", 28, 8, 2, 3, {}), ("speicher", 31, 8, 2, 3, {})],
        klein=[("totem", 24, 14), ("totem", 14, 13)], tor=None),
    "village_oceania": dict(
        baeume=4, fluss=True, felder=None, teich=(40, 28, 52, 38),
        reihen=[[("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet"))],
                [("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme"))],
                [("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet"))]],
        zentrum=[("stelzenhaus", 12, 5, 7, 4, dict(wand="holz", dach="palme", lang=True)), ("totem", 22, 9), ("stelzenhaus", 25, 6, 5, 3, dict(wand="bambus", dach="reet"))],
        klein=[("totem", 14, 12), ("totem", 26, 12)], tor=None),
    "village_southeast_asia": dict(
        baeume=4, fluss=True, felder="f", teich=(43, 30, 48, 35),
        reihen=[[("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme"))],
                [("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme")), ("speicher", 2, 3, {}), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme"))],
                [("stelzenhaus", 4, 3, dict(wand="bambus", dach="reet")), ("stelzenhaus", 4, 3, dict(wand="bambus", dach="palme"))]],
        zentrum=[("tempelturm", 13, 4, 4, 4, dict(wand="ocker", spitze="gold")), ("tempelturm", 24, 7, 3, 3, dict(wand="kalk", spitze="gold")), ("stufenbrunnen", 20, 11)],
        klein=[("stufenbrunnen", 28, 12)], tor=None),
    "village_steppe": dict(
        baeume=4, fluss=True, felder=None, teich=(43, 30, 48, 35),
        reihen=[[("jurte", 3, 3, dict(dach="filz", tuch="tuch")), ("jurte", 3, 3, dict(dach="filz", tuch="blau")), ("blockhaus", 4, 3, dict(dach="holz")), ("jurte", 3, 3, dict(dach="filz", tuch="tuch")), ("jurte", 3, 3, dict(dach="filz", tuch="blau"))],
                [("blockhaus", 4, 3, dict(dach="holz")), ("jurte", 3, 3, dict(dach="filz", tuch="tuch")), ("jurte", 3, 3, dict(dach="filz", tuch="blau")), ("blockhaus", 4, 3, dict(dach="holz"))],
                [("jurte", 3, 3, dict(dach="filz", tuch="tuch")), ("jurte", 3, 3, dict(dach="filz", tuch="blau")), ("blockhaus", 4, 3, dict(dach="holz"))]],
        zentrum=[("jurte", 13, 5, 4, 4, dict(dach="filz", tuch="rot")), ("totem", 22, 8), ("blockhaus", 26, 6, 5, 3, dict(dach="holz")), ("jurte", 18, 4, 3, 3, dict(dach="filz", tuch="blau"))],
        klein=[("totem", 16, 12)], tor=None, gehege=(38, 3, 53, 11)),
    "village_americas": dict(
        baeume=5, fluss=True, felder="f", teich=(43, 30, 48, 35),
        reihen=[[("tipi", 3, 3, dict(tuch="filz", muster="tuch")), ("tipi", 3, 3, dict(tuch="filz", muster="blau")), ("langhaus", 6, 3, dict(dach="holz", wand="holz")), ("tipi", 3, 3, dict(tuch="filz", muster="rot")), ("tipi", 3, 3, dict(tuch="filz", muster="gruen"))],
                [("langhaus", 6, 3, dict(dach="holz", wand="holz")), ("tipi", 3, 3, dict(tuch="filz", muster="tuch")), ("tipi", 3, 3, dict(tuch="filz", muster="blau")), ("tipi", 3, 3, dict(tuch="filz", muster="gruen"))],
                [("tipi", 3, 3, dict(tuch="filz", muster="tuch")), ("langhaus", 6, 3, dict(dach="holz", wand="holz"))]],
        zentrum=[("langhaus", 12, 6, 8, 3, dict(dach="holz", wand="holz")), ("totem", 22, 4), ("totem", 24, 4), ("tipi", 27, 7, 4, 4, dict(tuch="filz", muster="gold"))],
        klein=[("totem", 14, 12), ("totem", 28, 13)], tor=None),
    "village_china": dict(
        baeume=3, fluss=True, felder="f", teich=(43, 30, 48, 35),
        reihen=[[("hofhaus", 5, 4, dict(dach="rot")), ("hofhaus", 5, 4, dict(dach="gruen")), ("hofhaus", 5, 4, dict(dach="rot"))],
                [("hofhaus", 5, 4, dict(dach="gelb")), ("hofhaus", 5, 4, dict(dach="rot")), ("hofhaus", 5, 4, dict(dach="gruen")), ("hofhaus", 5, 4, dict(dach="rot"))],
                [("hofhaus", 5, 3, dict(dach="gruen")), ("hofhaus", 5, 3, dict(dach="rot")), ("hofhaus", 5, 3, dict(dach="gelb"))]],
        zentrum=[("pagode", 22, 4, 3, 3, dict(dach="gruen")), ("hofhaus", 12, 5, 5, 4, dict(dach="gelb")), ("hofhaus", 27, 7, 5, 3, dict(dach="rot"))],
        klein=[("pailou", 12, 13), ("pailou", 24, 14)], tor=("pailou", 1, 16), gebaeude_modul="japan"),
    "village_india": dict(
        baeume=3, fluss=True, felder="f", teich=(43, 30, 48, 35),
        reihen=[[("flachhaus", 4, 4, dict(wand="orange", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="sand", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="rosa", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="sand", stock=2))],
                [("flachhaus", 4, 4, dict(wand="sand", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="rosa", stock=2)), ("flachhaus", 4, 4, dict(wand="orange", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="sand", stock=2))],
                [("flachhaus", 4, 3, dict(wand="orange", stock=1, bogen=True)), ("flachhaus", 4, 3, dict(wand="rosa", stock=1)), ("flachhaus", 4, 3, dict(wand="sand", stock=1, bogen=True))]],
        zentrum=[("tempelturm", 14, 4, 5, 5, dict(wand="sand", spitze="gold")), ("stufenbrunnen", 24, 8), ("flachhaus", 27, 5, 4, 3, dict(wand="rosa", stock=2))],
        klein=[("stufenbrunnen", 20, 12)], tor=None),
    "village_middle_east": dict(
        baeume=2, fluss=True, felder=None, teich=(43, 30, 48, 35),
        reihen=[[("flachhaus", 4, 4, dict(wand="sand", stock=2, bogen=True, markise="rot")), ("flachhaus", 4, 4, dict(wand="kalk", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="sand", stock=2, bogen=True, markise="blau")), ("flachhaus", 4, 4, dict(wand="kalk", stock=2, bogen=True))],
                [("flachhaus", 4, 4, dict(wand="kalk", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="sand", stock=2, bogen=True, markise="rot")), ("flachhaus", 4, 4, dict(wand="kalk", stock=2, bogen=True)), ("flachhaus", 4, 4, dict(wand="sand", stock=2, bogen=True))],
                [("flachhaus", 4, 3, dict(wand="sand", stock=1, bogen=True)), ("flachhaus", 4, 3, dict(wand="kalk", stock=1, bogen=True, markise="blau")), ("flachhaus", 4, 3, dict(wand="sand", stock=1, bogen=True))]],
        zentrum=[("moschee", 14, 4, 5, 5, dict(wand="kalk", kuppel="blau")), ("stufenbrunnen", 24, 8), ("flachhaus", 27, 5, 4, 3, dict(wand="sand", stock=2, markise="rot"))],
        klein=[("stufenbrunnen", 20, 12)], tor=None),
}
FELDFARBE = {"village_africa": "f", "village_southeast_asia": "f", "village_americas": "f", "village_china": "f", "village_india": "f"}


def baue(region, cfg):
    g = [["." for _ in range(B)] for _ in range(H)]
    objekte = []

    def rect(x0, y0, x1, y1, z):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if 0 <= y < H and 0 <= x < B:
                    g[y][x] = z

    def bau(typ, x, y, b, t, **kw):
        rect(x, y, x + b - 1, y + t - 1, "H")
        o = {"art": "bau", "typ": typ, "x": x, "y": y, "b": b, "t": t, "saat": x * 131 + y * 17}
        o.update({k: v for k, v in kw.items() if v is not None})
        objekte.append(o)

    def klein(art, x, y):
        objekte.append({"art": art, "x": x, "y": y})
        if art == "baobab":
            rect(x + 1, y + 2, x + 2, y + 2, "H")   # nur der Stamm versperrt

    def weg(punkte):
        for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                if g[y0][x] in ".f":
                    g[y0][x] = ","
            for y in range(min(y0, y1), max(y0, y1) + 1):
                if g[y][x1] in ".f":
                    g[y][x1] = ","

    rnd = random.Random(sum(map(ord, region)))
    for y in range(H):
        for x in range(B):
            rand = min(x, y, B - 1 - x, H - 1 - y)
            if rand == 0 or (rand == 1 and rnd.random() < 0.75) or (rand == 2 and rnd.random() < 0.25):
                g[y][x] = "T"
    for y in range(2, 17):
        for x in range(2, 10):
            if rnd.random() < 0.5:
                g[y][x] = "T"
        g[y][5] = "."
    for x in range(11, 34):
        if rnd.random() < 0.45:
            g[2][x] = "T"
    if cfg["fluss"]:
        for y in range(H):
            x = 35 + (1 if 18 <= y <= 30 else 0) + (1 if y >= 34 else 0)
            g[y][x] = "~"
            g[y][x + 1] = "~"
    if cfg.get("teich"):
        x0, y0, x1, y1 = cfg["teich"]
        rect(x0, y0, x1, y1, "~")
        rect(x1 + 1, y0, x1 + 1, y1, ".")
    if cfg["felder"]:
        rect(38, 3, 53, 6, "f")
        rect(38, 8, 53, 11, "f")
        rect(38, 13, 47, 14, "f")
        rect(37, 7, 53, 7, "|")
        rect(37, 12, 53, 12, "|")
        g[7][44] = ","
        g[12][44] = ","
    if cfg.get("gehege"):
        x0, y0, x1, y1 = cfg["gehege"]
        for x in range(x0, x1 + 1):
            g[y0][x] = g[y1][x] = "|"
        for y in range(y0, y1 + 1):
            g[y][x0] = g[y][x1] = "|"
        g[y1][(x0 + x1) // 2] = ","
        g[y1][(x0 + x1) // 2 + 1] = ","

    # Zentrum: Gebäude (Form, x, y, b, t, kw) und Zubehör (Art, x, y)
    for z in cfg["zentrum"]:
        if z[0] in ("totem", "stufenbrunnen", "pailou"):
            klein(z[0], z[1], z[2])
        elif z[0] == "baobab":
            klein("baobab", z[1], z[2])
        else:
            kw = z[5] if len(z) > 5 else {}
            bau(z[0], z[1], z[2], z[3], z[4], **kw)
    for art, x, y in cfg["klein"]:
        klein(art, x, y)
    if cfg.get("tor"):
        art, x, y = cfg["tor"]
        klein(art, x, y)

    # Häuserreihen: von links nach rechts mit je zwei Feldern Abstand
    for zeile, y in zip(cfg["reihen"], (20, 29, 37)):
        x = 4
        grenze = 33 if y < 37 else 26
        for typ, b, t, kw in zeile:
            if x + b > grenze:
                break
            bau(typ, x, y, b, t, **kw)
            x += b + 2

    # Wege wie in Japan
    weg([(2, 17), (33, 17)])
    weg([(27, 17), (27, 41)])
    weg([(5, 16), (5, 18)])
    weg([(2, 26), (52, 26)])
    weg([(2, 35), (33, 35)])
    weg([(13, 14), (13, 17)])
    weg([(24, 15), (24, 17)])
    weg([(15, 13), (27, 13)])
    weg([(27, 10), (27, 17)])
    weg([(36, 9), (53, 9)])
    weg([(44, 9), (44, 26)])
    weg([(36, 20), (52, 20)])
    for y in (26, 35):
        for x in range(B):
            if g[y][x] == "~":
                g[y][x] = "b"
    for x in range(5, 34, 7):
        for y in (24, 33, 28, 40):
            if g[y][x] in ".f":
                g[y][x] = ","

    # Wege zu den Türen frei halten: Felder über dem Bauplatz gehören zum Weg
    raster = ["".join(r) for r in g]

    # Dorfleute: freies Feld in der Nähe des Wunschorts (nicht neben einem Gebäude, damit sie nicht eingeklemmt stehen)
    def frei(x, y):
        if not (2 <= x < B - 2 and 2 <= y < H - 2) or raster[y][x] not in FREI:
            return False
        return all(raster[y + dy][x + dx] not in "H~T|" for dx in (-1, 0, 1) for dy in (-1, 0, 1))
    leute = {}
    belegt = set()
    for rolle, (ax, ay) in ANKER.items():
        best = None
        for y in range(H):
            for x in range(B):
                if frei(x, y) and (x, y) not in belegt and all(abs(x - bx) + abs(y - by) > 3 for bx, by in belegt):
                    d = (x - ax) ** 2 + (y - ay) ** 2
                    if best is None or d < best[0]:
                        best = (d, x, y)
        leute[rolle] = [best[1], best[2]]
        belegt.add((best[1], best[2]))
    gebiete = {"wald": [1, 1, 9, 16], "schrein": [10, 1, 34, 16], "farm": [37, 1, 54, 15], "homes": [1, 17, 34, 42], "teich": [36, 16, 54, 42]}
    karte = {"breite": B, "hoehe": H, "raster": raster, "gebiete": gebiete, "objekte": objekte, "start": [27, 18],
             "bild": f"/bestiarium/karten/{region}.png", "leute": leute}
    with open(os.path.join(Z, f"{region}.json"), "w", encoding="utf-8") as f:
        json.dump(karte, f, ensure_ascii=False, indent=1)
    print(region, "Objekte", len(objekte), "Leute", leute)


if __name__ == "__main__":
    wahl = sys.argv[1:] or list(DOERFER)
    for r in wahl:
        baue(r, DOERFER[r])
