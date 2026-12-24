"""Die Rotbuche: Stamm, Aeste, Kronenballen aus Zweigfaechern mit etwa 150 000 Blaettern."""
import math
import numpy as np
import gemeinsam as g

FUSS = np.array((2.65, 2.4, 0.0))
KRONE = np.array((2.55, 2.5, 3.72))
RADIEN = np.array((3.25, 2.6, 2.15))


def frei(p, r=0.0):
    """haelt den Blick auf den Heldenzweig frei"""
    X, Y, Z = g.bild(p)
    if Z < 0.25 and -0.55 - r < X < 0.62 + r and -0.36 - r < Y < 0.42 + r:
        return False
    if Z < 1.05 and abs(X) < 0.34 + r and -0.24 - r < Y < 0.22 + r:
        return False
    # zwei Luecken in der Krone dahinter, durch die der Himmel leuchtet
    for fx, fy, fr in ((-0.20, 0.17, 0.11), (0.30, 0.30, 0.07), (-0.055, -0.008, 0.052), (0.075, 0.040, 0.028)):
        if Z > 0.3 and math.hypot(X - fx * (1 + Z / g.D), Y - fy * (1 + Z / g.D)) < fr:
            return False
    # Himmelsluecken in der Kronenmitte (Bildkoordinaten bei K)
    for fx, fy, fr in ((1.15, 1.45, 0.17), (2.05, 0.95, 0.13), (1.75, 2.05, 0.15), (3.05, 1.55, 0.15), (2.7, 0.55, 0.11), (0.75, 0.9, 0.12)):
        if Z > 0.6 and r < 0.3 and math.hypot(X - fx, Y - fy) < fr:
            return False
    return not (np.linalg.norm(np.asarray(p) - g.C) < 11.0)


# ------------------------------------------------------------- Zweigfaecher

def kleines_blatt(rng):
    """Blattnetz: Spitze entlang +x, gefaltet entlang der Rippe, leicht gewellt"""
    s = (1 - np.cos(np.linspace(0, math.pi, 21))) / 2 * 0.5 + np.linspace(0, 1, 21) * 0.5
    b = 0.35 * np.sin(math.pi * s ** 0.88) ** 0.78 * (1 - 0.18 * np.clip((s - 0.75) / 0.25, 0, 1)) * rng.uniform(0.9, 1.1)
    b *= 1 + 0.028 * np.cos(s * 6.283 * 6.5)      # leicht gewellter Rand
    b[0], b[-1] = 0.012, 0.0
    falt, welle = rng.uniform(0.12, 0.45), rng.uniform(0.015, 0.04)
    phase = rng.uniform(0, 6)
    v = []
    for i, (si, bi) in enumerate(zip(s, b)):
        z = -0.10 * si * si
        rz = bi * falt + welle * math.sin(si * 14.0 + phase)
        v += [(si, bi, z + rz), (si, 0, z), (si, -bi, z + rz * 0.92)]
    f = []
    for i in range(len(s) - 1):
        a = i * 3
        f += [[a, a + 3, a + 4, a + 1], [a + 1, a + 4, a + 5, a + 2]]
    return np.array(v), f


def faecher(seed, blatt_mat, holz_mat, holz=True):
    """ein flacher, leicht haengender Zweig entlang +x mit wechselstaendigen Blaettern"""
    rng = np.random.default_rng(seed)
    formen = [kleines_blatt(rng) for _ in range(5)]
    b = g.Bau()

    def ast(start, winkel, lang, knoten, dicke):
        richt = np.array((math.cos(winkel), math.sin(winkel), 0.0))
        quer = np.array((-richt[1], richt[0], 0.0))
        p = [start]
        for i in range(1, knoten + 1):
            t = i / knoten
            zick = quer * (0.011 if i % 2 else -0.011)
            p.append(start + richt * lang * t + zick + np.array((0, 0, -0.09 * t * t * lang / 0.3)))
        p = np.array(p)
        if holz:
            v, f = g.rohr(p, np.linspace(dicke, dicke * 0.3, len(p)), 4, False)
            b.dazu(v, f, 1)
        for i in range(1, len(p)):
            seite = 1 if i % 2 else -1
            blatt_an(p[i], winkel + seite * rng.uniform(0.65, 1.15), rng.uniform(0.062, 0.092), seite)
        blatt_an(p[-1], winkel + rng.uniform(-0.3, 0.3), rng.uniform(0.055, 0.08), 1)
        return p

    def blatt_an(ort, winkel, lang, seite):
        v, f = formen[rng.integers(5)]
        nick, roll = rng.normal(0.16, 0.22), rng.normal(0, 0.32)
        cw, sw, cn, sn, cr, sr = (math.cos(winkel), math.sin(winkel), math.cos(nick), math.sin(nick),
                                  math.cos(roll), math.sin(roll))
        Mz = np.array(((cw, -sw, 0), (sw, cw, 0), (0, 0, 1)))
        My = np.array(((cn, 0, sn), (0, 1, 0), (-sn, 0, cn)))
        Mx = np.array(((1, 0, 0), (0, cr, -sr), (0, sr, cr)))
        p = (v * lang + (0.008, 0, 0)) @ (Mz @ My @ Mx).T + ort
        lage = np.stack((v[:, 0], np.tile((1.0, 0.0, 1.0), len(v) // 3)), axis=1)
        b.dazu(p, f, 0, rng.random(), lage)

    haupt = ast(np.zeros(3), 0.0, 0.36, 8, 0.0045)
    ast(haupt[2], 0.85, 0.20, 5, 0.0028)
    ast(haupt[3], -0.80, 0.22, 5, 0.0028)
    ast(haupt[5], 0.75, 0.13, 3, 0.002)
    return b.netz("faecher", [blatt_mat, holz_mat])


# ------------------------------------------------------------- Geruest

def geruest(rinde, zweigrinde, blatt_mat, seed=5):
    rng = np.random.default_rng(seed)
    holz = g.Bau()

    def ast(punkte, r0, r1, seiten=10, mat=0, knorrig=0.0):
        n = len(punkte)
        X, Y, Z = g.bild(punkte).T
        if r0 < 0.05 and np.any((np.abs(X) < 0.12) & (np.abs(Y) < 0.08) & (Z > 0.05) & (Z < 3.0)):
            return
        rad = r0 * (r1 / r0) ** (np.linspace(0, 1, n) ** 0.9)
        if knorrig:
            punkte = punkte + rng.normal(0, knorrig, punkte.shape) * np.linspace(0.2, 1, n)[:, None]
        v, f = g.rohr(punkte, rad, seiten)
        holz.dazu(v, f, mat, rng.random())

    # Stamm mit Wurzelanlauf
    n = 26
    z = np.linspace(-0.1, 1.62, n)
    mitte = FUSS + np.stack((0.05 * np.sin(z * 2.1), 0.04 * np.sin(z * 1.3), z), axis=1)
    rad = 0.29 - 0.06 * np.clip(z, 0, 1.6) / 1.6 + 0.22 * np.exp(-np.clip(z, 0, 9) / 0.13)
    seiten = 40
    w = np.linspace(0, 2 * math.pi, seiten, endpoint=False)
    v = []
    for i in range(n):
        rippen = 1 + np.exp(-max(z[i], 0) / 0.22) * 0.28 * np.cos(5 * w + 0.6) + 0.035 * np.sin(3 * w + z[i] * 4) + 0.008 * rng.normal(size=seiten)
        r = rad[i] * rippen
        v.append(mitte[i] + np.stack((r * np.cos(w), r * np.sin(w), np.zeros(seiten)), axis=1))
    f = [[i * seiten + j, i * seiten + (j + 1) % seiten, (i + 1) * seiten + (j + 1) % seiten, (i + 1) * seiten + j]
         for i in range(n - 1) for j in range(seiten)]
    holz.dazu(np.concatenate(v), f, 0)
    for k in range(6):
        a = k * 1.05 + 0.4 + rng.uniform(-0.2, 0.2)
        r = np.array((math.cos(a), math.sin(a), 0.0))
        lang = rng.uniform(0.5, 0.85)
        ast(g.bezier(FUSS + r * 0.2 + (0, 0, 0.3), FUSS + r * 0.45 + (0, 0, 0.06),
                     FUSS + r * (lang + 0.15) * 0.8 + (0, 0, 0.02), FUSS + r * (lang + 0.2) + (0, 0, -0.07), 12), 0.15, 0.012, 12, 0, 0.008)

    # Hauptaeste von der Gabel
    gabel = mitte[-3]
    ziele = [(-1.6, -0.3, 1.45), (-1.1, 1.0, 2.6), (0.15, -0.4, 3.45), (1.2, 0.7, 2.7),
             (2.15, -0.5, 1.5), (0.5, 1.4, 2.0), (-2.15, 0.5, 0.65)]
    gerippe = [mitte[-6:]]
    for i, zi in enumerate(ziele):
        ende = FUSS + np.array((zi[0], zi[1], 1.55 + zi[2]))
        start = gabel + np.array((0, 0, -0.12 * (i % 3)))
        richt = ende - start
        p = g.bezier(start, start + richt * (0.12, 0.12, 0.45) + (0, 0, 0.15),
                     start + richt * (0.55, 0.55, 0.82), ende, 26)
        if i == 0:
            p = g.bezier(start, start + (-0.25, -0.2, 0.9), ende + (0.7, 0.1, -0.1), ende, 26)
        ast(p, 0.135 if i else 0.11, 0.018, 12, 0, 0.018)
        gerippe.append(p[6:])
    gerippe = np.concatenate(gerippe)

    # Kronenballen
    ballen = []
    for zi in gerippe[::9]:
        if frei(zi, 0.5) and zi[2] > 2.25:
            ballen.append((zi + rng.normal(0, 0.12, 3), rng.uniform(0.4, 0.55)))
    versuche = 0
    while len(ballen) < 78 and versuche < 30000:
        versuche += 1
        d = rng.normal(size=3)
        d /= np.linalg.norm(d)
        d[2] = d[2] if d[2] > 0 else d[2] * 0.62      # unten flach: Kuppel
        c = KRONE + d * RADIEN * rng.uniform(0.5, 0.97)
        r = rng.uniform(0.38, 0.68)
        if c[2] - r * 0.6 < 1.72 or not frei(c, r * 0.5):
            continue
        if any(np.linalg.norm(c - c2) < (r + r2) * 0.52 for c2, r2 in ballen):
            continue
        ballen.append((c, r))
    # haengender Saum: tiefe Zweige rund um die Krone
    for a in np.linspace(0, 2 * math.pi, 17)[:-1]:
        c = KRONE + np.array((math.cos(a) * 2.75, math.sin(a) * 2.2, -1.45 + rng.uniform(-0.3, 0.25)))
        if frei(c, 0.35) and c[2] > 1.85:
            ballen.append((c, rng.uniform(0.34, 0.46)))
    # tiefe Zweige hinter dem Heldenzweig fuer die Unschaerfe
    for X, Y, Z, r in ((0.55, 0.06, 1.9, 0.42), (-0.16, 0.42, 2.3, 0.42), (0.12, -0.36, 1.75, 0.34), (0.95, -0.3, 1.0, 0.4)):
        ballen.append((g.welt(X, Y, Z), r))

    vorlagen = [g.vorbild(f"faecher{i}", faecher(100 + i, blatt_mat, zweigrinde)) for i in range(6)]
    orte = [[] for _ in vorlagen]
    drehs = [[] for _ in vorlagen]
    masse = [[] for _ in vorlagen]
    for c, r in ballen:
        # Ast zum Ballen
        unten = gerippe[gerippe[:, 2] < c[2] - 0.15]
        quelle = unten if len(unten) else gerippe
        start = quelle[np.argmin(np.linalg.norm(quelle - c, axis=1))]
        mid = (start + c) / 2 + np.array((0, 0, 0.18)) + rng.normal(0, 0.1, 3)
        p = g.bezier(start, mid, mid, c, 16)
        if all(frei(q) for q in p[4:]):
            ast(p, 0.032, 0.008, 7, 0, 0.012)
        anzahl = int(235 * r * r)
        etagen = c[2] + np.linspace(-0.62, 0.66, 4) * r
        for k in range(anzahl):
            az = rng.uniform(0, 2 * math.pi)
            et = etagen[rng.integers(4)]
            hz = (et - c[2]) / r
            weit = r * math.sqrt(max(0.15, 1 - hz * hz * 0.8)) * rng.uniform(0.15, 1.0) ** 0.6
            richt = np.array((math.cos(az), math.sin(az), 0.0))
            ort = np.array((c[0], c[1], et)) + richt * (weit - 0.16) + (0, 0, rng.normal(0, 0.045) - 0.12 * weit * weit)
            if not frei(ort + richt * 0.18, 0.04):
                continue
            a2 = az + rng.normal(0, 0.45)
            haengt = 0.28 * max(0.0, (KRONE[2] - 0.6 - c[2]) / 1.0)
            eu = (rng.normal(0, 0.2), rng.normal(0.2 + haengt, 0.16), a2)
            i = rng.integers(len(vorlagen))
            orte[i].append(ort); drehs[i].append(eu); masse[i].append(rng.uniform(0.72, 1.12))
            if k % 17 == 0:
                q = g.bezier(c, (c + ort) / 2 + (0, 0, 0.07), (c + ort) / 2 + (0, 0, 0.05), ort, 7)
                if all(frei(x) for x in q[2:]):
                    ast(q, 0.009, 0.0035, 5, 1)
    ohne = [g.vorbild(f"laubwolke{i}", faecher(200 + i, blatt_mat, zweigrinde, False)) for i in range(2)]
    wolke = ([], [], [])
    for X, Y, Z in ((-0.16, 0.035, 0.75), (-0.30, -0.10, 1.5), (0.02, -0.17, 1.1), (-0.05, 0.09, 1.9),
                    (-0.22, -0.02, 2.4), (0.10, -0.075, 0.55), (-0.02, 0.0, 2.9), (-0.42, 0.14, 2.0)):
        for _ in range(4):
            a = rng.uniform(2.6, 3.7)
            wolke[0].append(g.welt(X + rng.normal(0.12, 0.05), Y + rng.normal(0, 0.035), Z + rng.normal(0, 0.12)))
            wolke[1].append((rng.normal(0.5, 0.4), rng.normal(0.2, 0.2), a))
            wolke[2].append(rng.uniform(0.6, 0.95))
    for i, v in enumerate(ohne):
        g.streuen(f"wolke{i}", v, wolke[0][i::2], wolke[1][i::2], wolke[2][i::2])
    for i, v in enumerate(vorlagen):
        g.streuen(f"krone{i}", v, orte[i], drehs[i], masse[i])
    g.objekt("geruest", holz.netz("geruest", [rinde, zweigrinde]))
    return sum(len(o) for o in orte)


def rinde_material():
    """glatte silbergraue Buchenrinde, Flechtenflecken, Moos am Fuss"""
    def bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        eng = n("ShaderNodeVectorMath", {0: pos, 1: (1.0, 1.0, 3.2)}, operation="MULTIPLY").outputs[0]
        farbe = n.rampe(n.rauschen(eng, 4.0, 6.0), [(0.36, (0.22, 0.23, 0.22)), (0.52, (0.40, 0.41, 0.38)), (0.68, (0.56, 0.55, 0.48))])
        flecken = n.rampe(n.rauschen(pos, 7.0, 4.0), [(0.58, (0, 0, 0)), (0.63, (1, 1, 1))])
        farbe = n.misch(farbe, (0.45, 0.48, 0.38), flecken)
        ringe = n.rampe(n.rauschen(n("ShaderNodeVectorMath", {0: pos, 1: (2.0, 2.0, 22.0)}, operation="MULTIPLY").outputs[0], 1.0, 3.0),
                        [(0.3, (0.55, 0.55, 0.55)), (0.5, (1, 1, 1))])
        farbe = n.misch(farbe, ringe, 0.7, "MULTIPLY")
        hoch = n("ShaderNodeSeparateXYZ", {0: pos}).outputs["Z"]
        moos = n.mathe("ADD", n.mathe("MULTIPLY", hoch, -1.7), n.mathe("MULTIPLY", n.rauschen(pos, 9.0, 4.0), 2.2))
        moos = n.mathe("SUBTRACT", moos, 0.55, clamp=True)
        farbe = n.misch(farbe, (0.085, 0.16, 0.018), moos)
        b = n("ShaderNodeBsdfPrincipled", {"Base Color": farbe, "Roughness": 0.72})
        h = n.mathe("ADD", n.rauschen(eng, 14.0, 5.0), n.mathe("MULTIPLY", n.rauschen(pos, 60.0, 3.0), 0.7))
        bump = n("ShaderNodeBump", {"Height": h, "Strength": 0.8, "Distance": 0.012})
        n.t.links.new(bump.outputs[0], b.inputs["Normal"])
        kante = n("ShaderNodeLayerWeight", {"Blend": 0.5}).outputs["Facing"]
        links = n("ShaderNodeVectorMath", {0: n("ShaderNodeNewGeometry").outputs["Normal"], 1: (-0.8, 0.45, 0.4)}, operation="DOT_PRODUCT").outputs["Value"]
        saum = n.mathe("MULTIPLY", n.mathe("POWER", kante, 3.0), n.mathe("MAXIMUM", links, 0.0))
        saum = n.mathe("MULTIPLY", saum, n.mathe("ADD", 0.3, n.rauschen(eng, 14.0)))
        em = n("ShaderNodeEmission", {0: (1.0, 0.62, 0.26, 1), 1: n.mathe("MULTIPLY", saum, 1.6)}).outputs[0]
        return n.summe(b.outputs[0], em)
    return g.material("rinde", bauen)


def zweigrinde_material():
    """rotbraun mit hellen Lentizellen"""
    def bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        farbe = n.rampe(n.rauschen(pos, 180.0, 4.0), [(0.4, (0.13, 0.050, 0.024)), (0.65, (0.34, 0.15, 0.065))])
        punkte = n("ShaderNodeTexVoronoi", {"Vector": pos, "Scale": 620.0}).outputs["Distance"]
        farbe = n.misch(farbe, (0.45, 0.30, 0.17), n.rampe(punkte, [(0.16, (1, 1, 1)), (0.24, (0, 0, 0))]))
        b = n("ShaderNodeBsdfPrincipled", {"Base Color": farbe, "Roughness": 0.42})
        bump = n("ShaderNodeBump", {"Height": n.rauschen(pos, 500.0), "Strength": 0.7, "Distance": 0.0006})
        n.t.links.new(bump.outputs[0], b.inputs["Normal"])
        return b.outputs[0]
    return g.material("zweigrinde", bauen, mit_dunst=False)


def kronenlaub_material():
    """Gegenlicht nach Lage in der Krone: Saum zur Sonne gluehend, innen kuehl und dunkel"""
    def bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        zufall = n("ShaderNodeObjectInfo").outputs["Random"]
        var = n("ShaderNodeAttribute", attribute_name="var").outputs["Fac"]
        mix = n.mathe("FRACT", n.mathe("ADD", zufall, var))

        def vek(op, a, b):
            return n("ShaderNodeVectorMath", {0: a, 1: b}, operation=op)

        q = vek("SUBTRACT", pos, tuple(KRONE)).outputs[0]
        q = vek("MULTIPLY", q, (1 / RADIEN[0], 0.0, 1 / RADIEN[2])).outputs[0]
        rho = vek("LENGTH", q, q).outputs["Value"]
        saum = n.rampe(rho, [(0.34, (0, 0, 0)), (0.98, (1, 1, 1))])
        sonnig = vek("DOT_PRODUCT", vek("NORMALIZE", q, q).outputs[0], (-0.72, 0.0, 0.69)).outputs["Value"]
        sonnig = n.mathe("MULTIPLY_ADD", sonnig, 0.5)
        sonnig.node.inputs[2].default_value = 0.5
        saum = n.mathe("MULTIPLY", saum, n.mathe("ADD", 0.30, n.mathe("POWER", sonnig, 2.0)))
        fleck = n.rampe(n.rauschen(pos, 1.7, 2.0), [(0.50, (0, 0, 0)), (0.68, (1, 1, 1))])
        licht = n.mathe("ADD", saum, n.mathe("MULTIPLY", fleck, 0.40), clamp=True)

        tief = n.misch((0.055, 0.17, 0.050), (0.15, 0.30, 0.045), mix)
        hell = n.misch((0.34, 0.52, 0.030), (0.66, 0.60, 0.050), mix)
        durch = n.misch(tief, hell, licht)
        lagen = n.rampe(n.rauschen(pos, 2.6, 2.0), [(0.36, (0.35, 0.40, 0.45)), (0.62, (1.25, 1.2, 1.1))])
        durch = n.misch(durch, lagen, 1.0, "MULTIPLY")
        auf = n.misch((0.045, 0.105, 0.040), (0.10, 0.17, 0.035), n.mathe("FRACT", n.mathe("MULTIPLY", mix, 7.3)))
        auf = n.misch(auf, lagen, 0.6, "MULTIPLY")
        # hinter dem Heldenzweig ruhiger und dunkler, damit er sich abhebt
        a = vek("SUBTRACT", pos, tuple(g.K)).outputs[0]
        a = vek("LENGTH", vek("MULTIPLY", a, (1.0, 0.16, 1.45)).outputs[0], (0, 0, 0)).outputs["Value"]
        ruhe = n.rampe(a, [(0.22, (0.55, 0.62, 0.62)), (0.85, (1, 1, 1))])
        durch = n.misch(durch, ruhe, 1.0, "MULTIPLY")
        laengs = n("ShaderNodeAttribute", attribute_name="laengs").outputs["Fac"]
        quer = n("ShaderNodeAttribute", attribute_name="quer").outputs["Fac"]
        rippe = n.rampe(quer, [(0.03, (1, 1, 1)), (0.12, (0, 0, 0))])
        ader = n.mathe("FRACT", n.mathe("MULTIPLY", n.mathe("SUBTRACT", laengs, n.mathe("MULTIPLY", quer, 0.22)), 7.0))
        ader = n.rampe(ader, [(0.0, (1, 1, 1)), (0.14, (0, 0, 0)), (0.86, (0, 0, 0)), (1.0, (1, 1, 1))])
        zeichnung = n.misch((0.90, 0.90, 0.90), (1.45, 1.35, 1.25), n.misch(ader, rippe, 1.0, "ADD"))
        zeichnung = n.misch(zeichnung, n.rampe(n.rauschen(pos, 45.0, 2.0), [(0.35, (0.75, 0.75, 0.75)), (0.65, (1.2, 1.2, 1.2))]), 1.0, "MULTIPLY")
        durch = n.misch(durch, zeichnung, 1.0, "MULTIPLY")
        d = n("ShaderNodeBsdfDiffuse", {0: auf}).outputs[0]
        t = n("ShaderNodeBsdfTranslucent", {0: durch}).outputs[0]
        glut = n.mathe("MULTIPLY", n.mathe("POWER", licht, 1.6), n.mathe("MULTIPLY", n.mathe("POWER", mix, 1.5), 2.3))
        em = n("ShaderNodeEmission", {0: durch, 1: n.mathe("ADD", glut, 0.13)}).outputs[0]
        s = n.summe(n.summe(d, t), em)
        gl = n("ShaderNodeBsdfGlossy", {0: (0.75, 0.86, 0.9, 1), "Roughness": 0.34}).outputs[0]
        return n.blende(s, gl, 0.07)
    return g.material("krone", bauen)
