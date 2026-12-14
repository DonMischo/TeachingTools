"""Wald: zehn Tiere als Figuren (siehe tiere.py)."""
import math

from tiere import E, H, S, U, Figur, atmen, ducken, huelle, huepfen, liegen, rennen, runter, schritt, tier, welle

DUNKEL = "#2b2018"
ELFENBEIN = "#f3ecd8"
TAU = 2 * math.pi


def zacken(cx, cy, r1, r2, a0, a1, n, schluss=()):
    """Zickzack-Rand (Stacheln, Borsten) entlang eines Kreisbogens, Winkel in Grad (mathematisch)"""
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        r = r1 if i % 2 == 0 else r2
        pts.append((round(cx + r * math.cos(a), 1), round(cy - r * math.sin(a), 1)))
    return pts + list(schluss)


def umkreisen(p, gel, namen, hip, grad):
    """Teile mit eigenem Gelenk starr um den Punkt hip drehen (wie die Teile, die dort ihr Gelenk haben)"""
    w = math.radians(grad)
    co, si = math.cos(w), math.sin(w)
    for n in namen:
        gx, gy = gel[n]
        vx, vy = gx - hip[0], gy - hip[1]
        p.setze(n, dx=co * vx - si * vy + hip[0] - gx, dy=si * vx + co * vy + hip[1] - gy, rot=grad)


@tier("wald", "eichhoernchen", "Eichhörnchen", H, 0.1, "Es vergräbt im Herbst Tausende Nüsse – und vergisst viele davon. So wachsen neue Bäume.")
def eichhoernchen():
    fell, dunkel, hell, spitze = "#c8612a", "#8f3f1c", "#f3e2c4", "#e8a070"
    kg, sg = (38, 36), (25, 55)
    f = Figur()
    f.ell("schwanz", fell, 0.5, 19, 40, 6.5, 13, -12, gelenk=sg)
    f.ell("schwanzspitze", spitze, 0.6, 15.5, 29, 4.2, 4.5, -12, gelenk=sg)
    f.kap("schwanzstreif", dunkel, 0.7, (20, 46), (17, 33), 1, kante=False, gelenk=sg)
    f.ell("fuss", dunkel, 1, 32, 59.6, 6.5, 2.2)
    f.ell("keule", fell, 1.5, 26, 52, 6, 6.5)
    f.ell("koerper", fell, 2, 31, 47, 7.5, 10.5)
    f.ell("bauch", hell, 3, 34, 48, 4.2, 8, kante=False)
    f.kap("arm", fell, 5.25, (37, 44), (41, 43), 1.7, gelenk=(36, 44))
    f.ell("nuss", "#8a5a2b", 5.3, 43.5, 41.5, 2.6, 3, gelenk=(36, 44))
    f.ell("ohrF", dunkel, 4.4, 40.5, 28, 2, 3.4, 10, gelenk=kg)
    f.ell("ohr", fell, 4.5, 34, 27.5, 2.2, 3.8, -10, gelenk=kg)
    f.kap("tuft", dunkel, 4.6, (34, 24.5), (33, 21), 0.8, kante=False, gelenk=kg)
    f.ell("kopf", fell, 5, 38, 34, 7.2, 6.4, gelenk=kg)
    f.ell("gesicht", hell, 5.2, 41.5, 37, 4, 3, kante=False, gelenk=kg)
    f.punkt("kopf", 45, 36, (60, 34, 24))
    f.auge("kopf", 40, 32)
    f.wange("kopf", 38, 36)
    kopf = ("ohrF", "ohr", "tuft", "kopf", "gesicht")
    schwanz = ("schwanz", "schwanzspitze", "schwanzstreif")
    hand = ("arm", "nuss")

    def ruhe(p, c):
        atmen("koerper", kopf, schwanz, schwanz_rot=5)(p, c)
        p.setze(schwanz, rot=3 * welle(2 * c))

    def knabbern(p, c):  # Nuss an den Mund, nagen, Schwanz zuckt
        h = huelle(c)
        n = abs(welle(2 * c))
        p.setze(kopf, dy=1.3 * h * n, rot=6 * h * n)
        p.setze(hand, rot=-8 * h, dy=-0.5 * h)
        p.setze("nuss", rot=-20 * h * n)
        p.setze(schwanz, rot=16 * h * welle(c + 2))
        p.setze("koerper", sy=1 + 0.02 * welle(c))
        if c in (3, 5):
            p.punkt("kopf", 44, 41, (190, 140, 80))

    f.ruhig = ruhe
    f.bewegen = huepfen(7, ("fuss",), kopf, schwanz)
    f.aktion = knabbern
    f.ausruhen = ducken(1.05, 0.86, kopf, 2, 8)
    return f


@tier("wald", "igel", "Igel", H, 0.08, "Ein Igel hat etwa 6000 bis 8000 Stacheln.")
def igel():
    stachel, spitze, haut, haut2 = "#5e402a", "#9c7a52", "#e8cfa2", "#c9a477"
    kg, mg = (36, 53), (28, 50)
    f = Figur()
    f.ell("fussH", haut2, 1, 24, 59.5, 3.6, 2)
    f.ell("fussV", haut2, 1, 37, 59.5, 3.6, 2)
    f.ell("koerper", stachel, 2, 28, 51, 15, 10.5, gelenk=mg)
    f.eck("stacheln", stachel, 4, zacken(28, 50, 18, 14.2, 196, 50, 22, [(35, 50), (33, 58), (14, 58)]), gelenk=mg)
    f.eck("glanz", spitze, 4.1, zacken(28, 50, 15.2, 12, 190, 62, 18, [(30, 46), (14, 50)]), gelenk=mg, kante=False)
    f.eck("schnauze", haut, 3.1, [(46, 49), (57, 54.5), (46, 58.5)], gelenk=kg)
    f.ell("kopf", haut, 3, 43, 53, 8, 6.5, gelenk=kg)
    f.ell("nase", DUNKEL, 3.2, 57, 54.5, 1.7, 1.5, gelenk=kg)
    f.ell("ohr", haut2, 3.3, 38.5, 47.5, 2.4, 2.8, gelenk=kg)
    f.auge("kopf", 46, 50)
    f.wange("kopf", 45, 55)
    kopf = ("schnauze", "kopf", "nase", "ohr")
    ball = ("stacheln", "glanz")
    a, b = ("fussH",), ("fussV",)

    def einrollen(p, c):  # Kopf und Füße einziehen, Stachelkugel
        h = huelle(c)
        p.setze(kopf, dx=-12 * h, dy=0.5 * h)
        p.setze(ball, rot=62 * h, sx=1 + 0.04 * h, sy=1 + 0.08 * h, dy=-3.5 * h)
        p.setze("koerper", sy=1 + 0.1 * h, dy=-3.5 * h)
        p.setze((a + b), sy=1 - 0.8 * h, dy=-1 * h)
        p.augen = h < 0.5

    def ruhe(p, c):
        atmen("koerper", kopf, ball, 0.03, 3, 0)(p, c)
        p.setze("schnauze", dx=0.7 * abs(welle(2 * c)))
        p.setze("nase", dx=0.7 * abs(welle(2 * c)))

    f.ruhig = ruhe
    f.bewegen = schritt(a, b, 20, (), kopf, wipp=0.4, kopf_rot=3)
    f.aktion = einrollen
    f.ausruhen = ducken(1.03, 0.9, kopf, 1, 6)
    return f


@tier("wald", "hase", "Feldhase", H, 0.13, "Feldhasen schlagen Haken: Sie wechseln im vollen Lauf blitzschnell die Richtung.")
def hase():
    fell, fell2, dunkel, hell = "#b98a5a", "#8d6540", "#4a3424", "#f1e2c6"
    hip = (24, 57)
    eg = (40, 38)  # Gelenk der Ohren
    f = Figur()
    f.ell("schwanz", hell, 0.5, 14, 45, 3.2, 3.2, gelenk=hip)
    f.kap("armF", fell2, 1, (36, 50), (36, 59), 1.8, gelenk=hip)
    f.kap("hfuss", fell, 3.05, (19, 59.6), (29, 59.6), 1.9, gelenk=(24, 50))
    f.ell("koerper", fell, 2, 29, 47, 12.5, 8.5, -6, gelenk=hip)
    f.ell("bauch", hell, 2.2, 32, 52, 7, 3.5, kante=False, gelenk=hip)
    f.ell("keule", fell, 3, 23, 51.5, 7.5, 8.5, gelenk=(24, 50))
    f.kap("arm", fell, 3.1, (39, 50), (40, 59), 1.9, gelenk=hip)
    f.ell("pfote", fell, 3.2, 41, 59.6, 3, 1.6, gelenk=hip)
    f.kap("ohrH", fell2, 4, (37, 36), (33, 18), 2.7, gelenk=eg)
    f.kap("ohrV", fell, 4.5, (41, 36), (41, 17), 2.9, gelenk=eg)
    f.kap("ohrIn", "#e8b8a0", 4.6, (41, 33), (41, 21), 1.1, kante=False, gelenk=eg)
    f.ell("ohrspitze", dunkel, 4.7, 41, 16.6, 2.5, 2, gelenk=eg)
    f.ell("kopf", fell, 5, 43, 41, 6.4, 5.6, gelenk=hip)
    f.ell("schnauze", hell, 5.5, 48, 43.5, 3.3, 2.6, gelenk=hip)
    f.ell("nase", "#c98a80", 5.6, 50.8, 42.3, 1.2, 1, gelenk=hip)
    f.auge("kopf", 45, 38)
    f.wange("kopf", 43, 43)
    ohr = ("ohrH", "ohrV", "ohrIn", "ohrspitze")
    gel = {"ohrH": eg, "ohrV": eg, "ohrIn": eg, "ohrspitze": eg}
    oben = ("schwanz", "armF", "koerper", "bauch", "arm", "pfote", "kopf", "schnauze", "nase")
    kopf = ("kopf", "schnauze", "nase")
    hinten = ("keule", "hfuss")
    vorn = ("arm", "pfote", "armF")

    def ruhe(p, c):
        atmen("koerper", kopf, "schwanz", 0.03, 2, 0)(p, c)
        p.setze(ohr, rot=4 * welle(c))

    def maennchen(p, c):  # aufrichten, Ohren drehen, wittern
        h = huelle(c)
        umkreisen(p, gel, ohr, hip, -34 * h)
        p.setze(oben, rot=-34 * h)
        p.setze("keule", rot=-8 * h)
        p.setze(("arm", "pfote", "armF"), rot=24 * h, dy=-1 * h)
        p.setze(ohr, rot=16 * h * welle(c + 1) - 8 * h)
        p.setze(("schnauze", "nase"), dx=0.7 * h * abs(welle(2 * c)))
        p.setze("hfuss", sx=1 + 0.06 * h)

    f.ruhig = ruhe
    f.bewegen = huepfen(7, hinten, kopf + ohr, "schwanz")
    f.aktion = maennchen
    f.ausruhen = ducken(1.06, 0.86, kopf + ohr, 2, 6)
    f.zweit = ("rennen", rennen(("keule", "hfuss", "arm", "pfote"), ("armF",), 18, "schwanz", kopf + ohr, 4, 1.08))
    return f


@tier("wald", "fuchs", "Fuchs", H, 0.16, "Füchse hören eine Maus unter der Schneedecke quieken.")
def fuchs():
    fell, fell2, dunkel, weiss = "#d9622b", "#b04a1e", "#2f2420", "#f7f0e4"
    kg, sg = (40, 40), (22, 43)
    f = Figur()
    f.ell("schwanz", fell, 0.5, 13.5, 47, 10.5, 5, -20, gelenk=sg)
    f.ell("schwanzspitze", weiss, 0.6, 6.5, 50, 4.4, 3.8, -20, gelenk=sg)
    f.kap("beinHH", dunkel, 1, (21, 48), (21, 59.5), 1.9)
    f.kap("beinVH", dunkel, 1, (38, 48), (38, 59.5), 1.9)
    f.ell("koerper", fell, 2, 30, 44, 14, 7.6)
    f.ell("bauch", weiss, 2.3, 31, 49.6, 9, 2.4, kante=False)
    f.ell("brust", weiss, 2.4, 41, 47, 4.6, 5, kante=False)
    f.kap("beinHV", dunkel, 3, (25, 49), (25, 59.5), 2.1)
    f.ell("keule", fell, 3.2, 23, 47, 5.2, 5.4)
    f.kap("beinVV", dunkel, 3, (41, 49), (42, 59.5), 2.1)
    f.eck("ohrF", fell2, 4.2, [(36, 33), (36.5, 19.5), (43, 31)], gelenk=kg)
    f.eck("ohr", fell, 4.5, [(40, 32), (43, 18.5), (48, 31)], gelenk=kg)
    f.eck("ohrIn", dunkel, 4.6, [(42.5, 30), (43.5, 22.5), (46, 30)], gelenk=kg, kante=False)
    f.ell("kopf", fell, 5, 45, 36, 7.6, 6.2, gelenk=kg)
    f.eck("schnauze", fell, 5.1, [(49, 33.5), (59, 38.5), (49, 40.5)], gelenk=kg)
    f.eck("kiefer", weiss, 5.15, [(49, 39), (57.5, 39.2), (49, 43.5)], gelenk=kg, kante=False)
    f.ell("backe", weiss, 5.2, 46.5, 40.5, 5, 3, kante=False, gelenk=kg)
    f.ell("nase", dunkel, 5.4, 58.5, 38.3, 1.6, 1.4, gelenk=kg)
    f.auge("kopf", 47, 33)
    kopf = ("ohrF", "ohr", "ohrIn", "kopf", "schnauze", "kiefer", "backe", "nase")
    schwanz = ("schwanz", "schwanzspitze")
    a, b = ("beinHH", "beinVV"), ("beinHV", "beinVH")

    def spring(p, c):  # Mäusesprung: ducken, hochschnellen, Nase voran
        cr = [0, 0.6, 1, 0.3, 0, 0, 0, 0][c]
        ju = [0, 0, 0.2, 1, 1, 0.4, 0.1, 0][c]
        p.alle(dy=-9 * ju + 2 * cr, dx=2 * ju)
        p.setze(kopf, rot=10 * cr + 24 * ju)
        p.setze(("beinHH", "beinHV"), rot=38 * ju - 6 * cr)
        p.setze(("beinVV", "beinVH"), rot=-36 * ju)
        p.setze(schwanz, rot=-18 * ju + 10 * cr)
        p.setze("keule", rot=20 * ju)

    def ruhe(p, c):
        atmen("koerper", kopf, schwanz, 0.03, 2, 7)(p, c)
        p.setze(("ohr", "ohrIn"), rot=3 * welle(2 * c))

    f.ruhig = ruhe
    f.bewegen = schritt(a, b, 16, schwanz, kopf, wipp=0.6, kopf_rot=1.5)
    f.aktion = spring
    f.ausruhen = liegen(a + b, 4, kopf, 2, 12, schwanz_rot=-14, schwanz=schwanz)
    f.zweit = ("rennen", rennen(a, b, 32, schwanz, kopf, 2.2))
    return f


@tier("wald", "rotkehlchen", "Rotkehlchen", H, 0.06, "Rotkehlchen singen auch im Winter und sogar nachts unter Straßenlaternen.")
def rotkehlchen():
    braun, braun2, orange, hell, dunkel = "#8b6a4a", "#5f4630", "#e8692b", "#efe3cf", "#3d3027"
    kg, sh = (36, 38), (31, 41)
    f = Figur()
    f.kap("schwanz", braun2, 0.5, (22, 48), (13, 53), 2.3, gelenk=(23, 47))
    f.kap("beinH", dunkel, 1, (30, 55), (30, 60), 0.9)
    f.kap("beinV", dunkel, 1, (35, 55), (35, 60), 0.9)
    f.kap("zehH", dunkel, 1.1, (29, 60.8), (33, 60.8), 0.7, kante=False)
    f.kap("zehV", dunkel, 1.1, (34, 60.8), (38, 60.8), 0.7, kante=False)
    f.ell("fluegelF", "#4f3a28", 1.5, 28, 43, 8, 5, 20, gelenk=sh)
    f.ell("koerper", braun, 2, 31, 45, 11, 9.5)
    f.ell("bauch", hell, 2.3, 35, 50.5, 7, 5, kante=False)
    f.ell("brust", orange, 2.4, 38, 44.5, 6.5, 6.5, kante=False)
    f.ell("fluegel", braun2, 3, 27, 45, 8, 5.5, 20, gelenk=sh)
    f.ell("kopf", braun, 5, 38, 33, 8, 7.2, gelenk=kg)
    f.ell("gesicht", orange, 5.2, 41, 35, 5.8, 5.3, kante=False, gelenk=kg)
    f.eck("schnabel1", dunkel, 5.5, [(45, 31.8), (51.5, 33.6), (45, 34.6)], gelenk=kg)
    f.eck("schnabel2", dunkel, 5.4, [(45, 34.8), (50, 35.8), (45, 36.8)], gelenk=(45, 35))
    f.auge("kopf", 40, 30)
    kopf = ("kopf", "gesicht", "schnabel1", "schnabel2")
    fl = ("fluegel", "fluegelF")
    beine = ("beinH", "beinV", "zehH", "zehV")

    def flug(p, c):
        t = (1 - math.cos(TAU * 2 * c / 8)) / 2
        p.setze("fluegel", rot=70 * t + 10, sx=1.3, sy=1 + 0.2 * t)
        p.setze("fluegelF", rot=50 * t + 25, sx=1.3)
        p.setze(beine, sy=0.5, dy=-2)
        p.alle(dy=-9 - 2 * t)
        p.setze("schwanz", rot=-8 * t)

    def singen(p, c):
        h = huelle(c)
        n = abs(welle(2 * c))
        p.setze(kopf, rot=-14 * h)
        p.setze("schnabel2", rot=24 * h * (0.4 + 0.6 * n))
        p.setze("schnabel1", rot=-6 * h * n)
        p.setze("brust", sx=1 + 0.08 * h, sy=1 + 0.08 * h)
        p.setze("koerper", sy=1 + 0.03 * h)
        if 2 <= c <= 6:
            x, y = [(0, 0), (0, 0), (54, 25), (57, 21), (53, 19), (57, 16), (54, 13), (0, 0)][c]
            p.funke("kopf", x, y)

    def ruhe(p, c):
        atmen("koerper", kopf, "schwanz", 0.03, 2, 4)(p, c)
        p.setze("schwanz", rot=4 * welle(2 * c))

    f.ruhig = ruhe
    f.bewegen = huepfen(6, (), kopf, "schwanz", mal=2)
    f.aktion = singen
    f.ausruhen = ducken(1.05, 0.88, kopf, 2, 6)
    f.zweit = ("fliegen", flug)
    return f


@tier("wald", "reh", "Reh", U, 0.26, "Rehkitze haben weiße Flecken, damit sie im Sonnenlicht am Waldboden kaum auffallen.")
def reh():
    fell, fell2, hell, dunkel, geweih = "#b86b3a", "#8f4f29", "#f1e1c4", "#2f2420", "#d8c9a5"
    kg = (38, 34)
    f = Figur()
    for n, x0, x1, col in (("HH", 20, 20, fell2), ("VH", 37, 37, fell2)):
        f.kap("bein" + n, col, 1, (x0, 41), (x1, 59), 1.4)
        f.ell("huf" + n, dunkel, 1.1, x1, 60.2, 1.8, 1.2, gelenk=(x0, 41))
    f.ell("koerper", fell, 2, 27, 38, 13.5, 7.5, -4)
    f.ell("bauch", hell, 2.3, 28, 43.5, 10, 2.2, kante=False)
    f.ell("spiegel", hell, 2.5, 14.5, 36, 3.6, 5, kante=False, gelenk=(15, 36))
    for n, x0, x1 in (("HV", 23, 23), ("VV", 40, 41)):
        f.kap("bein" + n, fell, 3, (x0, 41), (x1, 59), 1.6)
        f.ell("huf" + n, dunkel, 3.3, x1, 60.2, 1.9, 1.2, gelenk=(x0, 41))
    f.kap("hals", fell, 4, (37, 35), (43, 20), 3.4, gelenk=kg)
    f.ell("kehle", hell, 4.5, 41, 28, 1.8, 4.4, 14, kante=False, gelenk=kg)
    f.ell("ohrF", fell2, 4.4, 46, 11, 1.7, 3.4, 30, gelenk=kg)
    f.ell("ohr", fell, 4.6, 41.5, 12, 1.9, 3.8, -35, gelenk=kg)
    f.ell("ohrIn", "#e8b8a0", 4.65, 41.5, 12.3, 0.9, 2.4, -35, kante=False, gelenk=kg)
    f.kap("geweih1", geweih, 4.8, (43.5, 12), (42, 5.5), 0.8, gelenk=kg)
    f.kap("geweih2", geweih, 4.8, (42.8, 8.5), (45.5, 5.5), 0.7, gelenk=kg)
    f.ell("kopf", fell, 5, 46, 17, 5.8, 4.3, 25, gelenk=kg)
    f.ell("schnauze", hell, 5.3, 51.5, 19.5, 3.2, 2.7, 25, gelenk=kg)
    f.ell("nase", dunkel, 5.4, 54, 20.6, 1.4, 1.2, gelenk=kg)
    f.auge("kopf", 47, 14)
    kopf = ("hals", "kehle", "ohrF", "ohr", "ohrIn", "geweih1", "geweih2", "kopf", "schnauze", "nase")
    ohr = ("ohr", "ohrIn")
    a = ("beinHH", "hufHH", "beinVV", "hufVV")
    b = ("beinHV", "hufHV", "beinVH", "hufVH")

    def aufmerksam(p, c):  # Kopf hoch, Ohren zucken, Spiegel blitzt
        h = huelle(c)
        p.setze(kopf, rot=-9 * h)
        p.setze(ohr + ("ohrF",), rot=22 * h * welle(2 * c + 1) - 4 * h)
        p.setze("spiegel", sx=1 + 0.5 * h * abs(welle(2 * c)), sy=1 + 0.15 * h)
        p.setze("schnauze", dy=0.5 * h * abs(welle(2 * c)))

    def ruhe(p, c):
        atmen("koerper", kopf, "spiegel", 0.02, 1.5, 0)(p, c)
        p.setze(ohr, rot=5 * welle(2 * c))

    f.ruhig = ruhe
    f.bewegen = schritt(a, b, 12, "spiegel", kopf, wipp=0.7, kopf_rot=2)
    f.aktion = aufmerksam
    f.ausruhen = liegen(a + b, 12, kopf, 3, 18, schwanz=(), schwanz_rot=0)
    f.zweit = ("rennen", rennen(a, b, 30, "spiegel", kopf, 3, 1.06))
    return f


@tier("wald", "dachs", "Dachs", U, 0.12, "Dachse graben riesige Baue mit vielen Gängen, die oft über Generationen bewohnt werden.")
def dachs():
    grau, grau2, hell, weiss = "#8c8a94", "#5d5b66", "#b4b2ba", "#f4f1ea"
    kg = (40, 50)
    f = Figur()
    f.kap("schwanz", grau, 0.5, (15, 46), (9.5, 50), 2.2, gelenk=(16, 46))
    f.kap("beinHH", DUNKEL, 1, (20, 53), (20, 59.5), 2.4)
    f.kap("beinVH", DUNKEL, 1, (39, 53), (39, 59.5), 2.4)
    f.ell("koerper", grau, 2, 29, 47, 15.5, 10, -3)
    f.ell("ruecken", hell, 2.5, 29, 41.5, 12, 3.8, -3, kante=False)
    f.ell("bauch", DUNKEL, 2.2, 30, 55, 11, 3, kante=False)
    f.kap("beinHV", DUNKEL, 3, (24, 53), (24, 59.5), 2.6)
    f.kap("beinVV", DUNKEL, 3, (43, 53), (44, 59.5), 2.6)
    f.kap("kralle", ELFENBEIN, 3.2, (45.5, 60.4), (49, 60.4), 0.7, kante=False, gelenk=(43, 53))
    f.ell("ohr", DUNKEL, 4.8, 41.5, 43, 2.2, 2.4, gelenk=kg)
    f.ell("ohrspitze", weiss, 4.9, 41.5, 41.8, 1.5, 1, kante=False, gelenk=kg)
    f.ell("kopf", weiss, 5, 46, 48, 8.6, 7.4, 8, gelenk=kg)
    f.ell("schnauze", weiss, 5.2, 53, 51.5, 4.5, 3.2, 8, gelenk=kg)
    f.kap("streifen", DUNKEL, 5.5, (40, 42.5), (55, 47.5), 1.5, kante=False, gelenk=kg)
    f.ell("nase", DUNKEL, 5.6, 57.3, 51.5, 2, 1.8, gelenk=kg)
    f.auge("kopf", 47, 50)
    kopf = ("ohr", "ohrspitze", "kopf", "schnauze", "streifen", "nase")
    a, b = ("beinHH", "beinVV", "kralle"), ("beinHV", "beinVH")

    def graben(p, c):  # Kopf runter, mit den Vorderpfoten Erde scharren
        h = huelle(c)
        p.setze(kopf, rot=16 * h, dy=2 * h, dx=-0.5 * h)
        p.setze(("beinVV", "kralle"), rot=34 * h * abs(welle(2 * c)))
        p.setze("beinVH", rot=-24 * h * abs(welle(2 * c + 1)))
        p.setze("schwanz", rot=-10 * h)
        brauen = (140, 100, 60)
        if c in (2, 4, 6):
            p.punkt("koerper", 34, 57, brauen)
            p.punkt("koerper", 30, 55, brauen)
            p.punkt("koerper", 38, 59, brauen)
        if c in (3, 5):
            p.punkt("koerper", 32, 59, brauen)
            p.punkt("koerper", 27, 57, brauen)
            p.punkt("koerper", 36, 56, brauen)

    f.ruhig = atmen("koerper", kopf, "schwanz", 0.03, 2, 4)
    f.bewegen = schritt(a, b, 18, "schwanz", kopf, wipp=0.4, kopf_rot=2)
    f.aktion = graben
    f.ausruhen = liegen(a + b, 3, kopf, 1, 8)
    return f


@tier("wald", "wildschwein", "Wildschwein", U, 0.17, "Frischlinge tragen helle Längsstreifen – wie ein Tarnmuster im Laub.")
def wildschwein():
    borste, dunkel, hell, russel = "#5a4636", "#2f2420", "#7a6350", "#b0807a"
    kg = (40, 40)
    f = Figur()
    f.kap("schwanz", dunkel, 0.5, (12, 40), (9, 46), 1, gelenk=(12, 40))
    f.kap("beinHH", dunkel, 1, (19, 50), (19, 59.3), 2.3)
    f.kap("beinVH", dunkel, 1, (40, 50), (40, 59.3), 2.3)
    f.ell("koerper", borste, 2, 28, 43, 17, 11, -5)
    f.eck("maehne", dunkel, 2.6, [(13, 41), (16, 33), (19, 37), (21, 30.5), (24, 35), (27, 29.5), (30, 34), (33, 29), (35, 34), (38, 30), (41, 34), (43, 41), (28, 38)])
    f.kap("beinHV", borste, 3, (24, 50), (24, 59.3), 2.5)
    f.kap("beinVV", borste, 3, (43, 50), (43, 59.3), 2.5)
    for n, x in (("HV", 24), ("VV", 43), ("HH", 19), ("VH", 40)):
        f.ell("huf" + n, dunkel, 3.3 if "V" in n[:1] or n == "HV" else 1.1, x, 60.4, 2.5, 1.2, gelenk=(x, 50))
    f.eck("ohr", borste, 4.2, [(40, 36), (42, 27), (47, 35)], gelenk=kg)
    f.ell("kopf", "#6b5443", 4, 45, 42.5, 8, 7.4, 5, gelenk=kg)
    f.ell("wange", hell, 4.3, 46, 46, 4, 2.8, kante=False, gelenk=kg)
    f.ell("schnauze", russel, 4.5, 52.5, 46, 5, 3.8, 5, gelenk=kg)
    f.ell("scheibe", "#c9958a", 4.6, 57, 46.5, 1.7, 3.2, 5, gelenk=kg)
    f.eck("hauer", ELFENBEIN, 4.8, [(50, 49.5), (53.5, 43.5), (54.5, 49.5)], gelenk=kg)
    f.auge("kopf", 46, 40)
    kopf = ("ohr", "kopf", "wange", "schnauze", "scheibe", "hauer")
    schwanz = ("schwanz",)
    a, b = ("beinHH", "hufHH", "beinVV", "hufVV"), ("beinHV", "hufHV", "beinVH", "hufVH")

    def wuehlen(p, c):  # Rüssel in den Boden, Erde fliegt
        h = huelle(c)
        n = abs(welle(2 * c))
        p.setze(kopf, rot=15 * h, dy=3 * h, dx=1.2 * h * n)
        p.setze(("beinVV", "hufVV", "beinVH", "hufVH"), sy=1 - 0.12 * h)
        p.setze(schwanz, rot=-14 * h * welle(2 * c))
        erde = (130, 95, 60)
        if c in (2, 4, 6):
            p.punkt("koerper", 55, 57, erde)
            p.punkt("koerper", 58, 55, erde)
            p.punkt("koerper", 53, 54, erde)
        if c in (3, 5):
            p.punkt("koerper", 57, 58, erde)
            p.punkt("koerper", 60, 56, erde)

    f.ruhig = atmen("koerper", kopf, schwanz, 0.03, 2, 8)
    f.bewegen = schritt(a, b, 18, schwanz, kopf, wipp=0.5)
    f.aktion = wuehlen
    f.ausruhen = liegen(a + b, 5, kopf, 1, 8)
    f.zweit = ("rennen", rennen(a, b, 30, schwanz, kopf, 1.8))
    return f


@tier("wald", "luchs", "Luchs", S, 0.2, "Die Haarpinsel an den Ohren helfen ihm vielleicht beim Hören.")
def luchs():
    fell, fell2, hell, fleck, rosa = "#c79a5c", "#a37a40", "#f3e6cc", "#7a5530", "#c98a80"
    kg = (41, 40)
    f = Figur()
    f.kap("schwanz", fell, 0.5, (17, 43), (12, 47), 2.4, gelenk=(17, 43))
    f.ell("schwanzspitze", DUNKEL, 0.6, 10.8, 48, 2.2, 2.6, gelenk=(17, 43))
    f.kap("beinHH", fell2, 1, (21, 48), (21, 59.4), 2.2)
    f.kap("beinVH", fell2, 1, (38, 48), (38, 59.4), 2.2)
    f.ell("pfoteHH", fell2, 1.1, 21.5, 60.2, 3, 1.7, gelenk=(21, 48))
    f.ell("pfoteVH", fell2, 1.1, 38.5, 60.2, 3, 1.7, gelenk=(38, 48))
    f.ell("koerper", fell, 2, 29, 44, 13, 7.5, 4)
    for i, (x, y) in enumerate(((20, 41), (25, 39.5), (30, 41), (35, 42), (23, 46), (29, 46.5), (34, 47), (39, 45), (17, 45))):
        f.ell(f"fleck{i}", fleck, 2.5, x, y, 1.2, 1, kante=False)
    f.ell("bauch", hell, 2.3, 31, 50, 9, 2.2, kante=False)
    f.kap("beinHV", fell, 3, (25, 49), (25, 59.4), 2.5)
    f.kap("beinVV", fell, 3, (40, 49), (41, 59.4), 2.4)
    f.ell("pfoteHV", fell, 3.3, 26, 60.2, 3.4, 1.7, gelenk=(25, 49))
    f.ell("pfoteVV", fell, 3.3, 42, 60.2, 3.4, 1.7, gelenk=(40, 49))
    f.eck("ohrF", fell2, 4.2, [(45, 30), (49, 20), (52, 32)], gelenk=kg)
    f.kap("tuftF", DUNKEL, 4.3, (49, 21.5), (50.5, 16.5), 1.2, kante=False, gelenk=kg)
    f.eck("ohr", fell, 4.5, [(39, 31), (40.5, 20.5), (46.5, 30)], gelenk=kg)
    f.kap("tuft", DUNKEL, 4.6, (40.5, 21.5), (39.5, 16), 1.2, kante=False, gelenk=kg)
    f.ell("kopf", fell, 5, 46, 36, 8.2, 6.8, gelenk=kg)
    f.eck("krause", hell, 5.2, [(39, 37), (40, 45), (43.5, 43), (46.5, 48.5), (50, 43), (54, 40), (52, 37)], gelenk=kg, kante=False)
    f.ell("kiefer", hell, 5.3, 50.5, 42, 3.5, 1.5, gelenk=(44, 40))
    f.ell("schnauze", hell, 5.4, 51.2, 39.3, 3.2, 2.6, gelenk=kg)
    f.ell("nase", rosa, 5.5, 53.8, 38.4, 1.5, 1.2, gelenk=kg)
    f.auge("kopf", 47, 33)
    kopf = ("ohrF", "tuftF", "ohr", "tuft", "kopf", "krause", "kiefer", "schnauze", "nase")
    schwanz = ("schwanz", "schwanzspitze")
    a = ("beinHH", "pfoteHH", "beinVV", "pfoteVV")
    b = ("beinHV", "pfoteHV", "beinVH", "pfoteVH")

    def strecken(p, c):  # Katzenbuckel-Strecken, Gähnen, Ohren drehen
        h = huelle(c)
        p.setze(("beinVV", "pfoteVV", "beinVH", "pfoteVH"), rot=-30 * h, sy=1 - 0.12 * h)
        p.setze(kopf + ("ohrF",), dy=3.5 * h, dx=2 * h)
        p.setze(kopf, rot=-6 * h)
        g = h * (1 if c in (3, 4, 5) else 0.3)
        p.setze("kiefer", rot=28 * g, dy=1 * g)
        p.setze(("ohr", "tuft", "ohrF", "tuftF"), rot=-6 * h)
        p.setze(schwanz, rot=-25 * h)
        if g > 0.9:
            p.offen = False

    f.ruhig = atmen("koerper", kopf, schwanz, 0.03, 2, 5)
    f.bewegen = schritt(a, b, 18, schwanz, kopf, wipp=0.5, schwanz_rot=3)
    f.aktion = strecken
    f.ausruhen = liegen(a + b, 7, kopf, 2, 10, schwanz=schwanz, schwanz_rot=-12)
    f.zweit = ("rennen", rennen(a, b, 36, schwanz, kopf, 2.4, 1.08))
    return f


@tier("wald", "waldkauz", "Waldkauz", E, 0.13, "Eulen fliegen fast lautlos – ihre Federn haben weiche, gezackte Ränder.")
def waldkauz():
    braun, braun2, hell, scheibe, schnabel = "#8a6a47", "#5f4630", "#efe0c0", "#e6c9a0", "#e09a30"
    fg, sh = (35.5, 25), (27, 31)
    f = Figur(); f.flug = True
    f.ell("fluegelF", braun2, 1, 38, 42, 6, 13, 8, gelenk=(33, 31))
    f.kap("schwanz", braun2, 1.2, (28, 55), (26, 59.2), 2.4)
    f.ell("fussH", "#d9b57a", 1.5, 30, 60.2, 3.2, 1.6)
    f.ell("fussV", "#d9b57a", 1.5, 37, 60.2, 3.2, 1.6)
    f.ell("koerper", braun, 2, 32, 43, 12.5, 15)
    f.ell("bauch", hell, 2.3, 35, 45, 8, 11.5, kante=False)
    for i, (x, y) in enumerate(((32, 37), (36, 36.5), (40, 38), (34, 43), (38, 43), (42, 45), (33, 49), (37, 50), (41, 51))):
        f.kap(f"strich{i}", braun2, 2.4, (x, y), (x, y + 3), 0.6, kante=False)
    f.ell("fluegel", "#6f5238", 3, 26, 44, 6.5, 13.5, 6, gelenk=sh)
    for i, (x, y) in enumerate(((24, 38), (28, 43), (24, 48), (28, 52))):
        f.ell(f"ffleck{i}", hell, 3.1, x, y, 1.3, 1, kante=False, gelenk=sh)
    f.ell("kopf", braun, 5, 33, 24, 11.5, 9.5)
    f.ell("scheibe", scheibe, 5.2, 35.5, 25, 9, 7.6, kante=False, gelenk=fg)
    f.ell("ring1", "#6b4a2a", 5.3, 32, 24, 3.4, 3.6, kante=False, gelenk=fg)
    f.ell("ring2", "#6b4a2a", 5.3, 39, 24, 3.4, 3.6, kante=False, gelenk=fg)
    f.eck("schnabel", schnabel, 5.5, [(34, 25.5), (37, 25.5), (35.5, 30.5)], gelenk=fg)
    f.auge("scheibe", 31, 22)
    f.auge("scheibe", 38, 22)
    gesicht = ("scheibe", "ring1", "ring2", "schnabel")
    fl = ("fluegel", "ffleck0", "ffleck1", "ffleck2", "ffleck3")
    rumpf = ("koerper", "bauch")

    def dreh(p, tu):
        p.setze(gesicht, dx=tu, sx=1 - 0.03 * abs(tu))

    def ruhe(p, c):
        atmen(rumpf, (), "schwanz", 0.02, 0, 3)(p, c)
        dreh(p, 3 * welle(c))

    def flattern_(p, c):
        t = (1 - math.cos(TAU * 2 * c / 8)) / 2
        p.setze(fl, rot=42 * t, sy=1 + 0.15 * t, sx=1 + 0.05 * t)
        p.setze("fluegelF", rot=58 * t, sy=1 + 0.15 * t, sx=1 + 0.05 * t)
        p.alle(dy=-3 * t)
        p.setze("schwanz", rot=-6 * t)
        dreh(p, 0)

    def spreizen(p, c):  # Flügel breit, Kopf über die Schulter gedreht
        h = huelle(c)
        p.setze(fl, rot=50 * h, sy=1 + 0.18 * h, sx=1 + 0.08 * h)
        p.setze("fluegelF", rot=66 * h, sy=1 + 0.18 * h, sx=1 + 0.06 * h)
        p.setze("schwanz", rot=-8 * h)
        dreh(p, -5 * h)

    f.ruhig = ruhe
    f.bewegen = flattern_
    f.aktion = spreizen
    f.ausruhen = ducken(1.06, 0.88, (), 0, 0)
    return f
