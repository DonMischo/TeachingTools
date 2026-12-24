"""Wiese, Blumen, Huegel mit Waldraendern, Himmel, Licht und schwebende Pollen."""
import math
import numpy as np
import bpy
import gemeinsam as g

YC = float(g.C[1])


def rauschen2(x, y, seed, zelle):
    """weiches 2D-Wertrauschen 0..1"""
    rng = np.random.default_rng(seed)
    t = rng.random((256, 256))
    x, y = np.asarray(x, float) / zelle, np.asarray(y, float) / zelle
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = t[yi % 256, xi % 256] * (1 - fx) + t[yi % 256, (xi + 1) % 256] * fx
    b = t[(yi + 1) % 256, xi % 256] * (1 - fx) + t[(yi + 1) % 256, (xi + 1) % 256] * fx
    return a * (1 - fy) + b * fy


def stufe(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def boden_z(x, y):
    """sanfte Wiese, hinten faellt sie in eine Senke ab"""
    d = np.asarray(y, float) - YC
    z = (rauschen2(x, y, 1, 3.5) - 0.5) * 0.22 + (rauschen2(x, y, 2, 11.0) - 0.5) * 0.7 * stufe(d, 18, 35)
    nah_baum = stufe(np.hypot(np.asarray(x) - 2.65, np.asarray(y) - 2.4), 0.5, 3.0)
    return z * nah_baum - 5.0 * stufe(d, 38, 85)


def gitternetz(name, P, mat):
    ny, nx = P.shape[:2]
    idx = np.arange(ny * nx).reshape(ny, nx)
    quads = np.stack((idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]), axis=-1).reshape(-1, 4)
    return g.objekt(name, g.netz(name, P.reshape(-1, 3), quads.tolist(), [mat]))


def keil(rng, d0, d1, dichte, wmin=-30, wmax=32):
    """zufaellige Orte im Blickkeil zwischen den Abstaenden d0 und d1"""
    a0, a1 = math.radians(wmin), math.radians(wmax)
    n = int(0.5 * (a1 - a0) * (d1 * d1 - d0 * d0) * dichte)
    d = np.sqrt(rng.uniform(d0 * d0, d1 * d1, n))
    w = rng.uniform(a0, a1, n)
    return np.sin(w) * d, YC + np.cos(w) * d


def drehungen(rng, n, kipp=0.12):
    return np.stack((rng.normal(0, kipp, n), rng.normal(0, kipp, n), rng.uniform(0, 6.283, n)), axis=1)


# ------------------------------------------------------------- Gras

def halm_streifen(b, rng, fuss, hoch, breit, neig, az, mat, var, teile=5):
    """gebogener, spitz zulaufender Grashalm"""
    richt = np.array((math.cos(az), math.sin(az), 0.0))
    quer = np.array((-richt[1], richt[0], 0.0))
    v = []
    for i in range(teile + 1):
        t = i / teile
        p = fuss + richt * (neig * hoch * t * t) + np.array((0, 0, hoch * (t - 0.28 * neig * t ** 3)))
        w = breit * (1 - t ** 2.2) * 0.5 + 0.0003
        v += [p - quer * w, p + quer * w]
    b.dazu(v, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(teile)], mat, var)


def horst(seed, mats, anzahl, h0, h1, breit, streu, teile=5):
    rng = np.random.default_rng(seed)
    b = g.Bau()
    for _ in range(anzahl):
        fuss = np.array((rng.normal(0, streu), rng.normal(0, streu), -0.01))
        halm_streifen(b, rng, fuss, rng.uniform(h0, h1), breit * rng.uniform(0.6, 1.3),
                      abs(rng.normal(0.35, 0.3)), rng.uniform(0, 6.283), 0, rng.random(), teile)
    return g.vorbild(f"horst{seed}", b.netz("horst", mats, glatt=False))


def rispe(seed, mats):
    """Graeser mit Samenstaenden"""
    rng = np.random.default_rng(seed)
    b = g.Bau()
    for _ in range(11):
        hoch = rng.uniform(0.28, 0.58)
        az = rng.uniform(0, 6.283)
        neig = rng.uniform(0.05, 0.28)
        fuss = np.array((rng.normal(0, 0.05), rng.normal(0, 0.05), -0.01))
        richt = np.array((math.cos(az), math.sin(az), 0.0))
        p = np.array([fuss + richt * neig * hoch * t * t + (0, 0, hoch * t) for t in np.linspace(0, 1, 6)])
        v, f = g.rohr(p, np.linspace(0.0016, 0.0007, 6), 3, False)
        b.dazu(v, f, 1, rng.random())
        for i in range(26):
            t = rng.random()
            o = p[-1] - (p[-1] - p[-3]) * t * 1.1 + rng.normal(0, 0.006 + 0.012 * t, 3)
            l, w = 0.011, 0.0022
            d = g.norm(rng.normal(0, 0.5, 3) + (0, 0, 1))
            q = g.norm(np.cross(d, (0.3, 1, 0)))
            b.dazu([o, o + d * l * 0.5 + q * w, o + d * l, o + d * l * 0.5 - q * w], [[0, 1, 2, 3]], 1, rng.random())
    return g.vorbild(f"rispe{seed}", b.netz("rispe", mats, glatt=False))


def blume(art, seed, mats):
    """mats: stiel, weiss, gelb, rot, violett, dunkel"""
    rng = np.random.default_rng(seed)
    b = g.Bau()

    def stiel(hoch):
        kopf = np.array((rng.normal(0, 0.075), rng.normal(0, 0.075), hoch))
        p = g.bezier((kopf[0] * 0.4, kopf[1] * 0.4, -0.01), (kopf[0] * 0.5, kopf[1] * 0.5, hoch * 0.5), kopf * (0.9, 0.9, 0.8), kopf, 6)
        v, f = g.rohr(p, 0.0025, 4, False)
        b.dazu(v, f, 0, rng.random())
        return kopf

    def kranz(mitte, n, lang, breit, heben, mat, achse_kipp):
        M = achse_kipp
        for i in range(n):
            a = i / n * 6.283 + rng.uniform(-0.08, 0.08)
            r = np.array((math.cos(a), math.sin(a), 0.0))
            q = np.array((-r[1], r[0], 0.0))
            pts = [r * 0.004, r * lang * 0.55 + q * breit + (0, 0, heben * lang * 0.45),
                   r * lang + (0, 0, heben * lang), r * lang * 0.55 - q * breit + (0, 0, heben * lang * 0.45)]
            b.dazu(np.array(pts) @ M.T + mitte, [[0, 1, 2, 3]], mat, rng.random())

    def kugel(mitte, r, flach, mat):
        t = np.linspace(-1, 1, 6)
        p = np.array([mitte + (0, 0, r * flach * x) for x in t])
        v, f = g.rohr(p, r * np.sqrt(np.clip(1 - t * t, 0.03, 1)), 9)
        b.dazu(v, f, mat, rng.random())

    for _ in range({"margerite": 3, "hahnenfuss": 5, "mohn": 2, "flockenblume": 3}[art]):
        hoch = {"margerite": 0.30, "hahnenfuss": 0.27, "mohn": 0.36, "flockenblume": 0.38}[art] * rng.uniform(0.75, 1.2)
        kopf = stiel(hoch)
        # Kopf leicht zur Kamera geneigt
        a = rng.uniform(0.15, 0.6)
        M = np.array(((1, 0, 0), (0, math.cos(a), -math.sin(a)), (0, math.sin(a), math.cos(a))))
        if art == "margerite":
            kranz(kopf, 18, 0.033, 0.0055, 0.12, 1, M)
            kugel(kopf, 0.0105, 0.5, 2)
        elif art == "hahnenfuss":
            kranz(kopf, 5, 0.022, 0.0125, 0.55, 2, M)
            kugel(kopf, 0.0045, 0.8, 2)
        elif art == "mohn":
            kranz(kopf, 4, 0.029, 0.020, 0.8, 3, M)
            kranz(kopf + (0, 0, 0.004), 4, 0.021, 0.015, 1.15, 3, M)
            kugel(kopf + (0, 0, 0.008), 0.0055, 0.9, 5)
        else:
            kugel(kopf, 0.011, 1.1, 0)
            for _ in range(70):
                d = g.norm(rng.normal(size=3) * (1, 1, 0.6) + (0, 0, 0.9))
                e = kopf + d * rng.uniform(0.018, 0.03)
                q = g.norm(np.cross(d, (0.2, 1, 0.1))) * 0.0014
                b.dazu([kopf - q, kopf + q, e + q * 2, e - q * 2], [[0, 1, 2, 3]], 4, rng.random())
    return g.vorbild(f"{art}{seed}", b.netz(art, mats, glatt=False))


def wiese(seed=21):
    rng = np.random.default_rng(seed)

    def boden_bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        farbe = n.rampe(n.rauschen(pos, 0.45, 5.0), [(0.34, (0.030, 0.070, 0.008)), (0.5, (0.085, 0.145, 0.015)), (0.68, (0.22, 0.20, 0.035))])
        farbe = n.misch(farbe, n.rampe(n.rauschen(pos, 9.0, 3.0), [(0.3, (0.5, 0.5, 0.5)), (0.7, (1.4, 1.4, 1.4))]), 1.0, "MULTIPLY")
        farbe = n.misch(farbe, g.baumschatten(n), 1.0, "MULTIPLY")
        return n("ShaderNodeBsdfDiffuse", {0: farbe}).outputs[0]
    boden = g.material("boden", boden_bauen)
    ds = np.concatenate((np.linspace(1, 30, 120), np.geomspace(31, 130, 50)))
    ws = np.radians(np.linspace(-42, 44, 220))
    D_, W_ = np.meshgrid(ds, ws, indexing="ij")
    X, Y = D_ * np.sin(W_), YC + D_ * np.cos(W_)
    gitternetz("boden", np.stack((X, Y, boden_z(X, Y)), axis=-1), boden)

    gruen = g.laub("gras", (0.045, 0.11, 0.008), (0.24, 0.42, 0.015), (0.55, 0.52, 0.035), 0.055, 0.06, schatten=True)
    gold = g.laub("grasgold", (0.11, 0.12, 0.018), (0.55, 0.45, 0.06), (0.80, 0.55, 0.12), 0.09, 0.08, schatten=True)
    samen = g.laub("samen", (0.20, 0.13, 0.05), (0.80, 0.46, 0.10), (0.95, 0.66, 0.24), 0.26, 0.05, schatten=True)

    kurz = [horst(30 + i, [gruen], 34, 0.05, 0.17, 0.006, 0.055) for i in range(3)]
    mittel = [horst(40 + i, [gruen], 30, 0.10, 0.30, 0.0065, 0.05) for i in range(2)]
    goldene = [horst(45 + i, [gold], 24, 0.12, 0.34, 0.005, 0.045) for i in range(2)]
    fern = [horst(50 + i, [gruen], 24, 0.08, 0.24, 0.016, 0.14, 3) for i in range(2)]
    ferngold = [horst(55, [gold], 20, 0.10, 0.28, 0.014, 0.13, 3)]
    rispen = [rispe(60 + i, [gold, samen]) for i in range(3)]

    def verteile(protos, X, Y, mass, name, wahl=None):
        k = rng.integers(len(protos), size=len(X)) if wahl is None else wahl
        P = np.stack((X, Y, boden_z(X, Y)), axis=1)
        dreh = drehungen(rng, len(X))
        for i, p in enumerate(protos):
            m = k == i
            g.streuen(f"{name}{i}", p, P[m], dreh[m], mass[m])

    def hoehe(X, Y):
        h = 0.45 + 1.15 * stufe(rauschen2(X, Y, 7, 1.3), 0.25, 0.8)
        # unter der Krone und nah am Stamm niedriger
        return h * (0.45 + 0.55 * stufe(np.hypot(X - 2.65, Y - 2.4), 0.35, 1.7))

    for d0, d1, dichte, protos, name, gr in ((3.6, 17, 62, kurz + mittel + goldene, "nah", 1.0),
                                               (17, 40, 17, fern + ferngold, "mitte", 1.0),
                                               (40, 75, 5, fern + ferngold, "weit", 1.6)):
        X, Y = keil(rng, d0, d1, dichte)
        wahl = rng.integers(len(protos), size=len(X))
        fleck = rauschen2(X, Y, 9, 2.6)
        if name == "nah":
            wahl = np.where(fleck > 0.68, 5 + wahl % 2, np.where(fleck < 0.4, wahl % 3, 3 + wahl % 2))
        else:
            wahl = np.where(fleck > 0.6, 2, wahl % 2)
        verteile(protos, X, Y, hoehe(X, Y) * rng.uniform(0.75, 1.2, len(X)) * gr, name, wahl)
    # Rispen in lockeren Flecken
    X, Y = keil(rng, 4.5, 34, 7)
    m = rauschen2(X, Y, 12, 2.2) > 0.62
    m &= np.hypot(X - 2.65, Y - 2.4) > 1.2
    verteile(rispen, X[m], Y[m], rng.uniform(0.65, 1.1, m.sum()), "rispen")

    # Blumen in Gruppen
    mats = [g.laub("bstiel", (0.05, 0.11, 0.01), (0.22, 0.36, 0.02), (0.3, 0.4, 0.03), 0.04, 0.04),
            g.laub("weiss", (0.75, 0.76, 0.70), (0.85, 0.82, 0.66), (0.90, 0.85, 0.72), 0.22, 0.03),
            g.laub("gelb", (0.80, 0.52, 0.01), (0.95, 0.66, 0.02), (1.0, 0.75, 0.03), 0.22, 0.09),
            g.laub("rot", (0.30, 0.004, 0.002), (0.60, 0.008, 0.002), (0.75, 0.030, 0.003), 0.24, 0.02),
            g.laub("violett", (0.24, 0.028, 0.27), (0.55, 0.09, 0.55), (0.65, 0.14, 0.50), 0.2, 0.03),
            g.matt("dunkel", (0.01, 0.008, 0.006), (0.03, 0.02, 0.012), 200.0)]
    arten = ("margerite", "hahnenfuss", "mohn", "flockenblume")
    protos = {a: [blume(a, 70 + i * 2 + j, mats) for j in range(2)] for i, a in enumerate(arten)}
    orte = {a: [] for a in arten}
    cx, cy = keil(rng, 5.0, 36, 0.15, -28, 28)
    for x, y in zip(cx, cy):
        a = arten[rng.choice(4, p=(0.34, 0.34, 0.14, 0.18))]
        for _ in range(rng.integers(4, 22)):
            orte[a].append((x + rng.normal(0, 0.32), y + rng.normal(0, 0.45)))
    # gesetzte Gruppen im Vordergrund und am Stamm
    for a, X_, d_, n in (("margerite", -2.1, 7.6, 16), ("mohn", -1.45, 7.9, 6), ("flockenblume", -2.55, 6.6, 7),
                         ("hahnenfuss", 0.4, 8.2, 18), ("margerite", 2.4, 7.4, 9), ("flockenblume", 2.75, 8.3, 8),
                         ("mohn", -3.3, 10.5, 9), ("margerite", -0.6, 11.5, 14), ("hahnenfuss", 3.6, 12.0, 14)):
        for _ in range(n):
            orte[a].append((X_ + rng.normal(0, 0.22), YC + d_ + rng.normal(0, 0.3)))
    for a, liste in orte.items():
        P = np.array(liste)
        P = P[np.hypot(P[:, 0] - 2.65, P[:, 1] - 2.4) > 0.8]
        verteile(protos[a], P[:, 0], P[:, 1], rng.uniform(1.0, 1.4, len(P)), a)
    # unscharfer Vordergrund: hohe Rispen und Halme an den unteren Ecken
    for name, protos_, punkte, mass in (
            ("vorn_r", rispen, ((-1.75, 4.9), (-1.55, 5.3), (-2.05, 5.6), (1.95, 5.2), (2.2, 5.7), (1.7, 6.3), (-0.95, 6.1)), 1.15),
            ("vorn_h", mittel + goldene, ((-1.65, 5.0), (-1.3, 5.5), (-2.2, 5.9), (1.75, 5.0), (2.3, 6.0), (0.7, 6.0), (-0.3, 6.4), (1.2, 6.7)), 1.7)):
        P = np.array(punkte)
        verteile(protos_, P[:, 0], P[:, 1] + YC, np.full(len(P), mass), name)
    # Fallaub am Stamm
    laubmat = g.laub("fallaub", (0.22, 0.09, 0.015), (0.55, 0.24, 0.02), (0.65, 0.38, 0.03), 0.03, 0.08)
    import baum
    v, f = baum.kleines_blatt(rng)
    bl = g.Bau()
    bl.dazu(v * 0.07, f, 0, 0.3)
    w, r = rng.uniform(0, 6.283, 1400), 0.3 + rng.random(1400) ** 1.4 * 2.2
    X, Y = 2.65 + r * np.cos(w), 2.4 + r * np.sin(w)
    P = np.stack((X, Y, boden_z(X, Y) + 0.012 + rng.random(1400) * 0.02), axis=1)
    g.streuen("fallaub", g.vorbild("fallblatt", bl.netz("fallblatt", [laubmat], False)), P,
              drehungen(rng, 1400, 0.4), rng.uniform(0.7, 1.2, 1400))


# ------------------------------------------------------------- Ferne

def fernbaum(seed, mat, nadel):
    """einfacher, aber gegliederter Baum, 1 m hoch"""
    rng = np.random.default_rng(seed)
    b = g.Bau()
    v, f = g.rohr(((0, 0, -0.05), (0, 0, 0.35)), (0.028, 0.016), 5)
    b.dazu(v, f, 0, 0.0)
    if nadel:
        n = 1300
        h = 1 - np.sqrt(rng.random(n))
        a = rng.uniform(0, 6.283, n)
        etage = np.round(h * 11) / 11 + rng.normal(0, 0.012, n)
        r = 0.21 * (1 - etage * 0.95) * rng.uniform(0.35, 1.0, n) + 0.01
        P = np.stack((r * np.cos(a), r * np.sin(a), 0.1 + etage * 0.9 - r * 0.25), axis=1)
        gr = 0.042
    else:
        zentren = [(np.array((0, 0, 0.66)), 0.27)]
        for _ in range(9):
            d = g.norm(rng.normal(size=3))
            zentren.append((np.array((0, 0, 0.62)) + d * (0.23, 0.23, 0.27), rng.uniform(0.11, 0.18)))
        P = []
        for c, r in zentren:
            d = rng.normal(size=(int(5200 * r * r) + 30, 3))
            d /= np.linalg.norm(d, axis=1)[:, None]
            P.append(c + d * r * rng.uniform(0.75, 1.05, (len(d), 1)))
        P = np.concatenate(P)
        gr = 0.03
    for p in P:
        a, c = g.norm(rng.normal(size=3)), rng.normal(size=3)
        c = g.norm(np.cross(a, c))
        b.dazu([p + a * gr, p + c * gr * 0.6, p - a * gr, p - c * gr * 0.6], [[0, 1, 2, 3]], 0, rng.random())
    return g.vorbild(f"fernbaum{seed}", b.netz("fernbaum", [mat], False))


def ferne(seed=31):
    rng = np.random.default_rng(seed)
    wald = g.laub("wald", (0.030, 0.075, 0.016), (0.16, 0.26, 0.018), (0.36, 0.33, 0.025), 0.03, 0.02)
    tanne = g.laub("tanne", (0.012, 0.040, 0.022), (0.05, 0.11, 0.028), (0.12, 0.17, 0.030), 0.02, 0.02)

    def hang_bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        farbe = n.rampe(n.rauschen(pos, 0.022, 4.0), [(0.36, (0.028, 0.065, 0.018)), (0.48, (0.075, 0.135, 0.020)), (0.55, (0.19, 0.21, 0.040)), (0.66, (0.36, 0.27, 0.060))])
        farbe = n.misch(farbe, n.rampe(n.rauschen(pos, 0.35, 4.0), [(0.3, (0.65, 0.65, 0.65)), (0.7, (1.3, 1.3, 1.3))]), 1.0, "MULTIPLY")
        return n("ShaderNodeBsdfDiffuse", {0: farbe}).outputs[0]
    hang = g.material("hang", hang_bauen)
    laubb = [fernbaum(80 + i, wald, False) for i in range(3)]
    nadelb = [fernbaum(85 + i, tanne, True) for i in range(2)]

    def baeume(P, hoehen, nadel):
        alle = laubb + nadelb
        k = np.where(nadel, 3 + rng.integers(2, size=len(P)), rng.integers(3, size=len(P)))
        dreh = drehungen(rng, len(P), 0.03)
        for i, proto in enumerate(alle):
            m = k == i
            g.streuen(f"wald{seed}_{i}_{len(bpy.data.objects)}", proto, P[m], dreh[m], hoehen[m])

    # (Abstand, Kammhoehe links, rechts in Grad, Welligkeit in Grad, Waldschwelle, Baumhoehe, Anzahl)
    for k, (ab, el, er, wel, schwelle, bh, anzahl) in enumerate((
            (105, -0.9, -0.6, 0.8, 0.60, 6.5, 1500), (210, 1.0, 0.4, 1.3, 0.52, 9.0, 4200),
            (460, 2.6, 1.7, 1.6, 0.50, 13.0, 7000), (1050, 3.9, 3.0, 1.9, 0.47, 20.0, 9000))):
        xs = np.linspace(-ab * 0.85, ab * 0.85, 360)
        u = xs / ab
        elev = np.interp(u, (-0.6, -0.2, 0.1, 0.6), (el, el * 0.55, er, er * 1.2))
        elev = elev + wel * ((rauschen2(xs, xs * 0, 40 + k, ab * 0.17) - 0.5) * 1.7 + (rauschen2(xs, xs * 0, 50 + k, ab * 0.05) - 0.5) * 0.45)
        kamm = g.C[2] + ab * np.tan(np.radians(elev))
        tiefe = np.linspace(0, 1, 40)
        fuss = -9.0 - ab * 0.02
        T, X = np.meshgrid(tiefe, xs, indexing="ij")
        Y = YC + ab - T * ab * 0.36
        form = (1 - T) ** 1.6
        Z = fuss + (kamm[None, :] - fuss) * form + (rauschen2(X, Y, 60 + k, ab * 0.07) - 0.5) * ab * 0.018 * np.sin(np.pi * T)
        hinten = np.stack((xs, np.full_like(xs, YC + ab * 1.06), kamm - ab * 0.04), axis=1)[None]
        gitternetz(f"huegel{k}", np.concatenate((hinten, np.stack((X, Y, Z), axis=-1))), hang)

        def flaechenpunkte(n):
            i = rng.integers(0, 359, n)
            f = rng.random(n)
            t = rng.random(n) ** 1.8 * 0.6
            x = xs[i] * (1 - f) + xs[i + 1] * f
            y = YC + ab - t * ab * 0.36
            z = fuss + (np.interp(x, xs, kamm) - fuss) * (1 - t) ** 1.6 + (rauschen2(x, y, 60 + k, ab * 0.07) - 0.5) * ab * 0.018 * np.sin(np.pi * t)
            return np.stack((x, y, z), axis=1), t

        P, t = flaechenpunkte(anzahl * 3)
        fleck = rauschen2(P[:, 0], P[:, 1], 70 + k, ab * 0.09)
        m = fleck + 0.06 * (t < 0.03) > schwelle
        P = P[m][:anzahl]
        nadel = rauschen2(P[:, 0], P[:, 1], 90 + k, ab * 0.07) > 0.55
        h = bh * rng.uniform(0.6, 1.25, len(P)) * np.where(nadel, 1.15, 1.0)
        P[:, 2] -= h * 0.08
        baeume(P, h, nadel)

    # einzelne Baeume und Buesche in der Senke
    stellen = np.array(((-21, 52, 3.4), (-19.3, 53, 2.2), (-8, 74, 4.5), (-32, 68, 7.0), (-30, 70, 8.0), (-35, 73, 6.0),
                        (13, 62, 5.0), (17, 64, 6.5), (21, 60, 5.5), (27, 66, 7.0), (31, 63, 6.0), (-14, 90, 5.0), (-11.5, 91, 3.5)))
    for x, y, h in stellen:
        z = boden_z(x, y + YC)
        baeume(np.array(((x, y + YC, float(z) - 0.2),)), np.array((h,)), np.array((False,)))
        busch = np.stack((x + rng.normal(0, h * 0.5, 7), y + YC + rng.normal(0, 1.5, 7)), axis=1)
        P = np.column_stack((busch, boden_z(busch[:, 0], busch[:, 1]) - 0.5))
        baeume(P, rng.uniform(0.9, 1.8, 7), np.zeros(7, bool))


# ------------------------------------------------------------- Himmel und Licht

def himmel():
    welt = bpy.data.worlds.new("himmel")
    bpy.context.scene.world = welt
    n = g.Knoten(welt)
    richt = n("ShaderNodeTexCoord").outputs["Generated"]
    teile = n("ShaderNodeSeparateXYZ", {0: richt}).outputs
    hoch = teile["Z"]
    cos = n("ShaderNodeVectorMath", {0: richt, 1: tuple(g.SONNE)}, operation="DOT_PRODUCT").outputs["Value"]
    cos = n.mathe("MAXIMUM", cos, 0.0)
    farbe = n.rampe(n.mathe("MAXIMUM", hoch, 0.0),
                    [(0.0, (0.52, 0.58, 0.68)), (0.045, (0.74, 0.62, 0.50)), (0.12, (0.42, 0.56, 0.72)), (0.24, (0.17, 0.37, 0.70)), (0.7, (0.06, 0.17, 0.46))])
    weit = n.mathe("POWER", cos, 22.0)
    farbe = n.misch(farbe, (1.30, 0.72, 0.22), n.mathe("MULTIPLY", weit, 0.95))
    eng = n.mathe("POWER", cos, 160.0)
    farbe = n.misch(farbe, (2.4, 1.5, 0.55), eng, "ADD")
    # duenne Schleierwolken, waagrecht gezogen, von unten golden
    flach = n("ShaderNodeVectorMath", {0: richt, 1: (1.6, 1.6, 11.0)}, operation="MULTIPLY").outputs[0]
    w = n.rauschen(flach, 2.6, 9.0)
    w.node.inputs["Roughness"].default_value = 0.68
    w.node.inputs["Distortion"].default_value = 0.6
    menge = n.rampe(w, [(0.47, (0, 0, 0)), (0.72, (1, 1, 1))])
    menge = n.mathe("MULTIPLY", menge, n.rampe(n.mathe("MAXIMUM", hoch, 0.0), [(0.04, (0, 0, 0)), (0.13, (1, 1, 1)), (0.55, (0.3, 0.3, 0.3))]))
    wolke = n.misch((0.90, 0.74, 0.68), (1.55, 1.05, 0.55), n.mathe("POWER", cos, 3.0))
    farbe = n.misch(farbe, wolke, menge)
    strahl = n("ShaderNodeLightPath").outputs["Is Camera Ray"]
    staerke = n.mathe("ADD", 0.55, n.mathe("MULTIPLY", strahl, 0.45))
    hg = n("ShaderNodeBackground", {0: farbe, 1: staerke}).outputs[0]
    n("ShaderNodeOutputWorld", {0: hg})


def sonne(name, richtung, staerke, farbe, winkel):
    l = bpy.data.lights.new(name, "SUN")
    l.energy, l.color, l.angle = staerke, farbe, math.radians(winkel)
    ob = g.objekt(name, l)
    from mathutils import Vector
    ob.rotation_euler = Vector([float(c) for c in richtung]).to_track_quat("Z", "Y").to_euler()


def licht():
    sonne("sonne", g.SONNE, 12.5, (1.0, 0.66, 0.30), 1.2)
    # weiches Aufhelllicht von vorn links, damit Stamm und Wiese Form behalten
    sonne("aufhellung", g.norm(np.array((-0.55, -0.62, 0.55))), 0.38, (0.72, 0.83, 1.0), 25)


def pollen(seed=41):
    """schwebende Pollen und Staeubchen im Gegenlicht"""
    rng = np.random.default_rng(seed)
    mat = g.leuchten("pollen", (1.0, 0.80, 0.38), 2.6)
    v = np.array(((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)), float)
    f = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]
    pm = g.vorbild("pollenkorn", g.netz("pollenkorn", v, f, [mat]))

    def setze(name, P, r):
        g.streuen(name, pm, P, drehungen(rng, len(P)), r)

    # ueber der Wiese
    n = 420
    d = rng.uniform(5.5, 17, n)
    P = np.stack((rng.uniform(-0.42, 0.25, n) * d, YC + d, 0.25 + rng.random(n) ** 1.6 * 2.6), axis=1)
    setze("pollen_weit", P, rng.uniform(0.0025, 0.007, n))
    # hinter dem Heldenzweig, als weiche Lichtpunkte in den nahen Ausschnitten
    n = 70
    Z = rng.uniform(0.35, 2.6, n)
    P = g.welt(rng.uniform(-0.55, 0.55, n), rng.uniform(-0.35, 0.35, n), Z)
    setze("pollen_nah", P, rng.uniform(0.0005, 0.0017, n))
    n = 26
    P = g.welt(rng.uniform(-0.07, 0.07, n), rng.uniform(-0.045, 0.045, n), rng.uniform(0.18, 0.8, n))
    setze("pollen_blatt", P, rng.uniform(0.00018, 0.00045, n))
