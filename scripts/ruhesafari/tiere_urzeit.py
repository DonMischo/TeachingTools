"""Urzeit: zehn Dinosaurier als Figuren (siehe tiere.py)."""
import math

from tiere import E, H, S, U, Figur, atmen, flattern, huelle, liegen, rennen, runter, schritt, tier, welle

DUNKEL = "#2b2a33"
ELFENBEIN = "#f3ecd8"
KRALLE = "#e9dfc4"
ZAHN = (255, 255, 255)


def fuesse(f, haut, paare, z, y=59.6, rx=3.2, ry=1.5):
    """Fuß-Ellipsen zu Beinen: paare = [(name, x_hüfte, y_hüfte, x_fuß)]"""
    for n, xh, yh, xf in paare:
        f.ell("fuss" + n, haut, z, xf + 0.6, y, rx, ry, gelenk=(xh, yh))


# ── Triceratops ───────────────────────────────────────────────────────────

@tier("urzeit", "triceratops", "Triceratops", H, 0.22, "Triceratops heißt »Dreihorngesicht«.")
def triceratops():
    haut, haut2, bauch = "#6bae5a", "#4a8a45", "#efe0a6"
    orange, gelb, tan = "#e8883e", "#f5d060", "#d9b36a"
    kg = (45, 42)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (16, 41), (7, 51), 2.5, gelenk=(16, 41))
    for n, x in (("HH", 17), ("VH", 36)):
        f.kap("bein" + n, haut2, 1, (x, 47), (x, 58.6), 2.8)
        f.ell("fuss" + n, tan, 1.1, x + 0.8, 59.7, 3.2, 1.4, gelenk=(x, 47))
    f.ell("koerper", haut, 2, 27, 41, 15, 9.5)
    f.ell("bauch", bauch, 2.3, 28, 47, 10, 3.2, kante=False)
    for i, (x, y, r) in enumerate(((20, 37, 1.8), (26, 35, 2.1), (32, 36, 1.8), (36, 40, 1.5), (22, 42, 1.4))):
        f.ell(f"fleck{i}", haut2, 2.5, x, y, r, r * 0.8, kante=False)
    for n, x in (("HV", 22), ("VV", 41)):
        f.kap("bein" + n, haut, 3, (x, 47), (x, 58.6), 3.1)
        f.ell("fuss" + n, tan, 3.1, x + 0.8, 59.7, 3.4, 1.5, gelenk=(x, 47))
    f.ell("frill", orange, 3.5, 41.5, 31, 9.5, 11.5, -20, gelenk=kg)
    f.ell("frillmitte", gelb, 3.6, 41.5, 31.5, 5.6, 7.4, -20, kante=False, gelenk=kg)
    for i, (x, y) in enumerate(((34, 25), (37.5, 21), (43, 20), (48, 23.5))):
        f.ell(f"frillpunkt{i}", "#a8472a", 3.7, x, y, 1.4, 1.4, kante=False, gelenk=kg)
    f.eck("horn2", "#cfc4a4", 3.9, [(40, 38), (54, 27.5), (49, 39)], gelenk=kg)
    f.ell("kopf", haut, 4, 48, 42.5, 8.8, 7.6, gelenk=kg)
    f.ell("schnabel", tan, 4.2, 55, 45, 4.4, 3.6, gelenk=kg)
    f.eck("horn", ELFENBEIN, 4.6, [(43, 39), (58.5, 27), (52, 41)], gelenk=kg)
    f.eck("nasenhorn", ELFENBEIN, 4.5, [(53.5, 41), (59.5, 35), (58, 44)], gelenk=kg)
    f.auge("kopf", 48, 41)
    f.wange("kopf", 51, 45)
    kopf_ohne_frill = ("horn2", "kopf", "schnabel", "horn", "nasenhorn")
    frill = ("frill", "frillmitte", "frillpunkt0", "frillpunkt1", "frillpunkt2", "frillpunkt3")
    kopf = kopf_ohne_frill + frill
    a, b = ("beinHH", "fussHH", "beinVV", "fussVV"), ("beinHV", "fussHV", "beinVH", "fussVH")

    def schuetteln(p, c):  # Krause senken, Hörner schütteln
        h = huelle(c)
        p.setze(frill, rot=-16 * h)
        p.setze(kopf, rot=9 * h * welle(2 * c) + 4 * h, dy=1 * h)
        p.setze("schwanz", rot=6 * h)

    f.ruhig = atmen("koerper", kopf, "schwanz", 0.025, 2, 6)
    f.bewegen = schritt(a, b, 12, "schwanz", kopf, wipp=0.6, kopf_rot=1.5)
    f.aktion = schuetteln
    f.ausruhen = liegen(a + b, 7, kopf, 2, 10)
    return f


# ── Stegosaurus ───────────────────────────────────────────────────────────

@tier("urzeit", "stegosaurus", "Stegosaurus", H, 0.22, "Das Gehirn des Stegosaurus war nur etwa so groß wie eine Walnuss.")
def stegosaurus():
    haut, haut2, bauch = "#a9bf4c", "#7e9a38", "#f0e4a8"
    plattenfarben = ("#f08a3c", "#f6bd45")
    kg = (42, 44)
    tg = (17, 40)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (17, 40), (9, 45.5), 3.2, gelenk=tg)
    for i, (pts, farbe) in enumerate((
        ([(9, 43), (5, 35), (13, 41)], ELFENBEIN),
        ([(13, 41), (11, 33), (17, 39)], ELFENBEIN),
        ([(8, 47), (2.5, 46.5), (7, 44)], ELFENBEIN),
        ([(10, 49), (4, 50.5), (8, 46.5)], ELFENBEIN),
    )):
        f.eck(f"dorn{i}", farbe, 0.6, pts, gelenk=tg)
    for n, x in (("HH", 25), ("VH", 43)):
        f.kap("bein" + n, haut2, 1, (x, 48), (x, 58.6), 2.6)
        f.ell("fuss" + n, "#c9a15a", 1.1, x + 0.8, 59.7, 3, 1.4, gelenk=(x, 48))
    for i, (x, h) in enumerate(((19, 7), (23.5, 10.5), (28, 12.5), (32.5, 12.5), (37, 10), (41, 7))):
        top = 41 - 9.4 * math.sqrt(max(0, 1 - ((x - 30) / 15) ** 2))
        yb = top + 2.5
        f.eck(f"platte{i}", plattenfarben[i % 2], 1.9,
              [(x - 3.8, yb), (x - 3, yb - h * 0.6), (x, yb - h), (x + 3, yb - h * 0.6), (x + 3.8, yb)])
    f.ell("koerper", haut, 2, 30, 41, 15, 9.4)
    f.ell("bauch", bauch, 2.3, 31, 47.2, 10, 3, kante=False)
    for i, (x, y) in enumerate(((22, 38), (28, 36.5), (34, 37), (38, 40))):
        f.ell(f"fleck{i}", haut2, 2.5, x, y, 1.7, 1.4, kante=False)
    for n, x in (("HV", 21), ("VV", 39)):
        f.kap("bein" + n, haut, 3, (x, 48), (x, 58.6), 3 if n == "HV" else 2.8)
        f.ell("fuss" + n, "#c9a15a", 3.1, x + 0.8, 59.7, 3.3, 1.5, gelenk=(x, 48))
    f.kap("hals", haut, 3.5, (42, 42), (50, 47.5), 4.6, gelenk=kg)
    f.ell("kopf", haut, 4, 52.5, 49, 5.8, 4.8, gelenk=kg)
    f.ell("schnauze", "#d9c36a", 4.2, 57.5, 51.5, 2.8, 2.3, gelenk=kg)
    f.auge("kopf", 52, 47)
    f.wange("kopf", 54, 51)
    kopf = ("hals", "kopf", "schnauze")
    schwanz = ("schwanz", "dorn0", "dorn1", "dorn2", "dorn3")
    a, b = ("beinHH", "fussHH", "beinVV", "fussVV"), ("beinHV", "fussHV", "beinVH", "fussVH")

    def schlagen(p, c):  # Schwanz holt aus und schlägt zu
        h = huelle(c)
        p.setze(schwanz, rot=[0, 14, 22, -22, -8, 4, 0, 0][c])
        p.setze(kopf, rot=-5 * h)
        p.setze("hals", rot=0)

    f.ruhig = atmen(("koerper",), kopf, schwanz, 0.025, 2, 6)
    f.bewegen = schritt(a, b, 12, schwanz, kopf, wipp=0.5, kopf_rot=1.5)
    f.aktion = schlagen
    f.ausruhen = liegen(a + b, 4, kopf, 2, 10)
    return f


# ── Parasaurolophus ───────────────────────────────────────────────────────

@tier("urzeit", "parasaurolophus", "Parasaurolophus", H, 0.26, "Durch seinen hohlen Kopfkamm konnte er tiefe Töne blasen wie eine Posaune.")
def parasaurolophus():
    haut, haut2, bauch = "#a77ab5", "#7d5a8e", "#eadcf0"
    kamm, kamm2 = "#3fb0a8", "#e8f4ef"
    kg = (36, 37)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (22, 43), (13, 48.5), 4, gelenk=(22, 43))
    f.kap("schwanz2", haut2, 0.5, (13, 48.5), (5, 53), 2.2, gelenk=(22, 43))
    f.kap("beinF", haut2, 1, (32, 48), (31, 58.6), 3.2)
    f.ell("fussF", "#c9a15a", 1.1, 33.5, 59.7, 4, 1.4, gelenk=(32, 48))
    f.ell("koerper", haut, 2, 30, 42, 12, 8.4, -18)
    f.ell("bauch", bauch, 2.3, 33, 46.5, 7.5, 3, -18, kante=False)
    for i, (a, b) in enumerate((((24, 37), (27, 44)), ((29, 35), (32, 42)), ((34, 34.5), (36, 40)))):
        f.kap(f"streifen{i}", haut2, 2.5, a, b, 1.1, kante=False)
    f.kap("bein", haut, 3, (27, 48), (26, 58.6), 3.7)
    f.ell("fuss", "#c9a15a", 3.1, 28.5, 59.7, 4.2, 1.5, gelenk=(27, 48))
    f.kap("arm", haut, 3.2, (38, 42), (41, 48), 1.7, gelenk=(38, 42))
    f.kap("hals", haut, 4, (36, 37), (44, 25), 3.8, gelenk=kg)
    f.kap("kamm1", kamm, 4.2, (45, 17), (38, 11), 2.5, gelenk=kg)
    f.kap("kamm2", kamm, 4.2, (38, 11), (31, 13.5), 2.1, gelenk=kg)
    f.kap("kammstreifen", kamm2, 4.4, (42.5, 15), (35.5, 11.5), 0.6, kante=False, gelenk=kg)
    f.ell("kopf", haut, 5, 47.5, 20.5, 6.6, 5.5, gelenk=kg)
    f.ell("schnabel", "#d9a05a", 5.2, 53.5, 23, 4.6, 3, gelenk=kg)
    f.auge("kopf", 48, 18)
    f.wange("kopf", 51, 22)
    kopf = ("hals", "kamm1", "kamm2", "kammstreifen", "kopf", "schnabel")
    schwanz = ("schwanz", "schwanz2")
    a, b = ("bein", "fuss"), ("beinF", "fussF")

    def trompeten(p, c):  # Kopf hoch, durch den Kamm tuten
        h = huelle(c)
        p.setze(kopf, rot=-10 * h)
        p.setze("arm", rot=-12 * h)
        p.setze(schwanz, rot=6 * h)
        p.setze("koerper", sy=1 + 0.05 * h)
        if c in (3, 4, 5):
            p.funke("kopf", 25 + 2 * (c - 3), 8 - (c - 3), (255, 240, 170))
            p.funke("kopf", 21 + 2 * (c - 3), 14 + (c - 3), (190, 240, 235))

    f.ruhig = atmen("koerper", kopf, schwanz, 0.025, 3, 5)
    f.bewegen = schritt(a, b, 18, schwanz, kopf, wipp=0.8, kopf_rot=2)
    f.aktion = trompeten
    f.ausruhen = liegen(a + b, 6, kopf, 2, 14)
    f.zweit = ("rennen", rennen(a, b, 28, schwanz, kopf, 2, 1.04))
    return f


# ── Ankylosaurus ──────────────────────────────────────────────────────────

@tier("urzeit", "ankylosaurus", "Ankylosaurus", H, 0.19, "Sein Panzer und die Keule am Schwanz schützten ihn wie eine Rüstung.")
def ankylosaurus():
    haut, haut2, platte, bauch = "#8c7a9e", "#6a5a7c", "#e0a64e", "#e6dcb8"
    kg = (49, 51)
    tg = (18, 46)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (18, 46), (10.5, 51), 2.7, gelenk=tg)
    f.ell("keule", platte, 0.6, 7.5, 52.5, 4.6, 4.2, gelenk=tg)
    f.eck("keulendorn", ELFENBEIN, 0.7, [(5, 49), (3.5, 45), (8, 48.5)], gelenk=tg)
    f.eck("keulendorn2", ELFENBEIN, 0.7, [(10, 48.5), (11.5, 44.5), (13, 49.5)], gelenk=tg)
    for n, x in (("HH", 22), ("VH", 40)):
        f.kap("bein" + n, haut2, 1, (x, 52), (x, 58.8), 2.6)
        f.ell("fuss" + n, "#c9a15a", 1.1, x + 0.8, 59.7, 3, 1.4, gelenk=(x, 52))
    f.ell("koerper", haut, 2, 31, 46, 16.5, 8.2)
    f.ell("bauch", bauch, 2.3, 32, 51, 11, 2.6, kante=False)
    for i, x in enumerate((18.5, 24, 29.5, 35, 40.5)):
        top = 46 - 8.2 * math.sqrt(max(0, 1 - ((x - 31) / 16.5) ** 2))
        f.eck(f"stachel{i}", ELFENBEIN, 2.2, [(x - 2, top + 2), (x + 0.3, top - 3.5), (x + 2.2, top + 2)])
        f.ell(f"platte{i}", platte, 2.5, x, top + 2.8, 3.4, 2.4, kante=True)
        f.ell(f"plattenpunkt{i}", "#a8672a", 2.6, x, top + 2.8, 1, 0.8, kante=False)
    for n, x in (("HV", 26), ("VV", 44)):
        f.kap("bein" + n, haut, 3, (x, 52), (x, 58.8), 2.9)
        f.ell("fuss" + n, "#c9a15a", 3.1, x + 0.8, 59.7, 3.3, 1.5, gelenk=(x, 52))
    f.eck("hornH", ELFENBEIN, 4.2, [(47, 47), (43.5, 41), (51, 45.5)], gelenk=kg)
    f.ell("kopf", haut, 5, 53, 50, 6.4, 5.2, gelenk=kg)
    f.ell("schnauze", "#d9b36a", 5.2, 58.5, 52, 2.8, 2.6, gelenk=kg)
    f.auge("kopf", 53, 48)
    f.wange("kopf", 55, 52)
    kopf = ("hornH", "kopf", "schnauze")
    schwanz = ("schwanz", "keule", "keulendorn", "keulendorn2")
    a, b = ("beinHH", "fussHH", "beinVV", "fussVV"), ("beinHV", "fussHV", "beinVH", "fussVH")

    def stampfen(p, c):  # Keule heben und auf den Boden schlagen
        p.setze(schwanz, rot=[0, 10, 22, 28, -10, 0, 1, 0][c])
        p.setze(kopf, rot=[0, -2, -3, -3, 3, 1, 0, 0][c])
        p.alle(dy=[0, 0, 0, 0, 0.8, 0.5, 0, 0][c])
        if c in (4, 5):
            for dx, dy in ((-3, -1), (3, -2), (-6, -3)):
                p.punkt("koerper", 8 + dx - (c - 4), 59.5 + dy, (201, 163, 107))

    f.ruhig = atmen("koerper", kopf, schwanz, 0.02, 2, 4)
    f.bewegen = schritt(a, b, 11, schwanz, kopf, wipp=0.4, kopf_rot=1.5, schwanz_rot=5)
    f.aktion = stampfen
    f.ausruhen = liegen(a + b, 4, kopf, 1, 8)
    return f


# ── Compsognathus ─────────────────────────────────────────────────────────

@tier("urzeit", "compsognathus", "Compsognathus", H, 0.1, "Einer der kleinsten Dinosaurier: kaum größer als ein Huhn und sehr flink.")
def compsognathus():
    haut, haut2, bauch, streif = "#c3d44a", "#93a52e", "#f4efc0", "#6f7d22"
    kg = (36, 36)
    tg = (23, 43)
    f = Figur()
    f.kap("schwanz", haut, 0.5, (23, 43), (14, 48), 2.2, gelenk=tg)
    f.kap("schwanz2", haut, 0.5, (14, 48), (8, 51), 1.2, gelenk=tg)
    f.kap("beinF", haut2, 1, (30, 46), (29, 58.8), 1.9)
    f.kap("zehF", haut2, 1.1, (29, 59.6), (33, 59.7), 1.1, gelenk=(30, 46))
    f.ell("koerper", haut, 2, 30, 42, 8.6, 6, -14)
    f.ell("bauch", bauch, 2.3, 32, 45, 5.5, 2.4, -14, kante=False)
    for i, (a, b) in enumerate((((26, 37.5), (27, 41)), ((30, 36), (31, 40)), ((34, 36), (35, 38.5)))):
        f.kap(f"streifen{i}", streif, 2.5, a, b, 0.8, kante=False)
    f.kap("bein", haut, 3, (27, 46), (26, 58.8), 2.2)
    f.kap("zeh", haut, 3.1, (26, 59.6), (30.5, 59.7), 1.2, gelenk=(27, 46))
    f.kap("arm", haut, 3.2, (36, 43), (39, 46.5), 1.1, gelenk=(36, 43))
    f.kap("hals", haut, 4, (36, 38), (40, 31), 2.6, gelenk=kg)
    f.ell("kopf", haut, 5, 42.5, 30, 5.2, 4.2, gelenk=kg)
    f.ell("schnauze", haut, 5.2, 47.5, 31.5, 3.2, 2.2, gelenk=kg)
    f.kap("kopfstreif", streif, 5.4, (39, 26.8), (43, 27.3), 0.6, kante=False, gelenk=kg)
    f.auge("kopf", 43, 28)
    f.wange("kopf", 45, 32)
    f.punkt("schnauze", 48, 33, ZAHN)
    kopf = ("hals", "kopf", "schnauze", "kopfstreif")
    schwanz = ("schwanz", "schwanz2")
    a, b = ("bein", "zeh"), ("beinF", "zehF")

    def schnappen(p, c):  # Fliege jagen: Kopf vor, zuschnappen, hüpfen
        h = huelle(c)
        p.setze(kopf, rot=[0, -4, 8, 16, -6, 6, 2, 0][c], dx=[0, 0, 1, 2, 2, 1, 0, 0][c])
        p.setze(schwanz, rot=-10 * h)
        p.alle(dy=-[0, 0, 0, 0, 3, 4, 1, 0][c])
        if c <= 3:  # die Fliege, die vor dem Maul tanzt
            p.punkt("koerper", 52 + c, 28 - [0, 1, 0, 1][c] + 2 * c, (60, 40, 60))
            p.punkt("koerper", 53 + c, 26 - [0, 1, 0, 1][c] + 2 * c, (255, 255, 255))

    f.ruhig = atmen("koerper", kopf, schwanz, 0.03, 3, 8)
    f.bewegen = schritt(a, b, 20, schwanz, kopf, wipp=0.8, schwanz_rot=6, kopf_rot=2)
    f.aktion = schnappen
    f.ausruhen = liegen(a + b, 6, kopf, 2, 12)
    f.zweit = ("rennen", rennen(a, b, 34, schwanz, kopf, 2.5, 1.06))
    return f


# ── Pteranodon ────────────────────────────────────────────────────────────

@tier("urzeit", "pteranodon", "Pteranodon", U, 0.2, "Pteranodon war kein Dinosaurier, sondern ein Flugsaurier – ohne Zähne im Schnabel.", fliegt=True)
def pteranodon():
    leib, leib2, bauch = "#9a82b8", "#7a64a0", "#eadcf0"
    haut, haut2 = "#f0ac62", "#d4863f"
    rot, schnabel = "#e0504a", "#f0cf5e"
    P = (36, 32)
    f = Figur()

    def eck(n, c, z, pts, **k):
        return f.eck(n, c, z, pts, gelenk=P, **k)

    def ell(n, c, z, *a, **k):
        return f.ell(n, c, z, *a, gelenk=P, **k)

    def kap(n, c, z, *a, **k):
        return f.kap(n, c, z, *a, gelenk=P, **k)

    eck("fluegelF", haut2, 0.5, [(33, 36), (28, 44), (21, 52), (10, 57), (16, 49), (13, 44), (21, 42), (19, 38), (27, 36)])
    kap("knochenF", "#8a5a30", 0.6, (33, 36), (22, 52), 0.9, kante=False)
    kap("schwanz", leib2, 1, (31, 36), (24, 40.5), 1.2)
    kap("beinF", leib2, 1, (33, 38), (31, 44), 1)
    ell("koerper", leib, 2, 35.5, 35, 6.6, 4.6, -8)
    ell("bauch", bauch, 2.3, 36.5, 37.3, 4.6, 2, -8, kante=False)
    kap("bein", leib, 3, (37, 38), (35.5, 44.5), 1.1)
    eck("fluegel", haut, 3.5, [(35, 31), (30, 18), (23, 9), (12, 4), (17, 12), (14, 17), (21, 21), (19, 27), (27, 32)])
    kap("knochen", "#8a5a30", 3.6, (35, 31), (25, 12), 0.9, kante=False)
    kap("finger", "#8a5a30", 3.6, (25, 12), (13, 5), 0.6, kante=False)
    kap("hals", leib, 4, (38, 33), (42, 31), 3)
    eck("kamm", rot, 4.5, [(42, 27.5), (27, 22), (31, 26), (40, 32)])
    ell("kopf", leib, 5, 44, 30.5, 5.2, 4.3)
    kap("schnabelU", "#c9a640", 5.1, (47, 32.5), (58, 36), 1.1)
    kap("schnabelO", schnabel, 5.2, (47, 30.8), (60, 34.4), 1.7)
    f.auge("kopf", 44, 28)
    f.wange("kopf", 45, 32)
    fluegel = ("fluegel", "knochen", "finger")
    fern = ("fluegelF", "knochenF")
    rumpf = ("schwanz", "beinF", "koerper", "bauch", "bein", "hals", "kamm", "kopf", "schnabelU", "schnabelO")
    ganz = fluegel + fern + rumpf

    def gleiten(p, c):  # kaum merklich schlagen, sanft wippen
        flattern(fluegel, 0, 8, fern, ("schwanz",), 1.0)(p, c)
        p.alle(dx=0, dy=1.5, sx=0.9, sy=0.9)
        p.setze(rumpf, rot=-1.5 * welle(c))
        if c == 6:
            p.offen = False

    def flug(p, c):
        flattern(fluegel, 0, 20, fern, ("schwanz",), 2.0)(p, c)
        p.alle(dx=0, dy=1.5, sx=0.9, sy=0.9)
        p.setze(rumpf, rot=-3 * welle(c))

    def sturz(p, c):  # kleiner Sturzflug mit Kreischen
        h = huelle(c)
        flattern(fluegel, 0, 12, fern, (), 0)(p, c)
        p.alle(dx=0, dy=1.5, sx=0.9, sy=0.9)
        p.setze(ganz, rot=14 * h)
        p.alle(dy=3 * h)
        p.setze(("kamm", "kopf", "schnabelO", "schnabelU"), rot=-7 * h)
        p.setze("schnabelU", rot=14 * h)
        if c in (3, 4):
            p.funke("kopf", 60, 28 - (c - 3) * 2, (255, 240, 170))
            p.funke("kopf", 56, 25 - (c - 3), (255, 255, 255))

    f.ruhig = gleiten
    f.bewegen = flug
    f.aktion = sturz
    return f


# ── Brachiosaurus ─────────────────────────────────────────────────────────

@tier("urzeit", "brachiosaurus", "Brachiosaurus", U, 0.5, "Er war so hoch wie ein vierstöckiges Haus und fraß Blätter aus den Baumkronen.")
def brachiosaurus():
    haut, haut2, bauch, fleck = "#6fa8d6", "#4f84b0", "#d9edf6", "#f0a8b8"
    kg = (35, 40)
    tg = (15, 44)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (15, 44), (9, 50), 3.4, gelenk=tg)
    f.kap("schwanz2", haut2, 0.5, (9, 50), (5, 53), 1.8, gelenk=tg)
    for n, x in (("HH", 17), ("VH", 33)):
        f.kap("bein" + n, haut2, 1, (x, 48), (x, 58.8), 3.4)
        f.ell("fuss" + n, "#a89478", 1.1, x + 0.8, 59.8, 3.9, 1.3, gelenk=(x, 48))
    f.ell("koerper", haut, 2, 26, 43, 14.5, 9.6)
    f.ell("bauch", bauch, 2.3, 27, 49, 10, 3.2, kante=False)
    for i, (x, y, r) in enumerate(((19, 40, 2), (25, 37, 2.3), (31, 38.5, 2), (22, 45, 1.5), (30, 44, 1.4))):
        f.ell(f"fleck{i}", fleck, 2.5, x, y, r, r * 0.85, kante=False)
    for n, x in (("HV", 21), ("VV", 37)):
        f.kap("bein" + n, haut, 3, (x, 48), (x, 58.8), 3.7)
        f.ell("fuss" + n, "#a89478", 3.1, x + 0.8, 59.8, 4.1, 1.4, gelenk=(x, 48))
    f.kap("hals1", haut, 3.5, (35, 40), (41, 25), 4.8, gelenk=kg)
    f.kap("hals2", haut, 3.5, (41, 25), (46, 14.5), 3.5, gelenk=kg)
    f.kap("halsband", bauch, 3.7, (37.6, 33.5), (43.3, 22), 1.4, kante=False, gelenk=kg)
    f.ell("beule", haut2, 4.4, 48.5, 8.2, 2.6, 2.2, gelenk=kg)
    f.ell("kopf", haut, 4.5, 49.5, 11.5, 5.2, 4.3, -10, gelenk=kg)
    f.ell("schnauze", haut, 4.6, 54, 13.5, 3.3, 2.8, gelenk=kg)
    f.auge("kopf", 50, 9)
    f.wange("kopf", 51, 13)
    f.punkt("schnauze", 56, 12, (60, 90, 120))
    kopf = ("hals1", "hals2", "halsband", "beule", "kopf", "schnauze")
    nur_kopf = ("beule", "kopf", "schnauze")
    a, b = ("beinHH", "fussHH", "beinVV", "fussVV"), ("beinHV", "fussHV", "beinVH", "fussVH")
    schwanz = ("schwanz", "schwanz2")

    def fressen(p, c):  # Hals recken, kauen, Blatt im Maul
        h = huelle(c)
        p.setze(kopf, rot=-5 * h)
        p.setze(nur_kopf, dy=1.2 * h * abs(welle(2 * c)), rot=3 * h * welle(2 * c))
        p.setze(schwanz, rot=4 * h)
        if c in (3, 4, 5):
            p.punkt("schnauze", 57, 14, (96, 170, 70))
            p.punkt("schnauze", 58, 15, (96, 170, 70))
            p.punkt("schnauze", 57, 16, (70, 140, 60))

    f.ruhig = atmen("koerper", kopf, schwanz, 0.02, 1.2, 4)
    f.bewegen = schritt(a, b, 9, schwanz, kopf, wipp=0.5, kopf_rot=1.2, schwanz_rot=4)
    f.aktion = fressen
    f.ausruhen = liegen(a + b, 7, kopf, 1, 3)
    return f


# ── Spinosaurus ───────────────────────────────────────────────────────────

@tier("urzeit", "spinosaurus", "Spinosaurus", U, 0.28, "Mit seinem Rückensegel und der schmalen Schnauze jagte er vor allem Fische.")
def spinosaurus():
    haut, haut2, bauch = "#3a9aa0", "#2a747c", "#e8e4b8"
    segel, segel2 = "#e2603c", "#f5b04a"
    kg = (40, 34)
    sg = (28, 38)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (19, 41), (11, 47.5), 3.8, gelenk=(19, 41))
    f.kap("schwanz2", haut2, 0.5, (11, 47.5), (5, 52), 2, gelenk=(19, 41))
    f.kap("beinF", haut2, 1, (33, 48), (32, 58.6), 3.1)
    f.ell("fussF", "#c9a15a", 1.1, 34.5, 59.7, 4, 1.4, gelenk=(33, 48))
    f.eck("segel", segel, 1.8, [(17, 38), (17, 27), (21, 18), (27, 13), (33, 13.5), (38, 19), (41, 28), (40, 38)], gelenk=sg)
    for i, (x0, y0, x1, y1) in enumerate(((21, 36, 21.5, 24), (26, 36, 26.5, 17), (31, 36, 32, 17.5), (36, 36, 37.5, 24))):
        f.kap(f"strahl{i}", segel2, 1.95, (x0, y0), (x1, y1), 1, kante=False, gelenk=sg)
    f.ell("koerper", haut, 2, 29, 41.5, 12.5, 8.4, -8)
    f.ell("bauch", bauch, 2.3, 31, 46.5, 8, 2.8, -8, kante=False)
    for i, (a, b) in enumerate((((22, 36.5), (23, 41)), ((27, 35.5), (28, 40)), ((32, 36), (33, 40)))):
        f.kap(f"streifen{i}", haut2, 2.5, a, b, 0.9, kante=False, gelenk=None)
    f.kap("bein", haut, 3, (29, 48), (28, 58.6), 3.6)
    f.ell("fuss", "#c9a15a", 3.1, 30.5, 59.7, 4.2, 1.5, gelenk=(29, 48))
    f.kap("arm", haut, 3.2, (38, 42), (42, 47), 1.6, gelenk=(38, 42))
    f.kap("hals", haut, 4, (37, 38), (43, 30), 4, gelenk=kg)
    f.ell("kopf", haut, 5, 46, 29, 5.4, 4.6, gelenk=kg)
    f.kap("schnauze", haut, 5.2, (49, 30), (58, 31), 2.6, gelenk=kg)
    f.kap("kiefer", haut2, 4.9, (48.5, 33), (57, 33.5), 1.4, gelenk=kg)
    f.kap("kamm", segel, 5.3, (43, 24.5), (47, 25), 0.8, kante=False, gelenk=kg)
    f.auge("kopf", 46, 26)
    f.wange("kopf", 48, 30)
    f.punkt("schnauze", 55, 32.3, ZAHN)
    f.punkt("schnauze", 57, 32.3, ZAHN)
    kopf = ("hals", "kopf", "schnauze", "kiefer", "kamm")
    schwanz = ("schwanz", "schwanz2")
    segelteile = ("segel", "strahl0", "strahl1", "strahl2", "strahl3")
    a, b = ("bein", "fuss"), ("beinF", "fussF")

    def fauchen(p, c):  # Segel spreizen, Maul auf und zu
        h = huelle(c)
        p.setze(segelteile, sx=1 + 0.1 * h, sy=1 + 0.16 * h)
        p.setze(kopf, rot=-7 * h)
        p.setze("kiefer", rot=[0, 8, 14, 3, 15, 4, 6, 0][c])
        p.setze(schwanz, rot=6 * h)

    def ruhe(p, c):
        atmen("koerper", kopf, schwanz, 0.025, 2, 5)(p, c)
        p.setze(segelteile, sy=1 + 0.02 * welle(c))

    f.ruhig = ruhe
    f.bewegen = schritt(a, b, 17, schwanz, kopf, wipp=0.8, kopf_rot=2)
    f.aktion = fauchen
    f.ausruhen = liegen(a + b, 6, kopf, 2, 10)
    return f


# ── Tyrannosaurus ─────────────────────────────────────────────────────────

@tier("urzeit", "trex", "Tyrannosaurus", S, 0.32, "Der T. rex hatte winzige Arme, aber Zähne so lang wie Bananen.")
def trex():
    haut, haut2, bauch = "#e08a48", "#b8622c", "#f6e3b0"
    kg = (42, 28)
    tg = (20, 38)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (20, 38), (11, 44), 5, gelenk=tg)
    f.kap("schwanz2", haut2, 0.5, (11, 44), (5, 48.5), 2.6, gelenk=tg)
    f.kap("beinF", haut2, 1, (33, 44), (32, 58.4), 3.9)
    f.ell("fussF", "#c9a15a", 1.1, 34.5, 59.7, 4.3, 1.4, gelenk=(33, 44))
    f.ell("koerper", haut, 2, 28, 38, 12.5, 10, -12)
    f.ell("bauch", bauch, 2.3, 31, 43.5, 7.5, 3.8, -12, kante=False)
    for i, (a, b) in enumerate((((21, 32), (23, 38)), ((26, 29.5), (28, 36.5)), ((31, 29), (32, 34)))):
        f.kap(f"streifen{i}", haut2, 2.5, a, b, 1.1, kante=False)
    f.kap("bein", haut, 3, (27, 44), (26, 58.4), 4.5)
    f.ell("fuss", "#c9a15a", 3.1, 28.5, 59.7, 4.8, 1.5, gelenk=(27, 44))
    f.kap("arm", haut, 3.2, (39, 38), (42, 43.5), 1.5, gelenk=(39, 38))
    f.kap("hals", haut, 4, (35, 33), (41, 25), 5.4, gelenk=kg)
    f.ell("kopf", haut, 5, 46.5, 21.5, 8.8, 7, gelenk=kg)
    f.ell("schnauze", haut, 5.2, 53.5, 23.5, 5, 4, gelenk=kg)
    f.ell("kiefer", haut2, 4.8, 50, 28.5, 7.4, 2.7, 4, gelenk=kg)
    f.kap("augenbraue", haut2, 5.4, (44, 16), (50, 17), 0.8, kante=False, gelenk=kg)
    f.auge("kopf", 46, 18)
    f.wange("kopf", 49, 24)
    for x in (50, 53, 56):
        f.punkt("schnauze", x, 26.5, ZAHN)
    f.punkt("kiefer", 52, 26.3, ZAHN)
    f.punkt("kiefer", 55, 26.3, ZAHN)
    kopf = ("hals", "kopf", "schnauze", "kiefer", "augenbraue")
    schwanz = ("schwanz", "schwanz2")
    a, b = ("bein", "fuss"), ("beinF", "fussF")

    def bruellen(p, c):  # Kopf in den Nacken, Maul weit auf
        h = huelle(c)
        p.setze(kopf, rot=-11 * h)
        p.setze("kiefer", rot=24 * h)
        p.setze(schwanz, rot=8 * h)
        p.setze("koerper", sy=1 + 0.05 * h)
        if c in (3, 4):
            p.funke("kopf", 60, 17 - 2 * (c - 3), (255, 255, 255))
            p.funke("kopf", 59 - 2 * (c - 3), 33, (255, 240, 170))

    f.ruhig = atmen("koerper", kopf, schwanz, 0.025, 2, 5)
    f.bewegen = schritt(a, b, 17, schwanz, kopf, wipp=0.8, kopf_rot=2)
    f.aktion = bruellen
    f.ausruhen = liegen(a + b, 6, kopf + ("kiefer",), 2, 10)
    f.zweit = ("rennen", rennen(a, b, 30, schwanz, kopf, 2.5, 1.04))
    return f


# ── Archaeopteryx ─────────────────────────────────────────────────────────

@tier("urzeit", "archaeopteryx", "Archaeopteryx", E, 0.14, "Halb Dinosaurier, halb Vogel: mit Federn, Zähnen und Krallen an den Flügeln.", fliegt=True)
def archaeopteryx():
    leib, leib2, bauch = "#3fa7b8", "#2a7f92", "#f6ecc4"
    rot, gelb = "#e8604a", "#f5c042"
    P = (31, 33)
    f = Figur()

    def eck(n, c, z, pts, **k):
        return f.eck(n, c, z, pts, gelenk=P, **k)

    def ell(n, c, z, *a, **k):
        return f.ell(n, c, z, *a, gelenk=P, **k)

    def kap(n, c, z, *a, **k):
        return f.kap(n, c, z, *a, gelenk=P, **k)

    eck("fluegelF", "#b8483a", 0.5, [(29, 36), (25, 43), (19, 48), (12, 49), (17, 44), (14, 41), (20, 40), (24, 37)])
    kap("beinF", leib2, 0.8, (31, 39), (29.5, 44), 0.9)
    eck("federn", leib2, 1, [(25, 38), (9, 41), (6, 46), (10, 50), (26, 42)])
    kap("federmitte", rot, 1.2, (24, 40), (8, 45.5), 0.9, kante=False)
    kap("federoben", gelb, 1.2, (23, 39), (9, 42.2), 0.7, kante=False)
    ell("koerper", leib, 2, 32, 36, 7, 5, -18)
    ell("bauch", bauch, 2.3, 33.5, 38.3, 4.6, 2.2, -18, kante=False)
    kap("bein", leib, 2.6, (33, 39.5), (32, 45), 1)
    eck("kralleF", KRALLE, 2.7, [(30.5, 45), (35, 46), (32, 43.5)])
    eck("fluegel", rot, 3.5, [(33, 32), (31, 21), (28, 13), (24, 9), (23, 14), (19, 15), (20, 20), (16, 22), (19, 27), (26, 32)])
    ell("fed1", gelb, 3.6, 24, 11.5, 1.8, 3, 25, kante=False)
    ell("fed2", gelb, 3.6, 19.5, 17.5, 1.6, 2.6, 60, kante=False)
    ell("fed3", gelb, 3.6, 18, 23.5, 1.6, 2.3, 75, kante=False)
    eck("kralle", KRALLE, 3.7, [(31.8, 19.5), (35, 16), (33.5, 22)])
    ell("kragen", leib, 4, 37, 31, 3, 3.5)
    eck("schopf", rot, 4.4, [(36, 26.5), (31, 22.5), (34.5, 28.5)])
    ell("kopf", leib, 5, 39.5, 29, 4.2, 3.8)
    eck("schnabel", "#e8a24a", 5.2, [(42.5, 27.4), (48.5, 30), (42.5, 31.6)])
    f.auge("kopf", 40, 27)
    f.wange("kopf", 40, 31)
    f.punkt("schnabel", 46, 30, ZAHN)
    fluegel = ("fluegel", "fed1", "fed2", "fed3", "kralle")
    fern = ("fluegelF",)
    schwanz = ("federn", "federmitte", "federoben")
    ganz = fluegel + fern + schwanz + ("beinF", "koerper", "bauch", "bein", "kralleF", "kragen", "schopf", "kopf", "schnabel")

    def gleiten(p, c):
        flattern(fluegel, 0, 9, fern, schwanz, 1.0)(p, c)
        if c == 6:
            p.offen = False

    def flug(p, c):
        flattern(fluegel, 0, 34, fern, schwanz, 2.0)(p, c)

    def faecher(p, c):  # Schwanz fächern, flattern
        h = huelle(c)
        p.setze(fluegel, rot=30 * welle(2 * c) * h)
        p.setze(fern, rot=-20 * welle(2 * c) * h)
        p.setze(schwanz, sy=1 + 0.35 * h, sx=1 + 0.08 * h)
        p.alle(dy=-1.5 * h * abs(welle(2 * c)) - 1 * h)
        p.setze(("schopf", "kopf", "schnabel", "kragen"), rot=-4 * h)

    f.ruhig = gleiten
    f.bewegen = flug
    f.aktion = faecher
    return f
