"""Malt eine Regionskarte des Bestiariums aus ihrem Raster mit dem CC0-Tileset »Zelda-like« (ArMM1998).

Eingabe:  frontend/src/lib/bestiarium/karten/<region>.json   (von dorf_raster.py u. a.)
Ausgabe:  frontend/public/bestiarium/karten/<region>.png       Boden und alles, was auf versperrten Feldern steht
          frontend/public/bestiarium/karten/<region>_oben.png  Kronen, Dächer, Nebel: liegt über der Spielfigur

32 px je Feld (Kacheln des Tilesets doppelt so groß). Das Raster bleibt, wie es ist — es entscheidet weiter,
wo man gehen kann. Gemalt wird aber nicht Feld für Feld: Wasser, Wege, Felder und Höhlenboden werden als weiche
Masken gelegt (weichzeichnen, leicht verziehen, Schwelle), so entstehen runde Ufer mit Sandstreifen und Schaumlinie,
Wege mit Saum und geschwungene Kanten. Bäume kommen aus pflanzen.py: mehrere Arten und Größen, in Beständen.

Aufruf: python scripts/bestiarium/karte_malen.py village      (oder »alle«)
"""
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import bauten
import bergwerk
import pflanzen
from drachenstatue import drachenstatue

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GFX = os.path.join(WURZEL, "frontend", "public", "challenge", "pixel", "gfx")
ZIEL = os.path.join(WURZEL, "frontend", "public", "bestiarium", "karten")
KARTEN = os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "karten")
REGIONEN = ["rainforest", "sea", "ice", "sky", "desert", "underworld", "village", "village_japan", "village_africa", "village_oceania", "village_southeast_asia", "village_steppe", "village_americas", "village_china", "village_india", "village_middle_east", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters", "moor", "caves", "mountains", "city"]
# Kachelnummern ab HB liegen im Höhlenbogen (cave.png), ab IB im Innenraumbogen (Inner.png), je 40 Spalten
HB, IB = 10000, 20000
T, F, SPALTEN = 16, 2, 40
S = T * F

# Wie welt.ts: Felder, auf denen man gehen kann
BEGEHBAR = set(".,bf:*sxyu/")
GRAS = [0, 0, 0, 0, 360, 361, 400]
DUNKELGRAS = [1177, 1178, 1217, 1218]
KACHELN = {"weg": [1201], "feld": [1360, 1361], "pflaster": [63], "hoehle": [HB + 127], "fels": [HB + 42],
           "wasser": [97, 98, 137, 138, 124, 125, 164], "bruecke": [653]}
KNOCHEN = [67, 107, 108, 109, 147, 149]
MAUER_FRONT, MAUER_KRONE = 183, [181, 221]
# Mauerstein ohne Fuge: Wehrgang von oben; Rand und Fuß malt mauerstueck() je nach Nachbarn
MAUER_FLACH = [183, 182]
MAUER_RAND, MAUER_LICHT, MAUER_FUSS = (40, 42, 56, 255), (206, 210, 220, 255), (92, 94, 110, 255)
# Ab dieser Spalte dunkler Boden und Abdunklung (Alter Wald); Dickicht »D« noch dunkler
DUNKEL_AB = {"forest": 30, "dark_forest": 0, "graveyard": 0, "moor": 26, "rainforest": 0}
# Matschiger Boden im dunklen Teil (Marsch): Farbfaktoren je Kanal, kommt zur Abdunklung dazu. Der Verlauf ist weich über rund 9 Felder
# (ab − 3 … ab + 6), nicht in Kachelstufen. umlandBild.ts (MATSCH) macht es im Umland genauso.
MATSCH = {"moor": (0.74, 0.70, 0.50)}
MATSCH_BRAUN = (92, 76, 48)   # Schlammfarbe, mit der der Boden gemischt wird
# Nebelschwaden bis zu dieser Spalte (Finsterwald: Nebelwald im Westen)
NEBEL_BIS = {"dark_forest": 24, "graveyard": (21, 37), "moor": (27, 52), "mythic_forest": 44}
# Feenlichter: so viele leuchtende Punkte (Mythischer Wald)
LICHTER = {"mythic_forest": 70}
# Nachtfärbung (Faktoren je Farbkanal)
NACHT = {"graveyard": (0.66, 0.71, 0.85), "caves": (0.86, 0.82, 0.94), "mythic_forest": (0.42, 0.48, 0.94)}   # mythischer Wald: blaue Dämmerung wie ein Nachtelfenwald
ABDUNKELN, DICKICHT = 0.8, 0.62
RAND = 160   # Randstreifen um das Obenbild (px): so weit dürfen Kronen über die Karte hinausragen
# Ab dieser Spalte nackte Erde statt Gras (Friedhof): graubraun, dürre Grasflecken, feuchte Erde um die Gräber
ERDBODEN = {"graveyard": 0, "desert": 0, "sea": 0, "ice": 0, "sky": 0}
# Trockene Landschaften: keine Blumen und kein grünes Gras, Dornbüsche statt Laubbüschen, kein grüner Waldsaum
TROCKEN = {"desert", "sea", "ice", "sky"}
TROCKENGRAS = {"desert": [(170, 150, 84), (150, 128, 70), (196, 176, 104)], "sea": [(120, 160, 80), (96, 140, 72), (150, 180, 96)],
               "ice": [(150, 170, 150), (176, 196, 184), (130, 150, 140)], "sky": [(196, 204, 240), (172, 180, 226), (220, 224, 250)]}
# Büsche und Ersatzbaum (statt Weide abseits vom Wasser) der kahlen Landschaften
BUSCH = {"desert": "dorn", "sea": "palme", "ice": "frost", "sky": "wolke"}
BAUM_ERSATZ = {"desert": "palme", "sea": "palme", "ice": "schneetanne", "sky": "wolke"}
ERDE = {"grund": (128, 112, 100), "dunkel": (104, 90, 82), "hell": (152, 136, 118), "kiesel": (196, 190, 178), "glanz": (232, 228, 216),
        "halm": (176, 170, 96), "halm_hell": (214, 204, 124), "halm_dunkel": (112, 118, 70)}
# Tönung auf Erdboden: feuchte Erde, ihr Rand, Weg (festgetreten, heller), Wegrand außen; Saum und Kiesel des Wegs als Farben
ERDTON = {"feucht": (0.70, 0.68, 0.76), "feucht_rand": (0.56, 0.54, 0.64), "duerr": (0.98, 1.06, 0.88), "weg": (1.17, 1.19, 1.27), "weg_rand": (1.10, 1.09, 1.06),
          "saum": (88, 74, 70), "wegkiesel": (190, 180, 162)}
# Wüste: derselbe Mechanismus mit Sand statt Erde. Kachelfarben (erdkacheln), Tönungen (wie ERDTON) und die Farben des gemalten Bodens
SANDE = {"grund": (222, 196, 140), "dunkel": (194, 160, 108), "hell": (240, 220, 166), "kiesel": (170, 140, 104), "glanz": (250, 238, 204),
         "halm": (170, 150, 84), "halm_hell": (206, 186, 110), "halm_dunkel": (126, 112, 64)}
SANDTON = {"feucht": (0.90, 0.86, 0.80), "feucht_rand": (0.80, 0.74, 0.66), "duerr": (1.02, 1.0, 0.88), "weg": (0.94, 0.92, 0.88), "weg_rand": (0.97, 0.94, 0.90),
           "saum": (150, 120, 80), "wegkiesel": (196, 170, 128)}
# Strand (Meer), Schnee (Eis) und Wolken (Himmel): wieder derselbe Mechanismus
STRAND = {"grund": (232, 214, 166), "dunkel": (208, 188, 140), "hell": (246, 236, 194), "kiesel": (176, 170, 150), "glanz": (255, 250, 228),
          "halm": (150, 160, 90), "halm_hell": (190, 190, 110), "halm_dunkel": (110, 124, 66)}
STRANDTON = {"feucht": (0.86, 0.86, 0.84), "feucht_rand": (0.74, 0.76, 0.76), "duerr": (1.02, 1.02, 0.92), "weg": (0.92, 0.90, 0.86), "weg_rand": (0.96, 0.94, 0.90),
             "saum": (150, 126, 90), "wegkiesel": (192, 176, 140)}
SCHNEE = {"grund": (234, 242, 250), "dunkel": (198, 214, 232), "hell": (250, 253, 255), "kiesel": (150, 172, 200), "glanz": (255, 255, 255),
          "halm": (150, 170, 150), "halm_hell": (190, 206, 196), "halm_dunkel": (110, 132, 126)}
SCHNEETON = {"feucht": (0.90, 0.94, 1.0), "feucht_rand": (0.78, 0.84, 0.96), "duerr": (1.0, 1.0, 0.98), "weg": (0.86, 0.90, 0.96), "weg_rand": (0.93, 0.95, 0.98),
             "saum": (150, 166, 194), "wegkiesel": (172, 188, 212)}
WOLKE = {"grund": (240, 238, 252), "dunkel": (206, 204, 234), "hell": (255, 254, 255), "kiesel": (188, 192, 228), "glanz": (255, 255, 255),
         "halm": (196, 204, 240), "halm_hell": (226, 230, 252), "halm_dunkel": (160, 168, 214)}
WOLKENTON = {"feucht": (0.92, 0.92, 1.0), "feucht_rand": (0.82, 0.82, 0.96), "duerr": (1.0, 1.0, 1.0), "weg": (0.90, 0.90, 0.99), "weg_rand": (0.95, 0.95, 1.0),
             "saum": (170, 170, 214), "wegkiesel": (200, 204, 236)}
PALETTEN = {"desert": (SANDE, SANDTON), "sea": (STRAND, STRANDTON), "ice": (SCHNEE, SCHNEETON), "sky": (WOLKE, WOLKENTON)}
BODEN3_REGION = {"desert": {"erde": (226, 198, 138), "erde_hell": (244, 224, 168), "erde_dunkel": (198, 164, 110), "erde_feucht": (176, 142, 92),
                            "trockengras": (186, 164, 94), "kiesel": (150, 128, 100), "erdweg": (206, 176, 122), "erdweg_rand": (170, 140, 96),
                            "erdwald": (190, 160, 100)}}
BODEN3_REGION.update({
    "sea": {"erde": (232, 214, 166), "erde_hell": (246, 236, 194), "erde_dunkel": (208, 188, 140), "erde_feucht": (186, 168, 124), "trockengras": (150, 168, 96),
            "kiesel": (176, 170, 150), "erdweg": (214, 192, 140), "erdweg_rand": (176, 154, 110), "erdwald": (110, 150, 84), "sand": (244, 232, 184),
            "wasser": (36, 142, 210), "tief": (16, 76, 160), "schaum": (232, 248, 252), "ufer": (200, 196, 150)},
    "ice": {"erde": (236, 243, 251), "erde_hell": (252, 254, 255), "erde_dunkel": (200, 216, 234), "erde_feucht": (170, 196, 226), "trockengras": (170, 190, 176),
            "kiesel": (150, 172, 200), "erdweg": (214, 226, 242), "erdweg_rand": (176, 196, 224), "erdwald": (196, 214, 230), "sand": (240, 246, 252),
            "wasser": (150, 214, 232), "tief": (96, 170, 206), "schaum": (250, 254, 255), "ufer": (214, 232, 244)},
    "sky": {"erde": (242, 240, 252), "erde_hell": (255, 255, 255), "erde_dunkel": (208, 206, 236), "erde_feucht": (186, 190, 228), "trockengras": (214, 220, 248),
            "kiesel": (190, 194, 230), "erdweg": (224, 224, 246), "erdweg_rand": (190, 192, 232), "erdwald": (214, 214, 242), "sand": (246, 246, 254),
            "wasser": (170, 208, 246), "tief": (120, 170, 232), "schaum": (255, 255, 255), "ufer": (228, 232, 250)},
    "rainforest": {"gras": (62, 150, 70), "gras_hell": (94, 184, 84), "gras_dunkel": (34, 112, 60), "nacht": (22, 86, 56), "wald": (26, 96, 52), "weg": (176, 140, 92),
                   "weg_rand": (120, 94, 60), "sand": (150, 130, 82), "ufer": (60, 110, 60), "wasser": (46, 150, 130), "tief": (22, 96, 96), "schaum": (196, 232, 214)},
})
# Um diese Objekte liegt feuchte Erde: Rand in px links/rechts, oben, unten um das Bild des Objekts
# Gebirge (felsrelief): ab welchem Abstand zum Felsrand (Felder) Stufe 1 … 4 beginnt (wie die Stufen von felsHoehe in drei/szene.ts),
# wie hoch ihre Felswand im Bild ist (Pixel), die Farbe ihrer Hochfläche und die Töne der Wände von oben nach unten
FELS_STUFEN = (-1.0, 1.35, 3.1, 5.0)
FELS_WAND = (18, 22, 16, 14)
FELS_OBEN = ((128, 119, 114), (146, 137, 129), (163, 155, 147), (182, 176, 170))
FELS_WANDTOENE = ((132, 118, 110), (110, 97, 94), (88, 77, 79), (66, 57, 62))
FEUCHT_UM = {"grab": (2, -14, 12), "grab2": (2, -14, 12), "gruft": (8, -6, 12), "fels": (14, 4, 10)}
# Ufer: Sand im Hellen, Schlamm im Dunkeln (Streifen, Sprenkel, Graskante)
SAND = ((214, 226, 132), (232, 240, 160), (120, 150, 70))
SCHLAMM = ((104, 92, 66), (128, 112, 78), (60, 84, 58))
# Baumarten je Region: (hell, dunkel) als Gewichte; Bestände entstehen über ein Rauschfeld
ARTEN = {
    "village": ({"eiche": 4, "linde": 4, "birke": 2, "tanne": 1, "herbst": 0.4}, {}),
    "village_japan": ({"kirsche": 4, "tanne": 4, "herbst": 2, "birke": 1, "linde": 1}, {}),
    "village_africa": ({"linde": 3, "weide": 2, "herbst": 3, "eiche": 1}, {}),
    "village_oceania": ({"weide": 4, "linde": 4, "birke": 1}, {}),
    "village_southeast_asia": ({"weide": 3, "linde": 4, "kirsche": 1, "birke": 1}, {}),
    "village_steppe": ({"tanne": 5, "birke": 3, "herbst": 1}, {}),
    "village_americas": ({"eiche": 3, "tanne": 3, "herbst": 2, "birke": 2}, {}),
    "village_china": ({"kirsche": 3, "weide": 3, "linde": 2, "tanne": 2}, {}),
    "village_india": ({"linde": 4, "herbst": 2, "weide": 2, "eiche": 1}, {}),
    "village_middle_east": ({"linde": 2, "herbst": 3, "weide": 1}, {}),
    "city": ({"linde": 5, "eiche": 3, "birke": 2, "kirsche": 1}, {}),
    "waters": ({"weide": 3, "birke": 3, "linde": 3, "eiche": 2, "tanne": 1}, {}),
    "castle": ({"eiche": 4, "tanne": 3, "linde": 2, "birke": 1, "tot": 0.5}, {}),
    "forest": ({"eiche": 4, "linde": 3, "birke": 2, "tanne": 3, "herbst": 0.6}, {"dunkeltanne": 5, "eiche": 3, "dunkel": 3, "tot": 0.6}),
    "mythic_forest": ({"silber": 3, "kirsche": 3, "linde": 3, "birke": 2, "eiche": 2}, {}),
    "dark_forest": ({}, {"dunkeltanne": 6, "dunkel": 4, "tot": 2}),
    "graveyard": ({}, {"dunkeltanne": 4, "dunkel": 3, "tot": 3}),
    "moor": ({"birke": 4, "eiche": 1, "herbst": 1, "tanne": 1}, {"tot": 4, "weide": 3, "birke": 2, "dunkel": 2}),
    "caves": ({"tanne": 3, "birke": 1}, {}),
    "mountains": ({"tanne": 5, "dunkeltanne": 2, "birke": 1}, {}),
    "desert": ({"tot": 2, "palme": 3, "kaktus": 3}, {}),
    "sea": ({"palme": 6, "linde": 1, "weide": 1}, {}),
    "ice": ({"schneetanne": 6, "tanne": 1, "birke": 1}, {}),
    "sky": ({"wolke": 5, "silber": 3}, {}),
    "rainforest": ({}, {"dschungel": 6, "linde": 3, "dunkel": 2, "weide": 1}),
}
# Objekte: Ausschnitt im Bogen (x, y, w, h in px) und Überstand in Feldern nach oben
OBJEKTE = {
    "haus": ((96, 0, 80, 80), 1),
    "hof": ((176, 0, 80, 80), 1),
    "bibliothek": ((64, 496, 64, 48), 0),
    "stand": ((288, 352, 80, 80), 1),
    "brunnen": ((352, 144, 48, 48), 1),
    "muehle": ((48, 352, 48, 80), 1),
    "stumpf": ((496, 48, 32, 32), 0),
    "fels": ((144, 181, 32, 25), 0),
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
# Gebirgsdinge und Höhlenschmuck haben im Kachelbild kein eigenes Bild: ein vorhandenes, auf den Grundriss (b × t) gezogen.
# Die 3D-Ansicht setzt dafür die Modelle des Bausatzes.
ERSATZBILD = {"berghuette": ("hof", 3, 2), "berghoehle": ("gruft", 3, 2), "stollen": ("gruft", 3, 2), "gipfel1": ("fels", 4, 4), "gipfel2": ("fels", 3, 3),
              "findling": ("fels", 2, 2), "steinmann": ("fels", 1, 1), "wegweiser": ("stumpf", 1, 1), "gipfelkreuz": ("grab2", 1, 1), "lagerfeuer": ("stumpf", 1, 1),
              "kristall": ("fels", 2, 2), "tropfstein": ("fels", 2, 2)}


# Eigene Bauten der neuen Gebiete: Bilder aus denselben Modellen wie die 3D-Ansicht (pixel_bauten.py). Ursprung des Modells im Grundriss
# in Feldern wie bei gebietsbau in components/bestiarium/drei/szene.ts
PIXELBAUTEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pixelbauten")
URSPRUNG = {"turm": (1.5, 2.5), "haus": (2.5, 2.3), "hof": (2.5, 2.2), "gruft": (1.0, 1.1)}
# Pflasterhöfe je Gebiet getönt: Sandstein, Marmor, bemooster Tempel
PFLASTERTON = {"desert": (1.16, 1.0, 0.72), "sky": (1.14, 1.12, 1.2), "rainforest": (0.76, 0.94, 0.7)}


def gebietsbau(region, o, R):
    art, x, y = o["art"], o["x"], o["y"]
    if region == "desert" and art == "turm":
        return "wueste_turm"
    if region == "sea" and art == "turm":   # auf den Stegen ein Schiff, auf der Insel der Leuchtturm
        return "meer_mast" if y + 4 < len(R) and R[y + 4][x + 1] == "b" else "meer_leuchtturm"
    if region == "ice" and art in ("haus", "hof"):
        return "eis_iglu" if art == "haus" else "eis_haus"
    if region == "sky" and art in ("turm", "haus", "hof"):
        return "himmel_turm" if art == "turm" else "himmel_haus"
    if region == "rainforest" and art == "gruft":
        return "regen_tempel"
    return None


def pixelbild(name):
    """Gerendertes Bild: aufgehellt, mit 1 px dunklem Umriss, verdoppelt auf 32 px je Feld. Zurück: Bild und Ursprung darin."""
    from PIL import ImageEnhance, ImageFilter
    im = Image.open(os.path.join(PIXELBAUTEN, name + ".png")).convert("RGBA")
    alpha = im.getchannel("A").point(lambda a: 255 if a > 110 else 0)
    farbe = ImageEnhance.Color(ImageEnhance.Brightness(im.convert("RGB")).enhance(1.22)).enhance(1.12)
    rand = alpha.filter(ImageFilter.MaxFilter(3))
    bild = Image.new("RGBA", im.size, (0, 0, 0, 0))
    bild.paste((34, 26, 34, 255), mask=rand)
    bild.paste(farbe, mask=alpha)
    anker = json.load(open(os.path.join(PIXELBAUTEN, "anker.json"), encoding="utf-8"))[name]
    return bild.resize((im.width * 2, im.height * 2), Image.NEAREST), (anker[0] * 2, anker[1] * 2)


def erdkacheln(E=None):
    """Friedhofserde als nahtlose 16×16-Kacheln im Stil des Tilesets (das selbst keine graubraune Erde hat):
    »kahl« (3), »kiesel« (1, mit hellem Stein), »gras« (2, mit dürren Büscheln). Immer dieselben Bilder."""
    E = E or ERDE
    def krume(px, rnd, n_dunkel, n_hell):
        for _ in range(n_dunkel):       # kleine Erdkrumen: dunkel unten rechts, Licht oben links
            x, y = rnd.randrange(T), rnd.randrange(T)
            px[x, y] = px[(x + 1) % T, y] = E["dunkel"] + (255,)
            if rnd.random() < 0.5:
                px[x, (y - 1) % T] = E["hell"] + (255,)
        for _ in range(n_hell):
            px[rnd.randrange(T), rnd.randrange(T)] = E["hell"] + (255,)

    def neu(saat, n_dunkel=5, n_hell=4):
        bild = Image.new("RGBA", (T, T), E["grund"] + (255,))
        rnd = random.Random(f"erde{saat}")
        krume(bild.load(), rnd, n_dunkel, n_hell)
        return bild, bild.load(), rnd

    aus = {"kahl": [neu(i)[0] for i in range(3)], "kiesel": [], "gras": []}
    bild, px, rnd = neu(7, 3, 3)
    for x, y in ((4, 9), (11, 4)):      # zwei Kiesel: heller Stein, Glanzpunkt, Schatten
        px[x, y] = px[x + 1, y] = px[x, y + 1] = px[x + 1, y + 1] = E["kiesel"] + (255,)
        px[x, y] = E["glanz"] + (255,)
        px[x + 2, y + 1] = px[x + 1, y + 2] = px[x + 2, y + 2] = E["dunkel"] + (255,)
        if x == 4:
            px[x + 2, y] = E["kiesel"] + (255,)
    aus["kiesel"].append(bild)
    for i, bueschel in enumerate([((3, 6), (10, 12), (12, 4)), ((5, 12), (11, 7))]):
        bild, px, rnd = neu(20 + i, 3, 2)
        for x, y in bueschel:           # dürres Büschel: drei Halme, die auseinanderfallen
            px[x, y] = px[x - 1, y] = px[x + 1, y] = E["halm_dunkel"] + (255,)
            px[x, y - 1] = px[x, y - 2] = px[x - 2, y - 1] = px[x + 2, y - 1] = E["halm"] + (255,)
            px[x - 3, y - 2] = px[x, y - 3] = E["halm_hell"] + (255,)
            px[x + 3, y - 2] = E["halm"] + (255,)
        aus["gras"].append(bild)
    return aus


def streu(x, y, s):
    """Fester Zufall 0 … 1 je Ganzzahlpunkt, Bit für Bit wie streu() in umlandBild.ts (32-Bit-Rechnung wie Math.imul)."""
    M = 0xFFFFFFFF
    h = ((x * 374761393) ^ (y * 668265263) ^ (s * 2147483647)) & M
    h = ((h ^ (h >> 13)) * 1274126177) & M
    return ((h ^ (h >> 16)) & M) / 4294967296


def grenze_dunkel(region, ab, gx, gy):
    """Ist die Ecke (gx, gy) des Feldrasters (Kartenkoordinaten, auch außerhalb der Karte) im dunklen Teil? Die Grenze schlängelt sich
    bis zu drei Felder um die Spalte `ab` (Stützpunkte alle 6 Zeilen, weich verbunden), dazu ein kleines Zittern je Ecke.
    umlandBild.ts (grenzeDunkel) rechnet genauso, damit die Grenze im Umland nahtlos weiterläuft."""
    saat = sum(map(ord, region)) + 31
    f = gy / 6
    i0 = math.floor(f)
    t = f - i0
    t = t * t * (3 - 2 * t)
    a, b = streu(i0, 0, saat), streu(i0 + 1, 0, saat)
    welle = (a + (b - a) * t - 0.5) * 6
    zitter = (streu(gx, gy, saat + 1) - 0.5) * 0.9
    return gx - ab - welle + zitter >= 0


class _Schatten:
    """Zeichnet jeden Schatten zweimal: auf die Schattenschicht der Karte und, um `rand` verschoben, auf die Schicht mit Rand."""
    def __init__(self, karte, mit_rand, rand):
        self.karte, self.mit_rand, self.rand = karte, mit_rand, rand

    def ellipse(self, xy, **kw):
        self.karte.ellipse(xy, **kw)
        self.mit_rand.ellipse([v + self.rand for v in xy], **kw)

    def rectangle(self, xy, **kw):
        self.karte.rectangle(xy, **kw)
        self.mit_rand.rectangle([v + self.rand for v in xy], **kw)


class Maler:
    def __init__(self, region, karte=None):
        self.region = region
        self.dorn = BUSCH.get(region, "dorn")   # Buschart der kahlen Landschaften
        self.K = karte or json.load(open(os.path.join(KARTEN, f"{region}.json"), encoding="utf-8"))
        self.R, self.B, self.H = self.K["raster"], self.K["breite"], self.K["hoehe"]
        # Topografie (topografie.py): Der Boden wird eben gemalt (Klippen »K« wie das Feld darunter, Treppen wie Weg), Klippen und Treppen legt
        # klippen() danach darüber
        self.stufen = self.K.get("stufen")
        self.Rtopo = self.R
        if self.stufen and self.K.get("raster_eben"):
            self.R = ["".join(e if r == "K" else "," if r == "/" else r for r, e in zip(zr, ze)) for zr, ze in zip(self.R, self.K["raster_eben"])]
        self.PW, self.PH = self.B * S, self.H * S
        self.rnd = random.Random(region)
        self.nr = np.random.default_rng(sum(map(ord, region)))
        self.bogen = {"": Image.open(os.path.join(GFX, "Overworld.png")).convert("RGBA"),
                      "hoehle": Image.open(os.path.join(GFX, "cave.png")).convert("RGBA"),
                      "innen": Image.open(os.path.join(GFX, "Inner.png")).convert("RGBA")}
        self.stuecke = []  # (Fußpunkt y, Bild, (x, y)) — alles Hohe, nach y sortiert gemalt
        self.schatten = Image.new("RGBA", (self.PW, self.PH), (0, 0, 0, 0))
        # Dieselben Schatten noch einmal mit einem Feld Rand rundum: Schatten der äußeren Bäume reichen über die Kartenkante. Das Bodenbild
        # bleibt wie es war (nur self.schatten), der Rand geht in die Standmaske, und das Umland legt den Rest des Schattens (umlandBild.ts).
        self.schatten_rand = Image.new("RGBA", (self.PW + 2 * S, self.PH + 2 * S), (0, 0, 0, 0))
        self.ds = _Schatten(ImageDraw.Draw(self.schatten), ImageDraw.Draw(self.schatten_rand), S)
        self.felsstufe = self.felsschnee = None   # Gebirge: Höhenstufe und Schnee des Felses je Pixel (felsrelief), gehen in die Standmaske

    # --- Bausteine ---
    def z(self, x, y, aussen="T"):
        return self.R[y][x] if 0 <= x < self.B and 0 <= y < self.H else aussen

    def kachel(self, nr):
        b = self.bogen["innen" if nr >= IB else "hoehle" if nr >= HB else ""]
        nr %= HB
        x, y = (nr % SPALTEN) * T, (nr // SPALTEN) * T
        return b.crop((x, y, x + T, y + T)).resize((S, S), Image.NEAREST)

    def ausschnitt(self, x, y, w, h, quelle=""):
        return self.bogen[quelle].crop((x, y, x + w, y + h)).resize((w * F, h * F), Image.NEAREST)

    def rauschen(self, zellen, staerke=1.0):
        k = Image.fromarray((self.nr.random((max(2, self.PH // zellen + 2), max(2, self.PW // zellen + 2))) * 255).astype("uint8"))
        return (np.asarray(k.resize((self.PW, self.PH), Image.BICUBIC)).astype("float32") / 255 - 0.5) * staerke

    @staticmethod
    def diagonalen_schliessen(m, art):
        """Zwei Wegfelder, die sich nur an der Ecke berühren, wirken gemalt wie zwei Stücke mit senkrechter Kante dazwischen.
        Darum wird je Ecke ein begehbares Nachbarfeld zum Weg dazugenommen (derselbe Schritt steht in umlandBild.ts)."""
        m = m.copy()
        H, B = m.shape
        for y in range(H - 1):
            for x in range(B):
                if not m[y, x]:
                    continue
                for dx in (-1, 1):
                    if 0 <= x + dx < B and m[y + 1, x + dx] and not m[y + 1, x] and not m[y, x + dx]:
                        if art[y][x + dx] in BEGEHBAR:
                            m[y, x + dx] = True
                        elif art[y + 1][x] in BEGEHBAR:
                            m[y + 1, x] = True
        return m

    def feldmaske(self, test):
        return np.array([[bool(test(x, y)) for x in range(self.B)] for y in range(self.H)])

    def weich(self, felder, rund=7, wackel=0.0, verzug=0, erweitern=0.0):
        """Feldmaske → Pixelmaske mit runden Ecken: weichzeichnen, verrauschen, verziehen, Schwelle."""
        g = Image.fromarray((felder * 255).astype("uint8")).resize((self.PW, self.PH), Image.NEAREST)
        a = np.asarray(g.filter(ImageFilter.GaussianBlur(rund))).astype("float32") / 255
        if wackel:
            a = a + self.rauschen(24, wackel) + self.rauschen(10, wackel * 0.6)
        if verzug:
            dx = np.rint(self.rauschen(56, 2 * verzug)).astype(int)
            dy = np.rint(self.rauschen(56, 2 * verzug)).astype(int)
            yy, xx = np.indices(a.shape)
            a = a[np.clip(yy + dy, 0, self.PH - 1), np.clip(xx + dx, 0, self.PW - 1)]
        return a > (0.5 - erweitern)

    def weiche_maske(self, felder, zone):
        """Feldmaske → weicher Alpha-Verlauf (0..1) auf Pixelebene, ohne harte Kante."""
        g = Image.fromarray((felder * 255).astype("uint8")).resize((self.PW, self.PH), Image.NEAREST)
        return np.asarray(g.filter(ImageFilter.GaussianBlur(zone)), dtype="float32") / 255

    def grasbueschel(self, bild, rand):
        """Grasbüschel auf dem äußeren Rand des Waldbodens: verdecken die Kante, wie Bodenbewuchs in Top-down-Spielen.
        Die Verteilung ist fest (kein Zufall), damit der Rest der Karte gleich bleibt."""
        yy, xx = np.mgrid[0:self.PH, 0:self.PW]
        ruh = (np.sin(xx * 12.9898 + yy * 78.233) * 43758.5453) % 1.0
        zone = (rand > 0.3) & (rand < 0.7) & (ruh > 0.975)
        d = ImageDraw.Draw(bild)
        for y, x in zip(*np.nonzero(zone)):
            hell = ruh[y, x] > 0.99
            d.line((int(x), int(y), int(x) + (1 if hell else -1), int(y) - 2), fill=(150, 210, 100, 255) if hell else (58, 120, 48, 255))

    def trocken(self):
        """Felder, die trocken bleiben müssen: begehbare Felder neben einem Brückenfeld. Als weiche Maske (0..1)."""
        R = self.R
        neben = self.feldmaske(lambda x, y: R[y][x] in BEGEHBAR and R[y][x] != "b" and any(self.z(x + dx, y + dy, ".") == "b" for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))))
        g = Image.fromarray((neben * 255).astype("uint8")).resize((self.PW, self.PH), Image.NEAREST).filter(ImageFilter.GaussianBlur(3))
        return np.asarray(g).astype("float32") / 255

    def fuelle(self, nummern):
        bild = Image.new("RGBA", (self.PW, self.PH))
        for y in range(self.H):
            for x in range(self.B):
                bild.paste(self.kachel(self.rnd.choice(nummern)), (x * S, y * S))
        return bild

    @staticmethod
    def toene(bild, faktor):
        a = np.asarray(bild).astype("float32")
        f = np.asarray(faktor, dtype="float32")
        a[..., :3] = np.clip(a[..., :3] * (f[..., None] if f.ndim == 2 else f), 0, 255)
        return Image.fromarray(a.astype("uint8"), "RGBA")

    @staticmethod
    def lege(basis, schicht, m):
        return Image.composite(schicht, basis, Image.fromarray((m * 255).astype("uint8")))

    def farbe(self, rgb):
        return Image.new("RGBA", (self.PW, self.PH), tuple(rgb) + (255,))

    @staticmethod
    def innen(m, breite):
        """Band der Breite px innen entlang der Kante."""
        k = np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.MinFilter(2 * breite + 1))) > 127
        return m & ~k

    @staticmethod
    def aussen(m, breite):
        g = np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.MaxFilter(2 * breite + 1))) > 127
        return g & ~m

    def dunkel_bei(self, px, py):
        """Gilt der dunkle Teil an diesem Pixel? Meist die harte Maske; in der Marsch (MATSCH) entscheidet ein fester Zufall nach dem
        weichen Verlauf: Bäume, Farne und Blumen mischen sich über rund 9 Felder, statt an einer Spalte zu wechseln (kein neuer Zufall)."""
        px, py = min(self.PW - 1, px), min(self.PH - 1, py)
        if self.region in MATSCH:
            h = (np.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1.0
            return bool(h < self.dunkelweich[py, px])
        return bool(self.dunkel[py, px])

    def uebergangskacheln(self, ab):
        """Hell und dunkel (Alter Wald ab Spalte `ab`) als Übergangskacheln wie im Umland (umlandBild.ts, wang): Jede Ecke des
        Feldrasters ist hell oder dunkel (grenze_dunkel, im Umland dieselbe Rechnung, daher läuft die Grenze über den Kartenrand
        hinweg weiter). Ein Feld mit gemischten Ecken wird in Stufen von 2 × 2 Kachelpixeln geteilt, nahe der Grenze im Schachbrett
        gemischt (Saum). Ergebnis: 0 hell / 1 dunkel je Pixel."""
        B, H = self.B, self.H
        ecken = np.array([[grenze_dunkel(self.region, ab, gx, gy) for gx in range(B + 1)] for gy in range(H + 1)], dtype="float32")
        # im Kachelraster (16 px je Feld) teilen, dann verdoppeln wie die Kacheln selbst
        u, v = np.arange(B * T), np.arange(H * T)
        fx, fy = u // T, v // T
        ux, vy = (((u % T) >> 1) * 2 + 1) / T, ((((v % T) >> 1) * 2 + 1) / T)[:, None]
        oben, unten = ecken[fy], ecken[fy + 1]
        wert = (oben[:, fx] * (1 - ux) + oben[:, fx + 1] * ux) * (1 - vy) + (unten[:, fx] * (1 - ux) + unten[:, fx + 1] * ux) * vy
        saum = (wert > 0.35) & (wert < 0.65) & (((u[None, :] + v[:, None]) & 1) == 1)
        m = (wert >= 0.5) ^ saum
        return np.kron(m.astype("float32"), np.ones((F, F), dtype="float32"))

    def abdunklung(self, dick):
        """Faktor je Pixel für den Boden des Waldes mit hellem und dunklem Teil. Wasser bleibt wie es ist (so auch im Umland), damit
        quer durch einen Fluss keine Linie läuft; jede Brücke bekommt im Ganzen den Ton ihrer Mitte."""
        f = np.where(dick, DICKICHT, 1 - (1 - ABDUNKELN) * self.dunkelweich).astype("float32")
        f[self.wasser] = 1.0
        gesehen = set()
        for y in range(self.H):
            for x in range(self.B):
                if self.R[y][x] != "b" or (x, y) in gesehen:
                    continue
                teil, offen = [], [(x, y)]
                gesehen.add((x, y))
                while offen:
                    cx, cy = offen.pop()
                    teil.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if self.z(nx, ny, ".") == "b" and (nx, ny) not in gesehen:
                            gesehen.add((nx, ny))
                            offen.append((nx, ny))
                xs, ys = [p[0] for p in teil], [p[1] for p in teil]
                mx, my = int((min(xs) + max(xs) + 1) * S / 2), int((min(ys) + max(ys) + 1) * S / 2)
                ton = 1 - (1 - ABDUNKELN) * float(self.dunkelweich[min(self.PH - 1, my), min(self.PW - 1, mx)])
                f[max(0, min(ys) * S - 6):(max(ys) + 1) * S + 6, max(0, min(xs) * S - 6):(max(xs) + 1) * S + 6] = ton
        return f

    def matsch(self, bild, ab, fleck):
        """Matschiger Boden im Osten: Gras wird dunkler und brauner, dazu schlammige Flecken. Der Verlauf ist weich über rund 9 Felder
        (kein Kachelschritt). Merkt sich den Verlauf in self.dunkelweich, damit auch die Abdunklung am Ende weich ansetzt.
        Das Rauschen kommt aus `fleck` (schon vorhanden), es wird kein neuer Zufall gezogen: der Rest der Karte bleibt gleich."""
        fx = np.arange(self.PW, dtype="float32")[None, :] / S
        t = np.clip((fx - (ab - 3)) / 9 + fleck * 0.07, 0, 1)
        t = (t * t * (3 - 2 * t)).astype("float32")
        a = np.asarray(bild).astype("float32")
        a[..., :3] *= 1 - t[..., None] * (1 - np.asarray(MATSCH[self.region], dtype="float32"))
        schlamm = np.clip((-fleck - 0.02) * 1.6, 0, 0.7) * t           # feuchte, dunkelbraune Flecken
        braun = np.clip(t * 0.30 + schlamm, 0, 0.85)[..., None]
        a[..., :3] = a[..., :3] * (1 - braun) + np.asarray(MATSCH_BRAUN, dtype="float32") * braun
        self.dunkelweich = t
        return Image.fromarray(np.clip(a, 0, 255).astype("uint8"), "RGBA")

    # --- Boden ---
    def boden(self):
        R, B, H, rnd = self.R, self.B, self.H, self.rnd
        # Pflaster und Höhlenboden setzen sich unter Dingen fort, die darauf stehen
        art = [[{"s": "s", "u": "u", "y": "u", "V": "V", "f": "f", "~": "~", "l": "~", ",": ",", "b": "b"}.get(z, "g") for z in zeile] for zeile in R]
        for _ in range(6):
            for y in range(H):
                for x in range(B):
                    if art[y][x] == "g" and R[y][x] not in ".:*TDg~l":
                        for b in "su":
                            if any(0 <= xx < B and 0 <= yy < H and art[yy][xx] == b for xx, yy in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                                art[y][x] = b
                                break
        self.art = art
        ist = lambda zeichen: self.feldmaske(lambda x, y: art[y][x] in zeichen)

        bild = self.fuelle(GRAS)
        fleck = self.rauschen(70, 1.0) + self.rauschen(30, 0.5)
        bild = self.lege(bild, self.toene(bild, (0.90, 0.95, 0.90)), fleck < -0.22)
        bild = self.lege(bild, self.toene(bild, (1.06, 1.05, 0.95)), fleck > 0.25)

        ab = DUNKEL_AB.get(self.region)
        self.dunkel = np.zeros((self.PH, self.PW), dtype=bool)
        self.dunkelweich = np.zeros((self.PH, self.PW), dtype="float32")
        if ab is not None:
            self.dunkel = self.weich(self.feldmaske(lambda x, y: x >= ab), rund=14, wackel=0.5) if ab else np.ones((self.PH, self.PW), dtype=bool)
            dbild = self.fuelle(DUNKELGRAS)
            dbild = self.lege(dbild, self.toene(dbild, (0.88, 0.92, 0.92)), fleck < -0.2)
            # Übergangskacheln statt Farbverlauf: Jedes Feld ist ganz hell oder ganz dunkel (Mehrheit der Maske in diesem Feld), der Rand
            # des Alten Waldes verläuft in Kachelstufen. Der Browser (umlandBild.ts) macht es im Umland genauso.
            if ab and self.region not in MATSCH:   # Grenze mitten in der Karte (Wald): Wang-Übergangskacheln entlang einer Schlangenlinie
                self.dunkelweich = self.uebergangskacheln(ab)
            else:
                fm = self.dunkel.astype("float32")
                fh, fw = self.PH // S, self.PW // S
                felder = fm[:fh * S, :fw * S].reshape(fh, S, fw, S).mean(axis=(1, 3)) > 0.5
                self.dunkelweich = np.zeros((self.PH, self.PW), dtype="float32")
                self.dunkelweich[:fh * S, :fw * S] = np.kron(felder.astype("float32"), np.ones((S, S), dtype="float32"))
            if self.region not in MATSCH:   # Marsch: kein Wechsel der Kachelart, der Matsch geht weich aus dem Gras hervor
                bild = self.lege(bild, dbild, self.dunkelweich)
            if self.region in MATSCH:
                bild = self.matsch(bild, ab, fleck)
        self.ufer = SCHLAMM if ab == 0 else SAND

        self.ep, self.et = PALETTEN.get(self.region, (ERDE, ERDTON))
        erd = ERDBODEN.get(self.region)
        self.erde = erde = np.zeros((self.PH, self.PW), dtype=bool)
        if erd is not None:
            self.erde = erde = self.weich(self.feldmaske(lambda x, y: x >= erd), rund=14, wackel=0.5) if erd else np.ones((self.PH, self.PW), dtype=bool)
            bild = self.lege(bild, self.erdboden(fleck), erde)

        feld = self.weich(ist("f"), rund=3)
        if feld.any():
            bild = self.lege(bild, self.farbe((92, 70, 48)), self.aussen(feld, 2))
            bild = self.lege(bild, self.fuelle(KACHELN["feld"]), feld)
            bild = self.lege(bild, self.farbe((104, 78, 52)), self.innen(feld, 2))

        fels = self.weich(ist("V"), rund=8, wackel=0.3)
        hoehle = self.weich(ist("u"), rund=8, wackel=0.3, verzug=5)
        if fels.any() or hoehle.any():
            bild = self.lege(bild, self.fuelle(KACHELN["fels"]), fels | hoehle)
            hb = self.fuelle(KACHELN["hoehle"])
            hb = self.lege(hb, self.toene(hb, (0.86, 0.86, 0.9)), fleck < -0.15)
            bild = self.lege(bild, hb, hoehle)
            bild = self.lege(bild, self.farbe((44, 30, 44)), self.innen(hoehle, 3))
            bild = self.lege(bild, self.farbe((112, 88, 96)), self.innen(hoehle, 5) & ~self.innen(hoehle, 3) & (self.rauschen(5) > 0.05))
            bild = self.lege(bild, self.farbe((26, 18, 30)), self.aussen(fels & ~hoehle, 3) & ~hoehle)
            if self.region == "mountains":   # unter freiem Himmel ragt der Fels auf (die Höhlen bleiben dunkel)
                bild = self.felsrelief(bild, fels & ~hoehle)

        pflaster = self.weich(ist("s"), rund=3)
        if pflaster.any():
            bild = self.lege(bild, self.farbe((96, 110, 84)), self.aussen(pflaster, 2))
            stein = self.fuelle(KACHELN["pflaster"])
            ton = PFLASTERTON.get(self.region)
            bild = self.lege(bild, self.toene(stein, ton) if ton else stein, pflaster)
            bild = self.lege(bild, self.farbe(tuple(min(255, int(c * f)) for c, f in zip((138, 142, 150), ton or (1, 1, 1)))), self.innen(pflaster, 2))

        wasserfelder = ist("~") | self.feldmaske(lambda x, y: R[y][x] == "b" and any(self.z(x + dx, y + dy, ".") in "~l" for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))))
        wasser = self.weich(wasserfelder, rund=12, wackel=0.30, verzug=4, erweitern=0.06) & ~(self.trocken() > 0.45)
        weg = self.weich(self.diagonalen_schliessen(ist(",b"), art), rund=6, wackel=0.10, verzug=5, erweitern=0.04) & ~wasser
        self.wasser, self.weg = wasser, weg

        # Weg: trockener Grasrand, Füllung, dunkler Saum, helle Kiesel am Rand
        # Auf Erdboden: festgetretene, etwas hellere Erde mit kühlerem Saum
        wegrand = self.aussen(weg, 3) & ~pflaster & ~hoehle & ~fels
        bild = self.lege(bild, self.toene(bild, (1.08, 1.02, 0.72)), wegrand & ~erde)
        bild = self.lege(bild, self.toene(bild, self.et["weg_rand"]), wegrand & erde)
        wb = self.fuelle(KACHELN["weg"])
        wb = self.lege(wb, self.toene(wb, (0.93, 0.93, 0.93)), self.rauschen(40) > 0.12)
        wb = self.lege(wb, self.toene(wb, self.et["weg"]), erde)
        bild = self.lege(bild, wb, weg)
        saum, kies = self.innen(weg, 2), self.innen(weg, 4) & ~self.innen(weg, 2) & (self.rauschen(4) > 0.18)
        bild = self.lege(bild, self.farbe((108, 78, 52)), saum & ~erde)
        bild = self.lege(bild, self.farbe(self.et["saum"]), saum & erde)
        bild = self.lege(bild, self.farbe((176, 138, 96)), kies & ~erde)
        bild = self.lege(bild, self.farbe(self.et["wegkiesel"]), kies & erde)

        # Ufer: Sandstreifen, Graskante, Wasser, tiefes Wasser, Schaumlinie
        if wasser.any():
            streifen = self.aussen(wasser, 5)
            bild = self.lege(bild, self.farbe(self.ufer[0]), streifen)
            bild = self.lege(bild, self.farbe(self.ufer[1]), streifen & (self.rauschen(5) > 0.1))
            bild = self.lege(bild, self.farbe(self.ufer[2]), self.aussen(wasser, 7) & ~self.aussen(wasser, 5))
            wbild = self.fuelle(KACHELN["wasser"])
            tief = np.asarray(Image.fromarray((wasser * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(26))).astype("float32") / 255
            wbild = self.lege(wbild, self.toene(wbild, (0.86, 0.90, 0.96)), tief > 0.90)
            wbild = self.lege(wbild, self.toene(wbild, (0.74, 0.80, 0.92)), tief > 0.985)
            bild = self.lege(bild, wbild, wasser)
            bild = self.lege(bild, self.farbe((120, 196, 232)), self.innen(wasser, 5) & ~self.innen(wasser, 3))
            bild = self.lege(bild, self.farbe((240, 250, 255)), self.innen(wasser, 3) & ~self.innen(wasser, 1))
            bild = self.lege(bild, self.farbe((24, 92, 150)), self.innen(wasser, 1))
            self.tief = tief
        self.bild = bild
        self.d = ImageDraw.Draw(bild)
        self.bruecken()
        self.gleise()

    def gleise(self):
        """Grubengleise (Feld-Liste »gleise« der Karte, Höhlen und Minen): je Feld ein Gleisstück aus bergwerk.py, zu den Nachbarn verbunden."""
        felder = {tuple(p) for p in self.K.get("gleise", [])}
        for x, y in sorted(felder):
            stueck = bergwerk.gleis((x + 1, y) in felder, (x - 1, y) in felder, (x, y - 1) in felder, (x, y + 1) in felder)
            self.bild.alpha_composite(stueck.resize((S, S), Image.NEAREST), (x * S, y * S))

    def feuchtfeld(self, rund=5):
        """Feuchte Erde um Gräber, Gruft und Hügelgräber (FEUCHT_UM) als weiche Maske 0..1."""
        g = Image.new("L", (self.PW, self.PH), 0)
        dg = ImageDraw.Draw(g)
        for o in self.K["objekte"]:
            if o["art"] in FEUCHT_UM:
                (_, _, w, h), ueber = OBJEKTE[o["art"]][:2]
                seite, oben, unten = FEUCHT_UM[o["art"]]
                x0, y0 = o["x"] * S, (o["y"] - ueber) * S
                dg.rectangle((x0 - seite, y0 - oben, x0 + w * F + seite, y0 + h * F + unten), fill=255)
        return np.asarray(g.filter(ImageFilter.GaussianBlur(rund))).astype("float32") / 255

    def erdboden(self, fleck):
        """Friedhofserde: nackte graubraune Erde, Flecken mit dürrem Gras, feuchte dunkle Erde um die Gräber, helle Kiesel.
        Mit eigenem Zufall, damit alles Übrige der Karte (Wege, Bäume) bleibt, wie es ohne Erdboden wäre."""
        nr, self.nr = self.nr, np.random.default_rng(sum(map(ord, self.region)) + 7)
        rnd = random.Random(self.region + "/erde")
        kacheln = {art: [k.resize((S, S), Image.NEAREST) for k in ks] for art, ks in erdkacheln(self.ep).items()}
        duerr = self.rauschen(64) + self.rauschen(26, 0.5)
        bild = Image.new("RGBA", (self.PW, self.PH))
        for y in range(self.H):
            for x in range(self.B):
                n = duerr[y * S + 16, x * S + 16]
                p = 0.85 if n > 0.16 else 0.35 if n > 0.04 else 0.03
                art = "gras" if rnd.random() < p else "kiesel" if rnd.random() < 0.07 else "kahl"
                bild.paste(rnd.choice(kacheln[art]), (x * S, y * S))
        bild = self.lege(bild, self.toene(bild, self.et["duerr"]), duerr + self.rauschen(6, 0.12) > 0.14)
        bild = self.lege(bild, self.toene(bild, (0.90, 0.90, 0.94)), fleck < -0.22)
        bild = self.lege(bild, self.toene(bild, (1.07, 1.06, 1.02)), fleck > 0.25)
        feucht = (self.feuchtfeld() + self.rauschen(12, 0.3)) > 0.5
        roh = bild
        bild = self.lege(bild, self.toene(roh, self.et["feucht"]), feucht)
        bild = self.lege(bild, self.toene(roh, self.et["feucht_rand"]), self.innen(feucht, 2))
        # lose Kiesel, nicht im Kachelraster
        d = ImageDraw.Draw(bild)
        for _ in range(self.B * self.H // 16):
            px, py = rnd.randrange(0, self.PW - 8, 2), rnd.randrange(0, self.PH - 8, 2)
            d.rectangle((px + 2, py + 2, px + 5, py + 5), fill=self.ep["dunkel"] + (255,))
            d.rectangle((px, py, px + 3, py + 3), fill=self.ep["kiesel"] + (255,))
            d.rectangle((px, py, px + 1, py + 1), fill=self.ep["glanz"] + (255,))
        self.nr = nr
        return bild

    def bruecken(self):
        R, d = self.R, self.d
        for y in range(self.H):
            for x in range(self.B):
                if R[y][x] != "b":
                    continue
                self.bild.alpha_composite(self.kachel(KACHELN["bruecke"][0]), (x * S, y * S))
        for y in range(self.H):
            for x in range(self.B):
                if R[y][x] != "b":
                    continue
                quer = self.z(x - 1, y) in ",b.:s" or self.z(x + 1, y) in ",b.:s"
                holz, licht = (70, 46, 34, 255), (150, 104, 66, 255)
                if quer and self.z(x, y - 1) in "~l" or quer and self.z(x, y + 1) in "~l":
                    for yy in (y * S - 3, y * S + S - 3):
                        d.rectangle((x * S, yy, x * S + S - 1, yy + 5), fill=holz)
                        d.line((x * S, yy + 1, x * S + S - 1, yy + 1), fill=licht)
                        d.rectangle((x * S + 13, yy - 3, x * S + 18, yy + 6), fill=holz)
                else:
                    for xx in (x * S - 2, x * S + S - 3):
                        d.rectangle((xx, y * S, xx + 4, y * S + S - 1), fill=holz)
                        d.line((xx + 1, y * S, xx + 1, y * S + S - 1), fill=licht)

    # --- Niedriges: Schilf, Seerosen, Blumen, Gras, Pilze, Knochen (alles begehbar bzw. im Wasser) ---
    def kleines(self):
        R, rnd, d, bild = self.R, self.rnd, self.d, self.bild
        PW, PH = self.PW, self.PH
        wasser, weg = self.wasser, self.weg
        if wasser.any():
            zone = self.aussen(wasser, 4) | self.innen(wasser, 6)
            dichte = self.rauschen(40)
            for _ in range(self.B * self.H * 2):
                px, py = rnd.randrange(PW), rnd.randrange(PH)
                if not zone[py, px] or dichte[py, px] < 0.05 or weg[py, px] or R[py // S][px // S] in "b,":
                    continue
                h = rnd.randint(8, 16)
                g = rnd.choice([(44, 120, 52), (58, 140, 60), (36, 100, 60)])
                d.line((px, py, px + rnd.choice((-1, 0, 0, 1)), py - h), fill=g + (255,), width=2)
                if rnd.random() < 0.45:
                    d.rectangle((px - 1, py - h - 3, px, py - h + 2), fill=(112, 72, 44, 255))
            ruhig = wasser & ~self.innen(wasser, 10)
            for y in range(self.H):
                for x in range(self.B):
                    if R[y][x] == "l":
                        bild.alpha_composite(self.kachel(rnd.choice([2, 3])), (x * S + rnd.randint(-6, 6), y * S + rnd.randint(-6, 6)))
            for _ in range(self.B * self.H // 30):
                px, py = rnd.randrange(PW - S), rnd.randrange(PH - S)
                if ruhig[py + 16, px + 16] and self.tief[py + 16, px + 16] < 0.97 and rnd.random() < 0.5:
                    bild.alpha_composite(self.kachel(rnd.choice([2, 2, 3])), (px, py))
            for _ in range(self.B * self.H // 70):
                px, py = rnd.randrange(PW - 2 * S), rnd.randrange(PH - S)
                if all(ruhig[py + 20, px + dx] for dx in (4, 30, 58)) and R[(py + 16) // S][(px + 32) // S] != "b":
                    bild.alpha_composite(self.ausschnitt(11 * T, 10 * T, 32, 16), (px, py))

        wiese = self.weich(self.feldmaske(lambda x, y: R[y][x] in ".:*"), rund=3) & ~wasser & ~weg & ~self.aussen(wasser, 9)
        blumen = self.rauschen(55) + self.rauschen(20, 0.4)
        grasig = self.rauschen(45)
        magisch = self.region == "mythic_forest"
        trocken = self.region in TROCKEN
        for _ in range(self.B * self.H * 3):
            px, py = rnd.randrange(PW - S), rnd.randrange(PH - S)
            if not wiese[py + 16, px + 16]:
                continue
            dunkel = self.dunkel_bei(px + 16, py + 16)
            if dunkel:
                if grasig[py, px] > 0.15 and rnd.random() < 0.3:
                    f = pflanzen.farn(rnd, True)
                    bild.alpha_composite(f.resize((f.width * F, f.height * F), Image.NEAREST), (px + 6, py + 12))
                elif blumen[py, px] > 0.3 and rnd.random() < 0.25:
                    p = pflanzen.pilz(rnd)
                    bild.alpha_composite(p.resize((p.width * F, p.height * F), Image.NEAREST), (px + 10, py + 14))
            elif blumen[py, px] > 0.24 and rnd.random() < 0.55 and not trocken:
                bild.alpha_composite(self.kachel(rnd.choice([320, 321, 482, 483, 443])), (px, py))
            elif magisch and blumen[py, px] < -0.3 and rnd.random() < 0.2:
                p = pflanzen.pilz(rnd, True)
                bild.alpha_composite(p.resize((p.width * F, p.height * F), Image.NEAREST), (px + 10, py + 14))
            elif grasig[py, px] > 0.2 and rnd.random() < 0.5:
                g = rnd.choice(TROCKENGRAS[self.region] if trocken else [(40, 150, 48), (30, 128, 44), (70, 176, 60)])
                for i in range(3):
                    d.line((px + 10 + i * 5, py + 22, px + 8 + i * 6, py + 22 - rnd.randint(5, 10)), fill=g + (255,), width=2)
            elif rnd.random() < 0.012:
                d.ellipse((px + 12, py + 18, px + 18, py + 22), fill=(150, 150, 150, 255))
                d.point((px + 14, py + 19), fill=(205, 205, 205, 255))
        for y in range(self.H):
            for x in range(self.B):
                z = R[y][x]
                if z == "*" and not trocken:
                    bild.alpha_composite(self.kachel(rnd.choice([482, 483])), (x * S, y * S))
                elif z in "xy":
                    bild.alpha_composite(self.kachel(rnd.choice(KNOCHEN)), (x * S, y * S))

    # --- Hohes: Mauern, Zäune, Steine, Bäume, Gebäude ---
    def schattenfleck(self, cx, fy, rx, ry, staerke=85):
        self.ds.ellipse((cx - rx, fy - ry, cx + rx, fy + ry * 0.5), fill=(8, 30, 20, staerke))

    def pflanze(self, bild, cx, fy):
        """Setzt ein Pflanzenbild (in Tileset-Auflösung) mit Fußpunkt (cx, fy)."""
        b = bild.resize((bild.width * F, bild.height * F), Image.NEAREST)
        self.schattenfleck(cx, fy - 2, b.width * 0.42, max(5, b.width * 0.16))
        self.stuecke.append((fy, b, (cx - b.width // 2, fy - b.height)))

    def baumart(self, x, y, dunkel):
        hell, dkl = ARTEN.get(self.region, ARTEN["village"])
        wahl = (dkl or hell) if dunkel else (hell or dkl)
        namen = list(wahl)
        gesamt = sum(wahl.values())
        u = (float(self.artfeld[min(self.PH - 1, y * S), min(self.PW - 1, x * S)]) + 0.5) * 0.75 + self.rnd.random() * 0.25
        u = min(0.999, max(0.0, u)) * gesamt
        for n in namen:
            u -= wahl[n]
            if u <= 0:
                return n
        return namen[-1]

    def mauerstueck(self, x, y):
        """Ein Mauerfeld: glatter Stein, dunkler Rand nur dort, wo keine Mauer und kein Turm anschließt. So gehen senkrechte
        Mauern, Ecken und der Anschluss an Türme (»Y«) ohne Absatz ineinander über."""
        ist = lambda a, b: self.z(a, b, ".") in "#Y"
        links, rechts, oben, unten = ist(x - 1, y), ist(x + 1, y), ist(x, y - 1), ist(x, y + 1)
        px, py = x * S, y * S
        self.bild.alpha_composite(self.kachel(self.rnd.choice(MAUER_FLACH)), (px, py))
        d = ImageDraw.Draw(self.bild)
        if not oben:
            d.rectangle((px, py, px + S - 1, py + 1), fill=MAUER_RAND)
            d.rectangle((px + (0 if links else 2), py + 2, px + S - (1 if rechts else 3), py + 4), fill=MAUER_LICHT)
        if not links:
            d.rectangle((px, py, px + 1, py + S - 1), fill=MAUER_RAND)
        if not rechts:
            d.rectangle((px + S - 2, py, px + S - 1, py + S - 1), fill=MAUER_RAND)
        if not unten:
            d.rectangle((px + (0 if links else 2), py + S - 7, px + S - (1 if rechts else 3), py + S - 3), fill=MAUER_FUSS)
            d.rectangle((px, py + S - 2, px + S - 1, py + S - 1), fill=MAUER_RAND)
            self.ds.rectangle((px, py + S, px + S - 1, py + S + 7), fill=(10, 20, 30, 90))

    def zaun(self, x, y):
        """Holzzaun aus Pfosten und Querlatten: Jeder Pfosten steht in der Mitte seines Feldes, die Latten laufen zu den Nachbarn,
        die auch Zaun sind. Waagerecht zwei Latten übereinander, senkrecht (von oben gesehen) eine Latte mit Schatten."""
        R = self.R
        d = self.d
        zaun = lambda a, b: self.z(a, b, ".") == "|"
        links, rechts, oben, unten = zaun(x - 1, y), zaun(x + 1, y), zaun(x, y - 1), zaun(x, y + 1)
        dunkel, mittel, hell, licht = (58, 36, 24, 255), (122, 82, 52, 255), (168, 120, 72, 255), (200, 154, 104, 255)
        cx, fy = x * S + S // 2, y * S + S - 4          # Fußpunkt des Pfostens
        self.schattenfleck(cx + 2, fy + 1, 9, 3, 70)
        senkrecht = (oben or unten) and not (links or rechts)
        h = 19 if senkrecht else 24                      # Pfostenhöhe in Pixeln (senkrechte Zäune sieht man mehr von oben)
        bw = 4 if senkrecht else 3                       # halbe Pfostenbreite
        # Latten zuerst (hinter dem Pfosten)
        for (a, b) in ((fy - h + 5, fy - h + 10), (fy - 12, fy - 7)):
            for nach, ok in ((-1, links), (1, rechts)):
                if not ok:
                    continue
                x0, x1 = (cx - S, cx) if nach < 0 else (cx, cx + S)
                d.rectangle((x0, a, x1, b), fill=mittel, outline=dunkel)
                d.line((x0, a + 1, x1, a + 1), fill=hell)
                d.line((x0, b - 1, x1, b - 1), fill=dunkel)
        if senkrecht:                                    # zwei Latten von Pfosten zu Pfosten, die man von der Seite als Bänder sieht
            for dx_ in (-1, 4):
                top = y * S - 2 if oben else fy - h + 4
                bot = y * S + S + 2 if unten else fy - 3
                d.rectangle((cx + dx_, top, cx + dx_ + 2, bot), fill=mittel, outline=dunkel)
                d.line((cx + dx_ + 1, top, cx + dx_ + 1, bot), fill=hell)
        # Pfosten mit Kappe und Licht links
        d.rectangle((cx - bw, fy - h, cx + bw, fy), fill=mittel, outline=dunkel)
        d.line((cx - bw + 1, fy - h + 2, cx - bw + 1, fy - 1), fill=hell)
        d.line((cx - bw, fy - h, cx + bw, fy - h), fill=licht)
        d.rectangle((cx - bw - 1, fy - h - 2, cx + bw + 1, fy - h), fill=hell, outline=dunkel)
        d.point((cx + bw - 1, fy - 4), fill=dunkel)
        d.line((cx - bw, fy, cx + bw, fy), fill=dunkel)

    def hohes(self):
        R, rnd, bild = self.R, self.rnd, self.bild
        self.artfeld = self.rauschen(110) + self.rauschen(50, 0.5)
        zu = lambda x, y: self.z(x, y) not in BEGEHBAR
        nah_wasser = lambda x, y: any(self.z(x + dx, y + dy, ".") in "~l" for dx in range(-2, 3) for dy in range(-2, 3))
        # dunkler Waldboden unter dichtem Wald, damit keine Wiese durchscheint
        dicht = lambda x, y: R[y][x] in "TD" and sum(self.z(x + dx, y + dy) in "TD" for dx in (-1, 0, 1) for dy in (-1, 0, 1)) >= 6
        # Übergang zur Wiese: drei gestufte Bänder vom Kern nach außen, jedes weich ausgeblendet (Alpha-Verlauf statt einer Linie).
        # Der äußerste Rand bekommt Grasbüschel, die die Kante verdecken.
        felder = self.feldmaske(dicht)
        if self.region not in TROCKEN:
            for radius, ton in ((S * 2.4, (0.84, 0.94, 0.86)), (S * 1.2, (0.74, 0.90, 0.78)), (S * 0.5, (0.62, 0.80, 0.66))):
                band = self.weiche_maske(felder, radius) * (~self.wasser)
                bild = self.lege(bild, self.toene(bild, ton), band)
            self.grasbueschel(bild, self.weiche_maske(felder, S * 2.4) * (~self.wasser))
        self.bild = bild
        self.d = ImageDraw.Draw(bild)
        for y in range(self.H):
            for x in range(self.B):
                z = R[y][x]
                cx, fy = x * S + 16, y * S + 30
                dunkel = self.dunkel_bei(x * S + 16, y * S + 16)
                if z == "#":
                    self.mauerstueck(x, y)
                elif z == "%":
                    self.schattenfleck(cx, fy, 15, 6, 70)
                    bild.alpha_composite(self.kachel(rnd.choice(MAUER_KRONE)), (x * S, y * S))
                elif z == "|":
                    self.zaun(x, y)
                elif z == "O":
                    self.schattenfleck(cx, fy - 2, 13, 5, 70)
                    bild.alpha_composite(self.kachel(rnd.choice([207, 208, 209])), (x * S, y * S))
                elif z == "T":
                    rundum = sum(self.z(x + dx, y + dy) in "TD" for dx in (-1, 0, 1) for dy in (-1, 0, 1))
                    art = self.baumart(x, y, dunkel)
                    if art in ("weide",) and not nah_wasser(x, y):
                        art = BAUM_ERSATZ.get(self.region, "herbst") if self.region in TROCKEN else "linde"
                    oben1, oben2 = zu(x, y - 1), zu(x, y - 1) and zu(x, y - 2)
                    jx, jy = rnd.randint(-7, 7), rnd.randint(-5, 3)
                    if rundum >= 8:
                        g = rnd.choice(["m", "l", "l", "xl"] if oben2 else ["m", "l"])
                    elif rundum >= 5:
                        g = rnd.choice(["m", "m", "l"] if oben1 else ["s", "m"])
                    else:
                        g = rnd.choice(["s", "m"] if oben1 else ["s", "s", "busch", "busch"])
                    if g == "busch":
                        farbton = self.dorn if self.region in TROCKEN else "dunkel" if dunkel else rnd.choice(["linde", "eiche"])
                        self.pflanze(pflanzen.busch(farbton, rnd, rnd.choice([None, None, "#e83838", "#f8f8f8", "#f0c040"])), cx + jx, fy + jy)
                    else:
                        self.pflanze(pflanzen.baum(art, g, rnd), cx + jx, fy + jy)
                        if rundum < 8 and rnd.random() < 0.3:
                            self.pflanze(pflanzen.busch(self.dorn if self.region in TROCKEN else "dunkel" if dunkel else "linde", rnd), cx + jx + rnd.choice((-17, 17)), fy + jy + 3)
                elif z == "g":
                    w = rnd.random()
                    if w < 0.10:
                        self.pflanze(pflanzen.busch(self.dorn if self.region in TROCKEN else rnd.choice(["linde", "eiche"]), rnd, rnd.choice([None, "#e83838", "#f8f8f8", "#f0c040"])), cx + rnd.randint(-6, 6), fy + rnd.randint(-6, 2))
                    elif w < 0.14:
                        self.pflanze(pflanzen.baum(self.baumart(x, y, False), rnd.choice(["s", "m"]), rnd), cx, fy)
                    elif w < 0.24:
                        bild.alpha_composite(self.kachel(rnd.choice([320, 321, 482, 483, 443])), (x * S, y * S))
                elif z == "D":
                    self.pflanze(pflanzen.busch("dunkel", rnd), cx + rnd.randint(-6, 6), fy + rnd.randint(-8, 0))
                    self.pflanze(pflanzen.baum(rnd.choice(["dunkeltanne", "dunkel", "dunkeltanne"]), rnd.choice(["s", "m", "m", "l"]), rnd), cx + rnd.randint(-8, 8), fy + rnd.randint(-2, 3))
        # Kanten der Höhenstufen (klippen): Büsche, Steine und Grasbüschel, zur tieferen Seite gerückt
        for x, y, seiten in getattr(self, "kanten_deko", []):
            if R[y][x] in "TD" or not seiten:
                continue
            dx = sum(d[0] for d in seiten) * 7
            dy = -6 if (0, -1) in seiten else 0
            cx, fy = x * S + 16 + dx + rnd.randint(-3, 3), y * S + 28 + dy + rnd.randint(-3, 2)
            w = rnd.random()
            if w > 0.85:   # die Kante zeigt der Umriss; fast überall dazu ein Busch, Stein oder Büschel, damit man sieht: hier geht es nicht weiter
                continue
            if w < 0.45:
                farbton = self.dorn if self.region in TROCKEN else "dunkel" if self.dunkel_bei(cx, fy) else rnd.choice(["linde", "eiche", "linde"])
                self.pflanze(pflanzen.busch(farbton, rnd, rnd.choice([None, None, None, "#e83838", "#f8f8f8"])), cx, fy)
            elif w < 0.65:
                self.schattenfleck(cx, fy - 2, 11, 4, 60)
                bild.alpha_composite(self.kachel(rnd.choice([207, 208, 209])), (cx - 16, fy - 30))
            else:
                bild.alpha_composite(self.kachel(rnd.choice([320, 321, 482, 483])), (x * S + dx, y * S))
        for o in self.K["objekte"]:
            if o["art"] == "ritualkreis":   # auf den Boden gemalt (begehbar), 3 × 3 Felder
                self.ritualkreis(o["x"], o["y"])
                continue
            if o["art"] in ("baum", "bergkiefer", "schneetanne"):   # 2×2-Baum: mal alt und mächtig, mal die runde Krone aus dem Tileset
                cx, fy = o["x"] * S + S, o["y"] * S + 2 * S - 4
                dunkel = self.dunkel_bei(cx, fy)
                art = self.baumart(o["x"], o["y"], dunkel)
                if art == "weide" and not nah_wasser(o["x"], o["y"]):
                    art = "eiche"
                if not dunkel and art in ("eiche", "linde") and rnd.random() < 0.4:
                    b = self.ausschnitt(80, 256, 32, 32)
                    self.schattenfleck(cx, fy - 2, 26, 9)
                    self.stuecke.append((fy, b, (cx - 32, fy - 60)))
                else:
                    self.pflanze(pflanzen.baum(art, rnd.choice(["l", "xl", "xl"]), rnd), cx, fy)
                continue
            if o["art"] == "bau":    # Stadtgebäude aus bauten.py: Unterkante auf der Vorderkante des Grundrisses
                mehr = {k: (tuple(v) if isinstance(v, list) else v) for k, v in o.items() if k in ("stock", "dach", "giebel", "laden", "t", "wand", "tuch", "muster", "kuppel", "spitze", "markise", "bogen", "lang")}
                b = bauten.bau(o["typ"], o["b"], random.Random(o["saat"]), **mehr)
                b = b.resize((b.width * F, b.height * F), Image.NEAREST)
                x0, fy = o["x"] * S + (o["b"] * S - b.width) // 2, (o["y"] + o.get("t", 2)) * S   # Grundriss b × t (sonst b × 2)
                self.ds.rectangle((x0 + 4, fy - 6, x0 + b.width + 10, fy + 8), fill=(8, 20, 30, 80))
                self.stuecke.append((fy, b, (x0, fy - b.height)))
                continue
            if o["art"] == "muehle":   # Mühle aus bauten.py (Kegeldach, Flügel, Tür, Säcke) statt des Tileset-Ausschnitts: der war ein Turm ohne Dach und Flügel
                b = bauten.bau("muehle", 3, random.Random(o["x"] * 7919 + o["y"] * 104729))
                b = b.resize((b.width * F, b.height * F), Image.NEAREST)
                x0, fy = o["x"] * S + (3 * S - b.width) // 2, (o["y"] + 4) * S
                self.ds.rectangle((x0 + 4, fy - 6, x0 + b.width + 10, fy + 8), fill=(8, 20, 30, 80))
                self.stuecke.append((fy, b, (x0, fy - b.height)))
                continue
            if o["art"] in bauten.KLEIN:   # Straßenmöbel (Laterne, Fahne, Heu, Karren): steht auf seinem Feld
                b = bauten.klein(o["art"], random.Random(o["x"] * 131 + o["y"] * 17))
                b = b.resize((b.width * F, b.height * F), Image.NEAREST)
                cx, fy = o["x"] * S + bauten.KLEIN[o["art"]] * S // 2, (o["y"] + 1) * S - 3
                self.schattenfleck(cx + 2, fy - 1, b.width * 0.42, 5, 70)
                self.stuecke.append((fy, b, (cx - b.width // 2, fy - b.height)))
                continue
            if o["art"] in ERSATZBILD:
                von, bb, tt = ERSATZBILD[o["art"]]
                (sx, sy, w, h), _, *quelle = OBJEKTE[von]
                b = self.ausschnitt(sx, sy, w, h, quelle[0] if quelle else "").resize((bb * S, (tt + 1) * S), Image.NEAREST)
                x0, y0 = o["x"] * S, (o["y"] - 1) * S
                self.ds.ellipse((x0 + 2, y0 + b.height - 16, x0 + b.width + 8, y0 + b.height + 6), fill=(8, 30, 20, 70))
                self.stuecke.append((y0 + b.height, b, (x0, y0)))
                continue
            eigen = gebietsbau(self.region, o, self.R)
            if eigen:
                b, (ax, ay) = pixelbild(eigen)
                ux, uy = URSPRUNG[o["art"]]
                x0, y0 = int((o["x"] + ux) * S) - ax, int((o["y"] + uy) * S) - ay
                fuss = y0 + b.getbbox()[3]
                self.ds.ellipse((x0 + 6, fuss - 20, x0 + b.width + 10, fuss + 6), fill=(8, 30, 20, 70))
                self.stuecke.append((fuss, b, (x0, y0)))
                continue
            (sx, sy, w, h), ueber, *quelle = OBJEKTE[o["art"]]
            b = self.ausschnitt(sx, sy, w, h, quelle[0] if quelle else "")
            if o["art"] in ("hof", "muehle", "turm"):
                b = self.tuer_malen(b, o["art"])
            mehr = 0
            if o["art"] in ("haus", "hof"):
                b, mehr = self.haus_variante(b, o)
            x0, y0 = o["x"] * S, (o["y"] - ueber) * S
            self.ds.ellipse((x0 + 2, y0 + h * F - 16, x0 + w * F + 8, y0 + h * F + 6), fill=(8, 30, 20, 70))
            self.stuecke.append((y0 + h * F, b, (x0, y0 - mehr)))

    def ritualkreis(self, x, y):
        """Ritualkreis auf dem Höhlenboden (Friedhof, Schwelle der Unterwelt): zwei Ringe aus Asche und Kreide, Zeichen dazwischen,
        sieben Kerzenstümpfe auf dem äußeren Ring. Keine Glut: Ob er brennt, zeigt das Spiel (Bestiarium.tsx)."""
        import math
        d, rnd = ImageDraw.Draw(self.bild), random.Random(x * 31 + y)
        cx, cy, r = (x + 1.5) * S, (y + 1.5) * S, 1.42 * S
        d.ellipse((cx - r - 3, cy - r - 3, cx + r + 3, cy + r + 3), fill=(30, 24, 30, 70))
        for rr, farbe, w in ((r, (206, 200, 186, 255), 3), (r - 7, (120, 40, 44, 255), 2), (r * 0.48, (206, 200, 186, 255), 2)):
            d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=farbe, width=w)
        for i in range(14):   # Zeichen zwischen den Ringen: kurze Striche und Haken
            w = i / 14 * 2 * math.pi
            mx, my = cx + math.cos(w) * (r - 14), cy + math.sin(w) * (r - 14)
            q = rnd.choice(((0, -4, 0, 4), (-3, -3, 3, 3), (-4, 0, 4, 0)))
            d.line((mx + q[0], my + q[1], mx + q[2], my + q[3]), fill=(206, 200, 186, 255), width=2)
            if i % 2:
                d.point((mx + 3, my - 3), fill=(206, 200, 186, 255))
        d.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=(60, 20, 24, 255))
        for i in range(7):    # Kerzenstümpfe: schwarzes Wachs, heller Docht
            w = -math.pi / 2 + i / 7 * 2 * math.pi
            kx, ky = cx + math.cos(w) * r, cy + math.sin(w) * r
            d.rectangle((kx - 3, ky - 7, kx + 3, ky + 2), fill=(28, 24, 30, 255), outline=(10, 8, 12, 255))
            d.line((kx, ky - 10, kx, ky - 8), fill=(230, 220, 190, 255), width=1)

    @staticmethod
    def haus_variante(b, o):
        """Abwechslung für Wohnhäuser und Höfe: je Gebäude (aus seiner Lage) andere Dachfarbe, Wandton und Zubehör.
        Das Tileset hat je ein Haus und eine Scheune; hier werden daraus Ziegelrot, Schiefer, Moos, Stroh, Fachwerkcreme,
        Blumenkästen, Schornstein mit Rauch, Fensterläden, Heu und Fässer. Zurück: Bild und Pixel, die es nach oben übersteht."""
        rnd = random.Random(o["x"] * 7919 + o["y"] * 104729)
        a = np.asarray(b).astype("float32").copy()
        H, W = a.shape[:2]
        gruen = lambda: (0.80, 1.18, 0.78)
        if o["art"] == "haus":
            dach = rnd.choice([(1.0, 1.0, 1.0), (1.42, 0.62, 0.52), (0.80, 0.92, 1.18), gruen(), (1.28, 1.14, 0.66), (1.12, 0.84, 0.74)])
            wand = rnd.choice([(1.0, 1.0, 1.0), (1.22, 1.14, 0.92), (0.88, 0.94, 1.1), (1.18, 0.98, 0.96), (1.05, 1.1, 0.9)])
            grenze = int(H * 0.60)
        else:
            # Dach und Wand getrennt und nie beides stark rot: Das Tileset-Original ist schon ein rotbrauner Hof
            dach = rnd.choice([(0.98, 1.0, 1.06), (0.86, 0.92, 1.02), (1.0, 0.86, 0.72), (0.82, 0.98, 0.84), (1.1, 1.0, 0.8)])
            wand = rnd.choice([(1.12, 1.08, 0.86), (0.92, 0.94, 1.0), (1.0, 1.0, 1.0), (1.24, 1.06, 0.82), (0.84, 0.9, 0.8)])
            grenze = int(H * 0.5)
        rgb = a[..., :3]
        braun = (rgb[..., 0] > rgb[..., 2] + 14) & (a[..., 3] > 0)   # nur braune Holzpixel: Fenster, Umriss und Gras bleiben
        for faktor, zeilen in ((dach, slice(0, grenze)), (wand, slice(grenze, H))):
            teil = a[zeilen, :, :3]
            m = braun[zeilen]
            teil[m] = np.clip(teil[m] * np.array(faktor, dtype="float32"), 0, 255)
        bild = Image.fromarray(a.astype("uint8"), "RGBA")
        oben = 0
        if o["art"] == "haus":
            oben = 44
            gross = Image.new("RGBA", (W, H + oben), (0, 0, 0, 0))
            gross.alpha_composite(bild, (0, oben))
            d = ImageDraw.Draw(gross)
            y = oben
            if rnd.random() < 0.65:      # Schornstein mit Rauch
                cx = rnd.choice([W * 3 // 4, W // 4 - 6])
                d.rectangle((cx, y + 2, cx + 13, y + 30), fill=(120, 116, 124, 255), outline=(46, 40, 52, 255))
                d.rectangle((cx - 2, y, cx + 15, y + 5), fill=(150, 146, 154, 255), outline=(46, 40, 52, 255))
                for i, (dx, dy, r) in enumerate(((3, -8, 5), (8, -20, 7), (4, -33, 8))):
                    d.ellipse((cx + dx - r, y + dy - r, cx + dx + r, y + dy + r), fill=(236, 236, 242, 150 - i * 30))
            if rnd.random() < 0.7:       # Blumenkästen unter den Fenstern
                for fx in (W * 7 // 40, W * 27 // 40):
                    fy = y + int(H * 0.80)
                    d.rectangle((fx, fy, fx + 30, fy + 7), fill=(104, 66, 40, 255), outline=(58, 36, 26, 255))
                    for k in range(6):
                        d.ellipse((fx + 1 + k * 5, fy - 5 - rnd.randrange(3), fx + 5 + k * 5, fy - 1), fill=rnd.choice([(232, 56, 56, 255), (248, 248, 248, 255), (240, 192, 64, 255), (210, 90, 190, 255)]))
            if rnd.random() < 0.4:       # Fensterläden
                laden = rnd.choice([(52, 110, 76, 255), (60, 84, 150, 255), (170, 52, 52, 255)])
                for fx in (W * 7 // 40 - 5, W * 27 // 40 - 5, W * 7 // 40 + 29, W * 27 // 40 + 29):
                    d.rectangle((fx, y + int(H * 0.54), fx + 5, y + int(H * 0.80)), fill=laden, outline=(30, 26, 36, 255))
            if rnd.random() < 0.35:      # Efeu an einer Seite
                sx = rnd.choice([2, W - 14])
                for i in range(7):
                    d.ellipse((sx + rnd.randrange(10), y + H - 30 - i * 9, sx + 8 + rnd.randrange(6), y + H - 22 - i * 9), fill=(46, 120, 56, 255))
            bild = gross
        else:
            oben = 0
            d = ImageDraw.Draw(bild)
            if rnd.random() < 0.85:      # Heuballen vor der Wand
                for hx in (6, 20):
                    d.ellipse((hx, H - 30, hx + 24, H - 8), fill=(226, 184, 70, 255), outline=(120, 86, 30, 255))
                    d.line((hx + 3, H - 20, hx + 21, H - 20), fill=(160, 116, 40, 255))
            if rnd.random() < 0.85:      # Fässer
                fx = W - 30
                d.rectangle((fx, H - 34, fx + 18, H - 8), fill=(132, 88, 52, 255), outline=(58, 36, 26, 255))
                d.line((fx, H - 26, fx + 18, H - 26), fill=(52, 40, 40, 255))
                d.line((fx, H - 16, fx + 18, H - 16), fill=(52, 40, 40, 255))
        return bild, oben

    @staticmethod
    def tuer_malen(b, art):
        """Scheune, Mühle und Turm (Wachstube der Burg) haben im Tileset keine Tür, ihr Eingang (welt_verbinden.TUER_BEI) bliebe ein
        leeres Feld vor einer Wand. Hier kommt eine Tür ins Bild: mittig im Eingangsfeld, Unterkante knapp über dem Boden."""
        b = b.copy()
        d = ImageDraw.Draw(b)
        mx = {"hof": b.width // 2, "muehle": 48, "turm": b.width // 2}[art]
        w, h = (30, 44) if art == "hof" else (22, 34)
        fuss = b.height - (14 if art == "hof" else 8)
        x0, y0, x1 = mx - w // 2, fuss - h, mx + w // 2
        d.rectangle((x0 - 3, y0 - 3, x1 + 3, fuss), fill=(46, 30, 26, 255))                     # Rahmen
        d.rectangle((x0, y0, x1, fuss), fill=(122, 82, 52, 255))                                 # Türblatt
        d.rectangle((x0, y0, mx - 1, fuss), fill=(138, 94, 60, 255))
        for y in range(y0 + 6, fuss, 8):                                                         # Bretterfugen
            d.line((x0, y, x1, y), fill=(86, 56, 38, 255))
        d.line((mx, y0, mx, fuss), fill=(46, 30, 26, 255), width=2)                             # Mittelfuge
        d.rectangle((mx - 5, y0 + h // 2, mx - 3, y0 + h // 2 + 3), fill=(236, 200, 96, 255))   # Griffe
        d.rectangle((mx + 2, y0 + h // 2, mx + 4, y0 + h // 2 + 3), fill=(236, 200, 96, 255))
        d.rectangle((x0 - 5, fuss, x1 + 5, fuss + 2), fill=(150, 140, 128, 255))                # Schwelle
        return b

    def stein(self):
        """Teleportstein und kleine Wegweiser an den Ausgängen. Der Sockel (alles unterhalb der Oberkante seines Feldes) liegt auf dem
        Boden, damit eine Figur, die davor steht, nie vom Stein überdeckt wird; nur die Pfeiler darüber ragen in die obere Schicht."""
        if self.K.get("stein"):
            x, y = self.K["stein"]
            b = bauten.teleportstein()
            b = b.resize((b.width * F, b.height * F), Image.NEAREST)
            x0, y0 = x * S + 16 - b.width // 2, y * S + 38 - b.height
            self.schattenfleck(x * S + 16, y * S + 30, 56, 14, 70)
            schnitt = max(0, min(b.height, y * S - 6 - y0))
            if schnitt > 0:
                self.stuecke.append((y * S + 33, b.crop((0, 0, b.width, schnitt)), (x0, y0)))
            unten = b.crop((0, schnitt, b.width, b.height))
            self.bild.alpha_composite(unten, (max(0, x0), max(0, y0 + schnitt)), (max(0, -x0), 0))

    # --- Zusammensetzen ---
    def felsabstand(self):
        """Abstand jedes Felsfelds zum nächsten Feld ohne Fels (in Feldern, über acht Nachbarn), je Pixel zwischen den Feldmitten
        gemischt wie felsHoehe in drei/szene.ts. Jenseits der Kartenkante zählt kein Fels: Die Stufen fallen zur Kante hin ab, über die
        Naht ins Umland läuft nur die unterste (das Umland setzt sie fort, ohne die Gipfel zu kennen)."""
        B, H, R = self.B + 2, self.H + 2, self.R
        weit = np.full((H, B), 99.0)
        q = [(x, y) for y in range(H) for x in range(B) if not (0 < x < B - 1 and 0 < y < H - 1) or R[y - 1][x - 1] != "V"]
        for x, y in q:
            weit[y, x] = 0
        n = 0
        while n < len(q):
            x, y = q[n]
            n += 1
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < B and 0 <= ny < H:
                        d = weit[y, x] + (1.41 if dx and dy else 1)
                        if d < weit[ny, nx] - 1e-6:
                            weit[ny, nx] = d
                            q.append((nx, ny))
        fx, fy = (np.arange(self.PW) + 0.5) / S + 0.5, (np.arange(self.PH) + 0.5) / S + 0.5   # +1 Feld für den Ring ohne Fels
        x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
        tx, ty = (fx - x0)[None, :], (fy - y0)[:, None]
        a, b = np.clip(x0, 0, B - 1), np.clip(x0 + 1, 0, B - 1)
        o, u = weit[np.clip(y0, 0, H - 1)], weit[np.clip(y0 + 1, 0, H - 1)]
        return (o[:, a] * (1 - tx) + o[:, b] * tx) * (1 - ty) + (u[:, a] * (1 - tx) + u[:, b] * tx) * ty - 0.5

    def felsrelief(self, bild, fels):
        """Gebirge unter freiem Himmel: Der Fels ist kein schwarzes Loch, er ragt auf. Stufen nach dem Abstand zum Felsrand (wie das
        Gelände in 3D), jede Stufe eine helle Hochfläche mit Lichtkante im Norden und Westen; ihre Südseite steht als Felswand da (die
        Karte ist schräg von oben gesehen). Schatten fallen nach Südosten auf den Boden und auf tiefere Stufen, die höchsten tragen Schnee.
        Die Stufe je Pixel bleibt in self.felsstufe (Standmaske: das Umland setzt den Fels mit denselben Stufen fort)."""
        rng = np.random.default_rng(83)   # eigener Zufall: der Rest der Karte bleibt, wie er war

        def rausch(zellen, staerke=1.0, nur_x=False):
            k = rng.random((1 if nur_x else self.PH // zellen + 2, self.PW // zellen + 2))
            k = Image.fromarray((k * 255).astype("uint8")).resize((self.PW, 1 if nur_x else self.PH), Image.BICUBIC)
            return (np.asarray(k).astype("float32") / 255 - 0.5) * staerke

        def schieb(m, dx, dy):
            """m um (dx, dy) verschoben; am Kartenrand geht es weiter wie an der Kante"""
            p = max(abs(dx), abs(dy))
            g = np.pad(m, p, mode="edge")
            return g[p - dy:p - dy + m.shape[0], p - dx:p - dx + m.shape[1]]

        d = self.felsabstand() + rausch(40, 0.7) + rausch(14, 0.3) + rausch(5, 0.22)   # die feinen Anteile machen die Kanten schroff
        stufe = np.zeros((self.PH, self.PW), dtype="uint8")
        for i, ab in enumerate(FELS_STUFEN):
            stufe[fels & (d > ab)] = i + 1
        stufe[fels & (stufe == 0)] = 1
        a = np.asarray(bild.convert("RGBA")).astype("float32").copy()
        fleck, fein, korn, gross = rausch(4, 1.0), rausch(3, 1.0), rausch(5, 1.0, nur_x=True), rausch(36, 1.0)
        # Risse: kurze dunkle Striche mit hellem Rand daneben
        risse = Image.new("L", (self.PW, self.PH), 0)
        dr = ImageDraw.Draw(risse)
        for _ in range(int(fels.sum() / 700)):
            x, y = int(rng.integers(0, self.PW)), int(rng.integers(0, self.PH))
            if not fels[y, x]:
                continue
            w, l = rng.uniform(0, math.pi), rng.uniform(3, 8)
            dx, dy = math.cos(w) * l, math.sin(w) * l * 0.6
            dr.line((x, y, x + dx, y + dy), fill=255)
            if rng.random() < 0.5:
                dr.line((x + dx, y + dy, x + dx + rng.uniform(-3, 3), y + dy + rng.uniform(1, 4)), fill=255)
        riss = np.asarray(risse) > 0
        schnee = rausch(30, 1.0) + rausch(9, 0.35)
        yy, xx = np.indices(stufe.shape)
        punkt = ((np.sin(xx * 12.9898 + yy * 78.233) * 43758.5453) % 1.0) > 0.985

        def mal(m, farbe, deck=1.0):
            a[m, :3] = a[m, :3] * (1 - deck) + np.asarray(farbe, "float32") * deck

        def dunkler(m, f):
            a[m, :3] *= f

        weiss_alle = np.zeros(stufe.shape, dtype=bool)

        for i, (oben, hoehe) in enumerate(zip(FELS_OBEN, FELS_WAND)):
            R = stufe >= i + 1
            if not R.any():
                break
            # Schatten dieser Stufe nach Südosten: auf den Boden (Stufe 1) bzw. auf die Hochfläche darunter
            dunkler(schieb(R, 9, 6) & ~R & (stufe >= i), 0.62 if i == 0 else 0.74)
            # Hochfläche: drei Töne in Flecken, ein paar dunkle Punkte
            ton = np.asarray(oben, "float32")
            mal(R, ton)
            mal(R & (gross < -0.2), ton * 0.95)
            mal(R & (gross > 0.22), np.minimum(255, ton * 1.04))
            mal(R & (fleck + gross * 0.4 < -0.24), ton * 0.91)
            mal(R & (fleck + gross * 0.4 > 0.26), np.minimum(255, ton * 1.06))
            mal(R & punkt, ton * 0.74)
            mal(R & riss, ton * 0.7)
            mal(R & ~riss & schieb(riss, 1, 1), np.minimum(255, ton * 1.12))
            # Kanten: Licht im Norden und Westen, dunkler im Osten
            mal(R & ~schieb(R, 0, 2), np.minimum(255, ton * 1.22))
            mal(R & ~schieb(R, 2, 0), np.minimum(255, ton * 1.1))
            mal(R & ~schieb(R, -2, 0), ton * 0.8)
            # Schnee auf den hohen Stufen, mit bläulichem Saum nach Süden
            if i >= 2:
                weiss = R & (schnee > (0.12 if i == 2 else -0.12))
                mal(weiss, (236, 241, 248))
                mal(weiss & ~schieb(weiss, 0, -2), (192, 205, 224))
                weiss_alle |= weiss
            # Felswand: das untere Band der Stufe, so hoch wie die Stufe; Rillen senkrecht, unten dunkler
            bis = np.full(R.shape, hoehe + 1, dtype="int16")
            for k in range(hoehe, 0, -1):
                bis[~schieb(R, 0, -k)] = k
            wand = R & (bis <= hoehe)
            t = 1 - (bis - 1) / max(1, hoehe - 1)
            wert = 0.1 + t * 0.75 + korn * 0.55 + fein * 0.12
            for j, farbe in enumerate(FELS_WANDTOENE):
                mal(wand & (np.clip((wert * len(FELS_WANDTOENE)).astype(int), 0, len(FELS_WANDTOENE) - 1) == j), farbe)
            mal(wand & (bis == hoehe), np.minimum(255, ton * 1.05))   # Abbruchkante oben
            mal(wand & (bis == 1), (42, 34, 40))                       # Fuß der Wand
            weiss_alle &= ~wand
        self.felsstufe, self.felsschnee = stufe, weiss_alle
        return Image.fromarray(np.clip(a, 0, 255).astype("uint8"), "RGBA")

    def klippen(self):
        """Höhenstufen als natürliche Klippen im Pixelstil. Die Umrisse jeder Stufe werden weich gerundet (nicht Feld für Feld), und wo der
        Umriss nach Süden schaut, hängt eine Wand von einem Feld Höhe darunter: die Wand folgt dem Umriss, schräge Kanten werden schräge Wände.
        Mal ist die Wand Fels (Textur der Felswand aus Overworld.png, oben überhängendes Gras, unten ein dunkler Fuß), mal eine Grasböschung.
        Nach Norden, Osten und Westen nur ein dunkler Umriss mit heller Kante und Schatten. Treppen: die Steintreppe aus dem Tileset.
        Gemalt in 16 px je Feld, dann auf die Pixelgröße der Karte verdoppelt."""
        self.kanten_deko = []
        if not self.stufen:
            return
        st = np.array([[int(c) for c in z] for z in self.stufen])
        H, W = st.shape
        P, FH = 16, 16
        bogen = self.bogen[""]
        rgb = lambda box: np.asarray(bogen.crop(box).convert("RGB")).astype("float32")
        fels = rgb((5 * 16, 13 * 16, 6 * 16, 14 * 16))
        # Gestein je Gegend: Eis blaugrau, Friedhof grau (aus der Helligkeit neu getönt), Wüste wärmerer Sandstein
        grau = {"ice": (0.86, 0.96, 1.12), "graveyard": (0.9, 0.9, 0.95), "mountains": (0.95, 0.95, 1.0)}
        if self.region in grau:
            fels = fels.mean(axis=-1, keepdims=True) * np.array(grau[self.region], "float32") * (1.25 if self.region == "ice" else 1.0)
        elif self.region == "desert":
            fels = fels * np.array((1.22, 1.02, 0.78), "float32")
        fels = np.clip(fels, 0, 255)
        dunkel = np.array((38, 30, 28), "float32")
        klein = np.asarray(self.bild.convert("RGB").resize((W * P, H * P), Image.NEAREST)).astype("float32")
        bild = klein.copy()
        geaendert = np.zeros((H * P, W * P), bool)
        zufall = np.random.default_rng(sum(map(ord, self.region)) + 77)
        grob = Image.fromarray((zufall.random((H // 3 + 3, W // 3 + 3)) * 255).astype("uint8")).resize((W * P + 3 * P * 3, H * P + 3 * P * 3), Image.BICUBIC)
        yy, xx = np.indices((H * P, W * P))
        # hier eine Grasböschung statt Fels; der Übergang gestreut (Bayer-Raster), damit Fels und Gras ineinander auslaufen
        bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], "float32") / 16 - 0.5
        boeschung = (np.asarray(grob).astype("float32")[:H * P, :W * P] / 255) + bayer[yy % 4, xx % 4] * 0.12 > 0.58
        kron = lambda m: np.kron(m, np.ones((P, P), dtype=bool))

        def setze(maske, farbe):
            bild[maske] = farbe[maske] if farbe.ndim == 3 else farbe
            geaendert[maske] = True

        glatt = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
        for L in range(1, st.max() + 1):
            A = st >= L
            sued = np.zeros_like(A)
            sued[:-1] = A[:-1] & (st[1:] < L)   # Kantenfelder mit tieferem Boden im Süden: darin hängt die Wand
            # weich gerundeter Umriss (Ecken mit etwa einem halben Feld Radius), leicht gewellt
            f = np.asarray(Image.fromarray((kron(A & ~sued) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(5.5))).astype("float32")
            f = f + (np.asarray(grob).astype("float32")[7:7 + H * P, 5:5 + W * P] - 128) * 0.35
            oben = f > 127
            # Blickrichtung des Umrisses: wie sehr er nach Süden schaut (0 bis 1); danach die Höhe der Wand, die so zu den Enden hin ausläuft
            fg = np.asarray(Image.fromarray(np.clip(f, 0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(4))).astype("float32")
            gy, gx = np.gradient(fg)
            sued_blick = np.clip(-gy / (np.hypot(gx, gy) + 1e-3), 0, 1)
            kante_unten = oben & ~np.roll(oben, -1, 0)
            hoehe = np.zeros(W * P, int)
            k = np.zeros(oben.shape, int)
            hm = np.zeros(oben.shape, int)
            ys, xs = np.nonzero(kante_unten)
            for y0, x0 in zip(ys, xs):
                h = int(round(FH * glatt((sued_blick[y0, x0] - 0.12) / 0.55)))
                for d in range(1, h + 1):
                    y1 = y0 + d
                    if y1 >= H * P or oben[y1, x0]:
                        break
                    if k[y1, x0] == 0 or d < k[y1, x0]:
                        k[y1, x0], hm[y1, x0] = d, h
            wand = k > 0
            v = np.where(wand, k / np.maximum(hm, 1), 0)   # 0 oben … 1 am Fuß
            # Fels: Textur der Felswand; oben das überhängende Gras, darunter eine helle, gerundete Lippe, nach unten dunkler (vier Töne)
            tex = fels[np.clip((v * 15).astype(int), 0, 15), xx % 16]
            ton = np.select([v < 0.3, v < 0.55, v < 0.8], [1.12, 0.98, 0.84], 0.7)
            fels_farbe = tex * ton[..., None]
            gras_oben = klein.copy()
            for d in range(1, FH + 1):   # Farbe des Grases über der Oberkante
                gras_oben[k == d] = np.roll(klein, d, axis=0)[k == d]
            lippe = (k <= 2) | ((k == 3) & ((xx * 7 + yy) % 5 < 2))
            fels_farbe = np.where(lippe[..., None], gras_oben * 0.82, fels_farbe)
            # Böschung: das Gras darüber, zur Tiefe hin dunkler, mit Halmstreifen
            gras = gras_oben * (0.9 - 0.3 * v)[..., None] * np.where(((xx + k // 3) % 6 == 0)[..., None], 0.9, 1.0)
            farbe = np.where(boeschung[..., None], gras, fels_farbe)
            fuss = wand & ~np.roll(wand, -1, 0)
            farbe = np.where(fuss[..., None], farbe * 0.6, farbe)
            setze(wand, farbe)
            # weicher Schatten am Fuß (nach Südosten versetzt), dazu ein schmaler Schatten östlich der Kante
            schatten = np.zeros(oben.shape, "float32")
            for d in range(1, 7):
                unter = np.zeros_like(wand)
                unter[d:, 1:] = fuss[:-d, :-1]
                schatten = np.maximum(schatten, unter * (1 - d / 7))
            for d in range(1, 4):
                rechts = np.zeros_like(oben)
                rechts[:, d:] = oben[:, :-d]
                schatten = np.maximum(schatten, (rechts & ~oben & ~wand) * (0.6 - d * 0.15))
            m = (schatten > 0) & ~wand & ~oben
            setze(m, bild * (1 - 0.4 * schatten)[..., None])
            # Umriss der Oberfläche, wo keine Wand anschließt: ein Pixel dunkler, innen eine weiche helle Kante
            rand = oben & ~(np.roll(oben, 1, 0) & np.roll(oben, -1, 0) & np.roll(oben, 1, 1) & np.roll(oben, -1, 1))
            unter_wand = np.zeros_like(oben)
            unter_wand[:-1] = wand[1:]
            setze(rand & ~unter_wand, bild * 0.62)
            hell = oben & ~rand & (np.roll(rand, 1, 0) | np.roll(rand, -1, 0) | np.roll(rand, 1, 1) | np.roll(rand, -1, 1))
            setze(hell, np.clip(bild * 1.1, 0, 255))

        # Treppen: die Steintreppe aus dem Tileset, quer zur Richtung, in der es hinabgeht
        tr = Image.new("RGBA", (16, 16))
        tr.alpha_composite(bogen.crop((300, 322, 305, 338)), (0, 0))
        tr.alpha_composite(bogen.crop((306, 322, 312, 338)), (5, 0))
        tr.alpha_composite(bogen.crop((318, 322, 323, 338)), (11, 0))
        TREPPE = {(0, 1): tr, (0, -1): tr.transpose(Image.FLIP_TOP_BOTTOM), (1, 0): tr.transpose(Image.ROTATE_90), (-1, 0): tr.transpose(Image.ROTATE_270)}
        s0 = lambda x, y: st[min(H - 1, max(0, y)), min(W - 1, max(0, x))]
        tiefer = lambda x, y, dx, dy: s0(x + dx, y + dy) < s0(x, y)
        kante = lambda x, y: any(tiefer(x, y, dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1))
        ueber = Image.fromarray(np.clip(bild, 0, 255).astype("uint8"), "RGB").convert("RGBA")
        for y in range(H):
            for x in range(W):
                if not kante(x, y):
                    continue
                if self.Rtopo[y][x] == "/":
                    runter = next(((dx, dy) for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0)) if tiefer(x, y, dx, dy)
                                   and not kante(x + dx, y + dy)), (0, 1))
                    ueber.alpha_composite(TREPPE[runter], (x * P, y * P))
                    geaendert[y * P:(y + 1) * P, x * P:(x + 1) * P] = True
                elif not tiefer(x, y, 0, 1):   # Kanten nach Ost, West, Nord: ab und zu Busch oder Stein (hohes)
                    self.kanten_deko.append((x, y, tuple(d for d in ((-1, 0), (1, 0), (0, -1)) if tiefer(x, y, *d))))
        gross = ueber.resize((W * S, H * S), Image.NEAREST)
        maske = Image.fromarray((geaendert * 255).astype("uint8")).resize((W * S, H * S), Image.NEAREST)
        basis = self.bild.convert("RGBA")
        basis.paste(gross, (0, 0), maske)
        self.bild = basis

    def fertig(self):
        region, rnd = self.region, self.rnd
        schatten = self.schatten.filter(ImageFilter.GaussianBlur(3))
        bild = Image.alpha_composite(self.bild, schatten)
        dick = self.weich(self.feldmaske(lambda x, y: self.R[y][x] == "D"), rund=6) if region in DUNKEL_AB else None
        # Wald mit hellem und dunklem Teil (Grenze mitten in der Karte): Der Boden wird je Pixel abgedunkelt (Übergangskacheln), alles Hohe
        # je Stück nach seinem Fußpunkt. Je Pixel abgedunkelt zerschnitte die Grenze Kronen, Wasser und Brücken mit einer geraden Linie.
        stueckweise = bool(DUNKEL_AB.get(region)) and region not in MATSCH
        if stueckweise:
            bild = self.toene(bild, self.abdunklung(dick))

        def ton(fy, b, p):
            px, py = min(self.PW - 1, max(0, p[0] + b.width // 2)), min(self.PH - 1, max(0, fy - 2))
            return DICKICHT if dick[py, px] else 1 - (1 - ABDUNKELN) * float(self.dunkelweich[py, px])
        # Etwas größere Leinwand: Kronen, die über den Kartenrand ragen, gehen nicht verloren, sondern kommen als Randstreifen
        # (<region>_rand.png) mit, den das Umland über die Naht legt. Die Karte selbst bleibt wie sie war.
        M = RAND
        gross = Image.new("RGBA", (self.PW + 2 * M, self.PH + 2 * M), (0, 0, 0, 0))
        for fy, b, p in sorted(self.stuecke, key=lambda s: s[0]):
            if stueckweise and (f := ton(fy, b, p)) < 1:
                b = self.toene(b.convert("RGBA"), f)
            q = (p[0] + M, p[1] + M)
            gross.alpha_composite(b.crop((max(0, -q[0]), max(0, -q[1]), min(b.width, gross.width - q[0]), min(b.height, gross.height - q[1]))),
                                  (max(0, q[0]), max(0, q[1])))
        hoch = gross.crop((M, M, M + self.PW, M + self.PH))
        ring = np.asarray(gross).copy()
        ring[M:M + self.PH, M:M + self.PW, 3] = 0
        self.rand = Image.fromarray(ring, "RGBA")
        frei = np.asarray(Image.fromarray((self.feldmaske(lambda x, y: self.R[y][x] in BEGEHBAR) * 255).astype("uint8")).resize((self.PW, self.PH), Image.NEAREST)) > 127
        a = np.asarray(hoch).copy()
        unten, oben = a.copy(), a.copy()
        unten[frei, 3] = 0
        oben[~frei, 3] = 0
        self.stand = self.standmaske(unten[..., 3], np.asarray(schatten)[..., 3], np.asarray(self.schatten_rand.filter(ImageFilter.GaussianBlur(3)))[..., 3])
        bild = Image.alpha_composite(bild, Image.fromarray(unten, "RGBA"))
        oben = Image.fromarray(oben, "RGBA")

        if region in DUNKEL_AB and not stueckweise:   # Alter Wald: dunkler, Dickicht noch einmal
            f = np.where(dick, DICKICHT, 1 - (1 - ABDUNKELN) * self.dunkelweich).astype("float32")
            bild, oben = self.toene(bild, f), self.toene(oben, f)
        if region in NACHT:
            bild, oben = self.toene(bild, NACHT[region]), self.toene(oben, NACHT[region])
            self.rand = self.toene(self.rand, NACHT[region])
        if DUNKEL_AB.get(region) == 0:
            self.rand = self.toene(self.rand, (ABDUNKELN,) * 3)
        if region in NEBEL_BIS:
            oben = Image.alpha_composite(oben, self.nebel(NEBEL_BIS[region], (190, 200, 255) if region == "mythic_forest" else (215, 225, 235)))
        if region == "mythic_forest":
            oben = Image.alpha_composite(oben, self.mondstrahlen(34))
        if region in LICHTER:
            oben = Image.alpha_composite(oben, self.lichter(LICHTER[region]))
        return bild, oben

    def standmaske(self, ding, schatten, schatten_rand):
        """Maske für die Übergangskacheln am Kernrand (umlandBild.ts, <region>_stand.png), in Umlandgröße (16 px je Feld) mit einem Feld
        Rand rundum: 255, wo im Bodenbild etwas steht (Stamm, Krone, Haus, Laterne), sonst die Deckkraft des Schattens (0 = blanker Boden).
        So darf der Übergang auch durch Baumreihen laufen: Was steht, bleibt vom Kern, der Boden des Umlands bekommt die Schatten mit, und
        Schatten, die über die Kante reichen, laufen im Umland weiter statt dort abzubrechen."""
        klein = lambda a, h, w: a.astype("float32").reshape(h // 2, 2, w // 2, 2)
        aussen = klein(schatten_rand, self.PH + 2 * S, self.PW + 2 * S).mean(axis=(1, 3))   # Rand: nur Schatten
        steht = klein(ding > 40, self.PH, self.PW).max(axis=(1, 3)) > 0
        innen = np.where(steht, 255, np.minimum(np.rint(klein(schatten, self.PH, self.PW).mean(axis=(1, 3))), 254))
        m = np.minimum(np.rint(aussen), 254)
        m[S // 2:S // 2 + self.PH // 2, S // 2:S // 2 + self.PW // 2] = innen
        maske = Image.fromarray(m.astype("uint8"), "L")
        if self.felsstufe is None:
            return maske
        # Gebirge: die Felsstufe je Pixel (0 kein Fels, 1 … 4) im grünen Kanal, ×60, Schnee im blauen; der Rand wiederholt die Kante
        st = np.pad(self.felsstufe.reshape(self.PH // 2, 2, self.PW // 2, 2).max(axis=(1, 3)), S // 2, mode="edge")
        sn = np.pad(self.felsschnee.reshape(self.PH // 2, 2, self.PW // 2, 2).mean(axis=(1, 3)) > 0.5, S // 2, mode="edge")
        return Image.merge("RGB", (maske, Image.fromarray((st * 60).astype("uint8"), "L"), Image.fromarray((sn * 255).astype("uint8"), "L")))

    def mondstrahlen(self, n):
        """Mondlicht, das schräg durch die Kronen fällt: weiche, schmale Lichtbahnen in Silberblau."""
        schicht = Image.new("RGBA", (self.PW, self.PH), (0, 0, 0, 0))
        d = ImageDraw.Draw(schicht)
        for _ in range(n):
            x0 = self.rnd.uniform(-S * 2, self.PW)
            br = self.rnd.uniform(S * 0.5, S * 1.4)
            hoehe = self.rnd.uniform(S * 6, S * 14)
            y0 = self.rnd.uniform(-S * 2, self.PH - hoehe * 0.4)
            versatz = hoehe * 0.35           # Die Bahnen neigen sich alle gleich nach rechts unten
            a = self.rnd.randint(30, 56)
            d.polygon([(x0, y0), (x0 + br, y0), (x0 + br + versatz, y0 + hoehe), (x0 + versatz * 0.9, y0 + hoehe)], fill=(190, 215, 255, a))
        return self.randblende(schicht.filter(ImageFilter.GaussianBlur(S * 0.5)))

    def nebel(self, bis, farbe=(215, 225, 235)):
        """Weiche, halbdurchsichtige Schwaden."""
        schicht = Image.new("RGBA", (self.PW, self.PH), (0, 0, 0, 0))
        d = ImageDraw.Draw(schicht)
        von, bis = bis if isinstance(bis, tuple) else (0, bis)
        for _ in range(int((bis - von) * self.H / 6)):
            cx, cy = self.rnd.uniform(von * S, bis * S), self.rnd.uniform(0, self.PH)
            w, h = self.rnd.uniform(80, 220), self.rnd.uniform(28, 60)
            d.ellipse((cx - w, cy - h, cx + w, cy + h), fill=farbe + (self.rnd.randint(40, 80),))
        return self.randblende(schicht.filter(ImageFilter.GaussianBlur(20)))

    def randblende(self, schicht):
        """Nebel und Mondlicht zum Kartenrand hin über drei Felder weich ausblenden, sonst enden sie an der Kernkante mit einer geraden Linie.
        Das Umland hat keinen Nebel; nur im Mythischen Wald legt es einen gleichmäßigen Schleier, der ein Stück in den Kern hineinreicht
        (umlandBild.ts) und die Kante so übernimmt."""
        yy, xx = np.mgrid[0:self.PH, 0:self.PW]
        t = np.clip(np.minimum(np.minimum(xx, self.PW - 1 - xx), np.minimum(yy, self.PH - 1 - yy)) / (3 * S), 0, 1)
        a = np.asarray(schicht).copy()
        a[..., 3] = np.rint(a[..., 3] * (t * t * (3 - 2 * t))).astype("uint8")
        return Image.fromarray(a, "RGBA")

    def lichter(self, n):
        """Feenlichter: weich leuchtende Punkte über begehbarem Boden, mit hellem Kern."""
        glanz = Image.new("RGBA", (self.PW, self.PH), (0, 0, 0, 0))
        kern = Image.new("RGBA", (self.PW, self.PH), (0, 0, 0, 0))
        dg, dk = ImageDraw.Draw(glanz), ImageDraw.Draw(kern)
        farben = [(255, 236, 140), (170, 255, 230), (230, 190, 255)]
        gesetzt = 0
        while gesetzt < n:
            x, y = self.rnd.randrange(self.B), self.rnd.randrange(self.H)
            if self.R[y][x] not in ".*,":
                continue
            px, py = x * S + self.rnd.randrange(S), y * S + self.rnd.randrange(S)
            dg.ellipse((px - 14, py - 14, px + 14, py + 14), fill=self.rnd.choice(farben) + (150,))
            dk.ellipse((px - 2, py - 2, px + 2, py + 2), fill=(255, 255, 255, 255))
            gesetzt += 1
        return Image.alpha_composite(glanz.filter(ImageFilter.GaussianBlur(8)), kern)


# Möbel: Bogen, Ausschnitt in Kacheln (x, y, b, h). Das Bild steht mit der Unterkante auf dem Grundriss.
MOEBEL = {
    "tisch": ("innen", 10, 1, 3, 3), "altar": ("innen", 13, 1, 3, 3), "bett": ("innen", 16, 1, 1, 3), "stuhl": ("innen", 13, 4, 1, 2),
    "thron": ("innen", 15, 4, 1, 2), "schrank": ("innen", 6, 9, 3, 3), "kommode": ("innen", 0, 12, 3, 3), "regal": ("innen", 3, 12, 3, 2),
    "theke": ("innen", 10, 7, 3, 3), "kamin": ("innen", 12, 10, 2, 3), "ofen": ("innen", 10, 12, 2, 1), "pflanze": ("innen", 8, 12, 1, 2),
    "saeule": ("innen", 5, 9, 1, 3), "tafel": ("innen", 14, 7, 3, 2), "fass": ("", 33, 0, 1, 2), "kiste": ("", 30, 0, 1, 2),
    "sack": ("", 32, 0, 1, 1), "muehlstein": ("", 35, 5, 2, 2), "kirchenbank": ("", 28, 4, 3, 2), "sarkophag": ("", 31, 5, 2, 2),
}
WANDSCHMUCK = {"fenster": ("innen", 9, 4, 2, 2), "bild": ("innen", 9, 0, 1, 2), "fackel": ("innen", 4, 15, 1, 2), "banner": ("", 5, 27, 1, 2)}
BODEN_INNEN = {"holz": [IB + 120, IB + 160], "stein": [IB + 0], "ziegel": [IB + 40]}


def male_innen(kennung, karte):
    """Innenraum: Dielen oder Steinboden, zwei Felder hohe Rückwand, Möbel aus Inner.png, Licht aus den Fenstern."""
    m = Maler(kennung, karte)
    I, R, rnd = karte["innen"], karte["raster"], m.rnd
    ox, oy, b, h = I["raum"]
    bild = Image.new("RGBA", (m.PW, m.PH), (16, 12, 20, 255))
    d = ImageDraw.Draw(bild)
    stein = I["wand"] == "stein"
    for y in range(oy, oy + h):
        for x in range(ox, ox + b):
            bild.paste(m.kachel(rnd.choice(BODEN_INNEN[I["boden"]])), (x * S, y * S))
    # Rückwand (zwei Felder hoch), Seitenwände und Vorderwand als Mauerkronen
    wx0, wx1, wy = (ox - 1) * S, (ox + b + 1) * S, (oy - 2) * S
    if stein:
        for x in range(ox - 1, ox + b + 1):
            bild.paste(m.kachel(IB + 245 + (x % 3)), (x * S, wy))
            bild.paste(m.kachel(IB + 285 + (x % 3)), (x * S, wy + S))
    else:
        holz = I["wand"] == "holz"
        d.rectangle((wx0, wy, wx1 - 1, wy + 2 * S - 1), fill=(150, 108, 72) if holz else (236, 226, 198))
        for x in range(wx0, wx1, S if holz else 2 * S):
            d.rectangle((x, wy, x + 5, wy + 2 * S - 1), fill=(74, 50, 38))
        if holz:
            for y in range(wy + 10, wy + 2 * S, 12):
                d.line((wx0, y, wx1, y), fill=(112, 78, 52), width=2)
        d.rectangle((wx0, wy, wx1 - 1, wy + 5), fill=(74, 50, 38))
        d.rectangle((wx0, wy + 2 * S - 8, wx1 - 1, wy + 2 * S - 1), fill=(96, 66, 46))
    krone, kante = ((84, 86, 96), (132, 134, 146)) if stein else ((58, 40, 32), (104, 74, 54))
    for y in range(m.H):
        for x in range(m.B):
            if R[y][x] == "#" and not (oy - 2 <= y < oy and ox - 1 <= x <= ox + b):
                d.rectangle((x * S, y * S, x * S + S - 1, y * S + S - 1), fill=krone)
                d.rectangle((x * S, y * S, x * S + S - 1, y * S + 5), fill=kante)
    d.rectangle((wx0, wy, wx0 + S - 1, wy + 2 * S - 1), fill=krone)
    d.rectangle((wx1 - S, wy, wx1 - 1, wy + 2 * S - 1), fill=krone)
    d.rectangle(((ox - 1) * S, (oy - 2) * S - 6, (ox + b + 1) * S - 1, (oy - 2) * S - 1), fill=kante)
    # Schwelle (Obergeschosse haben keine)
    for tuer in karte["tueren"]:
        if "treppe" in tuer:
            continue
        tx, ty = tuer["p"]
        d.rectangle((tx * S, ty * S, tx * S + S - 1, ty * S + S - 1), fill=(120, 84, 56))
        d.rectangle((tx * S + 4, ty * S + 4, tx * S + S - 5, ty * S + S - 1), fill=(178, 60, 50))
        d.rectangle((tx * S + 8, ty * S + 8, tx * S + S - 9, ty * S + S - 1), fill=(214, 96, 70))
    licht = Image.new("RGBA", (m.PW, m.PH), (0, 0, 0, 0))
    dl = ImageDraw.Draw(licht)
    # Wandschmuck steht nie vor einer Treppe: Fenster, Bilder und Fackeln rücken zur Seite (oder entfallen), wo ein Treppenaufgang liegt
    treppen_x = [tuer["p"][0] for tuer in karte["tueren"] if "treppe" in tuer]
    deko = []
    for art, x in I["wand_deko"]:
        breite_deko = 2 if art in ("fenster", "bild") else 1
        stoert = lambda xx: any(xx <= tx < xx + breite_deko + (1 if art == "fenster" else 0) or tx == xx - 1 for tx in treppen_x)
        if art in ("buntglas", "rosette") or not stoert(x):
            deko.append((art, x))
            continue
        for versatz in (2, -2, 3, -3, 4, -4):
            nx = x + versatz
            if ox <= nx <= ox + b - breite_deko - 1 and not stoert(nx) and all(abs(nx - ox2) >= 2 for _, ox2 in deko):
                deko.append((art, nx))
                break
    for art, x in deko:
        px, py = x * S, (oy - 2) * S + 12
        if art in ("buntglas", "rosette"):
            klein = Image.new("RGBA", (24, 26), (0, 0, 0, 0))
            dk = ImageDraw.Draw(klein)
            if art == "rosette":
                dk.ellipse((1, 1, 22, 22), fill=bauten.STEIN[0])
                for i in range(140):
                    w, r = rnd.uniform(0, 6.283), rnd.uniform(1, 9.5)
                    dk.point((11.5 + np.cos(w) * r, 11.5 + np.sin(w) * r), fill=rnd.choice(bauten.BUNTGLAS))
                dk.ellipse((9, 9, 14, 14), fill="#f8e8a0")
            else:
                bauten._spitzfenster(dk, 7, 1, 9, 24, rnd)
            gross = klein.resize((klein.width * F, klein.height * F), Image.NEAREST)
            bild.alpha_composite(gross, (px + 16 - gross.width // 2, (oy - 2) * S + 6))
            farbe = rnd.choice([(255, 120, 120), (255, 220, 120), (120, 190, 255), (150, 240, 170)])
            dl.polygon([(px + 2, oy * S), (px + 30, oy * S), (px + 62, oy * S + 3 * S), (px + 20, oy * S + 3 * S)], fill=farbe + (70,))
            continue
        q, sx, sy, w, hh = WANDSCHMUCK[art]
        # Das Fenster sitzt mittig in der zwei Felder hohen Wand (nicht auf dem Boden): sein Bild ist nur 18 px hoch
        bild.alpha_composite(m.ausschnitt(sx * T, sy * T, w * T, hh * T, q), (px, py - (14 if art == "fenster" else 8)))
        if art == "fenster":
            dl.polygon([(px + 4, oy * S), (px + 60, oy * S), (px + 92, oy * S + 2 * S + 16), (px + 26, oy * S + 2 * S + 16)], fill=(255, 240, 180, 60))
        if art == "fackel":
            dl.ellipse((px - 40, py - 30, px + 72, py + 80), fill=(255, 190, 110, 50))
    for art, x, y in I["boden_deko"]:
        if art == "teppich":
            bild.alpha_composite(m.ausschnitt(0, 7 * T, 3 * T, 3 * T, "innen"), (x * S, y * S))
        elif art == "laeufer":
            d.rectangle((x * S + 4, y * S, x * S + S - 5, (oy + h) * S - 1), fill=(150, 40, 48))
            d.rectangle((x * S + 8, y * S, x * S + S - 9, (oy + h) * S - 1), fill=(196, 64, 60))
            d.line((x * S + 6, y * S, x * S + 6, (oy + h) * S - 1), fill=(236, 190, 90))
            d.line((x * S + S - 7, y * S, x * S + S - 7, (oy + h) * S - 1), fill=(236, 190, 90))
        elif art == "knochen":
            bild.alpha_composite(m.kachel(rnd.choice(KNOCHEN)), (x * S, y * S))
        elif art == "treppe_auf":      # Stufen an der Rückwand hinauf
            st = m.ausschnitt(2 * T, 15 * T, 2 * T, 3 * T, "innen").resize((S, S + S // 2), Image.NEAREST)
            bild.alpha_composite(st, (x * S, y * S - S // 2))
        elif art == "treppe_ab":       # Luke mit Stufen hinab
            st = m.ausschnitt(0, 15 * T, 2 * T, 2 * T, "innen").resize((S, S), Image.NEAREST)
            bild.alpha_composite(st, (x * S, y * S))
    bild = Image.alpha_composite(bild, licht.filter(ImageFilter.GaussianBlur(6)))
    m.bild, m.d = bild, ImageDraw.Draw(bild)
    from welt_verbinden import MASS
    for o in karte["objekte"]:
        w, t = MASS[o["art"]]
        fy = (o["y"] + t) * S
        if o["art"] == "pult":
            st = Image.new("RGBA", (S, 2 * S), (0, 0, 0, 0))
            dp = ImageDraw.Draw(st)
            dp.rectangle((8, 26, 23, 61), fill=(120, 82, 52), outline=(58, 40, 32))
            dp.polygon([(2, 30), (30, 30), (26, 14), (6, 14)], fill=(150, 104, 66), outline=(58, 40, 32))
            st.alpha_composite(m.ausschnitt(13 * T, 9 * T, T, T, "innen"), (0, 2))
            m.stuecke.append((fy, st, (o["x"] * S, fy - 2 * S)))
            continue
        if o["art"] == "muehlstein":
            # Das Tileset-Bild an dieser Stelle ist ein Grabstein: stattdessen ein Mahlwerk, von schräg oben gesehen: Holzkasten,
            # darauf der runde Läuferstein mit Rillen, Mittelloch und Trichter, ringsum etwas Mehl
            st = Image.new("RGBA", (2 * S, 2 * S), (0, 0, 0, 0))
            dp = ImageDraw.Draw(st)
            dp.rectangle((4, 30, 2 * S - 5, 2 * S - 2), fill=(120, 82, 52), outline=(58, 40, 32))       # Kasten
            dp.rectangle((4, 30, 2 * S - 5, 36), fill=(150, 104, 66))
            for x in range(10, 2 * S - 6, 12):
                dp.line((x, 37, x, 2 * S - 3), fill=(96, 64, 42))
            dp.ellipse((6, 16, 2 * S - 7, 52), fill=(86, 88, 98), outline=(40, 40, 50))                  # Bodenstein (Rand)
            dp.ellipse((8, 14, 2 * S - 9, 46), fill=(150, 152, 164), outline=(58, 58, 70))               # Läufer
            dp.ellipse((12, 18, 2 * S - 13, 42), fill=(176, 178, 190))
            for k in range(8):                                                                             # Rillen
                import math as _m
                a = _m.radians(k * 45 + 10)
                dp.line((32 + 5 * _m.cos(a), 30 + 3 * _m.sin(a), 32 + 20 * _m.cos(a), 30 + 11 * _m.sin(a)), fill=(120, 122, 136))
            dp.ellipse((27, 26, 37, 34), fill=(60, 60, 72), outline=(30, 30, 40))                         # Mittelloch
            dp.polygon([(18, 4), (46, 4), (38, 20), (26, 20)], fill=(150, 104, 66), outline=(58, 40, 32)) # Trichter
            dp.line((20, 6, 44, 6), fill=(196, 150, 100))
            for fx, fy2 in ((14, 46), (22, 49), (44, 47), (50, 44), (36, 50)):                           # Mehl
                dp.point((fx, fy2), fill=(240, 236, 224))
                dp.point((fx + 1, fy2), fill=(240, 236, 224))
            m.ds.rectangle((o["x"] * S + 2, fy - 8, o["x"] * S + st.width + 4, fy + 4), fill=(0, 0, 0, 60))
            m.stuecke.append((fy, st, (o["x"] * S, fy - st.height)))
            continue
        q, sx, sy, bw, bh = MOEBEL[o["art"]]
        st = m.ausschnitt(sx * T, sy * T, bw * T, bh * T, q)
        if o["art"] == "tisch":      # Tische sind kleiner als ihr Bild im Bogen: zwei Drittel, Grundriss 2 × 2
            st = st.resize((st.width * 2 // 3, st.height * 2 // 3), Image.NEAREST)
        elif o["art"] == "altar":    # Auf dem Altar steht eine Drachenstatue
            dr = drachenstatue().resize((24 * F, 24 * F), Image.NEAREST)
            st.alpha_composite(dr, ((st.width - dr.width) // 2, 14))
        m.ds.rectangle((o["x"] * S + 2, fy - 8, o["x"] * S + st.width + 4, fy + 4), fill=(0, 0, 0, 60))
        m.stuecke.append((fy, st, (o["x"] * S, fy - st.height)))
    m.dunkel = np.zeros((m.PH, m.PW), dtype=bool)
    unten, oben = m.fertig()
    warm = (1.0, 0.96, 0.9)
    return m.toene(unten, warm), m.toene(oben, warm)


# ── Boden für die 3D-Ansicht: gemalt statt gekachelt, weiche Übergänge, kräftige Farben ──
B3 = {"gras": (128, 196, 84), "gras_hell": (170, 216, 98), "gras_dunkel": (94, 166, 70), "nacht": (62, 114, 78), "wald": (66, 124, 60),
      "weg": (224, 192, 142), "weg_rand": (184, 148, 100), "pflaster": (206, 200, 188), "fuge": (168, 160, 148), "feld": (234, 188, 64),
      "feld_streifen": (208, 156, 44), "hoehle": (142, 110, 98), "fels": (30, 24, 36), "sand": (240, 224, 164), "ufer": (120, 150, 84),
      "wasser": (70, 198, 208), "tief": (28, 134, 176), "schaum": (220, 248, 242),
      # Friedhofserde: gedeckt und kühl, aber nicht schwarz — die Szene ist wie bei Mondlicht beleuchtet
      "erde": (132, 120, 114), "erde_hell": (158, 144, 130), "erde_dunkel": (106, 96, 98), "erde_feucht": (80, 70, 78),
      "trockengras": (154, 156, 102), "kiesel": (210, 206, 196), "erdweg": (192, 176, 152), "erdweg_rand": (96, 86, 88), "erdwald": (72, 94, 72),
      "holz": (178, 130, 86), "holz_fuge": (128, 88, 58), "stein": (190, 184, 174), "stein_fuge": (150, 144, 136), "ziegel": (180, 114, 86), "ziegel_fuge": (140, 84, 62)}


def _mische(bild, farbe, a):
    return bild * (1 - a[..., None]) + np.asarray(farbe, dtype="float32") * a[..., None]


def _muster(m, schritt, versatz=True, breit=2):
    """Fugenmuster (Pflaster, Dielen, Ziegel) als Maske 0..1"""
    yy, xx = np.indices((m.PH, m.PW))
    reihe = yy // schritt[1]
    x = xx + (reihe % 2) * (schritt[0] // 2 if versatz else 0)
    return (((x % schritt[0]) < breit) | ((yy % schritt[1]) < breit)).astype("float32")


def male_boden(ort, karte=None):
    """Bodenbild und Wassermaske für Welt3D. Gleiche Masken wie im Kachelbild, aber als weiche Farbflächen."""
    b3 = {**B3, **BODEN3_REGION.get(ort, {})}
    m = Maler(ort, karte)
    R, K = m.R, m.K
    ist = lambda zeichen: m.feldmaske(lambda x, y: R[y][x] in zeichen)
    weich = lambda felder, **mehr: np.asarray(Image.fromarray((m.weich(felder, **mehr) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(3))).astype("float32") / 255
    wasser = np.zeros((m.PH, m.PW), dtype="float32")
    if K.get("innen"):
        I = K["innen"]
        ox, oy, b, h = I["raum"]
        bild = np.zeros((m.PH, m.PW, 3), dtype="float32") + np.asarray((18, 14, 22), dtype="float32")
        raum = np.zeros((m.PH, m.PW), dtype="float32")
        raum[(oy - 2) * S:(oy + h + 1) * S, (ox - 1) * S:(ox + b + 1) * S] = 1
        art = I["boden"]
        bild = _mische(bild, b3[art], raum)
        fuge = _muster(m, {"holz": (160, 20), "stein": (48, 48), "ziegel": (32, 16)}[art], versatz=art != "stein")
        bild = _mische(bild, b3[art + "_fuge"], fuge * raum * 0.7)
        bild *= (1 + m.rauschen(60, 0.10) + m.rauschen(9, 0.05))[..., None]
        for a, x, y in I["boden_deko"]:
            if a == "teppich":
                bild[y * S + 6:(y + 3) * S - 6, x * S + 6:(x + 3) * S - 6] = (118, 168, 110)
                bild[y * S + 14:(y + 3) * S - 14, x * S + 14:(x + 3) * S - 14] = (150, 196, 132)
            elif a == "laeufer":
                bild[y * S:(oy + h) * S, x * S + 3:x * S + S - 3] = (156, 44, 52)
                bild[y * S:(oy + h) * S, x * S + 8:x * S + S - 8] = (204, 70, 64)
        for tuer in K["tueren"]:
            if "treppe" not in tuer:
                tx, ty = tuer["p"]
                bild[ty * S:(ty + 1) * S, tx * S + 3:(tx + 1) * S - 3] = (204, 70, 64)
    else:
        art = [[{"s": "s", "u": "u", "y": "u", "V": "V", "f": "f"}.get(z, "g") for z in zeile] for zeile in R]
        for _ in range(6):   # Pflaster und Höhlenboden unter Dingen fortsetzen
            for y in range(m.H):
                for x in range(m.B):
                    if art[y][x] == "g" and R[y][x] not in ".:*TDg~l,b":
                        for bb in "su":
                            if any(0 <= xx < m.B and 0 <= yy < m.H and art[yy][xx] == bb for xx, yy in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                                art[y][x] = bb
                                break
        von = lambda zeichen: m.feldmaske(lambda x, y: art[y][x] in zeichen)
        fleck = m.rauschen(90, 1.0) + m.rauschen(36, 0.5)
        bild = np.zeros((m.PH, m.PW, 3), dtype="float32") + np.asarray(b3["gras"], dtype="float32")
        bild = _mische(bild, b3["gras_hell"], np.clip(fleck * 2.2, 0, 1) * 0.8)
        bild = _mische(bild, b3["gras_dunkel"], np.clip(-fleck * 2.2, 0, 1) * 0.8)
        ab = DUNKEL_AB.get(ort)
        if ab is not None:
            dunkel = weich(m.feldmaske(lambda x, y: x >= ab), rund=14, wackel=0.5) if ab else np.ones((m.PH, m.PW), dtype="float32")
            if ort in MATSCH:   # Marsch: weicher Verlauf über 9 Felder, dunkel und matschig (wie im Kachelbild, matsch())
                fx = np.arange(m.PW, dtype="float32")[None, :] / S
                t = np.clip((fx - (ab - 3)) / 9 + (fleck - fleck.mean()) * 0.07, 0, 1)
                t = (t * t * (3 - 2 * t)).astype("float32")
                bild = _mische(bild, b3["nacht"], t * 0.85)
                schlamm = np.clip((-(fleck - fleck.mean()) - 0.02) * 1.6, 0, 0.7) * t
                bild = _mische(bild, MATSCH_BRAUN, np.clip(t * 0.30 + schlamm, 0, 0.85))
            else:
                bild = _mische(bild, b3["nacht"], dunkel * 0.85)
        erd = ERDBODEN.get(ort)
        erde = np.zeros((m.PH, m.PW), dtype="float32")
        if erd is not None:   # Friedhofserde statt Gras: Flecken, dürres Gras, feuchte Erde um die Gräber, Kiesel
            erde = weich(m.feldmaske(lambda x, y: x >= erd), rund=14, wackel=0.5) if erd else np.ones((m.PH, m.PW), dtype="float32")
            nr, m.nr = m.nr, np.random.default_rng(sum(map(ord, ort)) + 7)   # eigener Zufall, der Rest bleibt wie ohne Erdboden
            e = np.zeros((m.PH, m.PW, 3), dtype="float32") + np.asarray(b3["erde"], dtype="float32")
            e = _mische(e, b3["erde_hell"], np.clip(fleck * 2.2, 0, 1) * 0.75)
            e = _mische(e, b3["erde_dunkel"], np.clip(-fleck * 2.2, 0, 1) * 0.75)
            duerr = m.rauschen(64) + m.rauschen(26, 0.5)
            halme = np.clip((duerr - 0.04) * 5, 0, 1) * (0.35 + 0.65 * np.clip(m.rauschen(3, 3.0) + 0.3, 0, 1))
            e = _mische(e, b3["trockengras"], halme * 0.55)
            e = _mische(e, b3["erde_feucht"], np.clip(m.feuchtfeld(8) * 1.7 + m.rauschen(14, 0.25), 0, 1) * 0.85)
            steine = Image.fromarray(((m.nr.random((m.PH, m.PW)) > 0.99982) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.9))
            e = _mische(e, b3["kiesel"], np.asarray(steine).astype("float32") / 255 * 0.75)
            m.nr = nr
            bild = bild * (1 - erde[..., None]) + e * erde[..., None]
        bodenfarbe = lambda gras, erdig: np.asarray(b3[gras], dtype="float32") * (1 - erde[..., None]) + np.asarray(b3[erdig], dtype="float32") * erde[..., None]
        dicht = lambda x, y: R[y][x] in "TD" and sum(m.z(x + dx, y + dy) in "TD" for dx in (-1, 0, 1) for dy in (-1, 0, 1)) >= 6
        bild = _mische(bild, bodenfarbe("wald", "erdwald"), weich(m.feldmaske(dicht), rund=10, wackel=0.2) * 0.8)
        # Blumen auf den Wiesen
        wiese = weich(ist(".*g"), rund=4)
        punkte = (m.nr.random((m.PH, m.PW)) > 0.9965) & (wiese > 0.9) & ((m.rauschen(55) > 0.12) | (weich(ist("*"), rund=3) > 0.5))
        tupfer = np.asarray(Image.fromarray((punkte * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.8))).astype("float32") / 255
        farbwahl = m.rauschen(14)
        for grenze, farbe in ((-0.5, (255, 250, 240)), (-0.1, (255, 226, 96)), (0.12, (250, 160, 200)), (0.3, (190, 150, 240))):
            bild = _mische(bild, farbe, tupfer * (farbwahl > grenze))
        feld = weich(von("f"), rund=3)
        if feld.max() > 0:
            yy = np.indices((m.PH, m.PW))[0]
            bild = _mische(bild, b3["feld"], feld)
            bild = _mische(bild, b3["feld_streifen"], feld * ((yy % 10) < 3) * 0.7)
        fels, hoehle = weich(von("V"), rund=8, wackel=0.3), weich(von("u"), rund=8, wackel=0.3, verzug=5)
        if ort == "mountains":   # Gebirge unter freiem Himmel: heller Fels, Geröllboden, Schneefelder
            bild = _mische(bild, (126, 122, 130), np.maximum(fels, hoehle))
            bild = _mische(bild, (178, 172, 166), hoehle)
            schnee = np.clip((m.rauschen(44) + m.rauschen(15, 0.5) - 0.04) * 4, 0, 1) * np.maximum(fels, hoehle)
            bild = _mische(bild, (240, 244, 252), schnee * 0.85)
        else:
            bild = _mische(bild, b3["fels"], np.maximum(fels, hoehle))
            bild = _mische(bild, b3["hoehle"], hoehle)
        pfl = weich(von("s"), rund=3)
        if pfl.max() > 0:
            bild = _mische(bild, b3["pflaster"], pfl)
            bild = _mische(bild, b3["fuge"], pfl * _muster(m, (22, 14), breit=2) * 0.55)
            bild = _mische(bild, (226, 220, 206), pfl * np.clip(m.rauschen(26, 1.6), 0, 1) * 0.35)
        wasserfelder = ist("~l") | m.feldmaske(lambda x, y: R[y][x] == "b" and any(m.z(x + dx, y + dy, ".") in "~l" for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))))
        hart = m.weich(wasserfelder, rund=12, wackel=0.30, verzug=4, erweitern=0.06) & ~(m.trocken() > 0.45)
        wasser = np.asarray(Image.fromarray((hart * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2))).astype("float32") / 255
        wegm = weich(ist(",b"), rund=7, wackel=0.10, verzug=5, erweitern=0.2)   # breiter als die Felder: Wege sind von schräg oben gut zu sehen * (1 - wasser)
        rand = np.asarray(Image.fromarray((wegm * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(5))).astype("float32") / 255
        bild = _mische(bild, bodenfarbe("weg_rand", "erdweg_rand"), np.clip(rand * 1.6, 0, 1) * 0.55)
        bild = _mische(bild, bodenfarbe("weg", "erdweg"), np.clip((wegm - 0.35) * 2.2, 0, 1))
        if hart.any():
            ufer = np.asarray(Image.fromarray((hart * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(9))).astype("float32") / 255
            bild = _mische(bild, b3["ufer"], np.clip(ufer * 2.4, 0, 1) * 0.6)
            bild = _mische(bild, SCHLAMM[1] if ab == 0 else b3["sand"], np.clip((ufer - 0.22) * 4, 0, 1))
            tief = np.asarray(Image.fromarray((hart * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(24))).astype("float32") / 255
            w = np.zeros_like(bild) + np.asarray(b3["wasser"], dtype="float32")
            w = _mische(w, b3["tief"], np.clip((tief - 0.72) * 3.4, 0, 1))
            w = _mische(w, b3["schaum"], np.clip(1 - np.abs(ufer - 0.62) * 14, 0, 1) * 0.8)
            bild = bild * (1 - wasser[..., None]) + w * wasser[..., None]
        bild *= (1 + m.rauschen(48, 0.12) + m.rauschen(7, 0.07))[..., None]
    aus = Image.fromarray(np.clip(bild, 0, 255).astype("uint8"), "RGB").filter(ImageFilter.GaussianBlur(0.7))
    maske = Image.fromarray((wasser * 255).astype("uint8")).resize((m.B * 8, m.H * 8), Image.BILINEAR)
    return aus, maske


def male(region, karte=None, mit_rand=False):
    m = Maler(region, karte)
    m.boden()
    m.kleines()
    m.klippen()
    m.hohes()
    m.stein()
    bild, oben = m.fertig()
    return (bild, oben, m.rand, m.stand) if mit_rand else (bild, oben)


def unterwelt_toenen(bild, karte, maske=False, saat=666):
    """Unterwelt: gemalt wie eine Höhle, dann je Spalte in eines von drei Reichen umgefärbt, mit weichen Säumen (je drei Felder):
      Westen (bis `hel_ab`)   griechisch: aschgrauer Fels, der Styx grünlich trüb, bleiche Asphodelosblüten am Boden
      Mitte (bis `glut_ab`)   nordisch, Hel: frostblauer Fels, Reif, Wasser wird Eis (mit Sprüngen), Nebelschwaden
      Osten                   Hölle: Basalt ins Rote, Wasser wird Glut (Dunkelrot → Orange → Gelb), Schwefel und Glutschein
    Mit maske=True ist `bild` die Wassermaske: Eis und Glut glänzen nicht wie Wasser, dort verschwindet sie."""
    R, FB = karte["raster"], karte["breite"]
    hel_ab, glut_ab = karte.get("hel_ab", 10 ** 6), karte.get("glut_ab", 10 ** 6)
    a = np.asarray(bild.convert("RGBA") if not maske else bild).astype("float32").copy()
    PH, PW = a.shape[:2]
    q = PW // FB
    wasser = np.zeros(a.shape[:2], dtype=bool)
    wand = np.zeros(a.shape[:2], dtype=bool)
    for y, zeile in enumerate(R):
        for x, z in enumerate(zeile):
            if z == "~":
                wasser[y * q:(y + 1) * q, x * q:(x + 1) * q] = True
            elif z == "V":
                wand[y * q:(y + 1) * q, x * q:(x + 1) * q] = True
    rng = np.random.default_rng(saat)
    # Anteil der Reiche je Pixel: Spalte mit gewelltem Saum
    xs = np.arange(PW, dtype="float32")[None, :] / q + (_weich_rauschen(rng, PH, PW, max(2, q * 2), q * 0.6) - 0.5) * 2.5
    stufe = lambda ab: np.clip((xs - ab + 1.5) / 3, 0, 1)
    hel_t, glut_t = stufe(hel_ab), stufe(glut_ab)
    w_glut = glut_t
    w_hel = hel_t * (1 - glut_t)
    w_gr = 1 - hel_t
    # Wasser gehört dem Reich seiner Feldspalte (kein Mischwasser): der Styx, das Eis, die Glut
    feld_x = np.broadcast_to((np.arange(PW) // q)[None, :], (PH, PW))
    glut = wasser & (feld_x >= glut_ab)
    eis = wasser & (feld_x >= hel_ab) & ~glut
    styx = wasser & ~glut & ~eis
    if maske:
        a[glut | eis] = 0
        return Image.fromarray(a.astype("uint8"), bild.mode)
    rgb = a[..., :3]
    ton_gr, ton_hel, ton_glut = (np.asarray(t, dtype="float32") for t in ((0.84, 0.84, 0.80), (0.70, 0.82, 1.02), (0.86, 0.58, 0.56)))
    ton = w_gr[..., None] * ton_gr + w_hel[..., None] * ton_hel + w_glut[..., None] * ton_glut
    hell = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11) / 255
    # Grünes Ufer des Höhlensees (Moos am Rand): in jedem Reich umgefärbt, im Westen zu Schlamm, in Hel zu Reif, in der Hölle zu Glut
    am_wasser = np.asarray(Image.fromarray((wasser * 255).astype("uint8")).filter(ImageFilter.MaxFilter(q // 2 * 2 + 1))) > 0
    ufer = am_wasser & ~wasser & (a[..., 1] > a[..., 0] + 8) & (a[..., 1] >= a[..., 2])
    # Griechisch und Hel: der Höhlenboden wird grau (Asche) bzw. kalt, statt braun
    grau = hell[..., None] * 255
    entsaett = (w_gr * 0.7 + w_hel * 0.75)[..., None]
    rgb[:] = rgb * (1 - entsaett) + grau * entsaett
    rgb *= ton
    rgb[ufer] = (w_gr[..., None] * np.asarray((70, 74, 64), dtype="float32") + w_hel[..., None] * np.asarray((214, 232, 246), dtype="float32")
                 + w_glut[..., None] * np.asarray((150, 50, 20), dtype="float32"))[ufer]
    # Der Styx: trüb, dunkelgrün, mit hellen Schlieren
    styxfarbe = np.asarray((18, 44, 36), dtype="float32") + (np.asarray((86, 132, 100), dtype="float32") - (18, 44, 36)) * np.clip(hell * 1.5, 0, 1)[..., None]
    rgb[styx] = styxfarbe[styx]
    boden = ~wasser & ~wand & (a[..., 3] > 0)
    # Griechisch: Asphodelos, kleine bleiche Blüten mit gelbem Herz in Grüppchen
    gruppen = _weich_rauschen(rng, PH, PW, max(2, q), q * 0.2) > 0.6
    n = int(PW * PH / (q * q) * 2.5)
    k = max(1, q // 16)   # Pixel je Bildpunkt der Blüte
    bx, by = rng.integers(0, PW - 4 * k, n), rng.integers(4 * k, PH - 4 * k, n)
    # nur auf blankem Höhlenboden: nicht auf und vor Objekten, Knochen, dem Teleportstein und dem Rückweg
    blank = np.asarray([[z == "u" for z in zeile] for zeile in R], dtype=bool) if R else np.zeros((1, FB), dtype=bool)
    sperre = [(o["x"], o["y"]) for o in karte.get("objekte", [])] + [tuple(p) for p in [karte.get("stein")] if p]
    for ox, oy in sperre:
        blank[max(0, oy - 3):oy + 3, max(0, ox - 2):ox + 3] = False
    for x, y in zip(bx, by):
        if gruppen[y, x] and boden[y, x] and w_gr[y, x] > 0.6 and blank[min(y // q, len(R) - 1), min(x // q, FB - 1)]:
            rgb[y - 3 * k:y, x + k:x + 2 * k] = (90, 112, 74)                      # Stängel
            for ex, ey in ((0, -4), (2, -4), (1, -5), (1, -3)):                    # Blütenblätter
                rgb[y + ey * k:y + (ey + 1) * k, x + ex * k:x + (ex + 1) * k] = (236, 234, 220)
            rgb[y - 4 * k:y - 3 * k, x + k:x + 2 * k] = (236, 200, 96)              # gelbes Herz
    # Hel: Reif auf dem Boden, Eis statt Wasser, Nebel
    reif = (rng.random((PH, PW)) < 0.03) & boden & (w_hel > 0.5)
    rgb[reif] = rgb[reif] * 0.4 + np.asarray((230, 242, 255), dtype="float32") * 0.6
    sprung = np.abs(np.sin(_weich_rauschen(rng, PH, PW, max(2, q // 2), q * 0.1) * 40)) < 0.08
    eisfarbe = np.asarray((92, 132, 168), dtype="float32") + (np.asarray((206, 232, 248), dtype="float32") - (92, 132, 168)) * np.clip(hell * 1.6, 0, 1)[..., None]
    eisfarbe[sprung] = (236, 248, 255)
    rgb[eis] = eisfarbe[eis]
    nebel = np.clip((_weich_rauschen(rng, PH, PW, q * 3, q) - 0.45) * 1.2, 0, 0.26) * w_hel * np.where(wand, 0.35, 1)
    rgb[:] = rgb * (1 - nebel[..., None]) + np.asarray((196, 210, 226), dtype="float32") * nebel[..., None]
    # Hölle: Ufer der Glut mitfärben, Glut als Verlauf, Schwefel, Glutschein ringsum
    nah = np.zeros_like(glut)
    for dy in range(-q // 2, q // 2 + 1, 4):
        for dx in range(-q // 2, q // 2 + 1, 4):
            nah |= np.roll(np.roll(glut, dy, 0), dx, 1)
    glut = glut | (nah & ((a[..., 2] > a[..., 0] + 12) | (a[..., 1] > a[..., 0] + 8)))
    t = np.clip(hell * 2.2, 0, 1)[..., None]
    verlauf = np.where(t < 0.5, np.asarray((110, 18, 8)) + (np.asarray((240, 96, 20)) - np.asarray((110, 18, 8))) * (t * 2),
                       np.asarray((240, 96, 20)) + (np.asarray((255, 220, 110)) - np.asarray((240, 96, 20))) * ((t - 0.5) * 2))
    rgb[glut] = verlauf[glut]
    schwefel = (rng.random((PH, PW)) < 0.012) & boden & ~glut & (w_glut > 0.6)
    rgb[schwefel] = (226, 204, 60)
    schein = np.asarray(Image.fromarray((glut * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(q * 0.9))).astype("float32") / 255
    schein = np.clip(schein * 2.2, 0, 1) * ~glut
    rgb[:] = rgb + schein[..., None] * np.asarray((120, 40, 0), dtype="float32")
    a[..., :3] = np.clip(rgb, 0, 255)
    return Image.fromarray(a.astype("uint8"), "RGBA")


#: Himmel: ab dieser Spalte (Felder) wird der Taghimmel unter den Wolken zur sternklaren Leere, über LEERE_BREIT Felder hinweg
LEERE_AB, LEERE_BREIT = 25, 13


def _weich_rauschen(rng, h, w, zelle, sigma=None):
    """Weiches Rauschen 0 … 1 in h × w Pixeln, Körnung etwa `zelle` Pixel"""
    klein = rng.random((max(2, h // zelle + 2), max(2, w // zelle + 2))).astype("float32")
    gross = Image.fromarray((klein * 255).astype("uint8")).resize(((w // zelle + 2) * zelle, (h // zelle + 2) * zelle), Image.BICUBIC)
    if sigma:
        gross = gross.filter(ImageFilter.GaussianBlur(sigma))
    return np.asarray(gross).astype("float32")[:h, :w] / 255


def himmel_luft(bild, karte, saat=4711):
    """Himmel: Die Felder `T` sind Luft. Gemalt wurde die Karte mit Wolkenboden statt `T` (male_himmel); hier wird die Luft darüber
    gelegt: im Westen der Taghimmel tief unter den Wolken (hellblau, mit Wolkenschleiern), nach Osten die sternklare Leere (ab LEERE_AB).
    Unter jeder Kante liegt die Unterseite der Insel: Wolkenbausch im Westen, Felsgestein im Osten, so schweben die Wege. Die Ränder des
    Landes sind ausgefranst statt eckig. `bild` darf jede Auflösung haben, die ein Vielfaches der Feldzahl ist."""
    R, FB, FH = karte["raster"], karte["breite"], karte["hoehe"]
    a = np.asarray(bild.convert("RGBA")).astype("float32").copy()
    PH, PW = a.shape[:2]
    q = PW // FB
    rng = np.random.default_rng(saat)
    land_feld = np.asarray([[z != "T" for z in zeile] for zeile in R], dtype="uint8") * 255
    weich = np.asarray(Image.fromarray(land_feld).resize((PW, PH), Image.NEAREST).filter(ImageFilter.GaussianBlur(q * 0.32))).astype("float32") / 255
    rand_rauschen = _weich_rauschen(rng, PH, PW, max(2, q // 3), q * 0.08) - 0.5
    land = weich + rand_rauschen * 0.35 > 0.5
    # Wo man stehen kann, ist sicher Land (die Feldmitte samt Rand von einem Viertel Feld)
    kern = np.asarray(Image.fromarray(land_feld).resize((FB * 4, FH * 4), Image.NEAREST).filter(ImageFilter.MinFilter(3)).resize((PW, PH), Image.NEAREST)) > 0
    land |= kern
    # Tag → Nacht je Spalte, leicht gewellt
    xs = (np.arange(PW, dtype="float32") / q)[None, :] + (_weich_rauschen(rng, PH, PW, q * 3, q) - 0.5) * 3
    t = np.clip((xs - LEERE_AB) / LEERE_BREIT, 0, 1)
    t = t * t * (3 - 2 * t)
    # Taghimmel: Blau mit Wolkenschleiern tief unten
    schleier = _weich_rauschen(rng, PH, PW, q * 2, q * 0.6)
    schleier = np.clip((schleier - 0.45) * 2.6, 0, 1)
    tag = np.asarray((122, 170, 232), dtype="float32") * (1 - schleier[..., None]) + np.asarray((236, 242, 255), dtype="float32") * schleier[..., None]
    tag *= (0.92 + _weich_rauschen(rng, PH, PW, q, q * 0.4) * 0.12)[..., None]
    # Nacht: tiefes Indigo mit Nebelschwaden in Violett und Blau
    neb1 = _weich_rauschen(rng, PH, PW, q * 3, q * 1.2)
    neb2 = _weich_rauschen(rng, PH, PW, q * 2, q * 0.8)
    nacht = np.asarray((8, 8, 26), dtype="float32") + np.clip(neb1 - 0.5, 0, 1)[..., None] * np.asarray((90, 40, 120), dtype="float32") \
        + np.clip(neb2 - 0.55, 0, 1)[..., None] * np.asarray((30, 70, 140), dtype="float32")
    # Sterne: viele kleine, einige große mit Kreuzglanz
    sterne = np.zeros((PH, PW), dtype="float32")
    n = int(PW * PH / (q * q) * 3)
    sx, sy = rng.integers(0, PW, n), rng.integers(0, PH, n)
    sterne[sy, sx] = rng.random(n) * 0.7 + 0.3
    gross = rng.random(n) < 0.06
    for gx, gy in zip(sx[gross], sy[gross]):
        for d in range(1, max(2, q // 10) + 1):
            for ex, ey in ((d, 0), (-d, 0), (0, d), (0, -d)):
                if 0 <= gx + ex < PW and 0 <= gy + ey < PH:
                    sterne[gy + ey, gx + ex] = max(sterne[gy + ey, gx + ex], 1 - d / (q / 10 + 1.5))
    sterne = np.asarray(Image.fromarray((sterne * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.4))).astype("float32") / 255 * 1.6
    farbe = rng.random((PH, PW)) < 0.3
    stern_rgb = np.where(farbe[..., None], np.asarray((255, 226, 170), dtype="float32"), np.asarray((220, 232, 255), dtype="float32"))
    nacht = nacht * (1 - np.clip(sterne, 0, 1)[..., None]) + stern_rgb * np.clip(sterne, 0, 1)[..., None]
    luft = tag * (1 - t[..., None]) + nacht * t[..., None]
    # Unterseite der Inseln: Abstand nach unten zur nächsten Landkante
    tiefe = np.full((PH, PW), 10 ** 6, dtype="int32")
    gefunden = np.zeros((PH, PW), dtype=bool)
    D = int(q * 1.1)
    for d in range(1, D + 1):
        unter = np.zeros_like(land)
        unter[d:] = land[:-d]
        neu = unter & ~land & ~gefunden
        tiefe[neu] = d
        gefunden |= neu
    reichweite = q * (0.45 + 0.6 * _weich_rauschen(rng, PH, PW, max(2, q // 4), q * 0.1)) * (0.75 + 0.35 * t)   # Fels hängt tiefer als Wolken
    unten = gefunden & (tiefe <= reichweite)
    f = np.clip(tiefe / np.maximum(reichweite, 1), 0, 1)
    wolke_u = np.asarray((236, 238, 250), dtype="float32") * (1 - f[..., None]) + np.asarray((168, 180, 222), dtype="float32") * f[..., None]
    bausch = _weich_rauschen(rng, PH, PW, max(2, q // 5), q * 0.05)
    wolke_u *= (0.9 + 0.16 * bausch)[..., None]
    schicht = np.sin(np.arange(PH, dtype="float32")[:, None] / max(1.5, q / 9) + _weich_rauschen(rng, PH, PW, q, q * 0.3) * 4) * 0.5 + 0.5
    fels_u = np.asarray((126, 112, 118), dtype="float32") * (1 - f[..., None]) + np.asarray((44, 36, 58), dtype="float32") * f[..., None]
    fels_u *= (0.86 + 0.18 * schicht)[..., None]
    unterseite = wolke_u * (1 - t[..., None]) + fels_u * t[..., None]
    # Weicher Übergang am Ende der Unterseite in die Luft
    blende = np.clip((reichweite - tiefe) / max(2, q * 0.12), 0, 1) * unten
    luft = luft * (1 - blende[..., None]) + unterseite * blende[..., None]
    # Lichtkante oben am Land (Westen weiß, Osten goldener Saum am Stein)
    oben_luft = np.zeros_like(land)
    k = max(1, q // 12)
    oben_luft[k:] = ~land[:-k]
    saum = land & oben_luft
    rgb = a[..., :3]
    saumfarbe = np.asarray((255, 255, 255), dtype="float32") * (1 - t[..., None]) + np.asarray((255, 226, 150), dtype="float32") * t[..., None]
    rgb[saum] = rgb[saum] * 0.4 + saumfarbe[saum] * 0.6
    rgb[~land] = luft[~land]
    a[..., :3] = np.clip(rgb, 0, 255)
    return Image.fromarray(a.astype("uint8"), "RGBA"), land


def male_himmel(region="sky"):
    """Himmel: wie jede Region gemalt, aber mit Wolkenboden statt `T` (sonst stünden dort Wolkenbüsche), dann die Luft darüber"""
    karte = json.load(open(os.path.join(KARTEN, "sky.json"), encoding="utf-8"))
    maler_karte = {**karte, "raster": [z.replace("T", ".") for z in karte["raster"]]}
    bild, oben, rand, stand = male(region, maler_karte, mit_rand=True)
    bild, land = himmel_luft(bild, karte)
    # Im Oberbild nichts über der Luft außer dem, was von Bauten nach Norden ragt; der Randstreifen (Kronen über der Kante) bleibt leer
    rand = Image.new("RGBA", rand.size, (0, 0, 0, 0))
    os.makedirs(ZIEL, exist_ok=True)
    rand.save(os.path.join(ZIEL, f"{region}_rand.png"), optimize=True)
    stand.save(os.path.join(ZIEL, f"{region}_stand.png"), optimize=True)
    for b, name in ((bild.convert("RGB"), f"{region}.png"), (oben, f"{region}_oben.png")):
        b.save(os.path.join(ZIEL, name), optimize=True)
        print(name, b.size, os.path.getsize(os.path.join(ZIEL, name)) // 1024, "KB")
    boden, wasser = male_boden(region, maler_karte)
    himmel_luft(boden, karte)[0].convert("RGB").save(os.path.join(ZIEL, f"{region}_boden.jpg"), quality=86)
    wasser.save(os.path.join(ZIEL, f"{region}_wasser.png"), optimize=True)


def main(region):
    if region == "sky":
        return male_himmel()
    if region == "underworld":   # Unterwelt: eine Höhle aus Basalt mit Styx und Glut (unterwelt_raster.py)
        karte = json.load(open(os.path.join(KARTEN, "underworld.json"), encoding="utf-8"))
        bild, oben, rand, stand = male("caves", karte, mit_rand=True)
        bild, oben, rand = unterwelt_toenen(bild, karte), unterwelt_toenen(oben, karte), unterwelt_toenen(rand, {**karte, "raster": []})
        os.makedirs(ZIEL, exist_ok=True)
        rand.save(os.path.join(ZIEL, f"{region}_rand.png"), optimize=True)
        stand.save(os.path.join(ZIEL, f"{region}_stand.png"), optimize=True)
        for b, name in ((bild.convert("RGB"), f"{region}.png"), (oben, f"{region}_oben.png")):
            b.save(os.path.join(ZIEL, name), optimize=True)
            print(name, b.size, os.path.getsize(os.path.join(ZIEL, name)) // 1024, "KB")
        boden, wasser = male_boden("caves", karte)
        unterwelt_toenen(boden, karte).convert("RGB").save(os.path.join(ZIEL, f"{region}_boden.jpg"), quality=86)
        unterwelt_toenen(wasser, karte, maske=True).save(os.path.join(ZIEL, f"{region}_wasser.png"), optimize=True)
        return
    bild, oben, rand, stand = male(region, mit_rand=True)
    os.makedirs(ZIEL, exist_ok=True)
    rand.save(os.path.join(ZIEL, f"{region}_rand.png"), optimize=True)
    stand.save(os.path.join(ZIEL, f"{region}_stand.png"), optimize=True)
    for b, name in ((bild.convert("RGB"), f"{region}.png"), (oben, f"{region}_oben.png")):
        b.save(os.path.join(ZIEL, name), optimize=True)
        print(name, b.size, os.path.getsize(os.path.join(ZIEL, name)) // 1024, "KB")
    boden, wasser = male_boden(region)
    boden.save(os.path.join(ZIEL, f"{region}_boden.jpg"), quality=86)
    wasser.save(os.path.join(ZIEL, f"{region}_wasser.png"), optimize=True)


def innen_malen():
    alle = json.load(open(os.path.join(KARTEN, "innen.json"), encoding="utf-8"))
    os.makedirs(os.path.join(ZIEL, "innen"), exist_ok=True)
    for kennung, karte in alle.items():
        if not karte.get("innen"):   # Höhle im Berg (gebirge_hoehlen_raster.py): gemalt wie die Region »caves«
            art = karte.get("stimmung", "caves")
            bild, oben = male(art, karte)
            bild.convert("RGB").save(os.path.join(ZIEL, "innen", f"{kennung}.png"), optimize=True)
            oben.save(os.path.join(ZIEL, "innen", f"{kennung}_oben.png"), optimize=True)
            boden, wasser = male_boden(art, karte)
            boden.save(os.path.join(ZIEL, "innen", f"{kennung}_boden.jpg"), quality=86)
            wasser.save(os.path.join(ZIEL, "innen", f"{kennung}_wasser.png"), optimize=True)
            continue
        bild, oben = male_innen(kennung, karte)
        bild.convert("RGB").save(os.path.join(ZIEL, "innen", f"{kennung}.png"), optimize=True)
        oben.save(os.path.join(ZIEL, "innen", f"{kennung}_oben.png"), optimize=True)
        male_boden(kennung, karte)[0].save(os.path.join(ZIEL, "innen", f"{kennung}_boden.jpg"), quality=86)
    print(len(alle), "Innenräume gemalt")


if __name__ == "__main__":
    wahl = sys.argv[1] if len(sys.argv) > 1 else "village"
    if wahl in ("innen", "alle"):
        innen_malen()
    for r in (REGIONEN if wahl == "alle" else [wahl]):
        if r != "innen" and os.path.exists(os.path.join(KARTEN, f"{r}.json")):
            main(r)
