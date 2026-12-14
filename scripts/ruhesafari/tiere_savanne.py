"""Savanne: zehn Tiere als Figuren (siehe tiere.py)."""
from tiere import E, H, S, U, Figur, atmen, ducken, huelle, liegen, rennen, runter, schritt, tier, welle

DUNKEL = "#2b2a33"
ELFENBEIN = "#f3ecd8"


@tier("savanne", "zebra", "Zebra", H, 0.24, "Kein Streifenmuster gleicht dem anderen, wie ein Fingerabdruck.")
def zebra():
    weiss, grau = "#f4f1ea", "#c8c6cc"
    kg = (40, 40)
    f = Figur()
    f.kap("schwanz", weiss, 0.5, (17, 39), (13, 48), 1.1, gelenk=(17, 39))
    f.ell("quaste", DUNKEL, 0.6, 12.5, 50, 1.8, 2.6, gelenk=(17, 39))
    for n, (x0, x1) in (("HH", (22, 21)), ("VH", (39, 39))):
        f.kap("bein" + n, grau, 1, (x0, 47), (x1, 58), 2.1)
        f.ell("huf" + n, DUNKEL, 1.1, x1, 59.6, 2.4, 1.5, gelenk=(x0, 47))
    f.ell("koerper", weiss, 2, 31, 42, 14, 8)
    for i, (a, b) in enumerate((((20, 37), (21, 46)), ((24, 35.5), (25, 48)), ((28.5, 34.5), (29, 49.5)), ((33, 34.5), (33, 49.5)), ((37, 35.5), (36.5, 48)))):
        f.kap(f"str{i}", DUNKEL, 2.5, a, b, 0.8, kante=False)
    for n, (x0, x1) in (("HV", (25, 25)), ("VV", (42, 43))):
        f.kap("bein" + n, weiss, 3, (x0, 47), (x1, 58), 2.3)
        f.kap("ring" + n, DUNKEL, 3.2, (x1 - 2, 53), (x1 + 2, 53), 0.6, kante=False, gelenk=(x0, 47))
        f.ell("huf" + n, DUNKEL, 3.3, x1, 59.6, 2.6, 1.5, gelenk=(x0, 47))
    f.kap("maehne", DUNKEL, 3.8, (38.5, 34), (44.5, 20.5), 1.6, gelenk=kg)
    f.kap("hals", weiss, 4, (41, 39), (47, 27), 4.2, gelenk=kg)
    f.kap("hstr1", DUNKEL, 4.5, (40, 33.5), (45, 36), 0.8, kante=False, gelenk=kg)
    f.kap("hstr2", DUNKEL, 4.5, (42.5, 29), (47.5, 31.5), 0.8, kante=False, gelenk=kg)
    f.ell("ohr", weiss, 5, 46, 18.2, 1.8, 3.4, 15, gelenk=kg)
    f.ell("kopf", weiss, 6, 50, 24.5, 6.8, 5.2, 25, gelenk=kg)
    f.ell("schnauze", DUNKEL, 7, 55.2, 28.6, 3.2, 2.7, 25, gelenk=kg)
    f.auge("kopf", 49, 22)
    kopf = ("maehne", "hals", "hstr1", "hstr2", "ohr", "kopf", "schnauze")
    schwanz = ("schwanz", "quaste")
    a, b = ("beinHH", "hufHH", "beinVV", "ringVV", "hufVV"), ("beinHV", "ringHV", "hufHV", "beinVH", "hufVH")

    def wiehern(p, c):  # Kopf hochwerfen, Schweif schlagen, mit dem Vorderhuf scharren
        h = huelle(c)
        p.setze(kopf, rot=-14 * h)
        p.setze(schwanz, rot=28 * welle(2 * c) * h)
        p.setze(("beinVV", "ringVV", "hufVV"), rot=-22 * h * abs(welle(2 * c)))

    f.ruhig = atmen("koerper", kopf, schwanz)
    f.bewegen = schritt(a, b, 15, schwanz, kopf, kopf_rot=1.5)
    f.aktion = wiehern
    f.ausruhen = liegen(a + b, 7, kopf, kopf_rot=14)
    f.zweit = ("rennen", rennen(a, b, 28, schwanz, kopf))
    return f


@tier("savanne", "erdmaennchen", "Erdmännchen", H, 0.12, "Eins hält immer Wache, während die anderen nach Futter graben.")
def erdmaennchen():
    fell, dunkel, bauch = "#c9a36b", "#8b6a45", "#ead29e"
    kg = (32, 31)
    f = Figur()
    f.kap("schwanz", dunkel, 0.5, (28, 55), (17, 60), 1.3)
    f.kap("beinL", fell, 1, (29, 52), (28, 59), 2.3)
    f.kap("beinR", fell, 1, (35, 52), (36, 59), 2.3)
    f.kap("koerper", fell, 2, (32, 35), (32, 52), 6.2, gelenk=(32, 56))
    f.ell("bauch", bauch, 3, 33.5, 45, 3.6, 8, kante=False, gelenk=(32, 56))
    f.kap("arm", fell, 4, (36, 39), (39, 45), 1.5, gelenk=(36, 39))
    f.ell("ohr", dunkel, 4.5, 27.5, 22.5, 1.7, 1.5, gelenk=kg)
    f.ell("kopf", fell, 5, 33, 26, 6.6, 5.6, gelenk=kg)
    f.ell("maske", dunkel, 5.5, 35.5, 25.5, 2.4, 2, kante=False, gelenk=kg)
    f.ell("schnauze", bauch, 6, 38.5, 28.5, 3, 2.3, gelenk=kg)
    f.punkt("schnauze", 40, 27, (43, 26, 14))
    f.auge("kopf", 35, 24)
    kopf = ("ohr", "kopf", "maske", "schnauze")

    def wache(p, c):  # atmen und sich umschauen
        atmen("koerper", (), "schwanz", schwanz_rot=3)(p, c)
        p.setze(kopf, dx=[0, 0, 1, 1, 0, -1, -1, 0][c])

    def recken(p, c):  # auf die Zehenspitzen, Kopf hoch
        h = huelle(c)
        p.alle(sy=1 + 0.1 * h, sx=1 - 0.04 * h)
        p.setze(kopf, rot=-10 * h)
        p.setze("arm", rot=-30 * h)

    f.ruhig = wache
    f.bewegen = schritt("beinL", "beinR", 16, "schwanz", wipp=0.5)
    f.aktion = recken
    f.ausruhen = ducken(1.06, 0.74, kopf, 1, 6)
    return f


@tier("savanne", "strauss", "Strauß", H, 0.3, "Der größte Vogel der Welt kann nicht fliegen, aber schneller laufen als ein Pferd.")
def strauss():
    haut, haut2, feder, weiss = "#e3a48a", "#c98a74", "#33323c", "#f4f1ea"
    kg = (36, 34)
    f = Figur()
    f.kap("beinH", haut2, 1, (29, 44), (27, 58), 1.3)
    f.kap("fussH", haut2, 1, (27, 59.5), (31, 59.8), 1, gelenk=(29, 44))
    f.ell("schweif", weiss, 1.5, 17, 33, 5.5, 4.5)
    f.ell("koerper", feder, 2, 28, 37, 11.5, 8.5)
    f.kap("hals", haut, 3, (36, 33), (42, 14), 1.7, gelenk=kg)
    f.ell("fluegel", "#45434f", 3.5, 26, 36.5, 7.5, 5, -10, gelenk=(32, 34))
    f.ell("fluegelspitze", weiss, 3.6, 19.5, 39.5, 3, 2.2, -20, gelenk=(32, 34))
    f.kap("beinV", haut, 4, (31, 44), (33, 58), 1.4)
    f.kap("fussV", haut, 4, (33, 59.5), (37.5, 59.8), 1, gelenk=(31, 44))
    f.eck("schnabel", "#e8b04a", 4.5, [(45.5, 11.2), (51, 12.9), (45.5, 14.2)], gelenk=kg)
    f.ell("kopf", haut, 5, 43.5, 12, 3.5, 2.9, gelenk=kg)
    f.auge("kopf", 43, 10)
    kopf = ("hals", "schnabel", "kopf")
    a, b = ("beinH", "fussH"), ("beinV", "fussV")

    def ruhe(p, c):
        atmen("koerper", kopf, "schweif", kopf_rot=3)(p, c)
        p.setze(("fluegel", "fluegelspitze"), rot=3 * welle(c))

    def picken(p, c):  # Kopf zum Boden und zurück
        h = huelle(c)
        p.setze(kopf, rot=116 * h, dy=5 * h)
        p.setze(("fluegel", "fluegelspitze"), rot=-14 * h)

    f.ruhig = ruhe
    f.bewegen = schritt(a, b, 20, "schweif", kopf, wipp=0.8, kopf_rot=3)
    f.aktion = picken
    f.ausruhen = liegen(a + b, 9, kopf, 3, 22)
    f.zweit = ("rennen", rennen(a, b, 34, "schweif", kopf, 2.5))
    return f


@tier("savanne", "giraffe", "Giraffe", H, 0.46, "Giraffen schlafen oft nur ein paar Minuten am Stück – und meist im Stehen.")
def giraffe():
    gelb, gelb2, braun, dunkel = "#e8b04a", "#c08732", "#a8642a", "#5e4529"
    kg = (35, 34)
    f = Figur()
    f.kap("schwanz", gelb2, 0.5, (16, 34), (13, 44), 0.8, gelenk=(16, 34))
    f.ell("quaste", dunkel, 0.6, 12.6, 46, 1.4, 2.2, gelenk=(16, 34))
    for n, (x0, x1) in (("HH", (20, 19)), ("VH", (33, 33))):
        f.kap("bein" + n, gelb2, 1, (x0, 40), (x1, 58), 1.6)
        f.ell("huf" + n, dunkel, 1.1, x1, 59.7, 2, 1.4, gelenk=(x0, 40))
    f.ell("koerper", gelb, 2, 26, 36, 11.5, 6.8, -8)
    for i, (x, y, rx, ry) in enumerate(((19.5, 36, 2.2, 1.8), (24.5, 33.5, 2.5, 2), (30, 36, 2.3, 2), (24.5, 39, 2, 1.6), (33.5, 32.5, 1.9, 1.6), (29.5, 31.5, 1.6, 1.3))):
        f.ell(f"fleck{i}", braun, 2.5, x, y, rx, ry, kante=False)
    for n, (x0, x1) in (("HV", (23, 23)), ("VV", (35, 36))):
        f.kap("bein" + n, gelb, 3, (x0, 40), (x1, 58), 1.8)
        f.ell("knie" + n, braun, 3.2, x1 - 0.2, 46, 1.3, 1.6, kante=False, gelenk=(x0, 40))
        f.ell("huf" + n, dunkel, 3.3, x1, 59.7, 2.2, 1.4, gelenk=(x0, 40))
    f.kap("hals", gelb, 4, (35, 33), (43.5, 14), 3.2, gelenk=kg)
    for i, (x, y, rx, ry) in enumerate(((37.5, 28.5, 1.6, 2), (40, 22.5, 1.5, 1.9), (42.3, 17.5, 1.3, 1.6))):
        f.ell(f"hfleck{i}", braun, 4.5, x, y, rx, ry, 20, kante=False, gelenk=kg)
    f.kap("horn", gelb2, 4.8, (45, 9), (44.5, 5.8), 0.7, gelenk=kg)
    f.ell("hornspitze", dunkel, 4.9, 44.5, 5.4, 1.1, 1, gelenk=kg)
    f.ell("ohr", gelb2, 5, 41.5, 10.5, 2.2, 1.1, -25, gelenk=kg)
    f.ell("kopf", gelb, 6, 47, 12, 5.2, 3.8, 15, gelenk=kg)
    f.ell("schnauze", "#f3d9a0", 7, 51.5, 14.3, 2.9, 2.3, 15, gelenk=kg)
    f.punkt("schnauze", 52, 13, (94, 69, 41))
    f.auge("kopf", 45, 10)
    kopf = ("hals", "hfleck0", "hfleck1", "hfleck2", "horn", "hornspitze", "ohr", "kopf", "schnauze")
    schwanz = ("schwanz", "quaste")
    a = ("beinHH", "hufHH", "beinVV", "knieVV", "hufVV")
    b = ("beinHV", "knieHV", "hufHV", "beinVH", "hufVH")

    def naschen(p, c):  # den Hals recken und kauen
        h = huelle(c)
        p.setze(kopf, rot=-9 * h)
        p.setze("schnauze", dy=0.8 * h * abs(welle(2 * c)))
        p.setze(schwanz, rot=20 * h * welle(2 * c))

    f.ruhig = atmen("koerper", kopf, schwanz, kopf_rot=1.5)
    f.bewegen = schritt(a, b, 12, schwanz, kopf, wipp=0.7, kopf_rot=2.5)
    f.aktion = naschen
    f.ausruhen = liegen(a + b, 11, kopf, 2, 24)
    return f


@tier("savanne", "warzenschwein", "Warzenschwein", H, 0.12, "Beim Fressen kniet das Warzenschwein oft auf seinen Vorderbeinen.")
def warzenschwein():
    fell, dunkel, hell = "#8a7666", "#5a4a40", "#a89484"
    kg = (40, 46)
    f = Figur()
    f.kap("schwanz", dunkel, 0.5, (17, 44), (14, 35), 0.8, gelenk=(17, 44))
    f.ell("quaste", dunkel, 0.6, 14, 33, 1.4, 1.9, gelenk=(17, 44))
    f.kap("beinHH", dunkel, 1, (23, 51), (23, 59.3), 1.7)
    f.kap("beinVH", dunkel, 1, (38, 51), (38, 59.3), 1.7)
    f.ell("koerper", fell, 2, 30, 47, 13.5, 7.6)
    f.kap("maehne", dunkel, 2.5, (22, 41.8), (35, 41), 1.3, kante=False)
    f.kap("beinHV", fell, 3, (26, 52), (26, 59.3), 1.9)
    f.kap("beinVV", fell, 3, (41, 52), (41, 59.3), 1.9)
    f.ell("ohr", dunkel, 3.5, 41.5, 38.5, 2, 2.6, -10, gelenk=kg)
    f.ell("kopf", fell, 4, 45, 45.5, 7.6, 6.6, gelenk=kg)
    f.ell("schnauze", hell, 5, 52.5, 48.5, 4, 3.3, gelenk=kg)
    f.eck("hauer", ELFENBEIN, 6, [(50, 49.5), (54.3, 44.5), (52.8, 50)], gelenk=kg)
    f.punkt("schnauze", 55, 48, (60, 44, 36))
    f.ell("warze", dunkel, 5.5, 48, 45.5, 1.1, 1, kante=False, gelenk=kg)
    f.auge("kopf", 45, 41)
    kopf = ("ohr", "kopf", "schnauze", "hauer", "warze")
    schwanz = ("schwanz", "quaste")
    a, b = ("beinHH", "beinVV"), ("beinHV", "beinVH")

    def wuehlen(p, c):  # Rüssel in die Erde, Schwanz steil nach oben
        h = huelle(c)
        p.setze(kopf, rot=16 * h, dx=1.5 * h * abs(welle(2 * c)))
        p.setze(schwanz, rot=-8 * h)
        p.setze(("beinVV", "beinVH"), sy=1 - 0.3 * h)
        p.setze(p.ausser("beinHH", "beinHV", "beinVV", "beinVH", schwanz), rot=0, dy=0.8 * h)

    f.ruhig = atmen("koerper", kopf, schwanz, schwanz_rot=10)
    f.bewegen = schritt(a, b, 22, schwanz, kopf, wipp=0.5)
    f.aktion = wuehlen
    f.ausruhen = liegen(a + b, 5, kopf, 1, 8)
    f.zweit = ("rennen", rennen(a, b, 34, schwanz, kopf, 1.5))
    return f


@tier("savanne", "elefant", "Elefant", U, 0.36, "Elefanten hören über die Füße: Sie spüren tiefe Töne im Boden.")
def elefant():
    grau, grau2, innen = "#a3aab1", "#7d848b", "#c9a0a8"
    kg, rg = (38, 31), (48, 31)
    f = Figur()
    f.kap("schwanz", grau2, 0.5, (12, 37), (9.5, 47), 0.9, gelenk=(12, 37))
    f.kap("beinHH", grau2, 1, (18, 46), (18, 58), 3.2)
    f.kap("beinVH", grau2, 1, (35, 46), (35, 58), 3.2)
    f.ell("koerper", grau, 2, 26, 37, 15, 12)
    f.kap("beinHV", grau, 3, (22, 47), (22, 58), 3.6)
    f.kap("beinVV", grau, 3, (39, 47), (39, 58), 3.5)
    for n, x in (("HV", 22), ("VV", 39)):
        f.kap("zeh" + n, ELFENBEIN, 3.2, (x - 1, 60.4), (x + 3, 60.4), 0.6, kante=False, gelenk=(x, 47))
    f.ell("kopf", grau, 4, 42, 28, 9, 9.6, gelenk=kg)
    f.kap("ruessel1", grau, 4.2, (49, 31), (53, 43), 2.6, gelenk=rg)
    f.kap("ruessel2", grau, 4.2, (53, 43), (51, 52), 2.1, gelenk=rg)
    f.eck("stosszahn", ELFENBEIN, 4.6, [(46.5, 35), (53.5, 38.5), (47, 37.8)], gelenk=kg)
    f.ell("ohr", grau2, 5, 35.5, 28.5, 6.5, 8.8, 5, gelenk=(39, 26))
    f.ell("ohrinnen", innen, 5.1, 35, 29, 3.6, 5.6, 5, kante=False, gelenk=(39, 26))
    f.auge("kopf", 45, 25)
    kopf = ("kopf", "stosszahn")
    ruessel = ("ruessel1", "ruessel2")
    ohr = ("ohr", "ohrinnen")
    a, b = ("beinHH", "beinVV", "zehVV"), ("beinHV", "zehHV", "beinVH")

    def ruhe(p, c):  # atmen, mit den Ohren fächeln, Rüssel pendelt
        atmen("koerper", (), "schwanz", 0.02)(p, c)
        p.setze(ohr, sx=1 + 0.08 * welle(2 * c))
        p.setze(ruessel, rot=4 * welle(c))

    def trompeten(p, c):  # Rüssel hoch, Kopf in den Nacken, Ohren weit
        h = huelle(c)
        p.setze(kopf, rot=-8 * h)
        # der Rüssel rollt sich beim Heben kurz ein, sonst ragt er aus dem Bild
        p.setze(ruessel, rot=-140 * h, sy=1 - 2 * h * (1 - h))
        p.setze(ohr, sx=1 + 0.18 * h, rot=-6 * h)
        if c in (3, 4):
            p.funke("kopf", 58, 12 + c, (255, 255, 255))

    def gehen(p, c):
        schritt(a, b, 12, "schwanz", wipp=0.6)(p, c)
        p.setze(ruessel, rot=6 * welle(c))
        p.setze(ohr, sx=1 + 0.05 * welle(c))

    f.ruhig = ruhe
    f.bewegen = gehen
    f.aktion = trompeten
    f.ausruhen = liegen(a + b, 7, kopf + ruessel + ohr, 1, 6)
    return f


@tier("savanne", "nashorn", "Nashorn", U, 0.22, "Das Horn des Nashorns besteht aus Keratin – wie unsere Fingernägel.")
def nashorn():
    grau, grau2 = "#9a9aa6", "#74747f"
    kg = (40, 44)
    f = Figur()
    f.kap("schwanz", grau2, 0.5, (13, 40), (11, 48), 0.9, gelenk=(13, 40))
    f.kap("beinHH", grau2, 1, (20, 50), (20, 58.4), 2.8)
    f.kap("beinVH", grau2, 1, (37, 50), (37, 58.4), 2.8)
    f.ell("koerper", grau, 2, 27, 44, 15, 9.5)
    f.ell("schulter", grau, 2.2, 36, 41.5, 8, 7.5, kante=False)
    f.kap("falte", grau2, 2.6, (31, 37), (30, 51), 0.6, kante=False)
    f.kap("beinHV", grau, 3, (24, 51), (24, 58.4), 3.1)
    f.kap("beinVV", grau, 3, (41, 51), (41, 58.4), 3)
    f.ell("ohr", grau2, 3.5, 42, 37, 1.6, 2.7, -15, gelenk=kg)
    f.ell("kopf", grau, 4, 47, 45, 8.2, 6.4, 18, gelenk=kg)
    f.eck("horn2", ELFENBEIN, 4.5, [(46.5, 40), (49.8, 35.5), (49.6, 40.8)], gelenk=kg)
    f.eck("horn", ELFENBEIN, 5, [(51, 42), (57, 33), (55, 44)], gelenk=kg)
    f.auge("kopf", 46, 43)
    kopf = ("ohr", "kopf", "horn2", "horn")
    a, b = ("beinHH", "beinVV"), ("beinHV", "beinVH")

    def scharren(p, c):  # Kopf senken, mit dem Vorderbein scharren, Staub
        h = huelle(c)
        p.setze(kopf, rot=12 * h, dx=1.5 * h)
        p.setze("beinVV", rot=-26 * h * abs(welle(2 * c)))
        p.setze("schwanz", rot=-30 * h)
        if c in (2, 4):
            p.punkt("koerper", 46, 59, (201, 163, 107))
            p.punkt("koerper", 48, 57, (201, 163, 107))

    f.ruhig = atmen(("koerper", "schulter"), kopf, "schwanz", 0.02)
    f.bewegen = schritt(a, b, 13, "schwanz", kopf, wipp=0.6, kopf_rot=1.5)
    f.aktion = scharren
    f.ausruhen = liegen(a + b, 5, kopf, 1, 6)
    return f


@tier("savanne", "flusspferd", "Flusspferd", U, 0.2, "Flusspferde verbringen den Tag im Wasser und gehen erst nachts an Land zum Fressen.")
def flusspferd():
    haut, haut2, hell, rosa = "#9a90a6", "#7a6e80", "#aca2b8", "#e3a48a"
    kg, mg = (38, 45), (44, 49)
    f = Figur()
    f.kap("schwanz", haut2, 0.5, (12, 42), (10.5, 48), 1, gelenk=(12, 42))
    f.kap("beinHH", haut2, 1, (20, 52), (20, 58.6), 2.9)
    f.kap("beinVH", haut2, 1, (35, 52), (35, 58.6), 2.9)
    f.ell("koerper", haut, 2, 27, 46, 15.5, 9.6)
    f.kap("beinHV", haut, 3, (24, 53), (24, 58.6), 3.2)
    f.kap("beinVV", haut, 3, (39, 53), (39, 58.6), 3.1)
    f.ell("kiefer", rosa, 3.5, 51, 50, 6, 2.8, gelenk=mg)
    f.ell("ohr", haut2, 3.6, 40, 35.5, 1.8, 1.7, gelenk=kg)
    f.ell("kopf", haut, 4, 44, 42.5, 8.5, 7.4, gelenk=kg)
    f.ell("schnauze", hell, 5, 51.5, 46, 7, 5.3, gelenk=kg)
    f.punkt("schnauze", 54, 43, (90, 78, 96))
    f.punkt("schnauze", 57, 44, (90, 78, 96))
    f.auge("kopf", 44, 38)
    kopf = ("ohr", "kopf", "schnauze")
    a, b = ("beinHH", "beinVV"), ("beinHV", "beinVH")

    def gaehnen(p, c):  # das Maul weit auf
        h = huelle(c)
        p.setze(kopf, rot=-16 * h)
        p.setze("kiefer", rot=12 * h)
        if h > 0.6:
            p.punkt("kiefer", 52, 48, (255, 255, 255))
            p.punkt("kiefer", 55, 48, (255, 255, 255))
            p.offen = False

    def ruhe(p, c):
        atmen("koerper", kopf, "schwanz", 0.025, 1.5, 12)(p, c)
        p.setze("ohr", rot=14 * welle(2 * c))

    f.ruhig = ruhe
    f.bewegen = schritt(a, b, 14, "schwanz", kopf + ("kiefer",), wipp=0.5, kopf_rot=1.5)
    f.aktion = gaehnen
    f.ausruhen = liegen(a + b, 4, kopf + ("kiefer",), 1, 5)
    return f


@tier("savanne", "gepard", "Gepard", S, 0.17, "Geparden ruhen sich nach einem Sprint lange im Schatten aus.")
def gepard():
    gelb, gelb2, hell, dunkel = "#e8b04a", "#c08732", "#f6e6c0", "#2b1a0e"
    kg = (40, 42)
    f = Figur()
    f.kap("schwanz", gelb, 0.5, (16, 44), (8, 50), 1.4, gelenk=(16, 44))
    f.kap("schwanzspitze", dunkel, 0.6, (8, 50), (5.5, 46), 1.3, gelenk=(16, 44))
    f.kap("beinHH", gelb2, 1, (21, 48), (20, 58.8), 1.5)
    f.kap("beinVH", gelb2, 1, (38, 48), (38, 58.8), 1.4)
    f.ell("koerper", gelb, 2, 28, 45, 13, 5.4, -4)
    f.ell("brust", gelb, 2.1, 37, 45.5, 6, 6.2, kante=False)
    f.ell("bauch", hell, 2.3, 29, 48.8, 8, 1.8, kante=False)
    for i, (x, y) in enumerate(((19, 43), (22.5, 41.5), (26, 43.5), (29.5, 41.5), (33, 43), (36, 41), (24, 46), (31, 46), (38, 45), (35.5, 47.5))):
        f.ell(f"fleck{i}", dunkel, 2.5, x, y, 0.9, 0.8, kante=False)
    f.kap("beinHV", gelb, 3, (24, 49), (24, 58.8), 1.7)
    f.kap("beinVV", gelb, 3, (41, 49), (42, 58.8), 1.6)
    f.ell("ohr", dunkel, 3.5, 42, 31.4, 1.7, 1.7, gelenk=kg)
    f.ell("kopf", gelb, 4, 45.5, 37, 6.2, 5.6, gelenk=kg)
    f.ell("schnauze", hell, 5, 49.8, 39.6, 2.8, 2.3, gelenk=kg)
    f.punkt("schnauze", 51, 38, dunkel_rgb := (43, 26, 14))
    f.punkt("kopf", 48, 38, dunkel_rgb)
    f.punkt("kopf", 48, 39, dunkel_rgb)
    f.auge("kopf", 46, 35)
    kopf = ("ohr", "kopf", "schnauze")
    schwanz = ("schwanz", "schwanzspitze")
    a, b = ("beinHH", "beinVV"), ("beinHV", "beinVH")

    def strecken(p, c):  # Katzenbuckel: vorn tief, hinten hoch, Schwanz peitscht
        h = huelle(c)
        p.setze(("beinVV", "beinVH"), rot=-28 * h, sy=1 - 0.15 * h)
        p.setze(kopf + ("brust",), dy=3.5 * h, dx=2 * h)
        p.setze(schwanz, rot=-55 * h + 10 * h * welle(2 * c))

    f.ruhig = atmen("koerper", kopf, schwanz, schwanz_rot=9)
    f.bewegen = schritt(a, b, 20, schwanz, kopf, wipp=0.5)
    f.aktion = strecken
    f.ausruhen = liegen(a + b, 6, kopf, 2, 10)
    f.zweit = ("rennen", rennen(a, b, 42, schwanz, kopf, 2, 1.1))
    return f


@tier("savanne", "schuppentier", "Schuppentier", E, 0.1, "Bei Gefahr rollt es sich zu einer Kugel aus Schuppen zusammen.")
def schuppentier():
    schuppe, dunkel, haut = "#8b6a45", "#5e4529", "#c9a36b"
    kg, sg = (40, 52), (22, 53)
    f = Figur()
    f.kap("schwanz", schuppe, 1, (22, 54), (10, 57.5), 3, gelenk=sg)
    f.ell("schwanzspitze", schuppe, 1, 7.5, 58.6, 3, 1.8, gelenk=sg)
    f.kap("beinH", haut, 1.5, (27, 56), (27, 59.6), 1.8)
    f.kap("beinV", haut, 1.5, (38, 56), (38.5, 59.6), 1.8)
    f.ell("koerper", schuppe, 2, 32, 50, 11.5, 7.8)
    for i, (x, y) in enumerate(((25, 46), (30, 44.5), (35, 45), (39.5, 47.5), (27.5, 50), (33, 49.5), (38, 51.5), (23, 51), (16, 55), (11, 57))):
        f.ell(f"sch{i}", dunkel, 2.5, x, y, 2.1, 1, -20, kante=False, gelenk=sg if i >= 8 else None)
    f.eck("schnauze", haut, 3, [(47, 51.3), (54.5, 55.4), (47, 56.3)], gelenk=kg)
    f.ell("kopf", haut, 4, 45, 53.2, 4.6, 3.5, 10, gelenk=kg)
    f.ell("ohr", dunkel, 4.5, 42.5, 51.2, 1, 1.2, gelenk=kg)
    f.auge("kopf", 45, 51)
    kopf = ("schnauze", "kopf", "ohr")
    schwanz = ("schwanz", "schwanzspitze", "sch8", "sch9")

    def einrollen(p, c):  # Kopf unter den Bauch, Schwanz darüber: eine Kugel
        h = huelle(c)
        p.setze(kopf, rot=45 * h, dx=-7 * h, dy=-3 * h)
        p.setze(schwanz, rot=150 * h, dx=3 * h, dy=-2 * h)
        p.setze(("beinH", "beinV"), sy=1 - 0.7 * h)
        p.setze(p.ausser("beinH", "beinV", kopf, schwanz), dy=1.5 * h)
        p.setze("koerper", sx=1 - 0.08 * h, sy=1 + 0.06 * h)
        p.augen = h < 0.5

    def schnueffeln(p, c):
        atmen("koerper", kopf, schwanz, 0.03, 4, 3)(p, c)
        p.setze("schnauze", dx=0.6 * abs(welle(2 * c)))

    f.ruhig = schnueffeln
    f.bewegen = schritt("beinH", "beinV", 18, schwanz, kopf, wipp=0.4, schwanz_rot=3, kopf_rot=3)
    f.aktion = einrollen
    f.ausruhen = liegen(("beinH", "beinV"), 2.5, kopf, 0.5, 6)
    return f
