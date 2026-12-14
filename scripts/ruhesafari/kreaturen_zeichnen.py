"""Eigene Fabelwesen im Stil der Kreaturen-Bögen zeichnen (64 × 64, 8 Bilder je Ablauf).

Ein Wesen besteht aus Teilen (Ellipse, Kapsel, Vieleck) mit Grundfarbe, Ebene und
Gelenkpunkt. Je Bild bekommt jedes Teil eine Lage (Versatz, Drehung, Streckung).
Gezeichnet wird 4-fach überabgetastet: jedes Teil wird wie ein Körper beleuchtet
(Licht von oben links), auf 64 × 64 verkleinert (Mehrheit je Block), in vier
Farbstufen gesetzt und mit dunkler Umrandung versehen – wie die KI-Bögen.
Augen, Glanzpunkte und Funken kommen als Einzelpixel obendrauf.

Zeilen wie bei allen Bögen (siehe kreaturen_ablauf.py): 0 ruhig, 1 bewegen, 2 Aktion,
3 ausruhen, 4 zweite Bewegung (nur der Greif: fliegen). Jede Zeile hat acht Bilder; jede
beginnt und endet nah an der Ruhe, damit sich die Abläufe aneinanderreihen lassen.

Aufruf: python scripts/ruhesafari/kreaturen_zeichnen.py [vorschau.png] [nur_id]
"""
import colorsys
import json
import math
import os
import sys
import time

import numpy as np
from PIL import Image

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PNG_ORDNER = os.path.join(WURZEL, "frontend", "public", "pixel", "kreaturen")
JSON_DATEI = os.path.join(WURZEL, "frontend", "src", "lib", "pixel", "kreaturen.json")

N = 64
SS = 4
FUSS = N - 3
UMRISS = (58, 38, 56)
LICHT = np.array([-0.5, -0.75, 0.55]) / np.linalg.norm([-0.5, -0.75, 0.55])


# ── Farben ────────────────────────────────────────────────────────────────

def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rampe(h):
    """vier Stufen: Schatten (kühler, dunkler), Halbschatten, Grund, Licht (wärmer, heller)"""
    r, g, b = [v / 255 for v in hexrgb(h)]
    hh, ll, s = colorsys.rgb_to_hls(r, g, b)

    def stufe(dl, dh, ds):
        r2, g2, b2 = colorsys.hls_to_rgb((hh + dh) % 1, max(0, min(1, ll + dl)), max(0, min(1, s + ds)))
        return (round(r2 * 255), round(g2 * 255), round(b2 * 255))
    return [stufe(-0.22, 0.03, 0.05), stufe(-0.1, 0.015, 0.03), stufe(0, 0, 0), stufe(0.12, -0.02, -0.05)]


# ── Teile ─────────────────────────────────────────────────────────────────

class Teil:
    def __init__(self, name, typ, farbe, z, geo, gelenk=None, leuchtet=False, kante=True, flach=False):
        self.name, self.typ, self.farbe, self.z, self.geo = name, typ, farbe, z, geo
        self.gelenk = gelenk if gelenk is not None else self.mitte()
        self.leuchtet, self.kante, self.flach = leuchtet, kante, flach

    def mitte(self):
        if self.typ == "ell":
            return self.geo[0], self.geo[1]
        if self.typ == "kap":
            (x1, y1), (x2, y2), _ = self.geo
            return (x1 + x2) / 2, (y1 + y2) / 2
        xs, ys = zip(*self.geo)
        return sum(xs) / len(xs), sum(ys) / len(ys)


def ell(name, farbe, z, cx, cy, rx, ry, rot=0, **k):
    return Teil(name, "ell", farbe, z, (cx, cy, rx, ry, rot), **k)


def kap(name, farbe, z, p1, p2, r, **k):
    return Teil(name, "kap", farbe, z, (p1, p2, r), gelenk=k.pop("gelenk", p1), **k)


def eck(name, farbe, z, punkte, **k):
    return Teil(name, "eck", farbe, z, punkte, **k)


def zeichne(teile, lage, punkte):
    """teile: Liste; lage: {name: (dx, dy, rot_grad, sx, sy)} plus '*' für alles;
    punkte: Liste (teilname, x, y, farbe) in Teil-Koordinaten (bewegen sich mit).
    Ergebnis: 64 × 64 RGBA-Array."""
    G = N * SS
    ys, xs = np.mgrid[0:G, 0:G]
    px = (xs + 0.5) / SS
    py = (ys + 0.5) / SS
    idmap = np.full((G, G), -1, int)
    hell = np.zeros((G, G))
    zmap = np.full((G, G), -1e9)
    alle = lage.get("*", (0, 0, 0, 1, 1))
    for i, t in enumerate(teile):
        dx, dy, rot, sx, sy = lage.get(t.name, (0, 0, 0, 1, 1))
        gx, gy = t.gelenk
        # inverse Transformation: Welt -> Teil (erst global, dann Teil-Lage um Gelenk)
        ux = px - alle[0]
        uy = py - alle[1]
        ux = (ux - 32) / alle[3] + 32
        uy = (uy - FUSS) / alle[4] + FUSS
        ux = ux - dx - gx
        uy = uy - dy - gy
        a = -math.radians(rot)
        lx = (ux * math.cos(a) - uy * math.sin(a)) / sx + gx
        ly = (ux * math.sin(a) + uy * math.cos(a)) / sy + gy
        if t.typ == "ell":
            cx, cy, rx, ry, r0 = t.geo
            b = -math.radians(r0)
            qx, qy = lx - cx, ly - cy
            qx, qy = qx * math.cos(b) - qy * math.sin(b), qx * math.sin(b) + qy * math.cos(b)
            u, v = qx / rx, qy / ry
            d2 = u * u + v * v
            innen = d2 <= 1
            nz = np.sqrt(np.clip(1 - d2, 0, 1))
            nx, ny = u, v
        elif t.typ == "kap":
            (x1, y1), (x2, y2), r = t.geo
            vx, vy = x2 - x1, y2 - y1
            ll = vx * vx + vy * vy or 1
            s = np.clip(((lx - x1) * vx + (ly - y1) * vy) / ll, 0, 1)
            qx, qy = lx - (x1 + s * vx), ly - (y1 + s * vy)
            d2 = (qx * qx + qy * qy) / (r * r)
            innen = d2 <= 1
            nz = np.sqrt(np.clip(1 - d2, 0, 1))
            nx, ny = qx / r, qy / r
        else:
            innen = punkt_im_vieleck(lx, ly, t.geo)
            nx, ny, nz = np.zeros_like(lx), np.full_like(lx, -0.35), np.full_like(lx, 0.94)
        if t.flach:
            nx, ny, nz = nx * 0.3, ny * 0.3 - 0.2, np.full_like(lx, 0.9)
        h = np.clip(nx * LICHT[0] + ny * LICHT[1] + nz * LICHT[2], 0, 1)
        neu = innen & (t.z >= zmap)
        idmap[neu] = i
        hell[neu] = h[neu]
        zmap[neu] = t.z
    # verkleinern: Mehrheit je Block
    bild = np.zeros((N, N, 4), np.uint8)
    teil_klein = np.full((N, N), -1, int)
    for y in range(N):
        for x in range(N):
            blk = idmap[y * SS:(y + 1) * SS, x * SS:(x + 1) * SS].ravel()
            farbig = blk[blk >= 0]
            if len(farbig) * 2 < len(blk):
                continue
            werte, anz = np.unique(farbig, return_counts=True)
            k = werte[anz.argmax()]
            teil_klein[y, x] = k
            hb = hell[y * SS:(y + 1) * SS, x * SS:(x + 1) * SS].ravel()[blk == k].mean()
            t = teile[k]
            ra = rampe(t.farbe)
            if t.leuchtet:
                stufe = 3 if hb > 0.55 else 2
            else:
                stufe = 0 if hb < 0.3 else 1 if hb < 0.55 else 2 if hb < 0.85 else 3
            bild[y, x] = (*ra[stufe], 255)
    # Kanten: außen dunkler Umriss, innen dunkle Linie vor tieferen Teilen
    aus = bild.copy()
    for y in range(N):
        for x in range(N):
            k = teil_klein[y, x]
            if k < 0:
                continue
            for ny_, nx_ in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if not (0 <= ny_ < N and 0 <= nx_ < N) or teil_klein[ny_, nx_] < 0:
                    aus[y, x] = (*UMRISS, 255)
                    break
                k2 = teil_klein[ny_, nx_]
                if k2 != k and teiles_z(teile, k2) < teile[k].z and teile[k].kante and teile[k].farbe != teile[k2].farbe:
                    aus[y, x] = (*rampe(teile[k].farbe)[0], 255)
    # Einzelpixel (Augen, Glanz) mit dem Teil mitbewegt
    nach_name = {t.name: t for t in teile}
    for teilname, x, y, farbe in punkte:
        t = nach_name[teilname]
        dx, dy, rot, sx, sy = lage.get(teilname, (0, 0, 0, 1, 1))
        gx, gy = t.gelenk
        a = math.radians(rot)
        qx, qy = (x - gx) * sx, (y - gy) * sy
        wx = qx * math.cos(a) - qy * math.sin(a) + gx + dx
        wy = qx * math.sin(a) + qy * math.cos(a) + gy + dy
        wx = (wx - 32) * alle[3] + 32 + alle[0]
        wy = (wy - FUSS) * alle[4] + FUSS + alle[1]
        ix, iy = int(math.floor(wx)), int(math.floor(wy))
        if 0 <= ix < N and 0 <= iy < N and (aus[iy, ix, 3] or farbe[3:4] == (255,)):
            aus[iy, ix] = farbe if len(farbe) == 4 else (*farbe, 255)
    return aus


def teiles_z(teile, k):
    return teile[k].z


def punkt_im_vieleck(x, y, p):
    innen = np.zeros_like(x, bool)
    j = len(p) - 1
    for i in range(len(p)):
        xi, yi = p[i]
        xj, yj = p[j]
        kreuzt = ((yi > y) != (yj > y)) & (x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-9) + xi)
        innen ^= kreuzt
        j = i
    return innen


# ── Augen und Kleinkram ───────────────────────────────────────────────────

AUGE = (40, 26, 40)
WEISS = (255, 255, 255)
ROT = (244, 150, 160)


def auge(teil, x, y, zu=False):
    """Chibi-Auge 2 × 3 mit Glanzpunkt; zu = Strich (blinzeln, schlafen)"""
    if zu:
        return [(teil, x, y + 1, AUGE), (teil, x + 1, y + 1, AUGE)]
    return [(teil, x, y, AUGE), (teil, x + 1, y, AUGE), (teil, x, y + 1, AUGE), (teil, x + 1, y + 1, AUGE),
            (teil, x, y + 2, AUGE), (teil, x + 1, y + 2, AUGE), (teil, x, y, WEISS)]


def wange(teil, x, y):
    return [(teil, x, y, ROT), (teil, x + 1, y, ROT)]


def funke(teil, x, y, f=(255, 240, 170)):
    f = (*f[:3], 255)  # deckend: darf auch neben der Figur stehen
    return [(teil, x, y, f), (teil, x - 1, y, f), (teil, x + 1, y, f), (teil, x, y - 1, f), (teil, x, y + 1, f)]


# ── Bogen bauen ───────────────────────────────────────────────────────────

def bogen(wesen, skala=1.0):
    """wesen: dict mit teile, posen(zeile, bild) -> (lage, punkte); skala < 1 zeichnet
    die Figur gleich klein (um den Fußpunkt), statt sie später zu verkleinern"""
    b = np.zeros((N * ZEILEN, N * SPALTEN, 4), np.uint8)
    for r in range(ZEILEN):
        for c in range(SPALTEN):
            pose = wesen["posen"](r, c)
            if pose is None:
                continue
            lage, punkte = pose
            if r == 3 and c == SPALTEN - 1:
                # letztes Ruhebild: ein Atemzug (wechselt beim Verweilen mit dem vorletzten)
                dx, dy, rot, sx, sy = lage.get("*", (0, 0, 0, 1, 1))
                lage = {**lage, "*": (dx, dy, rot, sx, sy * 1.03)}
            if skala != 1:
                dx, dy, rot, sx, sy = lage.get("*", (0, 0, 0, 1, 1))
                lage = {**lage, "*": (dx * skala, dy * skala, rot, sx * skala, sy * skala)}
            b[r * N:(r + 1) * N, c * N:(c + 1) * N] = zeichne(wesen["teile"], lage, punkte)
    return Image.fromarray(b, "RGBA")


WESEN = {}


def wesen(fn):
    WESEN[fn.__name__] = fn
    return fn


def L(dx=0, dy=0, rot=0, sx=1, sy=1):
    return (dx, dy, rot, sx, sy)


S = math.sin
TAU = math.tau
SPALTEN, ZEILEN = 8, 5


def welle(c):
    """Schleife über acht Bilder: 0, hoch, 0, runter"""
    return math.sin(TAU * c / SPALTEN)


def huelle(c):
    """einmaliger Ablauf: anschwellen, halten, zurück fast bis zur Ruhe"""
    return [0, 0.35, 0.75, 1, 1, 0.7, 0.35, 0.1][c]


def runter(c):
    """zur Ruhe legen; die letzten beiden Bilder liegen ganz"""
    return [0.12, 0.28, 0.45, 0.62, 0.78, 0.92, 1, 1][c]


def misch(lage, f):
    """Lage anteilig einnehmen (0 = Grundhaltung, 1 = ganz)"""
    return {n: (dx * f, dy * f, rot * f, 1 + (sx - 1) * f, 1 + (sy - 1) * f) for n, (dx, dy, rot, sx, sy) in lage.items()}


# ── Laternenfrosch ────────────────────────────────────────────────────────

@wesen
def laternenfrosch():
    gruen, bauch, kehle = "#5fae4a", "#cfe39a", "#ffcf5a"
    teile = [
        ell("beinH", gruen, 1, 21, 54, 7, 5),
        ell("koerper", gruen, 2, 31, 48, 14, 11),
        ell("bauch", bauch, 3, 34, 52, 8, 6, kante=False),
        ell("kehle", kehle, 4, 40, 50, 6, 5, leuchtet=True),
        ell("kopf", gruen, 5, 37, 39, 12, 9),
        ell("augeL", gruen, 6, 32, 31, 4.5, 4.5),
        ell("augeR", gruen, 6, 43, 31, 4.5, 4.5),
        ell("beinV", gruen, 7, 42, 57, 4, 3),
        ell("fussH", gruen, 0, 20, 59, 6, 2.2),
    ]

    def posen(r, c):
        lage, pkt = {}, []
        offen = True
        if r == 0:  # ruhig: atmen, Kehle pulsiert
            lage["koerper"] = L(0, 0, 0, 1, 1 + 0.03 * welle(c))
            g = 1 + 0.04 * (1 - math.cos(TAU * c / 4))
            lage["kehle"] = L(0, 0, 0, g, g)
            offen = c != 6
        elif r == 1:  # hüpfen: ducken, Sprung, landen
            hoch = [0, 3, 7, 9, 8, 5, 2, 0][c]
            dreh = [0, -6, -8, -5, -2, 2, 4, 1][c]
            luft = [0, 0.6, 1, 1, 1, 0.7, 0.3, 0][c]
            lage["*"] = L(0, -hoch, 0, 1, [0.9, 1.02, 1.08, 1.06, 1.04, 1, 0.94, 0.97][c])
            lage["beinH"] = L(-2 * luft, 3 * luft, dreh)
            lage["fussH"] = L(-3 * luft, 2 * luft)
        elif r == 2:  # quaken: Kehle bläht sich, Funken
            g = 1 + 0.6 * huelle(c)
            lage["kehle"] = L(1 * (g > 1.3), 0, 0, g, g)
            if c in (3, 4, 5):
                pkt += funke("kopf", 52, 30 - 2 * (c - 1))
        elif r == 3:  # ausruhen: flach, Augen zu
            lage = misch({"*": L(0, 0, 0, 1.04, 0.9)}, runter(c))
            offen = c < 3
        else:
            return None
        pkt += auge("augeL", 31, 30, not offen) + auge("augeR", 42, 30, not offen) + wange("kopf", 44, 42)
        pkt += [("kopf", 38 + i, 44, (60, 90, 40)) for i in range(5)]
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Greif ─────────────────────────────────────────────────────────────────

@wesen
def greif():
    fell, fell2, feder, braun, braun2, braun3, gold = "#d9a860", "#b8874a", "#f6f0e6", "#6e4630", "#8a5a3a", "#b07c4e", "#f2b84a"
    kg = (40, 40)
    fg = (27, 41)
    teile = [
        ell("fluegelHinten", braun, 0, 24, 27, 4, 10, -18, gelenk=fg),
        kap("schwanz", fell, 0.5, (16, 47), (9, 41), 1.8, gelenk=(16, 47)),
        kap("schwanz2", fell, 0.5, (9, 41), (7, 33), 1.6, gelenk=(16, 47)),
        ell("quaste", braun2, 0.6, 7, 30.5, 3.2, 3.8, gelenk=(16, 47)),
        kap("beinHH", fell2, 1, (21, 50), (20, 59), 2.6),
        ell("pfoteHH", fell2, 1, 21, 60, 3.2, 1.8, gelenk=(21, 50)),
        kap("beinVH", gold, 1, (35, 50), (35, 59), 1.9),
        ell("krallenVH", gold, 1, 36.5, 60, 2.8, 1.5, gelenk=(35, 50)),
        ell("koerper", fell, 2, 28, 48, 12, 8),
        ell("keule", fell, 3, 21, 49, 6, 7),
        kap("beinHV", fell, 3, (21, 52), (22, 59), 2.8),
        ell("pfoteHV", fell, 3, 23, 60, 3.4, 2, gelenk=(21, 52)),
        ell("brust", feder, 4, 37, 44, 8, 9),
        ell("hose", feder, 5, 39, 50, 4.5, 3.5),
        kap("beinVV", gold, 6, (39, 51), (40, 59), 2.1),
        ell("krallenVV", gold, 6, 41.5, 60, 3, 1.6, gelenk=(39, 51)),
        ell("schwinge1", braun, 6.5, 18, 32, 4.2, 12, -42, gelenk=fg),
        ell("schwinge2", braun2, 6.7, 22, 31, 4.5, 11.5, -26, gelenk=fg),
        ell("schwinge3", braun3, 6.9, 26, 33, 4.5, 10, -10, gelenk=fg),
        ell("schulter", braun3, 7, 28, 41, 7.5, 4.5, -20, gelenk=fg),
        ell("schopf1", feder, 7.5, 35, 27, 3.5, 1.8, 25, gelenk=kg),
        ell("schopf2", feder, 7.5, 35, 31, 3.2, 1.6, 10, gelenk=kg),
        ell("kopf", feder, 8, 43, 31, 8.5, 8, gelenk=kg),
        eck("schnabel", gold, 9, [(49, 28), (54, 28.5), (57.5, 31), (57.5, 35), (55, 33.5), (50, 35)], gelenk=kg),
    ]
    fluegel = ("fluegelHinten", "schwinge1", "schwinge2", "schwinge3", "schulter")
    kopf = ("kopf", "schnabel", "schopf1", "schopf2")
    schwanz = ("schwanz", "schwanz2", "quaste")

    def setze(lage, namen, w):
        for n in namen:
            lage[n] = w

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        beine = ("beinHH", "pfoteHH", "beinVH", "krallenVH", "beinHV", "pfoteHV", "beinVV", "krallenVV")
        if r == 0:
            a = welle(c)
            lage["koerper"] = L(0, 0, 0, 1, 1 + 0.03 * a)
            setze(lage, fluegel, L(0, 0, 2 * a))
            setze(lage, schwanz, L(0, 0, 6 * a))
            setze(lage, kopf, L(0, -0.5 * (a > 0.5), 0))
            offen = c != 6
        elif r == 1:  # gehen: beginnt mit geschlossenen Beinen wie in der Ruhe
            w = 14 * welle(c)
            setze(lage, ("beinHH", "pfoteHH", "beinVV", "krallenVV"), L(0, 0, w))
            setze(lage, ("beinHV", "pfoteHV", "beinVH", "krallenVH"), L(0, 0, -w))
            lage["*"] = L(0, 0.6 * abs(welle(c)), 0)
            setze(lage, schwanz, L(0, 0, 8 * welle(c)))
        elif r == 2:  # Schwingen ausbreiten
            h = huelle(c)
            f = -26 * h
            setze(lage, fluegel, L(0, -1 * (h > 0.9), f))
            lage["fluegelHinten"] = L(0, 0, -f * 0.6)
            setze(lage, kopf, L(0, -h, -8 * h))
            if c in (3, 4):
                pkt += funke("kopf", 54, 22)
        elif r == 3:
            setze(lage, beine, L(0, 0, 0, 1, 0.45))
            setze(lage, kopf, L(0, 3, 10))
            lage["*"] = L(0, 0, 0, 1.03, 0.84)
            lage = misch(lage, runter(c))
            offen = c < 3
        else:  # fliegen: Flügelschlag, Beine angezogen
            f = -18 + 26 * welle(c)
            setze(lage, fluegel, L(0, 0, f))
            lage["fluegelHinten"] = L(0, 0, -f * 0.6)
            setze(lage, ("beinHH", "pfoteHH", "beinHV", "pfoteHV"), L(-1, -3, 28, 1, 0.8))
            setze(lage, ("beinVH", "krallenVH", "beinVV", "krallenVV"), L(1, -3, -28, 1, 0.8))
            setze(lage, schwanz, L(0, 0, -10 + 6 * welle(c)))
            lage["*"] = L(0, -3 + welle(c), 0)
        pkt += auge("kopf", 45, 29, not offen) + wange("kopf", 46, 34)
        if offen:
            pkt += [("kopf", 44, 28, (90, 60, 40)), ("kopf", 45, 28, (90, 60, 40)), ("kopf", 46, 28, (90, 60, 40))]
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Pilzwichtel ───────────────────────────────────────────────────────────

@wesen
def pilzwichtel():
    hut, stiel, haut = "#d24a3a", "#efe6d2", "#f6d0b0"
    teile = [
        kap("beinL", "#8a5a3a", 1, (29, 54), (29, 60), 2),
        kap("beinR", "#8a5a3a", 1, (35, 54), (35, 60), 2),
        ell("koerper", stiel, 2, 32, 51, 6, 5.5),
        ell("kopf", haut, 3, 33, 45, 6, 5),
        ell("hut", hut, 4, 32, 39, 12, 6.5, gelenk=(32, 43)),
        kap("arm", stiel, 5, (37, 50), (40, 54), 1.6),
    ]

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        hutdy = 0
        if r == 0:
            lage["koerper"] = L(0, 0, 0, 1, 1 + 0.04 * welle(c))
            offen = c != 6
        elif r == 1:  # hüpfen
            h = [0, 2, 5, 6, 5, 3, 1, 0][c]
            luft = [0, 0.5, 1, 1, 1, 0.6, 0.2, 0][c]
            lage["*"] = L(0, -h, 0, 1, [0.92, 1.04, 1.08, 1.05, 1.03, 1, 0.95, 0.98][c])
            lage["beinL"] = L(0, 0, 15 * luft)
            lage["beinR"] = L(0, 0, -15 * luft)
        elif r == 2:  # Hut lüften
            hutdy = -5 * huelle(c)
            lage["arm"] = L(0, 0, -110 * huelle(c))
            if c in (3, 4):
                pkt += funke("hut", 46, 34)
        elif r == 3:  # unter den Hut ducken
            hutdy = 4 * runter(c)
            lage = misch({"*": L(0, 0, 0, 1.02, 0.92)}, runter(c))
            offen = c < 1
        else:
            return None
        lage["hut"] = L(0, hutdy)
        w = (255, 250, 240)
        pkt += [("hut", x, y, w) for x, y in ((26, 36), (27, 36), (32, 34), (33, 34), (38, 37), (38, 36), (23, 40), (41, 41))]
        if r != 3 or c < 3:
            pkt += auge("kopf", 33, 44, not offen) + auge("kopf", 36, 44, not offen) + wange("kopf", 37, 47)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Kristallschnecke ──────────────────────────────────────────────────────

@wesen
def kristallschnecke():
    haut, kristall, facette = "#c8b4e8", "#9fe6ff", "#6ec8f0"
    kg = (42, 57)
    teile = [
        kap("fuss", haut, 1, (16, 57), (46, 57), 3.5),
        kap("fuehlerL", haut, 1, (44, 47), (45, 39), 1.1, gelenk=kg),
        kap("fuehlerR", haut, 1, (46, 47), (50, 41), 1.1, gelenk=kg),
        kap("hals", haut, 2, (42, 57), (46, 47), 4, gelenk=kg),
        eck("haus", kristall, 3, [(20, 55), (17, 44), (23, 34), (30, 29), (37, 35), (39, 46), (36, 55)], gelenk=(28, 55), leuchtet=True),
        eck("facette", facette, 4, [(24, 53), (23, 42), (29, 33), (32, 44)], gelenk=(28, 55), leuchtet=True),
    ]

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            for n in ("hals", "fuehlerL", "fuehlerR"):
                lage[n] = L(0, 0, 2 * welle(c))
            offen = c != 6
        elif r == 1:  # kriechen: strecken und nachziehen
            st = 1 + 0.05 * (1 - math.cos(TAU * c / SPALTEN))
            lage["fuss"] = L(0, 0, 0, st, 1)
            for n in ("hals", "fuehlerL", "fuehlerR"):
                lage[n] = L(30 * (st - 1), 0, 0)
            lage["haus"] = lage["facette"] = L(10 * (st - 1), 0, 0)
        elif r == 2:  # das Haus funkelt
            lage["haus"] = lage["facette"] = L(0, 0, -3 * math.sin(TAU * c / (SPALTEN - 1)))
            if 0 < c < SPALTEN - 1:
                pkt += funke("haus", [24, 34, 30, 26][c % 4], [36, 40, 31, 46][c % 4], (240, 255, 255))
        elif r == 3:  # ins Haus zurückziehen
            for n in ("hals", "fuehlerL", "fuehlerR"):
                lage[n] = L(-6, 3, 0, 1, 0.5)
            lage["fuss"] = L(2, 0, 0, 0.8, 1)
            lage = misch(lage, runter(c))
            offen = c < 1
        else:
            return None
        if r != 3 or c < 3:
            pkt += auge("hals", 45, 48, not offen) + wange("hals", 47, 52)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Feendrache ────────────────────────────────────────────────────────────

@wesen
def feendrache():
    schuppe, fluegel, bauch = "#5fc8a8", "#f7a1b0", "#e8f0b0"
    kg = (34, 40)
    teile = [
        eck("fluegelH", "#e48aa0", 0, [(28, 38), (22, 22), (13, 20), (19, 33)], gelenk=(28, 38)),
        kap("schwanz", schuppe, 1, (22, 45), (11, 41), 2.2, gelenk=(22, 45)),
        kap("schwanzspitze", schuppe, 1, (11, 41), (6, 34), 1.5, gelenk=(22, 45)),
        kap("beinH", schuppe, 1, (26, 49), (25, 54), 1.6),
        ell("koerper", schuppe, 2, 29, 44, 8, 6),
        ell("bauch", bauch, 3, 31, 47, 5, 3, kante=False),
        kap("horn", "#f2d45a", 3, (37, 31), (35, 26), 1, gelenk=kg),
        ell("kopf", schuppe, 4, 39, 36, 6, 5.5, gelenk=kg),
        ell("schnauze", schuppe, 5, 44, 38.5, 3.2, 2.5, gelenk=kg),
        kap("beinV", schuppe, 5, (33, 49), (34, 54), 1.6),
        eck("fluegelV", fluegel, 6, [(31, 39), (30, 21), (39, 23), (35, 36)], gelenk=(31, 39)),
    ]

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        flach = 1
        if r == 0:  # schweben: sanfter Flügelschlag
            f = -10 * (1 - math.cos(TAU * c / SPALTEN))
            offen = c != 6
        elif r == 1:  # fliegen: kräftiger Schlag
            f = -17.5 + 27.5 * math.cos(TAU * c / SPALTEN)
            lage["schwanz"] = lage["schwanzspitze"] = L(0, 0, 6 * math.cos(TAU * c / SPALTEN))
        elif r == 2:  # Funken pusten
            h = huelle(c)
            f = -15 * h
            for n in ("kopf", "schnauze", "horn"):
                lage[n] = L(0, 0, -10 * h)
            if 2 <= c <= 5:
                pkt += funke("schnauze", 49 + 2 * (c - 1), 37 - (c - 1) // 2 - 1, (255, 220, 120))
        elif r == 3:  # Flügel anlegen, Kopf senken
            d = runter(c)
            f = 35 * d
            flach = 1 - 0.4 * d
            lage["*"] = L(0, 0, 0, 1, 1 - 0.08 * d)
            for n in ("kopf", "schnauze", "horn"):
                lage[n] = L(0, 2 * d, 12 * d)
            offen = c < 3
        else:
            return None
        lage["fluegelV"] = L(0, 0, f, 1, flach)
        lage["fluegelH"] = L(0, 0, -f * 0.8, 1, flach)
        pkt += auge("kopf", 39, 34, not offen) + wange("kopf", 41, 38)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Wolkenschaf ───────────────────────────────────────────────────────────

@wesen
def wolkenschaf():
    hell, weich, schatten, gesicht, ohr, bein = "#f8f6ff", "#ebe8fa", "#d8d4f0", "#f2dcc8", "#e2bfa6", "#4a3e5a"
    kg = (44, 40)
    teile = [
        kap("bein1", bein, 0, (25, 47), (25, 53), 1.5),
        kap("bein2", bein, 0, (31, 48), (31, 54), 1.5),
        kap("bein3", bein, 0, (37, 48), (37, 54), 1.5),
        kap("bein4", bein, 0, (42, 46), (42, 52), 1.5),
        ell("puschel", schatten, 1.5, 16, 41, 4.5, 4),
        ell("w1", hell, 2, 22, 37, 8, 7),
        ell("w2", weich, 2.1, 31, 32, 9, 8),
        ell("w3", hell, 2.2, 40, 35, 8, 7),
        ell("w4", weich, 2.3, 26, 44, 9, 6),
        ell("w5", hell, 2.4, 36, 44, 9, 6),
        ell("ohr", ohr, 3, 42, 35, 3.6, 1.6, -30, gelenk=kg),
        ell("kopf", gesicht, 4, 47.5, 39, 5.5, 6, gelenk=kg),
        ell("schopf", weich, 5, 46, 33, 4.2, 3, gelenk=kg),
    ]
    beine = ("bein1", "bein2", "bein3", "bein4")
    wolle = ("w1", "w2", "w3", "w4", "w5", "puschel")
    kopf = ("kopf", "ohr", "schopf")

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            for i, n in enumerate(wolle):
                g = 1 + 0.035 * welle(c) * (1 if i % 2 else -1)
                lage[n] = L(0, 0, 0, g, 2 - g)
            offen = c != 6
        elif r == 1:  # traben
            w = 28 * welle(c)
            for i, n in enumerate(beine):
                lage[n] = L(0, 0, w if i % 2 else -w)
            for n in kopf:
                lage[n] = L(0, 0, 3 * welle(c))
            lage["puschel"] = L(0, 0, 8 * welle(c))
        elif r == 2:  # aufplustern
            h = huelle(c)
            g = 1 + 0.1 * h
            for n in wolle:
                lage[n] = L(0, 0, 0, g, g)
            for n in kopf:
                lage[n] = L(0, -h, -8 * h)
            if 2 <= c <= 5:
                pkt += funke("w2", [26, 21, 17, 17][c - 2], [24, 21, 18, 16][c - 2], (255, 255, 255))
        elif r == 3:  # Beine einziehen, Kopf ablegen
            for n in beine:
                lage[n] = L(0, 0, 0, 1, 0.3)
            for n in kopf:
                lage[n] = L(-1, 2, 15)
            lage = misch(lage, runter(c))
            offen = c < 3
        else:
            return None
        pkt += auge("kopf", 48, 37, not offen) + wange("kopf", 50, 41)
        pkt += [("kopf", 52, 40, (230, 140, 150)), ("kopf", 52, 41, (230, 140, 150))]
        pkt += [(n, x, 53 + (n in ("bein2", "bein3")), (40, 30, 50)) for n, x in (("bein1", 25), ("bein2", 31), ("bein3", 37), ("bein4", 42))]
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Moosling ──────────────────────────────────────────────────────────────

@wesen
def moosling():
    moos, hell = "#6a9a4a", "#86b85a"
    teile = [
        ell("fussL", "#6a4a3a", 1, 27, 59.5, 3, 1.8),
        ell("fussR", "#6a4a3a", 1, 37, 59.5, 3, 1.8),
        ell("huegel", moos, 2, 32, 51, 12, 9),
        ell("tuff1", hell, 3, 25, 45, 5, 3.5),
        ell("tuff2", hell, 3, 36, 43, 6, 3.5),
        ell("tuff3", hell, 3, 42, 50, 3.5, 3),
        kap("stiel", "#4a7a3a", 4, (33, 41), (33, 36), 0.8, gelenk=(33, 42)),
        ell("bluete", "#f7a1b0", 5, 33, 35, 2.2, 2, gelenk=(33, 42)),
    ]

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            lage["huegel"] = L(0, 0, 0, 1, 1 + 0.03 * welle(c))
            offen = c != 6
        elif r == 1:  # watscheln: zwei Schritte
            lage["*"] = L([0, 0.5, 1, 1.5, 2, 1.5, 1, 0.5][c], -[0, 1, 1, 0, 0, 1, 1, 0][c], 0, 1, 1)
            lage["fussL"] = L(0, -2 * (c in (1, 2)))
            lage["fussR"] = L(0, -2 * (c in (5, 6)))
        elif r == 2:  # die Blüte wächst
            h = huelle(c)
            lage["stiel"] = L(0, -4 * h)
            lage["bluete"] = L(0, -4 * h, 0, 1 + 0.5 * h, 1 + 0.5 * h)
            if c in (3, 4):
                pkt += funke("bluete", 38, 30, (255, 220, 235))
        elif r == 3:
            lage = misch({"*": L(0, 0, 0, 1.06, 0.86)}, runter(c))
            offen = c < 3
        else:
            return None
        pkt += auge("huegel", 29, 50, not offen) + auge("huegel", 35, 50, not offen) + wange("huegel", 38, 54)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Elwedritsche ──────────────────────────────────────────────────────────

@wesen
def elwedritsche():
    feder, dunkel, orange, horn = "#a8845a", "#7a5a3a", "#f2a03a", "#e8dcc0"
    kg = (34, 42)
    teile = [
        eck("schwanz", dunkel, 1, [(18, 42), (7, 33), (9, 45), (18, 49)], gelenk=(18, 45)),
        kap("beinL", orange, 1, (25, 52), (25, 60), 1.2),
        kap("beinR", orange, 1, (30, 52), (31, 60), 1.2),
        ell("koerper", feder, 2, 27, 46, 11, 8),
        ell("fluegel", "#8a6a44", 3, 24, 44, 7, 4.5, -15, gelenk=(29, 42)),
        kap("geweih1", horn, 3, (35, 32), (33, 24), 1.5, gelenk=kg),
        kap("geweih2", horn, 3, (34, 27), (30, 25), 1.3, gelenk=kg),
        kap("geweih3", horn, 3, (39, 32), (41, 24), 1.5, gelenk=kg),
        kap("geweih4", horn, 3, (40, 27), (44, 25), 1.3, gelenk=kg),
        ell("kopf", feder, 4, 37, 36, 5.5, 5.5, gelenk=kg),
        ell("schnabel", orange, 5, 43, 38, 4, 1.8, gelenk=kg),
    ]
    kopfteile = ("kopf", "schnabel", "geweih1", "geweih2", "geweih3", "geweih4")

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            for n in kopfteile:
                lage[n] = L(0, 0, 3 * welle(c))
            offen = c != 6
        elif r == 1:  # staksen
            w = 18 * welle(c)
            lage["beinL"] = L(0, 0, w)
            lage["beinR"] = L(0, 0, -w)
            lage["*"] = L(0, 0.5 * abs(welle(c)), 0)
            lage["schwanz"] = L(0, 0, 6 * welle(c))
        elif r == 2:  # zweimal mit den Flügeln schlagen
            lage["fluegel"] = L(0, 0, -40 * [0, 0.6, 1, 0.5, 0.2, 0.8, 0.6, 0.15][c])
            hoch = 0 < c < SPALTEN - 1
            for n in kopfteile:
                lage[n] = L(0, -1 * hoch, -10 * hoch)
        elif r == 3:  # hinhocken
            lage["*"] = L(0, 5, 0, 1.03, 1)
            lage["beinL"] = lage["beinR"] = L(0, -5, 0, 1, 0.1)
            lage = misch(lage, runter(c))
            offen = c < 3
        else:
            return None
        pkt += auge("kopf", 37, 34, not offen) + wange("kopf", 39, 38)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Gartenschildkröte ─────────────────────────────────────────────────────

@wesen
def gartenschildkroete():
    haut, panzer, rand, gras = "#9ab86a", "#6a8a3a", "#c8b070", "#7fb455"
    kg = (47, 51)
    teile = [
        ell("beinH1", haut, 1, 28, 58, 3.5, 3),
        ell("beinV1", haut, 1, 46, 58, 3.5, 3),
        ell("kopf", haut, 2, 53, 48, 5.5, 4.5, gelenk=kg),
        ell("hals", haut, 2, 48, 51, 4, 3, gelenk=kg),
        ell("panzer", panzer, 3, 32, 49, 17, 11),
        kap("unterpanzer", rand, 4, (17, 55), (47, 55), 2.6),
        ell("beinH2", haut, 5, 21, 58, 3.5, 3),
        ell("beinV2", haut, 5, 40, 58, 3.5, 3),
        ell("rasen1", gras, 5, 26, 38.5, 6, 3),
        ell("rasen2", gras, 5, 37, 37.5, 7, 3.5),
        kap("stiel", "#4a7a3a", 6, (35, 36), (35, 31), 0.8, gelenk=(35, 37)),
        ell("bluete1", "#f2d45a", 7, 35, 30.5, 2.4, 2.2, gelenk=(35, 37)),
        ell("bluete2", "#f7a1b0", 7, 25, 34.5, 2, 2, gelenk=(25, 38)),
        ell("pilz", "#d24a3a", 7, 42, 34.5, 2.4, 1.6, gelenk=(42, 37)),
    ]
    kopf = ("kopf", "hals")
    blueten = ("stiel", "bluete1", "bluete2", "pilz")

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            for n in kopf:
                lage[n] = L(0, 0, 3 * welle(c))
            offen = c != 6
        elif r == 1:  # gemächlich schreiten
            w = 1.5 * welle(c)
            lage["beinH1"] = lage["beinV2"] = L(w, -abs(w) / 1.5)
            lage["beinH2"] = lage["beinV1"] = L(-w, 0)
            for n in kopf:
                lage[n] = L(0.8 * welle(c), 0)
        elif r == 2:  # der Garten blüht auf
            g = 1 + 0.45 * huelle(c)
            for n in blueten:
                lage[n] = L(0, -(g - 1) * 3, 0, g, g)
            if c in (2, 3, 4):
                pkt += funke("panzer", [30, 44, 36][c - 2], [26, 28, 24][c - 2], (255, 240, 170))
        elif r == 3:  # in den Panzer zurückziehen
            for n in kopf:
                lage[n] = L(-6, 1)
            for n in ("beinH1", "beinV1", "beinH2", "beinV2"):
                lage[n] = L(0, -2, 0, 1, 0.5)
            lage = misch(lage, runter(c))
            offen = c < 1
        else:
            return None
        d = (74, 98, 44)
        pkt += [("panzer", x, y, d) for x, y in ((24, 45), (25, 46), (31, 43), (32, 44), (39, 45), (40, 46), (28, 50), (36, 50), (35, 50))]
        if r != 3 or c < 4:
            pkt += auge("kopf", 54, 46, not offen) + wange("kopf", 55, 50)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Sternenhirsch ─────────────────────────────────────────────────────────

@wesen
def sternenhirsch():
    fell, dunkel, gesicht, eis = "#4a5ca8", "#33407a", "#7486cc", "#bfefff"
    kg = (42, 38)
    teile = [
        kap("beinHH", dunkel, 1, (20, 46), (20, 60), 2),
        kap("beinVH", dunkel, 1, (40, 46), (41, 60), 2),
        ell("schwanz", "#f2f4ff", 2, 16, 38, 3, 2),
        ell("koerper", fell, 3, 30, 42, 15, 7.5),
        kap("hals", fell, 4, (41, 39), (46, 26), 4, gelenk=kg),
        ell("ohr", gesicht, 5, 44, 20, 3.4, 1.5, -30, gelenk=kg),
        kap("g1", eis, 5, (47, 20), (44, 10), 1.6, gelenk=kg, leuchtet=True),
        kap("g2", eis, 5, (45, 14), (40, 10), 1.3, gelenk=kg, leuchtet=True),
        kap("g3", eis, 5, (44, 10), (46, 4), 1.3, gelenk=kg, leuchtet=True),
        kap("g4", eis, 5, (50, 20), (53, 10), 1.6, gelenk=kg, leuchtet=True),
        kap("g5", eis, 5, (52, 13), (57, 10), 1.3, gelenk=kg, leuchtet=True),
        kap("g6", eis, 5, (53, 10), (52, 4), 1.3, gelenk=kg, leuchtet=True),
        kap("beinHV", fell, 6, (24, 46), (24, 60), 2.2),
        kap("beinVV", fell, 6, (44, 46), (45, 60), 2.2),
        ell("kopf", gesicht, 6, 49, 24, 5, 4.5, gelenk=kg),
        ell("schnauze", gesicht, 7, 54, 26, 3, 2.5, gelenk=kg),
    ]
    kopfteile = ("hals", "ohr", "kopf", "schnauze", "g1", "g2", "g3", "g4", "g5", "g6")

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            a = welle(c)
            lage["koerper"] = L(0, 0, 0, 1, 1 + 0.03 * a)
            for n in kopfteile:
                lage[n] = L(0, 0, 2 * a)
            offen = c != 6
        elif r == 1:  # schreiten
            w = 18 * welle(c)
            lage["beinHH"] = lage["beinVV"] = L(0, 0, w)
            lage["beinHV"] = lage["beinVH"] = L(0, 0, -w)
            lage["*"] = L(0, 0.6 * abs(welle(c)))
        elif r == 2:  # Kopf heben, das Geweih funkelt
            for n in kopfteile:
                lage[n] = L(0, 0, -12 * huelle(c))
            if 0 < c < SPALTEN - 1:
                pkt += funke("g4", 53, 9) if c % 2 else funke("g1", 44, 9)
        elif r == 3:  # niederlegen
            for n in ("beinHH", "beinVH", "beinHV", "beinVV"):
                lage[n] = L(0, 0, 0, 1, 0.35)
            for n in kopfteile + ("koerper", "schwanz"):
                lage[n] = L(0, 9, 0)
            for n in kopfteile:
                lage[n] = L(-1, 11, 12)
            lage = misch(lage, runter(c))
            offen = c < 3
        else:
            return None
        stern = (255, 246, 190)
        pkt += [("koerper", x, y, stern) for x, y in ((22, 39), (26, 37), (31, 40), (36, 38), (29, 44), (34, 43))]
        pkt += auge("kopf", 49, 22, not offen) + wange("kopf", 51, 26)
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Himmelswal ────────────────────────────────────────────────────────────

@wesen
def himmelswal():
    blau, dunkel, bauch, wolke = "#5b8fd6", "#4a78c0", "#e6eef8", "#ffffff"
    sg = (18, 38)
    teile = [
        kap("schwanz", blau, 1, (19, 38), (11, 31), 4.2, gelenk=sg),
        kap("schwanz2", blau, 1, (11, 31), (8.5, 23), 2.6, gelenk=sg),
        # Fluke als Walschwanz: zwei Flügel mit Kerbe, sitzt auf der Schwanzspitze
        eck("fluke", blau, 1.2, [(8.5, 25), (4, 22), (0.5, 17), (4.5, 16.5), (8.5, 19.5), (12.5, 16.5), (16.5, 17), (13, 22)], gelenk=sg),
        ell("kopf", blau, 2, 39, 35, 22, 13.5, -4),
        ell("bauch", bauch, 3, 42, 44, 17, 5, -4, kante=False),
        # Brustflosse an der Flanke, knapp über der Bauchkante
        ell("flosse", dunkel, 4, 36, 46.5, 6.5, 2.6, -28, gelenk=(41, 43)),
        ell("wolkeA", wolke, 0.5, 18, 47, 5, 3.5),
        ell("wolkeB", wolke, 0.5, 24, 48.5, 5, 3),
        ell("wolkeC", wolke, 0.5, 12.5, 48.5, 3.5, 2.5),
    ]
    schwanz = ("schwanz", "schwanz2", "fluke")

    def posen(r, c):
        lage, pkt, offen = {}, [], True
        if r == 0:
            a = welle(c)
            lage["kopf"] = L(0, 0, 0, 1, 1 + 0.015 * a)
            for n in schwanz:
                lage[n] = L(0, 0, 4 * a)
            offen = c != 6
        elif r == 1:  # schwimmen: Schwanzschlag, die Wolken bleiben zurück
            for n in schwanz:
                lage[n] = L(0, 0, 14 * welle(c))
            lage["flosse"] = L(0, 0, -18 * welle(c))
            for n in ("wolkeA", "wolkeB", "wolkeC"):
                lage[n] = L(-0.8 * c, 0)
        elif r == 2:  # Fontäne
            hoch = round(11 * huelle(c))
            if hoch:
                f = (200, 236, 255, 255)
                # Fontäne wächst aus dem Blasloch, oben sprüht sie zur Seite
                pkt += [("kopf", 44, 22 - d, f) for d in range(hoch + 1)]
                pkt += [("kopf", 44 + dx, 21 - hoch + dy, f) for dx, dy in ((-1, -1), (1, -1), (-2, -2), (2, -2), (-3, -1), (3, -1))]
            offen = c not in (3, 4)
        elif r == 3:
            lage = misch({"*": L(0, 0, 0, 1.01, 0.97)}, runter(c))
            offen = c < 3
        else:
            return None
        # Furchen am Bauch, Auge, Wange, Lächeln
        furche = (150, 175, 215)
        pkt += [("bauch", x, y, furche) for y, x0, x1 in ((44, 34, 50), (46, 37, 49)) for x in range(x0, x1)]
        pkt += auge("kopf", 51, 32, not offen) + wange("kopf", 53, 36)
        pkt += [("kopf", 54 + i, 39 - (i == 3), (40, 60, 110)) for i in range(4)]
        return lage, pkt
    return {"teile": teile, "posen": posen}


# ── Angaben für kreaturen.json (Gruppe »fantasie«) ────────────────────────

H, U, S_, E = "haeufig", "ungewoehnlich", "selten", "episch"
ANGABEN = {
    "pilzwichtel": ("Pilzwichtel", H, False, "Ausgedacht: Pilzwichtel wohnen unter ihrem eigenen Hut und kommen nur bei Stille heraus."),
    "kristallschnecke": ("Kristallschnecke", H, False, "Ausgedacht: Ihr Haus wächst aus Kristall und leuchtet, wenn es ruhig ist."),
    "greif": ("Greif", U, False, "Halb Adler, halb Löwe: Der Greif bewacht in Sagen Gold und Schätze."),
    "feendrache": ("Feendrache", H, True, "Ausgedacht: so klein wie eine Libelle und harmlos – er pustet nur Funken statt Feuer."),
    "laternenfrosch": ("Laternenfrosch", H, False, "Ausgedacht: Seine Kehle leuchtet wie eine Laterne, wenn er leise quakt."),
    "wolkenschaf": ("Wolkenschaf", H, True, "Ausgedacht: Sein Fell ist so leicht, dass es über die Wiese schwebt."),
    "moosling": ("Moosling", H, False, "Ausgedacht: Ein Moosling sieht aus wie ein Mooshügel – bis er blinzelt."),
    "elwedritsche": ("Elwedritsche", U, False, "Ein Fabelvogel aus der Pfalz: halb Huhn, halb Ente, mit Geweih – man fängt ihn nur nachts mit Sack und Laterne."),
    "gartenschildkroete": ("Gartenschildkröte", U, False, "Ausgedacht: Sie ist so langsam, dass auf ihrem Panzer ein kleiner Garten wächst."),
    "sternenhirsch": ("Sternenhirsch", S_, False, "Ausgedacht: Sein Fell trägt ein Sternbild, und das Geweih glitzert wie Eis."),
    "himmelswal": ("Himmelswal", E, True, "Ausgedacht: Er schwimmt durch die Wolken und singt so tief, dass man es nur im Bauch spürt."),
}


def als_index(b):
    """RGBA-Bogen → P-Bild mit Index 0 durchsichtig (wie die KI-Bögen)"""
    a = np.array(b)
    farben = sorted({tuple(p[:3]) for p in a.reshape(-1, 4) if p[3]})
    nr = {f: i + 1 for i, f in enumerate(farben)}
    idx = np.zeros(a.shape[:2], np.uint8)
    for y, x in zip(*np.nonzero(a[:, :, 3])):
        idx[y, x] = nr[tuple(a[y, x, :3])]
    p = Image.fromarray(idx, "P")
    p.putpalette([0, 0, 0] + [v for f in farben for v in f])
    return p


def sichern(bild, pfad, **k):
    """PNG speichern; unter Windows sperrt ein Dateiwächter die Datei manchmal kurz"""
    for versuch in range(8):
        try:
            bild.save(pfad, **k)
            return
        except OSError:
            if versuch == 7:
                raise
            time.sleep(0.3)


def fuss_von(b):
    """unterste deckende Zeile der Ruhe-Bilder (Zeile 0)"""
    a = np.array(b)[:N, :, 3]
    return int(max(np.nonzero(a[:, c * N:(c + 1) * N].any(axis=1))[0].max() for c in range(SPALTEN)))


# zweite Bewegung (Zeile 4)
ZWEIT = {"greif": "fliegen"}


def eintragen(neu):
    with open(JSON_DATEI, encoding="utf-8") as f:
        d = json.load(f)
    d["gruppen"]["fantasie"] = "Fantasie"
    alt = {e["id"]: e for e in d["kreaturen"]}
    for kid, fuss in neu:
        name, selt, fliegt, info = ANGABEN[kid]
        e = {**alt.get(kid, {}), "id": kid, "name": name, "gruppe": "fantasie", "seltenheit": selt, "info": info, "fuss": fuss}
        e.pop("fliegt", None)
        if fliegt:
            e["fliegt"] = True
        # alle eigenen Wesen ruhen sich aus (Zeile 3)
        e["ruht"] = True
        e.pop("zweit", None)
        if kid in ZWEIT:
            e["zweit"] = ZWEIT[kid]
        if kid in alt:
            d["kreaturen"][d["kreaturen"].index(alt[kid])] = e
        else:
            d["kreaturen"].append(e)
    with open(JSON_DATEI, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)


# ── Aufruf ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    nur = sys.argv[2] if len(sys.argv) > 2 else None
    bilder, fertig = [], []
    for name, fn in WESEN.items():
        if nur and name != nur:
            continue
        b = bogen(fn())
        sichern(als_index(b), os.path.join(PNG_ORDNER, f"{name}.png"), optimize=True, transparency=0)
        bilder.append(b)
        fertig.append((name, fuss_von(b)))
        print("gezeichnet:", name)
    eintragen(fertig)
    if len(sys.argv) > 1 and bilder:
        je = 3
        v = Image.new("RGBA", (N * SPALTEN * je, N * ZEILEN * ((len(bilder) + je - 1) // je)), (232, 240, 224, 255))
        for i, b in enumerate(bilder):
            v.alpha_composite(b, (N * SPALTEN * (i % je), N * ZEILEN * (i // je)))
        v.resize((v.width * 2, v.height * 2), Image.NEAREST).save(sys.argv[1])
