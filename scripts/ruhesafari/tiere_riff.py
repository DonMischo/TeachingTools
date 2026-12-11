"""Korallenriff: zehn Tiere als Figuren (siehe tiere.py)."""
import math

from tiere import E, H, S, U, Figur, ducken, huelle, runter, schlafen_im_treiben, schwimmen, tier, treiben, welle

DUNKEL = "#2b2a33"
WEISS = "#fbf6ea"


def flink(schwanz, flossen=(), ausschlag=24, flossen_rot=20, wipp=1.2):
    """schnelles Schwimmen: doppelt so schneller Flossenschlag"""
    def ablauf(p, c):
        p.setze(schwanz, rot=ausschlag * welle(2 * c))
        p.setze(flossen, rot=flossen_rot * welle(2 * c + 1))
        p.alle(dy=wipp * welle(c), dx=1.0 * welle(c + 2))
    return ablauf


# ── Clownfisch ────────────────────────────────────────────────────────────

@tier("riff", "clownfisch", "Clownfisch", H, 0.1, "Clownfische wohnen in Seeanemonen, deren Nesseln ihnen nichts tun.", fliegt=True)
def clownfisch():
    org, org2 = "#f77f1c", "#d65a12"
    k = (30, 32)
    f = Figur()
    f.eck("schwanz", org2, 0.5, [(19, 32), (9, 22), (5, 25), (7, 32), (5, 39), (9, 42)], gelenk=(19, 32))
    f.eck("rueckenflosse", org2, 1, [(22, 26), (26, 19), (35, 17), (39, 26)], gelenk=k)
    f.eck("bauchflosse", org2, 1, [(28, 38), (26, 45), (34, 44), (35, 38)], gelenk=k)
    f.ell("koerper", org, 2, 30, 32, 14.5, 9.5)
    for i, (x, h, r) in enumerate(((36, 6, 2.3), (25, 7, 2.3), (17, 2.2, 1.9))):
        f.kap(f"rand{i}", DUNKEL, 2.4, (x, 32 - h), (x, 32 + h), r, kante=False, gelenk=k)
        f.kap(f"band{i}", WEISS, 2.5, (x, 32 - h), (x, 32 + h), r - 0.9, kante=False, gelenk=k)
    f.ell("brustflosse", org2, 3.6, 36, 36, 3.6, 2.4, 25, gelenk=(38, 34))
    f.auge("koerper", 41, 28)
    rumpf = ("koerper", "rueckenflosse", "bauchflosse", "rand0", "rand1", "rand2", "band0", "band1", "band2")
    flossen = ("brustflosse", "bauchflosse")

    def wackeln(p, c):  # wackelt kräftig, Rückenflosse stellt sich auf
        h = huelle(c)
        p.setze("schwanz", rot=28 * welle(2 * c) * h)
        p.setze(rumpf, rot=-12 * welle(2 * c + 2) * h)
        p.setze("rueckenflosse", sy=1 + 0.35 * h)
        p.setze("brustflosse", rot=-30 * h)
        p.alle(dy=-3 * h)

    f.ruhig = treiben("koerper", flossen, "schwanz")
    f.bewegen = schwimmen("schwanz", flossen, ausschlag=18)
    f.aktion = wackeln
    f.ausruhen = schlafen_im_treiben(("koerper",), 4)
    f.zweit = ("rennen", flink("schwanz", flossen))
    return f


# ── Doktorfisch ───────────────────────────────────────────────────────────

@tier("riff", "doktorfisch", "Doktorfisch", H, 0.13, "Am Schwanz trägt er eine scharfe Klinge – wie ein Skalpell.", fliegt=True)
def doktorfisch():
    blau, blau2, gelb = "#2a6fe0", "#1f4fb0", "#ffd53a"
    k = (30, 32)
    f = Figur()
    f.eck("schwanz", gelb, 0.5, [(18, 29), (8, 20), (11, 32), (8, 44), (18, 35)], gelenk=(18, 32))
    f.eck("rueckenflosse", blau2, 1, [(20, 24), (26, 16), (36, 15), (41, 25)], gelenk=k)
    f.eck("afterflosse", blau2, 1, [(22, 39), (27, 47), (36, 46), (38, 39)], gelenk=k)
    f.ell("koerper", blau, 2, 30, 32, 14, 11)
    f.ell("schnauze", blau, 2.1, 43.5, 33.5, 3.4, 2.8, gelenk=k)
    f.ell("streifen", "#16225c", 2.5, 26, 31.5, 7, 2.6, -15, kante=False, gelenk=k)
    f.ell("klinge", gelb, 2.6, 20, 32, 1.5, 2.8, kante=False, gelenk=k)
    f.ell("brustflosse", gelb, 3.6, 35, 36, 3.6, 2.5, 25, gelenk=(37, 34))
    f.auge("koerper", 38, 27)
    rumpf = ("koerper", "schnauze", "rueckenflosse", "afterflosse", "streifen", "klinge")
    flossen = ("brustflosse", "afterflosse")

    def schiessen(p, c):  # schnellt nach vorn, Flossen weit gespreizt
        h = huelle(c)
        p.alle(dx=5 * h)
        p.setze("rueckenflosse", sy=1 + 0.4 * h, sx=1 + 0.15 * h)
        p.setze("afterflosse", sy=1 + 0.35 * h)
        p.setze("brustflosse", rot=-35 * h)
        p.setze("schwanz", rot=22 * welle(2 * c) * h, sy=1 + 0.2 * h)
        p.setze(rumpf, rot=-6 * h)

    f.ruhig = treiben("koerper", flossen, "schwanz")
    f.bewegen = schwimmen("schwanz", flossen, ausschlag=18)
    f.aktion = schiessen
    f.ausruhen = schlafen_im_treiben(("koerper",), 4)
    f.zweit = ("rennen", flink("schwanz", flossen))
    return f


# ── Seestern ──────────────────────────────────────────────────────────────

@tier("riff", "seestern", "Seestern", H, 0.1, "Seesterne haben an jeder Armspitze ein einfaches Auge.")
def seestern():
    rot, hell = "#e8603c", "#f8c47a"
    c0 = (32, 49)
    f = Figur()
    arme = []
    for i, (ang, laenge) in enumerate(((90, 15), (18, 15.5), (-54, 14), (-126, 14), (162, 15.5))):
        ca, sa = math.cos(math.radians(ang)), -math.sin(math.radians(ang))
        px, py = -sa, ca

        def pt(t, w):
            return (c0[0] + ca * laenge * t + px * w, c0[1] + sa * laenge * t + py * w)

        f.eck(f"arm{i}", rot, 1 + 0.01 * i, [pt(0, 6), pt(0.5, 4.3), pt(1, 0.7), pt(1, -0.7), pt(0.5, -4.3), pt(0, -6)], gelenk=c0)
        for j, t in enumerate((0.42, 0.72)):
            x, y = pt(t, 0)
            f.ell(f"fleck{i}{j}", hell, 2.5, x, y, 1.25 - 0.3 * j, 1.25 - 0.3 * j, kante=False, gelenk=c0)
    f.ell("mitte", rot, 3, 32, 49, 7.2, 7.2)
    f.auge("mitte", 29, 46)
    f.auge("mitte", 34, 46)
    f.wange("mitte", 27, 51)
    f.wange("mitte", 35, 51)
    alle_arme = tuple(f"arm{i}" for i in range(5)) + tuple(f"fleck{i}{j}" for i in range(5) for j in range(2))

    def arm(i):
        return (f"arm{i}", f"fleck{i}0", f"fleck{i}1")

    def ruhe(p, c):
        p.setze("mitte", sx=1 + 0.03 * welle(c), sy=1 + 0.03 * welle(c))
        for i in range(5):
            p.setze(arm(i), rot=(3 if i % 2 else -3) * welle(c))
        if c == 6:
            p.offen = False

    def kriechen_(p, c):
        for i in range(5):
            p.setze(arm(i), rot=(9 if i % 2 else -9) * welle(c))
        p.alle(dx=1.5 * welle(c))
        p.setze("mitte", dy=-0.6 * abs(welle(c)))

    def winken(p, c):
        h = huelle(c)
        p.setze(arm(1), rot=-38 * h + 14 * h * welle(2 * c))
        p.setze("mitte", sy=1 + 0.04 * h)

    f.ruhig = ruhe
    f.bewegen = kriechen_
    f.aktion = winken
    f.ausruhen = ducken(1.06, 0.85, ())
    return f


# ── Qualle ────────────────────────────────────────────────────────────────

@tier("riff", "qualle", "Qualle", H, 0.16, "Quallen bestehen zu fast 98 Prozent aus Wasser.", fliegt=True)
def qualle():
    glocke, rand, arm = "#e6a6e8", "#cf84d6", "#f2c4f0"
    g = (32, 30)
    f = Figur()
    xs = (22, 27, 32, 37, 42)
    enden = ((20, 55), (26, 57), (32, 56), (38, 57), (44, 55))
    for i, ((x, (ex, ey))) in enumerate(zip(xs, enden)):
        f.kap(f"faden{i}", "#d49be0", 1, (x, 34), (ex, ey), 1.3)
    f.kap("mundarm0", arm, 1.5, (29, 34), (28, 49), 2.4)
    f.kap("mundarm1", arm, 1.5, (35, 34), (36, 49), 2.4)
    f.ell("glocke", glocke, 3, 32, 25, 15, 12.5, gelenk=g)
    f.ell("saum", rand, 3.2, 32, 34, 15.4, 3.2, gelenk=g)
    f.ell("glanz", "#fff0fb", 3.4, 32, 22, 7, 5, leuchtet=True, kante=False, gelenk=g)
    for i, (x, y, r) in enumerate(((23, 22, 1.4), (41, 23, 1.6), (26, 16, 1.3))):
        f.ell(f"tupfen{i}", "#fbdcf9", 3.5, x, y, r, r, kante=False, gelenk=g)
    f.auge("glocke", 28, 25)
    f.auge("glocke", 35, 25)
    f.wange("glocke", 25, 30)
    f.wange("glocke", 38, 30)
    schirm = ("glocke", "saum", "glanz", "tupfen0", "tupfen1", "tupfen2")
    faeden = tuple(f"faden{i}" for i in range(5)) + ("mundarm0", "mundarm1")

    def puls(p, c):
        w = welle(c)
        p.setze(schirm, sx=1 + 0.1 * w, sy=1 - 0.13 * w)
        p.setze(faeden, rot=0)
        for i in range(5):
            p.setze(f"faden{i}", rot=(6 if i % 2 else -6) * welle(c + 2), sy=1 + 0.08 * w)
        p.alle(dy=-2 * w)

    def leuchten(p, c):
        h = huelle(c)
        p.setze(schirm, sx=1 + 0.22 * h, sy=1 - 0.2 * h)
        p.setze("glanz", sx=1 + 0.9 * h, sy=1 + 1.0 * h)
        p.setze(faeden, dy=-1 * h)
        for i in range(5):
            p.setze(f"faden{i}", rot=(14 if i % 2 else -14) * h * welle(c + 2), sy=1 + 0.18 * h)
        p.alle(dy=-4 * h)
        if h > 0.7:
            for x, y in ((12, 22), (52, 24), (32, 6), (54, 40), (10, 40)):
                p.funke("glocke", x, y, (255, 235, 255))

    def ruhe(p, c):
        treiben(schirm, faeden, (), 1.2)(p, c)
        for i in range(5):
            p.setze(f"faden{i}", rot=(5 if i % 2 else -5) * welle(c + 3))
        p.setze(schirm, sx=1 + 0.03 * welle(c), sy=1 - 0.04 * welle(c))

    f.ruhig = ruhe
    f.bewegen = puls
    f.aktion = leuchten
    f.ausruhen = schlafen_im_treiben(("glocke", "saum"), 0)
    return f


# ── Einsiedlerkrebs ───────────────────────────────────────────────────────

@tier("riff", "einsiedlerkrebs", "Einsiedlerkrebs", H, 0.08, "Wird sein Schneckenhaus zu eng, zieht der Einsiedlerkrebs in ein größeres um.")
def einsiedlerkrebs():
    kr, kr2 = "#e8602c", "#f08a3c"
    haus, ring = "#f3d9b0", "#d98a8a"
    f = Figur()
    for i, (x0, x1) in enumerate(((44, 45.5), (40, 40.5), (35, 33.5))):
        f.kap(f"bein{i}", "#c04a20", 1, (x0, 57), (x1, 59.8), 1.3)
    f.ell("koerper2", kr, 2, 36, 54, 6.5, 5.5)
    f.ell("kopf", kr, 2.2, 43, 53, 5.5, 5)
    f.kap("stiel1", kr2, 2.3, (41, 49), (41, 45), 1.1)
    f.kap("stiel2", kr2, 2.3, (45.5, 49), (46.5, 45), 1.1)
    f.ell("auge1", "#ffffff", 2.6, 41, 43.5, 2.3, 2.5)
    f.ell("auge2", "#ffffff", 2.6, 46.5, 43.5, 2.3, 2.5)
    f.ell("pupille1", DUNKEL, 2.7, 41.8, 43.8, 1.1, 1.4, kante=False)
    f.ell("pupille2", DUNKEL, 2.7, 47.3, 43.8, 1.1, 1.4, kante=False)
    f.kap("scherearm", kr2, 2.5, (42, 55), (47, 54), 1.9, gelenk=(42, 55))
    f.ell("schere", kr, 2.6, 52, 52, 5, 4.2, gelenk=(42, 55))
    f.kap("kerbe", "#8a2a10", 2.7, (53.5, 52), (57, 51.5), 0.6, kante=False, gelenk=(42, 55))
    f.ell("haus", haus, 3, 24, 49, 12, 12)
    f.eck("spitze", haus, 3, [(15, 41), (9, 29), (22, 37)])
    f.ell("ring", ring, 3.1, 25, 50, 8, 7.8, kante=False)
    f.ell("windung", haus, 3.2, 25, 50, 6.2, 6, kante=False)
    f.ell("kern", ring, 3.3, 25, 50, 3, 3, kante=False)
    f.kap("streifen", ring, 3.1, (11, 36), (15, 41), 0.9, kante=False)
    krebs = ("koerper2", "kopf", "stiel1", "stiel2", "auge1", "auge2", "pupille1", "pupille2", "scherearm", "schere", "kerbe")
    beine = ("bein0", "bein1", "bein2")
    haus_teile = ("haus", "spitze", "ring", "windung", "kern", "streifen")

    def rein(p, c, h):
        p.setze(krebs, dx=-15 * h)
        p.setze(("scherearm", "schere", "kerbe"), dx=-3 * h)
        p.setze(beine, dx=-15 * h, sy=1 - 0.8 * h)

    def ruhe(p, c):
        treiben((), (), (), 0.0)(p, c)
        p.setze("schere", rot=5 * welle(c))
        p.setze(("stiel1", "auge1", "pupille1"), dx=0.4 * welle(c + 2))
        p.setze(("stiel2", "auge2", "pupille2"), dx=0.4 * welle(c + 3))
        p.setze(haus_teile, sy=1 + 0.015 * welle(c))

    def laufen(p, c):
        w = welle(c)
        p.setze("bein0", rot=24 * w)
        p.setze("bein1", rot=-24 * w)
        p.setze("bein2", rot=24 * w)
        p.setze(("scherearm", "schere", "kerbe"), rot=-6 * w)
        p.alle(dy=0.8 * abs(w), dx=1.0 * w)
        p.setze(haus_teile, rot=2.5 * w, dy=0.5 * abs(w))

    def verstecken(p, c):  # ins Haus zurück, kurz ganz weg, dann vorsichtig spähen
        h = [0, 0.6, 1, 1, 1, 0.7, 0.3, 0.05][c]
        rein(p, c, h)

    def schlafen(p, c):
        rein(p, c, runter(c))
        p.setze(haus_teile, dy=1.2 * runter(c))
        p.offen = False

    f.ruhig = ruhe
    f.bewegen = laufen
    f.aktion = verstecken
    f.ausruhen = schlafen
    return f


# ── Meeresschildkröte ─────────────────────────────────────────────────────

@tier("riff", "schildkroete", "Meeresschildkröte", U, 0.2, "Sie kehren zum Eierlegen an den Strand zurück, an dem sie selbst geschlüpft sind.", fliegt=True)
def schildkroete():
    gruen, gruen2, panzer, hell = "#79b85c", "#3f7f3a", "#4f9a4a", "#8ccf74"
    kg = (41, 33)
    f = Figur()
    f.eck("schwanz", gruen2, 0.5, [(13, 32), (6, 36), (13, 36)], gelenk=(13, 34))
    f.ell("flosseFern", gruen2, 0.8, 37, 42, 7, 2.6, -8, gelenk=(41, 38))
    f.ell("flosseH", gruen2, 1, 14, 40, 4.8, 2.6, 20, gelenk=(18, 37))
    f.ell("bauch", "#e8d9a0", 1.5, 28, 40.5, 16, 4)
    f.ell("panzer", panzer, 2, 28, 30, 17, 11.5)
    for i, (x, y, rx, ry) in enumerate(((28, 26, 4.8, 3.6), (19, 29, 3, 3.6), (37, 29, 3, 3.6), (23, 21.5, 3.2, 2.2), (33, 21.5, 3.2, 2.2), (28, 34, 5, 2.4))):
        f.ell(f"schild{i}", hell, 2.5, x, y, rx, ry, kante=False)
    f.kap("hals", gruen, 2.7, (41, 33), (46, 30), 3.6, gelenk=kg)
    f.ell("kopf", gruen, 3, 50, 29, 7.2, 6, gelenk=kg)
    f.ell("schnabel", "#a8d88c", 3.1, 55, 31.5, 2.6, 1.7, kante=False, gelenk=kg)
    f.ell("flosseV", gruen2, 3.6, 31, 42, 9.5, 3.4, -25, gelenk=(39, 37))
    f.auge("kopf", 51, 26)
    f.wange("kopf", 49, 32)
    kopf = ("hals", "kopf", "schnabel")

    def paddeln(p, c):
        p.setze("flosseV", rot=34 * welle(c))
        p.setze("flosseFern", rot=-26 * welle(c + 1))
        p.setze("flosseH", rot=14 * welle(c + 2))
        p.setze("panzer", rot=0)
        p.alle(dy=1.5 * welle(c + 4))
        p.setze(kopf, dy=0.8 * welle(c + 3))

    def strecken(p, c):  # kräftiger Flossenschlag, Hals weit nach oben und vorn
        h = huelle(c)
        p.setze("flosseV", rot=-48 * h + 12 * h * welle(2 * c))
        p.setze("flosseFern", rot=-30 * h)
        p.setze("hals", rot=-22 * h, sx=1 + 0.35 * h)
        p.setze(("kopf", "schnabel"), rot=-22 * h, dx=3.5 * h, dy=-1 * h)
        p.alle(dy=-2 * h)

    def ruhe(p, c):
        treiben("panzer", ("flosseV", "flosseFern"), "flosseH", 1)(p, c)

    def schlafen(p, c):
        p.alle(dy=3)
        p.setze(kopf, dx=-3, rot=6)
        p.setze("flosseV", rot=12)
        p.anteil(runter(c))
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = paddeln
    f.aktion = strecken
    f.ausruhen = schlafen
    return f


# ── Oktopus ───────────────────────────────────────────────────────────────

def _tinte(p, teil, mx, my, r):
    if r <= 0:
        return
    for (cx, cy, rr) in ((mx, my, r), (mx - 5, my + 4, r * 0.7), (mx + 1, my + 7, r * 0.6), (mx - 3, my - 5, r * 0.6)):
        for dy in range(-7, 8):
            for dx in range(-9, 10):
                if dx * dx / 1.3 + dy * dy <= rr * rr:
                    p.punkt(teil, cx + dx, cy + dy, (60, 50, 85))


@tier("riff", "oktopus", "Oktopus", U, 0.13, "Ein Oktopus hat drei Herzen und kann in Sekunden seine Farbe ändern.")
def oktopus():
    lila, arm = "#b2477a", "#c95c8f"
    f = Figur()
    starts = ((21, 46), (26, 48), (32, 49), (38, 48), (43, 46))
    enden = ((12, 57.5), (20, 58.3), (32, 58.3), (44, 58.3), (52, 57.5))
    for i, (s, e) in enumerate(zip(starts, enden)):
        f.kap(f"arm{i}", arm, 3, s, e, 3.1)
    f.ell("kopf", lila, 4, 32, 35, 13.5, 14)
    for i, (x, y, rx, ry) in enumerate(((26, 24, 2, 1.4), (34, 22.5, 2.4, 1.5), (40, 27, 1.6, 1.3))):
        f.ell(f"fleck{i}", "#d77aa5", 4.5, x, y, rx, ry, kante=False)
    f.auge("kopf", 30, 35)
    f.auge("kopf", 38, 35)
    f.wange("kopf", 27, 41)
    f.wange("kopf", 41, 41)
    armnamen = tuple(f"arm{i}" for i in range(5))
    kopf = ("kopf", "fleck0", "fleck1", "fleck2")

    def ruhe(p, c):
        p.setze(kopf, sy=1 + 0.03 * welle(c))
        for i in range(5):
            p.setze(f"arm{i}", rot=(4 if i % 2 else -4) * welle(c + i))
        if c == 6:
            p.offen = False

    def kriechen_(p, c):
        for i in range(5):
            p.setze(f"arm{i}", rot=(16 if i % 2 else -16) * welle(c))
        p.alle(dx=2 * welle(c), dy=-1 * abs(welle(c)))

    def aufblasen(p, c):
        h = huelle(c)
        p.setze(kopf, sx=1 + 0.22 * h, sy=1 + 0.18 * h)
        p.alle(dx=2.5 * h)
        r = [0, 0, 0, 2, 3.5, 4.5, 3, 0][c]
        _tinte(p, "arm2", 12, 44, r)
        p.setze(("arm0", "arm1", "arm3", "arm4"), rot=0)
        for i in (0, 4):
            p.setze(f"arm{i}", rot=(-1 if i == 0 else 1) * 10 * h)

    def platt(p, c):
        p.alle(sx=1.18, sy=0.78)
        p.setze(armnamen, sy=0.9)
        p.anteil(runter(c))
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = kriechen_
    f.aktion = aufblasen
    f.ausruhen = platt
    return f


# ── Muräne ────────────────────────────────────────────────────────────────

@tier("riff", "muraene", "Muräne", U, 0.14, "Die Muräne öffnet ständig ihr Maul – nicht zum Drohen, sondern zum Atmen.")
def muraene():
    gelb, gelb2, fleck, stein, stein2 = "#b9ac3a", "#d9cf6a", "#3f4a1c", "#7a7f8c", "#9aa0ac"
    pivot = (25, 38)
    hals = (31, 31)
    f = Figur()
    f.kap("s1", gelb, 2, (20, 47), (25, 38), 4.8)
    f.kap("s2", gelb, 2.1, (25, 38), (32, 31), 4.3, gelenk=pivot)
    for i, (x, y) in enumerate(((22, 44.5), (24.5, 40.5), (28, 36), (31, 32.5))):
        f.ell(f"fleck{i}", fleck, 2.5, x, y, 1.2, 1.2, kante=False, gelenk=pivot if i >= 2 else (20, 47))
    f.ell("mund", "#7a2a38", 3.5, 40, 35.5, 6, 2.6, gelenk=pivot)
    f.ell("kiefer", gelb2, 3.8, 41, 35, 7.2, 2.4, 6, gelenk=(33, 33))
    f.ell("kopf", gelb, 4, 40, 29.5, 8.5, 5.2, 8, gelenk=pivot)
    f.eck("zahn1", "#ffffff", 4.2, [(37, 33.2), (38.2, 36.5), (39.4, 33.6)], gelenk=pivot)
    f.eck("zahn2", "#ffffff", 4.2, [(43, 34), (44.2, 37), (45.4, 34.3)], gelenk=pivot)
    f.ell("fels", stein, 5, 24, 52, 22, 9.5)
    f.ell("fels2", stein2, 5.2, 40, 56, 9, 5.5)
    f.ell("moos", "#5f8a5a", 5.4, 14, 47, 4, 1.6, -15, kante=False)
    f.auge("kopf", 43, 26)
    kopf = ("kopf", "mund", "zahn1", "zahn2")
    s2 = ("s2", "fleck2", "fleck3")
    s1 = ("s1", "fleck0", "fleck1")
    gelenke = {"kopf": pivot, "mund": pivot, "zahn1": pivot, "zahn2": pivot, "kiefer": (33, 33), "s2": pivot, "fleck2": pivot, "fleck3": pivot}

    def um_pivot(p, namen, grad):
        """Teile starr um das Halsgelenk drehen (damit der Kopf am Hals bleibt)"""
        w = math.radians(grad)
        co, si = math.cos(w), math.sin(w)
        for n in namen:
            gx, gy = gelenke.get(n, pivot)
            rx, ry = gx - pivot[0], gy - pivot[1]
            dx = co * rx - si * ry + pivot[0] - gx
            dy = si * rx + co * ry + pivot[1] - gy
            p.setze(n, dx=dx, dy=dy, rot=grad)

    vorn = s2 + kopf + ("kiefer",)

    def schlaengeln(p, c):
        w = welle(c)
        p.setze(s1, rot=7 * w)
        um_pivot(p, vorn, 13 * welle(c + 2) - 7 * w)
        p.setze("kiefer", rot=7 * abs(welle(c)))
        p.setze(kopf, dy=0)

    def ruhe(p, c):
        um_pivot(p, vorn, 2.5 * welle(c))
        p.setze("kiefer", rot=7 * (0.5 - 0.5 * math.cos(2 * math.pi * c / 8)))
        if c == 6:
            p.offen = False

    def beissen(p, c):
        h = huelle(c)
        p.setze("kiefer", rot=34 * h)
        um_pivot(p, vorn, -10 * h)
        p.setze("kiefer", rot=0)  # (Kiefer folgt dem Kopf unten)
        p.setze(("kiefer",), rot=34 * h)

    def schlafen(p, c):
        r = runter(c)
        um_pivot(p, vorn, 18 * r)
        p.setze("kiefer", rot=2 * r)
        p.setze(s1, rot=-6 * r)
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = schlaengeln
    f.aktion = beissen
    f.ausruhen = schlafen
    return f


# ── Seepferdchen ──────────────────────────────────────────────────────────

@tier("riff", "seepferdchen", "Seepferdchen", S, 0.13, "Bei Seepferdchen trägt der Vater die Jungen aus.", fliegt=True)
def seepferdchen():
    gelb, hell, rand, orange = "#f4b73a", "#f8d27a", "#d98a1f", "#e8892a"
    kg = (30, 40)
    f = Figur()
    f.ell("ruecken", "#f9e6a0", 1.5, 22, 30, 3.6, 6, -10, gelenk=(24, 30))
    for i, (a, b, r) in enumerate((((30, 41), (27, 49), 4), ((27, 49), (29, 56), 3.2), ((29, 56), (35, 57), 2.6), ((35, 57), (37.5, 52), 2.1))):
        f.kap(f"schwanz{i}", gelb, 1.9, a, b, r, gelenk=(30, 41))
    f.ell("bauch", gelb, 2, 30, 33, 7.8, 11, gelenk=kg)
    f.ell("brust", hell, 2.2, 34.5, 27, 6.5, 7, kante=False, gelenk=kg)
    for i, (y, w) in enumerate(((28, 5.2), (32, 6.5), (36, 6.5), (40, 5))):
        f.kap(f"ring{i}", rand, 2.5, (30 - w, y), (30 + w, y), 0.6, kante=False, gelenk=kg)
    f.kap("schnauze", gelb, 2.8, (41, 18.5), (49, 23), 2.1, gelenk=kg)
    f.ell("kopf", gelb, 3, 37, 17, 6.6, 5.8, gelenk=kg)
    f.eck("krone1", orange, 2.5, [(32, 13), (34, 6), (37, 12.5)], gelenk=kg)
    f.eck("krone2", orange, 2.5, [(36, 12), (40, 6.5), (41, 13)], gelenk=kg)
    f.auge("kopf", 38, 15)
    f.wange("kopf", 40, 20)
    oben = ("bauch", "brust", "ring0", "ring1", "ring2", "ring3", "schnauze", "kopf", "krone1", "krone2")
    schwanz = tuple(f"schwanz{i}" for i in range(4))

    def schwimm(p, c):
        p.setze("ruecken", rot=20 * welle(2 * c), sx=1 + 0.25 * welle(2 * c + 2))
        p.setze(oben, rot=3 * welle(c + 4))
        p.setze(schwanz, rot=7 * welle(c + 2))
        p.alle(dy=1.0 * welle(c), dx=1.5 * welle(c + 2))

    def ruhe(p, c):
        treiben(("bauch",), "ruecken", schwanz, 1)(p, c)
        p.setze(oben, rot=2 * welle(c + 2))

    def verbeugen(p, c):
        h = huelle(c)
        p.setze(oben, rot=24 * h)
        p.setze(schwanz, rot=-22 * h)
        p.setze(("schwanz2", "schwanz3"), dy=-1.5 * h)
        p.setze("ruecken", rot=12 * welle(2 * c) * h)
        p.alle(dy=-1 * h)

    def schlafen(p, c):
        p.alle(dy=2)
        p.setze(oben, rot=12)
        p.anteil(runter(c))
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = schwimm
    f.aktion = verbeugen
    f.ausruhen = schlafen
    return f


# ── Mantarochen ───────────────────────────────────────────────────────────

@tier("riff", "mantarochen", "Mantarochen", E, 0.24, "Mantas haben im Verhältnis zum Körper eines der größten Gehirne aller Fische.", fliegt=True)
def mantarochen():
    dunkel, dunkel2 = "#34456a", "#2a3a60"
    kg = (36, 32)
    f = Figur()
    oben = [(52, 30), (44, 23), (35, 16), (25, 11), (14, 8), (17, 14), (21, 20), (25, 26), (28, 32)]
    unten = [(x, 64 - y) for x, y in oben]
    f.kap("schwanz", dunkel2, 0.5, (22, 32), (4.5, 32), 1, gelenk=(22, 32))
    f.eck("fluegelO", dunkel2, 1, oben, gelenk=kg)
    f.eck("fluegelU", dunkel2, 1.1, unten, gelenk=kg)
    f.ell("koerper", dunkel, 3, 38, 32, 15, 8.5, gelenk=kg)
    f.ell("fleckO", "#dfe8f4", 3.3, 36, 27.5, 4.5, 1.8, -8, kante=False, gelenk=kg)
    f.ell("fleckU", "#dfe8f4", 3.3, 36, 36.5, 4.5, 1.8, 8, kante=False, gelenk=kg)
    f.eck("hornO", dunkel, 2.8, [(50, 29), (59, 25.5), (54, 32)], gelenk=kg)
    f.eck("hornU", dunkel, 2.8, [(50, 35), (59, 38.5), (54, 32)], gelenk=kg)
    f.ell("maul", "#1b2336", 3.5, 54, 32, 2, 2.4, kante=False, gelenk=kg)
    f.auge("koerper", 47, 27)
    f.auge("koerper", 47, 33)
    fluegel = ("fluegelO", "fluegelU")
    rumpf = ("koerper", "fleckO", "fleckU", "hornO", "hornU", "maul")

    def ruhe(p, c):
        treiben((), (), "schwanz", 1)(p, c)
        p.setze(fluegel, sy=1 + 0.05 * welle(c + 2))

    def flatter(amp, tempo):
        def ablauf(p, c):
            w = welle(tempo * c)
            p.setze(fluegel, sy=1 + amp * w, sx=1 - 0.06 * w)
            p.setze("schwanz", rot=8 * welle(tempo * c + 2))
            p.alle(dy=-1.2 * w)
        return ablauf

    def rolle(p, c):  # Rolle um die Längsachse: die Flügel kippen durch die Seitenansicht
        t = c / 7.3
        k = math.cos(2 * math.pi * t)
        e = math.sin(math.pi * t)
        p.setze(fluegel, sy=k)
        p.setze(rumpf, sy=0.5 + 0.5 * abs(k))
        p.setze("schwanz", rot=-10 * e)
        p.alle(dy=-3 * e)

    def gleiten(p, c):
        r = runter(c)
        p.setze(fluegel, sy=1 - 0.25 * r)
        p.alle(dy=2 * r)
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = flatter(0.2, 1)
    f.aktion = rolle
    f.ausruhen = gleiten
    f.zweit = ("fliegen", flatter(0.22, 2))
    return f
