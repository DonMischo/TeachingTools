"""Bergwerk für »Höhlen und Minen«: Kacheln und kleine Dinge, die das Tileset »Zelda-like« nicht hat (16 px je Feld, wie bauten.py).

  gleis(o, w, n, s)  Grubengleis auf einem Feld: Holzschwellen und zwei Schienen zu jedem Nachbarfeld mit Gleis (Ost, West, Nord, Süd)
  lore               Förderwagen mit Erz von der Seite (steht auf einem Gleis in Ost-West-Richtung)
  grubenlampe        Holzpfosten mit Querholz, daran eine warm leuchtende Grubenlampe
  erzhaufen          Haufen Gestein mit Erzbrocken und ein paar glitzernden Kristallen

Die 3D-Ansicht setzt dafür die Modelle der Tropfsteinhöhle des TaskCrawlers (components/bestiarium/drei/szene.ts).
"""
from PIL import Image, ImageDraw

HOLZ = ("#3a2418", "#6a4428", "#8a5c34", "#a87848")   # Fuge, dunkel, Grundton, Licht
EISEN = ("#1e2028", "#3c404c", "#7a7e8c", "#b4b8c4")  # Schatten, dunkel, Grundton, Glanz
ERZ = ("#2e2a30", "#4e4850", "#6c6470", "#8e8690")
GOLD = ("#8a6418", "#d8a830", "#ffe27a")
KRISTALL = ("#3a9ab0", "#6fd8f0", "#d8f8ff")


def gleis(o, w, n, s):
    """Gleisstück (16 × 16): Schwellen quer zur Fahrt, Schienen von der Mitte zu jeder verbundenen Seite. Ohne Nachbarn: kurzer Prellbock."""
    bild = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    waag, senk = o or w, n or s
    if not waag and not senk:
        waag = True
    # Schwellen: Holz mit dunkler Unterkante, je vier Pixel eine
    if waag:
        x0, x1 = (0 if w else 5), (15 if o else 10)
        for x in range(x0 + 1, x1 + 1, 4):
            d.rectangle((x, 3, x + 1, 12), fill=HOLZ[2], outline=None)
            d.line((x, 12, x + 1, 12), fill=HOLZ[0])
            d.point((x, 4), fill=HOLZ[3])
    if senk:
        y0, y1 = (0 if n else 5), (15 if s else 10)
        for y in range(y0 + 1, y1 + 1, 4):
            d.rectangle((3, y, 12, y + 1), fill=HOLZ[2])
            d.line((3, y + 1, 12, y + 1), fill=HOLZ[1])
            d.point((4, y), fill=HOLZ[3])
    # Schienen: dunkler Schatten, darauf der helle Kopf
    if waag:
        x0, x1 = (0 if w else 4), (15 if o else 11)
        for y in (5, 10):
            d.line((x0, y + 1, x1, y + 1), fill=EISEN[0])
            d.line((x0, y, x1, y), fill=EISEN[2])
        for x in range(x0, x1 + 1, 3):
            d.point((x, 5), fill=EISEN[3])
            d.point((x + 1, 10), fill=EISEN[3])
    if senk:
        y0, y1 = (0 if n else 4), (15 if s else 11)
        for x in (5, 10):
            d.line((x + 1, y0, x + 1, y1), fill=EISEN[0])
            d.line((x, y0, x, y1), fill=EISEN[2])
        for y in range(y0, y1 + 1, 3):
            d.point((5, y), fill=EISEN[3])
            d.point((10, y + 1), fill=EISEN[3])
    if not (o or w or n or s):   # Prellbock
        d.rectangle((3, 3, 12, 5), fill=HOLZ[1], outline=HOLZ[0])
    return bild


def lore(rnd=None):
    """Förderwagen (Hunt) von der Seite: Eisenkasten mit Nieten, beladen mit Gestein und Erz, zwei kleine Räder."""
    bild = Image.new("RGBA", (16, 18), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    # Ladung
    for x, y, f in ((3, 4, ERZ[1]), (6, 3, ERZ[2]), (9, 3, ERZ[1]), (11, 4, ERZ[2]), (5, 5, ERZ[3]), (8, 5, ERZ[2])):
        d.ellipse((x - 2, y - 1, x + 2, y + 2), fill=f, outline=ERZ[0])
    for x, y in ((6, 3), (10, 4)):
        d.point((x, y), fill=GOLD[2])
        d.point((x + 1, y + 1), fill=GOLD[1])
    # Kasten: oben breiter als unten
    d.polygon([(1, 6), (14, 6), (13, 13), (2, 13)], fill=EISEN[2], outline=EISEN[0])
    d.line((2, 7, 13, 7), fill=EISEN[3])
    d.line((3, 12, 12, 12), fill=EISEN[1])
    d.line((7, 7, 7, 12), fill=EISEN[1])
    d.line((8, 7, 8, 12), fill=EISEN[3])
    for x in (3, 12):
        d.point((x, 9), fill=EISEN[0])
        d.point((x, 11), fill=EISEN[0])
    # Räder
    for cx in (4, 11):
        d.ellipse((cx - 2, 12, cx + 2, 16), fill=EISEN[1], outline=EISEN[0])
        d.point((cx, 14), fill=EISEN[3])
    return bild


def grubenlampe(rnd=None):
    """Grubenlampe an einem Holzpfosten: Pfosten mit Querholz, darunter die Lampe mit warmem Schein."""
    bild = Image.new("RGBA", (16, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    # Schein
    d.ellipse((2, 6, 15, 19), fill=(255, 200, 110, 46))
    d.ellipse((4, 8, 13, 17), fill=(255, 214, 130, 70))
    # Pfosten und Querholz
    d.rectangle((3, 3, 5, 31), fill=HOLZ[2], outline=HOLZ[0])
    d.line((4, 4, 4, 30), fill=HOLZ[3])
    d.rectangle((3, 3, 12, 5), fill=HOLZ[2], outline=HOLZ[0])
    d.line((4, 4, 11, 4), fill=HOLZ[3])
    d.line((7, 6, 10, 9), fill=HOLZ[0])   # Strebe
    # Lampe am Haken
    d.line((10, 6, 10, 8), fill=EISEN[1])
    d.rectangle((8, 9, 12, 14), fill="#ffd86a", outline=EISEN[0])
    d.rectangle((9, 10, 11, 12), fill="#fff6c0")
    d.line((8, 9, 12, 9), fill=EISEN[1])
    d.line((9, 15, 11, 15), fill=EISEN[1])
    # Fuß: zwei Keile
    d.polygon([(1, 31), (3, 27), (3, 31)], fill=HOLZ[1], outline=HOLZ[0])
    d.polygon([(7, 31), (5, 27), (5, 31)], fill=HOLZ[1], outline=HOLZ[0])
    return bild


def erzhaufen(rnd=None):
    """Haufen aus Gestein und Erz mit Goldadern und zwei Kristallen."""
    bild = Image.new("RGBA", (16, 14), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    d.pieslice((0, 2, 15, 22), 180, 360, fill=ERZ[1], outline=ERZ[0])
    for x, y, r, f in ((4, 8, 3, ERZ[2]), (9, 6, 3, ERZ[3]), (12, 9, 2, ERZ[2]), (6, 10, 2, ERZ[3]), (10, 10, 2, ERZ[1])):
        d.ellipse((x - r, y - r, x + r, y + r), fill=f, outline=ERZ[0])
    for x, y in ((5, 7), (9, 5), (11, 9), (7, 10)):
        d.point((x, y), fill=GOLD[2])
        d.point((x + 1, y), fill=GOLD[1])
    # Kristalle
    d.polygon([(12, 6), (13, 1), (14, 6)], fill=KRISTALL[1], outline=KRISTALL[0])
    d.point((13, 3), fill=KRISTALL[2])
    d.polygon([(2, 9), (2, 4), (4, 8)], fill=KRISTALL[1], outline=KRISTALL[0])
    return bild


# Kleine Dinge: Art → Breite in Feldern (ein Feld tief; sie versperren ihr Feld), wie bauten.KLEIN
KLEIN = {"lore": 1, "grubenlampe": 1, "erzhaufen": 1}
KLEIN_BAUER = {"lore": lore, "grubenlampe": grubenlampe, "erzhaufen": erzhaufen}
