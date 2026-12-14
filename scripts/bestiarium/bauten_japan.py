"""Japanische Bauten als Pixelbilder (16 px je Feld, wie bauten.py): Minka (Bauernhaus), Schrein, Teehaus, Pagode, dazu die kleinen Stücke
Torii und Steinlaterne. Maße in Feldern; das Bild steht mit der Unterkante auf der Vorderkante des Grundrisses (wie bauten.bau).

    minka(breite, rnd, dach="schiefer"|"stroh") · schrein(breite, rnd) · teehaus(breite, rnd) · pagode(breite, rnd)
    torii(rnd) · steinlaterne(rnd)
"""
from PIL import Image, ImageDraw

T = 16
UMRISS = "#1c1d26"
HOLZ = ("#2e1e18", "#5a3a28", "#8a5e3e", "#b08458")
ROT = ("#7a1e1a", "#b8302a", "#e0584a")
KALK = ("#c8bfa8", "#efe8d4", "#fbf6e8")          # Lehmputz, hell
PAPIER = ("#d8d2bc", "#f4efdc", "#ffffff")        # Shoji
STEIN = ("#5c5e6a", "#8e909c", "#b4b6c0", "#d6d8de")
ZIEGEL = {  # dunkel, Grundton, Licht
    "schiefer": ("#22262f", "#3c4252", "#6a7288"),
    "blau": ("#1d2a44", "#34507c", "#5f84b4"),
    "stroh": ("#6a4c1c", "#a9802f", "#d9b458"),
}


def _dach(d, x0, x1, y_trauf, hoehe, ueber, farbe, schwung=4):
    """Walmdach mit Überstand und leicht aufgebogenen Ecken: Trapez, Ziegelreihen, Firstkante."""
    dkl, mid, hell = ZIEGEL[farbe]
    oben = y_trauf - hoehe
    inset = max(6, (x1 - x0) // 5)
    pts = [(x0 - ueber, y_trauf + 2), (x0 - ueber - 1, y_trauf - schwung), (x0 + inset, oben), (x1 - inset, oben),
           (x1 + ueber + 1, y_trauf - schwung), (x1 + ueber, y_trauf + 2)]
    d.polygon(pts, fill=mid, outline=UMRISS)
    for y in range(oben + 3, y_trauf, 4):          # Ziegelreihen
        t = (y - oben) / max(1, hoehe)
        xa = x0 + inset - (inset + ueber) * t
        xb = x1 - inset + (inset + ueber) * t
        d.line((xa + 1, y, xb - 1, y), fill=dkl)
        for x in range(int(xa) + 2 + (2 if (y // 4) % 2 else 0), int(xb) - 1, 4):
            d.point((x, y - 1), fill=hell)
    d.line((x0 + inset, oben, x1 - inset, oben), fill=hell)
    d.line((x0 - ueber, y_trauf + 2, x1 + ueber, y_trauf + 2), fill=dkl)
    d.line((x0 - ueber, y_trauf + 3, x1 + ueber, y_trauf + 3), fill=UMRISS)
    # Firstziegel (Onigawara) an den Enden
    for x in (x0 + inset - 1, x1 - inset):
        d.rectangle((x, oben - 3, x + 1, oben), fill=dkl)


def _shoji(d, x, y, w, h):
    d.rectangle((x, y, x + w, y + h), fill=PAPIER[1], outline=HOLZ[1])
    for gx in range(x + 4, x + w, 4):
        d.line((gx, y + 1, gx, y + h - 1), fill=HOLZ[2])
    for gy in range(y + 4, y + h, 5):
        d.line((x + 1, gy, x + w - 1, gy), fill=HOLZ[2])


def minka(breite, rnd, dach="schiefer"):
    """Bauernhaus: Lehmwand mit dunklen Pfosten, Schiebetüren aus Papier, Veranda, breites Walmdach (Ziegel oder Reet)."""
    W = breite * T
    wand = 2 * T - 4
    dachh = 30 if dach == "stroh" else 26
    ueber = 7
    H = wand + dachh + 10
    bild = Image.new("RGBA", (W + 2 * ueber + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = ueber + 2, ueber + 2 + W, H - 1
    top = boden - wand
    sockel = 5
    # Sockel aus Stein, Veranda (Engawa) aus Holz
    d.rectangle((x0, boden - sockel, x1, boden), fill=STEIN[1], outline=STEIN[0])
    d.rectangle((x0 - 2, boden - sockel - 2, x1 + 2, boden - sockel), fill=HOLZ[2], outline=HOLZ[0])
    y0, y1 = top, boden - sockel - 2
    d.rectangle((x0, y0, x1, y1), fill=KALK[1])
    # Pfosten und Querbalken
    n = max(2, breite)
    for i in range(n + 1):
        px = x0 + int(i * W / n)
        d.rectangle((px - 1, y0, px + 1, y1), fill=HOLZ[1])
        d.line((px - 1, y0, px - 1, y1), fill=HOLZ[3])
    d.rectangle((x0 - 1, y0, x1 + 1, y0 + 2), fill=HOLZ[1], outline=HOLZ[0])
    # Felder: abwechselnd Papiertüren und Lehmwand mit Kreuzstreben
    for i in range(n):
        ax, bx = x0 + int(i * W / n) + 3, x0 + int((i + 1) * W / n) - 3
        if (i + (breite // 2)) % 2 == 0 or i == n // 2:
            _shoji(d, ax, y0 + 5, bx - ax, y1 - y0 - 6)
        else:
            d.rectangle((ax, y0 + 4, bx, y1 - 1), fill=KALK[2])
            d.line((ax, y0 + 4, bx, y1 - 1), fill=HOLZ[3])
            d.line((ax, y1 - 1, bx, y0 + 4), fill=HOLZ[3])
    _dach(d, x0, x1, top, dachh, ueber, dach)
    # Rauchabzug (kleines Giebeldach auf dem First) beim Reetdach
    if dach == "stroh":
        cx = x0 + W // 2
        d.polygon([(cx - 8, top - dachh + 3), (cx, top - dachh - 7), (cx + 8, top - dachh + 3)], fill=ZIEGEL["stroh"][2], outline=UMRISS)
    # ein paar Laternen oder Wäsche an der Traufe
    if rnd.random() < 0.6:
        lx = x0 + rnd.randint(8, W - 10)
        d.line((lx, top + 3, lx, top + 5), fill=HOLZ[0])
        d.rectangle((lx - 1, top + 5, lx + 1, top + 8), fill=rnd.choice(["#e0584a", "#f0b838"]))   # kleine Papierlaterne
    return bild


def teehaus(breite, rnd):
    """Teehaus: offener Holzpavillon auf Pfählen, Tatami-Boden, Reetdach, rote Laterne."""
    W = breite * T
    wand = T + 6
    dachh = 28
    ueber = 8
    H = wand + dachh + 12
    bild = Image.new("RGBA", (W + 2 * ueber + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = ueber + 2, ueber + 2 + W, H - 1
    top = boden - wand - 4
    for px in range(x0 + 3, x1, 10):                      # Pfähle
        d.rectangle((px, boden - 6, px + 2, boden), fill=HOLZ[1], outline=HOLZ[0])
    d.rectangle((x0, boden - 9, x1, boden - 6), fill=HOLZ[2], outline=HOLZ[0])    # Boden
    d.rectangle((x0 + 2, boden - wand, x1 - 2, boden - 10), fill="#d8c88a")        # Innenraum (Tatami)
    for gx in range(x0 + 6, x1 - 2, 12):
        d.line((gx, boden - wand, gx, boden - 10), fill="#b8a868")
    for px in (x0 + 1, x1 - 3, x0 + W // 2 - 1):          # Pfosten
        d.rectangle((px, top, px + 2, boden - 9), fill=HOLZ[1], outline=HOLZ[0])
    d.rectangle((x0 + 5, boden - wand + 6, x0 + 13, boden - 11), fill=HOLZ[2])   # niedriger Tisch
    d.ellipse((x0 + 7, boden - wand + 3, x0 + 11, boden - wand + 6), fill="#f4efdc")
    _dach(d, x0, x1, top + 4, dachh, ueber, "stroh")
    lx = x1 - 5
    d.line((lx, top + 6, lx, top + 8), fill=HOLZ[0])
    d.rectangle((lx - 1, top + 8, lx + 1, top + 11), fill="#e0584a")
    return bild


def schrein(breite, rnd):
    """Schreinhalle: Steinsockel mit Treppe, rote Pfosten, weiße Wand, schwarzes Ziegeldach mit geschwungenen Ecken, Seil mit Papierstreifen."""
    W = breite * T
    wand = 2 * T - 2
    dachh = 30
    ueber = 9
    H = wand + dachh + 22
    bild = Image.new("RGBA", (W + 2 * ueber + 4, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    x0, x1, boden = ueber + 2, ueber + 2 + W, H - 1
    sockel = 9
    d.rectangle((x0 - 2, boden - sockel, x1 + 2, boden), fill=STEIN[2], outline=STEIN[0])
    for s in range(3):                                     # Treppe
        tx = x0 + W // 2 - 14 - s * 2
        d.rectangle((tx, boden - sockel + s * 3, tx + 28 + s * 4, boden - sockel + s * 3 + 3), fill=STEIN[3 - (s % 2)], outline=STEIN[0])
    y1 = boden - sockel
    top = y1 - wand
    d.rectangle((x0, top, x1, y1), fill=KALK[2])
    n = max(3, breite)
    for i in range(n + 1):                                 # rote Pfosten
        px = x0 + int(i * W / n)
        d.rectangle((px - 2, top, px + 2, y1), fill=ROT[1], outline=ROT[0])
        d.line((px - 1, top, px - 1, y1), fill=ROT[2])
    d.rectangle((x0 - 2, top, x1 + 2, top + 4), fill=ROT[1], outline=ROT[0])
    d.rectangle((x0 - 2, top + 8, x1 + 2, top + 10), fill=ROT[0])
    tw = W // n                                            # dunkler Eingang mit Gitter
    ex = x0 + (n // 2) * tw
    d.rectangle((ex + 3, top + 12, ex + tw - 3, y1), fill="#2a1a1a", outline=HOLZ[0])
    for gx in range(ex + 6, ex + tw - 3, 4):
        d.line((gx, top + 13, gx, y1), fill=HOLZ[1])
    _dach(d, x0, x1, top, dachh, ueber, "schiefer", schwung=6)
    # Shimenawa: Seil über dem Eingang mit Papierstreifen
    d.line((ex + 2, top + 14, ex + tw - 2, top + 14), fill="#e8d8a0", width=2)
    for zx in range(ex + 5, ex + tw - 3, 6):
        d.polygon([(zx, top + 15), (zx + 3, top + 15), (zx + 2, top + 20), (zx + 1, top + 18)], fill="#fbf6e8", outline="#a8a090")
    return bild


def pagode(breite, rnd, dach="schiefer"):
    """Fünfstöckige Pagode: Jedes Stockwerk schmaler, rote Pfosten, weit ausladende Dächer mit Hornenden, Spitze mit Ringen."""
    W = breite * T
    etagen = 5
    hoeh = 22
    H = etagen * hoeh + 34
    ueber = 8
    bild = Image.new("RGBA", (W + 2 * ueber + 8, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(bild)
    mitte = (W + 2 * ueber + 8) // 2
    boden = H - 1
    d.rectangle((mitte - W // 2 - 4, boden - 5, mitte + W // 2 + 4, boden), fill=STEIN[2], outline=STEIN[0])
    y = boden - 5
    for e in range(etagen):
        w = int(W * (1 - 0.13 * e))
        x0, x1 = mitte - w // 2, mitte + w // 2
        wy0 = y - (hoeh - 10)
        d.rectangle((x0 + 2, wy0, x1 - 2, y), fill=KALK[2], outline=HOLZ[0])
        for px in (x0 + 2, mitte - 1, x1 - 4):
            d.rectangle((px, wy0, px + 2, y), fill=ROT[1], outline=ROT[0])
        d.rectangle((mitte - 4, wy0 + 3, mitte + 3, y - 2), fill="#2a1a1a")
        _dach(d, x0, x1, wy0, 10, ueber - e, dach, schwung=4)
        y = wy0 - 8
    d.line((mitte, y + 2, mitte, y - 18), fill=STEIN[1], width=2)                      # Spitze (Sōrin)
    for ry in range(y - 4, y - 18, -4):
        d.ellipse((mitte - 4, ry - 1, mitte + 4, ry + 1), fill="#e8c850", outline=UMRISS)
    d.ellipse((mitte - 2, y - 22, mitte + 2, y - 18), fill="#f0d060", outline=UMRISS)
    return bild


def torii(rnd=None):
    """Torii: zwei rote Pfosten, oben gebogener Querbalken mit schwarzer Kappe und zweiter Balken darunter."""
    b = Image.new("RGBA", (48, 58), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    for px in (7, 37):
        d.rectangle((px, 14, px + 4, 57), fill=ROT[1], outline=ROT[0])
        d.line((px + 1, 14, px + 1, 57), fill=ROT[2])
        d.rectangle((px - 1, 53, px + 5, 57), fill=HOLZ[0])
    d.rectangle((9, 24, 38, 27), fill=ROT[1], outline=ROT[0])
    d.polygon([(0, 14), (3, 9), (45, 9), (48, 14), (45, 17), (3, 17)], fill=ROT[1], outline=ROT[0])
    d.polygon([(0, 11), (3, 6), (45, 6), (48, 11), (45, 13), (3, 13)], fill="#22262f", outline=UMRISS)
    d.rectangle((21, 17, 27, 24), fill="#22262f", outline=UMRISS)
    return b


def steinlaterne(rnd=None):
    """Steinlaterne (Tōrō): Sockel, Schaft, Lichtkammer mit Glut, Hut mit Knauf."""
    b = Image.new("RGBA", (16, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    d.rectangle((3, 31, 12, 35), fill=STEIN[2], outline=STEIN[0])
    d.rectangle((6, 21, 9, 31), fill=STEIN[1], outline=STEIN[0])
    d.rectangle((2, 18, 13, 21), fill=STEIN[2], outline=STEIN[0])
    d.rectangle((4, 11, 11, 18), fill="#ffd86a", outline=STEIN[0])
    d.rectangle((6, 13, 9, 16), fill="#fff6c0")
    d.polygon([(0, 11), (3, 6), (12, 6), (15, 11)], fill=STEIN[1], outline=STEIN[0])
    d.rectangle((6, 3, 9, 6), fill=STEIN[2], outline=STEIN[0])
    d.point((7, 2), fill=STEIN[3])
    return b


GEBAEUDE = {"minka": minka, "schrein": schrein, "teehaus": teehaus, "pagode": pagode}
KLEIN = {"torii": 3, "steinlaterne": 1}
KLEIN_BAUER = {"torii": torii, "steinlaterne": steinlaterne}
