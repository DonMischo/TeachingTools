"""Illustrierte Lexi: KI-Bögen (4 × 4 Bilder, 1024 × 1024) -> saubere Animationen.

Eingabe: scripts/begleiterin/illustriert/<name>.webp, je Bogen eine Animation in
Leserichtung, weißer oder farbiger (z. B. oranger) Hintergrund, Rasterlinien, oben links
in jeder Zelle ein Nummernschild (»3/16«). Ein Ablauf kann einen anderen Bogen als
Quelle nehmen (»quelle«), etwa denselben Bogen noch einmal auf Orange.
Ein Bogen kann mehrere Animationen tragen (»teile«: Name → Takte), etwa die Gefühle (je
Zeile eins) oder Ruhe und Schlafen aus Bildern des Umschauens.

Ungleiches Raster (Gefühle: erste Spalte breiter, Linien nicht auf 256/512/768): die
Zellen kommen aus den hellen Trennlinien (raster). Statt Nummernschild oben links trägt
jede Zelle oben rechts ein Abzeichen (»1/4«) und die erste Spalte oben links ein Etikett
mit dem Gefühl; beide werden mit der Grundfarbe übermalt (aufkleber_weg), die Figur
daneben (Schleife, Haar, Funken) bleibt. Dann wird die Figur waagerecht mittig auf eine
normale Zelle gesetzt (mittig).

Farbiger Hintergrund (sicherer als Weiß, denn im Bild ist nichts orange): statt der
Schritte 4–6 ein Farbschlüssel. Nah an der Grundfarbe: durchsichtig (auch in Lücken
im Haar). Nur am Rand (wenige px vom Grund) wird gemischt: Deckkraft aus der Lage
zwischen Grundfarbe und Figurfarbe daneben. Danach der Abglanz: im Saum am Grund nimmt
jedes Pixel die Farbe der Figur gleich daneben an (Helligkeit bleibt), sonst haben die
äußeren Strähnen einen orangen Schimmer.
Gibt es denselben Bogen auf Weiß (»vorlage«), zeigt er, wo Haar und wo Bluse ist:
was dort im orangen Bild warm getönt ist (Abglanz zwischen Zopf und Gesicht, auf der
weißen Bluse und den Buchseiten), bekommt den Ton der Vorlage und behält seine
Helligkeit.
Danach, mit und ohne Vorlage: orange beleuchtete Strähnen neben dem Gesicht, oberhalb der
Schultern und am Haar, bekommen den Haarton daneben (haar_ohne_vorlage); übriges
Leuchtorange (Abglanz an der Schulter) die Farbe der Figur daneben (orange_weg).
Hände bleiben dabei, wie sie sind (haende): die orange Fassung zeichnet sie etwas anders als
die Vorlage, sonst bekämen sie Flecken in Haar- oder Blusenfarbe, die von Bild zu Bild
flackern; nur oranger Abglanz auf ihnen wird zu Hautton (haut_angleichen). Kleine, von der
Figur getrennte Teile (Funken, Herz, Tropfen) behalten im Saum ihre Farbe.

Schritte je Zelle:
1. Rasterlinien weg: nur das Innere der Zelle (2 px Rand ab).
2. Nummernschild weg: dunkles Schild oben links finden und weiß übermalen.
3. Farben angleichen: je Farbkanal die Verteilung der Haar- und der Blazerpixel auf
   die des Bezugsbildes (REFERENZ) bringen, damit beide in allen Bildern gleich aussehen.
   Brille: in den meisten Bildern fehlt der obere Rahmen. Er wird aus dem Bild mit
   vollständiger Brille (BRILLE_BILD) übernommen: dessen Brille wird auf die Brille des
   Bildes gelegt (Drehen und Verschieben) und die Oberkante dort nachgezogen.
4. Hintergrund durchsichtig: Flutfüllung vom Zellrand über fast weiße Pixel (das Hemd
   und Lichter im Haar bleiben, sie hängen nicht mit dem Rand zusammen).
5. Weiße Lücken im Haar: eingeschlossene, rein weiße Flecken, um die fast nur Haar
   liegt (Hintergrund zwischen Strähnen, in der Ahoge-Schlaufe), auch durchsichtig.
   Zweiter Durchgang über die Kerne der weißen Flächen (3 × 3 ganz weiß), nur an zwei
   Stellen: neben dem Hals (zwischen Haar, Hals und Kragen) und als schmaler Schlitz
   am Außenrand der Zöpfe (hinter der äußersten Strähne, so hell wie der Hintergrund).
   Weiße Streifen im Inneren der Zöpfe und am Scheitel sind Glanz und bleiben.
6. Kante säubern: der Ring am Hintergrund wird halb durchsichtig und vom Weiß befreit,
   sonst steht auf dunklem Grund ein heller Saum.
7. Ausrichten: Kopf (Haaransatz, Schleifen, Brille) jedes Bildes auf den Kopf des
   Bezugsbildes legen, mit Verschieben und leichtem Vergrößern/Verkleinern; so hüpft
   die Figur nicht, auch nicht beim Wechsel zwischen den Animationen. Die Größe gilt
   je Bogen (Mittelwert der Bilder): einzeln geschätzt pumpt die Figur beim Blinzeln.
   Lagen, die nur 1 px von der gemeinsamen abweichen, rasten auf sie ein.
   »anker«: "koerper" (Gefühle): nur das erste Bild nach dem Kopf, alle übrigen nach
   seinem Körper (KOERPER: Schultern, Zöpfe, Buch), denn dort spielt der Kopf.
8. Ruhig halten: die KI zeichnet jedes Bild neu, Ränder und Strähnen zittern. In
   Abspielfolge übernimmt jedes Bild vom vorigen alles, was sich auf 64×64 verkleinert
   kaum ändert; nur Hand, Arm, Seite, Augen, Mund kommen aus dem neuen Bild.
9. Unterkante gerade: je Bogen alles unter der höchsten Unterkante weg, sonst
   wackelt der Schnitt am Schreibtisch mit dem Ausrichten.

Ausgabe: frontend/public/begleiterin/illustriert/<name>.webp (4 × 4, Zelle 256 px,
durchsichtig) und frontend/src/lib/lexiIllustriert.json (Abläufe mit Dauer je Bild).

Aufruf: python scripts/begleiterin/illustriert.py [uebersicht.png]
(kein Python hier? Pillow liegt im API-Container: Skripte hineinkopieren, laufen lassen, zurückkopieren)
"""
import colorsys
import json
import math
import os
import sys
from collections import deque

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
QUELLE = os.path.join(HERE, "illustriert")
ZIEL = os.path.join(ROOT, "frontend", "public", "begleiterin", "illustriert")
META = os.path.join(ROOT, "frontend", "src", "lib", "lexiIllustriert.json")

ZELLE = 256
RAND = 2          # Rasterlinien liegen auf den letzten/ersten 1–2 px jeder Zelle
INNEN = ZELLE - 2 * RAND
REFERENZ = ("hiListen", 0)   # Haarfarbe und Lage des Kopfes richten sich nach diesem Bild
KOPF = (30, 0, 222, 150)     # Ausschnitt zum Ausrichten (Zelle ohne Rand)
KOERPER = (12, 160, 240, 248)  # Schultern, Zöpfe, Buch: Anker, wenn der Kopf spielt (»anker«)
SKALEN = [0.94 + 0.02 * i for i in range(7)]
SUCHE = 14                   # so weit (px) darf ein Bild verschoben werden

# Abläufe: Bild (0–15) und wie viele Takte es stehen bleibt; ms je Takt.
# Halten statt neuer Bilder: Blinzeln kurz, Blicke und Posen etwas länger.
ABLAEUFE = {
    # Quelle: dieselben Bögen auf Orange (sauberer freizustellen), die weißen sind Farbvorlage
    "blaettern": {"ms": 85, "schleife": False, "quelle": "blaettern_orange", "vorlage": "blaettern",
                  "takte": [(i, 1) for i in range(16)]},
    # Bild 16 (Herz) bleibt weg: sie endet mit der offenen Hand.
    "hiListen": {"ms": 100, "schleife": False, "quelle": "hiListen_orange", "vorlage": "hiListen",
                 "takte": [(0, 2), (1, 2), (2, 3), (3, 2), (4, 1), (5, 1), (6, 2), (7, 2), (8, 2),
                           (9, 2), (10, 2), (11, 2), (12, 2), (13, 3), (14, 8)]},
    # Ruhe: Bild 0 (Blick nach vorn) mit Blinzeln (Bilder 1, 2) als Schleife, solange nichts passiert
    "umschauen": {"quelle": "umschauen_orange", "vorlage": "umschauen", "teile": {
        "umschauen": {"ms": 120, "schleife": False,
                      "takte": [(0, 4), (1, 4), (2, 1), (3, 3), (4, 3), (5, 4), (6, 3), (7, 3), (8, 4),
                                (9, 2), (10, 3), (11, 4), (12, 3), (13, 3), (14, 4), (15, 4)]},
        "ruhe": {"ms": 120, "schleife": True, "takte": [(0, 32), (1, 1), (2, 1), (1, 1)]},
        # Schlafen: die Augen bleiben zu (Bild 2 des Blinzelns)
        "schlafen": {"ms": 1000, "schleife": True, "takte": [(2, 1)]},
    }},
    # Gefühle: ein Bogen (ungleiches Raster, ohne weiße Vorlage), je Zeile eine Animation:
    # ruhig, Ansatz, Höhepunkt, Nachklang
    # Anker Körper: die KI setzt den Kopf je Spalte etwas anders auf den Körper; Buch und
    # Schultern stehen still, der Kopf spielt.
    "gefuehle": {"quelle": "gefuehle_orange", "anker": "koerper", "teile": {
        "freuen": {"ms": 120, "schleife": False, "takte": [(0, 3), (1, 3), (2, 7), (3, 9)]},
        "traurig": {"ms": 120, "schleife": False, "takte": [(4, 3), (5, 4), (6, 7), (7, 9)]},
        "staunen": {"ms": 120, "schleife": False, "takte": [(8, 3), (9, 3), (10, 7), (11, 8)]},
        "wuetend": {"ms": 120, "schleife": False, "takte": [(12, 3), (13, 4), (14, 7), (15, 8)]},
    }},
}


# Fast weiß: Hintergrund und heller Saum. Unten (Schreibtisch) auch hellgrau.
HELL = (215, 22)
HELL_UNTEN = (195, 24)
UNTEN = 45        # so viele Zeilen von unten gelten als Schreibtisch
LUECKE = 1        # Lücken im Umriss bis 2·LUECKE px halten dicht


# Brille: Bild mit vollständigem Rahmen und dessen Oberkante (Zellkoordinaten ohne Rand)
BRILLE_BILD = ("umschauen", 3)
BRILLE_OBEN = [
    [(96.5, 101), (97, 97.5), (99, 96), (125, 96.5), (127, 98), (127.5, 101)],
    [(138.5, 101), (139, 98), (141, 96.5), (164, 96), (166, 97.5), (166.5, 101)],
]
BRILLE_DREH = (133, 102)           # um diesen Punkt (Steg) wird gedreht
BRILLE_FENSTER = (90, 98, 176, 120)  # Steg, Seiten, unterer Rand: in jedem Bild zu sehen
BRILLE_TREFFER = 0.6               # weniger Deckung: Brille nicht gefunden, nichts ziehen
# Schädel samt Pony im Brillenbild (Mitte x, y, Halbachsen): Weiß darin ist Glanz, kein Hintergrund
SCHAEDEL = (133, 68, 50, 46)


def im_schaedel(x, y, kopf):
    """Liegt (x, y) im Schädel? kopf = (Winkel, dx, dy) der Brille gegenüber dem Brillenbild."""
    x0, y0 = im_brillenbild(x, y, kopf)
    mx, my, ax, ay = SCHAEDEL
    return ((x0 - mx) / ax) ** 2 + ((y0 - my) / ay) ** 2 <= 1


def rahmenrot(p):
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return (h >= 0.9 or h <= 0.03) and s >= 0.45 and v >= 0.35


def brillen_maske(z):
    px = z.load()
    m = Image.new("L", z.size, 0)
    mp = m.load()
    for y in range(80, 126):
        for x in range(84, 182):
            if rahmenrot(px[x, y]):
                mp[x, y] = 255
    return m


def brillen_lage(z, ref_maske):
    """(Deckung, Winkel, dx, dy): so liegt die Brille des Bezugsbildes auf der dieses Bildes."""
    fw = brillen_maske(z).filter(ImageFilter.MaxFilter(3)).crop(BRILLE_FENSTER)
    x0, y0, x1, y1 = BRILLE_FENSTER
    best = (0.0, 0.0, 0, 0)
    for w10 in range(-105, 106, 15):
        r = ref_maske.rotate(w10 / 10, center=BRILLE_DREH, resample=Image.NEAREST)
        for dy in range(-7, 8):
            for dx in range(-7, 8):
                rw = r.crop((x0 - dx, y0 - dy, x1 - dx, y1 - dy))
                n = ImageStat.Stat(rw).sum[0] / 255
                if n < 50:
                    continue
                s = ImageStat.Stat(ImageChops.multiply(fw, rw)).sum[0] / 255 / n
                if s > best[0]:
                    best = (s, w10 / 10, dx, dy)
    return best


def rahmenfarbe(z):
    """Kräftiges Rot des Rahmens (oberes Drittel der Helligkeit, ohne Saum)."""
    px = z.load()
    x0, y0, x1, y1 = BRILLE_FENSTER
    fs = sorted((px[x, y] for y in range(y0, y1) for x in range(x0, x1) if rahmenrot(px[x, y])
                 and colorsys.rgb_to_hsv(*(c / 255 for c in px[x, y]))[1] >= 0.55), key=sum)
    return fs[len(fs) * 2 // 3] if fs else None


def oberkante_ziehen(z, winkel, dx, dy, farbe, dicke=2, fach=4):
    """Obere Rahmenkante des Bezugsbildes, gedreht und verschoben, weich in die Zelle malen."""
    w = math.radians(-winkel)   # PIL dreht bei positivem Winkel gegen den Uhrzeigersinn
    cx, cy = BRILLE_DREH

    def t(p):
        x, y = p[0] - cx, p[1] - cy
        return (cx + x * math.cos(w) - y * math.sin(w) + dx, cy + x * math.sin(w) + y * math.cos(w) + dy)

    lage = Image.new("RGBA", (z.width * fach, z.height * fach), (0, 0, 0, 0))
    d = ImageDraw.Draw(lage)
    for linie in BRILLE_OBEN:
        d.line([(t(p)[0] * fach, t(p)[1] * fach) for p in linie], fill=(*farbe, 255),
               width=dicke * fach, joint="curve")
    b = z.convert("RGBA")
    b.alpha_composite(lage.resize(z.size, Image.LANCZOS))
    z.paste(b.convert("RGB"))


def hell_karte(z):
    w, h = z.size
    px = z.load()
    k = bytearray(w * h)
    for y in range(h):
        grenze, bunt = HELL_UNTEN if y >= h - UNTEN else HELL
        for x in range(w):
            r, g, b = px[x, y]
            mn, mx = min(r, g, b), max(r, g, b)
            if mn >= grenze and mx - mn <= bunt:
                k[y * w + x] = 1
    return k


def ist_schild(p):
    """Graublaues Nummernschild: dunkel, kaum bunt, Blau etwas stärker."""
    r, g, b = p[:3]
    return max(r, g, b) < 175 and max(r, g, b) - min(r, g, b) < 45 and b >= r


def schild_weg(z, farbe=(255, 255, 255)):
    """Schild oben links suchen und mit der Grundfarbe übermalen (auf Farbe mit breiterem
    Rand: der weiche Schatten des Schildes bliebe sonst als feine Linie stehen)."""
    rand = 3 if farbe == (255, 255, 255) else 6
    px = z.load()
    pts = [(x, y) for y in range(0, 60) for x in range(0, 80) if ist_schild(px[x, y])]
    if len(pts) < 40:
        return None
    x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
    x1, y1 = max(p[0] for p in pts), max(p[1] for p in pts)
    for y in range(max(0, y0 - rand), min(z.height, y1 + rand + 1)):
        for x in range(max(0, x0 - rand), min(z.width, x1 + rand + 1)):
            px[x, y] = farbe
    return (x0, y0, x1, y1)


def haar_gewicht(p):
    """0–1: wie sehr ein Pixel Haar ist (Lavendel bis Violett; nicht Pink, Blau, Grau)."""
    h, sat, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    if sat < 0.06 or v < 0.15 or h < 0.62 or h > 0.88:
        return 0.0
    k = (h - 0.62) / 0.02 if h < 0.64 else (0.88 - h) / 0.04 if h > 0.84 else 1.0
    return k * min(1.0, (sat - 0.06) / 0.04)


def _rampe(x, a, b):
    """0 bei a, 1 bei b (linear, auch fallend wenn b < a)."""
    return max(0.0, min(1.0, (x - a) / (b - a)))


def blazer_gewicht(p):
    """0–1: wie sehr ein Pixel der braune Blazer ist (kräftig gesättigtes Braun, nicht Haut,
    nicht Wange, nicht das rote Band und die Brille)."""
    h, sat, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    if h < 0.015 or h > 0.12 or sat < 0.33 or v > 0.9:
        return 0.0
    return min(_rampe(h, 0.015, 0.025), _rampe(h, 0.12, 0.10), _rampe(sat, 0.33, 0.43), _rampe(v, 0.9, 0.82))


# Farbgruppen, die über alle Bilder gleich aussehen sollen
GRUPPEN = {"haar": haar_gewicht, "blazer": blazer_gewicht}

BLUSE = (108, 140, 152, 222)   # Hemdbrust zwischen den Revers (Zelle ohne Rand)


def blass_gewicht(p):
    """0–1: hell und blass (Bluse, Manschetten, Buchseiten, Augenweiß); Haar nicht."""
    h, sat, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return min(_rampe(sat, 0.25, 0.15), _rampe(v, 0.65, 0.75)) * (1 - haar_gewicht(p))


def blusenton(z):
    """Ton der Bluse: je Kanal der Median der blassen Pixel auf der Hemdbrust."""
    px = z.load()
    x0, y0, x1, y1 = BLUSE
    farben = [px[x, y] for y in range(y0, y1) for x in range(x0, x1) if blass_gewicht(px[x, y]) >= 1]
    if len(farben) < 50:
        return None
    return tuple(sorted(f[c] for f in farben)[len(farben) // 2] for c in range(3))


def bluse_angleichen(z, d):
    """Alle blassen Pixel um d verschieben: Bluse (und Seiten, Augenweiß) im Ton des Bezugsbildes."""
    px = z.load()
    for y in range(z.height):
        for x in range(z.width):
            p = px[x, y]
            w = blass_gewicht(p)
            if w > 0:
                px[x, y] = tuple(max(0, min(255, round(p[c] + w * d[c]))) for c in range(3))


def histogramme(z, gewicht):
    hs = [[0] * 256 for _ in range(3)]
    for p in z.get_flattened_data():
        if gewicht(p) >= 0.5:
            for c in range(3):
                hs[c][p[c]] += 1
    return hs


def haar_histogramme(z):
    return histogramme(z, haar_gewicht)


def farben_angleichen(z, refs):
    """Je Gruppe (Haar, Blazer) die Pixel auf die Verteilung des Bezugsbildes bringen."""
    for name, gewicht in GRUPPEN.items():
        angleichen(z, refs[name], gewicht)


def angleichen(z, ref, gewicht):
    """Pixel einer Farbgruppe je Kanal auf die Verteilung des Bezugsbildes bringen (Histogramm-Angleich)."""
    hs = histogramme(z, gewicht)
    luts = []
    for c in range(3):
        n, nr = sum(hs[c]) or 1, sum(ref[c]) or 1
        cdf, cr, s1, s2 = [], [], 0, 0
        for v in range(256):
            s1 += hs[c][v]; cdf.append(s1 / n)
            s2 += ref[c][v]; cr.append(s2 / nr)
        lut, u = [], 0
        for v in range(256):
            while u < 255 and cr[u] < cdf[v]:
                u += 1
            lut.append(u)
        luts.append(lut)
    px = z.load()
    for y in range(z.height):
        for x in range(z.width):
            p = px[x, y]
            w = gewicht(p)
            if w > 0:
                px[x, y] = tuple(round(p[c] + w * (luts[c][p[c]] - p[c])) for c in range(3))


def freistellen(z, kopf=(0.0, 0, 0)):
    """RGB-Zelle -> RGBA: Hintergrund vom Rand her weg, Lücken im Haar weg, Kante als weicher Ring.

    Die Flut kommt nur durch Stellen, an denen die ganze Nachbarschaft hell ist; so
    läuft sie nicht durch kleine Lücken im Umriss (Herz, Haarsträhnen) ins Innere.
    Danach greift sie noch LUECKE + 1 Pixel weit in helle Nachbarn (bis an den Umriss).
    """
    w, h = z.size
    px = z.load()
    hell = hell_karte(z)
    frei = bytearray(w * h)
    L = LUECKE
    for y in range(h):
        for x in range(w):
            if not hell[y * w + x]:
                continue
            frei[y * w + x] = all(hell[yy * w + xx]
                                  for yy in range(max(0, y - L), min(h, y + L + 1))
                                  for xx in range(max(0, x - L), min(w, x + L + 1)))
    weg = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        i = y * w + x
        if weg[i] or not frei[i]:
            continue
        weg[i] = 1
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))

    flut = bytes(weg)
    luecken_im_haar(px, w, h, weg)
    weisse_kerne(px, w, h, weg, kopf, flut)

    for _ in range(L + 1):
        neu = [i for i in range(w * h) if not weg[i] and hell[i] and (
            (i % w and weg[i - 1]) or (i % w < w - 1 and weg[i + 1]) or
            (i >= w and weg[i - w]) or (i < w * (h - 1) and weg[i + w]))]
        for i in neu:
            weg[i] = 1

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    po = out.load()
    for y in range(h):
        for x in range(w):
            if weg[y * w + x]:
                continue
            r, g, b = px[x, y]
            am_rand = any(0 <= x + dx < w and 0 <= y + dy < h and weg[(y + dy) * w + x + dx]
                          for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if not am_rand:
                po[x, y] = (r, g, b, 255)
                continue
            # Ring: Deckkraft nach Abstand zum Weiß, Farbe vom Weiß befreit
            a = max(0.35, min(1.0, (255 - min(r, g, b)) / 110))
            f = [max(0, min(255, round((c - (1 - a) * 255) / a))) for c in (r, g, b)]
            po[x, y] = (*f, round(a * 255))
    return out


LUECKE_BUNT = 9.5   # rein weiß; Lichter im Haar sind getönt (10–15)


def luecken_im_haar(px, w, h, weg):
    """Eingeschlossene, rein weiße Flecken, um die fast nur Haar (oder Hintergrund) liegt."""
    def hellweiss(i):
        p = px[i % w, i // w]
        return min(p) >= 225 and max(p) - min(p) <= 20

    gesehen = bytearray(w * h)
    for start in range(w * h):
        if weg[start] or gesehen[start] or not hellweiss(start):
            continue
        teil, q = [], deque([start])
        gesehen[start] = 1
        while q:
            i = q.popleft()
            teil.append(i)
            x, y = i % w, i // w
            for j in ((i - 1) if x > 0 else -1, (i + 1) if x < w - 1 else -1,
                      (i - w) if y > 0 else -1, (i + w) if y < h - 1 else -1):
                if j >= 0 and not weg[j] and not gesehen[j] and hellweiss(j):
                    gesehen[j] = 1
                    q.append(j)
        if len(teil) < 6:
            continue
        bunt = sum(max(px[i % w, i // w]) - min(px[i % w, i // w]) for i in teil) / len(teil)
        if bunt > LUECKE_BUNT:
            continue
        drin = set(teil)
        ring = set()
        for i in teil:
            x, y = i % w, i // w
            for dy in (-2, -1, 0, 1, 2):
                for dx in (-2, -1, 0, 1, 2):
                    if 0 <= x + dx < w and 0 <= y + dy < h:
                        j = (y + dy) * w + x + dx
                        if j not in drin:
                            ring.add(j)
        haar = sum(1 for j in ring if not weg[j] and haar_gewicht(px[j % w, j // w]) >= 0.5) / len(ring)
        aussen = sum(1 for j in ring if weg[j]) / len(ring)
        if haar >= 0.2 and haar + aussen >= 0.4:
            for i in teil:
                weg[i] = 1


KERN_LILA = 0.6        # so viel Haar (lila) um einen weißen Kern: Lücke
KERN_LILA_HALS = 0.4   # weniger, aber Haar darüber: Lücke zwischen Haar und Hals
KERN_HAAR_OBEN = 0.3
# Neben dem Hals (Brillenbild-Koordinaten, Mitte des Kerns): Keile zwischen Zopf und Hals
HALS = (68, 118, 186, 148)
# Schlitz am Zopfrand: so nah am Hintergrund der Flut und so hell (Median des dunkelsten Kanals)
SCHLITZ_ABSTAND = 6
SCHLITZ_HELL = 245


def _lila(p):
    h, s, _ = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return 0.66 <= h <= 0.9 and s >= 0.05


def im_brillenbild(x, y, kopf):
    """(x, y) dieses Bildes in Koordinaten des Brillenbildes."""
    winkel, dx, dy = kopf
    w = math.radians(winkel)
    cx, cy = BRILLE_DREH
    u, v = x - dx - cx, y - dy - cy
    return cx + u * math.cos(w) - v * math.sin(w), cy + u * math.sin(w) + v * math.cos(w)


def abstand_zur_flut(flut, w, h, bis):
    """Schachbrett-Abstand jedes Pixels zum Hintergrund der Flut (höchstens bis + 1)."""
    d = [bis + 1] * (w * h)
    q = deque()
    for i in range(w * h):
        if flut[i]:
            d[i] = 0
            q.append(i)
    while q:
        i = q.popleft()
        if d[i] >= bis:
            continue
        x, y = i % w, i // w
        for yy in range(max(0, y - 1), min(h, y + 2)):
            for xx in range(max(0, x - 1), min(w, x + 2)):
                j = yy * w + xx
                if d[j] > d[i] + 1:
                    d[j] = d[i] + 1
                    q.append(j)
    return d


def weisse_kerne(px, w, h, weg, kopf, flut):
    """Zweiter Durchgang: Kerne der weißen Flächen (ganze 3 × 3-Nachbarschaft weiß).

    Über dünne weiße Stege hängen Lücken sonst am Hemdkragen und gelten als Hemd. Nur zwei
    Arten von Kernen sind Hintergrund (beide neutral bis rosa weiß, Glanz ist lavendel):
    - neben dem Hals (HALS): um ihn fast nur Haar, oder etwas Haar daneben und Haar darüber;
    - ein Schlitz am Außenrand eines Zopfes: höchstens SCHLITZ_ABSTAND px vom Hintergrund,
      fast so hell wie er und von Haar umgeben.
    Weiße Streifen im Inneren der Zöpfe und am Scheitel sind gemalter Glanz und bleiben,
    Hemd, Augenweiß und Buchseiten liegen zwischen Haut, Blazer, Iris und Umriss.
    Die Ränder der Kerne nimmt danach die Ausdehnung in freistellen() mit.
    """
    def hw(i):
        p = px[i % w, i // w]
        return not weg[i] and min(p) >= 225 and max(p) - min(p) <= 20

    H = bytearray(hw(i) for i in range(w * h))
    K = bytearray(w * h)
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            i = y * w + x
            K[i] = H[i] and all(H[j] for j in (i - w - 1, i - w, i - w + 1, i - 1, i + 1,
                                               i + w - 1, i + w, i + w + 1))
    abstand = abstand_zur_flut(flut, w, h, SCHLITZ_ABSTAND)
    gesehen = bytearray(w * h)
    for start in range(w * h):
        if not K[start] or gesehen[start]:
            continue
        teil, q = [], deque([start])
        gesehen[start] = 1
        while q:
            i = q.popleft()
            teil.append(i)
            x = i % w
            for j in ((i - 1) if x > 0 else -1, (i + 1) if x < w - 1 else -1, i - w, i + w):
                if 0 <= j < w * h and K[j] and not gesehen[j]:
                    gesehen[j] = 1
                    q.append(j)
        if len(teil) < 3:
            continue
        rb = sum(px[i % w, i // w][0] - px[i % w, i // w][2] for i in teil) / len(teil)
        if rb < -2:
            continue   # lavendel: Licht im Haar
        drin = set(teil)
        rand = [i for i in teil if any(j not in drin for j in (i - 1, i + 1, i - w, i + w))]
        cx = sum(i % w for i in teil) / len(teil)
        cy = sum(i // w for i in teil) / len(teil)
        if im_schaedel(cx, cy, kopf):
            continue
        bx, by = im_brillenbild(cx, cy, kopf)
        am_hals = HALS[0] <= bx <= HALS[2] and HALS[1] <= by <= HALS[3]
        mins = sorted(min(px[i % w, i // w]) for i in teil)
        schlitz = min(abstand[i] for i in teil) <= SCHLITZ_ABSTAND and mins[len(mins) // 2] >= SCHLITZ_HELL
        if not (am_hals or schlitz):
            continue
        nah, weit = set(), set()
        for i in rand:
            x, y = i % w, i // w
            for dy in range(-10, 11):
                for dx in range(-10, 11):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h:
                        j = yy * w + xx
                        if H[j] or weg[j]:
                            continue
                        weit.add(j)
                        if abs(dx) <= 3 and abs(dy) <= 3:
                            nah.add(j)
        if not nah:
            continue
        lila = sum(1 for j in nah if _lila(px[j % w, j // w])) / len(nah)
        oben = [j for j in weit if j // w < cy]
        haar_oben = sum(1 for j in oben if haar_gewicht(px[j % w, j // w]) >= 0.5) / max(1, len(oben))
        if lila >= KERN_LILA or (am_hals and lila >= KERN_LILA_HALS and haar_oben >= KERN_HAAR_OBEN):
            for i in teil:
                weg[i] = 1


REGELRASTER = [((k % 4) * ZELLE + RAND, (k // 4) * ZELLE + RAND,
                (k % 4) * ZELLE + ZELLE - RAND, (k // 4) * ZELLE + ZELLE - RAND) for k in range(16)]


def _randfarbe(im, boxen):
    rand = []
    for x0, y0, x1, y1 in boxen:
        for t in range(0, min(x1 - x0, y1 - y0), 6):
            rand += [im.getpixel((x0 + t, y0 + 1)), im.getpixel((x0 + 1, y0 + t)), im.getpixel((x1 - 2, y0 + t))]
    return tuple(sorted(p[c] for p in rand)[len(rand) // 2] for c in range(3))


def grundfarbe(name):
    """Farbe des Hintergrunds aus den Zellrändern; None bei weißem oder grauem Grund."""
    im = Image.open(os.path.join(QUELLE, name + ".webp")).convert("RGB")
    f = _randfarbe(im, REGELRASTER)
    if max(f) - min(f) <= 40:
        return None
    boxen = raster(im, f)
    return f if boxen is REGELRASTER else _randfarbe(im, boxen)


def _trennlinie(p, grund):
    return sum(p) >= 600 and max(abs(p[c] - grund[c]) for c in range(3)) > 60


def raster(im, grund):
    """Zellen (x0, y0, x1, y1) des Bogens, zeilenweise. Auf Farbe zieht die KI helle
    Trennlinien, manchmal mit ungleich breiten Spalten (Platz für ein Etikett): dann gelten
    diese Linien, sonst das 4 × 4-Raster."""
    if not grund:
        return REGELRASTER
    px = im.load()
    W, H = im.size

    def laeufe(n, quer, f):
        linie = [sum(1 for s in range(0, quer, 4) if _trennlinie(f(t, s), grund)) >= 0.9 * quer / 4 for t in range(n)]
        out, t = [], 0
        while t < n:
            if linie[t]:
                a = t
                while t + 1 < n and linie[t + 1]:
                    t += 1
                out.append((a, t))
            t += 1
        if not out or out[0][0] > 2:
            out.insert(0, (-1, -1))
        if out[-1][1] < n - 3:
            out.append((n, n))
        return out

    xs = laeufe(W, H, lambda t, s: px[t, s])
    ys = laeufe(H, W, lambda t, s: px[s, t])
    if len(xs) != 5 or len(ys) != 5:
        return REGELRASTER
    mitten = [(a + b) / 2 for a, b in xs[1:4] + ys[1:4]]
    if all(abs(m - k * ZELLE) <= 4 for m, k in zip(mitten, (1, 2, 3, 1, 2, 3))):
        return REGELRASTER
    return [(xs[c][1] + 2, ys[r][1] + 2, xs[c + 1][0] - 1, ys[r + 1][0] - 1) for r in range(4) for c in range(4)]


AUFKLEBER_RAND = 6   # so weit um Schild und Etikett wird übermalt (heller Rand, Schatten)


def _aufkleber(p):
    """Dunkle, kaum bunte Füllung von Nummernschild und Gefühls-Etikett."""
    return max(p) < 130 and max(p) - min(p) < 50


def _figur_am_aufkleber(p, grund, umriss=True):
    """Was neben einem Aufkleber zur Figur gehört und stehen bleibt: Schleife (rosa, mit
    `umriss` auch ihr dunkelroter Umriss), Haar und kräftige Zeichen (Funken, Zornesader,
    Tropfen). Neben dem Schild oben rechts liegt keine Schleife, nur sein brauner Schatten."""
    if _aufkleber(p):
        return False   # die Füllung ist leicht rosa getönt, gehört aber zum Aufkleber
    h, sat, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    hg = colorsys.rgb_to_hsv(*(c / 255 for c in grund))[0]
    return ((_rosa(p) and v >= 0.45) or haar_gewicht(p) >= 0.3
            or (umriss and (h <= 0.06 or h >= 0.9) and sat >= 0.5 and v <= 0.8)
            or (sat >= 0.5 and v >= 0.6 and abs(h - hg) > 0.04))


def aufkleber_weg(z, grund, fenster, bereich, umriss=True):
    """Dunklen Aufkleber (Schild »1/4«, Etikett »Happy«) entfernen: zusammenhängende dunkle
    Füllung, die im Fenster beginnt und im Bereich bleibt, zeilenweise geschlossen (Schrift,
    Emoji): das wird ganz zur Grundfarbe. Im Ring von AUFKLEBER_RAND drumherum (heller Rand,
    Schatten) alles außer der Figur."""
    w, h = z.size
    px = z.load()
    fx0, fy0, fx1, fy1 = fenster
    bx0, by0, bx1, by1 = bereich
    saat = [(x, y) for y in range(max(0, fy0), min(h, fy1)) for x in range(max(0, fx0), min(w, fx1)) if _aufkleber(px[x, y])]
    if len(saat) < 30:
        return None
    gesehen, offen = set(saat), deque(saat)
    while offen:
        x, y = offen.popleft()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                u, v = x + dx, y + dy
                if bx0 <= u < min(w, bx1) and by0 <= v < min(h, by1) and (u, v) not in gesehen and _aufkleber(px[u, v]):
                    gesehen.add((u, v))
                    offen.append((u, v))
    zeilen = {}
    for x, y in gesehen:
        a, b = zeilen.get(y, (x, x))
        zeilen[y] = (min(a, x), max(b, x))
    maske = Image.new("L", (w, h), 0)
    zm = ImageDraw.Draw(maske)
    for y, (a, b) in zeilen.items():
        zm.line([(a, y), (b, y)], fill=255)
    kern = maske.load()
    ring = maske.filter(ImageFilter.MaxFilter(2 * AUFKLEBER_RAND + 1)).load()
    for y in range(h):
        for x in range(w):
            if kern[x, y] or (ring[x, y] and not _figur_am_aufkleber(px[x, y], grund, umriss)):
                px[x, y] = grund
    return (min(x for x, _ in gesehen), min(y for _, y in gesehen), max(x for x, _ in gesehen), max(y for _, y in gesehen))


def mittig(z, grund):
    """Zelle beliebiger Größe auf INNEN × INNEN: Figur (Zöpfe und Körper, Zeilen 150–235)
    waagerecht in die Mitte, oben bündig, Rest in der Grundfarbe."""
    w, h = z.size
    px = z.load()
    voll = [sum(1 for y in range(150, min(h, 236)) if math.dist(px[x, y], grund) > SCHLUESSEL_HG) >= 3 for x in range(w)]
    # längster Lauf von Spalten mit Figur (Lücken bis 4 px), Ränder mit Linienresten zählen nicht
    best, a, luecke = (0, w // 2, w // 2), None, 0
    for x in range(w + 1):
        if x < w and voll[x]:
            a = x if a is None else a
            luecke, ende = 0, x
        elif a is not None:
            luecke += 1
            if luecke > 4 or x == w:
                if ende - a > best[0]:
                    best = (ende - a, a, ende)
                a, luecke = None, 0
    mitte = (best[1] + best[2]) / 2
    lw = Image.new("RGB", (INNEN, INNEN), grund)
    lw.paste(z, (round(INNEN / 2 - mitte), 0))
    return lw


def zellen(name, grund=None):
    """16 Zellen eines Bogens: ohne Rasterlinien und Nummernschild (RGB, INNEN × INNEN).
    Im ungleichen Raster sitzt das Schild oben rechts, das Etikett (»Happy«) oben links."""
    im = Image.open(os.path.join(QUELLE, name + ".webp")).convert("RGB")
    boxen = raster(im, grund)
    out, schilder = [], []
    for box in boxen:
        z = im.crop(box)
        if boxen is REGELRASTER:
            schilder.append(schild_weg(z, grund or (255, 255, 255)))
            out.append(z)
            continue
        w, h = z.size
        schild = aufkleber_weg(z, grund, (w - 45, 0, w, 34), (w - 50, 0, w, 42), umriss=False)
        aufkleber_weg(z, grund, (0, 0, 40, 60), (0, 0, 128, 64))
        schilder.append(schild)
        out.append(mittig(z, grund))
    return out, schilder


SCHLUESSEL_HG = 50       # so nah (RGB-Abstand) an der Grundfarbe: Hintergrund
SCHLUESSEL_FIGUR = 115   # so weit weg: sicher Figur
SCHLUESSEL_RAND = 3      # nur so nah am Hintergrund wird gemischt, weiter innen ist alles Figur
SAUM = 5                 # so breit wird der Abglanz des Grundes aus dem Rand genommen
# Grund im Schatten (enge Lücken): dunkler, aber gleicher Ton und sehr satt; der Blazer
# ist roter (Ton unter 0,05) oder weniger satt
SCHATTEN_TON = (0.058, 0.11)
SCHATTEN_SATT = 0.85


def _grund_im_schatten(p):
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return SCHATTEN_TON[0] <= h <= SCHATTEN_TON[1] and s >= SCHATTEN_SATT and v >= 0.45


def _abstand_zu(maske, w, h, bis):
    """Schachbrett-Abstand jedes Pixels zur Maske (höchstens bis + 1)."""
    d = [bis + 1] * (w * h)
    q = deque(i for i in range(w * h) if maske[i])
    for i in q:
        d[i] = 0
    while q:
        i = q.popleft()
        if d[i] >= bis:
            continue
        x, y = i % w, i // w
        for yy in range(max(0, y - 1), min(h, y + 2)):
            for xx in range(max(0, x - 1), min(w, x + 2)):
                j = yy * w + xx
                if d[j] > d[i] + 1:
                    d[j] = d[i] + 1
                    q.append(j)
    return d


def _mittel_in(px, w, h, x, y, ok, radien):
    """Mittlere Farbe der Pixel mit ok[i] im kleinsten Umkreis, in dem es welche gibt."""
    for r in radien:
        n = [px[xx, yy] for yy in range(max(0, y - r), min(h, y + r + 1))
             for xx in range(max(0, x - r), min(w, x + r + 1)) if ok[yy * w + xx]]
        if n:
            return tuple(sum(p[c] for p in n) / len(n) for c in range(3))
    return None


def _hell(p):
    return 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]


def _ton(p):
    """Farbe ohne Helligkeit (Farbe / Helligkeit)."""
    l = max(1.0, _hell(p))
    return (p[0] / l, p[1] / l, p[2] / l)


EIGENE_FARBE = 0.06  # so weit (Farbton) vom Grund: satte eigene Farbe; der Blazer (0.045 vom Grund)
                     # nicht, sein Rand leuchtet sonst orange
SAUM_HELLER = 1.25   # im Saum höchstens so viel heller als die Figurfarbe daneben (Randlicht weg)


def _naechste_figurfarbe(px, w, h, x, y, innen, radien):
    """Figurfarbe im kleinsten Umkreis mit Figur: Mittel des Viertels, dessen Ton dem Pixel
    am nächsten liegt (am Hals Haut, an der Schulter Blazer, am Zopf Haar)."""
    t = _ton(px[x, y])
    for r in radien:
        n = [px[xx, yy] for yy in range(max(0, y - r), min(h, y + r + 1))
             for xx in range(max(0, x - r), min(w, x + r + 1)) if innen[yy * w + xx]]
        if n:
            n.sort(key=lambda q: sum((a - b) ** 2 for a, b in zip(_ton(q), t)))
            n = n[:max(1, len(n) // 4)]
            return tuple(sum(q[c] for q in n) / len(n) for c in range(3))
    return None


def _warm(p):
    """Rötlich bis Orange (Abglanz, Haut, Blazer); Pink (Schleifen) und das Rot der Brille nicht."""
    h, s, _ = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return (h <= 0.14 or h >= 0.985) and s >= 0.12 and not rahmenrot(p)


def _rosa(p):
    """Pink bis Rosa: Schleifen, Wangen, aber auch rosa getönte Strähnen der orangen Fassung."""
    h, s, _ = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return 0.88 < h < 0.985 and s >= 0.12 and not rahmenrot(p)


def _haarton(p):
    """Lavendel bis Violett, auch grau schattiert und dunkel (Umriss der Strähnen)."""
    h, s, _ = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return 0.6 <= h <= 0.92 and s >= 0.04


def _hell_und_blass(p):
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return v >= 0.7 and s <= 0.15


def haar_aus_vorlage(z, deckung, vorlage, hand=None):
    """Warm getönte Pixel bekommen den Ton der Vorlage (derselbe Bogen auf Weiß) und
    behalten ihre Helligkeit (höchstens SAUM_HELLER mal so hell): Haarton, wo die Vorlage
    Haar zeigt oder eine weiße Lücke, um die im Bild viel Haar liegt (dort hat die orange
    Fassung eine Strähne mehr); sonst, wo die Vorlage hell und blass ist (Bluse, Augenweiß,
    Buchseiten), deren Ton. Haut und Blazer der Vorlage sind warm: dort bleibt alles.
    Rosa getönte Pixel (Strähnen, die die orange Fassung rosa malt) bekommen nur den
    Haarton, und nur wo die Vorlage Haar zeigt: Schleifen und Wangen sind dort rosa.
    hand: diese Pixel bleiben (siehe haende)."""
    w, h = z.size
    px, vp, dp = z.load(), vorlage.load(), deckung.load()
    haar_v = bytearray(_haarton(vp[i % w, i // w]) for i in range(w * h))
    weiss_v = bytearray(min(vp[i % w, i // w]) >= 225 for i in range(w * h))
    hell_v = bytearray(_hell_und_blass(vp[i % w, i // w]) for i in range(w * h))
    haar_b = bytearray(dp[i % w, i // w] > 0 and haar_gewicht(px[i % w, i // w]) >= 0.5 for i in range(w * h))
    neu = {}
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if dp[x, y] == 0 or (hand and hand[y * w + x]):
                continue
            warm = _warm(px[x, y])
            if not warm and not _rosa(px[x, y]):
                continue
            nachbarn = [(y + dy) * w + x + dx for dy in (-1, 0, 1) for dx in (-1, 0, 1)]
            if sum(haar_v[j] for j in nachbarn) >= 5:
                H = _mittel_in(vp, w, h, x, y, haar_v, (2,))
            elif not warm:
                continue
            elif sum(weiss_v[j] for j in nachbarn) >= 5 and sum(
                    haar_b[yy * w + xx] for yy in range(max(0, y - 4), min(h, y + 5))
                    for xx in range(max(0, x - 4), min(w, x + 5))) >= 32:
                H = _mittel_in(px, w, h, x, y, haar_b, (4,))
            elif sum(hell_v[j] for j in nachbarn) >= 5:
                H = _mittel_in(vp, w, h, x, y, hell_v, (1,))   # Bluse, Augenweiß, Buchseiten
            else:
                continue
            s = min(SAUM_HELLER, _hell(px[x, y]) / max(1.0, _hell(H)))
            neu[(x, y)] = tuple(max(0, min(255, round(v * s))) for v in H)
    for (x, y), f in neu.items():
        px[x, y] = f
    return len(neu)


HAUT_GROESSE = 120   # so viele zusammenhängende Hautpixel außerhalb des Gesichts: eine Hand
GESICHT = (133, 122, 58, 40)   # Gesicht samt Wangen im Brillenbild (Mitte x, y, Halbachsen)
HAND_RAND = 2        # so breit gehört der Rand (Umriss, Schatten) noch zur Hand
FINGER_GROESSE = 600  # orange getönte Hautstücke bis zu dieser Größe an der Hand: ein Finger
HAND_KERN = 30        # so viele Pixel eines Hautstücks überstehen ein Schrumpfen um 2 px (Hand);
FINGER_KERN = 12      # bei einem Finger so viele. Orange beleuchtete Strähnen sind zu schmal.


def _haut(p):
    """Haut der orangen Fassung: warm (Ton um 0.06), blass, hell. Licht auf Haar ist satter,
    Bluse und Buchseiten sind blasser (Sättigung meist unter 0.15)."""
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return (h <= 0.085 or h >= 0.95) and 0.15 <= s <= 0.3 and v >= 0.75


def _haut_getoent(p):
    """Haut mit orangem Abglanz: wie _haut, aber satter (ein Finger vor dem Grund)."""
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return (h <= 0.085 or h >= 0.95) and 0.15 <= s <= 0.45 and v >= 0.7


def _stuecke(maske, w, h):
    """Zusammenhängende Stücke (8er-Nachbarschaft) einer Maske als Listen von Indizes."""
    marke = bytearray(w * h)
    for start in range(w * h):
        if not maske[start] or marke[start]:
            continue
        marke[start] = 1
        offen, stueck = [start], []
        while offen:
            i = offen.pop()
            stueck.append(i)
            x, y = i % w, i // w
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    u, v = x + dx, y + dy
                    if 0 <= u < w and 0 <= v < h:
                        j = v * w + u
                        if maske[j] and not marke[j]:
                            marke[j] = 1
                            offen.append(j)
        yield stueck


def _geschrumpft(maske, w, h):
    """Maske um 2 px geschrumpft (was 5 × 5 ganz drin ist), vorher kleine Löcher geschlossen
    (Schatten und Lichter in der Hand liegen außerhalb der Hautfarbe)."""
    m = Image.new("L", (w, h), 0)
    m.putdata([255 if v else 0 for v in maske])
    m = m.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    k = m.filter(ImageFilter.MinFilter(5)).load()
    return bytearray(k[i % w, i // w] > 0 for i in range(w * h))


def im_gesicht(x, y, kopf):
    x0, y0 = im_brillenbild(x, y, kopf)
    mx, my, ax, ay = GESICHT
    return ((x0 - mx) / ax) ** 2 + ((y0 - my) / ay) ** 2 <= 1


def haende(z, deckung, kopf):
    """1 für Pixel einer Hand: zusammenhängende Haut, die zum größten Teil außerhalb des
    Gesichts liegt, samt HAND_RAND px Rand. Die orange Fassung zeichnet die Hand etwas anders
    als die weiße Vorlage; wo die Vorlage dort Haar oder Bluse zeigt, bekäme die Hand sonst
    Flecken in deren Farbe, in jedem Bild andere. Der Streifen Bluse unter dem Band ist so
    warm wie Haut und hängt an den gefalteten Händen; er bleibt mit ihnen, wie er ist (in der
    Vorlage ist er dort genauso rosig)."""
    w, h = z.size
    px, dp = z.load(), deckung.load()
    haut = bytearray(dp[i % w, i // w] > 0 and _haut(px[i % w, i // w]) for i in range(w * h))
    kern = _geschrumpft(haut, w, h)
    m = Image.new("L", (w, h), 0)
    mp = m.load()
    for stueck in _stuecke(haut, w, h):
        if len(stueck) < HAUT_GROESSE or sum(kern[i] for i in stueck) < HAND_KERN:
            continue
        im_g = sum(im_gesicht(i % w, i // w, kopf) for i in stueck)
        if im_g * 2 >= len(stueck):
            continue
        for i in stueck:
            mp[i % w, i // w] = 255
    # Finger mit orangem Abglanz: getönte Hautstücke, die an die Hand stoßen
    rand = m.filter(ImageFilter.MaxFilter(2 * HAND_RAND + 1)).load()
    getoent = bytearray(dp[i % w, i // w] > 0 and not haut[i] and _haut_getoent(px[i % w, i // w])
                        for i in range(w * h))
    kern = _geschrumpft(bytearray(a or b for a, b in zip(haut, getoent)), w, h)
    for stueck in _stuecke(getoent, w, h):
        if len(stueck) <= FINGER_GROESSE and sum(kern[i] for i in stueck) >= FINGER_KERN \
                and any(rand[i % w, i // w] for i in stueck) \
                and not any(im_gesicht(i % w, i // w, kopf) for i in stueck):
            for i in stueck:
                mp[i % w, i // w] = 255
    rand = m.filter(ImageFilter.MaxFilter(2 * HAND_RAND + 1)).load()
    return bytearray(rand[i % w, i // w] > 0 for i in range(w * h))


def haut_angleichen(z, deckung, hand):
    """Orange Abglanz auf der Hand (ein Finger vor dem Grund ist satt orange statt blass):
    solche Pixel bekommen den Hautton der Hand daneben und behalten ihre Helligkeit; der
    dunkle Umriss bleibt."""
    w, h = z.size
    px, dp = z.load(), deckung.load()
    haut = bytearray(hand[i] and dp[i % w, i // w] > 0 and _haut(px[i % w, i // w]) for i in range(w * h))
    neu = {}
    for i in range(w * h):
        if not hand[i] or haut[i] or dp[i % w, i // w] == 0:
            continue
        x, y = i % w, i // w
        p = px[x, y]
        hh, sat, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
        if not (0.03 <= hh <= 0.12 and sat > 0.3 and v >= 0.55):
            continue
        H = _mittel_in(px, w, h, x, y, haut, (3, 6, 10))
        if H is None:
            continue
        f = min(SAUM_HELLER, _hell(p) / max(1.0, _hell(H)))
        neu[(x, y)] = tuple(max(0, min(255, round(c * f))) for c in H)
    for (x, y), c in neu.items():
        px[x, y] = c
    return len(neu)


INSEL_GROESSE = 3000   # kleinere, von der Figur getrennte Teile sind Zeichen (Funken, Herz, Tropfen)


def _inseln(alpha, w, h):
    """1 für Pixel, die nicht mit der Figur (größtes zusammenhängendes Stück) verbunden sind
    und klein bleiben: Funken, Herz, Tropfen, Wölkchen. Sie behalten ihre Farbe."""
    marke = [0] * (w * h)
    stuecke = []
    for start in range(w * h):
        if alpha[start] <= 0 or marke[start]:
            continue
        n = len(stuecke) + 1
        marke[start] = n
        offen, groesse = [start], 0
        while offen:
            i = offen.pop()
            groesse += 1
            x, y = i % w, i // w
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    u, v = x + dx, y + dy
                    if 0 <= u < w and 0 <= v < h:
                        j = v * w + u
                        if alpha[j] > 0 and not marke[j]:
                            marke[j] = n
                            offen.append(j)
        stuecke.append(groesse)
    if not stuecke:
        return bytearray(w * h)
    figur = stuecke.index(max(stuecke)) + 1
    klein = {n + 1 for n, g in enumerate(stuecke) if n + 1 != figur and g < INSEL_GROESSE}
    return bytearray(marke[i] in klein for i in range(w * h))


def _orange_licht(p):
    """Orange Licht auf Haar: Orange (Ton ab 0.04, die Haut ist rosiger, unter 0.03) und
    kräftiger als Haut; oder ein dunkler, brauner Strich."""
    h, sat, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    if not 0.03 <= h <= 0.13:
        return False
    return (h >= 0.04 and sat >= 0.3) or (v < 0.65 and sat >= 0.45)


WANGEN = (133, 122, 46, 40)   # das Gesicht selbst im Brillenbild: darin ist blasses Orange Haut
HAAR_UMFELD_BLASS = 30         # blasses Orange außerhalb davon braucht so viel Haar ringsum


def _blass_orange(p):
    """Blass orange: so getöntes Haar sieht aus wie Haut, nur der Ort unterscheidet es."""
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return 0.04 <= h <= 0.12 and s >= 0.18 and v >= 0.55


def in_wangen(x, y, kopf):
    x0, y0 = im_brillenbild(x, y, kopf)
    mx, my, ax, ay = WANGEN
    return ((x0 - mx) / ax) ** 2 + ((y0 - my) / ay) ** 2 <= 1


HAAR_WEITE = 6     # so weit (px) wird um ein Pixel nach Haar geschaut
HAAR_UMFELD = 14   # so viele Haarpixel (von 169) darin: es liegt am Haar (Strähnen neben der
                   # Wange haben ringsum vor allem Haut, Grund und andere orange Strähnen)
SCHULTER = 136     # darunter beginnt der Blazer, der so orangebraun ist wie das Licht auf dem Haar


def haar_ohne_vorlage(z, deckung, kopf, hand=None):
    """Ohne weiße Vorlage: orange beleuchtete Strähnen neben dem Gesicht bekommen den Haarton
    der Umgebung und behalten ihre Helligkeit. Umgefärbt wird nur, was orange ist und am Haar
    liegt (HAAR_UMFELD), oberhalb der Schultern (der Blazer ist auch orangebraun) und nicht im
    Schädel (Stirn unter dem Pony bleibt Haut). Blasses Orange sieht aus wie Haut: es wird nur
    außerhalb des Gesichts (WANGEN) und mit viel Haar ringsum umgefärbt; Brille, Schleifen und Hände (hand) bleiben.
    Läuft auch nach haar_aus_vorlage: dort, wo die Vorlage neben dem Kinn Haut zeigt."""
    w, h = z.size
    px, dp = z.load(), deckung.load()
    hb = bytearray(dp[i % w, i // w] > 0 and haar_gewicht(px[i % w, i // w]) >= 0.5 for i in range(w * h))
    neu = {}
    for y in range(1, min(h, SCHULTER)):
        for x in range(w):
            p = px[x, y]
            if dp[x, y] == 0 or hb[y * w + x] or rahmenrot(p):
                continue
            licht = _orange_licht(p)
            if not licht and not (_blass_orange(p) and not in_wangen(x, y, kopf)):
                continue
            if hand and hand[y * w + x]:
                continue
            if im_schaedel(x, y, kopf):
                continue
            r = HAAR_WEITE
            umfeld = sum(hb[yy * w + xx] for yy in range(max(0, y - r), min(h, y + r + 1))
                         for xx in range(max(0, x - r), min(w, x + r + 1)))
            if umfeld < (HAAR_UMFELD if licht else HAAR_UMFELD_BLASS):
                continue
            H = _mittel_in(px, w, h, x, y, hb, (2, 4, 6, 8))
            s = min(SAUM_HELLER, _hell(p) / max(1.0, _hell(H)))
            neu[(x, y)] = tuple(max(0, min(255, round(v * s))) for v in H)
    for (x, y), f in neu.items():
        px[x, y] = f
    return len(neu)


def _leuchtorange(p):
    """Kräftiges, helles Orange: kommt an der Figur nicht vor (der Blazer ist dunkler, die Haut
    blasser, Funken gelber), nur als Abglanz des Grundes."""
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return 0.035 <= h <= 0.12 and s >= 0.45 and v >= 0.72


def orange_weg(z, deckung):
    """Übriges Leuchtorange (Abglanz an der Schulter zwischen Blazer und Haar, einzelne
    Strähnen) bekommt die Farbe der Figur daneben, deren Ton ihm am nächsten liegt; die
    Helligkeit bleibt. Getrennte kleine Teile (Funken, Wölkchen) bleiben, wie sie sind."""
    w, h = z.size
    px, dp = z.load(), deckung.load()
    alpha = [dp[i % w, i // w] / 255 for i in range(w * h)]
    insel = _inseln(alpha, w, h)
    orange = bytearray(alpha[i] > 0 and _leuchtorange(px[i % w, i // w]) for i in range(w * h))
    andere = bytearray(alpha[i] >= 1.0 and not orange[i] for i in range(w * h))
    neu = {}
    for i in range(w * h):
        if not orange[i] or insel[i]:
            continue
        x, y = i % w, i // w
        F = _naechste_figurfarbe(px, w, h, x, y, andere, (2, 3, 5, 8, 12))
        if F is None or _hell(F) < 1:
            continue
        s = min(SAUM_HELLER, _hell(px[x, y]) / _hell(F))
        neu[(x, y)] = tuple(max(0, min(255, round(v * s))) for v in F)
    for (x, y), f in neu.items():
        px[x, y] = f
    return len(neu)


def schluessel(z, grund):
    """Farbschlüssel: gibt die Deckkraft (L-Bild) zurück. z bekommt die Figurfarben,
    der Hintergrund wird weiß (dann zählt er beim Farbangleich nicht mit)."""
    w, h = z.size
    px = z.load()
    B = grund
    d = [math.dist(px[i % w, i // w], B) for i in range(w * h)]
    hg = bytearray(d[i] < SCHLUESSEL_HG or _grund_im_schatten(px[i % w, i // w]) for i in range(w * h))
    ab = _abstand_zu(hg, w, h, max(SCHLUESSEL_RAND, SAUM))
    quelle = bytearray(not hg[i] and (d[i] >= SCHLUESSEL_FIGUR or ab[i] > SCHLUESSEL_RAND) for i in range(w * h))
    alpha = [0.0] * (w * h)
    neu = {}
    for i in range(w * h):
        if hg[i]:
            continue
        if ab[i] > SCHLUESSEL_RAND:
            alpha[i] = 1.0
            continue
        x, y = i % w, i // w
        c = px[x, y]
        cb = [c[k] - B[k] for k in range(3)]
        F = _mittel_in(px, w, h, x, y, quelle, (1, 2, 4, 6))
        if F is None:
            a = max(0.0, min(1.0, (d[i] - SCHLUESSEL_HG) / (SCHLUESSEL_FIGUR - SCHLUESSEL_HG)))
            F = c
        else:
            fb = [F[k] - B[k] for k in range(3)]
            a = max(0.0, min(1.0, sum(fb[k] * cb[k] for k in range(3)) / max(1, sum(v * v for v in fb))))
        alpha[i] = a
        # Farbe ohne Grund: entmischt, bei wenig Deckkraft die Figurfarbe daneben
        neu[i] = tuple(max(0, min(255, round(B[k] + cb[k] / a))) for k in range(3)) if a >= 0.5 \
            else tuple(round(v) for v in F)
    for i, f in neu.items():
        px[i % w, i // w] = f
    # Abglanz: im Saum die Farbe der Figur innen übernehmen, Helligkeit behalten
    innen = bytearray(alpha[i] >= 1.0 and ab[i] > SAUM for i in range(w * h))
    insel = _inseln(alpha, w, h)
    abglanz = {}
    ton_grund = colorsys.rgb_to_hsv(*(c / 255 for c in B))[0]
    for i in range(w * h):
        if alpha[i] <= 0 or ab[i] > SAUM or insel[i]:
            continue
        x, y = i % w, i // w
        th, ts, _ = colorsys.rgb_to_hsv(*(c / 255 for c in px[x, y]))
        if ts >= 0.6 and abs(th - ton_grund) > EIGENE_FARBE:
            continue   # eigene satte Farbe (gelbe Funken, Band, Schleife): kein Abglanz
        F = _naechste_figurfarbe(px, w, h, x, y, innen, (3, 5, 8, 12, 18, 26))
        if F is None or _hell(F) < 1:
            continue
        s = min(SAUM_HELLER, _hell(px[x, y]) / _hell(F))
        abglanz[i] = tuple(max(0, min(255, round(v * s))) for v in F)
    for i, f in abglanz.items():
        px[i % w, i // w] = f
    m = Image.new("L", (w, h), 0)
    mp = m.load()
    for i in range(w * h):
        if alpha[i] <= 0:
            px[i % w, i // w] = (255, 255, 255)
        else:
            mp[i % w, i // w] = round(alpha[i] * 255)
    return m


def skaliert(bild, s):
    """RGBA um den Faktor s, vormultipliert (sonst dunkle Säume an halbdurchsichtigen Kanten)."""
    n = round(INNEN * s)
    return bild if n == INNEN else bild.convert("RGBa").resize((n, n), Image.BICUBIC).convert("RGBA")


def grau_auf_weiss(rgba):
    w = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
    w.alpha_composite(rgba)
    return w.convert("L")


def ausrichten(bild, ref_kopf, skala=None, box=KOPF):
    """(s, dx, dy), mit denen der Kopf des Bildes am besten auf dem Bezugskopf liegt.

    Maß: Summe der Grauwert-Unterschiede im Kopfausschnitt, je Pixel bei 60 gekappt
    (eine winkende Hand im Ausschnitt soll nicht alles bestimmen). box: anderer Ausschnitt,
    ref_kopf ist dann dieser Ausschnitt des Bezugs."""
    x0, y0, x1, y1 = box
    kappe = [min(v, 60) for v in range(256)]
    M = SUCHE + 24
    leinwaende = {}

    def leinwand(s):
        s = round(s, 3)
        if s not in leinwaende:
            b = skaliert(bild, s)
            lw = Image.new("L", (INNEN + 2 * M, INNEN + 2 * M), 255)
            o = M + (INNEN - b.width) // 2
            lw.paste(grau_auf_weiss(b), (o, o))
            leinwaende[s] = lw
        return leinwaende[s]

    def fehler(s, dx, dy):
        c = leinwand(s).crop((x0 - dx + M, y0 - dy + M, x1 - dx + M, y1 - dy + M))
        return ImageStat.Stat(ImageChops.difference(ref_kopf, c).point(kappe)).sum[0]

    best = min((fehler(s, dx, dy), s, dx, dy) for s in ([skala] if skala else SKALEN)
               for dy in range(-SUCHE, SUCHE + 1, 2) for dx in range(-SUCHE, SUCHE + 1, 2))
    _, s0, dx0, dy0 = best
    best = min((fehler(s, dx, dy), s, dx, dy) for s in ([skala] if skala else (s0 - 0.01, s0, s0 + 0.01))
               for dy in range(dy0 - 2, dy0 + 3) for dx in range(dx0 - 2, dx0 + 3))
    return round(best[1], 3), best[2], best[3]


# Ruhig halten: die KI zeichnet jedes Bild neu, Zopfränder und Strähnen zittern von Bild zu Bild
RUHE_FAKTOR = 4      # verglichen wird auf 64×64: feine Strichunterschiede mitteln sich dort weg
RUHE_SCHWELLE = 30   # Zöpfe und Blazer bleiben darunter (90 % unter 13), Hand, Arm, Lidschlag darüber
RUHE_WEITE = 2       # Bewegtes um 2 Zellen (8 px) erweitern, damit Umrisse mitkommen
RUHE_WEICH = 3       # weicher Übergang (px) zwischen übernommenem und neuem Bild


def _auf_grau(b):
    g = Image.new("RGBA", b.size, (128, 128, 128, 255))
    g.alpha_composite(b)
    return g.convert("RGB")


def bewegt(neu, alt):
    """Maske (L) der Teile von neu, die sich gegenüber alt wirklich bewegen."""
    n = ZELLE // RUHE_FAKTOR
    d = ImageChops.difference(_auf_grau(neu).resize((n, n), Image.BOX), _auf_grau(alt).resize((n, n), Image.BOX))
    r, g, b = d.split()
    m = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v >= RUHE_SCHWELLE else 0)
    m = m.filter(ImageFilter.MaxFilter(2 * RUHE_WEITE + 1))
    return m.resize((ZELLE, ZELLE), Image.BILINEAR).filter(ImageFilter.GaussianBlur(RUHE_WEICH))


def beruhigen(bilder, folge):
    """In Abspielfolge übernimmt jedes Bild vom zuletzt gezeigten alles, was sich nicht bewegt.
    Gibt je Bild den Anteil (%) zurück, der neu ist."""
    vorher = bilder[folge[0]]
    anteile = [100]
    for k in folge[1:]:
        m = bewegt(bilder[k], vorher)
        bilder[k] = Image.composite(bilder[k].convert("RGBa"), vorher.convert("RGBa"), m).convert("RGBA")
        vorher = bilder[k]
        anteile.append(round(100 * sum(m.get_flattened_data()) / (255 * ZELLE * ZELLE)))
    return anteile


def unterkante(bild):
    """Unterste Zeile, in der die Figur noch breit steht (Arme am Schreibtisch)."""
    a = bild.getchannel("A")
    for y in range(bild.height - 1, -1, -1):
        if sum(1 for x in range(bild.width) if a.getpixel((x, y)) > 128) >= 30:
            return y
    return bild.height - 1


def main(uebersicht=None):
    os.makedirs(ZIEL, exist_ok=True)
    # Bezugsbild: seine Haar- und Blazerfarbe und sein Kopf gelten für alle
    rz, _ = zellen(REFERENZ[0])
    ref_z = rz[REFERENZ[1]]
    ref_farben = {name: histogramme(ref_z, g) for name, g in GRUPPEN.items()}
    ref_bluse = blusenton(ref_z)
    bz, _ = zellen(BRILLE_BILD[0])
    ref_brille = brillen_maske(bz[BRILLE_BILD[1]])
    s, wi, dx, dy = brillen_lage(ref_z, ref_brille)
    oberkante_ziehen(ref_z, wi, dx, dy, rahmenfarbe(ref_z))   # Kopf zum Ausrichten mit ganzer Brille
    ref_kopf = grau_auf_weiss(freistellen(ref_z.copy(), (wi, dx, dy))).crop(KOPF)

    meta = {"groesse": ZELLE, "spalten": 4, "animationen": {}}
    boegen = {}
    for name, a in ABLAEUFE.items():
        quelle = a.get("quelle", name)
        grund = grundfarbe(quelle)
        roh, schilder = zellen(quelle, grund)
        teile = a.get("teile") or {name: a}   # ein Bogen kann mehrere Animationen tragen
        gebraucht = sorted({k for t in teile.values() for k, _ in t["takte"]})
        deckung = [schluessel(z, grund) if grund and k in gebraucht else None for k, z in enumerate(roh)]
        if grund:
            # Abglanz des Grundes weg: Haar nach der Vorlage (wenn es sie gibt), dann ohne sie,
            # dann übriges Leuchtorange; Hände bleiben (die Vorlage zeigt sie woanders)
            vorlage = zellen(a["vorlage"])[0] if a.get("vorlage") else None
            zaehler = {"Vorlage": [], "ohne": [], "Orange": [], "Haut": [], "Hand": []}
            for k, z in enumerate(roh):
                if k not in gebraucht:
                    continue
                _, wi, bx, by = brillen_lage(z, ref_brille)
                hand = haende(z, deckung[k], (wi, bx, by))
                zaehler["Hand"].append(sum(hand))
                if vorlage:
                    zaehler["Vorlage"].append(haar_aus_vorlage(z, deckung[k], vorlage[k], hand))
                zaehler["ohne"].append(haar_ohne_vorlage(z, deckung[k], (wi, bx, by), hand))
                zaehler["Orange"].append(orange_weg(z, deckung[k]))
                zaehler["Haut"].append(haut_angleichen(z, deckung[k], hand))
            for was, l in zaehler.items():
                if l:
                    print(name, "umgefärbt" if was != "Hand" else "Hand (px)", was, l)
        for z in roh:
            farben_angleichen(z, ref_farben)
        # Bluse: ein Farbstich je Bogen (Median der Bilder), gleich für alle Bilder, damit nichts flackert
        toene = [t for t in (blusenton(roh[k]) for k in gebraucht) if t]
        stich = tuple(ref_bluse[c] - sorted(t[c] for t in toene)[len(toene) // 2] for c in range(3))
        for z in roh:
            bluse_angleichen(z, stich)
        # das Angleichen macht Lichter am Blazerrand wieder leuchtend orange: noch einmal weg
        nachher = [orange_weg(roh[k], deckung[k]) for k in gebraucht if deckung[k] is not None]
        if nachher:
            print(name, "Orange nach dem Angleichen", nachher)
        # Rahmenfarbe je Bogen (Mittel über die Bilder), damit sie nicht von Bild zu Bild springt
        rots = [f for f in (rahmenfarbe(z) for z in roh) if f]
        farbe = tuple(sorted(f[c] for f in rots)[len(rots) // 2] for c in range(3))
        bilder, lagen, brillen = [], [], []
        for k in range(16):
            z = roh[k]
            if k not in gebraucht:
                bilder.append(Image.new("RGBA", (INNEN, INNEN), (0, 0, 0, 0)))
                brillen.append("–")
                continue
            treffer, wi, bx, by = brillen_lage(z, ref_brille)
            if treffer >= BRILLE_TREFFER:
                oberkante_ziehen(z, wi, bx, by, farbe)
            else:
                wi, bx, by = 0.0, 0, 0
            brillen.append(f"{treffer:.2f}/{wi:+.1f}°/{bx:+d}/{by:+d}")
            if deckung[k] is None:
                b = freistellen(z, (wi, bx, by))
            else:
                b = z.convert("RGBA")
                b.putalpha(deckung[k])
            bilder.append(b)
        # Größe je Bogen: Mittel der gebrauchten Bilder; je Bild nur noch verschieben
        skala = sorted(ausrichten(bilder[k], ref_kopf)[0] for k in gebraucht)[len(gebraucht) // 2]
        roh_lagen = [ausrichten(bilder[k], ref_kopf, skala) if k in gebraucht else (skala, 0, 0) for k in range(16)]
        if a.get("anker") == "koerper":
            # erstes Bild nach dem Kopf (passt zu den anderen Bögen), alle übrigen nach seinem Körper
            k0 = gebraucht[0]
            b0 = skaliert(bilder[k0], skala)
            lw = Image.new("RGBA", (INNEN, INNEN), (0, 0, 0, 0))
            o = (INNEN - b0.width) // 2
            lw.paste(b0, (o + roh_lagen[k0][1], o + roh_lagen[k0][2]))
            ref_koerper = grau_auf_weiss(lw).crop(KOERPER)
            roh_lagen = [ausrichten(bilder[k], ref_koerper, skala, KOERPER) if k in gebraucht else (skala, 0, 0)
                         for k in range(16)]
        # Die Bögen stehen schon fast deckungsgleich: um 1 px abweichende Lagen sind Messfehler
        # (blinzelnde Augen, geneigter Kopf) und rasten auf die gemeinsame Lage ein
        mx = sorted(roh_lagen[k][1] for k in gebraucht)[len(gebraucht) // 2]
        my = sorted(roh_lagen[k][2] for k in gebraucht)[len(gebraucht) // 2]
        for k in range(16):
            s, dx, dy = roh_lagen[k]
            if abs(dx - mx) <= 1 and abs(dy - my) <= 1:
                dx, dy = mx, my
            b = skaliert(bilder[k], s)
            zelle = Image.new("RGBA", (ZELLE, ZELLE), (0, 0, 0, 0))
            o = RAND + (INNEN - b.width) // 2
            zelle.paste(b, (o + dx, o + dy))   # leere Zelle: einfach hineinkopieren (auch über den Rand)
            bilder[k] = zelle
            lagen.append((s, dx, dy))
        neu_anteil = []
        for t in teile.values():
            neu_anteil += beruhigen(bilder, list(dict.fromkeys(k for k, _ in t["takte"])))
        # Unterkante gerade: so hoch wie die höchste der gebrauchten Bilder
        schnitt = min(unterkante(bilder[k]) for k in gebraucht)
        sheet = Image.new("RGBA", (4 * ZELLE, 4 * ZELLE), (0, 0, 0, 0))
        for k, b in enumerate(bilder):
            if k not in gebraucht:
                continue
            b.paste((0, 0, 0, 0), (0, schnitt + 1, ZELLE, ZELLE))
            sheet.alpha_composite(b, ((k % 4) * ZELLE, (k // 4) * ZELLE))
        # WebP mit Alpha: ein Fünftel der PNG-Größe, Unterschied mit bloßem Auge nicht zu sehen
        sheet.save(os.path.join(ZIEL, name + ".webp"), quality=90, alpha_quality=95, method=6)
        boegen[name] = sheet
        for tname, t in teile.items():
            frames = [k for k, n in t["takte"] for _ in range(n)]
            meta["animationen"][tname] = {"bild": f"/begleiterin/illustriert/{name}.webp", "frames": frames,
                                          "ms": t["ms"], "schleife": t["schleife"]}
        fehlt = [k + 1 for k, s in enumerate(schilder) if s is None]
        print(name, "Quelle:", quelle, "Grund:", grund or "weiß", "Schilder weg:", 16 - len(fehlt), "fehlt:", fehlt, "Schnitt:", schnitt)
        print("   Bluse Stich:", stich, " neu je Bild (%):", neu_anteil)
        print("   Lage (Größe, dx, dy):", " ".join(f"{s:.2f}/{dx:+d}/{dy:+d}" for s, dx, dy in lagen))
        print("   Brille (Deckung/Winkel/dx/dy), Rot", farbe, ":", " ".join(brillen))
    with open(META, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=2)

    if uebersicht:  # zum Ansehen: jeder Bogen auf Schachbrett und auf dunklem Grund
        breite = 4 * ZELLE
        bild = Image.new("RGBA", (breite * 2, breite * len(boegen)), (0, 0, 0, 255))
        karo = Image.new("RGBA", (breite, breite))
        kp = karo.load()
        for y in range(breite):
            for x in range(breite):
                kp[x, y] = (238, 238, 238, 255) if (x // 16 + y // 16) % 2 else (205, 205, 205, 255)
        for i, s in enumerate(boegen.values()):
            hell = karo.copy(); hell.alpha_composite(s)
            dunkel = Image.new("RGBA", (breite, breite), (30, 30, 36, 255)); dunkel.alpha_composite(s)
            bild.alpha_composite(hell, (0, i * breite))
            bild.alpha_composite(dunkel, (breite, i * breite))
        bild.save(uebersicht)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else None)
