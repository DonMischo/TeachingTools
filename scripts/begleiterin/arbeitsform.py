"""Mitschüler·innen für die Arbeitsform-Bilder im Tafelorganizer: in Lexis Stil.

Nimmt Lexis Ruhe-Bild (begleiterin.png, von zeichne.py) und baut daraus
Figuren: Mädchen mit umgefärbten Zöpfen oder Bob, Jungen mit eigenen
Frisuren (kurz, stachelig, Seitenscheitel, Locken), dazu andere Hautfarben,
Augen, Jacken und mit oder ohne Brille. Die Arbeitsform-Bilder setzt der
Browser daraus zufällig zusammen (frontend/src/app/classroom/page.tsx).

Schreibt frontend/public/begleiterin/mitschueler.png (ein Streifen, 64 × 64
je Figur, Figur 0 = Lexi).
Run: python scripts/begleiterin/arbeitsform.py  (nach zeichne.py)
"""
import math
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, "..", "..", "frontend", "public", "begleiterin")
G = 64


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


# Lexis Farben aus zeichne.py
L = {k: rgb(v) for k, v in {
    "H0": "#ffffff", "H1": "#f4f2ea", "H2": "#d9d5c8", "H3": "#aaa596", "HL": "#6b6676",
    "S1": "#ffe9dc", "S2": "#f7cbb6", "S3": "#e0a48e", "BL": "#f7a1b0",
    "E1": "#33388f", "E2": "#5873e0", "E3": "#9fd0ff", "G0": "#c0506c",
    "N1": "#34447a", "N2": "#232d55", "BW": "#ff9ebd", "BD": "#d9668a", "BH": "#ffd3e2",
    "OL": "#2b2230",
}.items()}
HAAR = {L["H1"], L["H2"], L["H3"], L["HL"]}
SCHLEIFE = {L["BW"], L["BD"], L["BH"]}
HAUT = {L["S1"], L["S2"], L["S3"], L["BL"]}

HAARFARBEN = {
    "braun": ("#8a5a3a", "#6e4429", "#4f2f1c", "#b07a52"),
    "schwarz": ("#3a3f5c", "#2a2e45", "#1c1f30", "#5a6080"),
    "rot": ("#e0894a", "#c06a2e", "#8f4a1c", "#f2b07a"),
    "blond": ("#f2d27a", "#d9b04e", "#a8842e", "#fff0b8"),
    "dunkelbraun": ("#5a3a26", "#43291a", "#2e1c12", "#7a5236"),
}
HAUTTOENE = {
    "hell": ("#ffe9dc", "#f7cbb6", "#e0a48e"),
    "mittel": ("#f0c8a0", "#d9a67c", "#b98258"),
    "dunkel": ("#a8704a", "#8a5636", "#6a3e26"),
}
AUGEN = {
    "gruen": ("#1f6b3a", "#3fae5e", "#a8e8b0"),
    "braun": ("#4a2a14", "#8a5a2a", "#d8b48a"),
    "bernstein": ("#7a3e10", "#d98a2a", "#ffd59a"),
    "grau": ("#3a4450", "#6a7a8c", "#c4d0dc"),
}
JACKEN = {
    "gruen": ("#2f6b4f", "#1f4a36"), "weinrot": ("#7a2f3f", "#561f2c"), "lila": ("#5a3f8f", "#3e2a66"),
    "grau": ("#5a6270", "#3e444f"), "orange": ("#c2602a", "#8f421a"), "blau": ("#2f5f9f", "#1f4070"),
}
SCHLEIFEN = {
    "gelb": ("#ffd25a", "#d9a12a", "#fff0b0"), "mint": ("#7fe0c0", "#3fae8e", "#c8f7e8"),
    "himmel": ("#8fd0ff", "#4f9fd9", "#d4ecff"),
}


def umfaerben(px, w, h, tausch):
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in tausch:
                px[x, y] = tausch[(r, g, b)] + (a,)


def tausch_basis(f):
    t = {}
    s1, s2, s3 = (rgb(c) for c in HAUTTOENE[f["haut"]])
    t.update({L["S1"]: s1, L["S2"]: s2, L["S3"]: s3})
    e1, e2, e3 = (rgb(c) for c in AUGEN[f["augen"]])
    t.update({L["E1"]: e1, L["E2"]: e2, L["E3"]: e3})
    n1, n2 = (rgb(c) for c in JACKEN[f["jacke"]])
    t.update({L["N1"]: n1, L["N2"]: n2})
    # ohne Brille: Gestell wird Haut; sonst Gestell in eigener Farbe
    t[L["G0"]] = s1 if not f.get("brille", True) else rgb(f.get("gestell", "#3a3a48"))
    return t


# ── Frisuren: True = Haar an (x, y) ───────────────────────────────────────

def in_ellipse(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def kurz(x, y):
    if not in_ellipse(x, y, 32, 24, 19.5, 18):
        return False
    if 18 <= x <= 46:
        return y < 20 + (1 if x % 5 == 0 else 0)          # gerader Pony
    return y < 31                                           # Koteletten


def stachelig(x, y):
    # Spitzen oben: ungleich hoch und nach rechts gekämmt
    for sx, spitze in ((16, 7), (23, 3), (30, 1), (37, 2), (44, 5), (49, 9)):
        versatz = x - sx - (12 - y) * 0.45
        if spitze <= y < 12 and abs(versatz) <= (y - spitze) * 0.55 + 0.5:
            return True
    if not in_ellipse(x, y, 32, 24, 19.5, 17):
        return False
    if 18 <= x <= 46:
        return y < 19 + (2 if x % 4 < 2 else 0)            # zackiger Pony
    return y < 29


def seitenscheitel(x, y):
    if not in_ellipse(x, y, 32, 24, 20, 18.5):
        return False
    if 18 <= x <= 46:
        return y < 27 - (x - 18) * 0.3                     # langer Pony links, kurz rechts
    return y < 32 if x < 18 else y < 29


def locken(x, y):
    winkel = math.atan2(y - 23, x - 32)
    r = 1 + 0.07 * math.sin(winkel * 9)
    if not in_ellipse(x, y, 32, 23, 22 * r, 19.5 * r):
        return False
    if 19 <= x <= 45:
        return y < 21 + (2 if (x // 3) % 2 else 0)         # Lockenpony
    return y < 34


def bob(x, y):
    if not in_ellipse(x, y, 32, 28, 21.5, 24):
        return False
    if 19 <= x <= 45:
        return y < 22                                       # gerader Pony
    return y < 43                                           # glatte Seiten bis zum Kinn


FRISUREN = {"kurz": kurz, "stachelig": stachelig, "seitenscheitel": seitenscheitel, "locken": locken, "bob": bob}


def gesicht(x, y):
    return in_ellipse(x, y, 32, 33, 15.5, 13.5)


def neue_frisur(lexi, f):
    """Lexis Gesicht und Körper, Zöpfe und Schleifen weg, neue Frisur drauf."""
    bild = lexi.copy()
    px = bild.load()
    haare = FRISUREN[f["frisur"]]
    h1, h2, h3, glanz = (rgb(c) for c in HAARFARBEN[f["haar"]])
    s1 = rgb(HAUTTOENE[f["haut"]][0])
    for y in range(G):
        for x in range(G):
            r, g, b, a = px[x, y]
            farbe = (r, g, b)
            alt_haar = a and (farbe in HAAR or farbe in SCHLEIFE or farbe == (255, 255, 255) and not gesicht(x, y))
            if y >= 46:
                # Körper bleibt, Zopfenden und ihr Rand verschwinden
                if a and (farbe in HAAR or (farbe == L["OL"] and (x < 18 or x > 46) and y < 59)
                          or (farbe == (255, 255, 255) and (x < 18 or x > 46))):
                    px[x, y] = (0, 0, 0, 0)
                continue
            if haare(x, y):
                px[x, y] = h1 + (255,)
            elif gesicht(x, y):
                if alt_haar or not a or farbe == L["OL"] and y < 30:
                    px[x, y] = L["S1"] + (255,)
            else:
                ohr = (14 <= x <= 16 or 48 <= x <= 50) and 29 <= y <= 36
                hals = 26 <= x <= 38 and y >= 40
                if ohr or hals:
                    px[x, y] = L["S2"] + (255,) if (x in (14, 50) or y in (29, 36)) else L["S1"] + (255,)
                elif a and farbe not in HAUT:
                    px[x, y] = (0, 0, 0, 0)
    # Schattierung: Haarpixel am Rand dunkler, Glanzbogen oben links, Strähnen im Pony
    maske = [[px[x, y][:3] == h1 and px[x, y][3] for x in range(G)] for y in range(G)]
    for y in range(G):
        for x in range(G):
            if not maske[y][x]:
                continue
            rand = any(not (0 <= x + dx < G and 0 <= y + dy < G and maske[y + dy][x + dx])
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if rand and y > 12:
                px[x, y] = h2 + (255,)
            elif (x - 22) ** 2 + (y - 12) ** 2 < 9 and (x + y) % 2 == 0:
                px[x, y] = glanz + (255,)
            elif 18 <= x <= 46 and y > 14 and x % 6 == 0:
                px[x, y] = h3 + (255,)
    # Umriss um alles, was nicht durchsichtig ist (nur Kopf; der Körper hat seinen)
    voll = [[px[x, y][3] > 0 for x in range(G)] for y in range(G)]
    for y in range(0, 47):
        for x in range(G):
            if voll[y][x]:
                continue
            if any(0 <= x + dx < G and 0 <= y + dy < G and voll[y + dy][x + dx]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = L["OL"] + (255,)
    # Hautfarbe auch für die neu gesetzte Haut
    umfaerben(px, G, G, {L["S1"]: s1})
    return bild


def zoepfe(lexi, f):
    """Mädchen mit Lexis Zöpfen, aber eigener Haar- und Schleifenfarbe."""
    bild = lexi.copy()
    h1, h2, h3, _ = (rgb(c) for c in HAARFARBEN[f["haar"]])
    bw, bd, bh = (rgb(c) for c in SCHLEIFEN[f["schleife"]])
    umfaerben(bild.load(), G, G, {L["H1"]: h1, L["H2"]: h2, L["H3"]: h3, L["BW"]: bw, L["BD"]: bd, L["BH"]: bh})
    return bild


FIGUREN = [
    # Mädchen
    dict(art="zoepfe", haar="braun", schleife="gelb", haut="hell", augen="gruen", jacke="gruen", gestell="#3a3a48"),
    dict(art="zoepfe", haar="schwarz", schleife="mint", haut="mittel", augen="bernstein", jacke="weinrot", gestell="#c0506c"),
    dict(art="neu", frisur="bob", haar="rot", haut="hell", augen="braun", jacke="lila", brille=False),
    dict(art="neu", frisur="bob", haar="dunkelbraun", haut="dunkel", augen="braun", jacke="orange", gestell="#e0b24a"),
    # Jungen
    dict(art="neu", frisur="kurz", haar="braun", haut="mittel", augen="gruen", jacke="grau", brille=False),
    dict(art="neu", frisur="stachelig", haar="blond", haut="hell", augen="grau", jacke="blau", brille=False),
    dict(art="neu", frisur="seitenscheitel", haar="schwarz", haut="hell", augen="braun", jacke="weinrot", gestell="#2b2230"),
    dict(art="neu", frisur="locken", haar="dunkelbraun", haut="dunkel", augen="braun", jacke="gruen", brille=False),
    dict(art="neu", frisur="kurz", haar="rot", haut="hell", augen="gruen", jacke="orange", gestell="#3a3a48"),
    dict(art="neu", frisur="stachelig", haar="schwarz", haut="mittel", augen="bernstein", jacke="lila", brille=False),
]


def main():
    sheet = Image.open(os.path.join(PUBLIC, "begleiterin.png")).convert("RGBA")
    lexi = sheet.crop((0, 0, G, G))
    figuren = [lexi]
    for f in FIGUREN:
        bild = zoepfe(lexi, f) if f["art"] == "zoepfe" else neue_frisur(lexi, f)
        umfaerben(bild.load(), G, G, tausch_basis({"brille": True, **f}))
        figuren.append(bild)
    aus = Image.new("RGBA", (G * len(figuren), G))
    for i, bild in enumerate(figuren):
        aus.alpha_composite(bild, (i * G, 0))
    aus.save(os.path.join(PUBLIC, "mitschueler.png"))
    print(f"mitschueler.png: {len(figuren)} Figuren")


if __name__ == "__main__":
    main()
