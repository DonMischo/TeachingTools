"""Verbindet die Regionskarten zu einer Welt und baut die Innenräume.

Liest alle frontend/src/lib/bestiarium/karten/<region>.json und ergänzt sie um
  ausgaenge  Wege zum Kartenrand: {p: [x, y], ziel: Region}. Wer auf das Randfeld tritt, wandert weiter.
  stein      Feld des Teleportsteins (jede Region hat einen, alle führen in die Hauptstadt und zueinander)
  tueren     Feld vor einer Haustür: {p, ziel: Innenraum-Kennung, name}
und schreibt karten/innen.json mit allen Innenräumen (Raster, Möbel, Rückweg nach draußen).

Reihenfolge: <region>_raster.py bzw. stadt_raster.py → welt_verbinden.py → karte_malen.py alle

Aufruf: python scripts/bestiarium/welt_verbinden.py
"""
import json
import os
import random

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KARTEN = os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "karten")
BODEN = ".,:*sbfxyu/"

# Region → (Seite, Ziel, Abschnitt der Seite als Anteil von–bis)
AUSGAENGE = {
    "city": [("S", "village", 0.4, 0.6)],
    "village": [("W", "city", 0.4, 0.8), ("S", "forest", 0.2, 0.8), ("N", "castle", 0.2, 0.5), ("N", "graveyard", 0.75, 1.0), ("E", "waters", 0.3, 0.8)],
    "forest": [("N", "village", 0.3, 1.0), ("N", "village_japan", 0.0, 0.2), ("W", "village_americas", 0.0, 0.5), ("W", "mythic_forest", 0.6, 1.0), ("E", "dark_forest", 0.0, 1.0), ("S", "moor", 0.15, 0.5), ("S", "mountains", 0.6, 0.95)],
    "mythic_forest": [("E", "forest", 0.0, 1.0), ("S", "dark_forest", 0.5, 1.0)],
    "dark_forest": [("W", "forest", 0.6, 1.0), ("N", "mythic_forest", 0.3, 1.0), ("S", "caves", 0.2, 0.9)],
    "castle": [("S", "village", 0.3, 0.7), ("E", "graveyard", 0.5, 1.0), ("N", "mountains", 0.55, 0.95), ("W", "village_middle_east", 0.2, 0.8)],
    "graveyard": [("S", "village", 0.1, 0.6), ("W", "castle", 0.5, 0.9), ("E", "caves", 0.2, 0.8)],
    "waters": [("W", "village", 0.3, 0.7), ("S", "moor", 0.1, 0.5), ("E", "village_africa", 0.2, 0.8), ("S", "village_oceania", 0.6, 0.95), ("N", "sea", 0.3, 0.9)],
    "moor": [("W", "forest", 0.3, 0.7), ("N", "waters", 0.1, 0.45), ("E", "village_southeast_asia", 0.3, 0.8)],
    "caves": [("W", "graveyard", 0.3, 0.7), ("N", "dark_forest", 0.1, 0.4), ("E", "village_india", 0.2, 0.8)],
    # Die Wege mountains ↔ sky bleiben eingetragen, obwohl das Spiel sie abschaltet (welt.ts OHNE_WEG): An ihnen hängen
    # Umland, Verstecke und Truhen
    "mountains": [("W", "forest", 0.3, 0.7), ("S", "castle", 0.1, 0.45), ("N", "village_japan", 0.0, 0.45), ("E", "village_steppe", 0.2, 0.8), ("N", "sky", 0.55, 0.95), ("E", "ice", 0.84, 0.98)],
    # Kulturdörfer (lib/bestiarium/kulturen.ts)
    "village_japan": [("S", "forest", 0.0, 0.3), ("S", "mountains", 0.5, 1.0), ("E", "village_china", 0.2, 0.6)],
    "village_china": [("W", "village_japan", 0.3, 0.7)],
    "village_africa": [("W", "waters", 0.3, 0.7), ("N", "desert", 0.5, 0.9)],
    "village_oceania": [("N", "waters", 0.3, 0.7), ("E", "sea", 0.3, 0.7)],
    "village_southeast_asia": [("W", "moor", 0.3, 0.7), ("N", "rainforest", 0.2, 0.8)],
    "village_steppe": [("W", "mountains", 0.3, 0.7), ("N", "ice", 0.3, 0.8)],
    "village_india": [("W", "caves", 0.3, 0.7)],
    "village_middle_east": [("E", "castle", 0.3, 0.7), ("N", "desert", 0.2, 0.6)],
    # Wüste (Stufe 4, wueste_raster.py): von der Oase und vom Dorf in Afrika aus
    "desert": [("S", "village_middle_east", 0.05, 0.4), ("S", "village_africa", 0.6, 0.95)],
    "village_americas": [("E", "forest", 0.3, 0.7), ("N", "rainforest", 0.2, 0.8)],
    # Regenwald und Meer (Stufe 4), Eis und Himmel (Stufe 5), regionen_raster.py
    "rainforest": [("S", "village_southeast_asia", 0.05, 0.4), ("S", "village_americas", 0.6, 0.95)],
    "sea": [("S", "waters", 0.03, 0.2), ("W", "village_oceania", 0.4, 0.7)],
    "ice": [("W", "mountains", 0.3, 0.7), ("S", "village_steppe", 0.05, 0.4)],
    "sky": [("S", "mountains", 0.05, 0.4)],
}
STEINE = {"village_japan": [3, 28], "village_china": [3, 28], "village_africa": [3, 28], "village_oceania": [3, 28], "village_southeast_asia": [3, 28], "village_steppe": [3, 28], "village_india": [3, 28], "village_middle_east": [3, 28], "village_americas": [3, 28], "village": [2, 24], "forest": [2, 19], "mythic_forest": [2, 13], "dark_forest": [2, 15], "castle": [2, 15], "graveyard": [2, 17], "waters": [2, 16], "moor": [3, 16], "caves": [3, 17], "mountains": [3, 16], "desert": [7, 19], "rainforest": [8, 35], "sea": [7, 19], "ice": [7, 19], "sky": [7, 27]}

# Innenraum je Gebäude: Region → Art → Liste der Vorlagen in der Reihenfolge der Objekte
INNEN = {
    "village": {"haus": ["backstube", "wohnhaus", "wohnhaus", "schmiede", "wohnhaus", "wirtshaus", "wohnhaus", "wohnhaus"],
                "bibliothek": ["buecherei"], "hof": ["scheune", "scheune"], "muehle": ["muehle"]},
    "forest": {"haus": ["wohnhaus"], "hof": ["scheune"]},
    "dark_forest": {"hof": ["huette"]},
    "castle": {"turm": ["turm", "turm", "rittersaal", "turm", "turm"]},
    "graveyard": {"haus": ["kapelle"], "gruft": ["gruft"]},
    "waters": {"muehle": ["muehle"], "hof": ["huette"]},
    "moor": {"hof": ["huette"]},
    "mountains": {"berghuette": ["huette"]},
}
# Höhlen hinter einem Eingang: Region → Art des Eingangs → Kennung der Karte in berghoehlen.json (gebirge_hoehlen_raster.py).
# Die Tür liegt mittig vor dem 3 × 2 Felder großen Eingang.
HOEHLEN = {"mountains": {"berghoehle": "mountains-eishoehle", "stollen": "mountains-stollen"}}
# Wo steht die Tür? Versatz vom Objekt-Ursprung zum Feld davor
TUER_BEI = {"haus": (2, 4), "hof": (2, 4), "bibliothek": (1, 3), "muehle": (1, 4), "turm": (1, 4), "gruft": (0, 2), "berghuette": (1, 2)}
GRUNDRISS = {"haus": (5, 4), "hof": (5, 4), "bibliothek": (4, 3), "muehle": (3, 4), "turm": (3, 4), "gruft": (2, 2), "berghuette": (3, 2)}
# Gebiet der Region, zu dem der Innenraum zählt (dort wohnen Wesen dieses Gebiets)
GEBIET = {("village", "haus"): "homes", ("village", "bibliothek"): "homes", ("village", "hof"): "farm", ("village", "muehle"): "farm",
          ("forest", "haus"): "woods", ("forest", "hof"): "woods", ("dark_forest", "hof"): "mist", ("castle", "turm"): "towers",
          ("graveyard", "haus"): "graves", ("graveyard", "gruft"): "graves", ("waters", "muehle"): "rivers", ("waters", "hof"): "lakes", ("moor", "hof"): "marsh", ("mountains", "berghuette"): "slopes"}
NAMEN = {
    "wohnhaus": ("Wohnhaus", "House"), "backstube": ("Backstube", "Bakery"), "schmiede": ("Schmiede", "Smithy"),
    "wirtshaus": ("Wirtshaus", "Inn"), "buecherei": ("Dorfbücherei", "Village library"), "bibliothek": ("Große Bibliothek", "Great Library"),
    "scheune": ("Scheune", "Barn"), "muehle": ("Mühle", "Mill"), "huette": ("Hütte", "Hut"), "turm": ("Turm", "Tower"),
    "rittersaal": ("Rittersaal", "Great hall"), "kapelle": ("Kapelle", "Chapel"), "gruft": ("Gruft", "Crypt"),
    "kathedrale": ("Kathedrale", "Cathedral"), "rathaus": ("Rathaus", "Town hall"), "gildenhaus": ("Gildenhaus", "Guild hall"),
}

# Vorlagen: Innenmaß (b, h), Boden, Wand, Möbel (Art, x, y) in Bodenfeldern, Wandschmuck (Art, x), Bodenschmuck (Art, x, y).
# Grundrisse nach echten Vorbildern: Kathedrale mit Mittelschiff, Seitenschiffen, Pfeilerreihen und Chor;
# Bibliothek mit Regalgassen und Lesetischen; Rittersaal mit langer Tafel und Kamin an der Stirnwand.
VORLAGEN = {
    "wohnhaus": dict(b=9, h=6, boden="holz", wand="putz",
                     moebel=[("kamin", 1, 0), ("schrank", 4, 0), ("bett", 8, 0), ("tisch", 1, 3), ("stuhl", 4, 4), ("pflanze", 8, 5)],
                     wand_deko=[("fenster", 6), ("bild", 0)], boden_deko=[("teppich", 5, 2)]),
    "huette": dict(b=8, h=5, boden="holz", wand="putz",
                   moebel=[("kamin", 0, 0), ("bett", 7, 0), ("kommode", 3, 0), ("tisch", 0, 2), ("fass", 7, 4)],
                   wand_deko=[("fenster", 5)], boden_deko=[]),
    "backstube": dict(b=10, h=6, boden="ziegel", wand="putz",
                      moebel=[("ofen", 1, 0), ("kamin", 4, 0), ("regal", 7, 0), ("theke", 3, 3), ("sack", 0, 4), ("sack", 0, 5), ("fass", 9, 5)],
                      wand_deko=[("fenster", 6)], boden_deko=[]),
    "schmiede": dict(b=9, h=6, boden="stein", wand="stein",
                     moebel=[("kamin", 1, 0), ("ofen", 4, 0), ("kommode", 6, 0), ("tisch", 5, 3), ("fass", 0, 4), ("fass", 0, 5), ("kiste", 8, 5)],
                     wand_deko=[("fackel", 3), ("fackel", 8)], boden_deko=[]),
    "wirtshaus": dict(b=13, h=8, boden="holz", wand="putz",
                      moebel=[("regal", 1, 0), ("theke", 1, 2), ("kamin", 10, 0), ("tisch", 6, 1), ("stuhl", 5, 2), ("stuhl", 9, 2),
                              ("tisch", 2, 5), ("stuhl", 5, 6), ("tisch", 8, 5), ("stuhl", 11, 6), ("fass", 12, 7), ("fass", 0, 7)],
                      wand_deko=[("fenster", 5), ("fenster", 8), ("bild", 12)], boden_deko=[]),
    "buecherei": dict(b=11, h=6, boden="holz", wand="putz",
                      moebel=[("regal", 0, 0), ("regal", 3, 0), ("regal", 8, 0), ("tisch", 4, 3), ("stuhl", 3, 4), ("stuhl", 7, 4), ("pflanze", 10, 5)],
                      wand_deko=[("fenster", 6)], boden_deko=[("teppich", 4, 2)]),
    "bibliothek": dict(b=17, h=10, boden="stein", wand="stein",
                       moebel=[("regal", 0, 0), ("regal", 3, 0), ("regal", 11, 0), ("regal", 14, 0),
                               ("regal", 0, 3), ("regal", 0, 5), ("regal", 0, 7), ("regal", 14, 3), ("regal", 14, 5), ("regal", 14, 7),
                               ("regal", 4, 4), ("regal", 10, 4), ("saeule", 5, 7), ("saeule", 11, 7), ("pult", 8, 2),
                               ("tisch", 4, 7), ("tisch", 10, 7), ("pflanze", 16, 9), ("pflanze", 0, 9)],
                       wand_deko=[("fenster", 6), ("fenster", 9), ("fackel", 8)], boden_deko=[("teppich", 7, 4)]),
    "scheune": dict(b=10, h=6, boden="holz", wand="holz",
                    moebel=[("kiste", 0, 0), ("kiste", 1, 0), ("fass", 2, 0), ("sack", 8, 0), ("sack", 9, 0), ("sack", 9, 1), ("kommode", 4, 0),
                            ("fass", 0, 5), ("kiste", 9, 5)],
                    wand_deko=[("fackel", 3)], boden_deko=[]),
    "muehle": dict(b=8, h=7, boden="holz", wand="stein",
                   moebel=[("muehlstein", 3, 2), ("sack", 0, 0), ("sack", 1, 0), ("sack", 0, 1), ("kiste", 7, 0), ("fass", 7, 6), ("fass", 0, 6)],
                   wand_deko=[("fenster", 4)], boden_deko=[]),
    "turm": dict(b=7, h=6, boden="stein", wand="stein",
                 moebel=[("fass", 0, 0), ("kiste", 1, 0), ("regal", 4, 0), ("tisch", 1, 3), ("stuhl", 4, 4)],
                 wand_deko=[("fackel", 3)], boden_deko=[]),
    "rittersaal": dict(b=15, h=8, boden="stein", wand="stein",
                       moebel=[("kamin", 6, 0), ("thron", 3, 0), ("thron", 11, 0), ("tafel", 3, 3), ("tafel", 6, 3), ("tafel", 9, 3),
                               ("tafel", 3, 5), ("tafel", 6, 5), ("tafel", 9, 5), ("saeule", 1, 2), ("saeule", 13, 2), ("saeule", 1, 6), ("saeule", 13, 6)],
                       wand_deko=[("banner", 1), ("banner", 13), ("fackel", 5), ("fackel", 9)], boden_deko=[]),
    "kapelle": dict(b=9, h=7, boden="stein", wand="stein",
                    moebel=[("altar", 3, 0), ("kirchenbank", 1, 3), ("kirchenbank", 5, 3), ("kirchenbank", 1, 5), ("kirchenbank", 5, 5)],
                    wand_deko=[("buntglas", 1), ("buntglas", 7), ("fackel", 2), ("fackel", 6)], boden_deko=[("laeufer", 4, 2)]),
    "gruft": dict(b=9, h=6, boden="stein", wand="stein",
                  moebel=[("sarkophag", 2, 1), ("sarkophag", 5, 1), ("saeule", 0, 1), ("saeule", 8, 1), ("saeule", 0, 4), ("saeule", 8, 4)],
                  wand_deko=[("fackel", 2), ("fackel", 6)], boden_deko=[("knochen", 0, 5), ("knochen", 8, 0)]),
    "kathedrale": dict(b=13, h=12, boden="stein", wand="stein",
                       moebel=[("altar", 5, 0), ("saeule", 2, 2), ("saeule", 10, 2), ("saeule", 2, 5), ("saeule", 10, 5), ("saeule", 2, 8), ("saeule", 10, 8),
                               ("kirchenbank", 3, 4), ("kirchenbank", 7, 4), ("kirchenbank", 3, 6), ("kirchenbank", 7, 6),
                               ("kirchenbank", 3, 8), ("kirchenbank", 7, 8), ("kirchenbank", 3, 10), ("kirchenbank", 7, 10)],
                       wand_deko=[("buntglas", 1), ("buntglas", 3), ("rosette", 6), ("buntglas", 9), ("buntglas", 11)], boden_deko=[("laeufer", 6, 2)]),
    "rathaus": dict(b=13, h=7, boden="holz", wand="putz",
                    moebel=[("regal", 0, 0), ("kommode", 4, 0), ("regal", 10, 0), ("tafel", 3, 3), ("tafel", 6, 3), ("stuhl", 2, 3), ("stuhl", 10, 3), ("pflanze", 0, 6), ("pflanze", 12, 6)],
                    wand_deko=[("banner", 3), ("fenster", 7), ("banner", 9)], boden_deko=[("teppich", 5, 4)]),
    "gildenhaus": dict(b=11, h=7, boden="holz", wand="putz",
                       moebel=[("theke", 1, 1), ("regal", 1, 0), ("kamin", 8, 0), ("tisch", 6, 3), ("stuhl", 5, 4), ("kiste", 0, 6), ("kiste", 1, 6), ("fass", 10, 6)],
                       wand_deko=[("bild", 5), ("fenster", 6)], boden_deko=[]),
}
# Obergeschosse (alle 9 × 6; die beiden oberen Ecken bleiben frei für die Treppen)
VORLAGEN.update({
    "stube": dict(b=9, h=6, boden="holz", wand="putz",
                  moebel=[("kamin", 2, 0), ("regal", 4, 0), ("tisch", 3, 3), ("stuhl", 2, 3), ("stuhl", 6, 4), ("pflanze", 0, 5)],
                  wand_deko=[("fenster", 7), ("bild", 1)], boden_deko=[]),
    "schlafkammer": dict(b=9, h=6, boden="holz", wand="putz",
                         moebel=[("bett", 2, 0), ("bett", 4, 0), ("schrank", 5, 0), ("kommode", 1, 5), ("pflanze", 8, 5)],
                         wand_deko=[("fenster", 3), ("bild", 1)], boden_deko=[("teppich", 3, 2)]),
    "gaestezimmer": dict(b=9, h=6, boden="holz", wand="putz",
                         moebel=[("bett", 2, 0), ("bett", 4, 0), ("bett", 6, 0), ("kommode", 3, 5), ("stuhl", 1, 3), ("fass", 8, 5)],
                         wand_deko=[("fenster", 3), ("fenster", 5)], boden_deko=[]),
    "dachboden": dict(b=9, h=6, boden="holz", wand="holz",
                      moebel=[("kiste", 2, 0), ("kiste", 3, 0), ("fass", 5, 0), ("sack", 6, 0), ("kiste", 1, 4), ("sack", 7, 4), ("sack", 7, 5), ("kommode", 3, 5)],
                      wand_deko=[("fenster", 4)], boden_deko=[]),
    "mahlboden": dict(b=9, h=6, boden="holz", wand="stein",
                      moebel=[("muehlstein", 3, 2), ("sack", 2, 0), ("sack", 3, 0), ("sack", 6, 0), ("kiste", 6, 4), ("fass", 1, 5)],
                      wand_deko=[("fenster", 4)], boden_deko=[]),
    "wachstube": dict(b=9, h=6, boden="stein", wand="stein",
                      moebel=[("tisch", 3, 3), ("stuhl", 2, 3), ("stuhl", 6, 4), ("regal", 4, 0), ("fass", 2, 0), ("kiste", 7, 5)],
                      wand_deko=[("fackel", 3), ("banner", 7)], boden_deko=[]),
    "turmkammer": dict(b=9, h=6, boden="stein", wand="stein",
                       moebel=[("bett", 3, 0), ("kommode", 4, 0), ("thron", 2, 3), ("tisch", 4, 3), ("kiste", 7, 5)],
                       wand_deko=[("fenster", 2), ("fackel", 7)], boden_deko=[("teppich", 5, 1)]),
    "ratssaal": dict(b=9, h=6, boden="holz", wand="putz",
                     moebel=[("thron", 4, 0), ("tafel", 1, 2), ("tafel", 5, 2), ("stuhl", 2, 3), ("stuhl", 6, 3), ("regal", 5, 5), ("pflanze", 0, 5)],
                     wand_deko=[("banner", 2), ("banner", 6), ("fenster", 7)], boden_deko=[]),
    "kontor": dict(b=9, h=6, boden="holz", wand="putz",
                   moebel=[("regal", 2, 0), ("theke", 3, 2), ("kiste", 6, 0), ("kiste", 7, 5), ("fass", 0, 5), ("stuhl", 1, 3)],
                   wand_deko=[("fenster", 6), ("bild", 1)], boden_deko=[]),
    "lesesaal": dict(b=9, h=6, boden="holz", wand="stein",
                     moebel=[("regal", 2, 0), ("regal", 5, 0), ("tisch", 3, 3), ("pult", 7, 3), ("regal", 1, 5), ("pflanze", 8, 5)],
                     wand_deko=[("fenster", 1), ("fackel", 4)], boden_deko=[]),
})
NAMEN.update({
    "stube": ("Stube im Obergeschoss", "Upstairs parlour"), "schlafkammer": ("Schlafkammer", "Bedchamber"),
    "gaestezimmer": ("Gästezimmer", "Guest room"), "dachboden": ("Dachboden", "Attic"), "mahlboden": ("Mahlboden", "Milling floor"),
    "wachstube": ("Wachstube", "Guard room"), "turmkammer": ("Turmkammer", "Tower chamber"), "ratssaal": ("Ratssaal", "Council chamber"),
    "kontor": ("Kontor", "Counting house"), "lesesaal": ("Lesesaal", "Reading room"),
})
# Wo im Erdgeschoss die Treppe nach oben steht (Bodenfeld an der Rückwand; das Feld davor bleibt frei)
TREPPE_EG = {"wohnhaus": (0, 0), "backstube": (0, 0), "schmiede": (0, 0), "wirtshaus": (12, 0), "buecherei": (7, 0), "bibliothek": (6, 0),
             "scheune": (7, 0), "muehle": (5, 0), "turm": (3, 0), "rathaus": (8, 0), "gildenhaus": (10, 0)}


def geschosse(vorlage, stock=None):
    """Obergeschosse eines Hauses, von unten nach oben — so viele, wie das Haus hoch ist."""
    if vorlage in ("wohnhaus", "backstube", "schmiede"):
        n = stock or 2
        return (["schlafkammer"] if n == 2 else ["stube", "schlafkammer"] if n == 3 else ["stube", "schlafkammer", "dachboden"])
    return {"wirtshaus": ["gaestezimmer", "gaestezimmer"] if (stock or 2) >= 3 else ["gaestezimmer"], "buecherei": ["lesesaal"], "bibliothek": ["lesesaal"],
            "scheune": ["dachboden"], "muehle": ["mahlboden", "schlafkammer"], "turm": ["wachstube", "turmkammer"],
            "rathaus": ["ratssaal"], "gildenhaus": ["kontor"]}.get(vorlage, [])


# Grundriss der Möbel: Breite, Tiefe in Feldern (das Bild ist höher und ragt nach oben)
MASS = {"kamin": (2, 1), "schrank": (3, 1), "bett": (1, 2), "tisch": (2, 2), "stuhl": (1, 1), "pflanze": (1, 1), "kommode": (3, 1),
        "regal": (3, 1), "theke": (3, 2), "ofen": (2, 1), "fass": (1, 1), "kiste": (1, 1), "sack": (1, 1), "muehlstein": (2, 2),
        "saeule": (1, 1), "pult": (1, 1), "tafel": (3, 1), "thron": (1, 1), "altar": (3, 2), "kirchenbank": (3, 1), "sarkophag": (2, 2)}


def innenraum(kennung, vorlage, region, zurueck, an, gebiet=None, name=None, treppen=()):
    """zurueck/an: Karte und Feld vor der Haustür (None für Obergeschosse ohne Ausgang).
    treppen: Liste (Art »auf«/»ab«, Bodenfeld (x, y), Ziel-Kennung)."""
    v = VORLAGEN[vorlage]
    b, h = v["b"], v["h"]
    B, H = max(21, b + 4), max(13, h + 5)
    ox, oy = (B - b) // 2, (H - h - 3) // 2 + 2          # linke obere Ecke des Bodens (darüber zwei Felder Wand)
    g = [[" "] * B for _ in range(H)]
    for y in range(oy - 2, oy + h + 1):
        for x in range(ox - 1, ox + b + 1):
            g[y][x] = "." if ox <= x < ox + b and oy <= y < oy + h else "#"
    tx = ox + b // 2
    if zurueck:
        g[oy + h][tx] = ","                               # Schwelle: wer darauf tritt, geht hinaus
    objekte = []
    for art, x, y in v["moebel"]:
        w, t = MASS[art]
        for yy in range(y, y + t):
            for xx in range(x, x + w):
                g[oy + yy][ox + xx] = "M"
        objekte.append({"art": art, "x": ox + x, "y": oy + y})
    tueren = [{"p": [tx, oy + h], "ziel": zurueck, "an": an}] if zurueck else []
    deko = [[a, ox + x, oy + y] for a, x, y in v["boden_deko"]]
    for art, (x, y), ziel in treppen:
        if g[oy + y][ox + x] != "." or g[oy + y + 1][ox + x] != ".":
            raise SystemExit(f"Vorlage {vorlage}: Treppe {art} bei {x},{y} steht nicht frei")
        deko.append([f"treppe_{art}", ox + x, oy + y])
        tueren.append({"p": [ox + x, oy + y], "ziel": ziel, "treppe": art, "name": {"de": "Nach oben" if art == "auf" else "Nach unten", "en": "Upstairs" if art == "auf" else "Downstairs"}})
    start = [tx, oy + h - 1] if zurueck else [ox + treppen[0][1][0], oy + treppen[0][1][1] + 1]
    if g[start[1]][start[0]] != "." or all(g[start[1] + dy][start[0] + dx] != "." for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))):
        raise SystemExit(f"Vorlage {vorlage}: Möbel versperren den Eingang")
    de, en = NAMEN[vorlage]
    return {
        "breite": B, "hoehe": H, "raster": ["".join(z) for z in g], "gebiete": {}, "objekte": objekte,
        "start": start, "bild": f"/bestiarium/karten/innen/{kennung}.png",
        "innen": {"vorlage": vorlage, "boden": v["boden"], "wand": v["wand"], "raum": [ox, oy, b, h],
                  "wand_deko": [[a, ox + x] for a, x in v["wand_deko"]], "boden_deko": deko},
        "region": region, **({"gebiet": gebiet} if gebiet else {}),
        "name": name or {"de": de, "en": en},
        "tueren": tueren,
    }


def haus(innen, kennung, vorlage, region, an, gebiet, name, stock=None):
    """Erdgeschoss und alle Obergeschosse eines Hauses, durch Treppen verbunden. Wer eine Treppe nimmt, kommt
    auf dem Feld vor der Gegentreppe an."""
    oben = geschosse(vorlage, stock)
    kennungen = [kennung] + [f"{kennung}-og{i + 1}" for i in range(len(oben))]
    vorlagen = [vorlage] + oben
    for i, vl in enumerate(vorlagen):
        treppen = []
        if i > 0:
            treppen.append(("ab", (8, 0) if i % 2 else (0, 0), kennungen[i - 1]))
        if i + 1 < len(vorlagen):
            treppen.append(("auf", TREPPE_EG[vl] if i == 0 else ((0, 0) if i % 2 else (8, 0)), kennungen[i + 1]))
        titel = name if i == 0 else None
        innen[kennungen[i]] = innenraum(kennungen[i], vl, region, region if i == 0 else None, an if i == 0 else None, gebiet, titel, treppen)
    for i, kn in enumerate(kennungen):          # Ankunft: das Feld vor der Gegentreppe im anderen Geschoss
        for tu in innen[kn]["tueren"]:
            if "treppe" not in tu:
                continue
            gegen = next(t for t in innen[tu["ziel"]]["tueren"] if t.get("ziel") == kn)
            tu["an"] = [gegen["p"][0], gegen["p"][1] + 1]


def oeffne(k, seite, von, bis):
    """Legt einen Weg vom Kartenrand bis zum nächsten begehbaren Feld; liefert Randfeld und Ankunftsfeld."""
    R, B, H = [list(z) for z in k["raster"]], k["breite"], k["hoehe"]
    laenge = H if seite in "WE" else B
    # Nur Felder, die vom Start aus zu erreichen sind: Sonst endet der Weg in einer Lichtung, die vom Rest der Karte abgeschnitten ist
    da, schlange = {tuple(k["start"])}, [tuple(k["start"])]
    while schlange:
        x, y = schlange.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if 0 <= n[0] < B and 0 <= n[1] < H and n not in da and R[n[1]][n[0]] in BODEN:
                da.add(n)
                schlange.append(n)
    beste = None
    for i in range(max(2, int(von * laenge)), min(laenge - 2, int(bis * laenge) + 1)):
        felder = []
        for t in range(max(B, H)):
            x, y = {"W": (t, i), "E": (B - 1 - t, i), "N": (i, t), "S": (i, H - 1 - t)}[seite]
            if not (0 <= x < B and 0 <= y < H):
                break
            z = R[y][x]
            if z in BODEN and t > 0 and (x, y) in da:
                kosten = len(felder) + (0 if z in ",s" else 4)
                if beste is None or kosten < beste[0]:
                    beste = (kosten, list(felder), (x, y))
                break
            if z not in "T.D:*gV" and z not in BODEN:
                break
            felder.append((x, y))
    if beste is None:
        raise SystemExit(f"kein Ausgang {seite} möglich")
    _, felder, _ = beste
    for x, y in felder:
        R[y][x] = ","
    k["raster"] = ["".join(z) for z in R]
    rand = felder[0]
    innen = felder[1] if len(felder) > 1 else beste[2]
    return list(rand), list(innen)


# Platz, den der Teleportstein braucht (Felder links/rechts und oben/unten von seinem Feld): Das Bild ist knapp vier Felder breit und
# vier hoch; ringsum soll freier Boden liegen, damit nichts hineinragt und man bequem davor stehen kann.
ZONE_X, ZONE_OBEN, ZONE_UNTEN = 2, 3, 1
# Kleinkram, der dem Stein weichen darf (Bäume, Laternen und anderer Schmuck); alles Große (Häuser, Bauten, Türme …) nicht
WEICHT = {"baum", "bergkiefer", "schneetanne", "laterne", "fahne", "karren", "heu", "stumpf", "stamm", "wegweiser", "fels", "steinmann", "findling", "kiste", "fass"}


def in_zone(x, y, sx, sy):
    return abs(x - sx) <= ZONE_X and sy - ZONE_OBEN <= y <= sy + ZONE_UNTEN


def zone_frei(k, x, y):
    """Liegt rund um (x, y) nur Boden (oder Wald, der weichen darf) und nichts Großes?"""
    R = k["raster"]
    if x - ZONE_X < 1 or x + ZONE_X > k["breite"] - 2 or y - ZONE_OBEN < 1 or y + ZONE_UNTEN > k["hoehe"] - 2:
        return False
    for yy in range(y - ZONE_OBEN, y + ZONE_UNTEN + 1):
        for xx in range(x - ZONE_X, x + ZONE_X + 1):
            if R[yy][xx] not in ".:*suT":
                return False
    for o in k["objekte"]:
        if o["art"] not in WEICHT and in_zone(o["x"], o["y"], x, y):
            return False
        # große Bauten, die von oben in die Zone ragen (Grundriss b × t, Vorderkante bei y + t)
        if o["art"] not in WEICHT and abs(o["x"] + o.get("b", 1) // 2 - x) <= ZONE_X + o.get("b", 1) // 2 and o["y"] <= y + ZONE_UNTEN and o["y"] + o.get("t", 2) >= y - ZONE_OBEN:
            return False
    return True


def platz_schaffen(k):
    """Räumt die Zone des Steins: Wald und Kleinkram darin verschwinden, der Boden bleibt (Wiese oder Pflaster wie ringsum)."""
    sx, sy = k["stein"]
    R = k["raster"]
    boden = [R[yy][xx] for yy in range(sy - ZONE_OBEN, sy + ZONE_UNTEN + 1) for xx in range(sx - ZONE_X, sx + ZONE_X + 1) if R[yy][xx] in ".:*su"]
    ground = max(set(boden), key=boden.count) if boden else R[sy][sx]
    if ground == "*":
        ground = "."
    for yy in range(sy - ZONE_OBEN, sy + ZONE_UNTEN + 1):
        row = list(R[yy])
        for xx in range(sx - ZONE_X, sx + ZONE_X + 1):
            if row[xx] == "T":
                row[xx] = ground
        R[yy] = "".join(row)
    k["objekte"] = [o for o in k["objekte"] if not (o["art"] in WEICHT and in_zone(o["x"], o["y"], sx, sy))]


def ankunft(R, tuer):
    """Das Feld, auf dem man ankommt, wenn man aus einer Tür tritt: unter der Tür, sonst daneben, sonst darüber. Nie die Tür selbst
    (sonst betritt man das Haus sofort wieder)."""
    for dx, dy in ((0, 1), (-1, 0), (1, 0), (0, -1), (-1, 1), (1, 1), (-1, -1), (1, -1)):
        x, y = tuer[0] + dx, tuer[1] + dy
        if 0 <= y < len(R) and 0 <= x < len(R[y]) and R[y][x] in BODEN:
            return [x, y]
    return list(tuer)


def stein_setzen(k, wunsch, gesperrt):
    """Der Stein steht auf Gras neben dem Weg, nicht darauf und nicht vor einem Ausgang, mit freiem Platz ringsum (zone_frei)."""
    R = k["raster"]
    frei = lambda x, y: 0 < x < k["breite"] - 1 and 0 < y < k["hoehe"] - 1 and R[y][x] in ".:*u" and (x, y) not in gesperrt
    kandidaten = sorted(((x, y) for y in range(1, k["hoehe"] - 1) for x in range(1, k["breite"] - 1) if frei(x, y) and zone_frei(k, x, y)
                         and not any(abs(x - gx) <= ZONE_X + 1 and abs(y - gy) <= ZONE_OBEN + 1 for gx, gy in gesperrt)),
                        key=lambda p: (abs(p[0] - wunsch[0]) + abs(p[1] - wunsch[1]), p[1], p[0]))
    # bevorzugt neben dem Weg (mindestens ein Wegfeld oder Pflaster im Umkreis von drei Feldern), sonst der nächste freie Platz
    for x, y in kandidaten:
        if any(R[yy][xx] in ",s" for yy in range(max(0, y - 3), min(k["hoehe"], y + 4)) for xx in range(max(0, x - 4), min(k["breite"], x + 5))):
            return [x, y]
    if kandidaten:
        return list(kandidaten[0])
    raise SystemExit(f"kein Platz für den Stein bei {wunsch}")


def main():
    karten = {}
    for r in AUSGAENGE:
        karten[r] = json.load(open(os.path.join(KARTEN, f"{r}.json"), encoding="utf-8"))
        for feld in ("ausgaenge", "tueren"):
            karten[r].pop(feld, None)
    innen = {}
    hoehlen = json.load(open(os.path.join(KARTEN, "berghoehlen.json"), encoding="utf-8")) if os.path.exists(os.path.join(KARTEN, "berghoehlen.json")) else {}
    # Ausgänge: erst alle Wege legen, dann die Ankunftsfelder gegenseitig eintragen
    rand = {}
    for r, liste in AUSGAENGE.items():
        k = karten[r]
        k["ausgaenge"] = []
        for seite, ziel, von, bis in liste:
            p, innen_feld = oeffne(k, seite, von, bis)
            rand[(r, ziel)] = innen_feld
            k["ausgaenge"].append({"p": p, "ziel": ziel})
    for r, k in karten.items():
        for a in k["ausgaenge"]:
            a["an"] = rand[(a["ziel"], r)]
    # Teleportsteine
    for r, k in karten.items():
        if r == "city":
            continue
        sperre = {tuple(a["p"]) for a in k["ausgaenge"]} | {tuple(rand[(r, a["ziel"])]) for a in k["ausgaenge"]}
        k["stein"] = stein_setzen(k, STEINE[r], sperre)
    for r, k in karten.items():
        platz_schaffen(k)   # auch in der Hauptstadt: Laternen und Wald um den Stein weichen
    # Türen und Innenräume
    for r, k in karten.items():
        k["tueren"] = []
        zaehler = {}
        R = k["raster"]
        for o in k["objekte"]:
            art = o["art"]
            if HOEHLEN.get(r, {}).get(art) in hoehlen:      # Höhleneingang: Tür davor, die Höhle zählt zu den Innenräumen
                kennung = HOEHLEN[r][art]
                tuer = [o["x"] + 1, o["y"] + 2]
                if R[tuer[1]][tuer[0]] not in BODEN:
                    print("  keine Tuer (Feld versperrt):", r, art, tuer)
                    continue
                unten = ankunft(R, tuer)
                innen[kennung] = dict(hoehlen[kennung], tueren=[dict(hoehlen[kennung]["tueren"][0], an=unten)])
                k["tueren"].append({"p": tuer, "ziel": kennung, "name": innen[kennung]["name"]})
                continue
            if art == "bau":
                if not o.get("innen"):
                    continue
                # Tür im Feld x + b // 2 unter der Vorderkante (Grundriss b × t, sonst b × 2); »kennung« benennt den
                # Innenraum anders als seine Vorlage (die Burg nutzt den Rittersaal, heißt aber city-burg0)
                vorlage, tuer, name, gebiet = o["innen"], [o["x"] + o["b"] // 2, o["y"] + o.get("t", 2)], o.get("name"), None
                schluessel = o.get("kennung", vorlage)
                stock = o.get("stock")
            else:
                n = zaehler.get(art, 0)
                zaehler[art] = n + 1
                vorlagen = INNEN.get(r, {}).get(art, [])
                if n >= len(vorlagen):
                    continue
                dx, dy = TUER_BEI[art]
                vorlage, tuer, name, gebiet = vorlagen[n], [o["x"] + dx, o["y"] + dy], None, GEBIET.get((r, art))
                schluessel = art
                stock = None
            if R[tuer[1]][tuer[0]] not in BODEN and art in GRUNDRISS:   # Tür zugewachsen oder am Wasser: nächstes freies Feld am Haus
                w, h = GRUNDRISS[art]
                rundum = [(o["x"] + i, o["y"] + h) for i in sorted(range(-1, w + 1), key=lambda i: abs(i - w // 2))]
                rundum += [(o["x"] - 1, o["y"] + h - 1), (o["x"] + w, o["y"] + h - 1), (o["x"] - 1, o["y"] + h - 2), (o["x"] + w, o["y"] + h - 2)]
                tuer = next(([x, y] for x, y in rundum if R[y][x] in BODEN), tuer)
            if R[tuer[1]][tuer[0]] not in BODEN:
                print("  keine Tuer (Feld versperrt):", r, art, tuer)
                continue
            i = sum(1 for kennung in innen if kennung.startswith(f"{r}-{schluessel}") and "-og" not in kennung)
            kennung = f"{r}-{schluessel}{i}"
            unten = ankunft(R, tuer)
            haus(innen, kennung, vorlage, r, unten, gebiet, name, stock)
            k["tueren"].append({"p": tuer, "ziel": kennung, "name": innen[kennung]["name"]})
    for r, k in karten.items():
        json.dump(k, open(os.path.join(KARTEN, f"{r}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(r, "Ausgänge:", [(a["ziel"], a["p"]) for a in k["ausgaenge"]], "Stein:", k.get("stein"), "Türen:", len(k["tueren"]))
    json.dump(innen, open(os.path.join(KARTEN, "innen.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(len(innen), "Innenräume")


if __name__ == "__main__":
    main()
