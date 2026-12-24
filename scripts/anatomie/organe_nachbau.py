"""Anatomie: Organe, die BodyParts3D nicht (oder nur am Stück) hat, aus den Nachbarteilen ableiten.

Läuft in Blender (siehe README.md). Blockige Organe entstehen als Abstandsfeld im Voxelgitter (openvdb), Bahnen
und Knoten als Rohre und Bohnen. Alle Maße in Millimetern in den Achsen des Modells: x = links am Körper,
y = hinten, z = oben. Gleiche Eingabe gibt gleiche Ausgabe.
"""
import argparse, json, math, sys
from pathlib import Path

import numpy as np
import openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

p = argparse.ArgumentParser()
for n in ("knochen", "muskeln", "organe", "aus", "tabelle"):
    p.add_argument("--" + n, required=True, type=Path)
ARG = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
HIER = Path(__file__).parent
BENANNT = {k: v for n in ("teile.json", "muskeln.json") for k, v in json.loads((HIER / n).read_text(encoding="utf-8")).items()}
ARG.aus.mkdir(parents=True, exist_ok=True)
for alt in ARG.aus.glob("NO-*.obj"):
    alt.unlink()
tabelle = {}
rund = lambda a, b=0.0: np.sqrt(a * a + b * b)


def nummern(text):
    """"2441 2443-2444" -> ["FJ2441", "FJ2443", "FJ2444"]"""
    for s in text.split():
        a, _, b = s.partition("-")
        yield from (f"FJ{i}" for i in range(int(a), int(b or a) + 1))


# ---------- Einlesen ----------

_gelesen = {}


def lies(datei):
    """Netz als (Ecken, Dreiecke)."""
    if datei not in _gelesen:
        pfad = next((o / f"{datei}.obj" for o in (ARG.knochen, ARG.muskeln, ARG.organe) if (o / f"{datei}.obj").exists()), None)
        assert pfad, f"{datei}.obj fehlt"
        ecken, dreiecke = [], []
        for z in pfad.read_text(errors="replace").splitlines():
            if z.startswith("v "):
                ecken.append([float(x) for x in z.split()[1:4]])
            elif z.startswith("f "):
                i = [int(x.split("/")[0]) - 1 for x in z.split()[1:]]
                dreiecke += [(i[0], i[k], i[k + 1]) for k in range(1, len(i) - 1)]
        _gelesen[datei] = np.array(ecken), np.array(dreiecke)
    return _gelesen[datei]


def zusammen(netze):
    ecken, dreiecke, n = [], [], 0
    for e, d in netze:
        ecken.append(e)
        dreiecke.append(d + n)
        n += len(e)
    return np.concatenate(ecken), np.concatenate(dreiecke)


def dateien(teil, seite=None):
    return sorted(k for k, v in BENANNT.items() if v["teil"] == teil and (not seite or v.get("seite") == seite))


def knochen(teil, seite=None):
    return zusammen([lies(d) for d in dateien(teil, seite)])


def ecken(*namen):
    return np.concatenate([lies(d)[0] for d in namen])


def baum(netze):
    e, d = zusammen(netze)
    return BVHTree.FromPolygons(e.tolist(), d.tolist())


def ende(P, achse, anteil=0.03):
    """Mittelpunkt der Ecken, die in Richtung `achse` am weitesten liegen."""
    w = P @ np.asarray(achse, float)
    return P[w >= np.quantile(w, 1 - anteil)].mean(0)


# ---------- Voxelfelder ----------

class Gitter:
    def __init__(self, lo, hi, h):
        self.h = h
        self.i0 = np.floor(np.asarray(lo) / h).astype(int)
        self.form = tuple(np.ceil(np.asarray(hi) / h).astype(int) - self.i0 + 1)
        self.x, self.y, self.z = ((self.i0[a] + np.arange(self.form[a])) * h for a in range(3))
        self.X, self.Y, self.Z = (a.astype(np.float32) for a in np.meshgrid(self.x, self.y, self.z, indexing="ij"))

    def abstand(self, netz, band=4):
        """Vorzeichenbehafteter Abstand zu einem geschlossenen Netz (innen negativ), bis band Voxel genau."""
        e, d = netz
        g = openvdb.FloatGrid.createLevelSetFromPolygons(e.astype(np.float32), triangles=d.astype(np.uint32),
                                                         transform=openvdb.createLinearTransform(self.h), halfWidth=band)
        a = np.full(self.form, band * self.h, np.float32)
        g.copyToArray(a, ijk=tuple(int(i) for i in self.i0))
        return a

    def vereint(self, namen, band=4):
        a = np.full(self.form, band * self.h, np.float32)
        for n in namen:
            np.minimum(a, self.abstand(lies(n), band), out=a)
        return a

    def punkte(self, P):
        """Maske der Voxel, in denen Punkte liegen."""
        i = np.round(P / self.h).astype(int) - self.i0
        i = i[((i >= 0) & (i < self.form)).all(1)]
        m = np.zeros(self.form, bool)
        m[tuple(i.T)] = True
        return m

    def wert(self, a, P):
        """Trilinear abgetastet; außerhalb des Gitters gilt der Rand."""
        t = np.clip(P / self.h - self.i0, 0, np.array(self.form) - 1.001)
        i = t.astype(int)
        f = t - i
        w = 0
        for o in np.ndindex(2, 2, 2):
            w = w + a[tuple((i + o).T)] * np.prod(np.where(o, f, 1 - f), 1)
        return w

    def netz(self, phi, glatt=8, groesstes=False):
        g = openvdb.FloatGrid(3 * self.h)
        g.transform = openvdb.createLinearTransform(self.h)
        g.copyFromArray(np.clip(phi, -3 * self.h, 3 * self.h).astype(np.float32), ijk=tuple(int(i) for i in self.i0))
        e, d, q = g.convertToPolygons(0.0)
        q = q.astype(int).reshape(-1, 4)
        d = np.concatenate([d.astype(int).reshape(-1, 3), q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        e = e.astype(float)
        assert len(d), "leeres Feld"
        if groesstes:
            e, d = groesstes_stueck(e, d)
        if volumen(e, d) < 0:
            d = d[:, ::-1]
        return taubin(e, d, glatt), d


def groesstes_stueck(e, d):
    wurzel = np.arange(len(e))
    kanten = np.concatenate([d[:, [0, 1]], d[:, [1, 2]]])
    while True:
        neu = wurzel.copy()
        m = np.minimum(wurzel[kanten[:, 0]], wurzel[kanten[:, 1]])
        np.minimum.at(neu, kanten[:, 0], m)
        np.minimum.at(neu, kanten[:, 1], m)
        neu = neu[neu]
        if np.array_equal(neu, wurzel):
            break
        wurzel = neu
    haupt = np.bincount(wurzel).argmax()
    d = d[wurzel[d[:, 0]] == haupt]
    drin = np.unique(d)
    neu = np.zeros(len(e), int)
    neu[drin] = np.arange(len(drin))
    return e[drin], neu[d]


def volumen(e, d):
    a, b, c = e[d[:, 0]] - e[0], e[d[:, 1]] - e[0], e[d[:, 2]] - e[0]
    return float(np.einsum("ij,ij->", a, np.cross(b, c)) / 6)


def taubin(e, d, runden):
    """Glätten ohne zu schrumpfen."""
    i = np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]])
    i = np.concatenate([i, i[:, ::-1]])
    grad = np.maximum(np.bincount(i[:, 0], minlength=len(e)), 1)[:, None]
    for _ in range(runden):
        for f in (0.55, -0.57):
            s = np.stack([np.bincount(i[:, 0], e[i[:, 1], a], len(e)) for a in range(3)], 1)
            e = e + f * (s / grad - e)
    return e


def weich(a, sigma):
    """Gaußfilter in Voxeln."""
    r = int(3 * sigma + 0.5)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for achse in range(a.ndim):
        b = np.pad(a, [(r, r) if i == achse else (0, 0) for i in range(a.ndim)], "edge")
        n = a.shape[achse]
        a = sum(w * b.take(range(j, j + n), axis=achse) for j, w in enumerate(k.astype(np.float32)))
    return a


def rang(a, r, wahl):
    """Größtwert- oder Kleinstwertfilter (Kasten mit Halbmesser r)."""
    for achse in range(a.ndim):
        b = np.pad(a, [(r, r) if i == achse else (0, 0) for i in range(a.ndim)], "edge")
        n = a.shape[achse]
        a = wahl.reduce([b.take(range(j, j + n), axis=achse) for j in range(2 * r + 1)])
    return a


def verschmelzen(a, b, k):
    """Weiche Vereinigung zweier Abstandsfelder."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def beschneiden(a, b, k=3.0):
    """Schnittmenge zweier Felder mit leicht gerundeter Kante (scharfe Kanten zacken im Raster)."""
    return -verschmelzen(-a, -b, k)


def ellipsoid(g, mitte, radien, dreh=None):
    q = np.stack([g.X - mitte[0], g.Y - mitte[1], g.Z - mitte[2]], -1)
    if dreh is not None:
        q = q @ np.asarray(dreh, np.float32)     # Spalten von dreh = Achsen des Ellipsoids
    r = np.asarray(radien, np.float32)
    k = np.linalg.norm(q / r, axis=-1)
    return (k - 1) * r.min()


# ---------- Netze aus Linien ----------

def kurve(punkte, schritt):
    """Catmull-Rom durch die Punkte, etwa alle `schritt` mm ein Punkt."""
    P = np.asarray(punkte, float)
    Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    aus = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]
        n = max(int(np.linalg.norm(c - b) / schritt), 1)
        f = (np.arange(n) / n)[:, None]
        aus.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3))
    return np.concatenate(aus + [P[-1:]])


def rohr(M, rx, ry=None, ecken_je=10):
    """Geschlossenes Rohr um die Mittellinie; rx quer (nahe der x-Achse), ry dazu senkrecht."""
    n = len(M)
    rx = np.broadcast_to(np.asarray(rx, float), (n,))
    ry = rx if ry is None else np.broadcast_to(np.asarray(ry, float), (n,))
    T = np.gradient(M, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    q = np.array([1.0, 0, 0]) if abs(T[0, 0]) < 0.9 else np.array([0, 1.0, 0])
    Q = []
    for t in T:                                        # Rahmen ohne Verdrehen mitführen
        q = q - t * (q @ t)
        q /= np.linalg.norm(q)
        Q.append(q)
    Q = np.array(Q)
    H = np.cross(T, Q)
    w = np.linspace(0, 2 * np.pi, ecken_je, endpoint=False)
    ringe = M[:, None] + np.cos(w)[None, :, None] * (Q * rx[:, None])[:, None] + np.sin(w)[None, :, None] * (H * ry[:, None])[:, None]
    e = np.concatenate([ringe.reshape(-1, 3), M[:1] - T[:1] * rx[0] * 0.7, M[-1:] + T[-1:] * rx[-1] * 0.7])
    nr = np.arange(n * ecken_je).reshape(n, ecken_je)
    a, b = nr[:-1], nr[1:]
    c, d = np.roll(a, -1, 1), np.roll(b, -1, 1)
    f = [np.stack([a, c, d], -1).reshape(-1, 3), np.stack([a, d, b], -1).reshape(-1, 3)]
    s, t = n * ecken_je, n * ecken_je + 1
    f.append(np.stack([np.full(ecken_je, s), np.roll(nr[0], -1), nr[0]], 1))
    f.append(np.stack([np.full(ecken_je, t), nr[-1], np.roll(nr[-1], -1)], 1))
    f = np.concatenate(f)
    return e, f if volumen(e, f) > 0 else f[:, ::-1]


def bohne(mitte, richtung, lang, dick):
    t = np.asarray(richtung, float)
    t /= np.linalg.norm(t)
    q = np.cross(t, [0, 1.0, 0] if abs(t[1]) < 0.9 else [1.0, 0, 0])
    q /= np.linalg.norm(q)
    s = np.linspace(-0.93, 0.93, 11)
    M = mitte + np.outer(s * lang / 2, t) + np.outer((s**2 - 0.4) * dick * 0.28, q)
    return rohr(M, dick / 2 * np.sqrt(1 - s**2), dick * 0.4 * np.sqrt(1 - s**2), 12)


def frei(P, b, abstand, runden=3):
    """Schiebt Punkte aus den Netzen im Baum heraus, bis sie `abstand` darüber liegen."""
    P = np.array(P, float)
    for _ in range(runden):
        for i, q in enumerate(P):
            ort, n, _, weite = b.find_nearest(Vector(q), abstand + 14)
            if ort is None:
                continue
            aussen = Vector(q) - ort
            if aussen.dot(n) < 0:
                P[i] = ort + n * abstand
            elif weite < abstand:
                P[i] = ort + (aussen.normalized() if weite > 1e-4 else n) * abstand
    return P


def glatt_linie(P, runden=4):
    for _ in range(runden):
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    return P


def schreibe(teil, seite, gewebe, schicht, netz):
    e, d = netz
    datei = f"NO-{teil}" + (f"-{seite}" if seite else "")
    with open(ARG.aus / f"{datei}.obj", "w", newline="\n") as f:
        f.writelines(f"v {x:.3f} {y:.3f} {z:.3f}\n" for x, y, z in e)
        f.writelines(f"f {a + 1} {b + 1} {c + 1}\n" for a, b, c in d)
    tabelle[datei] = {"teil": teil, "seite": seite, "gewebe": gewebe, "schicht": schicht}
    if teil == "lobus-medius-pulmonis":              # gibt es nur rechts
        tabelle[datei]["einzeln"] = True
    lo, hi = e.min(0), e.max(0)
    print(f"MASS {datei}: {volumen(e, d) / 1000:.1f} cm3, {hi[0] - lo[0]:.0f} x {hi[1] - lo[1]:.0f} x {hi[2] - lo[2]:.0f} mm, "
          f"z {lo[2]:.0f}..{hi[2]:.0f}, {len(d)} Dreiecke")


SEITE = {1: "links", -1: "rechts"}


# ---------- Lunge ----------

# Segmentbäume je Lappen (o/m/u = Ober-, Mittel-, Unterlappen; b = Bronchien und Arterien, v = Venen)
AESTE = {
    (1, "o", "b"): "2441 2443-2444 2447 2460-2469 2471-2478 2540 2896-2902 2904-2913 2915-2918",
    (1, "o", "v"): "2926-2932 2934-2943 2947 2958 2961-2965",
    (1, "u", "b"): "2442 2445-2446 2448 2479-2480 2482-2485 2527-2538 2881-2895 2903 2914 2919-2923",
    (1, "u", "v"): "2945-2946 2948-2949 2951-2954 2956-2957 2959-2960",
    (-1, "o", "b"): "2453-2454 2458 2509-2526 2967-2972 2974-2981 2989 3000 3011 3015-3018",
    (-1, "o", "v"): "3021-3029 3031 3042 3053 3064 3067-3070",
    (-1, "m", "b"): "2449 2451 2503-2508 2982-2988 2990",
    (-1, "m", "v"): "3030 3032-3039",
    (-1, "u", "b"): "2452 2455-2457 2459 2470 2481 2486-2502 2991-2999 3001-3010 3012-3014",
    (-1, "u", "v"): "3041 3043-3052 3054-3063 3065-3066",
}
HERZ = ["FJ2428", "FJ2438", "FJ2439", "FJ2422", "FJ2423", "FJ2424", "FJ2425"]
# Aorta, Speise- und Luftröhre, Hohlvenen, Lungenstamm: die Lunge liegt seitlich daneben
MITTELFELD = ["FJ3411", "FJ3413", "FJ3427", "FJ2563", "FJ2541", "FJ3645", "FJ3441", "FJ2966"]
# Gefäße, die nur ausgespart werden
SONST = ["FJ3417", "FJ3483", "FJ3564", "FJ3479", "FJ3579", "FJ3486", "FJ3587", "FJ3482", "FJ3583", "FJ3416"]


def wirbel(n):
    return knochen(f"vertebra-{n}")


def brustwand(g, sgn, z_spitze, aeste):
    """Abstand r(z, Winkel) der Innenwand des Brustkorbs von einer Achse je Lungenflügel, dazu rho und Winkel je Voxel."""
    rippen = [knochen(f"costa-{i}", SEITE[sgn]) for i in range(1, 13)]
    wand = baum(rippen + [knochen("cartilago-costalis"), knochen("sternum")] + [wirbel(f"t{i}") for i in range(1, 13)]
                + [wirbel("l1")] + [knochen(f"musculus-intercostales-{n}", SEITE[sgn]) for n in ("intimi", "interni")])
    z0 = z_spitze - 48
    achse = lambda z: (sgn * np.interp(z, [1270, z0], [62, 36]), np.interp(z, [1270, z0], [-86, -76]))
    W = np.linspace(-np.pi, np.pi, 181)[:-1]
    zs = g.z[g.z <= z0 + g.h]
    r = np.full((len(zs), len(W)), np.nan)
    for k, z in enumerate(zs):
        cx, cy = achse(z)
        for j, w in enumerate(W):
            weite = wand.ray_cast(Vector((cx, cy, z)), Vector((math.cos(w), math.sin(w), 0)), 140)[3]
            if weite is not None and weite > 8:
                r[k, j] = weite
    innen = np.cos(W) * sgn < -0.25                  # zur Körpermitte hin begrenzt das Mittelfeld
    for k in range(len(zs)):
        gut = np.isfinite(r[k]) & ~innen
        if gut.sum() > 12:
            luecke = ~np.isfinite(r[k]) & ~innen
            r[k, luecke] = np.interp(W[luecke], W[gut], r[k, gut], period=2 * np.pi)
        r[k, innen & ~np.isfinite(r[k])] = 110 if zs[k] < z0 - 30 else np.nanmedian(r[k, ~innen]) * 0.85
    for j in range(len(W)):
        gut = np.isfinite(r[:, j])
        r[:, j] = np.interp(zs, zs[gut], r[gut, j])
    # Ausreißer (Strahl zwischen zwei Rippen hindurch) kappen, dann glätten
    med = np.median([np.roll(r[np.clip(np.arange(len(zs)) + a, 0, len(zs) - 1)], b, 1)
                     for a in range(-5, 6, 2) for b in range(-4, 5, 2)], axis=0)
    r = np.minimum(r, med + 3)
    # Zipfel zwischen zwei Rippen abschneiden: längs öffnen (erst Kleinst-, dann Größtwert über einen Rippenabstand)
    fenster = lambda a, wahl: wahl.reduce([a[np.clip(np.arange(len(zs)) + v, 0, len(zs) - 1)] for v in range(-7, 8)])
    r = weich(fenster(fenster(r, np.minimum), np.maximum), 2.0)
    r = weich(np.concatenate([r[:, -9:], r, r[:, :9]], 1), 2.6)[:, 9:-9]
    # wo die Segmentbäume bis an die Wand reichen, weicht sie glatt nach außen
    ax, ay = achse(aeste[:, 2])
    k = np.clip(np.round((aeste[:, 2] - zs[0]) / g.h).astype(int), 0, len(zs) - 1)
    j = ((np.arctan2(aeste[:, 1] - ay, aeste[:, 0] - ax) + np.pi) / (2 * np.pi) * len(W)).astype(int) % len(W)
    weit = np.hypot(aeste[:, 0] - ax, aeste[:, 1] - ay) + 7.5
    mehr = np.zeros_like(r)
    np.maximum.at(mehr, (k, j), np.clip(weit - r[k, j], 0, 13))
    rund_um = lambda a: np.concatenate([a[:, -12:], a, a[:, :12]], 1)
    mehr = weich(rang(rund_um(mehr), 6, np.maximum), 5.0)[:, 12:-12]
    r = r + mehr
    cx, cy = achse(g.z)
    dx, dy = g.X - cx[None, None, :].astype(np.float32), g.Y - cy[None, None, :].astype(np.float32)
    rho = np.hypot(dx, dy)
    w = np.arctan2(dy, dx)
    tw = (w + np.pi) / (2 * np.pi) * len(W)
    j = tw.astype(int) % len(W)
    f = tw - np.floor(tw)
    k = np.clip(np.arange(len(g.z)), 0, len(zs) - 1)[None, None, :]
    R = r[k, j] * (1 - f) + r[k, (j + 1) % len(W)] * f
    oben = np.clip((g.Z - z0) / (z_spitze - z0), 0, 1)
    R = (R - 3.5) * np.sqrt(np.maximum(1 - oben**2, 0)) - np.where(g.Z > z_spitze, 50, 0)
    return (rho - R).astype(np.float32), rho, w


def boden(g, sgn, winkel, aeste):
    """Untere Grenze je Voxelsäule: Zwerchfellkuppel und Verlauf der 6. (vorn), 8. (seitlich), 10. Rippe (hinten)."""
    zwerch = baum([lies("FJ3131")])
    hoch = np.full(g.form[:2], np.nan)
    for i, x in enumerate(g.x):
        for j, y in enumerate(g.y):
            ort = zwerch.ray_cast(Vector((x, y, 1330)), Vector((0, 0, -1)), 400)[0]
            if ort is not None:
                hoch[i, j] = ort[2]
    for _ in range(12):                              # kleine Löcher und den Rand fortsetzen
        rand = np.pad(hoch, 1, constant_values=np.nan)
        nachbarn = np.stack([rand[:-2, 1:-1], rand[2:, 1:-1], rand[1:-1, :-2], rand[1:-1, 2:]])
        zahl = np.isfinite(nachbarn).sum(0)
        neu = np.nansum(nachbarn, 0) / np.maximum(zahl, 1)
        hoch = np.where(np.isfinite(hoch), hoch, np.where(zahl > 0, neu, np.nan))
    vorn = ende(knochen("costa-6", SEITE[sgn])[0], (0, -1, 0))[2]
    seit = ende(knochen("costa-8", SEITE[sgn])[0], (sgn, 0, 0))[2]
    hint = ende(knochen("costa-10", SEITE[sgn])[0], (0, 1, 0), 0.1)[2]
    innen = 0 if sgn < 0 else np.pi
    stellen = [(-np.pi / 2, vorn), (np.pi / 2, hint), (np.pi - innen, seit), (innen, (vorn + hint) / 2)]
    wi, zi = zip(*sorted(stellen))
    unten = np.interp(winkel[:, :, np.searchsorted(g.z, 1150)], wi, zi, period=2 * np.pi).astype(np.float32)
    kuppel = np.where(np.isfinite(hoch), hoch + 2.5, -1e4).astype(np.float32)
    tief = weich(rang(np.maximum(unten, kuppel), 2, np.maximum), 4.0)   # glatter Unterrand über dem Zwerchfell
    # tiefer nur dort, wo die Segmentbäume es verlangen
    i = np.clip(np.round(aeste[:, :2] / g.h).astype(int) - g.i0[:2], 0, np.array(g.form[:2]) - 1)
    fehlt = np.zeros(g.form[:2], np.float32)
    np.maximum.at(fehlt, tuple(i.T), np.clip(tief[tuple(i.T)] - (aeste[:, 2] - 9), 0, 22).astype(np.float32))
    return (tief - weich(rang(fehlt, 5, np.maximum), 3.0))[:, :, None]


def spalten(sgn, punkte):
    """Lappenspalten als glatte Flächen, an die Segmentbäume angepasst; liefert Funktionen (x, y, z) -> Abstand mit Vorzeichen."""
    t3 = ende(wirbel("t3")[0], (0, 1, 0))[2]
    c6 = ende(knochen("costa-6", SEITE[sgn])[0], (0, -1, 0))[2]
    c4 = ende(knochen("costa-4", SEITE[sgn])[0], (0, -1, 0))[2]
    teil = lambda l: punkte[sgn, l, "b"][::max(len(punkte[sgn, l, "b"]) // 700, 1)]
    oben = np.concatenate([teil("o")] + ([teil("m")] if sgn < 0 else []))
    unten = teil("u")
    yh, yv = -45.0, -170.0

    def schraeg(P, q):
        x, y, z = P
        zb, zf, c, k = q
        a = (np.abs(x) - 65) / 40
        u = np.clip((y - yh) / (yv - yh), -0.3, 1.3)
        return z - (zb + (zf - zb) * u + 9 * np.sin(np.pi * np.clip(u, 0, 1)) + c * 40 * a + k * a * a)   # leicht gewölbt

    bereiche = (np.arange(-50, 26, 5) + t3, np.arange(-20, 31, 5) + c6, np.arange(-0.6, 0.61, 0.2), np.arange(-12.0, 13, 6))
    beste = None
    for zb in bereiche[0]:
        for zf in bereiche[1]:
            for c in bereiche[2]:
                for k in bereiche[3]:
                    q = (zb, zf, c, k)
                    kosten = (np.clip(4 - schraeg(oben.T, q), 0, 30).mean() + np.clip(4 + schraeg(unten.T, q), 0, 30).mean()
                              + 0.0006 * ((zb - t3) ** 2 + (zf - c6) ** 2) + abs(c) * 0.3 + abs(k) * 0.01)
                    if beste is None or kosten < beste[0]:
                        beste = kosten, q
    q = beste[1]
    print(f"Schräger Spalt {SEITE[sgn]}: hinten z {q[0]:.0f} (T3 {t3:.0f}), vorn z {q[1]:.0f} (6. Rippe {c6:.0f})")
    steil = abs((q[1] - q[0]) / (yv - yh))
    f_schraeg = lambda x, y, z: schraeg((x, y, z), q) / rund(1.0, steil)
    if sgn > 0:
        return f_schraeg, None
    o, m = teil("o"), teil("m")
    o = o[schraeg(o.T, q) > 0]
    waag = lambda P, h: P[2] - (h[0] + h[1] * (P[1] + 110) + h[2] * (np.abs(P[0]) - 65) + 4 * np.sin((P[1] + 110) / 30))
    beste = None
    for zh in np.arange(-25, 26, 3) + c4:
        for c1 in np.arange(-0.2, 0.21, 0.1):
            for c2 in np.arange(-0.3, 0.31, 0.15):
                h = (zh, c1, c2)
                kosten = (np.clip(3 - waag(o.T, h), 0, 30).mean() + np.clip(3 + waag(m.T, h), 0, 30).mean()
                          + 0.002 * (zh - c4) ** 2 + abs(c1) * 4 + abs(c2) * 2)
                if beste is None or kosten < beste[0]:
                    beste = kosten, h
    h = beste[1]
    print(f"Waagerechter Spalt rechts: z {h[0]:.0f} (4. Rippe {c4:.0f})")
    return f_schraeg, lambda x, y, z: waag((x, y, z), h) / rund(1.0, rund(h[1], h[2]))


def lunge():
    g = Gitter((-165, -215, 1040), (165, 30, 1410), 2.0)
    punkte = {k: ecken(*nummern(v)) for k, v in AESTE.items()}
    k = knochen("clavicula", "links")[0]
    z_spitze = max(ende(k, (-1, 0, 0), 0.05)[2] + 27, max(v[:, 2].max() for v in punkte.values()) + 7)   # auch die Spitzenäste passen
    herz = g.vereint(HERZ)
    mitte = g.vereint(MITTELFELD)
    for i in range(1, 13):
        np.minimum(mitte, g.abstand(wirbel(f"t{i}")), out=mitte)
    np.minimum(mitte, g.abstand(wirbel("l1")), out=mitte)
    sonst = g.vereint(SONST)
    hart = np.minimum(np.minimum(herz, mitte), sonst)
    schmal = np.minimum(herz, np.where(np.abs(g.X) < 30, np.minimum(mitte, sonst), 8))
    nachbarn = {"Rippen/Brustbein": (g.vereint([d for i in range(1, 13) for d in dateien(f"costa-{i}")]
                                                  + dateien("cartilago-costalis") + dateien("sternum")), 0.0),
                "Zwerchfell": (g.abstand(lies("FJ3131")), 1.0), "Mittelfeld/Herz": (hart, 0.0)}
    for sgn in (1, -1):
        aeste = np.concatenate([v for (s, _, _), v in punkte.items() if s == sgn])
        wand, rho, winkel = brustwand(g, sgn, z_spitze, aeste)
        unten = boden(g, sgn, winkel, aeste)
        voll = (wand < 0) & (g.Z > unten) & (hart > 3.0) & (g.X * sgn > 2)
        # je Zeile (y, z) alles medial vom äußersten Hindernis weg: die Lunge schmiegt sich an, ohne Finger dazwischen
        innen = np.where(schmal < 3.0, g.X * sgn, -5.0).max(0).astype(np.float32)
        schnitt = rang(rang(innen, 6, np.maximum), 6, np.minimum)
        schnitt = np.maximum(innen, weich(schnitt, 1.5))
        for j in range(len(g.y) - 2, -1, -1):       # nach vorn läuft der Rand schräg zur Mitte, statt als dünner Lappen vorzustehen
            schnitt[j] = np.maximum(schnitt[j], schnitt[j + 1] - 1.8 * g.h)
        schnitt = weich(schnitt, 1.5)
        voll &= g.X * sgn > schnitt[None] + 0.5
        # Vorderer Rand: gerade am Brustbein, unten rund nach außen; links dazwischen die Herzbucht und darunter die Zunge (Lingula)
        c4, c6 = (ende(knochen(f"costa-{i}", SEITE[sgn])[0], (0, -1, 0))[2] for i in (4, 6))
        fein = np.arange(c6 - 60, c4 + 48, 2.0)
        stuetzen = (([c6 - 30, c6 - 14, c6 - 2, c6 + 10, c6 + 24, c6 + 44, c4 - 4, c4 + 14, c4 + 30], [96, 66, 42, 32, 38, 46, 32, 10, 0]) if sgn > 0
                    else ([c6 - 24, c6 - 8, c6 + 8, c6 + 24, c6 + 40], [84, 50, 24, 8, 0]))
        rand = np.interp(g.z, fein, weich(np.interp(fein, *stuetzen), 4.0))
        vorne = np.clip((-108 - g.Y) / 44, 0, 1)
        voll &= g.X * sgn > rand[None, None, :].astype(np.float32) * vorne
        # die Segmentbäume gehören hinein (Lungenwurzel)
        voll |= rang(g.punkte(aeste), 2, np.maximum) & (wand < 1) & (herz > 0.5) & (g.Z > unten - 3)
        hoechst, kleinst = np.maximum, np.minimum
        for wahl in (hoechst,) * 5 + (kleinst,) * 5:              # Buchten schließen
            voll = rang(voll, 1, wahl)
        for wahl in (kleinst,) * 2 + (hoechst,) * 2:              # dünne Stege fort
            voll = rang(voll, 1, wahl)
        voll &= (herz > 0.5) & (wand < 1.5)
        phi = (0.5 - weich(voll.astype(np.float32), 1.8)) * 9.0
        phi = np.maximum(phi, 1.0 - herz)
        # wo Nachbarn hineinragen, weicht die Oberfläche breit und flach zurück statt mit scharfen Schlitzen
        tief = np.maximum.reduce([np.clip(ab + 0.5 - feld, 0, 6) for feld, ab in nachbarn.values()])
        tief = np.where(phi < 1, tief, 0).astype(np.float32)
        phi = phi + 1.15 * weich(rang(tief, 2, np.maximum), 2.5)
        schraeg, waag = spalten(sgn, punkte)
        fs = schraeg(g.X, g.Y, g.Z).astype(np.float32)
        lappen = {"lobus-inferior-pulmonis": beschneiden(phi, fs + 0.7)}
        if waag is None:
            lappen["lobus-superior-pulmonis"] = beschneiden(phi, 0.7 - fs)
        else:
            fw = waag(g.X, g.Y, g.Z).astype(np.float32)
            lappen["lobus-superior-pulmonis"] = beschneiden(beschneiden(phi, 0.7 - fs), 0.7 - fw)
            lappen["lobus-medius-pulmonis"] = beschneiden(beschneiden(phi, 0.7 - fs), 0.7 + fw)
        summe, netze = 0, []
        for teil, feld in lappen.items():
            netz = g.netz(feld, 10, groesstes=True)
            netze.append(netz)
            summe += volumen(*netz)
            schreibe(teil, SEITE[sgn], "lunge", 2, netz)
        alle = np.min(list(lappen.values()), axis=0)
        for name, (feld, ab) in nachbarn.items():
            print(f"  Lunge {SEITE[sgn]} in {name}: {((alle < 0) & (feld < ab)).sum() * g.h**3 / 1000:.1f} cm3")
        huelle = [BVHTree.FromPolygons(e.tolist(), d.tolist()) for e, d in netze]

        def draussen(q):
            """Abstand zur nächsten Lappenfläche, wenn der Punkt in keinem Lappen liegt, sonst 0."""
            weite = math.inf
            for b in huelle:
                ort, n, _, d = b.find_nearest(Vector(q))
                if (Vector(q) - ort).dot(n) <= 0:
                    return 0.0
                weite = min(weite, d)
            return weite
        gesamt, raus, weit = 0, 0, 0
        for (s, lappe, art), P in punkte.items():
            if s != sgn:
                continue
            d = np.array([draussen(q) for q in P])
            aus = P[d > 0]
            weit += int((d > 2).sum())
            n = len(aus)
            grund = [int((g.wert(a, aus) > t).sum()) for a, t in ((wand, 3.0), (-herz, -1.0))] + [int((aus[:, 2] < g.wert(np.broadcast_to(unten, g.form), aus) - 4).sum())]
            print(f"  Äste {SEITE[s]} {lappe}{art}: {100 * n / len(P):.1f} % außerhalb (Wand {grund[0]}, Herz {grund[1]}, unten {grund[2]})")
            gesamt, raus = gesamt + len(P), raus + n
        print(f"LUNGE {SEITE[sgn]}: {summe / 1e6:.2f} Liter, Äste außerhalb {100 * raus / gesamt:.2f} %, davon weiter als 2 mm {100 * weit / gesamt:.2f} %")


# ---------- Hals und Kopf ----------

def schilddruese():
    g = Gitter((-40, -135, 1345), (40, -80, 1425), 0.7)
    sperre = g.vereint(["FJ2541", "FJ2440", "FJ2808", "FJ2563"])
    ring = lies("FJ2440")[0]
    zr = ring[:, 2].min()
    luft = lies("FJ2541")[0]
    lage = lambda z: luft[np.abs(luft[:, 2] - z) < 4]
    mitte = lage(zr - 14)
    cy, vorn, breit = mitte[:, 1].mean(), mitte[:, 1].min(), np.ptp(mitte[:, 0]) / 2
    lappen = {}
    for s in (1, -1):
        f = None
        for z, dx, dy, rx, ry, rz in ((zr - 16, 7.0, -1, 8.5, 8.5, 11), (zr - 4, 7.0, 0, 8.0, 8.5, 13),
                                      (zr + 9, 7.0, 2, 6.0, 6.5, 11), (zr + 16, 7.5, 3, 4.0, 4.5, 7)):
            e = ellipsoid(g, (s * (breit + dx), cy + dy, z), (rx, ry, rz))
            f = e if f is None else verschmelzen(f, e, 6)
        lappen[s] = f
    steg = None
    for t in np.linspace(-1, 1, 9):
        e = ellipsoid(g, (t * (breit + 4), vorn - 1.5 + 5 * t * t, zr - 14 + 2 * t * t), (5, 2.6, 5))
        steg = e if steg is None else verschmelzen(steg, e, 3)
    f = verschmelzen(verschmelzen(lappen[1], lappen[-1], 1), steg, 5)
    netz = g.netz(np.maximum(f, 0.8 - sperre), 8, groesstes=True)
    schreibe("glandula-thyroidea", None, "schilddruese", 2, netz)
    e = netz[0]
    for s in (1, -1):
        n = []
        for z in (zr - 15, zr + 3):
            da = e[(np.abs(e[:, 2] - z) < 3) & (e[:, 0] * s > breit + 2)]
            q = da[da[:, 1].argmax()]
            n.append(bohne(q + (0, 0.7, 0), (0, 0.1, 1), 6.5, 3.2))
        schreibe("glandula-parathyroidea", SEITE[s], "nebenniere", 3, zusammen(n))


def ohrspeichel_und_mandel():
    for s in (1, -1):
        kiefer = lies("FJ3289")[0]
        halb = kiefer[kiefer[:, 0] * s > 30]
        gelenk = ende(halb, (0, 0, 1), 0.02)
        eckig = halb[halb[:, 2] < gelenk[2] - 40]
        winkel = ende(eckig, (0, 1, -1), 0.02)
        kb = baum([lies("FJ3289")])
        g = Gitter((min(s * 30, s * 85), winkel[1] - 45, winkel[2] - 25), (max(s * 30, s * 85), winkel[1] + 30, gelenk[2] + 8), 0.8)
        # Außenfläche des Kiefers je (y, z); dahinter und darüber fortgesetzt
        aussen = np.full((g.form[1], g.form[2]), np.nan)
        for j, y in enumerate(g.y):
            for k, z in enumerate(g.z):
                ort = kb.ray_cast(Vector((s * 120, y, z)), Vector((-s, 0, 0)), 100)[0]
                if ort is not None and ort[0] * s > 30:
                    aussen[j, k] = ort[0] * s
        for k in range(g.form[2]):
            gut = np.isfinite(aussen[:, k])
            if gut.any():
                aussen[:, k] = np.interp(g.y, g.y[gut], aussen[gut, k])
        for j in range(g.form[1]):
            gut = np.isfinite(aussen[j])
            aussen[j] = np.interp(g.z, g.z[gut], aussen[j, gut])
        aussen = weich(aussen.astype(np.float32), 5)
        hy, oz, uz = winkel[1], gelenk[2] - 9, winkel[2] - 6
        # Umriss im Profil: (z, vorn, hinten)
        zu = [uz, uz + 10, uz + 22, uz + 34, oz - 14, oz - 5, oz]
        vo = [hy - 1, hy - 9, hy - 13, hy - 19, hy - 28, hy - 21, hy - 6]
        hi = [hy + 3, hy + 10, hy + 13, hy + 10, hy + 8, hy + 7, hy + 4]
        von, bis = (np.interp(g.z, zu, a).astype(np.float32)[None, :] for a in (vo, hi))
        y, z = g.y.astype(np.float32)[:, None], g.z.astype(np.float32)[None, :]
        umriss = np.maximum(np.maximum(von - y, y - bis), np.maximum(uz - z, z - oz))
        umriss = weich(np.broadcast_to(umriss, aussen.shape).astype(np.float32), 3)
        tiefe = -np.minimum(umriss, 0)
        innen = aussen + 7.0                              # Platz für den Kaumuskel
        hinten = np.clip((g.y.astype(np.float32)[:, None] - (hy - 8)) / 14, 0, 1)
        innen = innen - 9 * hinten                        # hinter dem Kieferast in die Tiefe
        buckel = 0.9 * np.sin(y * 0.55 + 2 * np.sin(z * 0.23)) * np.sin(z * 0.5 + 1.7 * np.sin(y * 0.31))
        dick = 10 * np.sqrt(np.clip(tiefe / 11, 0, 1)) + buckel + 5 * hinten
        X = g.X * s
        phi = np.maximum(np.maximum(innen[None] - X, X - (innen + dick)[None]), umriss[None])
        phi = np.maximum(phi, 1.0 - g.vereint(["FJ3289"]))
        schreibe("glandula-parotidea", SEITE[s], "speicheldruese", 2, g.netz(phi, 8, groesstes=True))

        zunge = lies("FJ2761")[0]
        hinten_z = ende(zunge, (0, 1, 0), 0.05)
        m = np.array([s * 14.5, hinten_z[1] - 2, hinten_z[2] + 6])
        g = Gitter(m - (8, 10, 14), m + (8, 10, 14), 0.5)
        f = ellipsoid(g, m, (4.2, 6.2, 10.2))
        f = f + 0.45 * np.sin(g.Y * 1.5) * np.sin(g.Z * 1.3 + g.X)       # Krypten
        schreibe("tonsilla-palatina", SEITE[s], "lymphe", 3, g.netz(f, 3, groesstes=True))


# ---------- Rückenmark und Nerven ----------

def luecke(b, e, z, weite):
    """y-Mitte des ersten Hohlraums hinter dem vordersten Knochen (Strahl von vorn nach hinten), sonst None."""
    y, treffer = e[:, 1].min() - 5, []
    while len(treffer) < 6 and (ort := b.ray_cast(Vector((0.3, y, z)), Vector((0, 1, 0)))[0]) is not None:
        treffer.append(ort[1])
        y = ort[1] + 0.05
    return next(((a + c) / 2 for a, c in zip(treffer[1::2], treffer[2::2]) if weite < c - a < 30), None)


def kanal():
    """Mitte des Wirbelkanals je Wirbel, von oben nach unten: {name: Punkt}."""
    aus = {}
    for n in [f"c{i}" for i in range(2, 8)] + [f"t{i}" for i in range(1, 13)] + [f"l{i}" for i in range(1, 6)]:
        netz = wirbel(n)
        b = baum([netz])
        e = netz[0]
        mitte = e[np.abs(e[:, 0]) < 4]
        funde = []
        for z in np.linspace(*np.quantile(mitte[:, 2], [0.1, 0.9]), 25):
            if (y := luecke(b, e, z, 9)) is not None:
                funde.append((y, z))
        if funde:
            y = np.median(np.array(funde)[:, 0])
            aus[n] = np.array([0, y, (e[:, 2].min() + e[:, 2].max()) / 2])
    return aus


def rueckenmark():
    mitten = kanal()
    mark = ecken("FJ1769", "FJ1831")
    start = mark[mark[:, 2] < mark[:, 2].min() + 4].mean(0)
    z = np.array([p[2] for p in mitten.values()])
    y = np.array([p[1] for p in mitten.values()])
    y = np.convolve(np.pad(y, 2, "edge"), np.ones(5) / 5, "valid")
    kanal_y = lambda zz: np.interp(zz, z[::-1], y[::-1])
    konus = (wirbel("l1")[0][:, 2].mean() + wirbel("l2")[0][:, 2].mean()) / 2
    zz = np.arange(start[2], konus, -4.0)
    zz = np.append(zz, konus)
    yy = kanal_y(zz)
    ueber = np.clip((zz - (start[2] - 40)) / 40, 0, 1)
    yy = yy * (1 - ueber) + start[1] * ueber
    M = glatt_linie(np.stack([np.zeros_like(zz), yy, zz], 1), 6)
    hoehe = lambda n: wirbel(n)[0][:, 2].mean()
    dick = lambda a, c, w: w * np.exp(-(((zz - (hoehe(a) + hoehe(c)) / 2) / (abs(hoehe(a) - hoehe(c)) / 2 + 6)) ** 2) ** 2)
    hals, lende = dick("c4", "t1", 1.0), dick("t10", "t12", 1.0)
    spitz = np.clip((zz - konus) / 38, 0, 1) ** 0.7 * 0.85 + 0.15
    rx = (5.0 + 1.8 * hals + 0.9 * lende) * spitz
    ry = (4.3 + 0.6 * hals + 0.8 * lende) * spitz
    schreibe("medulla-spinalis", None, "hirnstamm", 5, rohr(M, rx, ry, 20))

    kreuz = lies(dateien("os-sacrum")[0])[0]
    oben_k = kreuz[:, 2].max()
    unten = [mitten[n] for n in ("l2", "l3", "l4", "l5")]
    kb = baum([lies(dateien("os-sacrum")[0])])
    for dz in (8, 22, 36, 50, 64):                     # Kanal im Kreuzbein; wo es zu ist, der Krümmung folgen
        y_k = luecke(kb, kreuz, oben_k - dz, 4)
        if y_k is None or abs(y_k - unten[-1][1]) > 18:
            y_k = unten[-1][1] + 6
        unten.append(np.array([0, y_k, oben_k - dz]))
    weg = kurve([M[-8], M[-3]] + [u for u in unten if u[2] < konus - 8], 5.0)
    zufall = np.random.default_rng(11)
    straenge = []
    for i in range(12):
        w = 2 * np.pi * (i + 0.5) / 12
        ziel_z = weg[-1, 2] + (i % 6) * 17 + (0 if i < 6 else 8)
        P = weg[weg[:, 2] >= ziel_z].copy()
        t = np.linspace(0, 1, len(P))
        r = (2.0 + 2.6 * zufall.random()) * np.minimum(t * 6, 1)
        P[:, 0] += np.cos(w) * r * (1 + 0.5 * t**4)
        P[:, 1] += np.sin(w) * r * 0.5
        P[:, 0] += np.sin(t * 9 + i) * 0.7 * t
        P[-1, 0] += np.sign(np.cos(w)) * 2
        straenge.append(rohr(glatt_linie(P), np.linspace(1.0, 0.7, len(P)), ecken_je=8))
    schreibe("cauda-equina", None, "nerv", 5, zusammen(straenge))


# ---------- Lymphe ----------

def mittellinie(datei, schritt=18.0, achse=2):
    """Mittellinie eines Gefäßes, entlang der Achse von klein nach groß."""
    e, d = lies(datei)
    P = np.concatenate([e, e[d].mean(1)])
    kanten = np.arange(P[:, achse].min(), P[:, achse].max() + schritt, schritt)
    aus = []
    for a, b in zip(kanten[:-1], kanten[1:]):
        da = P[(P[:, achse] >= a) & (P[:, achse] < b)]
        if len(da):
            aus.append((da.min(0) + da.max(0)) / 2)
    return np.array(aus)


def gruppe(teil, seite, schicht, weg, anzahl, streu, hindernis, saat, abstand=4.5):
    """Lymphknoten entlang eines Weges, mit dünnen Verbindungen."""
    zufall = np.random.default_rng(saat)
    linie = kurve(weg, 2.0)
    lang = np.concatenate([[0], np.linalg.norm(np.diff(linie, axis=0), axis=1).cumsum()])
    s = (np.arange(anzahl) + 0.5) / anzahl * lang[-1]
    P = np.stack([np.interp(s, lang, linie[:, a]) for a in range(3)], 1)
    T = np.stack([np.interp(s, lang, np.gradient(linie, axis=0)[:, a]) for a in range(3)], 1)
    P = P + zufall.uniform(-1, 1, P.shape) * streu
    P = frei(P, hindernis, abstand)
    for _ in range(20):                                   # Knoten nicht ineinander
        for i in range(anzahl):
            for j in range(i):
                v = P[i] - P[j]
                n = np.linalg.norm(v)
                if 0 < n < 10:
                    P[i] += v / n * (10 - n) / 2
                    P[j] -= v / n * (10 - n) / 2
    P = frei(P, hindernis, abstand)
    netze = []
    for i in range(anzahl):
        lg = zufall.uniform(7.5, 12)
        netze.append(bohne(P[i], T[i] / np.linalg.norm(T[i]) + zufall.uniform(-0.4, 0.4, 3), lg, lg * zufall.uniform(0.55, 0.68)))
        if i:
            m = (P[i] + P[i - 1]) / 2 + zufall.uniform(-3, 3, 3)
            netze.append(rohr(kurve([P[i - 1], m, P[i]], 2.0), 0.7, ecken_je=6))
    schreibe(teil, seite, "lymphe", schicht, zusammen(netze))
    return P


def bahn(punkte, radius, hindernis=None, abstand=2.0):
    M = kurve(punkte, 4.0)
    if hindernis is not None:
        M = glatt_linie(frei(glatt_linie(frei(M, hindernis, abstand)), hindernis, abstand), 2)
    return rohr(M, radius, ecken_je=8)


def lymphe():
    unterbauch = []
    for s in (1, -1):
        sn = SEITE[s]
        v_jug, a_car = ("FJ3485", "FJ3483") if s > 0 else ("FJ3585", "FJ3564")
        v_ax, v_fem, v_saph, v_bas, v_sub = (("FJ2217", "FJ2102", "FJ2103", "FJ2218", "FJ3486") if s > 0
                                             else ("FJ2269", "FJ2144", "FJ2145", "FJ2270", "FJ3587"))
        hals = baum([lies(n) for n in (v_jug, a_car, "FJ2541", "FJ2808", "FJ3289")]
                    + [knochen("musculus-sternocleidomastoideus", sn), knochen("clavicula", sn)])
        jug = mittellinie(v_jug, 14)
        weg = [p + (s * 7, 2, 0) for p in jug] + [np.array(q) for q in ((s * 36, -100, 1408), (s * 40, -97, 1438), (s * 40, -100, 1458))
                                                   if q[2] > jug[-1][2] + 10]
        gruppe("nodi-lymphoidei-cervicales", sn, 2, weg, 9, (3, 3, 3), hals, 20 + s)

        achsel = baum([lies(v_ax)] + [knochen(f"costa-{i}", sn) for i in range(1, 7)] + [knochen("humerus", sn)])
        ax = mittellinie(v_ax, 20, 0)
        ax = ax if s > 0 else ax[::-1]                     # von der Mitte nach außen
        weg = [ax[1] + (0, 3, -12), ax[len(ax) // 2] + (-s * 4, 4, -22), ax[-2] + (-s * 10, 8, -30), ax[len(ax) // 2] + (-s * 14, -4, -42)]
        gruppe("nodi-lymphoidei-axillares", sn, 2, weg, 10, (6, 7, 6), achsel, 30 + s)

        leiste = baum([lies(v_fem), lies(v_saph), knochen("os-coxae", sn), knochen("femur", sn)])
        fem = mittellinie(v_fem, 15)
        o = fem[-1]
        sa = mittellinie(v_saph, 15)
        a = sa[np.abs(sa[:, 2] - (o[2] - 55)).argmin()]
        weg = [o + (s * 30, -10, 10), o + (s * 12, -14, -2), o + (-s * 6, -14, -14), a + (s * 5, -6, 12), a + (s * 9, -4, -14)]
        leisten = gruppe("nodi-lymphoidei-inguinales", sn, 2, weg, 9, (3, 2, 3), leiste, 40 + s)

        netze = []
        oben = sa[sa[:, 2] > 5]
        ende_ = oben[oben[:, 2] < o[2] - 75]
        for i, (dx, dy) in enumerate(((-4, -3), (3, -5), (5, 3), (-2, 5))):
            d = np.array([s * dx, dy, 0.0])
            wackel = [p + d * (1 + 0.4 * math.sin(p[2] / 70 + i * 2)) for p in ende_]
            start = ende_[0] + (s * (i - 1.5) * 7, -18, -22)
            netze.append(bahn([start] + wackel + [leisten[min(5 + i, len(leisten) - 1)]], 1.0))
        ba = mittellinie(v_bas, 25)
        for i, (dx, dy) in enumerate(((-4, -3), (3, -4), (1, 5))):
            d = np.array([s * dx, dy, 0.0])
            L = [p + d * (1 + 0.4 * math.sin(p[2] / 60 + i * 2)) for p in ba[:-2]]
            netze.append(bahn([L[0] + (s * (i - 1) * 7, -6, -14)] + L + [weg_achsel(s, v_ax, i)], 1.0))
        unterbauch.append((s, leisten, netze))

    # Bauch und Brust
    aorta = mittellinie("FJ1932", 14)
    bauch = baum([lies(n) for n in ("FJ1932", "FJ3659", "FJ3464", "FJ3565")] + [wirbel(f"l{i}") for i in range(1, 6)])
    weg = [p + ((11 if i % 2 else -5), -9 if i % 2 == 0 else -2, 0) for i, p in enumerate(aorta[::2])]
    bauchknoten = gruppe("nodi-lymphoidei-abdominales", None, 4, weg, 10, (3, 2, 4), bauch, 51)
    brust = baum([lies(n) for n in ("FJ2541", "FJ2450", "FJ2539", "FJ3411", "FJ2563", "FJ3645")])
    haupt = ecken("FJ2450", "FJ2539")
    gabel = haupt[np.abs(haupt[:, 0]) < 7]
    g0 = np.array([0, gabel[:, 1].mean(), gabel[:, 2].min()])
    l = haupt[(haupt[:, 0] > 30) & (haupt[:, 0] < 40)].mean(0)
    r = haupt[(haupt[:, 0] < -26) & (haupt[:, 0] > -36)].mean(0)
    luft = lies("FJ2541")[0]
    hoch = lambda z, x: np.array([x, luft[np.abs(luft[:, 2] - z) < 8][:, 1].mean() - 4, z])
    weg = [l + (8, -4, -10), l + (-8, -3, -12), g0 + (4, -5, -6), g0 + (-6, -4, -7), r + (0, -6, -10), r + (-7, -8, 6),
           hoch(g0[2] + 36, -16), hoch(g0[2] + 62, -13)]
    gruppe("nodi-lymphoidei-mediastinales", None, 4, weg, 10, (2, 2, 2), brust, 52)

    for s, leisten, netze in unterbauch:
        iliaca = ("FJ3484", "FJ3465") if s > 0 else ("FJ3568", "FJ3566")
        weg = [leisten[0]]
        for n in iliaca:
            m = mittellinie(n, 22)
            weg += [p + (s * 4, -7, 0) for p in m if p[2] > weg[-1][2] + 8]
        unten = bauchknoten[bauchknoten[:, 2].argsort()][:2]
        weg.append(unten[np.argmax(unten[:, 0] * s)])
        netze.append(bahn(weg, 1.0))
        schreibe("vasa-lymphatica", SEITE[s], "lymphe", 1, zusammen(netze))

    milchgang()


def weg_achsel(s, v_ax, i):
    ax = mittellinie(v_ax, 20, 0)
    ax = ax if s > 0 else ax[::-1]
    return ax[len(ax) // 2 + i - 1] + (-s * 5, 4, -22)


def milchgang():
    hindernis = baum([lies(n) for n in ("FJ1931", "FJ1932", "FJ2563", "FJ3411", "FJ3416", "FJ3479", "FJ3483", "FJ3486", "FJ3485")]
                     + [wirbel(f"t{i}") for i in range(1, 13)] + [wirbel("l1"), wirbel("l2"), knochen("discus-intervertebralis")])
    vorn = {}
    for n in ["l2", "l1"] + [f"t{i}" for i in range(12, 0, -1)]:
        e = wirbel(n)[0]
        mitte = e[np.abs(e[:, 0]) < 6]
        vorn[n] = np.array([0, mitte[:, 1].min(), mitte[:, 2].mean()])
    lage = lambda n, x, dy=-3.5: vorn[n] + (x, dy, 0)
    jug, sub = mittellinie("FJ3485", 8), ecken("FJ3486")
    winkel = sub[sub[:, 0] < sub[:, 0].min() + 8].mean(0) * 0.5 + jug[0] * 0.5
    weg = [lage("l2", -5), lage("l1", -5), lage("t11", -5), lage("t9", -5), lage("t7", -4), lage("t5", 0), lage("t3", 9, -6),
           lage("t1", 16, -8), winkel + (8, 9, 14), winkel + (6, 0, 6), winkel]
    M = kurve(weg, 4.0)
    M[:-6] = frei(M[:-6], hindernis, 2.5)
    M = glatt_linie(M, 5)
    M[:-6] = frei(M[:-6], hindernis, 2.0)
    M = glatt_linie(M, 2)
    zz = M[:, 2]
    zisterne = 2.6 * np.exp(-(((zz - vorn["l1"][2]) / 16) ** 2))
    rad = 1.5 + zisterne * (np.arange(len(M)) < len(M) / 3)
    rad[0] = 0.8
    schreibe("ductus-thoracicus", None, "lymphe", 4, rohr(M, rad))


# ---------- vorhandene Netze teilen, Harnröhre ----------

def teile_netz(datei, h):
    e = lies(datei)[0]
    g = Gitter(e.min(0) - 4, e.max(0) + 4, h)
    return g, g.abstand(lies(datei))


def herzkammern():
    g, wand = teile_netz("FJ2428", 1.4)
    rechts, links = g.abstand(lies("FJ2423"), 40), g.abstand(lies("FJ2422"), 40)
    dr, dl = np.maximum(rechts, 0), np.maximum(links, 0)
    # rechts gehört, was der rechten Höhle näher und dicker als die linke Kammerwand von der linken entfernt ist:
    # so bleibt die Scheidewand bei der linken Kammer
    s = weich(np.minimum(dl - dr, dl - 11.0).astype(np.float32), 4.0)
    schreibe("ventriculus-dexter", None, "herz", 3, g.netz(beschneiden(wand, 0.4 - s), 6, groesstes=True))
    schreibe("ventriculus-sinister", None, "herz", 3, g.netz(beschneiden(wand, s + 0.4), 6, groesstes=True))


def dickdarm():
    ueber = ecken("FJ2599")
    g, f = teile_netz("FJ2566", 1.4)
    # Höhe, in der das Ende des Dünndarms auf den Dickdarm trifft
    kb = baum([lies("FJ2566")])
    nah = np.array([kb.find_nearest(Vector(q))[3] for q in ueber])
    z = ueber[nah <= np.quantile(nah, 0.05)][:, 2].mean()
    print(f"Übergang Dünndarm–Dickdarm: z {z:.0f}")
    schreibe("caecum", None, "darm", 4, g.netz(beschneiden(f, g.Z - (z + 1.6)), 4, groesstes=True))
    schreibe("colon-ascendens", None, "darm", 4, g.netz(beschneiden(f, (z - 1.6) - g.Z), 4, groesstes=True))
    g, f = teile_netz("FJ2567", 1.4)
    schreibe("colon-sigmoideum", None, "darm", 4, g.netz(beschneiden(f, g.Z - 921.6), 4, groesstes=True))
    schreibe("colon-descendens", None, "darm", 4, g.netz(beschneiden(f, 918.4 - g.Z), 4, groesstes=True))


def leber():
    """Das Modell hat die Leber in Segmenten mit Fugen dazwischen. Hier werden die Fugen gefüllt; nur die Furche
    zwischen linkem und rechtem Lappen (Sichelband) bleibt."""
    haelften = [{"lobus-hepatis-dexter": ["FJ2821", "FJ2822", "FJ2823", "FJ2824"], "lobus-quadratus": ["FJ2820"], "lobus-caudatus": ["FJ2816"]},
                {"lobus-hepatis-sinister": ["FJ2818", "FJ2819"]}]
    for haelfte in haelften:
        e = ecken(*sum(haelfte.values(), []))
        g = Gitter(e.min(0) - 6, e.max(0) + 6, 1.4)
        ab = {teil: g.vereint(namen, 10) for teil, namen in haelfte.items()}
        alle = np.minimum.reduce(list(ab.values()))
        voll = rang(rang((alle < 0.7).astype(np.float32), 3, np.maximum), 3, np.minimum)      # Fugen schließen
        phi = np.minimum((0.5 - weich(voll, 1.3)) * 5.0, 9)
        for teil, eigen in ab.items():
            andere = [a for t, a in ab.items() if t != teil]
            feld = beschneiden(phi, (eigen - np.minimum.reduce(andere)) / 2 - 1.6, 1.0) if andere else phi
            schreibe(teil, None, "leber", 3, g.netz(feld, 6, groesstes=True))


def harnroehre():
    blase = lies("FJ3149")[0]
    q = blase[blase[:, 2] < blase[:, 2].min() + 1.5].mean(0)
    M = kurve([q + (0, 0, 1.0), q + (0, 0, -22)], 2.0)
    schreibe("urethra", None, "harnleiter", 5, rohr(M, 3.0, ecken_je=16))


lunge()
schilddruese()
ohrspeichel_und_mandel()
rueckenmark()
lymphe()
herzkammern()
dickdarm()
leber()
harnroehre()

ARG.tabelle.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(tabelle[k], ensure_ascii=False)}' for k in sorted(tabelle)) + "\n}\n",
                       encoding="utf-8", newline="\n")
print(f"FERTIG {len(tabelle)} Dateien, {len({e['teil'] for e in tabelle.values()})} Teile")
