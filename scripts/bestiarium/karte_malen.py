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
T, SPALTEN = 16, 40

# Kachel-Nummern im Overworld-Bogen je Rasterzeichen (mehrere = zufällige Abwechslung)
BODEN = {".": [0], ",": [1201], "b": [653], "f": [1360, 1361], "~": [97, 98, 137, 138],
         ":": [1177, 1178, 1217, 1218], "*": [0], "D": [1177, 1218]}
DECKE = {"T": [562], "|": [761], "*": [482, 483], "D": [562], "O": [207, 208]}
# Ab dieser Spalte dunkler Boden und Abdunklung (Alter Wald); Dickicht »D« noch dunkler
DUNKEL_AB = {"forest": 30, "dark_forest": 0}
# Nebelschwaden bis zu dieser Spalte (Finsterwald: Nebelwald im Westen)
NEBEL_BIS = {"dark_forest": 24}
# Feenlichter: so viele leuchtende Punkte (Mythischer Wald)
LICHTER = {"mythic_forest": 70}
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
}


def kachel(bogen, nr):
    x, y = (nr % SPALTEN) * T, (nr // SPALTEN) * T
    return bogen.crop((x, y, x + T, y + T))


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
    for _ in range(int(bis * bild.height / T / 6)):
        cx, cy = rnd.uniform(0, bis * T), rnd.uniform(0, bild.height)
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
    B, H = karte["breite"], karte["hoehe"]
    bild = Image.new("RGBA", (B * T, H * T))
    rnd = random.Random(region)
    for y, zeile in enumerate(karte["raster"]):
        for x, z in enumerate(zeile):
            dunkel = x >= DUNKEL_AB.get(region, 10 ** 6)
            boden = BODEN.get(z) if z in BODEN and z not in DECKE else BODEN[":" if dunkel else "."]
            bild.alpha_composite(kachel(bogen, rnd.choice(boden)), (x * T, y * T))
            if z in DECKE:
                bild.alpha_composite(kachel(bogen, rnd.choice(DECKE[z])), (x * T, y * T))
    for o in sorted(karte["objekte"], key=lambda o: o["y"]):
        (sx, sy, w, h), ueber = OBJEKTE[o["art"]]
        bild.alpha_composite(bogen.crop((sx, sy, sx + w, sy + h)), (o["x"] * T, (o["y"] - ueber) * T))
    if region in DUNKEL_AB:
        abdunkeln(bild, karte, DUNKEL_AB[region])
    if region in NEBEL_BIS:
        bild = nebel(bild, NEBEL_BIS[region], rnd)
    if region in LICHTER:
        bild = lichter(bild, karte, LICHTER[region], rnd)
    ziel = os.path.join(WURZEL, "frontend", "public", "bestiarium", "karten", f"{region}.png")
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    bild.save(ziel, optimize=True)
    print(ziel, bild.size)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "village")
