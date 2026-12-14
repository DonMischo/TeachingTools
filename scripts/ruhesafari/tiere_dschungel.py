"""Dschungel: zehn Tiere als Figuren (siehe tiere.py). Ein dicker Ast läuft quer durchs Bild,
die meisten Tiere leben darauf (Füße auf Zeile 61 = Oberkante des Asts)."""
import math

from tiere import E, H, S, U, Figur, atmen, ducken, huelle, huepfen, liegen, rennen, runter, schritt, tier, welle

DUNKEL = "#2b2a33"


def _g(x):
    return (x,) if isinstance(x, str) else tuple(x)


# Flügelwinkel je Bild: 0 = Flügel hängt angelegt am Körper, mehr = nach hinten und oben gehoben
SCHLAG = [0, 70, 125, 75, 130, 70, 115, 30]


def schlagen(vorn, hinten=(), schwanz=(), kopf=(), winkel=SCHLAG, hub=1.6):
    """Flug auf der Stelle: beide Flügel schlagen weit, der Körper hebt und senkt sich"""
    def ablauf(p, c):
        w = winkel[c]
        p.setze(_g(vorn), rot=w)
        p.setze(_g(hinten), rot=w * 0.8 + (10 if c else 0))
        p.alle(dy=-hub * (1 - w / 130))
        p.setze(_g(schwanz), rot=7 * welle(c))
        p.setze(_g(kopf), rot=-3 * (w / 130))
    return ablauf


# ── Pfeilgiftfrosch ───────────────────────────────────────────────────────

@tier("dschungel", "frosch", "Pfeilgiftfrosch", H, 0.07, "Seine leuchtenden Farben warnen: Ich bin giftig!")
def frosch():
    blau, blau2, dunkel, kehle = "#2f7de8", "#2260bd", "#1b1e33", "#bfe3ff"
    kg = (36, 52)
    f = Figur()
    f.kap("beinH", blau2, 1, (23, 55), (19, 59.6), 2.5, gelenk=(23, 55))
    f.ell("fussH", blau2, 1, 17.5, 60.3, 3.6, 1.2, gelenk=(23, 55))
    f.kap("beinVH", blau2, 1, (36, 56), (37, 60), 1.5)
    f.ell("koerper", blau, 2, 29, 52, 10.5, 7.6, -6)
    for i, (x, y, r) in enumerate(((22, 48.5, 1.5), (27, 46.5, 1.8), (32, 47, 1.6), (25, 52, 1.4), (30, 51.5, 1.7), (35, 50.5, 1.2), (20, 53, 1.3))):
        f.ell(f"fleck{i}", dunkel, 2.5, x, y, r, r * 0.85, kante=False)
    f.kap("beinV", blau, 3, (37, 55), (38.5, 60), 1.8)
    f.ell("fussV", blau, 3, 40.2, 60.4, 2.6, 1.1, gelenk=(37, 55))
    f.ell("kehle", kehle, 3.6, 41, 54.2, 3.2, 2.4, gelenk=(41, 52.5))
    f.ell("kopf", blau, 4, 38, 49.5, 7.2, 5.6, gelenk=kg)
    f.ell("wulst", blau, 4.2, 39.5, 45.5, 3.4, 3, gelenk=kg)
    f.ell("fleckK", "#f4f8ff", 4.4, 40, 45, 2.4, 2.4, kante=False, gelenk=kg)
    f.auge("kopf", 39, 43)
    kopf = ("kopf", "wulst", "fleckK")
    fl = tuple(f"fleck{i}" for i in range(7))
    bein = ("beinH", "fussH")

    def quaken(p, c):  # Kehle aufblasen, Funke
        h = huelle(c)
        p.setze("kehle", sx=1 + 0.8 * h, sy=1 + 0.7 * h)
        p.setze(kopf, rot=-6 * h)
        p.setze("koerper", sx=1 + 0.04 * h)
        if c in (3, 4):
            p.funke("kehle", 48 + (c - 3), 51 - (c - 3) * 2)

    f.ruhig = atmen(("koerper",) + fl, kopf, (), 0.04, 2, 0)
    f.bewegen = huepfen(7, bein, kopf)
    f.aktion = quaken
    f.ausruhen = ducken(1.06, 0.82, kopf, 1, 5)
    return f


# ── Tukan ─────────────────────────────────────────────────────────────────

@tier("dschungel", "tukan", "Tukan", H, 0.13, "Der riesige Schnabel des Tukans ist innen hohl und daher ganz leicht.")
def tukan():
    schwarz, fl, weiss, orange, gelb, rot = "#26252e", "#47454f", "#f8efc8", "#f2962a", "#f6d44a", "#d8403a"
    kg, sg = (34, 27), (25, 33)
    f = Figur()
    f.kap("schwanz", schwarz, 0.5, (22, 49), (14, 58), 3.0, gelenk=(22, 47))
    f.ell("steiss", rot, 0.6, 19, 49.5, 3.2, 2.4, gelenk=(22, 47))
    f.ell("fluegelH", "#1c1b23", 1.5, 22, 43, 4.8, 10.5, 12, gelenk=sg)
    f.kap("beinH", "#6f86b8", 1, (26, 52), (26, 59.6), 1.5)
    f.ell("zehH", "#6f86b8", 1, 27.5, 60.5, 3, 1.1)
    f.ell("koerper", schwarz, 2, 27, 41, 9.2, 12, -12)
    f.kap("beinV", "#8aa0cc", 3, (30, 52), (30, 59.6), 1.6)
    f.ell("zehV", "#8aa0cc", 3, 31.5, 60.5, 3, 1.1)
    f.ell("latz", weiss, 2.5, 34, 33.5, 5, 5.6, kante=False)
    f.ell("fluegel", fl, 3.4, 22.5, 43, 4.8, 10.5, 12, gelenk=sg)
    f.ell("fkante", "#6d6b78", 3.5, 21.5, 49.5, 3, 4.5, 12, kante=False, gelenk=sg)
    f.ell("kopf", schwarz, 5, 34, 24, 6.8, 6.4, gelenk=kg)
    f.ell("ring", "#4aa8e0", 5.2, 37.5, 23.2, 3.2, 3, kante=False, gelenk=kg)
    f.eck("unterschnabel", "#d97a20", 5.6, [(40, 27.5), (51.5, 29), (54.5, 31.5), (49, 33), (40, 31.5)], gelenk=(40, 28))
    f.eck("schnabel", orange, 6, [(38, 20), (46, 19.5), (53, 22), (58.5, 27.5), (57, 29.5), (51, 29), (44, 28.5), (38, 28)], gelenk=(40, 28))
    f.eck("schnabelgelb", gelb, 6.2, [(39, 21), (46, 20.5), (52, 23), (56, 26), (48, 25.5), (40, 25)], kante=False, gelenk=(40, 28))
    f.ell("spitze", DUNKEL, 6.3, 57, 27.8, 1.8, 1.6, kante=False, gelenk=(40, 28))
    f.kap("streifen", rot, 6.3, (41, 21), (41.5, 28), 0.9, kante=False, gelenk=(40, 28))
    f.auge("kopf", 37, 22)
    kopf = ("kopf", "ring")
    oben = ("schnabel", "schnabelgelb", "spitze", "streifen")
    unten = ("unterschnabel",)
    schn = kopf + oben + unten
    fluegel, hinten = ("fluegel", "fkante"), ("fluegelH",)
    koerper = ("koerper", "latz")

    def beere(p, c):  # Beere im Schnabel hochwerfen und wieder fangen
        h = huelle(c)
        bahn = {1: (56, 31), 2: (57, 20), 3: (58, 11), 4: (58, 8), 5: (57, 14), 6: (56, 25)}
        p.setze(kopf + oben, rot=-6 * h, dy=-0.5 * h)
        p.setze(oben, rot=-5 * (h if c < 5 else 0) + (-10 if c in (3, 4) else 0))
        p.setze(unten, rot=8 if c in (2, 3, 4, 5) else 0)
        if c in bahn:
            x, y = bahn[c]
            for dx in (0, 1):
                for dy in (0, 1):
                    p.punkt("koerper", x + dx, y + dy, (216, 40, 70))
            p.punkt("koerper", x, y, (255, 150, 160))
        if c == 7:
            p.setze(oben, rot=-4)
            p.setze(unten, rot=4)

    f.ruhig = atmen(koerper, schn, "schwanz", 0.03, 3, 4)
    f.bewegen = schlagen(fluegel, hinten, "schwanz", schn)
    f.aktion = beere
    f.ausruhen = ducken(1.05, 0.86, schn, 2, 7)
    f.flug = True
    return f


# ── Ara ───────────────────────────────────────────────────────────────────

@tier("dschungel", "ara", "Ara", H, 0.16, "Aras können über 60 Jahre alt werden.")
def ara():
    rot, blau, gelb = "#e03a2e", "#2b6fd6", "#f2c22e"
    kg, sg = (33, 24), (25, 28)
    f = Figur()
    f.kap("schwanz", "#c92d26", 0.5, (21, 48), (11, 56), 2.8, gelenk=(22, 47))
    f.kap("schwanzblau", blau, 0.6, (13.5, 53.5), (8, 57.4), 2.2, gelenk=(22, 47))
    f.ell("fluegelH", "#1f4c9e", 1.5, 22.5, 40, 5, 11.5, 10, gelenk=sg)
    f.kap("beinH", "#6e6a72", 1, (25, 52), (25, 59.6), 1.5)
    f.ell("zehH", "#6e6a72", 1, 26.5, 60.5, 3, 1.1)
    f.ell("koerper", rot, 2, 26.5, 38, 8.8, 13.5, -10)
    f.kap("beinV", "#8c8892", 3, (29, 52), (29, 59.6), 1.6)
    f.ell("zehV", "#8c8892", 3, 30.5, 60.5, 3, 1.1)
    f.ell("fluegel", blau, 3.4, 22.5, 40, 5, 11.5, 10, gelenk=sg)
    f.ell("flgelb", gelb, 3.5, 23.3, 36, 4.4, 3.4, kante=False, gelenk=sg)
    f.ell("flrot", "#d1362b", 3.6, 24.2, 31.5, 4.8, 3.6, kante=False, gelenk=sg)
    f.ell("kopf", rot, 5, 33, 20, 7.6, 7.2, gelenk=kg)
    f.ell("gesicht", "#f7efe6", 5.2, 35.5, 21.5, 4.4, 4.2, kante=False, gelenk=kg)
    f.eck("schnabel", "#f0e4cc", 6, [(38, 15.5), (44.5, 17), (46.5, 22), (44, 27), (41.5, 24.5), (40, 21.5), (38, 20)], gelenk=(39, 24))
    f.eck("unterschnabel", "#3a3640", 5.8, [(39, 24.5), (44, 25.5), (42.5, 29.5), (39.5, 28.5)], gelenk=(39, 24))
    f.auge("kopf", 35, 19)
    kopf = ("kopf", "gesicht")
    schn = kopf + ("schnabel", "unterschnabel")
    fluegel = ("fluegel", "flgelb", "flrot")
    hinten = ("fluegelH",)

    def kreischen(p, c):  # Flügel weit auf, Kopf in den Nacken, Schnabel auf
        h = huelle(c)
        flatter = 12 * welle(2 * c) * h
        p.setze(fluegel, rot=110 * h + flatter)
        p.setze(hinten, rot=90 * h - flatter)
        p.setze(schn, rot=-8 * h, dy=-0.5 * h)
        p.setze("schnabel", rot=-9 * h)
        p.setze("unterschnabel", rot=10 * h)
        p.setze("schwanz", rot=-8 * h)
        p.alle(dy=-1 * h)
        if c in (3, 4):
            p.funke("kopf", 46 + 3 * (c - 3), 18 - 3 * (c - 3), (255, 255, 255))

    f.ruhig = atmen(("koerper",), schn, "schwanz", 0.03, 3, 4)
    f.bewegen = schlagen(fluegel, hinten, ("schwanz", "schwanzblau"), schn)
    f.aktion = kreischen
    f.ausruhen = ducken(1.05, 0.86, schn, 2, 7)
    f.flug = True
    return f


# ── Kapuzineraffe ─────────────────────────────────────────────────────────

@tier("dschungel", "kapuziner", "Kapuzineraffe", H, 0.14, "Kapuzineraffen knacken Nüsse mit Steinen – sie benutzen Werkzeuge.")
def kapuziner():
    braun, braun2, creme, dunkel, creme2 = "#6a4a34", "#4a3425", "#efd8b0", "#2d211b", "#d6b98a"
    kg, tg = (37, 43), (17, 45)
    f = Figur()
    segs = [((17, 45), (10, 41), 1.9), ((10, 41), (6, 34), 1.8), ((6, 34), (9, 28), 1.7), ((9, 28), (14, 28.5), 1.6), ((14, 28.5), (16, 32.5), 1.5)]
    schwanz = []
    for i, (a, b, r) in enumerate(segs):
        schwanz.append(f.kap(f"schwanz{i}", braun2, 0.5, a, b, r, gelenk=tg))
    f.kap("beinHH", braun2, 1, (21, 49), (20, 59.6), 2.0, gelenk=(21, 49))
    f.ell("handHH", dunkel, 1, 22, 60.3, 2.8, 1.2, gelenk=(21, 49))
    f.kap("beinVH", braun2, 1, (36, 49), (39, 59.6), 2.0, gelenk=(36, 49))
    f.ell("handVH", dunkel, 1, 40.5, 60.3, 2.8, 1.2, gelenk=(36, 49))
    f.ell("koerper", braun, 2, 28, 45, 12, 6.8)
    f.ell("schulter", creme, 2.3, 35.5, 44, 5, 5.2, kante=False)
    f.kap("beinHV", braun, 3, (25, 49), (25, 59.6), 2.3, gelenk=(25, 49))
    f.ell("handHV", dunkel, 3, 26.2, 60.3, 3, 1.3, gelenk=(25, 49))
    f.kap("beinVV", braun, 4.8, (40, 48), (41, 59.6), 2.2, gelenk=(40, 48))
    f.ell("handVV", dunkel, 4.8, 42.2, 60.3, 3, 1.3, gelenk=(40, 48))
    f.kap("hals", braun, 4, (36, 43), (42, 38), 5.2, gelenk=kg)
    f.ell("kopf", creme, 4.3, 44.5, 36, 7, 6.6, gelenk=kg)
    f.ell("kappe", dunkel, 4.6, 43.5, 32, 7.4, 4.2, gelenk=kg)
    f.ell("ohr", dunkel, 4.4, 39.2, 35.5, 1.8, 2.2, gelenk=kg)
    f.ell("schnauze", creme2, 4.7, 49, 39, 3.2, 2.6, gelenk=kg)
    f.punkt("schnauze", 50, 38, (60, 40, 40))
    f.auge("kopf", 46, 34)
    kopf = ("hals", "kopf", "kappe", "ohr", "schnauze")
    koerper = ("koerper", "schulter")
    a = ("beinHH", "handHH", "beinVV", "handVV")
    b = ("beinHV", "handHV", "beinVH", "handVH")
    arm = ("beinVV", "handVV")

    def kratzen(p, c):  # mit der Hand am Kopf kratzen, Schwanz schwingt
        h = huelle(c)
        p.setze(arm, rot=-158 * h + 14 * welle(2 * c) * h)
        p.setze(kopf, rot=4 * h, dy=0.5 * h)
        for i, n in enumerate(schwanz):
            p.setze(n, rot=10 * h * welle(c - i * 0.5))
        p.setze(schwanz, rot=-4 * h)

    def gehen(p, c):
        schritt(a, b, 17, (), kopf, wipp=0.6, kopf_rot=1.5)(p, c)
        p.setze(schwanz, rot=8 * welle(c))

    f.ruhig = atmen(koerper, kopf, schwanz, 0.03, 2, 5)
    f.bewegen = gehen
    f.aktion = kratzen
    f.ausruhen = liegen(a + b, 5, kopf, 2, 10, 0.5, schwanz)
    return f


# ── Leguan ────────────────────────────────────────────────────────────────

@tier("dschungel", "leguan", "Leguan", H, 0.09, "Grüne Leguane sonnen sich hoch oben im Geäst und springen bei Gefahr ins Wasser.")
def leguan():
    gruen, gruen2, bauch, band, lappen = "#6cb844", "#4a9a3a", "#b8de72", "#3b8034", "#ea9a4a"
    kg, tg = (43, 50), (22, 53)
    f = Figur()
    f.kap("schwanz1", gruen, 1, (22, 52.5), (12, 55), 3.4, gelenk=tg)
    f.kap("schwanz2", gruen, 1, (12, 55), (5.5, 57.2), 2.0, gelenk=tg)
    f.kap("schwanz3", gruen2, 1, (5.5, 57.2), (3.8, 58), 1.2, gelenk=tg)
    f.kap("beinHH", gruen2, 1, (26, 54), (23, 59.9), 2.0, gelenk=(26, 54))
    f.ell("fussHH", gruen2, 1, 21.5, 60.4, 2.8, 1.1, gelenk=(26, 54))
    f.kap("beinVH", gruen2, 1, (41, 54), (44, 59.9), 2.0, gelenk=(41, 54))
    f.ell("fussVH", gruen2, 1, 46, 60.4, 2.8, 1.1, gelenk=(41, 54))
    f.eck("kamm", band, 1.9, [(19, 49.4), (21, 44.5), (23, 47), (25, 42.8), (27, 45.4), (29, 42), (31, 44.8), (33, 42), (35, 45), (37, 42.8), (39, 45.6), (41, 44), (43, 47.5), (41, 49), (30, 48), (21, 50)])
    f.ell("koerper", gruen, 2, 31, 51, 13.5, 5.8)
    f.ell("bauch", bauch, 2.2, 32, 54.2, 10, 2.6, kante=False)
    for i, x in enumerate((23, 28, 33, 38)):
        f.kap(f"band{i}", band, 2.5, (x, 46.5), (x + 1, 52.5), 1.0, kante=False)
    f.kap("beinHV", gruen, 3, (29, 54), (27, 59.9), 2.2, gelenk=(29, 54))
    f.ell("fussHV", gruen, 3, 25.5, 60.4, 3, 1.2, gelenk=(29, 54))
    f.kap("beinVV", gruen, 3, (38, 54), (40, 59.9), 2.2, gelenk=(38, 54))
    f.ell("fussVV", gruen, 3, 42, 60.4, 3, 1.2, gelenk=(38, 54))
    f.kap("hals", gruen, 2.1, (40, 51), (46, 47.5), 4.2, gelenk=kg)
    f.ell("lappen", lappen, 3.9, 47, 53.2, 3.4, 4.0, gelenk=(47, 49.5))
    f.ell("kopf", gruen, 4, 50.2, 47.2, 7, 4.8, 8, gelenk=kg)
    f.ell("backe", "#9ad060", 4.4, 47.8, 49, 2.6, 2.4, kante=False, gelenk=kg)
    f.ell("kron", band, 4.3, 46, 43.6, 2.4, 1.4, kante=False, gelenk=kg)
    f.punkt("kopf", 56, 46, (40, 60, 30))
    f.auge("kopf", 50, 44)
    kopf = ("hals", "kopf", "backe", "kron")
    schwanz = ("schwanz1", "schwanz2", "schwanz3")
    koerper = ("koerper", "bauch", "kamm", "band0", "band1", "band2", "band3")
    a = ("beinHH", "fussHH", "beinVV", "fussVV")
    b = ("beinHV", "fussHV", "beinVH", "fussVH")

    def ruhe(p, c):
        atmen(koerper, kopf, schwanz, 0.025, 1.5, 4)(p, c)
        p.setze("lappen", sy=1 + 0.06 * welle(c))

    def nicken(p, c):  # Kopf nicken, Kehllappen aufstellen
        h = huelle(c)
        wipp = abs(welle(c * 1.5))
        p.setze(kopf, rot=-6 * h, dy=-2.2 * h * wipp)
        p.setze("lappen", sx=1 + 0.5 * h, sy=1 + 0.45 * h, rot=-8 * h)
        p.setze(schwanz, rot=6 * h * welle(c))

    def kriecher(p, c):
        schritt(a, b, 14, schwanz, kopf, wipp=0.3, schwanz_rot=10, kopf_rot=2)(p, c)

    f.ruhig = ruhe
    f.bewegen = kriecher
    f.aktion = nicken
    f.ausruhen = liegen(a + b, 1.5, kopf + ("lappen",), 1, 6, 0.5, schwanz, 0)
    return f


# ── Faultier ──────────────────────────────────────────────────────────────

@tier("dschungel", "faultier", "Faultier", U, 0.15, "Faultiere sind so langsam, dass in ihrem Fell Algen wachsen.")
def faultier():
    fell, fell2, hell, maske, moos = "#a58f72", "#7f6b54", "#d6c6a2", "#6e5438", "#8fb05a"
    sh_v, sh_h = (37, 29), (30, 29)
    kg = (38, 36)
    f = Figur()
    # hintere (ferne) Seite
    f.kap("armH", fell2, 1, sh_h, (25, 16), 2.2, gelenk=sh_h)
    f.ell("handH", fell2, 1, 24.5, 15.5, 3.2, 2.0, gelenk=sh_h)
    for i, x in enumerate((22.5, 24.5, 26.5)):
        f.kap(f"kralleH{i}", DUNKEL, 1.1, (x, 14), (x, 18.5), 0.75, kante=False, gelenk=sh_h)
    f.kap("beinH", fell2, 1, (30, 46), (27, 54.5), 2.4, gelenk=(30, 46))
    f.ell("fussH", DUNKEL, 1, 26.6, 56, 2.6, 1.5, gelenk=(30, 46))
    f.ell("koerper", fell, 2, 33, 39, 10.5, 13.5, 4)
    f.ell("bauch", hell, 2.2, 35, 42, 6.2, 8.5, 4, kante=False)
    for i, (x, y, rx, ry) in enumerate(((28, 36, 2.6, 2), (36, 30.5, 2.2, 1.8), (30, 46, 2, 1.6))):
        f.ell(f"moos{i}", moos, 2.4, x, y, rx, ry, kante=False)
    # vordere (nahe) Seite
    f.kap("armV", fell, 3.2, sh_v, (42, 16), 2.5, gelenk=sh_v)
    f.ell("handV", fell, 3.2, 42.2, 15.5, 3.4, 2.1, gelenk=sh_v)
    for i, x in enumerate((40, 42, 44)):
        f.kap(f"kralleV{i}", DUNKEL, 3.3, (x, 14), (x, 18.5), 0.8, kante=False, gelenk=sh_v)
    f.kap("beinV", fell, 3.3, (37, 47), (40, 54.5), 2.6, gelenk=(37, 47))
    f.ell("fussV", DUNKEL, 3.3, 40.6, 56, 2.8, 1.5, gelenk=(37, 47))
    f.ell("kopf", hell, 4, 41, 36, 6.8, 6.2, gelenk=kg)
    f.ell("maske", maske, 4.2, 42, 34.8, 3.4, 2.2, 20, kante=False, gelenk=kg)
    f.ell("nase", DUNKEL, 4.6, 46.5, 38.2, 1.6, 1.3, kante=False, gelenk=kg)
    f.punkt("kopf", 44, 40, (110, 80, 70))
    f.punkt("kopf", 45, 40, (110, 80, 70))
    f.auge("kopf", 42, 33)
    kopf = ("kopf", "maske", "nase")
    rumpf = ("koerper", "bauch", "moos0", "moos1", "moos2") + kopf
    beine = ("beinH", "fussH", "beinV", "fussV")
    armh = ("armH", "handH", "kralleH0", "kralleH1", "kralleH2")
    armv = ("armV", "handV", "kralleV0", "kralleV1", "kralleV2")

    def ruhe(p, c):
        atmen(("koerper", "bauch"), kopf, (), 0.02, 2, 0)(p, c)
        p.setze(beine, rot=3 * welle(c))

    def hangeln(p, c):  # Hand über Hand: die Arme wechseln sich ab, der Körper pendelt
        w = welle(c)
        p.setze(armh, rot=15 * w)
        p.setze(armv, rot=-15 * w)
        p.setze(rumpf + beine, dx=-1.4 * w)
        p.setze(beine, rot=6 * welle(c + 2) - 6)
        p.setze(kopf, rot=3 * w)

    def winken(p, c):  # einen Arm langsam winken
        h = huelle(c)
        p.setze(armv, rot=70 * h + 14 * welle(2 * c) * h)
        p.setze(kopf, rot=5 * h, dx=0.5 * h)

    def sacken(p, c):  # Augen zu, der Körper sackt tiefer, die Arme strecken sich
        a = runter(c)
        p.setze(rumpf + beine, dy=2.4 * a)
        p.setze(armh + armv, dy=2.4 * a, sy=1 + 0.16 * a)
        p.setze(kopf, rot=8 * a, dy=0.8 * a)
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = hangeln
    f.aktion = winken
    f.ausruhen = sacken
    f.fuss = 15
    return f


# ── Tapir ─────────────────────────────────────────────────────────────────

@tier("dschungel", "tapir", "Tapir", U, 0.2, "Mit seinem kurzen Rüssel pflückt der Tapir Blätter und Früchte.")
def tapir():
    schwarz, schwarz2, weiss, rosa = "#34323c", "#26242c", "#ece8de", "#b8a8aa"
    kg, rg = (42, 39), (47, 37)
    f = Figur()
    f.kap("schwanz", schwarz2, 0.5, (14, 42), (11, 46), 1.4, gelenk=(14, 42))
    f.kap("beinHH", schwarz2, 1, (19, 51), (19, 59.8), 3.0)
    f.kap("beinVH", schwarz2, 1, (36, 51), (37, 59.8), 2.8)
    f.ell("koerper", schwarz, 2, 27, 45, 16, 9.2)
    f.ell("sattel", weiss, 2.4, 27, 44.2, 7.2, 8.4, kante=False)
    f.kap("beinHV", schwarz, 3, (24, 51), (24, 59.8), 3.2)
    f.ell("hufHV", "#1c1a20", 3.1, 24.5, 60.6, 3.2, 1.1, gelenk=(24, 51))
    f.kap("beinVV", schwarz, 3, (40, 51), (41, 59.8), 3.0)
    f.ell("hufVV", "#1c1a20", 3.1, 41.5, 60.6, 3.2, 1.1, gelenk=(40, 51))
    f.kap("hals", schwarz, 3.5, (36, 44), (43, 40), 6, gelenk=kg)
    f.ell("ohr", schwarz2, 3.8, 40.5, 31.5, 2.6, 3.2, -8, gelenk=kg)
    f.ell("ohrrand", weiss, 3.9, 40.8, 29.8, 2.1, 1.2, kante=False, gelenk=kg)
    f.ell("kopf", schwarz, 4, 45, 38, 7.4, 6.6, gelenk=kg)
    f.kap("ruessel", "#4a4650", 4.5, (48, 38.5), (55.5, 44), 3.3, gelenk=rg)
    f.ell("ruesselspitze", rosa, 4.6, 56.5, 44.6, 2.4, 2.3, gelenk=rg)
    f.punkt("ruesselspitze", 57, 44, (60, 50, 56))
    f.auge("kopf", 46, 35)
    kopf = ("hals", "ohr", "ohrrand", "kopf", "ruessel", "ruesselspitze")
    ruessel = ("ruessel", "ruesselspitze")
    a, b = ("beinHH", "beinVV", "hufVV"), ("beinHV", "hufHV", "beinVH")
    koerper = ("koerper", "sattel")

    def ruhe(p, c):
        atmen(koerper, kopf, "schwanz", 0.02, 1.5, 8)(p, c)
        p.setze(ruessel, rot=3 * welle(c))
        p.setze("ohr", rot=4 * welle(2 * c))

    def wedeln(p, c):  # Rüssel hoch, schnuppernd wackeln
        h = huelle(c)
        p.setze(kopf, rot=-6 * h)
        p.setze(ruessel, rot=-34 * h + 8 * welle(2 * c) * h, dy=-0.5 * h)
        p.setze("ohr", rot=-8 * h * abs(welle(c)))
        p.setze("schwanz", rot=14 * h * welle(c))

    def gehen(p, c):
        schritt(a, b, 14, "schwanz", kopf, wipp=0.5, kopf_rot=1.5)(p, c)
        p.setze(ruessel, rot=5 * welle(c))

    f.ruhig = ruhe
    f.bewegen = gehen
    f.aktion = wedeln
    f.ausruhen = liegen(a + b, 5, kopf, 1.5, 8, 0.4, "schwanz")
    return f


# ── Boa ───────────────────────────────────────────────────────────────────

@tier("dschungel", "boa", "Boa", U, 0.12, "Boas sind nicht giftig – sie halten ihre Beute mit ihren Windungen fest.")
def boa():
    gruen, gruen2, sattel, bauch = "#7a9a3c", "#5f7f2e", "#6b4226", "#d9c98a"
    hg = (40, 36)
    f = Figur()
    pts = [(5, 41, 1.3), (9, 43, 1.9), (14, 41.5, 2.6), (18, 36, 3.2), (22, 29.5, 3.6), (27, 26.5, 3.8), (31, 30, 3.8),
           (33, 37, 3.8), (36, 42.5, 3.8), (41, 42, 3.8), (44, 36, 3.6)]
    segs = []
    for i in range(len(pts) - 1):
        (x1, y1, r1), (x2, y2, r2) = pts[i], pts[i + 1]
        z = 2 + (0.4 if i % 4 in (1, 2) else 0)
        segs.append(f.kap(f"seg{i}", gruen if i % 2 == 0 else gruen2, z, (x1, y1), (x2, y2), (r1 + r2) / 2))
        f.ell(f"sattel{i}", sattel, z + 0.05, (x1 + x2) / 2, (y1 + y2) / 2, max(1.0, r2 * 0.55), max(0.9, r2 * 0.45), kante=False)
    f.kap("hals", gruen, 4, (44, 36), (47, 30), 3.4, gelenk=hg)
    f.ell("kopf", gruen, 4.5, 50, 26.5, 6.4, 4.4, 14, gelenk=hg)
    f.ell("schnauze", "#8fae4c", 4.7, 54, 28, 3, 2.3, 14, kante=False, gelenk=hg)
    f.ell("kehle", bauch, 4.4, 51, 29.4, 4.6, 1.5, 14, kante=False, gelenk=hg)
    f.punkt("schnauze", 56, 27, (50, 70, 30))
    f.auge("kopf", 51, 24)
    kopf = ("hals", "kopf", "schnauze", "kehle")
    teile_koerper = tuple(f"seg{i}" for i in range(len(pts) - 1)) + tuple(f"sattel{i}" for i in range(len(pts) - 1))

    def gleiten(p, c):  # die Windungen rutschen wellenförmig, der Kopf pendelt
        for i in range(len(pts) - 1):
            ph = 2 * math.pi * (c - 0.6 * i) / 8
            d = 1.3 * (math.sin(ph) - math.sin(-2 * math.pi * 0.6 * i / 8))
            p.setze((f"seg{i}", f"sattel{i}"), dx=d, dy=0.5 * d)
        p.setze(kopf, rot=7 * welle(c), dx=1.0 * welle(c))

    def zuengeln(p, c):  # Kopf heben, Zunge schnellt vor
        h = huelle(c)
        p.setze(kopf, rot=-24 * h, dy=-1 * h)
        if c in (2, 3, 4, 5):
            x, y = 56 + (1 if c in (3, 4) else 0), 28
            rot = (230, 50, 70)
            for k in range(3 + (1 if c in (3, 4) else 0)):
                p.punkt("kopf", x + 1 + k, y, rot)
            if c in (3, 4):
                p.punkt("kopf", x + 5, y - 1, rot)
                p.punkt("kopf", x + 5, y + 1, rot)

    def ruhe(p, c):
        p.setze(kopf, rot=2 * welle(c))
        p.setze(teile_koerper, sy=1 + 0.02 * welle(c))
        if c == 6:
            p.offen = False

    def schlafen(p, c):
        p.setze(kopf, rot=7, dy=1.8)
        p.anteil(runter(c))
        p.offen = c < 3

    f.ruhig = ruhe
    f.bewegen = gleiten
    f.aktion = zuengeln
    f.ausruhen = schlafen
    f.fuss = 30
    return f


# ── Jaguar ────────────────────────────────────────────────────────────────

@tier("dschungel", "jaguar", "Jaguar", S, 0.17, "Jaguare schwimmen gern und jagen sogar im Wasser.")
def jaguar():
    gold, gold2, dunkel, creme = "#e3a23a", "#b8802a", "#3a2514", "#f3dfb4"
    kg, ag = (40, 41), (45, 38)
    f = Figur()
    f.kap("schwanz1", gold, 0.5, (15, 42), (8, 44.5), 2.6, gelenk=(15, 42))
    f.kap("schwanz2", gold, 0.5, (8, 44.5), (6, 52.5), 2.3, gelenk=(15, 42))
    f.ell("schwanzspitze", dunkel, 0.6, 5.8, 54, 2.1, 1.9, gelenk=(15, 42))
    f.kap("beinHH", gold2, 1, (21, 48), (20, 59.7), 3.0)
    f.ell("pfoteHH", gold2, 1, 21.8, 60.4, 3.6, 1.3, gelenk=(21, 48))
    f.kap("beinVH", gold2, 1, (37, 48), (38, 59.7), 2.7)
    f.ell("pfoteVH", gold2, 1, 39.5, 60.4, 3.4, 1.3, gelenk=(37, 48))
    f.ell("koerper", gold, 2, 28, 44, 14.5, 8.2, -3)
    f.ell("bauch", creme, 2.3, 30, 49.5, 9.5, 2.6, kante=False)
    rosetten = ((18, 41), (23, 39.5), (28, 39), (33, 39.5), (37, 41.5), (20.5, 45.5), (25.5, 45), (30.5, 44.5), (35, 46))
    rn = []
    for i, (x, y) in enumerate(rosetten):
        f.ell(f"ros{i}", dunkel, 2.5, x, y, 2.2, 1.8, kante=False)
        f.ell(f"rosi{i}", gold, 2.6, x, y, 1.0, 0.8, kante=False)
        rn += [f"ros{i}", f"rosi{i}"]
    f.kap("beinHV", gold, 3, (25, 49), (25, 59.7), 3.1)
    f.ell("pfoteHV", gold, 3, 26.8, 60.4, 3.8, 1.3, gelenk=(25, 49))
    f.ell("fleckHV", dunkel, 3.2, 25, 53, 1.1, 1.3, kante=False, gelenk=(25, 49))
    f.kap("beinVV", gold, 3, (41, 49), (42, 59.7), 2.9)
    f.ell("pfoteVV", gold, 3, 43.8, 60.4, 3.6, 1.3, gelenk=(41, 49))
    f.ell("fleckVV", dunkel, 3.2, 41.5, 53, 1.1, 1.3, kante=False, gelenk=(41, 49))
    f.kap("hals", gold, 3.5, (36, 43), (43, 38), 6.5, gelenk=kg)
    f.ell("ohrH", gold2, 3.8, 41, 28, 2.6, 2.6, gelenk=kg)
    f.ell("kopf", gold, 4, 46, 35, 8.8, 7.8, gelenk=kg)
    f.ell("ohr", gold, 4.2, 49.5, 28.2, 2.7, 2.6, gelenk=kg)
    f.ell("ohrin", dunkel, 4.4, 49.7, 28.8, 1.2, 1.2, kante=False, gelenk=kg)
    f.ell("kiefer", creme, 4.1, 50.5, 40.5, 4.2, 2.0, gelenk=(45, 38))
    f.ell("schnauze", creme, 5, 52, 38, 4.6, 3.6, gelenk=kg)
    f.ell("rachen", "#8e2f3a", 4.05, 50.3, 40.3, 3.2, 2.0, gelenk=kg)
    for i, (x, y) in enumerate(((43.5, 30.5), (46.5, 30), (44, 38.5), (47, 40))):
        f.ell(f"kfleck{i}", dunkel, 5.1, x, y, 0.9, 0.8, kante=False, gelenk=kg)
    f.punkt("schnauze", 54, 36, (70, 40, 44))
    f.punkt("schnauze", 54, 37, (70, 40, 44))
    f.auge("kopf", 47, 32)
    kopf = ("hals", "ohrH", "kopf", "ohr", "ohrin", "kiefer", "schnauze", "rachen") + tuple(f"kfleck{i}" for i in range(4))
    schwanz = ("schwanz1", "schwanz2", "schwanzspitze")
    koerper = ("koerper", "bauch") + tuple(rn)
    a = ("beinHH", "pfoteHH", "beinVV", "pfoteVV", "fleckVV")
    b = ("beinHV", "pfoteHV", "fleckHV", "beinVH", "pfoteVH")

    def bruellen(p, c):  # Kopf in den Nacken, Maul weit auf, Fänge
        h = huelle(c)
        p.setze(kopf, rot=-13 * h, dy=-0.5 * h)
        p.setze("kiefer", rot=38 * h)
        p.setze(schwanz, rot=-12 * h * welle(c * 2))
        if h > 0.6:
            p.punkt("schnauze", 52, 39, (255, 255, 255))
            p.punkt("schnauze", 55, 39, (255, 255, 255))
        if c in (3, 4):
            p.funke("kopf", 58, 31 + (c - 3) * 3, (255, 255, 255))

    f.ruhig = atmen(koerper, kopf, schwanz, 0.025, 2, 6)
    f.bewegen = schritt(a, b, 17, schwanz, kopf, wipp=0.5, kopf_rot=1.5)
    f.aktion = bruellen
    f.ausruhen = liegen(a + b, 6, kopf, 2, 10, 0.4, schwanz)
    f.zweit = ("rennen", rennen(a, b, 36, schwanz, kopf, 2, 1.07))
    return f


# ── Harpyie ───────────────────────────────────────────────────────────────

@tier("dschungel", "harpyie", "Harpyie", E, 0.18, "Die Harpyie ist einer der stärksten Greifvögel der Welt.")
def harpyie():
    dunkel, fl, grau, hell, gelb = "#3d3c48", "#4f4e5c", "#aeb0bc", "#f0ebe0", "#e8c444"
    kg, sg = (34, 24), (25, 30)
    f = Figur()
    f.kap("schwanz", "#35343f", 0.5, (23, 49), (13, 57), 3.2, gelenk=(23, 48))
    f.kap("band1", "#8d8c9a", 0.6, (18.5, 52.6), (20.6, 55), 0.9, kante=False, gelenk=(23, 48))
    f.kap("band2", "#8d8c9a", 0.6, (15, 55.2), (17, 57), 0.9, kante=False, gelenk=(23, 48))
    f.ell("fluegelH", "#2a2933", 1.5, 22, 41.5, 5.2, 10.5, 12, gelenk=sg)
    f.kap("hosenH", "#c9c4b6", 1, (31, 50), (31, 55), 3.2)
    f.kap("beinH", "#caa23a", 1, (31, 55), (31, 59.7), 2.1)
    f.ell("zehH", "#caa23a", 1, 33, 60.5, 4, 1.2, gelenk=(31, 50))
    f.ell("koerper", dunkel, 2, 28, 39, 9.8, 13.5, -10)
    f.ell("bauch", hell, 2.2, 31, 43, 6.2, 10, -10, kante=False)
    f.ell("kragen", "#2f2f3a", 2.4, 31.5, 31, 6.8, 2.6, -10, kante=False)
    f.kap("hosenV", hell, 3, (26, 50), (26, 55), 3.6)
    f.kap("beinV", gelb, 3, (26, 55), (26, 59.7), 2.3)
    f.ell("zehV", gelb, 3, 28.3, 60.5, 4.6, 1.3, gelenk=(26, 50))
    f.ell("fluegel", fl, 3.4, 22.8, 41, 5.5, 10.8, 12, gelenk=sg)
    f.ell("flhell", "#686776", 3.5, 23, 37, 2.8, 5, 12, kante=False, gelenk=sg)
    f.eck("haube1", "#6a6b78", 4.5, [(31, 19), (21, 8.5), (33.5, 15)], gelenk=(33, 18))
    f.eck("haube2", "#80818e", 4.7, [(33.5, 15.5), (27, 4.5), (36.5, 14)], gelenk=(33, 18))
    f.ell("kopf", grau, 5, 35, 20.5, 7.6, 7.1, gelenk=kg)
    f.ell("scheibe", "#cdcfd8", 5.1, 37.5, 22.5, 4.6, 4.5, kante=False, gelenk=kg)
    f.eck("schnabel", "#3a3a44", 6, [(40.5, 19.5), (46, 21), (45.5, 27), (42.8, 24.5), (40.5, 25.5)], gelenk=kg)
    f.ell("wachs", gelb, 6.1, 41.2, 21.6, 1.8, 1.5, kante=False, gelenk=kg)
    f.kap("braue", "#52525e", 6.2, (35, 18.6), (40.5, 19.6), 0.8, kante=False, gelenk=kg)
    f.auge("kopf", 37, 20)
    kopf = ("kopf", "scheibe", "schnabel", "wachs", "braue")
    haube = ("haube1", "haube2")
    fluegel, hinten = ("fluegel", "flhell"), ("fluegelH",)
    koerper = ("koerper", "bauch", "kragen")

    def ruhe(p, c):
        atmen(koerper, kopf, "schwanz", 0.025, 3, 3)(p, c)
        p.setze(haube, rot=3 * welle(c))

    def drohen(p, c):  # Haube aufrichten, Flügel breit, Kopf vor
        h = huelle(c)
        p.setze(haube, rot=26 * h)
        p.setze(fluegel, rot=88 * h + 8 * welle(2 * c) * h)
        p.setze(hinten, rot=70 * h - 8 * welle(2 * c) * h)
        p.setze(kopf, rot=8 * h, dy=0.8 * h)
        p.setze("schwanz", rot=-8 * h)

    def fliegen(p, c):
        schlagen(fluegel, hinten, "schwanz", kopf + haube, [int(v * 0.85) for v in SCHLAG], hub=1.8)(p, c)
        p.setze(haube, rot=-10 * (SCHLAG[c] / 130))

    f.ruhig = ruhe
    f.bewegen = fliegen
    f.aktion = drohen
    f.ausruhen = ducken(1.05, 0.88, kopf + haube, 2, 8)
    f.flug = True
    return f
