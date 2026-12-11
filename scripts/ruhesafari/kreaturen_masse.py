"""Maße der Fabelwesen-Bögen in kreaturen.json nachtragen.

mass:    Figurgröße in Bogenpixeln aus den Ruhe-Bildern (Zeile 0): die Höhe, bei langen
         Wesen (Drache, Wal) mindestens 0,7 × Breite, damit sie nicht ausufern
groesse: dieses Maß auf der Ruhe-Safari-Bühne als Anteil der Bühnenhöhe, damit ein
         Irrlicht winzig und ein Drache riesig aussieht
links:   true, wenn die Figur im Bogen nach links schaut
buehne:  Faktor < 1, wenn das Wesen auf der Bühne kleiner als sein Bogen sein muss. Dann
         liegt ein eigener Bühnenbogen in public/pixel/kreaturen/buehne/<id>.png (gleiches
         Raster, Figur kleiner), denn Pixel-Art lässt sich nicht sauber im Browser verkleinern:
         eigene Wesen werden kleiner neu gezeichnet, KI-Bögen gemittelt, auf ihre Palette
         gesetzt und neu umrandet. buehneFuss: Fußzeile darin.
         Faktor > 1 (nur gezeichnete Wesen und Tiere, bis 2): das Wesen ist auf der Bühne größer
         als sein Bogen. Dann ist der Bühnenbogen in genau dieser Größe neu gezeichnet, in Bildern
         à 128 × 128 (buehneSeite) – so haben Elefant und Maus dieselbe Pixelgröße, statt dass
         der Elefant mit doppelt großen Pixeln oder zu klein dasteht.

Bögen: 8 Spalten × 5 Zeilen à 64 × 64 (siehe kreaturen_ablauf.py).

Nach kreaturen_ablauf.py, kreaturen_zeichnen.py und tiere.py aufrufen:
    python scripts/ruhesafari/kreaturen_masse.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PNG_ORDNER = os.path.join(WURZEL, "frontend", "public", "pixel", "kreaturen")
BUEHNE_ORDNER = os.path.join(PNG_ORDNER, "buehne")
# Bühne der Ruhe-Safari: 270 Bildschirmpixel hoch (480 × 270), mittlere Tiefe
BUEHNE_H, TIEFE, SCHWELLE = 270, 0.95, 0.9
JSON_DATEI = os.path.join(WURZEL, "frontend", "src", "lib", "pixel", "kreaturen.json")

# Größenklassen (natürliche Größe als Anteil der Bühnenhöhe; auf_buehne() staucht die großen)
WINZIG, KLEIN, MITTEL, MENSCH, GROSS, RIESIG = 0.06, 0.1, 0.14, 0.2, 0.27, 0.36

GROESSE = {
    # winzig: Lichter, Feen, Knirpse
    "irrlicht": 0.05, "pixie": 0.06, "keimling": 0.06, "flauschling": 0.07, "fee": 0.07, "feendrache": 0.07,
    "laternenfrosch": 0.05, "kristallschnecke": 0.05, "moosling": 0.07, "alraune": 0.08, "aziza": 0.08,
    "kaffeegeist": 0.08, "pilzwichtel": 0.08,
    # klein
    "wichtel": 0.09, "heinzelmaennchen": 0.09, "teufelchen": 0.09, "mondhase": 0.09, "brownie": KLEIN,
    "leprechaun": KLEIN, "blaetterwicht": KLEIN, "menehune": KLEIN, "imp": KLEIN, "kappa": KLEIN, "sylphe": KLEIN,
    "windgeist": KLEIN, "rauchgeist": KLEIN, "wolpertinger": KLEIN, "elwedritsche": KLEIN, "wolkenschaf": 0.11,
    "goblin": 0.12, "basilisk": 0.12, "erdgeist": 0.12, "eisgeist": 0.12, "asrai": 0.12,
    # mittel
    "shellycoat": 0.13, "kokatrix": 0.13, "wasserspeier": 0.13, "zwerg": MITTEL, "kitsune": MITTEL,
    "schemen": MITTEL, "feuergeist": MITTEL, "wassergeist": MITTEL, "gartenschildkroete": MITTEL,
    "hobgoblin": 0.16, "selkie": 0.16, "jiaoren": 0.18, "phoenix": 0.18,
    # menschengroß
    "elf": MENSCH, "dunkelelf": MENSCH, "dryade": MENSCH, "faun": MENSCH, "kirke": MENSCH, "banshee": MENSCH,
    "draugr": MENSCH, "yuki_onna": MENSCH, "mumie": MENSCH, "blaue_maenner": MENSCH, "milchdrache": MENSCH,
    "eulenbaer": MENSCH, "fenghuang": MENSCH, "ghul": 0.19, "lich": 0.21, "mephisto": 0.21, "hirschdryade": 0.22,
    "erlkoenig": 0.22, "ork": 0.22, "dullahan": 0.22, "naga": 0.22, "engel": 0.22,
    # groß
    "oni": 0.24, "yaksha": 0.24, "werwolf": 0.24, "dschinn": 0.24, "einhorn": 0.24, "greif": 0.24,
    "pegasus": 0.25, "qilin": 0.25, "kelpie": 0.25, "waldhirsch": 0.25, "abaddon": 0.26, "ifrit": 0.26,
    "marid": 0.26, "hippogreif": 0.26, "sternenhirsch": 0.26, "zentaur": GROSS, "wendigo": GROSS,
    "mantikor": GROSS, "kerberos": GROSS, "baal": 0.28, "minotaurus": 0.28, "sphinx": 0.28, "bigfoot": 0.28,
    "troll": 0.3, "yeti": 0.3, "oger": 0.3, "donnervogel": 0.3, "himmelswal": 0.3, "nessie": 0.3,
    "seeschlange": 0.3, "airavata": 0.32, "zyklop": 0.32,
    # riesig
    "jabberwock": 0.34, "roc": 0.34, "wolkendrache": 0.34, "drache": RIESIG, "feuerdrache": RIESIG,
    "eisdrache": RIESIG, "baumriese": 0.4, "joetunn": 0.4,
}




def auf_buehne(g):
    """Größenklasse -> Anteil der Bühnenhöhe. Kleines bleibt, ab KLEIN wird es bis MENSCH
    gleitend kleiner und darüber um 28 % (sonst überragen Elfen und Riesen die Landschaft)."""
    t = min(1.0, max(0.0, (g - KLEIN) / (MENSCH - KLEIN)))
    return round(g * (1 - 0.28 * t), 3)


# Bögen, deren Figur nach links schaut (alle anderen schauen nach rechts oder nach vorn)
BLICK_LINKS = {"kokatrix", "shellycoat"}

N, SPALTEN, ZEILEN = 64, 8, 5


def mass_von(datei):
    a = np.array(Image.open(datei).convert("RGBA"))[:64, :, 3] > 0
    bilder = [a[:, c * 64:(c + 1) * 64] for c in range(SPALTEN)]
    zeilen = [np.nonzero(b.any(axis=1))[0] for b in bilder]
    spalten = [np.nonzero(b.any(axis=0))[0] for b in bilder]
    hoehe = max(z.max() for z in zeilen) + 1 - min(z.min() for z in zeilen)
    breite = max(s.max() for s in spalten) + 1 - min(s.min() for s in spalten)
    return int(max(hoehe, round(0.7 * breite)))


def verkleinern(datei, f, fuss):
    """KI-Bogen kleiner: je Bild gemittelt (mit Deckkraft gewichtet), auf die Palette des
    Bogens gesetzt, Rand in der häufigsten Umrissfarbe neu gezogen. Fußpunkt bleibt."""
    src = np.array(Image.open(datei).convert("RGBA")).astype(float) / 255
    deckt = src[:, :, 3] > 0.5
    farben = np.unique((src[deckt][:, :3] * 255).round().astype(int), axis=0)
    rand_farben = []
    for r in range(ZEILEN):
        for c in range(SPALTEN):
            m = deckt[r * 64:(r + 1) * 64, c * 64:(c + 1) * 64]
            innen = m.copy()
            innen[1:, :] &= m[:-1, :]; innen[:-1, :] &= m[1:, :]; innen[:, 1:] &= m[:, :-1]; innen[:, :-1] &= m[:, 1:]
            rand = m & ~innen
            px = (src[r * 64:(r + 1) * 64, c * 64:(c + 1) * 64][rand][:, :3] * 255).round().astype(int)
            rand_farben += [tuple(v) for v in px]
    werte, anz = np.unique(np.array(rand_farben), axis=0, return_counts=True)
    umriss = werte[anz.argmax()]
    S = max(4, round(64 * f))
    g = S / 64
    ox = round(32 - 32 * g)
    oy = round(fuss + 1 - (fuss + 1) * g)
    aus = np.zeros((N * ZEILEN, N * SPALTEN, 4), np.uint8)
    for r in range(ZEILEN):
        for c in range(SPALTEN):
            bild = src[r * 64:(r + 1) * 64, c * 64:(c + 1) * 64]
            if not bild[:, :, 3].any():
                continue
            vor = bild.copy()
            vor[:, :, :3] *= vor[:, :, 3:4]
            klein = np.array(Image.fromarray((vor * 255).round().astype(np.uint8), "RGBA").resize((S, S), Image.BOX)).astype(float) / 255
            a = klein[:, :, 3]
            maske = a > 0.42
            rgb = np.where(a[:, :, None] > 0, klein[:, :, :3] / np.maximum(a[:, :, None], 1e-6), 0) * 255
            d = ((rgb[:, :, None, :] - farben[None, None, :, :]) ** 2).sum(-1)
            q = farben[d.argmin(-1)]
            innen = maske.copy()
            innen[1:, :] &= maske[:-1, :]; innen[:-1, :] &= maske[1:, :]; innen[:, 1:] &= maske[:, :-1]; innen[:, :-1] &= maske[:, 1:]
            q[maske & ~innen] = umriss
            for y, x in zip(*np.nonzero(maske)):
                yy, xx = r * 64 + oy + y, c * 64 + ox + x
                if 0 <= oy + y < 64 and 0 <= ox + x < 64:
                    aus[yy, xx] = (*q[y, x], 255)
    return Image.fromarray(aus, "RGBA")


def fuss_von(b, seite=64):
    a = np.array(b)[:seite, :, 3]
    return int(max(np.nonzero(a[:, c * seite:(c + 1) * seite].any(axis=1))[0].max() for c in range(SPALTEN)))


# Bühnenbögen für Große: Bilder à 128 × 128, gezeichnet ab diesem Faktor, höchstens 2-fach
GROSS, AB_GROSS, MAX_GROSS = 128, 1.1, 2.0


def bogen_gross(kz, wesen, f):
    """Figur f-fach (1 < f ≤ 2) neu gezeichnet, Bilder à GROSS; Fußpunkt unten in der Mitte (GROSS − 3)"""
    alt = kz.N
    kz.N = GROSS
    try:
        b = np.zeros((GROSS * ZEILEN, GROSS * SPALTEN, 4), np.uint8)
        for r in range(ZEILEN):
            for c in range(SPALTEN):
                pose = wesen["posen"](r, c)
                if pose is None:
                    continue
                lage, punkte = pose
                dx, dy, rot, sx, sy = lage.get("*", (0, 0, 0, 1, 1))
                if r == 3 and c == SPALTEN - 1:
                    sy *= 1.03  # Atemzug im letzten Ruhebild, wie kz.bogen
                lage = {**lage, "*": (dx * f + GROSS / 2 - 32, dy * f + (GROSS - 3) - kz.FUSS, rot, sx * f, sy * f)}
                b[r * GROSS:(r + 1) * GROSS, c * GROSS:(c + 1) * GROSS] = kz.zeichne(wesen["teile"], lage, punkte)
        return Image.fromarray(b, "RGBA")
    finally:
        kz.N = alt


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(__file__))
    import kreaturen_zeichnen as kz
    import tiere
    tiere.lade_szenen()
    os.makedirs(BUEHNE_ORDNER, exist_ok=True)
    with open(JSON_DATEI, encoding="utf-8") as f:
        d = json.load(f)
    fehlt = []
    for e in d["kreaturen"]:
        e.pop("oben", None)
        e["mass"] = mass_von(os.path.join(PNG_ORDNER, e["id"] + ".png"))
        tier = tiere.TIERE.get(e["id"])
        if tier:
            # Tiere der klassischen Szenen: Größe steht bei der Figur (tiere_<szene>.py), unverändert
            e["groesse"] = tier["groesse"]
        else:
            if e["id"] not in GROESSE:
                fehlt.append(e["id"])
            e["groesse"] = auf_buehne(GROESSE.get(e["id"], MENSCH))
        e.pop("links", None)
        if e["id"] in BLICK_LINKS:
            e["links"] = True
        f = e["groesse"] * BUEHNE_H * TIEFE / e["mass"]
        ziel = os.path.join(BUEHNE_ORDNER, e["id"] + ".png")
        for feld in ("buehne", "buehneFuss", "buehneSeite"):
            e.pop(feld, None)
        figur = tier["fn"]() if tier else None
        wesen = kz.WESEN[e["id"]]() if e["id"] in kz.WESEN else figur.wesen() if figur else None
        haengt = figur.fuss if figur else None
        if wesen and f > AB_GROSS:
            f = min(f, MAX_GROSS)
            b = bogen_gross(kz, wesen, f)
            kz.sichern(kz.als_index(b), ziel, optimize=True, transparency=0)
            e["buehne"] = round(f, 3)
            e["buehneSeite"] = GROSS
            e["buehneFuss"] = fuss_von(b, GROSS) if haengt is None else round(GROSS - 3 + (haengt - kz.FUSS) * f)
        elif f < SCHWELLE:
            b = kz.bogen(wesen, f) if wesen else verkleinern(os.path.join(PNG_ORDNER, e["id"] + ".png"), f, e["fuss"])
            kz.sichern(kz.als_index(b), ziel, optimize=True, transparency=0)
            e["buehne"] = round(f, 3)
            # wer hängt (Faultier), behält seine Griffzeile: sie schrumpft mit um die Fußlinie
            e["buehneFuss"] = fuss_von(b) if haengt is None else round(kz.FUSS + (haengt - kz.FUSS) * f)
        elif os.path.exists(ziel):
            os.remove(ziel)
    with open(JSON_DATEI, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print(len(d["kreaturen"]), "Kreaturen vermessen", "– ohne Größe:" if fehlt else "", " ".join(fehlt))
