"""Arktis: zehn Tiere als Figuren (siehe tiere.py)."""
import math

from tiere import (E, H, S, U, Figur, atmen, ducken, flattern, huelle, huepfen, liegen, rennen, runter, schlafen_im_treiben,
                   schritt, schwimmen, tier, treiben, welle)

DUNKEL = "#2f2a38"
ELFENBEIN = "#f3ecd8"
SCHNEE = (205, 225, 245)


def dreh(f, p, namen, pivot, grad, extra_rot=0):
    """Teile mit eigenem Gelenk drehen sich gemeinsam um einen fremden Drehpunkt"""
    gel = {t.name: t.gelenk for t in f.teile}
    a = math.radians(grad)
    co, si = math.cos(a), math.sin(a)
    for n in ((namen,) if isinstance(namen, str) else namen):
        x, y = gel[n][0] - pivot[0], gel[n][1] - pivot[1]
        p.setze(n, dx=x * co - y * si - x, dy=x * si + y * co - y, rot=grad + extra_rot)


def huckeln(vorn, hinten, weit=4, bogen=2.5):
    """Robbenkriechen: vorn streckt sich, hinten zieht nach, der Rücken wölbt sich"""
    def ablauf(p, c):
        v = 0.5 * (1 - math.cos(2 * math.pi * c / 8))
        p.setze(vorn, dx=weit * v)
        p.setze(hinten, dx=0.5 * weit * v, dy=-bogen * 4 * v * (1 - v))
    return ablauf


# ── Schneehase ────────────────────────────────────────────────────────────

@tier("arktis", "schneehase", "Schneehase", H, 0.11, "Seine breiten, behaarten Pfoten wirken wie Schneeschuhe.")
def schneehase():
    fell, grau, spitze, innen = "#ebe8df", "#cfccc4", "#3b3540", "#e8c4c0"
    kg, G = (38, 44), (26, 56)
    f = Figur()
    f.ell("schwanz", "#f4f2ec", 2.1, 15.5, 50, 3.6, 3.4, gelenk=G)
    f.ell("fussHF", grau, 1, 26, 58.6, 6.5, 2.2, gelenk=(26, 52))
    f.ell("fussVF", grau, 1, 37, 58.8, 2.8, 1.6, gelenk=(36, 50))
    f.ell("koerper", fell, 2, 28, 49, 12, 9, -10, gelenk=G)
    f.ell("schenkel", fell, 3, 24, 51, 6.5, 6.5, gelenk=(24, 52))
    f.ell("fussH", fell, 3.1, 24, 58.6, 7, 2.2, gelenk=(24, 52))
    f.kap("beinV", fell, 3, (36, 51), (37, 58.4), 1.9, gelenk=(36, 50))
    f.ell("pfoteV", fell, 3.1, 38, 59, 3.2, 1.6, gelenk=(36, 50))
    f.ell("ohrF", grau, 3.8, 35, 29.5, 2.4, 8, 8, gelenk=kg)
    f.ell("spitzeF", spitze, 3.9, 34.3, 23.4, 1.9, 1.6, 8, kante=False, gelenk=kg)
    f.ell("kopf", fell, 4, 38.5, 43, 7.5, 6.6, gelenk=kg)
    f.ell("schnauze", "#f4f2ec", 4.5, 44, 46, 3.2, 2.6, gelenk=kg)
    f.ell("ohr", fell, 4.2, 40.5, 29.5, 2.5, 8.5, 12, gelenk=kg)
    f.ell("ohrinnen", innen, 4.3, 40.7, 31, 1, 5, 12, kante=False, gelenk=kg)
    f.ell("spitze", spitze, 4.4, 39.8, 22.8, 1.9, 1.6, 12, kante=False, gelenk=kg)
    f.punkt("schnauze", 46, 45, (60, 44, 56))
    f.auge("kopf", 40, 41)
    f.wange("kopf", 37, 46)
    kopf = ("kopf", "schnauze", "ohr", "ohrinnen", "spitze", "ohrF", "spitzeF")
    hinten = ("schenkel", "fussH", "fussHF")
    vorn = ("beinV", "pfoteV", "fussVF")
    ohren = ("ohr", "ohrinnen", "spitze", "ohrF", "spitzeF")
    oben = ("koerper", "schwanz", "beinV", "pfoteV", "fussVF") + kopf

    def ruhe(p, c):
        atmen("koerper", kopf, "schwanz", 0.03, 1, 4)(p, c)
        p.setze(ohren, rot=-4 * welle(c))

    def aufrichten(p, c):  # aufrecht stellen und schnuppern
        h = huelle(c)
        dreh(f, p, oben, G, -34 * h)
        p.setze(vorn, rot=30 * h)
        p.setze(kopf, dy=-0.8 * h * abs(welle(2 * c)), rot=-5 * h * welle(2 * c))
        p.setze(ohren, rot=-6 * h)

    f.ruhig = ruhe
    f.bewegen = huepfen(7, hinten, kopf, "schwanz")
    f.aktion = aufrichten
    f.ausruhen = ducken(1.05, 0.82, kopf, 2, 8)
    f.zweit = ("rennen", rennen(hinten, vorn, 36, "schwanz", kopf, 3, 1.1))
    return f


# ── Polarfuchs ────────────────────────────────────────────────────────────

@tier("arktis", "polarfuchs", "Polarfuchs", H, 0.13, "Im Sommer ist sein Fell braun, im Winter schneeweiß.")
def polarfuchs():
    fell, grau, pfote, spitze = "#ece9e2", "#c8c8cc", "#4a4450", "#3a3440"
    kg, sg = (43, 38), (19, 45)
    f = Figur()
    f.ell("schwanz", "#e8e6e6", 0.5, 13.5, 43, 9.5, 5.4, -22, gelenk=sg)
    f.ell("schwanzspitze", "#b4b8c6", 0.6, 6.4, 40.6, 2.4, 2.4, -22, kante=False, gelenk=sg)
    f.kap("beinHF", grau, 1, (21, 48), (21, 58.6), 2.0)
    f.ell("pfoteHF", pfote, 1.1, 21.8, 59.6, 2.6, 1.3, gelenk=(21, 48))
    f.kap("beinVF", grau, 1, (35, 48), (36, 58.6), 2.0)
    f.ell("pfoteVF", pfote, 1.1, 36.8, 59.6, 2.6, 1.3, gelenk=(35, 48))
    f.ell("koerper", fell, 2, 28, 45, 12.5, 7.6, gelenk=(28, 45))
    f.kap("beinH", fell, 3, (24, 49), (24, 58.6), 2.3)
    f.ell("pfoteH", pfote, 3.1, 24.8, 59.6, 2.8, 1.3, gelenk=(24, 49))
    f.kap("beinV", fell, 3, (39, 49), (40, 58.6), 2.3)
    f.ell("pfoteV", pfote, 3.1, 40.8, 59.6, 2.8, 1.3, gelenk=(39, 49))
    f.kap("hals", fell, 3.5, (37, 44), (42, 39), 5.5, gelenk=kg)
    f.eck("ohrF", grau, 3.7, [(38, 33), (38.5, 22.5), (44, 32)], gelenk=kg)
    f.eck("snh", grau, 3.8, [(48, 36), (58, 40), (48, 43)], gelenk=kg)
    f.ell("kopf", fell, 4, 44, 37.5, 8.2, 7, gelenk=kg)
    f.eck("schnauze", fell, 4.2, [(48, 33.5), (58, 39.5), (48, 42.8)], gelenk=kg)
    f.eck("ohr", fell, 4.3, [(41, 33), (42.5, 21.5), (48, 31.5)], gelenk=kg)
    f.eck("ohrspitze", spitze, 4.4, [(42.0, 26.3), (42.5, 21.5), (45.2, 27.2)], kante=False, gelenk=kg)
    f.ell("nase", spitze, 4.5, 57.6, 39.4, 1.5, 1.4, gelenk=kg)
    f.auge("kopf", 47, 35)
    f.wange("kopf", 44, 40)
    kopf = ("hals", "ohrF", "kopf", "schnauze", "ohr", "ohrspitze", "nase", "snh")
    schwanz = ("schwanz", "schwanzspitze")
    a = ("beinH", "pfoteH", "beinVF", "pfoteVF")
    b = ("beinV", "pfoteV", "beinHF", "pfoteHF")
    vorn = ("beinV", "pfoteV", "beinVF", "pfoteVF")

    def sprung(p, c):  # Mäusesprung: hoch hinauf, Kopf zuerst in den Schnee
        hoch = (0, 1.5, 9, 11, 6, 0, 0, 0)[c]
        ein = (0, 0, 0.2, 0.7, 1, 1, 0.45, 0.1)[c]
        p.alle(dy=-hoch)
        p.setze(kopf, rot=46 * ein, dy=1.5 * ein)
        p.setze(vorn, rot=-26 * ein)
        p.setze(("beinH", "pfoteH", "beinHF", "pfoteHF"), rot=18 * ein)
        p.setze(schwanz, rot=-26 * ein)
        p.setze("koerper", sy=1 + 0.05 * (hoch > 8))
        if c in (5, 6):
            for x, y in ((46, 52), (51, 49), (56, 51), (60, 54)) if c == 5 else ((48, 49), (55, 46), (59, 50)):
                p.punkt("koerper", x, y, SCHNEE)

    f.ruhig = atmen("koerper", kopf, schwanz, 0.03, 2, 5)
    f.bewegen = schritt(a, b, 18, schwanz, kopf, 0.6, 7, 1.5)
    f.aktion = sprung
    f.ausruhen = liegen(a + b, 5, kopf, 2, 10, 0.35, schwanz, -18)
    f.zweit = ("rennen", rennen(a, b, 34, schwanz, kopf, 2, 1.02))
    return f


# ── Robbe ─────────────────────────────────────────────────────────────────

@tier("arktis", "robbe", "Robbe", H, 0.15, "Robben können über eine Stunde lang die Luft anhalten.")
def robbe():
    fell, dunkel, hell, fleck = "#9aa5b6", "#78849a", "#c9d1dc", "#5f6a7e"
    VG = (30, 54)
    f = Figur()
    f.eck("heck", dunkel, 1, [(9, 53), (3, 49), (4.5, 54.5), (2, 59.5), (9.5, 58.5)], gelenk=(10, 55))
    f.ell("hinten", fell, 2, 22, 52, 15, 8)
    for i, (x, y) in enumerate(((14, 50), (21, 47), (27, 49), (18, 54))):
        f.ell(f"fleck{i}", fleck, 2.5, x, y, 1.8, 1.2, kante=False)
    f.ell("vorn", fell, 2.1, 37, 50, 13, 10, gelenk=VG)
    f.ell("bauch", hell, 2.2, 38, 56, 8, 3, kante=False, gelenk=VG)
    f.ell("kopf", fell, 4, 47, 40, 8, 7.5, gelenk=VG)
    f.ell("schnauze", hell, 4.2, 52.5, 43.5, 4.2, 3.4, gelenk=VG)
    f.ell("nase", "#2f2a38", 4.4, 56.4, 41.8, 1.8, 1.4, gelenk=VG)
    f.ell("flosse", dunkel, 5, 40, 55, 6.5, 2.8, 32, gelenk=(37, 51))
    f.punkt("schnauze", 55, 45, (60, 56, 70))
    f.punkt("schnauze", 56, 46, (60, 56, 70))
    f.auge("kopf", 49, 37)
    f.wange("kopf", 46, 42)
    kopf = ("kopf", "schnauze", "nase")
    vorn = ("vorn", "bauch") + kopf
    hinten = ("hinten", "heck", "fleck0", "fleck1", "fleck2", "fleck3")

    def ruhe(p, c):
        atmen(("hinten", "vorn"), (), "heck", 0.03, 0, 5)(p, c)
        p.setze(kopf, dy=-0.5 * welle(c))
        if c == 6:
            p.offen = False

    def bewegen(p, c):
        huckeln(vorn + ("flosse",), hinten, 4, 2.5)(p, c)
        p.setze("heck", rot=8 * welle(c))
        p.setze("flosse", rot=-14 * welle(c))

    def klatschen(p, c):  # Nase hoch, Flosse klatscht
        h = huelle(c)
        dreh(f, p, vorn, VG, -17 * h)
        dreh(f, p, "flosse", VG, -17 * h, extra_rot=-24 * h * abs(welle(2 * c)))
        p.setze("flosse", dx=-1.5 * h * abs(welle(2 * c)), dy=-3 * h * abs(welle(2 * c)))
        p.setze("heck", rot=6 * h * welle(2 * c))

    f.ruhig = ruhe
    f.bewegen = bewegen
    f.aktion = klatschen
    f.ausruhen = ducken(1.02, 0.86, kopf, 0.5, 1.5)
    return f


# ── Rentier ───────────────────────────────────────────────────────────────

@tier("arktis", "rentier", "Rentier", H, 0.27, "Bei Rentieren tragen auch die Weibchen ein Geweih.")
def rentier():
    fell, dunkel, hell, geweih, geweih2 = "#9c7a58", "#6e5440", "#efe6d6", "#e0cda2", "#bba67c"
    kg = (46, 28)
    f = Figur()
    f.ell("schwanz", hell, 0.5, 14, 33, 2.6, 2.8)
    for n, x, xe in (("HF", 19, 18), ("VF", 38, 39)):
        f.kap("bein" + n, dunkel, 1, (x, 42), (xe, 58.8), 2.2)
        f.ell("huf" + n, DUNKEL, 1.1, xe, 59.7, 2.6, 1.4, gelenk=(x, 42))
    f.ell("koerper", fell, 2, 28, 38, 14, 9)
    f.ell("bauch", hell, 2.2, 28, 44, 9, 3.2, kante=False)
    for n, x, xe in (("H", 24, 24), ("V", 43, 44)):
        f.kap("bein" + n, fell, 3, (x, 43), (xe, 58.8), 2.5)
        f.ell("huf" + n, DUNKEL, 3.1, xe, 59.7, 2.9, 1.4, gelenk=(x, 43))
    f.kap("hals", fell, 3.5, (39, 34), (46, 26), 4.4, gelenk=kg)
    f.ell("kragen", hell, 3.6, 41, 32, 6, 7, gelenk=kg)
    f.kap("geweihF", geweih2, 4.0, (43, 22), (38, 11), 1.5, gelenk=kg)
    f.kap("zinkeF1", geweih2, 4.0, (40, 16), (34, 14.5), 1.3, gelenk=kg)
    f.kap("zinkeF2", geweih2, 4.0, (38, 11), (41.5, 5), 1.3, gelenk=kg)
    f.kap("zinkeF3", geweih2, 4.0, (38, 11), (33, 6), 1.3, gelenk=kg)
    f.ell("ohr", dunkel, 4.6, 43, 22.5, 3, 1.6, -35, gelenk=kg)
    f.ell("kopf", fell, 5, 48.5, 26, 6.2, 5.2, 12, gelenk=kg)
    f.ell("schnauze", hell, 5.2, 53.5, 28.5, 4, 3.2, 12, gelenk=kg)
    f.ell("nase", DUNKEL, 5.3, 56.8, 27.6, 1.7, 1.4, gelenk=kg)
    f.kap("geweih", geweih, 5.4, (46, 22), (50, 10), 1.6, gelenk=kg)
    f.kap("zinke1", geweih, 5.4, (47.5, 17), (55, 14.5), 1.5, gelenk=kg)
    f.kap("zinke2", geweih, 5.4, (49, 12), (46, 6), 1.5, gelenk=kg)
    f.kap("zinke3", geweih, 5.4, (50, 10), (56, 5.5), 1.5, gelenk=kg)
    f.kap("zinke4", geweih, 5.4, (46, 6), (43, 4.5), 1.3, gelenk=kg)
    f.auge("kopf", 49, 24)
    f.wange("kopf", 46, 28)
    geweihe = ("geweihF", "zinkeF1", "zinkeF2", "zinkeF3", "geweih", "zinke1", "zinke2", "zinke3", "zinke4")
    kopf = ("hals", "kragen", "ohr", "kopf", "schnauze", "nase") + geweihe
    a = ("beinHF", "hufHF", "beinV", "hufV")
    b = ("beinVF", "hufVF", "beinH", "hufH")

    def ruhe(p, c):
        atmen("koerper", kopf, "schwanz", 0.025, 1.5, 4)(p, c)
        p.setze("ohr", rot=10 * welle(2 * c))

    def schuetteln(p, c):  # Geweih schütteln, Vorderhuf scharrt im Schnee
        h = huelle(c)
        p.setze(kopf, rot=9 * h * welle(2 * c + 1) + 5 * h)
        p.setze(("beinV", "hufV"), rot=-30 * h * abs(welle(2 * c)))
        if c in (4, 6):
            p.punkt("koerper", 52, 59, SCHNEE)
            p.punkt("koerper", 55, 57, SCHNEE)

    def gehen(p, c):
        schritt(a, b, 14, "schwanz", kopf, 0.7, 6, 2)(p, c)

    f.ruhig = ruhe
    f.bewegen = gehen
    f.aktion = schuetteln
    f.ausruhen = liegen(a + b, 8, kopf, 2, 14)
    f.zweit = ("rennen", rennen(a, b, 32, "schwanz", kopf, 2.5, 1.06))
    return f


# ── Lemming ───────────────────────────────────────────────────────────────

@tier("arktis", "lemming", "Lemming", H, 0.06, "Lemminge bleiben den ganzen Winter wach – in Gängen unter der warmen Schneedecke.")
def lemming():
    fell, dunkel, bauch, rosa = "#c98d50", "#4d3426", "#efdcb8", "#e0a8a0"
    kg, G = (40, 47), (28, 57)
    f = Figur()
    f.ell("schwanz", dunkel, 0.5, 15, 53, 2.2, 2, gelenk=(17, 53))
    f.ell("fussHF", "#a8703c", 1, 26, 59, 3, 1.9, gelenk=(26, 56))
    f.ell("fussVF", "#a8703c", 1, 39, 59, 3, 1.9, gelenk=(39, 56))
    f.ell("koerper", fell, 2, 28, 50, 12.5, 9, gelenk=G)
    f.ell("bauch", bauch, 2.2, 31, 55, 9, 4, kante=False, gelenk=G)
    f.kap("streifen", dunkel, 2.5, (18, 45.5), (34, 43.8), 1.2, kante=False, gelenk=G)
    f.ell("fussH", fell, 3, 22, 59, 3.4, 2, gelenk=(22, 56))
    f.ell("fussV", fell, 3, 35, 59, 3.4, 2, gelenk=(35, 56))
    f.ell("ohr", dunkel, 3.9, 36, 40.2, 2.2, 2.2, gelenk=kg)
    f.ell("ohrinnen", rosa, 3.95, 36.2, 40.5, 1.1, 1.1, kante=False, gelenk=kg)
    f.ell("kopf", fell, 4, 40, 47, 8.5, 7.5, gelenk=kg)
    f.ell("schnauze", bauch, 4.5, 46.5, 50, 3.4, 2.7, gelenk=kg)
    f.punkt("schnauze", 49, 49, (50, 30, 30))
    f.auge("kopf", 42, 44)
    f.wange("kopf", 39, 49)
    kopf = ("ohr", "ohrinnen", "kopf", "schnauze")
    oben = ("koerper", "bauch", "streifen", "fussV", "fussVF") + kopf
    a = ("fussH", "fussVF")
    b = ("fussV", "fussHF")

    def huschen(p, c):  # schnelle kleine Schritte
        w = 28 * welle(2 * c)
        p.setze(a, rot=w)
        p.setze(b, rot=-w)
        p.alle(dy=-0.9 * abs(welle(2 * c)))
        p.setze("schwanz", rot=10 * welle(2 * c))
        p.setze(kopf, dy=0.4 * welle(2 * c + 2))

    def piepsen(p, c):  # aufrichten und quieken
        h = huelle(c)
        dreh(f, p, oben, G, -36 * h)
        p.setze(("fussV", "fussVF"), rot=40 * h)
        if h > 0.6:
            p.punkt("schnauze", 48, 52, (60, 30, 30))
            p.punkt("schnauze", 47, 52, (60, 30, 30))
            p.punkt("schnauze", 48, 53, (60, 30, 30))

    f.ruhig = atmen(("koerper", "bauch"), kopf, "schwanz", 0.04, 1.5, 6)
    f.bewegen = huschen
    f.aktion = piepsen
    f.ausruhen = ducken(1.06, 0.8, kopf, 2, 8)
    return f


# ── Walross ───────────────────────────────────────────────────────────────

@tier("arktis", "walross", "Walross", U, 0.17, "Mit seinen langen Stoßzähnen zieht sich das Walross aufs Eis.")
def walross():
    fell, dunkel, hell = "#a8805f", "#86624a", "#cba584"
    P = (26, 56)
    f = Figur()
    f.eck("heck", dunkel, 1, [(9, 52), (4, 49.5), (5, 54.5), (4, 59.5), (10, 58.5)], gelenk=(10, 55))
    f.ell("hinten", fell, 2, 23, 51, 15.5, 9.5)
    f.ell("vorn", fell, 2.1, 37, 48.5, 14, 11.5, gelenk=P)
    f.kap("falte", dunkel, 2.5, (28, 42), (26, 56), 0.7, kante=False, gelenk=P)
    f.ell("kopf", fell, 3, 47.5, 42, 9, 8, gelenk=P)
    f.ell("schnauze", hell, 3.3, 53.5, 46, 6, 5, gelenk=P)
    f.ell("nase", "#3b2c2c", 3.4, 57.4, 42.8, 2, 1.6, gelenk=P)
    f.kap("zahnF", ELFENBEIN, 3.2, (50.5, 49), (50.8, 58), 1.1, gelenk=P)
    f.kap("zahn", ELFENBEIN, 3.5, (54, 49), (55, 58.5), 1.3, gelenk=P)
    f.ell("flosse", dunkel, 5, 38, 56, 7, 3, 28, gelenk=(33, 52))
    for i, (x, y) in enumerate(((52, 47.5), (55, 49), (57, 47), (53, 50.5))):
        f.punkt("schnauze", x, y, (90, 60, 50))
    f.auge("kopf", 49, 38)
    f.wange("kopf", 45, 43)
    kopf = ("kopf", "schnauze", "nase", "zahnF", "zahn")
    vorn = ("vorn", "falte") + kopf
    hinten = ("hinten", "heck")

    def ruhe(p, c):
        atmen(("hinten", "vorn"), (), "heck", 0.025, 0, 5)(p, c)
        p.setze(kopf, dy=-0.4 * welle(c))
        if c == 6:
            p.offen = False

    def bewegen(p, c):
        huckeln(vorn + ("flosse",), hinten, 3.5, 3)(p, c)
        p.setze("flosse", rot=-18 * welle(c))
        p.setze("heck", rot=7 * welle(c))

    def aufbaeumen(p, c):  # Vorderkörper hoch, Stoßzähne zeigen
        h = huelle(c)
        dreh(f, p, vorn, P, -26 * h)
        dreh(f, p, "flosse", P, -26 * h, extra_rot=-30 * h)
        p.setze(vorn + ("flosse",), dx=3 * h)
        p.setze(kopf, rot=-8 * h * (1 + 0.4 * welle(2 * c)))
        p.setze("heck", rot=-6 * h)

    f.ruhig = ruhe
    f.bewegen = bewegen
    f.aktion = aufbaeumen
    f.ausruhen = ducken(1.02, 0.86, kopf, 0.5, 1.5)
    return f


# ── Eisbär ────────────────────────────────────────────────────────────────

@tier("arktis", "eisbaer", "Eisbär", U, 0.26, "Unter dem weißen Fell ist die Haut des Eisbären schwarz – sie nimmt die Wärme der Sonne auf.")
def eisbaer():
    fell, grau, kralle = "#ece8de", "#c9c8c8", "#463f4c"
    kg, G = (45, 28), (20, 54)
    f = Figur()
    f.ell("schwanz", fell, 0.5, 7.5, 40, 2.6, 2.4)
    f.kap("beinHF", grau, 1, (17, 46), (16, 56.8), 4.2)
    f.ell("krallenHF", kralle, 1.1, 18.5, 60, 1.8, 1, gelenk=(17, 46))
    f.kap("beinVF", grau, 1, (35, 46), (36, 56.8), 4.0)
    f.ell("krallenVF", kralle, 1.1, 38.5, 60, 1.8, 1, gelenk=(35, 46))
    f.ell("koerper", fell, 2, 25, 40, 18.5, 12.5, -4, gelenk=G)
    f.kap("beinH", fell, 3, (22, 47), (21, 56.8), 4.7)
    f.ell("krallenH", kralle, 3.1, 24, 60, 2, 1, gelenk=(22, 47))
    f.kap("beinV", fell, 3, (40, 47), (41, 56.8), 4.6)
    f.ell("krallenV", kralle, 3.1, 43.5, 60, 2, 1, gelenk=(40, 47))
    f.kap("hals", fell, 3.5, (36, 38), (44, 30), 7.2, gelenk=kg)
    f.ell("ohr", fell, 3.8, 41, 20.5, 3, 2.8, gelenk=kg)
    f.ell("ohrinnen", kralle, 3.9, 41.3, 21, 1.3, 1.2, kante=False, gelenk=kg)
    f.ell("kopf", fell, 4, 46.5, 27.5, 8.4, 7.2, 8, gelenk=kg)
    f.ell("schnauze", "#f3efe6", 4.2, 54, 30.5, 5.4, 3.9, 12, gelenk=kg)
    f.ell("nase", "#2f2a38", 4.4, 58, 29, 1.8, 1.5, gelenk=kg)
    f.auge("kopf", 49, 24)
    f.wange("kopf", 46, 30)
    kopf = ("hals", "ohr", "ohrinnen", "kopf", "schnauze", "nase")
    oben = ("koerper", "schwanz", "beinV", "krallenV", "beinVF", "krallenVF") + kopf
    a = ("beinHF", "krallenHF", "beinV", "krallenV")
    b = ("beinVF", "krallenVF", "beinH", "krallenH")

    def aufrichten(p, c):  # auf die Hinterbeine stellen
        h = huelle(c)
        dreh(f, p, oben, G, -34 * h)
        p.alle(dx=3 * h)
        p.setze(("beinV", "krallenV", "beinVF", "krallenVF"), rot=20 * h)
        p.setze(kopf, rot=-4 * h)

    f.ruhig = atmen("koerper", kopf, "schwanz", 0.025, 1.5, 4)
    f.bewegen = schritt(a, b, 14, "schwanz", kopf, 0.7, 4, 1.5)
    f.aktion = aufrichten
    f.ausruhen = liegen(a + b, 8, kopf, 3, 14)
    return f


# ── Moschusochse ──────────────────────────────────────────────────────────

@tier("arktis", "moschusochse", "Moschusochse", U, 0.21, "Sein Unterfell ist wärmer als Schafwolle; bei Gefahr bildet die Herde einen Kreis.")
def moschusochse():
    fell, fell2, socke, horn, nase = "#55433a", "#3d2f2a", "#e9dec4", "#e8dcc0", "#8a7466"
    kg = (46, 37)
    f = Figur()
    f.kap("beinHF", socke, 1, (18, 50), (17, 58.8), 2.3)
    f.kap("beinVF", socke, 1, (38, 50), (39, 58.8), 2.3)
    f.ell("koerper", fell, 2, 28, 36, 17, 11)
    f.ell("buckel", fell, 2.2, 35, 26.5, 9.5, 7.5)
    f.eck("rock", fell2, 2.6, [(11, 37), (12, 47), (15, 55), (19, 50), (22, 56.5), (27, 51.5), (31, 56.5), (36, 51), (40, 56), (44, 49), (45, 38)])
    f.kap("beinH", socke, 2.8, (23, 50), (22, 58.8), 2.4)
    f.kap("beinV", socke, 2.8, (43, 50), (44, 58.8), 2.4)
    f.ell("hals", fell, 3, 43, 34, 6.5, 7.5, gelenk=kg)
    f.ell("kopf", fell2, 4, 49.5, 39.5, 6.8, 6.6, gelenk=kg)
    f.ell("schnauze", nase, 4.2, 55, 43.5, 4, 3.4, gelenk=kg)
    f.ell("wulst", horn, 4.6, 45.5, 33.3, 5.8, 2.6, -10, gelenk=kg)
    f.kap("horn1", horn, 4.5, (42.5, 34), (41, 44), 2.1, gelenk=kg)
    f.kap("horn2", horn, 4.5, (41, 44), (45.5, 49.5), 1.7, gelenk=kg)
    f.kap("horn3", horn, 4.5, (45.5, 49.5), (49.5, 46.5), 1.2, gelenk=kg)
    f.punkt("schnauze", 57, 43, (30, 22, 22))
    f.auge("kopf", 51, 38)
    kopf = ("hals", "kopf", "schnauze", "wulst", "horn1", "horn2", "horn3")
    a = ("beinHF", "beinV")
    b = ("beinVF", "beinH")

    def ruhe(p, c):
        atmen(("koerper", "buckel"), kopf, (), 0.02, 1.5)(p, c)
        p.setze("rock", dx=0.6 * welle(c))

    def stampfen(p, c):  # Kopf senken, mit dem Vorderbein aufstampfen
        h = huelle(c)
        p.setze(kopf, rot=16 * h, dy=2 * h, dx=1 * h)
        p.setze("beinV", rot=-22 * h * abs(welle(2 * c)), dy=-1.5 * h * abs(welle(2 * c)))
        p.setze("rock", dx=1.2 * h * welle(2 * c))
        if c in (4, 6):
            p.punkt("koerper", 50, 59, SCHNEE)
            p.punkt("koerper", 53, 57, SCHNEE)

    def gehen(p, c):
        schritt(a, b, 12, (), kopf, 0.6, 0, 1.5)(p, c)
        p.setze("rock", dx=1.2 * welle(c))

    f.ruhig = ruhe
    f.bewegen = gehen
    f.aktion = stampfen
    f.ausruhen = liegen(a + b, 3, kopf, 2, 10, 0.5)
    return f


# ── Schneeeule ────────────────────────────────────────────────────────────

@tier("arktis", "schneeeule", "Schneeeule", S, 0.12, "Schneeeulen jagen auch am Tag – im Sommer wird es in der Arktis gar nicht dunkel.")
def schneeeule():
    fell, grau, bart, gelb = "#efece4", "#d8d4cc", "#51444c", "#f0c43a"
    kg, sch = (34, 28), (29, 33)
    f = Figur()
    f.ell("schwanz", grau, 0.5, 23, 56, 5.5, 3, 25)
    f.ell("fluegelF", "#cbc8c4", 1, 35, 43, 4.5, 11, gelenk=(34, 33))
    f.ell("koerper", fell, 2, 31, 46, 13.5, 13.5)
    for i, (x, y) in enumerate(((35, 41), (32, 47), (37, 51), (31, 54), (36, 45.5))):
        f.ell(f"balken{i}", bart, 2.5, x, y, 1.9, 0.8, kante=False)
    f.ell("fussH", fell, 3, 28, 58.5, 3.8, 2.2)
    f.ell("fussV", fell, 3, 36, 58.5, 3.8, 2.2)
    f.eck("kralle", bart, 3.1, [(38, 59), (41, 59.5), (38, 60.8)])
    f.kap("fluegel", "#d6d1c6", 3.5, (29, 34), (25, 53), 6.2, gelenk=sch)
    for i, (x, y) in enumerate(((27, 39), (26, 44), (25, 49), (28, 52))):
        f.ell(f"fb{i}", bart, 3.6, x, y, 2.4, 0.9, kante=False, gelenk=sch)
    f.ell("kopf", fell, 4, 35, 27.5, 11.5, 10.5, gelenk=kg)
    f.ell("ring", gelb, 4.3, 41, 26.5, 4, 4, gelenk=kg)
    f.eck("schnabel", bart, 4.4, [(45, 28.5), (49.5, 32), (45, 33)], gelenk=kg)
    for i, (x, y) in enumerate(((31, 20), (35, 18.5), (28.5, 24))):
        f.ell(f"kfleck{i}", bart, 4.5, x, y, 1.3, 0.8, kante=False, gelenk=kg)
    f.auge("kopf", 40, 25)
    f.wange("kopf", 38, 31)
    kopf = ("kopf", "ring", "schnabel", "kfleck0", "kfleck1", "kfleck2")
    fluegel = ("fluegel", "fb0", "fb1", "fb2", "fb3")
    beine = ("fussH", "fussV", "kralle")

    def ruhe(p, c):
        atmen("koerper", kopf, "schwanz", 0.02, 1.5, 3)(p, c)

    def breiten(p, c):  # Flügel breit, Kopf dreht sich
        h = huelle(c)
        p.setze(fluegel, rot=58 * h, sy=1)
        p.setze("fluegelF", rot=76 * h, sy=1.05)
        p.setze(kopf, rot=-8 * h, dx=1.2 * h, sx=1 - 0.2 * h)
        p.setze("schwanz", rot=14 * h)

    def fliegen(p, c):
        flattern(fluegel, 55, 36, (), "schwanz", 1, beine, 6)(p, c)
        p.setze("fluegelF", rot=75 + 36 * welle(c))
        p.setze(kopf, rot=-3)

    f.ruhig = ruhe
    f.bewegen = huepfen(4, (), kopf, "schwanz")
    f.aktion = breiten
    f.ausruhen = ducken(1.05, 0.84, kopf, 2, 6)
    f.zweit = ("fliegen", fliegen)
    f.flug = True
    return f


# ── Narwal ────────────────────────────────────────────────────────────────

@tier("arktis", "narwal", "Narwal", E, 0.15, "Der lange Zahn des Narwals wird bis zu drei Meter lang.", fliegt=True)
def narwal():
    haut, dunkel, bauch = "#9cabc0", "#6c7a90", "#e8e6e0"
    kg, tg = (37, 32), (21, 32)
    f = Figur()
    f.ell("stiel", dunkel, 1, 16.5, 32, 6, 3.8, gelenk=tg)
    f.eck("fluke", dunkel, 1.1, [(14, 32), (6, 20.5), (9.5, 32), (6, 43.5)], gelenk=tg)
    f.ell("koerper", haut, 2, 28, 32, 16, 8.6)
    f.ell("bauch", bauch, 2.2, 31, 37.5, 12, 3.3, kante=False)
    for i, (x, y, r) in enumerate(((20, 28, 1.6), (26, 26, 1.8), (32, 27, 1.5), (23, 32, 1.4), (30, 31, 1.3), (17, 31, 1.1))):
        f.ell(f"fleck{i}", dunkel, 2.5, x, y, r, r * 0.8, kante=False)
    f.ell("flosse", dunkel, 3, 33, 38.5, 4.6, 2.1, 32, gelenk=(31, 36))
    f.ell("kopf", haut, 4, 41, 32, 9.5, 8.3, gelenk=kg)
    f.ell("melone", "#aebace", 4.3, 44.5, 29, 4.8, 4.8, kante=False, gelenk=kg)
    f.kap("zahn", ELFENBEIN, 4.5, (49, 33), (60.5, 32), 1.2, gelenk=kg)
    for i in range(4):
        x = 51.5 + 2.4 * i
        f.kap(f"spirale{i}", "#b8a982", 4.6, (x - 0.9, 34), (x + 0.9, 30.9), 0.45, kante=False, gelenk=kg)
    f.punkt("kopf", 40, 24, (50, 60, 80))
    f.punkt("kopf", 47, 36, (50, 60, 80))
    f.punkt("kopf", 48, 36, (50, 60, 80))
    f.auge("kopf", 44, 30)
    f.wange("kopf", 42, 34)
    kopf = ("kopf", "melone", "zahn", "spirale0", "spirale1", "spirale2", "spirale3")
    schwanz = ("stiel", "fluke")

    def heben(p, c):  # Zahn aus dem Wasser, dann blasen
        h = huelle(c)
        p.setze(kopf, rot=-24 * h)
        p.setze(schwanz, rot=6 * h)
        p.alle(dy=0.8 * welle(c))
        if c in (3, 4, 5):
            hoehe = (0, 0, 0, 5, 7, 4)[c]
            for k in range(hoehe):
                p.punkt("kopf", 40, 23 - k, (205, 228, 250))
            if hoehe > 4:
                for dx in (-2, 2):
                    p.punkt("kopf", 40 + dx, 23 - hoehe + 1, (205, 228, 250))

    f.ruhig = treiben("koerper", "flosse", schwanz, 1)
    f.bewegen = schwimmen(schwanz, "flosse", ("koerper",) + kopf, 18, 14, 2, 1)
    f.aktion = heben
    f.ausruhen = schlafen_im_treiben(kopf, 6)
    return f
