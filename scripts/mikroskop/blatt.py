"""Heldenblatt und Heldenzweig: gemalte Texturen, Netz, Adern, Haerchen, Knospen."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Vector
import gemeinsam as g

L = 41.0          # Spreitenlaenge in mm
HB = 14.6         # halbe Breite in mm
STEIG = 0.92      # Seitenader: s = s_i + STEIG * |w|
ABST = 4.65       # Abstand der sieben Aderpaare
W_TEX = 34.0      # Breite der Textur in mm
NEIG = -14.0      # Neigung der Mittelrippe im Bild (Grad), Spitze nach links unten


def adern_start(seite):
    return 1.6 + ABST * np.arange(7) + (0.9 if seite > 0 else 0.0)


def bogen(s):
    """leichte Kruemmung der Mittelrippe, in der Blattmitte ohne Versatz und Steigung"""
    return 2.6 * ((s - L / 2) / L) ** 2 * (1 + 0.4 * (s / L - 0.5))


def halb_glatt(s, seite):
    t = np.clip(s / L, 0, 1)
    h = np.sin(np.pi * t ** 0.84) ** 0.74
    h = h * (1 - 0.22 * np.clip((t - 0.84) / 0.16, 0, 1) * np.clip((1 - t) / 0.05, 0, 1))
    return HB * h * (1.0 if seite > 0 else 0.96)


def halb(s, seite):
    """Rand: an jedem Aderende ein Zahn, dazwischen leicht gewellt"""
    h = halb_glatt(s, seite)
    q = s - STEIG * h
    phase = (q - adern_start(seite)[0]) / ABST
    f = phase - np.floor(phase)
    zahn = np.exp(-((f - np.round(f)) / 0.09) ** 2)
    welle = 0.42 * np.cos(2 * np.pi * phase) + 0.20 * zahn + 0.05 * np.abs(((s * 1.25) % 1) - 0.5)
    return h + welle * np.clip(h / 6, 0, 1)


def flaeche(s, w):
    """Tiefe des Blattes (mm, + = vom Betrachter weg)"""
    s, w = np.broadcast_arrays(s, w)
    seite = np.where(w >= 0, 1, -1)
    aw = np.abs(w)
    rand = aw / np.maximum(halb_glatt(s, 1), 1.0)
    q = s - STEIG * aw
    phase = (q - np.where(seite > 0, adern_start(1)[0], adern_start(-1)[0])) / ABST
    falte = -1.15 * np.abs(np.sin(np.pi * phase)) ** 0.7 * np.clip(aw / 3.5, 0, 1) * np.clip(1.3 - rand, 0, 1)
    knick = 0.13 * aw + 0.5 * np.exp(-(aw / 0.9) ** 2)
    wellen = 0.55 * np.sin(s * 0.62 + seite * 1.7) * rand ** 2
    neig = (s - L / 2) * 0.09 + 2.2 * np.clip(s / L - 0.8, 0, 1) ** 2 * 10
    return falte + knick + wellen + neig


# ------------------------------------------------------------- Textur

def rausch(h, b, zelle, rng):
    """weiches Wertrauschen, zelle in Pixeln"""
    ny, nx = int(h / zelle) + 3, int(b / zelle) + 3
    gitter = rng.random((ny, nx)).astype(np.float32)
    y = np.arange(h, dtype=np.float32) / zelle
    x = np.arange(b, dtype=np.float32) / zelle
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = y - yi, x - xi
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = gitter[yi][:, xi] * (1 - fx) + gitter[yi][:, xi + 1] * fx
    c = gitter[yi + 1][:, xi] * (1 - fx) + gitter[yi + 1][:, xi + 1] * fx
    return a * (1 - fy)[:, None] + c * fy[:, None]


def voronoi(S, W, zelle, rng):
    """Abstand zur Zellgrenze (mm) und Zufallswert je Zelle"""
    gx, gy = W / zelle, S / zelle
    ix, iy = np.floor(gx).astype(np.int32), np.floor(gy).astype(np.int32)
    n = 512
    jx, jy, wert = (rng.random((n, n)).astype(np.float32) for _ in range(3))
    d1 = np.full(S.shape, 9.0, np.float32)
    d2 = d1.copy()
    zv = np.zeros(S.shape, np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx, cy = (ix + dx) % n, (iy + dy) % n
            d = np.hypot(ix + dx + 0.1 + 0.8 * jx[cy, cx] - gx, iy + dy + 0.1 + 0.8 * jy[cy, cx] - gy).astype(np.float32)
            naeher = d < d1
            d2 = np.where(naeher, d1, np.minimum(d2, d))
            zv = np.where(naeher, wert[cy, cx], zv)
            d1 = np.where(naeher, d, d1)
    return (d2 - d1) * zelle * 0.5, zv


def weich(x, breite, px):
    """1 auf der Linie (Abstand x), weicher Uebergang"""
    return np.clip((breite - x) / (px * 1.5 + breite * 0.55) + 0.5, 0, 1)


def male(seed=7, H=3072, B=2440):
    rng = np.random.default_rng(seed)
    px = L / H
    s = (np.arange(H, dtype=np.float32) + 0.5) / H * L
    w = (np.arange(B, dtype=np.float32) + 0.5) / B * W_TEX - W_TEX / 2
    S, Wm = np.meshgrid(s, w, indexing="ij")
    r1 = rausch(H, B, 1.6 / px, rng)
    r2 = rausch(H, B, 0.45 / px, rng)
    r3 = rausch(H, B, 0.09 / px, rng)
    W = Wm - bogen(S) + (r1 - 0.5) * 0.12
    aw = np.abs(W)
    hw = np.maximum(halb_glatt(S, 1), 0.6)
    # Rippe
    br = 0.55 - 0.52 * np.clip(S / L, 0, 1) ** 0.85
    rippe = weich(aw, br, px)
    seiten = np.zeros_like(S)
    hof = np.zeros_like(S)
    leiter = np.zeros_like(S)
    norm_ = math.hypot(1, STEIG)
    q = S - STEIG * aw + (r1 - 0.5) * 0.25
    laengs = (STEIG * S + aw) / norm_
    for seite in (1, -1):
        haelfte = (W >= 0) if seite > 0 else (W < 0)
        starts = adern_start(seite)
        for s0 in starts:
            d = np.abs(q - s0) / norm_
            breite = 0.20 * np.clip(1 - 0.72 * aw / hw, 0.2, 1)
            start = (S >= s0 - 0.2) & haelfte
            seiten = np.maximum(seiten, weich(d, breite, px) * start)
            hof = np.maximum(hof, np.exp(-((d - breite - 0.28) / 0.22) ** 2) * start * np.where(q > s0, 1.0, 0.45))
        # Leiteradern quer zwischen den Seitenadern
        band = np.clip(np.floor((q - starts[0]) / ABST).astype(np.int32) + 1, 0, 9)
        phase = rng.random(10).astype(np.float32)[band]
        p = laengs / 1.35 + phase + (r2 - 0.5) * 0.18 + (r1 - 0.5) * 0.28
        d = np.abs(p - np.round(p)) * 1.35
        leiter = np.maximum(leiter, weich(d, 0.062 + 0.025 * r2, px) * haelfte)
    d_netz, zell = voronoi(S + (r2 - 0.5) * 0.18, W + (r3 - 0.5) * 0.05, 0.46, rng)
    netz = weich(d_netz, 0.016, px)
    d_fein, zell2 = voronoi(S, W, 0.11, rng)
    korn = weich(d_fein, 0.006, px)

    def mix(a, b, f):
        f = f[..., None]
        return a * (1 - f) + np.asarray(b, np.float32) * f

    basis = np.empty((H, B, 3), np.float32)
    basis[:] = (0.175, 0.43, 0.016)
    basis = mix(basis, (0.33, 0.57, 0.022), np.clip((r1 - 0.45) * 2.2, 0, 1))
    basis = mix(basis, (0.11, 0.33, 0.014), np.clip((0.5 - r2) * 1.6, 0, 1))
    basis = mix(basis, (0.30, 0.56, 0.04), np.clip((zell - 0.45) * 1.3, 0, 1))
    basis *= (0.86 + 0.28 * zell2 + 0.10 * (r3 - 0.5))[..., None]
    basis *= (1 - 0.10 * korn)[..., None]
    basis *= (1 - 0.34 * hof)[..., None]
    r0 = rausch(H, B, 7.0 / px, rng)
    basis = mix(basis, (0.50, 0.55, 0.015), np.clip((r0 - 0.5) * 1.8 + 0.5 * (S / L - 0.6), 0, 0.8))
    basis = mix(basis, (0.06, 0.22, 0.016), np.clip((0.46 - r0) * 2.2 + 0.25 * (0.3 - S / L), 0, 0.75))
    farbe = mix(basis, (0.46, 0.68, 0.09), netz * 0.62)
    farbe = mix(farbe, (0.56, 0.74, 0.13), leiter * 0.8)
    farbe = mix(farbe, (0.64, 0.80, 0.17), seiten * (0.55 + 0.35 * r2))
    spitz = np.clip(S / L, 0, 1)[..., None]
    rippenton = np.array((0.74, 0.82, 0.25), np.float32) * (1 - spitz) + np.array((0.42, 0.70, 0.09), np.float32) * spitz
    farbe = farbe * (1 - rippe[..., None]) + rippenton * rippe[..., None]
    farbe = mix(farbe, (0.52, 0.66, 0.15), weich(aw, br * 0.28, px) * 0.6)
    # Randsaum: etwas heller und gelblich
    rand = np.clip((aw / hw - 0.9) / 0.1, 0, 1)
    farbe = mix(farbe, (0.50, 0.58, 0.04), rand * 0.6)
    faltung = np.zeros_like(S)
    for seite in (1, -1):
        f = (q - adern_start(seite)[0]) / ABST
        f = f - np.floor(f)
        ton = np.interp(f, (0, 0.08, 0.3, 0.75, 0.93, 1), (0.95, 0.77, 0.90, 1.17, 1.10, 0.95))
        faltung = np.where((W >= 0) == (seite > 0), ton, faltung)
    staerke = np.clip(aw / 2.0, 0, 1) * np.clip((1.08 - aw / hw) / 0.25, 0, 1)
    farbe *= (1 + (faltung - 1) * staerke)[..., None]
    adern = np.maximum.reduce([rippe, seiten, leiter * 0.6, netz * 0.35])
    hoehe = (0.55 - 0.5 * adern + 0.16 * np.clip(d_netz / 0.12, 0, 1) + 0.05 * zell2 + 0.05 * r3).astype(np.float32)
    return farbe, hoehe


def bild_aus(name, feld):
    H, B = feld.shape[:2]
    img = bpy.data.images.new(name, B, H, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    rgba = np.ones((H, B, 4), np.float32)
    rgba[..., :3] = feld if feld.ndim == 3 else feld[..., None]
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


def blatt_material(name, farbe, hoehe, glimm, ton=(1, 1, 1)):
    def bauen(n):
        tc = n("ShaderNodeTexCoord").outputs["UV"]
        f = n("ShaderNodeTexImage", {0: tc}, image=farbe, extension="EXTEND").outputs[0]
        f = n.misch(f, ton, 1.0, "MULTIPLY")
        h = n("ShaderNodeTexImage", {0: tc}, image=hoehe, extension="EXTEND").outputs[0]
        bump = n("ShaderNodeBump", {"Height": h, "Strength": 1.0, "Distance": 0.00022})
        nrm = bump.outputs[0]
        auf = n.misch(f, (0.20, 0.34, 0.30), 1.0, "MULTIPLY")
        d = n("ShaderNodeBsdfDiffuse", {"Color": auf, "Normal": nrm}).outputs[0]
        durch = n.misch(f, (0.62, 0.62, 0.62), 1.0, "MULTIPLY")
        t = n("ShaderNodeBsdfTranslucent", {"Color": durch, "Normal": nrm}).outputs[0]
        # Eigenleuchten mit Relief: die Falten bleiben sichtbar
        schein = n("ShaderNodeVectorMath", {0: nrm, 1: (-0.72, -0.45, 0.52)}, operation="DOT_PRODUCT").outputs["Value"]
        staerke = n.mathe("MULTIPLY_ADD", n.mathe("MAXIMUM", schein, 0.0), glimm * 1.3)
        staerke.node.inputs[2].default_value = glimm * 0.25
        em = n("ShaderNodeEmission", {0: f, 1: staerke}).outputs[0]
        s = n.summe(n.summe(d, t), em)
        gl = n("ShaderNodeBsdfGlossy", {"Color": (0.8, 0.9, 0.85, 1), "Roughness": 0.36, "Normal": nrm}).outputs[0]
        return n.blende(s, gl, 0.035)
    return g.material(name, bauen, mit_dunst=False)


# ------------------------------------------------------------- Netz

def lokal(s, w):
    """(s, w) in mm -> Objektkoordinaten in m: x quer, y laengs (Spitze nach -y), z zum Betrachter"""
    s, w = np.broadcast_arrays(np.asarray(s, float), np.asarray(w, float))
    return np.stack((w + bogen(s), -s, -flaeche(s, w)), axis=-1) * 0.001


def gitter(ns=520, nv=193):
    t = (1 - np.cos(np.linspace(0, np.pi, ns))) / 2 * 0.5 + np.linspace(0, 1, ns) * 0.5
    v = np.linspace(-1, 1, nv)
    s = (t * L)[:, None] + np.zeros(nv)
    w = np.where(v >= 0, v * halb(t * L, 1)[:, None], v * halb(t * L, -1)[:, None])
    return s, w


def spreite(mat):
    s, w = gitter()
    ns, nv = s.shape
    verts = lokal(s, w).reshape(-1, 3)
    uv = np.stack(((w + bogen(s)) / W_TEX + 0.5, s / L), axis=-1).reshape(-1, 2)
    idx = np.arange(ns * nv).reshape(ns, nv)
    quads = np.stack((idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]), axis=-1).reshape(-1, 4)
    return g.netz("spreite", verts, quads.tolist(), [mat], uv=uv)


def haerchen(mat, seed=3):
    """seidige Randhaare, Spitze zur Blattspitze hin"""
    rng = np.random.default_rng(seed)
    b = g.Bau()
    for seite in (1, -1):
        s = np.arange(1.0, L - 0.3, 0.155) + rng.random(len(np.arange(1.0, L - 0.3, 0.155))) * 0.1
        p = lokal(s, seite * (halb(s, seite) - 0.03)) * 1000
        p2 = lokal(s + 0.08, seite * (halb(s + 0.08, seite) - 0.03)) * 1000
        for i in range(len(s)):
            tang = g.norm(p2[i] - p[i])
            aussen = g.norm(np.cross(tang, (0, 0, 1)) * seite)
            if aussen[0] * seite < 0:
                aussen = -aussen
            richt = g.norm(aussen * 0.8 + tang * (0.5 + 0.5 * rng.random()) + np.array((0, 0, rng.normal() * 0.35)))
            lang = 0.35 + 0.75 * rng.random() ** 2
            quer = g.norm(np.cross(richt, (0, 0, 1))) * 0.016
            m = p[i] + richt * lang * 0.55 + aussen * 0.06
            e = p[i] + richt * lang + tang * lang * 0.2
            v = np.array((p[i] - quer, p[i] + quer, m + quer * 0.6, m - quer * 0.6, e)) * 0.001
            b.dazu(v, [[0, 1, 2, 3], [3, 2, 4]])
    return b.netz("haerchen", [mat])


def matrix_bild(X, Y, Z, dreh, gier=0.0, nick=0.0, mass=1.0):
    """Objektmatrix in Bildkoordinaten (m): x = rechts, y = oben, z = zum Betrachter"""
    basis = Matrix(np.column_stack((g.R, g.U, -g.F)).tolist()).to_4x4()
    rot = (Matrix.Rotation(math.radians(dreh), 4, "Z") @ Matrix.Rotation(math.radians(gier), 4, "Y")
           @ Matrix.Rotation(math.radians(nick), 4, "X"))
    M = basis @ rot @ Matrix.Scale(mass, 4)
    M.translation = Vector(g.welt(X, Y, Z).tolist())
    return M


def heldenmatrix():
    """so dass der Blattpunkt (L/2, 0,9 mm rechts der Rippe) genau auf K liegt"""
    M = matrix_bild(0, 0, 0, NEIG)
    p = Vector(lokal(L / 2, 0.9).tolist())
    M.translation = Vector(g.K.tolist()) - M.to_3x3() @ p
    return M


def nach_bild(M, pts):
    """lokale Punkte -> Bildkoordinaten (x rechts, y UNTEN, Meter relativ zu K)"""
    A = np.array(M)
    w = pts @ A[:3, :3].T + A[:3, 3]
    xyz = g.bild(w)
    return [[round(float(x), 6), round(float(-y), 6)] for x, y, _ in xyz]


def linien():
    """Umriss, Adern und Schnittlinie fuer foto.json"""
    M = heldenmatrix()
    s = np.linspace(0, L, 90)
    rechts = lokal(s, halb(s, 1))
    links = lokal(s[::-1], -halb(s[::-1], -1))
    umriss = nach_bild(M, np.concatenate((rechts, links[1:-1])))
    rippe = nach_bild(M, lokal(np.linspace(0, L, 30), 0))
    seiten = []
    for seite in (1, -1):
        for s0 in adern_start(seite):
            aw = np.linspace(0, HB + 2, 200)
            drin = aw <= halb_glatt(s0 + STEIG * aw, seite) * 0.99
            ende = aw[np.argmin(drin)] if not drin.all() else aw[-1]
            a = np.linspace(0, ende, 9)
            seiten.append(nach_bild(M, lokal(s0 + STEIG * a, seite * a)))
    treffer = []
    p = np.array(umriss + umriss[:1])
    for a, b in zip(p[:-1], p[1:]):
        if (a[1] <= 0) != (b[1] <= 0):
            treffer.append(float(a[0] + (b[0] - a[0]) * (0 - a[1]) / (b[1] - a[1])))
    schnitt = [[round(min(treffer), 6), 0.0], [round(max(treffer), 6), 0.0]]
    return {"umriss": umriss, "rippe": rippe, "seitenadern": seiten, "schnitt": schnitt}


# ------------------------------------------------------------- Zweig

# Achse des Heldenzweigs in mm: (rechts, oben, Tiefe), Radius
ACHSE = [(760, 330, 1500, 14), (470, 205, 800, 10), (300, 140, 330, 6.5), (200, 112, 170, 5.0),
         (128, 72, 70, 3.8), (84, 68, 36, 3.2), (48, 40, 15, 2.6), (24, 39, 7, 2.3), (6.4, 25.5, 1.5, 1.9),
         (-21, 32, 4, 1.7), (-46, 19, 9, 1.5), (-72, 27, 13, 1.3), (-98, 13, 17, 1.1), (-124, 19, 20, 0.9)]
NEBEN = [
    [(200, 112, 170, 3.4), (150, 135, 150, 2.6), (92, 128, 130, 2.0), (48, 148, 135, 1.5), (-4, 136, 140, 1.0)],
    [(128, 72, 70, 2.6), (112, 20, 90, 2.0), (66, -12, 105, 1.6), (44, -52, 115, 1.2), (6, -70, 125, 0.9)],
    [(300, 140, 330, 4.5), (232, 62, 260, 3.0), (160, 40, 240, 2.2), (96, -6, 250, 1.6), (40, -4, 260, 1.0)],
    [(470, 205, 800, 5.0), (330, 190, 520, 3.4), (228, 205, 420, 2.4), (130, 190, 400, 1.6), (40, 208, 390, 1.0)],
]
# Nachbarblaetter: Ansatz (mm), Drehung im Bild, Gier, Nick, Groesse
NACHBARN = [
    ((24, 39, 7), 162, 18, -20, 0.92), ((48, 40, 15), 17, -28, 12, 1.06), ((-21, 32, 4), -52, 30, 16, 0.98),
    ((-46, 19, 9), -12, -24, -14, 1.02), ((-46, 19, 9), -138, 30, 20, 0.62), ((-72, 27, 13), -66, -35, 18, 0.86),
    ((-98, 13, 17), -28, 25, -10, 0.74), ((-124, 19, 20), -92, -20, 12, 0.56), ((-124, 19, 20), -135, 32, -8, 0.40),
    ((84, 68, 36), 140, -30, 14, 1.0), ((84, 68, 36), -20, 35, 10, 0.94), ((128, 72, 70), 24, -22, -16, 1.12),
    ((200, 112, 170), 155, 26, 18, 1.05), ((300, 140, 330), 30, 20, 20, 1.1), ((6.4, 25.5, 1.5), 148, -34, 36, 0.66),
]


def stiel(b, a, e, r=0.00055):
    a, e = np.asarray(a), np.asarray(e)
    m = (a + e) / 2 + g.U * 0.0012
    v, f = g.rohr(g.bezier(a, m, m, e, 6), np.linspace(r * 1.2, r, 6), 7)
    b.dazu(v, f, 1)


def knospe(b, ort, richt, lang, rng):
    """spitze, schlanke Buchenknospe mit Schuppenringen"""
    richt = g.norm(np.asarray(richt))
    t = np.linspace(0, 1, 14)
    rad = lang * 0.11 * np.sin(np.pi * np.clip(t * 0.86 + 0.06, 0, 1)) ** 0.8 * (1 - 0.35 * t) * (1 + 0.07 * (np.arange(14) % 2))
    rad[-1] = lang * 0.004
    v, f = g.rohr(np.asarray(ort) + richt * (t * lang)[:, None], rad, 9)
    b.dazu(v, f, 2, rng.random())


def zweig(rinde, knospen_mat, seed=11):
    rng = np.random.default_rng(seed)
    held_f, held_h = male(7)
    neben_f, neben_h = male(23, 1536, 1220)
    mats = [blatt_material("held", bild_aus("held_f", held_f), bild_aus("held_h", held_h), 0.62)]
    bf, bh = bild_aus("nb_f", neben_f), bild_aus("nb_h", neben_h)
    for i, (ton, gl) in enumerate((((1, 1, 1), 0.55), ((0.78, 0.90, 0.9), 0.36), ((1.18, 1.04, 0.7), 0.72))):
        mats.append(blatt_material(f"neben{i}", bf, bh, gl, ton))
    haar = g.material("haar", lambda n: n.summe(
        n("ShaderNodeBsdfTranslucent", {0: (0.8, 0.85, 0.55, 1)}).outputs[0],
        n("ShaderNodeEmission", {0: (0.85, 0.9, 0.55, 1), 1: 0.45}).outputs[0]), mit_dunst=False)

    haare = haerchen(haar)
    blaetter = [spreite(m) for m in mats]
    holz = g.Bau()

    def setze(me, M, mit_haar=True):
        ob = g.objekt("hblatt", me)
        ob.matrix_world = M
        if mit_haar:
            h = g.objekt("hhaar", haare)
            h.matrix_world = M

    M = heldenmatrix()
    setze(blaetter[0], M)
    knoten = g.welt(0.0064, 0.0255, 0.0015)
    stiel(holz, knoten, np.array(M @ Vector((float(bogen(0)) * 0.001, -0.0007, -float(flaeche(0, 0)) * 0.001))), 0.0006)

    def blatt_an(ort, dreh, gier, nick, mass, art):
        X, Y, Z = (c * 0.001 for c in ort)
        a = math.radians(dreh)
        lang = 0.006 * mass
        M = matrix_bild(X + math.sin(a) * lang, Y - math.cos(a) * lang, Z + 0.001, dreh, gier, nick, mass)
        setze(blaetter[art], M)
        stiel(holz, g.welt(X, Y, Z), np.array(M @ Vector((float(bogen(0)) * 0.001, -0.0012, -float(flaeche(0, 0)) * 0.001))))

    for i, (ort, dreh, gier, nick, mass) in enumerate(NACHBARN):
        fern = math.hypot(ort[0] - 6, ort[1] - 25) > 55
        blatt_an(ort, dreh, gier, nick, mass * (1.45 if fern else 1.0), 1 + (i * 7 + 1) % 3)
        if fern:
            blatt_an((ort[0] + 9, ort[1] - 2, ort[2] + 24), dreh + rng.uniform(40, 80) * (1 if i % 2 else -1),
                     rng.uniform(-35, 35), rng.uniform(-30, 30), mass * 1.15, 1 + rng.integers(3))

    for j, achse in enumerate([ACHSE] + NEBEN):
        p = np.array([g.welt(x * .001, y * .001, z * .001) for x, y, z, _ in achse])
        r = np.array([a[3] for a in achse]) * 0.001
        fein, rf = [], []
        for i in range(len(p) - 1):
            for t in np.linspace(0, 1, 5, endpoint=False):
                fein.append(p[i] * (1 - t) + p[i + 1] * t)
                wulst = 1.3 if t == 0 else 1.0
                rf.append((r[i] * (1 - t) + r[i + 1] * t) * wulst)
        fein.append(p[-1]); rf.append(r[-1])
        v, f = g.rohr(fein, rf, 10)
        holz.dazu(v, f, 0, rng.random())
        for i in range(2, len(p)):
            seite = 1 if i % 2 else -1
            richt = g.norm(p[i] - p[i - 1]) * 0.6 + g.U * seite * 0.7 - g.F * 0.15
            if np.linalg.norm(p[i] - knoten) > 0.02:
                knospe(holz, p[i], richt, 0.011 + 0.006 * rng.random(), rng)
        knospe(holz, p[-1], g.norm(p[-1] - p[-2]), 0.019, rng)
        if j:     # Nebenzweige: an jedem Knoten ein Blatt, wechselstaendig
            for i in range(1, len(achse)):
                for k in range(2 if i > 1 else 1):
                    x, y, z, _ = achse[i]
                    if k:
                        x, y, z = (np.array(achse[i][:3]) + np.array(achse[i - 1][:3])) / 2
                    seite = 1 if (i + k) % 2 else -1
                    dreh = (rng.uniform(-60, -5) if seite < 0 else rng.uniform(120, 175))
                    blatt_an((x, y, z), dreh, rng.uniform(-40, 40), rng.uniform(-30, 30),
                             rng.uniform(1.2, 1.75), 1 + rng.integers(3))
    g.objekt("zweigholz", holz.netz("zweigholz", [rinde, stiel_mat(), knospen_mat]))


def stiel_mat():
    return g.laub("stiel", (0.10, 0.13, 0.02), (0.42, 0.40, 0.05), (0.50, 0.42, 0.06), 0.25, 0.04, False)
