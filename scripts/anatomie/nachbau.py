"""Anatomie: Muskeln, die BodyParts3D nicht hat, nach Ursprung und Ansatz nachbauen (vereinfacht).

Läuft in Blender (siehe README.md). Jeder Muskel ist ein Bündel Fasern von Station zu Station, liegt auf dem,
was darunter ist, und wird als OBJ geschrieben. Gebaut wird die linke Seite (x > 0) und dann gespiegelt.
Alle Punkte in Millimetern in den Achsen des Modells: x = links am Körper, y = hinten, z = oben.
"""
import argparse, json, math, sys
from pathlib import Path

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

p = argparse.ArgumentParser()
for n in ("knochen", "muskeln", "zaehne", "aus", "tabelle"):
    p.add_argument("--" + n, required=True, type=Path)
ARG = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
HIER = Path(__file__).parent
TEILE = json.loads((HIER / "teile.json").read_text(encoding="utf-8"))
MUSKELN = json.loads((HIER / "muskeln.json").read_text(encoding="utf-8"))
ARG.aus.mkdir(parents=True, exist_ok=True)
for alt in ARG.aus.glob("NB-*.obj"):
    alt.unlink()
tabelle = {}


# ---------- Einlesen und Auflegen ----------

def lies(datei):
    ecken, flaechen = [], []
    for z in datei.read_text(errors="replace").splitlines():
        if z.startswith("v "):
            ecken.append([float(x) for x in z.split()[1:4]])
        elif z.startswith("f "):
            flaechen.append([int(x.split("/")[0]) - 1 for x in z.split()[1:]])
    return np.array(ecken), flaechen


def dateien(*teile, seite=None):
    kurz = lambda t: t.removeprefix("musculus-")
    for ordner, tab in ((ARG.knochen, TEILE), (ARG.zaehne, TEILE), (ARG.muskeln, MUSKELN)):
        for name, e in tab.items():
            if kurz(e["teil"]) in teile and (not seite or e.get("seite") in (seite, None)) and (ordner / f"{name}.obj").exists():
                yield ordner / f"{name}.obj"


def netz(*teile, seite="links"):
    ecken, flaechen, n = [], [], 0
    for d in dateien(*teile, seite=seite):
        e, f = lies(d)
        ecken.append(e)
        flaechen += [[i + n for i in x] for x in f]
        n += len(e)
    assert ecken, teile
    return np.concatenate(ecken), flaechen


def baum(*teile, dazu=(), seite="links"):
    e, f = netz(*teile, seite=seite)
    for e2, f2 in dazu:
        f = f + [[i + len(e) for i in x] for x in f2]
        e = np.concatenate([e, e2])
    return BVHTree.FromPolygons(e.tolist(), f)


def treffer(b, von, richtung):
    ort = b.ray_cast(Vector(von), Vector(richtung).normalized())[0]
    return None if ort is None else np.array(ort)


def glaetten(P, runden):
    for _ in range(runden):
        Q = P.copy()
        Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        R = Q.copy()
        R[:, 1:-1] = (Q[:, :-2] + 2 * Q[:, 1:-1] + Q[:, 2:]) / 4
        P = R
    return P


def auflegen(P, b, aussen, abstand, wo=None):
    """Schiebt Punkte nach außen, bis sie `abstand` über allem im Baum liegen. `aussen(p)` ist die Richtung."""
    P = P.copy()
    for i in np.ndindex(P.shape[:2]):
        if wo is not None and not wo(P[i]):
            continue
        n = np.asarray(aussen(P[i]), float)
        n /= np.linalg.norm(n)
        t = treffer(b, P[i] + n * 70, -n)
        if t is not None and (h := (t - P[i]) @ n + abstand) > 0 and h < 45:
            P[i] += n * h
    return P


# ---------- Flächen aus Fasern ----------

def kurve(punkte, n):
    """Catmull-Rom durch die Punkte, gleichmäßig je Abschnitt."""
    P = np.asarray(punkte, float)
    if len(P) == 1:
        return np.repeat(P, n, 0)
    Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    t = np.linspace(0, len(P) - 1, n)
    i = np.minimum(t.astype(int), len(P) - 2)
    f = (t - i).reshape((-1,) + (1,) * (P.ndim - 1))
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)


def flaeche(stationen, faser=0.8):
    """Gitter [entlang, quer] durch die Stationen; jede Station ist eine Reihe von Punkten quer zu den Fasern."""
    k = max(len(s) for s in stationen)
    S = np.array([kurve(s, max(k * 8, 24)) for s in stationen])
    quer = np.linalg.norm(np.diff(S, axis=1), axis=2).sum(1).max()
    lang = np.linalg.norm(np.diff(S, axis=0), axis=2).sum(0).max()
    nv, nu = int(np.clip(quer / faser, 14, 420)), int(np.clip(lang / 1.6, 16, 160))
    S = np.array([kurve(s, nv) for s in S])
    return kurve(S, nu)


def rillen(s, u, zufall, weite, tiefe, zu=False):
    """Fugen zwischen Faserbündeln: unregelmäßiger Abstand um `weite` mm, leicht geschwungen."""
    s = s + 0.25 * weite * np.sin(2 * np.pi * (u * (1 if zu else 1.1) + s / (weite * 9))) + 0.12 * weite * np.sin(2 * np.pi * u * (3 if zu else 2.7) + s)
    fugen = np.cumsum(zufall.uniform(0.55, 1.45, int(s.max() / weite / 0.5) + 8)) * weite + s.min() - weite
    i = np.clip(np.searchsorted(fugen, s), 1, len(fugen) - 1)
    d = np.minimum(np.abs(s - fugen[i - 1]), np.abs(s - fugen[i]))
    return -tiefe * np.exp(-((d / (0.17 * weite)) ** 2))


def baue(name, schicht, P, aussen, dicke, sehne=None, bauch=0.6, gewebe="muskel", grob=1.0, rand=4, zu=False, teil=None, mitte=False, naht=False):
    """Gibt der Fläche Dicke und Faserzeichnung und schreibt sie für beide Seiten.

    sehne(u, v, P) -> Maske der sehnigen Stellen; bauch: 0 = überall gleich dick, 1 = zu den Enden dünn; zu: Ring;
    naht: der Rand v = 0 stößt in der Mitte an die andere Körperseite und wird nicht dünner."""
    zufall = np.random.default_rng(sum(map(ord, name)))
    nu, nv = P.shape[:2]
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
    s = np.concatenate([np.zeros((nu, 1)), np.linalg.norm(np.diff(P, axis=1), axis=2).cumsum(1)], 1)
    s = v * s[:, -1].mean()
    du = np.gradient(P, axis=0) if not zu else (np.roll(P[:-1], -1, 0) - np.roll(P[:-1], 1, 0))[np.r_[0:nu - 1, 0]]
    N = np.cross(du, np.gradient(P, axis=1))
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    A = np.array([[aussen(q) for q in z] for z in P[::max(1, nu // 12), ::max(1, nv // 8)]], float)
    if (np.sum(N[::max(1, nu // 12), ::max(1, nv // 8)] * A, 2)).mean() < 0:
        N = -N
    maske = np.zeros((nu, nv), bool) if sehne is None else sehne(u, v, P)
    laengs = 1 if zu else (1 - bauch) + bauch * np.sin(np.pi * np.clip(u, 0.02, 0.98)) ** 0.7
    hoehe = dicke * np.sqrt(np.maximum(1 - np.abs(2 * np.where(naht & (v < 0.5), 0.5, v) - 1) ** rand, 0)) * laengs
    ruhig = np.where(maske, 0.35, 1.0)
    hoehe = hoehe * np.where(maske, 0.7, 1) + ruhig * (rillen(s, u, zufall, 2.6, 0.45 * grob, zu) + rillen(s + 3, u, zufall, 8.5, 0.8 * grob, zu)) * min(1, dicke / 3)
    O = P + N * np.maximum(hoehe, 0.05)[..., None]
    unten = P - N * 0.3
    ecken = np.concatenate([O.reshape(-1, 3), unten.reshape(-1, 3)])
    nr = np.arange(nu * nv).reshape(nu, nv)
    if zu:
        nr[-1] = nr[0]
    q = lambda a, h=0: np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4) + h
    zelle = (maske[:-1, :-1] & maske[1:, 1:]).ravel()
    U = nu * nv
    saum = []
    for a in ((nr[:, 0], nr[:, -1]) if zu else (nr[0], nr[-1], nr[:, 0], nr[:, -1])):
        saum += [[a[i], a[i + 1], a[i + 1] + U, a[i] + U] for i in range(len(a) - 1)]
    haupt = np.concatenate([q(nr)[~zelle], q(nr, U), np.array(saum)])
    schreibe(name, schicht, gewebe, ecken, haupt, teil=teil, mitte=mitte)
    if zelle.any():
        schreibe(name + "-sehne", schicht, "sehne", ecken, q(nr)[zelle], teil=teil or name)
    return ecken, haupt.tolist()


def schreibe(name, schicht, gewebe, ecken, flaechen, teil=None, mitte=False):
    """OBJ für links und, gespiegelt, für rechts; dazu die Einträge für rendern.py. mitte: ein unpaariges Teil."""
    teil = teil or name
    for seite, vz in (("links", 1), ("rechts", -1)):
        datei = f"NB-{name}-{seite}"
        with open(ARG.aus / f"{datei}.obj", "w", newline="\n") as f:
            f.writelines(f"v {x * vz:.3f} {y:.3f} {z:.3f}\n" for x, y, z in ecken)
            f.writelines("f " + " ".join(str(i + 1) for i in (z if vz > 0 else z[::-1])) + "\n" for z in np.asarray(flaechen).tolist())
        kennung = teil if gewebe != "muskel" and teil in ("galea-aponeurotica", "linea-alba", "pupilla") else "musculus-" + teil
        tabelle[datei] = {"teil": kennung, "seite": None if mitte else seite, "gewebe": gewebe, "schicht": schicht}


def spindel(name, schicht, mitte, breit, hoch, oben, teil, sehne=0.0):
    """Schlanker Muskel entlang einer Mittellinie; hinten (u > 1 - sehne) läuft er in eine dünne Sehne aus."""
    M = kurve(mitte, 40)
    T = np.gradient(M, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    Q = np.cross(T, np.asarray(oben, float))
    Q /= np.linalg.norm(Q, axis=1, keepdims=True)
    H = np.cross(Q, T)
    u = np.linspace(0, 1, 40)
    ende = 1 - sehne
    r = np.where(u < ende, np.sin(np.pi * np.clip(u / ende, 0.03, 0.97)) ** 0.75, 0)
    r = np.maximum(r, 0.16 if sehne else 0.05)
    w = np.linspace(0, 2 * np.pi, 21)
    kerbe = 1 - 0.07 * (np.arange(21) % 3 == 0)
    P = M[:, None] + r[:, None, None] * kerbe[None, :, None] * (np.cos(w)[None, :, None] * Q[:, None] * breit / 2 + np.sin(w)[None, :, None] * H[:, None] * hoch / 2)
    nr = np.arange(40 * 21).reshape(40, 21)
    f = np.stack([nr[:-1, :-1], nr[1:, :-1], nr[1:, 1:], nr[:-1, 1:]], -1)
    ab = int(40 * ende * 0.93) if sehne else 39
    schreibe(name, schicht, "muskel", P.reshape(-1, 3), f[:ab].reshape(-1, 4), teil=teil)
    if sehne:
        schreibe(name + "-sehne", schicht, "sehne", P.reshape(-1, 3), f[ab:].reshape(-1, 4), teil=teil)


zacken = lambda x, a=1.0: a * (2.2 * np.sin(x * 1.3) + 1.6 * np.sin(x * 2.9 + 1) + 1.1 * np.sin(x * 6.1 + 2))


# ---------- Bauch ----------

AEUSSERER = baum("obliquus-externus-abdominis")
LINEA = np.array([[800, 20], [840, 36], [880, 49], [920, 58], [980, 66], [1040, 70], [1100, 74], [1150, 78], [1230, 82]], float)
rand_des_geraden = lambda z: np.interp(z, LINEA[:, 0], LINEA[:, 1])


def bauchwand(x, z, tiefer):
    for dx in (0, 3, 6, 10, 15):
        t = treffer(AEUSSERER, (max(x, 5) + dx, -400, z), (0, 1, 0))
        if t is not None:
            return np.array([x, t[1] + tiefer, z])
    return np.array([x, np.nan, z])


def ohne_luecken(P):
    """Stellen ohne Treffer mit dem nächsten Wert derselben Spalte füllen."""
    for j in range(P.shape[1]):
        gut = np.isfinite(P[:, j, 1])
        P[:, j, 1] = np.interp(np.arange(len(P)), np.flatnonzero(gut), P[gut, j, 1])
    return P


z = np.linspace(0, 1, 160)
gerader = np.array([[bauchwand(4 + t * (rand_des_geraden(803 + 370 * q) - 4), 803 + q * (355 + 22 * t + 1.5 * math.sin(t * 19)), 4)
                     for t in np.linspace(0, 1, 90)] for q in z])
gerader = glaetten(ohne_luecken(gerader), 2)
quersehnen = lambda u, v, P: np.min([np.abs(P[..., 2] - h - 5 * np.sin(P[..., 0] / 16) - zacken(P[..., 0])) for h in (957, 1032, 1103)], 0) < 3.4
baue("rectus-abdominis", 2, gerader, lambda q: (0, -1, 0), 2.6, sehne=quersehnen, bauch=0.15)

weisse = glaetten(ohne_luecken(np.array([[bauchwand(abs(x), zz, 3) * (1 if x > 0 else -1, 1, 1) for x in np.linspace(-9, 9, 20)] for zz in np.linspace(806, 1160, 160)])), 2)
baue("linea-alba", 2.5, weisse, lambda q: (0, -1, 0), 1.5, bauch=0.1, gewebe="sehne", grob=0.4, mitte=True)

# Der äußere schräge Bauchmuskel ist im Modell, aber ohne seine Sehnenplatte: hier abgetrennt
e, f = netz("obliquus-externus-abdominis")
f = np.array([[x[0], x[1], x[2]] for x in f] + [[x[0], x[2], x[3]] for x in f if len(x) == 4])
m = e[f].mean(1)
platte = (m[:, 0] < rand_des_geraden(m[:, 2]) + 13 + zacken(m[:, 2])) | (m[:, 2] < 868 + 0.36 * (m[:, 0] - 50) + zacken(m[:, 0]))
schreibe("obliquus-externus-abdominis", 1, "muskel", e, f[~platte])
schreibe("obliquus-externus-abdominis-sehne", 1, "sehne", e, f[platte], teil="obliquus-externus-abdominis")
for d in dateien("obliquus-externus-abdominis"):
    tabelle[d.stem] = None                           # das Original wird nicht mehr gerendert

ACHSE = np.array([0, -110.0])


def rumpf(winkel, z, tiefer):
    """Punkt unter dem äußeren schrägen Bauchmuskel: Winkel 0 = vorn, 90 = links außen, 180 = hinten."""
    for d in (0, -4, 4, -8, 8, -13, -19, -26):
        a = math.radians(winkel + d)
        n = np.array([math.sin(a), -math.cos(a), 0])
        t = treffer(AEUSSERER, np.r_[ACHSE, z] + n * 300, -n)
        if t is not None:
            r = np.linalg.norm(t[:2] - ACHSE) - tiefer
            a = math.radians(winkel)
            return np.r_[ACHSE + r * np.array([math.sin(a), -math.cos(a)]), z]
    return np.array([np.nan] * 3)


def rumpfflaeche(stationen, tiefer):
    W = flaeche([[(w, zz, 0) for w, zz in s] for s in stationen], faser=0.35)[..., :2]
    P = np.array([[rumpf(w, zz, tiefer) for w, zz in reihe] for reihe in W])
    for i in range(3):                              # Lücken am Rand aus der Nachbarschaft füllen
        for j in range(P.shape[1]):
            gut = np.isfinite(P[:, j, i])
            if gut.any():
                P[:, j, i] = np.interp(np.arange(len(P)), np.flatnonzero(gut), P[gut, j, i])
    gut = np.isfinite(P).all((0, 2))
    for j in np.flatnonzero(~gut):
        P[:, j] = P[:, np.flatnonzero(gut)[np.abs(np.flatnonzero(gut) - j).argmin()]]
    return glaetten(P, 6)


radial = lambda q: (q[0], q[1] - ACHSE[1], 0)
baue("obliquus-internus-abdominis", 2, rumpfflaeche([
    [(117, 961), (107, 960), (97, 950), (86, 930), (77, 902), (62, 876), (47, 846)],
    [(114, 1003), (102, 1010), (90, 1015), (73, 1010), (58, 975), (48, 920), (40, 852)],
    [(111, 1048), (98, 1062), (82, 1088), (58, 1098), (42, 1050), (38, 962), (33, 850)]], 5), radial, 2.6, bauch=0.2)
quer_P = rumpfflaeche([
    [(102, 1058), (116, 1036), (118, 1002), (118, 966), (100, 950), (78, 906), (55, 866)],
    [(74, 1090), (80, 1058), (80, 1022), (80, 985), (70, 945), (57, 900), (44, 856)],
    [(42, 1118), (42, 1075), (42, 1032), (41, 988), (40, 945), (37, 900), (33, 850)],
    [(2, 1160), (2, 1090), (2, 1036), (2, 985), (2, 940), (2, 895), (2, 845)]], 10)
baue("transversus-abdominis", 2.5, quer_P, radial, 2.4, bauch=0.1,
     sehne=lambda u, v, P: P[..., 0] < rand_des_geraden(P[..., 2]) - 4 + zacken(P[..., 2]))


# ---------- Rücken ----------

RUECKEN = baum(*{e["teil"] for e in TEILE.values() if e["teil"].startswith(("costa", "vertebra", "os-coxae", "os-sacrum", "scapula"))},
               "iliocostalis", "longissimus", "spinalis", "serratus-posterior-inferior", "serratus-anterior", "infraspinatus",
               "teres-major", "obliquus-externus-abdominis", "gluteus-medius")
hinten = lambda q: (q[0], q[1] + 80, 0)
stationen = [
    [(1, 0, 1162), (1, 0, 1085), (1, 0, 1005), (1, 0, 925), (14, 8, 880), (50, 0, 915), (88, -10, 957)],
    [(14, 0, 1166), (30, 0, 1112), (52, -4, 1058), (71, -8, 1016), (83, -12, 990), (92, -18, 976), (100, -26, 966)],
    [(60, 0, 1182), (74, 0, 1152), (90, -8, 1122), (103, -18, 1092), (112, -28, 1062), (118, -38, 1036), (122, -46, 1012)],
    [(103, -2, 1198), (113, -10, 1183), (123, -20, 1168), (131, -31, 1152), (136, -42, 1136), (139, -52, 1118), (141, -61, 1100)],
    [(142, -32, 1221), (145, -40, 1216), (148, -48, 1211), (150, -56, 1205), (152, -64, 1199), (153, -71, 1193), (154, -77, 1187)],
    [(168, -70, 1262), (169, -74, 1259), (170, -78, 1255), (171, -82, 1251), (172, -85, 1246), (173, -87, 1241), (173, -88, 1236)]]
L = flaeche(stationen, faser=0.8)
torso = lambda q: q[0] < 150
for _ in range(3):
    L = glaetten(auflegen(L, RUECKEN, hinten, 2.0, torso), 5)
L = auflegen(L, RUECKEN, hinten, 1.2, torso)
grenze = kurve([[0.03], [0.17], [0.21], [0.22], [0.21], [0.2], [0.17]], L.shape[1])[:, 0]
baue("latissimus-dorsi", 1, L, hinten, 4.0, bauch=0.5,
     sehne=lambda u, v, P: (u < grenze[None] + 0.012 * zacken(v * 140) / 2) | (u > 0.93))

wirbel = {}
for n in [f"c{i}" for i in range(2, 8)] + [f"t{i}" for i in range(1, 13)] + [f"l{i}" for i in range(1, 6)]:
    e, _ = netz(f"vertebra-{n}")
    mitte = e[np.abs(e[:, 0]) < 4]
    quer = e[e[:, 0] > e[:, 0].max() - 5]
    wirbel[n] = (mitte[mitte[:, 1].argmax()], quer.mean(0) + (-4, 5, 0))
quer_y = np.mean([wirbel[f"l{i}"][1][1] for i in range(1, 5)]) - 5
Q = flaeche([[(x, quer_y - 2, zz) for x, zz in s] for s in (
    [(50, 946), (70, 956), (90, 957)], [(43, 1000), (60, 1000), (79, 1000)], [(32, 1064), (50, 1054), (71, 1036)])], faser=0.7)
baue("quadratus-lumborum", 4, Q, lambda q: (0, 1, 0), 9, bauch=0.2)
# von vorn gesehen dieselbe Platte noch einmal mit Fasern nach vorn
baue("quadratus-lumborum-vorn", 4, Q, lambda q: (0, -1, 0), 3, bauch=0.2, teil="quadratus-lumborum")

namen = list(wirbel)
kreuz, _ = netz("os-sacrum")
for i in range(4):                                   # vom Kreuzbein zu den Dornfortsätzen L2 bis L5
    zz = 835 + 20 * i
    da = kreuz[(np.abs(kreuz[:, 2] - zz) < 5) & (np.abs(kreuz[:, 0] - 20) < 4)]
    ab = da[da[:, 1].argmax()] + (0, 3, 0)
    ziel = wirbel[f"l{5 - i}"][0] + (3, -4, 0)
    spindel(f"multifidus-s{i}", 4, [ab, (ab + ziel) / 2 + (7, 3, 0), ziel], 17, 13, (0, 1, 0), "multifidus")
for i, n in enumerate(namen[3:], 3):
    ab, ziel = wirbel[n][1].copy(), wirbel[namen[i - 3]][0] + (3, -4, 0)
    stark = 15 if n[0] == "l" else 8 if n[0] == "t" else 7
    ab[0] = min(ab[0], 24 if n[0] != "c" else 20)
    spindel(f"multifidus-{n}", 4, [ab, (ab + ziel) / 2 + (2, 2, 0), ziel], stark, stark, (0, 1, 0), "multifidus")

# Der lange Halsmuskel ist im Modell nur links
for d in dateien("longus-colli", seite="links"):
    e, f = lies(d)
    datei = f"NB-longus-colli-{d.stem}-rechts"
    (ARG.aus / f"{datei}.obj").write_text("".join(f"v {-x:.3f} {y:.3f} {zz:.3f}\n" for x, y, zz in e)
                                         + "".join("f " + " ".join(str(i + 1) for i in g[::-1]) + "\n" for g in f), newline="\n")
    tabelle[datei] = {**MUSKELN[d.stem], "seite": "rechts"}


# ---------- Kopf ----------

SCHAEDEL = baum(*{e["teil"] for e in TEILE.values() if e["teil"].startswith("dens-")}, "os-frontale", "os-parietale", "os-occipitale",
                "os-temporale", "os-sphenoidale", "os-zygomaticum", "maxilla", "mandibula", "os-nasale", "os-lacrimale", "cartilago-nasi")
KOPFMITTE = np.array([0, -95, 1530.0])
vom_kopf = lambda q: q - KOPFMITTE
vorn = lambda q: (0.25 * np.sign(q[0]), -1, 0)
lippe = lambda x, z=1456: -186.5 + 0.0245 * x * x + 0.012 * (z - 1456) ** 2


def g(x, z, ab=1.5):
    """Punkt im Gesicht, von vorn angepeilt: `ab` mm vor Knochen oder Knorpel."""
    t = next(t for dx in (0, 2, -2, 4, 6) if (t := treffer(SCHAEDEL, (x + dx, -400, z), (0, 1, 0))) is not None)
    return np.array([x, t[1] - ab, z])


def band(name, schicht, mitte, breite, dicke, aussen=vorn, bauch=0.5, auf=SCHAEDEL, ab=1.0, sehne=None):
    M = np.asarray(mitte, float)
    T = np.gradient(M, axis=0)
    st = []
    for p0, t, b in zip(M, T, breite):
        q = np.cross(t, aussen(p0))
        q *= b / 2 / np.linalg.norm(q)
        st.append([p0 - q, p0, p0 + q])
    P = flaeche(st, faser=0.45)
    if auf:
        P = glaetten(auflegen(P, auf, aussen, ab), 3)
    return baue(name, schicht, P, aussen, dicke, bauch=bauch, sehne=sehne, grob=0.8)


def faecher(name, schicht, stationen, dicke, aussen=vorn, bauch=0.5, auf=SCHAEDEL, ab=1.0, wo=None, sehne=None, runden=2, **k):
    P = flaeche(stationen, faser=0.5)
    if auf:
        for _ in range(runden):
            P = glaetten(auflegen(P, auf, aussen, ab, wo), 3)
    return baue(name, schicht, P, aussen, dicke, bauch=bauch, sehne=sehne, **k)


seitlich = lambda q: (1, -0.15, 0)
kau = faecher("masseter", 2, [
    [(55, -151, 1489), (58, -139, 1496), (59, -126, 1500), (58, -112, 1501)],
    [(53, -142, 1470), (55, -131, 1472), (55, -120, 1475), (53, -108, 1478)],
    [(44, -134, 1443), (46, -124, 1441), (47, -113, 1444), (46, -102, 1451)]], 5.5, aussen=seitlich, bauch=0.85, ab=0.3,
    wo=lambda q: q[2] < 1486)
schlaefe = [(-149, 1540), (-147, 1564), (-133, 1587), (-109, 1601), (-83, 1603), (-59, 1591), (-43, 1571), (-38, 1549), (-51, 1531)]
unten = [(-144, 1524), (-141, 1527), (-136, 1529), (-130, 1530), (-124, 1530), (-118, 1528), (-114, 1525), (-111, 1520), (-108, 1515)]
kron = [(-139.5 + i, 1493 + 0.3 * i) for i in range(9)]
faecher("temporalis", 2, [[(60, y, zz) for y, zz in schlaefe], [(60, y, zz) for y, zz in unten], [(51, y, zz) for y, zz in kron]],
        4.5, aussen=lambda q: (1, 0, 0.15), bauch=0.25, wo=lambda q: q[2] > 1516,
        sehne=lambda u, v, P: P[..., 2] < 1519 + zacken(P[..., 1], 1.5))
band("pterygoideus-lateralis", 4, [(33, -137, 1501), (41, -118, 1499), (47, -103, 1497)], (17, 14, 8), 7, aussen=seitlich, auf=None)
band("pterygoideus-medialis", 4, [(24, -132, 1488), (27, -120, 1468), (29, -109, 1449)], (12, 15, 15), 6, aussen=seitlich, auf=None)

braue = [(1, -178, 1537), (13, -178, 1541), (27, -176, 1545), (41, -168, 1544), (52, -156, 1537)]
haaransatz = [(6, -166, 1606), (18, -165, 1605), (32, -160, 1602), (45, -151, 1594), (56, -140, 1580)]
faecher("venter-frontalis", 1, [braue, [(1.5, -178, 1571), (16, -177, 1573), (30, -173, 1573), (44, -164, 1569), (55, -149, 1559)], haaransatz],
        2.6, aussen=vom_kopf, bauch=0.3, teil="occipitofrontalis")
hinterkopf = [(3, 14, 1556), (18, 12, 1557), (32, 6, 1555), (45, -3, 1551), (57, -16, 1545)]
faecher("venter-occipitalis", 1, [hinterkopf, [(5, 14, 1535), (18, 11, 1535), (32, 5, 1532), (45, -5, 1528), (57, -18, 1523)],
        [(6, 6, 1514), (18, 4, 1513), (31, -2, 1511), (44, -12, 1508), (55, -25, 1505)]], 2.6, aussen=vom_kopf, bauch=0.3, teil="occipitofrontalis")
faecher("galea-aponeurotica", 1, [
    [(0.1, -168, 1600), (18, -165, 1604), (32, -160, 1601), (45, -151, 1593), (57, -139, 1578)],
    [(0.1, -135, 1632), (18, -135, 1630), (34, -131, 1624), (48, -124, 1615), (60, -112, 1604)],
    [(0.1, -80, 1640), (20, -80, 1638), (38, -80, 1631), (52, -81, 1621), (62, -82, 1608)],
    [(0.1, -20, 1615), (20, -24, 1613), (37, -32, 1608), (51, -43, 1600), (61, -54, 1593)],
    [(0.1, 14, 1552), (18, 12, 1556), (32, 6, 1554), (45, -3, 1550), (58, -18, 1543)]], 1.6, aussen=vom_kopf, bauch=0, gewebe="sehne", rand=30, grob=0.5, mitte=True, naht=True)


AUGAPFEL = np.array([30, -151, 1518.0])


def lidrand(x, zz):
    return AUGAPFEL[1] - math.sqrt(max(14.4**2 - (x - AUGAPFEL[0]) ** 2 - (zz - AUGAPFEL[2]) ** 2, 9))


def augenring():
    """Innen liegen die Fasern auf dem Augapfel (Lider), außen auf dem Rand der Augenhöhle."""
    w, v = np.linspace(0, 2 * np.pi, 121), np.linspace(0, 1, 60)
    P = np.empty((121, 60, 3))
    aussen = np.array([g(31 + 26 * math.cos(a), 1518 + (24 if math.sin(a) < 0 else 23) * math.sin(a), 1.2)[1] for a in w[:-1]])
    aussen = np.convolve(np.r_[aussen[-6:], aussen, aussen[:6]], np.ones(13) / 13, "valid")
    for i, a in enumerate(w[:-1]):
        x, zz = 31 + math.cos(a) * (13.5 + 13.5 * v), 1518 + math.sin(a) * (4.6 + 20 * v)
        k = np.clip((v - 0.1) / 0.75, 0, 1)
        k = k * k * (3 - 2 * k)
        P[i] = np.stack([x, [(1 - q) * lidrand(X, Z) + q * aussen[i] - 2.5 * math.sin(math.pi * q) for X, Z, q in zip(x, zz, k)], zz], -1)
    P[:-1] = auflegen(P[:-1], SCHAEDEL, lambda q: (0, -1, 0), 0.8)
    P[-1] = P[0]
    for _ in range(6):
        P = glaetten(np.concatenate([P[-6:-1], P, P[1:6]]), 1)[5:-5]
        P[-1] = P[0]
    return baue("orbicularis-oculi", 1, P, vorn, 2.0, zu=True, grob=0.7)


augenring()
pupille = np.array([[(30 + r * math.cos(a), -166.9 + 0.03 * r * r, 1518 + r * math.sin(a)) for r in (0.05, 1.2, 2.3)] for a in np.linspace(0, 2 * np.pi, 25)])
nr = np.arange(75).reshape(25, 3)
schreibe("pupille", 6, "pupille", pupille.reshape(-1, 3), np.stack([nr[:-1, :-1], nr[1:, :-1], nr[1:, 1:], nr[:-1, 1:]], -1).reshape(-1, 4), teil="pupilla")


def mundring():
    """Links und rechts zusammen gebaut wäre einfacher, aber jede Hälfte braucht ihre Seite: halber Ring, x > 0."""
    w = np.linspace(-np.pi / 2, np.pi / 2, 90)
    v = np.linspace(0, 1, 60)
    P = np.array([[(max(-0.1, math.cos(a) * (21 + 11 * t)), 0, 1456 + math.sin(a) * (0.15 + 19 * t)) for t in v] for a in w])
    P[..., 1] = lippe(P[..., 0], P[..., 2]) + 3 * np.exp(-v[None] / 0.05)
    return baue("orbicularis-oris", 1, P, vorn, 2.6, bauch=0, grob=0.8, rand=6, mitte=True)


mund = mundring()
GESICHT = BVHTree.FromPolygons(np.concatenate([kau[0], mund[0]]).tolist(), kau[1] + [[i + len(kau[0]) for i in x] for x in mund[1]])
winkel = lambda x=28, zz=1457, ab=2.5: np.array([x, lippe(x, zz) - ab, zz])
backe = lambda a, b, t, vor=3: (1 - t) * np.array(a) + t * np.array(b) + (1.5, -vor, 0)


def mimik(name, schicht, von, nach, breite, dicke, vor=3, **k):
    return band(name, schicht, [von, backe(von, nach, 0.5, vor), nach], breite, dicke, **k)


mimik("levator-anguli-oris", 2, g(26, 1489), winkel(27, 1461, 1), (11, 9, 6), 2.6, vor=0)
mimik("corrugator-supercilii", 2, g(6, 1534), g(34, 1545), (6, 6, 4), 2.4, vor=0, aussen=vom_kopf)
B = faecher("buccinator", 3, [
    [(36, -134, 1478), (38, -133, 1468), (38, -133, 1458), (37, -134, 1446)],
    [(35, -154, 1475), (36, -153, 1466), (36, -153, 1457), (35, -154, 1448)],
    [(27, -170, 1462), (28, -169, 1459), (28, -169, 1456), (27, -170, 1452)]], 3, aussen=lambda q: (1, -0.6, 0))
faecher("depressor-labii-inferioris", 1, [[g(9, 1429), g(17, 1430), g(25, 1433)], [(4, lippe(4, 1441) - 1, 1441), (10, lippe(10, 1441) - 1, 1441), (17, lippe(17, 1443) - 1, 1443)]], 2.6)
faecher("depressor-anguli-oris", 1, [[g(17, 1430, 3), g(28, 1433, 3), g(37, 1440, 3)],
                                     [(23, lippe(23, 1441) + 2, 1441), (29, lippe(29, 1443) + 2, 1443), (34, lippe(34, 1446) + 3, 1446)],
                                     [winkel(26, 1455), winkel(28, 1455), winkel(30, 1456)]], 2.8, ab=2.5)
mimik("mentalis", 1, (5, lippe(5, 1441) + 3, 1441), g(6, 1429), (7, 9, 10), 3.5, vor=1)
faecher("levator-labii-superioris", 1, [[g(20, 1501), g(28, 1500), g(37, 1500)],
                                        [(16, -180, 1487), (22, -177, 1487), (29, -173, 1487)],
                                        [(12, lippe(12, 1473) - 1.5, 1473), (16, lippe(16, 1473) - 1.5, 1473), (21, lippe(21, 1472) - 1.5, 1472)]], 2.8)
band("levator-labii-superioris-alaeque-nasi", 1, [g(8, 1523), g(12, 1503), g(15, 1489, 2), (12, lippe(12, 1476) - 1, 1476)], (4, 5, 6, 6), 2.2)
mimik("zygomaticus-minor", 1, g(43, 1496, 2), (19, lippe(19, 1471) - 2.5, 1471), (6, 6, 5), 3, vor=5)
mimik("zygomaticus-major", 1, g(51, 1497, 2), winkel(28, 1459, 3), (9, 9, 6), 4, vor=6)
band("nasalis", 1, [g(16, 1481), g(13, 1491), g(7, 1499), g(1, 1503)], (6, 8, 9, 10), 1.6, bauch=0.1)
band("procerus", 1, [g(3.5, 1511), g(4, 1525), g(4.5, 1541)], (6, 7, 9), 1.8, bauch=0.2)
band("risorius", 1, [(54, -122, 1468), (51, -140, 1465), (43, -158, 1461), winkel(29, 1457, 1.5)], (8, 10, 7, 5), 1.4,
     aussen=lambda q: (1, -0.5, 0), auf=GESICHT, ab=1.2)


# ---------- Fuß ----------

FUSS = baum(*{e["teil"] for e in TEILE.values() if e["teil"].startswith(("os-metatarsale", "os-cun", "os-cuboid", "os-navic", "talus", "phalanx-proximalis-pedis"))})
mittel, zehe = {}, {}
for i in range(1, 6):
    e, _ = netz(f"os-metatarsale-{i}")
    mittel[i] = [e[e[:, 1] > np.percentile(e[:, 1], 88)].mean(0), e[e[:, 1] < np.percentile(e[:, 1], 12)].mean(0)]
    e, _ = netz(f"phalanx-proximalis-pedis-{i}")
    hint = e[e[:, 1] > np.percentile(e[:, 1], 70)]
    zehe[i] = hint.mean(0), hint[:, 2].max()
for i in range(1, 5):
    a = (mittel[i][0] + mittel[i + 1][0]) / 2 + (0, -6, 1)
    b = (mittel[i][1] + mittel[i + 1][1]) / 2 + (0, 2, 2)
    ziel = zehe[2 if i == 1 else i][0] + ((-5 if i == 1 else 5), 0, 1)
    spindel(f"interossei-dorsales-pedis-{i}", 4, [a, (a + b) / 2, b, ziel], 9, 11, (0, 0, 1), "interossei-dorsales-pedis", sehne=0.16)
oben = lambda q: (0, 0, 1)
for k, i in enumerate((2, 3, 4)):
    ziel = np.array([zehe[i][0][0], zehe[i][0][1], zehe[i][1]])
    kopf = mittel[i][1] + (0, 0, 8)
    start = np.array([103 + 5 * k, -84 + 2 * k, -22 - 5 * k])
    M = kurve([start, start * 0.62 + kopf * 0.38 + (0, 0, 0), start * 0.3 + kopf * 0.7, kopf, ziel], 24)[:, None]
    M = auflegen(M, FUSS, oben, 2.5)[:, 0]
    M[:, 2] = np.convolve(np.pad(M[:, 2], 3, "edge"), np.ones(7) / 7, "valid") + 0.5
    spindel(f"extensor-digitorum-brevis-{i}", 3, M[::3], 11, 7, (0, 0, 1), "extensor-digitorum-brevis", sehne=0.45)

ARG.tabelle.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(tabelle[k], ensure_ascii=False)}' for k in sorted(tabelle)) + "\n}\n", encoding="utf-8", newline="\n")
print(f"FERTIG {len(tabelle)} Dateien, {len({e['teil'] for e in tabelle.values() if e})} Teile")
