"""Malt eine Regionskarte des Bestiariums aus ihrem Raster mit dem CC0-Tileset »Zelda-like« (ArMM1998).

Eingabe:  frontend/src/lib/bestiarium/karten/<region>.json   (von dorf_raster.py u. a.)
Ausgabe:  frontend/public/bestiarium/karten/<region>.png    (16 px je Feld, im Spiel ×2 gezeigt)

Aufruf: python scripts/bestiarium/karte_malen.py village
"""
import json
import os
import random
import sys

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TILESET = os.path.join(WURZEL, "frontend", "public", "challenge", "pixel", "gfx", "Overworld.png")
HOEHLE = os.path.join(WURZEL, "frontend", "public", "challenge", "pixel", "gfx", "cave.png")
# Kachelnummern ab HB liegen im Höhlenbogen (cave.png, ebenfalls 40 Spalten)
HB = 10000
T, SPALTEN = 16, 40

# Kachel-Nummern im Overworld-Bogen je Rasterzeichen (mehrere = zufällige Abwechslung)
BODEN = {".": [0], ",": [1201], "b": [653], "f": [1360, 1361], "~": [97, 98, 137, 138],
         ":": [1177, 1178, 1217, 1218], "*": [0], "D": [1177, 1218],
         "s": [63], "u": [HB + 127], "y": [HB + 127], "V": [HB + 42], "%": [0], "l": [97, 98, 137, 138]}
DECKE = {"T": [562], "|": [761], "*": [482, 483], "D": [562], "O": [207, 208],
         "%": [181, 221], "x": [67, 107, 108, 109, 147, 149], "y": [67, 107, 108, 109, 147, 149], "l": [2, 3]}
# Mauer »#«: Vorderseite, wo darunter keine Mauer liegt, sonst Mauerkrone (dunkle Mauersteine)
MAUER_FRONT, MAUER_KRONE = 183, [181, 221]
# Gebirgsfels »V« (nur in diesen Regionen; sonst Höhlenfels): Felsfläche, unten Felswand
FELS_REGIONEN, FELS_FLAECHE, FELS_WAND = {"mountains"}, [532, 572], [608, 609]
# Ab dieser Spalte dunkler Boden und Abdunklung (Alter Wald); Dickicht »D« noch dunkler
DUNKEL_AB = {"forest": 30, "dark_forest": 0, "graveyard": 0}
# Nebelschwaden bis zu dieser Spalte (Finsterwald: Nebelwald im Westen)
NEBEL_BIS = {"dark_forest": 24, "graveyard": (21, 37), "moor": 26}
# Feenlichter: so viele leuchtende Punkte (Mythischer Wald)
LICHTER = {"mythic_forest": 70}
# Nachtfärbung (Faktoren je Farbkanal)
NACHT = {"graveyard": (0.78, 0.84, 1.0)}
# Färbung ab Spalte: Faktoren je Kanal und Anteil Weiß (Heide bräunlich, Gipfel mit Schneeschimmer)
FAERBUNG = {"moor": (25, (1.0, 1.0, 1.0), 0.0, ((205, 150, 120), 0.45)), "mountains": (26, (0.95, 0.98, 1.05), 0.18)}
ABDUNKELN, DICKICHT = 0.8, 0.62
# Objekte: Ausschnitt im Bogen (x, y, w, h in px) und Überstand in Feldern nach oben
OBJEKTE = {
    "haus": ((96, 0, 80, 80), 1),
    "hof": ((176, 0, 80, 80), 1),
    "bibliothek": ((64, 496, 64, 48), 0),
    "stand": ((288, 352, 80, 80), 1),
    "brunnen": ((352, 144, 48, 48), 1),
    "muehle": ((48, 352, 48, 80), 1),
    "baum": ((80, 256, 32, 32), 0),
    "stumpf": ((496, 48, 32, 32), 0),
    "fels": ((144, 160, 32, 32), 0),
    "stamm": ((48, 80, 48, 16), 0),
    "turm": ((352, 0, 48, 96), 2),
    "fass": ((528, 0, 16, 32), 1),
    "kiste": ((480, 0, 16, 32), 1),
    "grab": ((560, 80, 32, 32), 0),
    "grab2": ((592, 80, 32, 32), 0),
    "gruft": ((528, 80, 32, 32), 0),
    "falltuer": ((496, 80, 32, 32), 0),
    "statue": ((96, 0, 16, 48), 2, "hoehle"),
    "statue2": ((144, 0, 16, 48), 2, "hoehle"),
}


def kachel(bogen, nr, hoehle=None):
    if nr >= HB:
        bogen, nr = hoehle, nr - HB
    x, y = (nr % SPALTEN) * T, (nr // SPALTEN) * T
    return bogen.crop((x, y, x + T, y + T))


def grau(k, anteil=0.65):
    """Felsgrau statt Erdbraun, damit Fels sich von Wegen abhebt."""
    px = k.load()
    for y in range(k.height):
        for x in range(k.width):
            r, g, b, a = px[x, y]
            l = (r * 30 + g * 59 + b * 11) // 100
            px[x, y] = (int(r + (l - r) * anteil), int(g + (l - g) * anteil), int(b + (l * 1.08 - b) * anteil), a)
    return k


def abdunkeln(bild, karte, ab):
    """Alter Wald: alles ab Spalte `ab` dunkler, Dickicht noch einmal."""
    px = bild.load()
    for y in range(bild.height):
        for x in range(ab * T, bild.width):
            r, g, b, a = px[x, y]
            f = DICKICHT if karte["raster"][y // T][x // T] == "D" else ABDUNKELN
            px[x, y] = (int(r * f), int(g * f), int(b * f * 1.05), a)


def nebel(bild, bis, rnd):
    """Weiche, halbdurchsichtige Schwaden über dem Westteil."""
    from PIL import ImageDraw, ImageFilter
    schicht = Image.new("RGBA", bild.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(schicht)
    von, bis = bis if isinstance(bis, tuple) else (0, bis)
    for _ in range(int((bis - von) * bild.height / T / 6)):
        cx, cy = rnd.uniform(von * T, bis * T), rnd.uniform(0, bild.height)
        w, h = rnd.uniform(40, 110), rnd.uniform(14, 30)
        d.ellipse((cx - w, cy - h, cx + w, cy + h), fill=(215, 225, 235, rnd.randint(40, 80)))
    schicht = schicht.filter(ImageFilter.GaussianBlur(10))
    return Image.alpha_composite(bild, schicht)


def lichter(bild, karte, n, rnd):
    """Feenlichter: weich leuchtende Punkte über begehbarem Boden, mit hellem Kern."""
    from PIL import ImageDraw, ImageFilter
    glanz = Image.new("RGBA", bild.size, (0, 0, 0, 0))
    kern = Image.new("RGBA", bild.size, (0, 0, 0, 0))
    dg, dk = ImageDraw.Draw(glanz), ImageDraw.Draw(kern)
    farben = [(255, 236, 140), (170, 255, 230), (230, 190, 255)]
    gesetzt = 0
    while gesetzt < n:
        x, y = rnd.randrange(karte["breite"]), rnd.randrange(karte["hoehe"])
        if karte["raster"][y][x] not in ".*,":
            continue
        px, py = x * T + rnd.randrange(T), y * T + rnd.randrange(T)
        f = rnd.choice(farben)
        dg.ellipse((px - 7, py - 7, px + 7, py + 7), fill=f + (150,))
        dk.ellipse((px - 1, py - 1, px + 1, py + 1), fill=(255, 255, 255, 255))
        gesetzt += 1
    return Image.alpha_composite(Image.alpha_composite(bild, glanz.filter(ImageFilter.GaussianBlur(4))), kern)


def main(region):
    karte = json.load(open(os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "karten", f"{region}.json"), encoding="utf-8"))
    bogen = Image.open(TILESET).convert("RGBA")
    hoehle = Image.open(HOEHLE).convert("RGBA")
    bogen_von = {"hoehle": hoehle}
    R = karte["raster"]
    B, H = karte["breite"], karte["hoehe"]
    bild = Image.new("RGBA", (B * T, H * T))
    rnd = random.Random(region)
    for y, zeile in enumerate(karte["raster"]):
        for x, z in enumerate(zeile):
            dunkel = x >= DUNKEL_AB.get(region, 10 ** 6)
            boden = BODEN.get(z) if z in BODEN and z not in DECKE else BODEN[":" if dunkel else "."]
            if z == "y":  # Knochen in der Höhle
                boden = BODEN["u"]
            if z == "l":  # Seerosen auf dem Teich
                boden = BODEN["l"]
            if z == "V" and region in FELS_REGIONEN:
                unten = y + 1 < H and R[y + 1][x] == "V"
                nr = rnd.choice(FELS_FLAECHE) if unten else FELS_WAND[x % 2]
                bild.alpha_composite(kachel(bogen, BODEN["u"][0], hoehle), (x * T, y * T))
                bild.alpha_composite(grau(kachel(bogen, nr)), (x * T, y * T))
                continue
            if z == "#":
                unten = y + 1 < H and R[y + 1][x] == "#"
                bild.alpha_composite(kachel(bogen, rnd.choice(MAUER_KRONE) if unten else MAUER_FRONT), (x * T, y * T))
                continue
            if z not in BODEN:
                # unter Objekten den Boden der Nachbarschaft fortsetzen (Pflaster, Höhle)
                nachbarn = {R[yy][xx] for xx, yy in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if 0 <= xx < B and 0 <= yy < H}
                for b in "su":
                    if b in nachbarn:
                        boden = BODEN[b]
                        break
            bild.alpha_composite(kachel(bogen, rnd.choice(boden), hoehle), (x * T, y * T))
            if z in DECKE:
                bild.alpha_composite(kachel(bogen, rnd.choice(DECKE[z]), hoehle), (x * T, y * T))
    for o in sorted(karte["objekte"], key=lambda o: o["y"]):
        (sx, sy, w, h), ueber, *quelle = OBJEKTE[o["art"]]
        b = bogen_von[quelle[0]] if quelle else bogen
        bild.alpha_composite(b.crop((sx, sy, sx + w, sy + h)), (o["x"] * T, (o["y"] - ueber) * T))
    if region in FAERBUNG:
        ab, f, weiss, *misch = FAERBUNG[region]
        ton, anteil = misch[0] if misch else ((0, 0, 0), 0.0)  # Farbton nach Helligkeit einmischen
        px = bild.load()
        for y in range(bild.height):
            for x in range((ab - 2) * T, bild.width):
                w = min(1.0, (x - (ab - 2) * T) / (4 * T))  # weicher Übergang über vier Felder
                r_, g_, b_, a_ = px[x, y]
                l = (r_ * 30 + g_ * 59 + b_ * 11) / 100 / 160
                px[x, y] = tuple(min(255, int(v + ((v * m * (1 - weiss) + 255 * weiss) * (1 - anteil) + t * l * anteil - v) * w))
                                 for v, m, t in zip((r_, g_, b_), f, ton)) + (a_,)
    if region in DUNKEL_AB:
        abdunkeln(bild, karte, DUNKEL_AB[region])
    if region in NEBEL_BIS:
        bild = nebel(bild, NEBEL_BIS[region], rnd)
    if region in NACHT:
        f = NACHT[region]
        kanaele = [k.point(lambda v, m=m: int(v * m * 0.85)) for k, m in zip(bild.split()[:3], f)]
        bild = Image.merge("RGBA", (*kanaele, bild.split()[3]))
    if region in LICHTER:
        bild = lichter(bild, karte, LICHTER[region], rnd)
    ziel = os.path.join(WURZEL, "frontend", "public", "bestiarium", "karten", f"{region}.png")
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    bild.save(ziel, optimize=True)
    print(ziel, bild.size)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "village")
