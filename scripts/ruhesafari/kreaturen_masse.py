"""Maße der Fabelwesen-Bögen in kreaturen.json nachtragen.

mass:    Figurgröße in Bogenpixeln aus den Ruhe-Bildern (Zeile 0): die Höhe, bei langen
         Wesen (Drache, Wal) mindestens 0,7 × Breite, damit sie nicht ausufern
groesse: dieses Maß auf der Ruhe-Safari-Bühne als Anteil der Bühnenhöhe, damit ein
         Irrlicht winzig und ein Drache riesig aussieht

Nach kreaturen.py oder kreaturen_zeichnen.py aufrufen:
    python scripts/ruhesafari/kreaturen_masse.py
"""
import json
import os

import numpy as np
from PIL import Image

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PNG_ORDNER = os.path.join(WURZEL, "frontend", "public", "pixel", "kreaturen")
JSON_DATEI = os.path.join(WURZEL, "frontend", "src", "lib", "pixel", "kreaturen.json")

# Größenklassen (Anteil der Bühnenhöhe)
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


def mass_von(datei):
    a = np.array(Image.open(datei).convert("RGBA"))[:64, :, 3] > 0
    bilder = [a[:, c * 64:(c + 1) * 64] for c in range(4)]
    zeilen = [np.nonzero(b.any(axis=1))[0] for b in bilder]
    spalten = [np.nonzero(b.any(axis=0))[0] for b in bilder]
    hoehe = max(z.max() for z in zeilen) + 1 - min(z.min() for z in zeilen)
    breite = max(s.max() for s in spalten) + 1 - min(s.min() for s in spalten)
    return int(max(hoehe, round(0.7 * breite)))


if __name__ == "__main__":
    with open(JSON_DATEI, encoding="utf-8") as f:
        d = json.load(f)
    fehlt = []
    for e in d["kreaturen"]:
        e.pop("oben", None)
        e["mass"] = mass_von(os.path.join(PNG_ORDNER, e["id"] + ".png"))
        if e["id"] not in GROESSE:
            fehlt.append(e["id"])
        e["groesse"] = GROESSE.get(e["id"], MENSCH)
    with open(JSON_DATEI, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print(len(d["kreaturen"]), "Kreaturen vermessen", "– ohne Größe:" if fehlt else "", " ".join(fehlt))
