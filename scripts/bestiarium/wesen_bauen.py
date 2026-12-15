"""Baut die Spieldaten des Bestiariums aus data/bestiarium.

Eingabe:
  data/bestiarium/world_creatures_unified_v2.json   alle Wesen mit game_entries (Entwurf)
  data/bestiarium/pruefung/<region>_<n>.json        geprüfte, übersetzte Einträge je Region

Ausgabe:
  frontend/src/lib/bestiarium/wesen.json            Index aller Karten (ohne FSK 16): Werte, Klasse, Ort
  frontend/src/lib/bestiarium/texte/<region>.json   Texte der geprüften Wesen einer Region (wird nachgeladen)

Aufruf: python scripts/bestiarium/wesen_bauen.py
"""
import glob
import json
import os
import re

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATEN = os.path.join(WURZEL, "data", "bestiarium")
ZIEL = os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium")

# Wesen mit fertigem Pixel-Bogen aus der Ruhe-Safari (public/pixel/kreaturen/<sprite>.png)
SPRITE = {
    "coffee_spirit": "kaffeegeist", "elwetritsche": "elwedritsche", "kitsune-fox-form": "kitsune", "huli-jing": "kitsune", "gumiho": "kitsune",
    "cerberos": "kerberos", "centaur": "zentaur", "cyclope": "zyklop", "cockatrice": "kokatrix",
    "dark-elf": "dunkelelf", "dragon": "drache", "unicorn": "einhorn", "griffin": "greif",
    "angel": "engel", "dwarf": "zwerg", "ogre": "oger", "orc": "ork", "mummy": "mumie",
    "werewolf": "werwolf", "will-o-the-wisp": "irrlicht", "fairy": "fee", "manticore": "mantikor",
    "minotaur": "minotaurus", "phoenix": "phoenix", "jinn": "dschinn", "blue-men-of-minch": "blaue_maenner",
    "ghoul": "ghul", "gargoyle": "wasserspeier", "thunderbird": "donnervogel", "sea-serpent": "seeschlange",
    "yuki-onna": "yuki_onna", "dryad": "dryade", "elf": "elf", "jotunn": "joetunn",
}


# Nicht ins Bestiarium: keine Fabelwesen, sondern reale Menschengruppen oder Rollen
# ramanga: bei Frazer (Golden Bough, Kap. XXI.4) Diener der Betsileo-Adligen in Madagaskar, kein Wesen
# Nicht ins Bestiarium: Figuren aus geschützten Werken (Diablo: Blizzard; Dementor, Hauself: J. K. Rowling)
AUSGESCHLOSSEN = {"ramanga", "diablo", "dementor", "house-elf"}
# Doppelte Karten, im Spiel zusammengelegt (frontend/src/lib/bestiarium/stand.ts, ZUSAMMENGELEGT):
# keine eigene Karte mehr, ihre Texte bleiben aber erhalten
ZUSAMMENGELEGT = {"wechselbalg", "wisp"}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def main():
    welt = json.load(open(os.path.join(DATEN, "world_creatures_unified_v2.json"), encoding="utf-8"))
    sprites = {k["id"] for k in json.load(open(os.path.join(WURZEL, "frontend", "src", "lib", "pixel", "kreaturen.json"), encoding="utf-8"))["kreaturen"]}

    geprueft = {}  # id -> (region, eintrag)
    for pfad in sorted(glob.glob(os.path.join(DATEN, "pruefung", "*_*.json"))):
        name = os.path.basename(pfad)
        if name.startswith("eingabe_"):
            continue
        region = name.rsplit("_", 1)[0]
        for wid, e in json.load(open(pfad, encoding="utf-8")).items():
            geprueft[wid] = (region, e)

    regionen = {}
    for rk, r in welt["meta"]["game_regions"].items():
        regionen[rk] = {"name": r["name"], "gebiete": {ak: a["name"] for ak, a in r["areas"].items()}}

    karten, texte = [], {}
    for c in welt["creatures"]:
        for e in c["game_entries"]:
            wid = e["creature_sim_id"]
            if wid in AUSGESCHLOSSEN:
                continue
            g = geprueft.get(wid, (None, None))[1]
            fsk = g["fsk"] if g else e["fsk"]
            if fsk == 16:
                continue
            s = e["stats"]
            begegnung = g["begegnung"] if g else e["encounter"]
            k = {
                "id": wid,
                "name": g["name"] if g else {"en": c["name"] if len(c["game_entries"]) == 1 else wid.replace("-", " ").title()},
                "klasse": e["class"],
                "sterne": e["stars"],
                "werte": {"phy": s["phy"], "mag": s["mag"], "int": s["int"], "elu": s["elu"], "soc": s["soc"]},
                "ali": s["ali"],
                "region": e["map"]["region"],
                "gebiet": e["map"]["area"],
                "begegnung": begegnung,
                "kultur": c["region_group"],
                "geprueft": bool(g),
            }
            if "ali_range" in s:
                k["aliSpanne"] = s["ali_range"]
            if fsk:
                k["fsk"] = fsk
            sp = SPRITE.get(wid, wid)
            if sp in sprites:
                k["sprite"] = sp
            if wid not in ZUSAMMENGELEGT:
                karten.append(k)
            if g:
                t = {f: g[f] for f in ("hintergrund", "wiki", "quellen", "quiz", "spur", "gruss", "raetsel", "hilfe", "gespraech") if g.get(f) is not None}
                texte.setdefault(e["map"]["region"], {})[wid] = t

    # Ergänzungen von Hand (data/bestiarium/zusatz.json): neue Karten und geänderte Felder, Texte werden tief gemischt
    def mische(ziel, quelle):
        for key, wert in quelle.items():
            if isinstance(wert, dict) and isinstance(ziel.get(key), dict):
                mische(ziel[key], wert)
            else:
                ziel[key] = wert
    zusatz = json.load(open(os.path.join(DATEN, "zusatz.json"), encoding="utf-8"))
    nach_id = {k["id"]: k for k in karten}
    for z in zusatz["karten"]:
        if z["id"] in nach_id:
            nach_id[z["id"]].update(z)
        else:
            karten.append(z)
    for region, eintraege in zusatz["texte"].items():
        for wid, t in eintraege.items():
            mische(texte.setdefault(region, {}).setdefault(wid, {}), t)

    # Rätsel, die zum Wesen passen (data/bestiarium/raetsel/<region>.json), ersetzen die allgemeinen
    ersetzt = 0
    for region, t in texte.items():
        pfad = os.path.join(DATEN, "raetsel", f"{region}.json")
        if not os.path.exists(pfad):
            continue
        for wid, r in json.load(open(pfad, encoding="utf-8")).items():
            if wid in t and t[wid].get("raetsel"):
                assert len(r["antworten"]["de"]) == 3 and len(r["antworten"]["en"]) == 3, wid
                t[wid]["raetsel"] = {f: r[f] for f in ("frage", "antworten", "geloest", "falsch", "herkunft", "quelle") if r.get(f)}
                ersetzt += 1
    print(f"{ersetzt} passende Rätsel eingesetzt")

    os.makedirs(os.path.join(ZIEL, "texte"), exist_ok=True)
    with open(os.path.join(ZIEL, "wesen.json"), "w", encoding="utf-8") as f:
        json.dump({"regionen": regionen, "karten": karten}, f, ensure_ascii=False, separators=(",", ":"))
    for region, t in texte.items():
        with open(os.path.join(ZIEL, "texte", f"{region}.json"), "w", encoding="utf-8") as f:
            json.dump(t, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(karten)} Karten, {sum(k['geprueft'] for k in karten)} geprüft, {sum('sprite' in k for k in karten)} mit Sprite, Texte: {sorted(texte)}")


if __name__ == "__main__":
    main()
