"""Lexi im Play-Along: ein Outfit und ein Tanz je Groove.

Schreibt frontend/public/begleiterin/lexi_musik.png (eine Reihe, 64 px je Bild)
und frontend/src/lib/lexiMusik.json (je Groove: Outfit, Tanz-Bilder, Schläge
je Tanzrunde, Ruhebild). Der Tanz läuft im Takt: Bild = Phase in der Runde.
Gezeichnet wird mit frame() aus zeichne.py.

Run: python scripts/begleiterin/musik.py [vorschau.png]
"""
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zeichne import frame  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, "..", "..", "frontend", "public", "begleiterin")
META = os.path.join(HERE, "..", "..", "frontend", "src", "lib", "lexiMusik.json")

# Je Stil: (Outfit, Ruhebild, Tanzbilder, Schläge je Runde). Das erste Tanzbild sitzt auf dem Schlag.
STILE = {
    # Hard Rock: Headbangen, Zöpfe fliegen, Pommesgabel, Schrei
    "rock": ("rock", dict(arme="rock"), [
        dict(arme="rock", kopf=(0, 5), flug=2, dy=1, blink=True, mouth="schrei"),
        dict(arme="rock", kopf=(0, 2), flug=1, mouth="schrei"),
        dict(arme="rock", kopf=(0, 0), flug=0, mouth="schrei"),
        dict(arme="rock", kopf=(0, 3), flug=1, dy=1, blink=True, mouth="schrei"),
    ], 1),
    # Disco: Hüpfen mit Armen hoch
    "disco": ("disco", dict(arme="unten"), [
        dict(arme="hoch", kopf=(-1, 0), mouth="open"),
        dict(arme="hoch", dy=-2, kopf=(0, -1)),
        dict(arme="hoch", kopf=(1, 0), mouth="open"),
        dict(arme="hoch", dy=-2, kopf=(0, -1)),
    ], 2),
    # Hip-Hop: kräftiges Nicken
    "hiphop": ("hiphop", dict(arme="unten"), [
        dict(arme="unten", kopf=(0, 3), dy=1),
        dict(arme="unten", kopf=(0, 1)),
        dict(arme="unten", kopf=(0, 0)),
        dict(arme="unten", kopf=(0, 1)),
    ], 1),
    # Reggae: gemütliches Wiegen über zwei Schläge
    "reggae": ("reggae", dict(arme="unten"), [
        dict(arme="unten", kopf=(-2, 1), sway=-1),
        dict(arme="unten", kopf=(-1, 0)),
        dict(arme="unten", kopf=(2, 1), sway=1),
        dict(arme="unten", kopf=(1, 0)),
    ], 2),
    # Latin: Arme hoch, Hüften hin und her
    "latin": ("latin", dict(arme="unten"), [
        dict(arme="hoch", kopf=(-2, 0), mouth="open"),
        dict(arme="hoch", kopf=(0, 1), dy=1),
        dict(arme="hoch", kopf=(2, 0), mouth="open"),
        dict(arme="hoch", kopf=(0, 1), dy=1),
    ], 2),
    # Marsch: Schritt links, Schritt rechts
    "marsch": ("marsch", dict(arme="unten"), [
        dict(arme="unten", dy=0),
        dict(arme="unten", dy=-1, kopf=(0, -1)),
    ], 1),
    # Walzer: eins-zwei-drei
    "walzer": ("walzer", dict(arme="unten"), [
        dict(arme="unten", kopf=(-2, 1), sway=-1),
        dict(arme="unten", kopf=(0, -1)),
        dict(arme="unten", kopf=(2, 1), sway=1),
    ], 3),
    # Metronom / ohne Groove: im Schuloutfit mit Buch mitnicken
    "schule": ("schule", dict(), [
        dict(kopf=(0, 1)),
        dict(kopf=(0, 0)),
    ], 1),
}
# Groove-IDs aus lib/playalong/klang.ts → Stil
GROOVE = {"aus": "schule", "klick": "schule", "rock": "rock", "pop": "disco", "marsch": "marsch",
          "walzer": "walzer", "reggae": "reggae", "latin": "latin", "hiphop": "hiphop"}


def main():
    namen, bilder, stile = [], [], {}
    for stil, (outfit, ruhe, tanz, schlaege) in STILE.items():
        def neu(name, kw):
            namen.append(name)
            bilder.append(frame(outfit=outfit, **kw))
            return len(namen) - 1
        r = neu(f"{stil}_ruhe", ruhe)
        idx = [neu(f"{stil}_{i}", kw) for i, kw in enumerate(tanz)]
        stile[stil] = {"ruhe": r, "tanz": idx, "schlaege": schlaege}

    sheet = Image.new("RGBA", (64 * len(bilder), 64))
    for i, f in enumerate(bilder):
        sheet.alpha_composite(f, (64 * i, 0))
    os.makedirs(PUBLIC, exist_ok=True)
    sheet.save(os.path.join(PUBLIC, "lexi_musik.png"))
    with open(META, "w", encoding="utf-8") as fh:
        json.dump({"groesse": 64, "frames": namen, "stile": stile, "groove": GROOVE}, fh, ensure_ascii=False, indent=2)

    if len(sys.argv) > 1:  # Übersicht zum Ansehen: je Stil eine Reihe, 3-fach
        zeilen = list(STILE)
        breit = max(1 + len(STILE[s][2]) for s in zeilen)
        bild = Image.new("RGBA", (64 * breit, 64 * len(zeilen)), (236, 232, 245, 255))
        for z, stil in enumerate(zeilen):
            st = stile[stil]
            for sp, i in enumerate([st["ruhe"]] + st["tanz"]):
                bild.alpha_composite(bilder[i], (64 * sp, 64 * z))
        bild.resize((bild.width * 3, bild.height * 3), Image.NEAREST).save(sys.argv[1])


if __name__ == "__main__":
    main()
