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
BODEN = {".": [0], ",": [1201], "b": [653], "f": [1360, 1361], "~": [97, 98, 137, 138]}
DECKE = {"T": [562], "|": [761]}
# Objekte: Ausschnitt im Bogen (x, y, w, h in px) und Überstand in Feldern nach oben
OBJEKTE = {
    "haus": ((96, 0, 80, 80), 1),
    "hof": ((176, 0, 80, 80), 1),
    "bibliothek": ((64, 496, 64, 48), 0),
    "stand": ((288, 352, 80, 80), 1),
    "brunnen": ((352, 144, 48, 48), 1),
    "muehle": ((48, 352, 48, 80), 1),
}


def kachel(bogen, nr):
    x, y = (nr % SPALTEN) * T, (nr // SPALTEN) * T
    return bogen.crop((x, y, x + T, y + T))


def main(region):
    karte = json.load(open(os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "karten", f"{region}.json"), encoding="utf-8"))
    bogen = Image.open(TILESET).convert("RGBA")
    B, H = karte["breite"], karte["hoehe"]
    bild = Image.new("RGBA", (B * T, H * T))
    rnd = random.Random(region)
    for y, zeile in enumerate(karte["raster"]):
        for x, z in enumerate(zeile):
            boden = BODEN.get(z, BODEN["."])
            bild.alpha_composite(kachel(bogen, rnd.choice(boden)), (x * T, y * T))
            if z in DECKE:
                bild.alpha_composite(kachel(bogen, rnd.choice(DECKE[z])), (x * T, y * T))
    for o in sorted(karte["objekte"], key=lambda o: o["y"]):
        (sx, sy, w, h), ueber = OBJEKTE[o["art"]]
        bild.alpha_composite(bogen.crop((sx, sy, sx + w, sy + h)), (o["x"] * T, (o["y"] - ueber) * T))
    ziel = os.path.join(WURZEL, "frontend", "public", "bestiarium", "karten", f"{region}.png")
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    bild.save(ziel, optimize=True)
    print(ziel, bild.size)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "village")
