"""Schreibt die Prüfstapel einer Region für die Subagents (siehe data/bestiarium/pruefung/ANLEITUNG.md).

Aufruf: python scripts/bestiarium/eingabe_bauen.py <region> [stapelgroesse=18]
Ausgabe: data/bestiarium/pruefung/eingabe_<region>_<n>.json
"""
import json
import math
import os
import sys

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATEN = os.path.join(WURZEL, "data", "bestiarium")
EINTRAG = ("name", "native", "culture", "category", "region_group", "region", "description", "stands_for",
           "interpretations", "sources", "research_note")


def main():
    region = sys.argv[1]
    groesse = int(sys.argv[2]) if len(sys.argv) > 2 else 18
    welt = json.load(open(os.path.join(DATEN, "world_creatures_unified_v2.json"), encoding="utf-8"))
    liste = []
    for c in welt["creatures"]:
        for e in c["game_entries"]:
            if e["map"]["region"] != region:
                continue
            liste.append({"id": e["creature_sim_id"], "eintrag": {k: c.get(k) for k in EINTRAG}, "spiel": e})
    if not liste:
        sys.exit(f"Keine Wesen in Region {region!r}")
    n = math.ceil(len(liste) / groesse)
    je = math.ceil(len(liste) / n)
    for i in range(n):
        pfad = os.path.join(DATEN, "pruefung", f"eingabe_{region}_{i + 1}.json")
        with open(pfad, "w", encoding="utf-8") as f:
            json.dump(liste[i * je:(i + 1) * je], f, ensure_ascii=False, indent=1)
    print(f"{region}: {len(liste)} Wesen in {n} Stapeln à ~{je}")


if __name__ == "__main__":
    main()
