"""Anatomie: Nerven und fehlende Adern als glatte Röhren nachbauen (vereinfacht, etwas dicker als echt).

Reines Python mit numpy. Braucht im Modellordner auch `nachbau/` (Kaumuskeln, siehe nachbau.py):
    python -I scripts/anatomie/nerven_nachbau.py --daten <Modellordner> --aus <Ordner> --tabelle scripts/anatomie/nerven-nachbau.json

Die Lagepunkte kommen aus Knochen, Muskeln und Gefäßen des Modells. Gerechnet wird je Seite im selben Rahmen
(x > 0 = außen): Für rechts werden die rechten Teile gespiegelt gelesen und das Ergebnis zurückgespiegelt.
So passt jede Seite zu ihren eigenen Knochen und Modelladern. Millimeter; y = hinten (vorn negativ), z = oben.
"""
import argparse, json, time
from collections import defaultdict
from pathlib import Path

import numpy as np

p = argparse.ArgumentParser()
for n in ("daten", "aus", "tabelle"):
    p.add_argument("--" + n, required=True, type=Path)
ARG = p.parse_args()
HIER = Path(__file__).parent
START = time.time()
TAB = {}
for n in ("teile", "muskeln", "muskeln-nachbau", "organe", "gefaesse"):
    TAB.update({k: e for k, e in json.loads((HIER / f"{n}.json").read_text(encoding="utf-8")).items() if e})
DATEI = {}
for o in ("bp3d-partof", "bp3d-muskeln", "bp3d-organe-isa", "bp3d-zaehne", "nachbau"):     # nachbau = Ausgabe von nachbau.py (Kaumuskeln)
    for d in sorted((ARG.daten / o).glob("*.obj")):
        DATEI.setdefault(d.stem, d)
INDEX = defaultdict(list)                     # (teil, seite) -> Dateien
for k, e in TAB.items():
    if e and k in DATEI:
        INDEX[e["teil"], e.get("seite")].append(k)


# ---------- Modellteile lesen ----------

_roh, _teil = {}, {}


def lies(k):
    if k not in _roh:
        v, f = [], []
        for z in DATEI[k].read_text(errors="replace").splitlines():
            if z.startswith("v "):
                v.append(z.split()[1:4])
            elif z.startswith("f "):
                i = [int(x.split("/")[0]) - 1 for x in z.split()[1:]]
                f += [(i[0], i[j], i[j + 1]) for j in range(1, len(i) - 1)]
        _roh[k] = np.array(v, float), np.array(f, int)
    return _roh[k]


def netz(namen, s):
    """Ecken und Dreiecke der genannten Teile einer Seite (und der unpaarigen), für s = -1 gespiegelt."""
    schl = (tuple(namen.split()), s)
    if schl not in _teil:
        V, F, n = [], [], 0
        for t in schl[0]:
            if any((x, z) in INDEX for x in ["musculus-" + t] for z in ("links", "rechts", None)):
                t = "musculus-" + t
            dateien = INDEX.get((t, "links" if s > 0 else "rechts"), []) + INDEX.get((t, None), [])
            assert dateien, (t, s)
            for k in dateien:
                v, f = lies(k)
                V.append(v * (s, 1, 1))
                F.append(f + n)
                n += len(v)
        _teil[schl] = np.concatenate(V), np.concatenate(F)
    return _teil[schl]


def ecken(namen, s):
    return netz(namen, s)[0]


def rand(V, richtung, tief=1.5):
    """Mitte der Ecken, die in `richtung` am weitesten liegen."""
    d = V @ (np.asarray(richtung, float) / np.linalg.norm(richtung))
    return V[d > d.max() - tief].mean(0)


def scheibe(V, z, dicke=3.0):
    for w in (1, 2, 4, 8):
        m = np.abs(V[:, 2] - z) < dicke * w
        if m.sum() > 3:
            return V[m]
    return V[np.argsort(np.abs(V[:, 2] - z))[:20]]


def mitte(V, z):
    """Mitte und halbe Ausdehnung (x, y) des Teils in Höhe z."""
    S = scheibe(V, z)
    lo, hi = S.min(0), S.max(0)
    return np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, z]), (hi - lo)[:2] / 2


def spur(V, zs, start, weit=12.0):
    """Mittellinie einer Ader: je Höhe die Mitte der Ecken nahe beim vorigen Punkt."""
    q, aus = np.asarray(start, float), []
    for z in zs:
        S = V[np.abs(V[:, 2] - z) < 3.5]
        if len(S):
            d = np.linalg.norm(S[:, :2] - q[:2], axis=1)
            if d.min() < weit:
                S = S[d < d.min() + 6]
                q = np.array([*((S[:, :2].min(0) + S[:, :2].max(0)) / 2), z])
                aus.append(q)
    assert aus, ("keine Spur", zs[0], start)
    return np.array(aus)


def aderende(V, oben):
    """Mitte und Radius eines Adernstumpfs am oberen oder unteren Ende."""
    z = V[:, 2].max() if oben else V[:, 2].min()
    S = V[np.abs(V[:, 2] - z) < 2.5]
    c = (S.min(0) + S.max(0)) / 2
    return np.array([c[0], c[1], z - 1.5 if oben else z + 1.5]), float(np.mean(S[:, :2].max(0) - S[:, :2].min(0)) / 2)


def am(P, z):
    """Punkt einer (nach z geordneten) Spur in Höhe z."""
    o = np.argsort(P[:, 2])
    return np.array([np.interp(z, P[o, 2], P[o, 0]), np.interp(z, P[o, 2], P[o, 1]), z])


# ---------- Lage zu Knochen und Oberflächen ----------

class Knochen:
    """Innen-Prüfung: Strahl nach oben, je Knochen die Durchstöße zählen (Dreiecke in einem xy-Raster)."""
    ZELLE = 3.0

    def __init__(self, s):
        namen, T, nr = [], [], []
        for (t, seite), dateien in INDEX.items():
            for k in dateien:
                if TAB[k].get("gewebe") != "knochen":
                    continue
                v, f = lies(k)
                if t not in namen:
                    namen.append(t)
                T.append((v * (s, 1, 1))[f])
                nr.append(np.full(len(f), namen.index(t) * 4 + {"links": 0, "rechts": 1, None: 2}[seite]))
        self.namen, self.T, self.nr = namen, np.concatenate(T), np.concatenate(nr)
        # Hüllquader je Knochen: nicht ganz dichte Netze (Schädeldecke) täuschen sonst weit darunter ein Innen vor
        self.kasten = {}
        for x in np.unique(self.nr):
            Q = self.T[self.nr == x].reshape(-1, 3)
            self.kasten[x] = Q.min(0), Q.max(0)
        lo = np.floor(self.T[:, :, :2].min(1) / self.ZELLE).astype(int)
        n = np.floor(self.T[:, :, :2].max(1) / self.ZELLE).astype(int) - lo + 1
        anz = n[:, 0] * n[:, 1]
        tri = np.repeat(np.arange(len(anz)), anz)
        lauf = np.arange(anz.sum()) - np.repeat(np.cumsum(anz) - anz, anz)
        schl = self.schluessel(lo[tri, 0] + lauf % n[tri, 0], lo[tri, 1] + lauf // n[tri, 0])
        o = np.argsort(schl, kind="stable")
        self.schl, self.tri = schl[o], tri[o]

    @staticmethod
    def schluessel(i, j):
        return (i + 4096) * 8192 + j + 4096

    def in_welchem(self, P):
        """Je Punkt der Name des Knochens, in dem er liegt, sonst None."""
        P = np.asarray(P, float) + (0.0137, 0.0071, 0)      # nicht genau auf Kanten
        k = self.schluessel(*np.floor(P[:, :2] / self.ZELLE).astype(int).T)
        a, b = np.searchsorted(self.schl, k), np.searchsorted(self.schl, k, "right")
        aus = [None] * len(P)
        for i in np.flatnonzero(b > a):
            T = self.T[self.tri[a[i]:b[i]]]
            u, v, w = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0], P[i] - T[:, 0]
            det = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
            det = np.where(np.abs(det) < 1e-9, np.inf, det)
            s = (w[:, 0] * v[:, 1] - w[:, 1] * v[:, 0]) / det
            t = (u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]) / det
            hoch = (s >= 0) & (t >= 0) & (s + t <= 1) & (s * u[:, 2] + t * v[:, 2] > w[:, 2])
            if hoch.any():
                nr, zahl = np.unique(self.nr[self.tri[a[i]:b[i]]][hoch], return_counts=True)
                for x, z in zip(nr, zahl):
                    if z % 2 and (P[i] > self.kasten[x][0]).all() and (P[i] < self.kasten[x][1]).all():
                        aus[i] = self.namen[x // 4]
                        break
        return aus


KNOCHEN = {s: Knochen(s) for s in (1, -1)}
KUGEL = np.concatenate([np.zeros((1, 3)), np.eye(3), -np.eye(3)])


def tief_drin(P, s, frei=()):
    """Je Punkt: Name des Knochens, wenn er mehr als 1 mm tief darin liegt (frei = Kanäle und Löcher)."""
    K = KNOCHEN[s]
    aus = K.in_welchem(P)
    kand = [i for i, n in enumerate(aus) if n and not n.startswith(tuple(frei) or ("\0",))]
    res = [None] * len(P)
    if kand:
        Q = (P[kand][:, None] + KUGEL[None, 1:]).reshape(-1, 3)
        drin = np.array([n is not None for n in K.in_welchem(Q)]).reshape(-1, 6)
        for i, d in zip(kand, drin):
            if d.all():
                res[i] = aus[i]
    return res


def treffer(V, F, von, richtung):
    """Erster Treffer eines Strahls (Möller-Trumbore) als Weite, sonst None."""
    r = np.asarray(richtung, float) / np.linalg.norm(richtung)
    T = V[F]
    q = T.mean(1) - von
    T = T[np.linalg.norm(q - np.outer(q @ r, r), axis=1) < 14]
    if not len(T):
        return None
    a, b = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    h = np.cross(r, b)
    det = (a * h).sum(1)
    det = np.where(np.abs(det) < 1e-9, np.inf, det)
    w = von - T[:, 0]
    u = (w * h).sum(1) / det
    q = np.cross(w, a)
    v = q @ r / det
    t = (b * q).sum(1) / det
    t = t[(u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0)]
    return t.min() if len(t) else None


def auf(punkte, namen, s, richtung, abstand, weit=40.0):
    """Schiebt Punkte entlang `richtung` nach außen, bis sie `abstand` über den genannten Teilen liegen."""
    V, F = netz(namen, s)
    r = np.asarray(richtung, float) / np.linalg.norm(richtung)
    aus = np.array(punkte, float)
    for i, q in enumerate(aus):
        t = treffer(V, F, q + r * 60, -r)
        if t is not None and 0 < 60 - t + abstand < weit:
            aus[i] = q + r * (60 - t + abstand)
    return aus


# ---------- Röhren ----------

def kurve(P, schritt=1.5):
    """Zentripetale Catmull-Rom-Kurve durch die Punkte, gleichmäßig abgetastet."""
    P = np.asarray(P, float)
    P = P[np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 0.5]]
    Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    teile = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]
        t1 = max(np.linalg.norm(b - a) ** 0.5, 1e-3)
        t2 = t1 + max(np.linalg.norm(c - b) ** 0.5, 1e-3)
        t3 = t2 + max(np.linalg.norm(d - c) ** 0.5, 1e-3)
        t = np.linspace(t1, t2, max(int(np.linalg.norm(c - b) / 0.5), 2), endpoint=False)[:, None]
        A1 = a + (b - a) * t / t1
        A2 = b + (c - b) * (t - t1) / (t2 - t1)
        A3 = c + (d - c) * (t - t2) / (t3 - t2)
        B1 = A1 + (A2 - A1) * t / t2
        B2 = A2 + (A3 - A2) * (t - t1) / (t3 - t1)
        teile.append(B1 + (B2 - B1) * (t - t1) / (t2 - t1))
    return gleichmaessig(np.concatenate(teile + [P[-1:]]), schritt)


def gleichmaessig(P, schritt=1.5):
    s = np.r_[0, np.linalg.norm(np.diff(P, axis=0), axis=1).cumsum()]
    t = np.linspace(0, s[-1], max(int(round(s[-1] / schritt)) + 1, 3))
    return np.stack([np.interp(t, s, P[:, i]) for i in range(3)], 1)


def winkel(P):
    d = np.diff(P, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    return np.degrees(np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1)))


def entknicken(P, grenze=20.0):
    for _ in range(400):
        w = winkel(P)
        if not len(w) or w.max() < grenze:
            break
        m = np.zeros(len(P), bool)
        for i in np.flatnonzero(w >= grenze):
            m[max(i - 1, 1):min(i + 4, len(P) - 1)] = True
        Q = P.copy()
        Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        P = np.where(m[:, None], Q, P)
    return P


RINGE = np.linspace(0, 2 * np.pi, 49)[:-1].reshape(3, -1).T.ravel()
VERSATZ = np.array([(np.cos(w) * r, np.sin(w) * r) for r in (0.8, 1.6, 2.5, 3.5, 4.5, 6, 7.5, 9, 11, 13, 16) for w in np.arange(12) * np.pi / 6])


def ausweichen(P, r, s, frei):
    """Schiebt Punkte der Mittellinie aus den Knochen (quer zur Laufrichtung, kürzester Weg)."""
    K = KNOCHEN[s]
    dick = lambda q, rr: (q[:, None] + KUGEL[None] * rr[:, None, None]).reshape(-1, 3)
    for runde in range(3):
        drin = np.array([n is not None and not n.startswith(tuple(frei) or ("\0",)) for n in K.in_welchem(dick(P, r * 0.7))]).reshape(len(P), 7)
        boese = np.flatnonzero(drin.sum(1) > 0)
        boese = boese[(boese > 0) & (boese < len(P) - 1)]
        if not len(boese):
            break
        schub = np.zeros_like(P)
        for i in boese:
            t = P[i + 1] - P[i - 1]
            t /= np.linalg.norm(t)
            a = np.cross(t, (0, 0, 1) if abs(t[2]) < 0.9 else (1, 0, 0))
            a /= np.linalg.norm(a)
            b = np.cross(t, a)
            Q = P[i] + VERSATZ[:, :1] * a + VERSATZ[:, 1:] * b
            frei_q = [n is None or n.startswith(tuple(frei) or ("\0",)) for n in K.in_welchem(Q)]
            if any(frei_q):
                d = Q[np.argmax(frei_q)] - P[i]
                schub[i] = d * (1 + r[i] * 0.7 / max(np.linalg.norm(d), 0.1))
        # Schub in die Nachbarschaft auslaufen lassen, damit keine Zacken entstehen
        weich = schub.copy()
        for k in range(1, 7):
            for q in (np.roll(schub, k, 0), np.roll(schub, -k, 0)):
                q = q * (1 - k / 7)
                weich = np.where((np.linalg.norm(q, axis=1) > np.linalg.norm(weich, axis=1))[:, None], q, weich)
        weich[[0, -1]] = 0
        P = entknicken(P + weich, 24)
    return entknicken(P, 22)


RICHTUNG = np.array([(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z], float)
RICHTUNG /= np.linalg.norm(RICHTUNG, axis=1, keepdims=True)
NAHE = np.concatenate([RICHTUNG * w for w in (1.5, 2.5, 3.5, 4.5, 6, 7.5, 9, 11)])


def freier_punkt(q, s, frei):
    """Nächster Punkt neben den Knochen (mit 1,5 mm Luft). Gleiche Eingabe -> gleicher Punkt, Anschlüsse bleiben dicht."""
    K = KNOCHEN[s]
    ohne = tuple(frei) or ("\0",)
    passt = lambda Q: np.array([n is None or n.startswith(ohne) for n in K.in_welchem(Q)])
    q = np.asarray(q, float)
    if passt(q + KUGEL * 1.5).all():
        return q
    Q = q + NAHE
    for i in np.flatnonzero(passt(Q)):
        if passt(Q[i] + KUGEL * 1.5).all():
            return Q[i]
    return q


class Teil:
    """Ein Teil einer Seite: beliebig viele Röhren (Stamm und Äste) in einem Netz."""

    def __init__(self, teil, gewebe, schicht, s, name=None, unpaarig=False):
        self.teil, self.gewebe, self.schicht, self.s = teil, gewebe, schicht, s
        self.name, self.unpaarig = name or teil, unpaarig
        self.V, self.F, self.pfade, self.enden = [], [], [], []
        TEILE.append(self)

    def rohr(self, punkte, d0, d1=None, spitz=(False, True), frei=(), raus=True, knoten=(), flach=None, als=""):
        """Röhre durch die Punkte, Durchmesser d0 -> d1. knoten: [(Punkt, Radius, halbe Länge)] verdickt örtlich;
        flach: (Punkt, Faktor, halbe Länge) drückt den Querschnitt dort breit (Ganglion). Gibt die Mittellinie zurück."""
        d1 = d0 if d1 is None else d1
        if raus:
            # spitze (freie) Enden und Zwischenpunkte ausweichen lassen; Anschlussenden bleiben, wo sie definiert sind
            punkte = [q if (i == 0 and not spitz[0]) or (i == len(punkte) - 1 and not spitz[1]) else freier_punkt(q, self.s, frei)
                      for i, q in enumerate(punkte)]
        P = entknicken(kurve(punkte), 22)
        lang = lambda Q: np.r_[0, np.linalg.norm(np.diff(Q, axis=0), axis=1).cumsum()]
        if raus:
            s = lang(P)
            P = ausweichen(P, (d0 + (d1 - d0) * s / s[-1]) / 2, self.s, frei)
            P = entknicken(gleichmaessig(P), 23)
        s = lang(P)
        r = (d0 + (d1 - d0) * s / s[-1]) / 2
        for q, rk, halb in knoten:
            i = np.argmin(np.linalg.norm(P - q, axis=1))
            r = np.maximum(r, rk * np.sqrt(np.clip(1 - ((s - s[i]) / halb) ** 2, 0, 1)))
        for seite, x in zip(spitz, (s, s[-1] - s)):
            if seite:
                r = r * np.clip(0.3 + 0.7 * x / min(10, s[-1] / 2), 0.3, 1)
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        a = np.cross(T[0], (0, 0, 1) if abs(T[0][2]) < 0.9 else (1, 0, 0))
        N = np.empty_like(P)
        for i, t in enumerate(T):
            a = a - t * (a @ t)
            a /= np.linalg.norm(a)
            N[i] = a
        B = np.cross(T, N)
        w = np.linspace(0, 2 * np.pi, 9)[:-1]
        R = (np.cos(w)[None, :, None] * N[:, None] + np.sin(w)[None, :, None] * B[:, None]) * r[:, None, None]
        if flach:
            q, faktor, halb = flach
            i = np.argmin(np.linalg.norm(P - q, axis=1))
            f = 1 + (faktor - 1) * np.clip(1 - ((s - s[i]) / halb) ** 2, 0, 1)
            R[:, :, 2] /= f[:, None]
        O = P[:, None] + R
        n, m = len(P), sum(len(v) for v in self.V)
        nr = m + np.arange(n * 8).reshape(n, 8)
        q = np.stack([nr[:-1], np.roll(nr[:-1], -1, 1), np.roll(nr[1:], -1, 1), nr[1:]], -1).reshape(-1, 4)
        spitzen = np.array([P[0] - T[0] * r[0] * 0.6, P[-1] + T[-1] * r[-1] * 0.6])
        e0, e1 = m + n * 8, m + n * 8 + 1
        self.V.append(np.concatenate([O.reshape(-1, 3), spitzen]))
        self.F += q.tolist()
        self.F += [[e0, nr[0, (j + 1) % 8], nr[0, j]] for j in range(8)]
        self.F += [[e1, nr[-1, j], nr[-1, (j + 1) % 8]] for j in range(8)]
        self.pfade.append((als, P, tuple(frei)))
        self.enden += [(len(self.pfade) - 1, P[i], r[i]) for i, spitze in zip((0, -1), spitz) if not spitze]
        return P


TEILE = []


def an(P, q):
    """Nächster Punkt der Mittellinie: dort setzt ein Ast an."""
    return P[np.argmin(np.linalg.norm(P - np.asarray(q, float), axis=1))]


def ast(T, P, ziele, d0, d1, **kw):
    """Ast vom Punkt der Mittellinie P, der dem ersten Ziel am nächsten liegt (ohne die spitzen Enden)."""
    kw.setdefault("raus", True)
    return T.rohr([an(P, ziele[0]), *ziele[1:]], d0, d1, **kw)


def v(*x):
    return np.array(x, float)


# ---------- Gemeinsame Lagepunkte ----------

def scheiben():
    """Bandscheiben von C2/3 bis L5/S1: (Höhe, Mitte y, halbe Breite, halbe Tiefe)."""
    aus = []
    for k in INDEX["discus-intervertebralis", None]:
        V = lies(k)[0]
        lo, hi = V.min(0), V.max(0)
        aus.append(((lo[2] + hi[2]) / 2, (lo[1] + hi[1]) / 2, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2))
    return sorted(aus, reverse=True)


D = scheiben()
assert len(D) == 23


def foramen(s):
    """Zwischenwirbellöcher: Name -> (innen, außen). C3 liegt in Höhe C2/3, C8 in C7/T1, T1 in T1/2 ..."""
    namen = [f"C{i}" for i in range(3, 9)] + [f"T{i}" for i in range(1, 13)] + [f"L{i}" for i in range(1, 6)]
    aus = {}
    for n, (z, y, bx, ty) in zip(namen, D):
        hin = y + ty + 3
        oben = 5 if n[0] == "T" else 0                  # in Brusthöhe über das Rippenköpfchen hinweg
        aus[n] = (v(6, hin + 2, z + 4 + oben), v(bx + (7 if n[0] == "C" else 6), hin - 1, z + 1 + oben))
    for n, wirbel in (("C1", "vertebra-c1"), ("C2", "vertebra-c2")):
        V = ecken(wirbel, s)
        z = V[:, 2].max() - 5 if n == "C1" else ecken("vertebra-c1", s)[:, 2].min() + 2
        if n == "C2":
            z = D[0][0] + 18
        y = D[0][1] + D[0][3] + 6
        aus[n] = (v(7, y + 3, z + 2), v(21, y - 1, z))
    K = ecken("os-sacrum", s)
    oben, unten = K[:, 2].max(), K[:, 2].min()
    for i, anteil in enumerate((0.27, 0.42, 0.56, 0.68)):
        z = oben - anteil * (oben - unten)
        S = scheibe(K, z, 2)
        S = S[(S[:, 0] > 8) & (S[:, 0] < 24)]
        y = S[:, 1].min() if len(S) else mitte(K, z)[0][1]
        aus[f"S{i + 1}"] = (v(10, y + 9, z + 6), v(18, y - 4, z - 2))
    return aus


# ---------- Adern ----------

def adern(s):
    cca = ecken("arteria-carotis-communis", s)
    cca0, rc = aderende(cca, True)
    ica1, ri = aderende(ecken("arteria-carotis-interna", s), False)
    schild = ecken("cartilago-thyroidea", s)
    oben = schild[:, 2].max()
    gabel = cca0 * 0.25 + ica1 * 0.75
    gabel[2] = min(oben - 3, ica1[2] - 9)
    c = Teil("arteria-carotis-communis", "arterie", 3, s)
    A = c.rohr([cca0 - (0, 0, 2), cca0 * 0.5 + gabel * 0.5, gabel], 2 * rc, 2 * rc, spitz=(False, False))
    i = Teil("arteria-carotis-interna", "arterie", 3, s)
    B = i.rohr([gabel, (gabel + ica1) / 2 + (1, 1, 0), ica1 + (0, 0, 2)], 2 * ri + 0.5, 2 * ri, spitz=(False, False))

    U = ecken("mandibula", s)
    T = ecken("os-temporale", s)
    ohr = rand(U[(U[:, 0] > 25)], (0, 0, 1))                      # Gelenkkopf des Unterkiefers
    winkel_u = rand(U[U[:, 0] > 25], (0, 1, -1), 3)               # Kieferwinkel
    e = Teil("arteria-carotis-externa", "arterie", 3, s)
    weg = [gabel, gabel + (3, -6, 9), v(winkel_u[0] - 14, winkel_u[1] - 6, winkel_u[2] - 2),
           v(winkel_u[0] - 6, winkel_u[1] - 1, winkel_u[2] + 16), v(ohr[0] + 3, ohr[1] + 9, ohr[2] - 18),
           v(ohr[0] + 8, ohr[1] + 9, ohr[2] + 1)]
    schlaefe = auf([v(ohr[0] + 6, ohr[1] + 7, ohr[2] + 22), v(ohr[0] + 4, ohr[1], ohr[2] + 42), v(ohr[0] + 2, ohr[1] - 10, ohr[2] + 62),
                    v(ohr[0] - 2, ohr[1] - 14, ohr[2] + 80)], "os-temporale os-parietale os-frontale os-sphenoidale temporalis", s, (1, 0, 0), 2.5)
    E = e.rohr(weg + list(schlaefe), 4.6, 1.5)
    ast(e, E, [schlaefe[1], schlaefe[1] + (-3, -16, 8), *auf([schlaefe[1] + (-9, -32, 20)], "os-frontale os-sphenoidale os-parietale", s, (1, -0.3, 0), 5)], 1.8, 1.2)

    # Gesichtsarterie: unter dem Kiefer nach vorn, vor dem Masseter über den Rand, zum inneren Augenwinkel
    M = ecken("masseter", s)
    vorn_unten = rand(M, (0, -1, -1), 3)
    kante = scheibe(U[(np.abs(U[:, 1] - (vorn_unten[1] - 5)) < 4) & (U[:, 0] > 10)], 0, 1e4)
    kante = v(np.percentile(kante[:, 0], 90), vorn_unten[1] - 5, kante[:, 2].min())
    auge = ecken("sclera", s).mean(0)
    Z = ecken("maxilla", s)
    gesicht = [v(kante[0] + 1, kante[1] + 1, kante[2] + 3), v(kante[0] - 2, kante[1] - 9, kante[2] + 14),
               v(30, rand(Z[Z[:, 0] > 5], (0, -1, 0))[1] + 6, kante[2] + 24), v(21, -170, auge[2] - 36),
               v(17, -172, auge[2] - 22), v(13, -170, auge[2] - 4), v(11, -168, auge[2] + 4)]
    wo = "mandibula maxilla os-zygomaticum os-nasale os-frontale buccinator orbicularis-oris"
    gesicht = auf(gesicht, wo, s, (0.45, -1, 0), 4.5)
    zacke = np.array([(1.6 if k % 2 else -1.6, 0, 0) for k in range(len(gesicht) * 2 - 1)])
    fein = kurve(gesicht, np.linalg.norm(np.diff(gesicht, axis=0), axis=1).sum() / (len(zacke) - 1))[:len(zacke)]
    fein = fein + zacke[:len(fein)] * (1, 0, 0) + zacke[:len(fein)][:, [1, 0, 2]] * 0.6
    f = Teil("arteria-facialis", "arterie", 3, s)
    start = an(E, gabel + (3, -4, 20))
    F = f.rohr([start, start + (-1, -12, 3), v(kante[0] - 9, kante[1] + 6, kante[2] + 1), v(kante[0] - 1, kante[1] + 2, kante[2] - 3), *fein], 3, 1.4)

    # Wirbelarterie: von der Schlüsselbeinarterie zum unteren Ende des Modellstücks
    sub = ecken("arteria-subclavia", s)
    S = sub[np.abs(sub[:, 0] - 27) < 3]
    von = (S.min(0) + S.max(0)) / 2
    VA = ecken("arteria-vertebralis", s)
    tief = VA[:, 2].min()
    S = VA[VA[:, 2] < tief + 2.5]
    ziel = (S.min(0) + S.max(0)) / 2
    w = Teil("arteria-vertebralis", "arterie", 3, s)
    W = w.rohr([von, von * 0.65 + ziel * 0.35 + (0, 6, 4), von * 0.2 + ziel * 0.8 + (0, 1, -2), ziel + (0, 0, 2)],
               4.2, 3.8, spitz=(False, False), frei=("vertebra",))

    # Wadenbeinarterie: aus der hinteren Schienbeinarterie, hinten innen am Wadenbein
    atp = ecken("arteria-tibialis-posterior", s)
    fi = ecken("fibula", s)
    hoch = atp[:, 2].max()
    P = spur(atp, np.arange(hoch - 2, 0, -8), aderende(atp, True)[0], 25)
    weg = [am(P, hoch - 20), am(P, hoch - 45)]
    for z in np.linspace(hoch - 110, fi[:, 2].min() + 30, 5):
        m, h = mitte(fi, z)
        weg.append(m + (-h[0] - 2.5, h[1] + 2.5, 0))
    Teil("arteria-fibularis", "arterie", 3, s).rohr(weg, 3.4, 1.6)

    # Drosselvenen und Gesichtsvene
    vji = ecken("vena-jugularis-interna", s)
    j0, rj = aderende(vji, True)
    loch = jugularloch(s)
    ji = Teil("vena-jugularis-interna", "vene", 2, s)
    J = ji.rohr([j0 - (0, 0, 2), j0 * 0.67 + ica1 * 0.33 + (4, 1, 0), j0 * 0.33 + ica1 * 0.67 + (8, 2, 0), ica1 + (10, 5, 4), loch],
                2 * rj, 7.5, spitz=(False, False), frei=("os-temporale", "os-occipitale"))
    hinten = [q + (3.0, 4.5, 0) for q in F[::-8] if q[2] > kante[2] - 2]
    fv = Teil("vena-facialis", "vene", 1, s)
    fv.rohr([*hinten, kante + (3, 8, 2), v(kante[0] - 8, kante[1] + 18, kante[2] - 6), an(J, (j0 + ica1) / 2)], 1.8, 3.4, spitz=(True, False))

    k = ecken("clavicula", s)
    vs = ecken("vena-subclavia", s)
    unten = rand(vs[np.abs(vs[:, 0] - 48) < 4], (0, 0, 1))
    sk = [v(winkel_u[0] + 2, winkel_u[1] + 2, winkel_u[2] + 2)]
    scm = []
    for t in (0.15, 0.35, 0.55, 0.75, 0.9):
        z = winkel_u[2] + (unten[2] + 12 - winkel_u[2]) * t
        x = winkel_u[0] + (unten[0] - winkel_u[0]) * t
        scm.append(v(x, mitte(ecken("sternocleidomastoideus", s), z)[0][1] - 4, z))
    scm = auf(scm, "sternocleidomastoideus", s, (1, -0.7, 0), 2.5)
    schl = rand(k[np.abs(k[:, 0] - unten[0]) < 4], (0, 1, 0))
    Teil("vena-jugularis-externa", "vene", 1, s).rohr(sk + list(scm) + [v(unten[0], schl[1] + 2, schl[2] + 6), unten - (0, 0, 3)], 2.6, 4, spitz=(True, False))
    return dict(cca=A, ica=B, jug=J, ica1=ica1, gabel=gabel, cca0=cca0, j0=j0, ohr=ohr, winkel=winkel_u, facialis=F, vertebralis=W)


def jugularloch(s):
    """Drosselvenenloch: hinter und außen neben dem Eintritt der inneren Halsschlagader in den Schädel."""
    ica = ecken("arteria-carotis-interna", s)
    q = aderende(ica, False)[0]
    return v(q[0] + 8, q[1] + 19, 1476)


# ---------- Hirnnerven ----------

def nerv(name, s, **kw):
    return Teil(name, "nerv", 4, s, **kw)


def hirn(namen, x, z, vorn=True, weit=4):
    V = np.concatenate([lies(k)[0] for t in namen.split() for (tt, _), ks in INDEX.items() if tt == t for k in ks])
    for w in (weit, 2 * weit, 4 * weit):
        S = V[(np.abs(V[:, 0] - x) < w) & (np.abs(V[:, 2] - z) < w)]
        if len(S):
            break
    return v(x, S[:, 1].min() if vorn else S[:, 1].max(), z)


def fj(k, s, richtung):
    """Ecken eines Augenhöhlenteils (Dateinamen der linken Seite; rechts das Gegenstück gleichen Namens)."""
    paare = {"FJ1312": "FJ1363", "FJ1321": "FJ1372", "FJ1293": "FJ1344", "FJ1304": "FJ1355"}
    V = lies(k if s > 0 else paare[k])[0] * (s, 1, 1)
    return rand(V, richtung, 2)


def kopfnerven(s, a):
    U = ecken("mandibula", s)
    pons = lambda x, z, vorn=True: hirn("pons", x * s, z, vorn) * (s, 1, 1)
    medulla = lambda x, z, vorn=True: hirn("medulla-oblongata", x * s, z, vorn) * (s, 1, 1)
    mitte_h = hirn("mesencephalon", 4 * s, 1533) * (s, 1, 1)
    schaedel = ("os-sphenoidale", "os-temporale", "os-occipitale")

    n = nerv("nervus-oculomotorius", s)
    ende = [fj("FJ1321", s, (0, 1, 0)), fj("FJ1293", s, (0, 1, 0))]
    e = (ende[0] + ende[1]) / 2
    O = n.rohr([mitte_h + (0, 1, 0), mitte_h + (3, -7, -2), v(e[0] - 4, e[1] + 14, e[2] + 1), e + (0, 3, 0), e], 2.2, 2, spitz=(False, False), frei=schaedel)
    for q in ende:
        n.rohr([e, q + (0, -1, 0)], 1.8, 1.4, spitz=(False, False), raus=False, frei=schaedel)

    # Drillingsnerv: Brücke -> Ganglion vor der Felsenbeinspitze -> drei Äste
    wurzel = pons(17, 1518) + (-1, 4, 0)
    gang = v(21, -92, 1512)
    t = nerv("nervus-trigeminus", s)
    t.rohr([wurzel, wurzel + (3, -9, -1), gang + (0, 4, 1), gang, gang + (0, -3, 0)], 5, 5.5, spitz=(False, False), raus=False,
           flach=(gang, 1.6, 7), knoten=[(gang, 4, 8)])
    v1 = fj("FJ1312", s, (0, 1, 0))
    nerv("nervus-ophthalmicus", s).rohr([gang + (0, -1, 2), (gang + v1) / 2 + (0, 0, 1), v1 + (0, -1, 0)], 3, 2, spitz=(False, False), frei=schaedel)

    Z = ecken("maxilla", s)
    auge = ecken("sclera", s).mean(0)
    loch = auf([v(27, -150, auge[2] - 24)], "maxilla", s, (0, -1, 0), 1.5)[0]
    m2 = nerv("nervus-maxillaris", s)
    M = m2.rohr([gang + (1, -2, 0), v(23, -104, 1506), v(24, -120, auge[2] - 17), v(26, -136, auge[2] - 17),
                 v(loch[0], loch[1] + 12, loch[2] + 5), loch], 3, 2.2, spitz=(False, False), frei=schaedel + ("maxilla", "os-palatinum"))
    for dx, dz in ((-10, 2), (-7, -11), (3, -13), (11, -5)):
        m2.rohr([loch, *auf([loch + (dx * 0.5, -1, dz * 0.5), loch + (dx, 1, dz)], "maxilla os-zygomaticum", s, (0, -1, 0), 2)], 1.6, 1, frei=("maxilla",))

    # Unterkiefernerv: durch die Schädelbasis innen an den Kieferast, Kanal im Kiefer, Kinnloch; Zungenast
    S = U[(np.abs(U[:, 2] - (a["winkel"][2] + 26)) < 4) & (U[:, 0] > 25) & (U[:, 1] > a["winkel"][1] - 24)]
    ein = v(S[:, 0].min() - 2, S[:, 1].mean(), a["winkel"][2] + 26)
    kinn = auf([v(23, -140, U[:, 2].min() + 16)], "mandibula", s, (0.5, -1, 0), 1.5)[0]

    def im_kiefer(y):
        S = U[(np.abs(U[:, 1] - y) < 3) & (U[:, 0] > 10) & (U[:, 2] < a["winkel"][2] + 22)]
        z = np.percentile(S[:, 2], 2) + 9
        S = S[np.abs(S[:, 2] - z) < 5]
        return v((S[:, 0].min() + S[:, 0].max()) / 2, y, z)

    m3 = nerv("nervus-mandibularis", s)
    foramen_o = v(27, -86, 1494)
    kanal = [im_kiefer(y) for y in np.linspace(ein[1] - 11, kinn[1] + 12, 4)]
    M3 = m3.rohr([gang + (2, 0, -1), foramen_o, v(30, -91, 1478), ein + (-1, 2, 5), ein + (1, -2, -2), *kanal, kinn], 3.2, 1.8,
                 spitz=(False, False), frei=schaedel + ("mandibula",))
    for dx, dz in ((-13, -3), (-8, 9), (1, -11)):
        m3.rohr([kinn, *auf([kinn + (dx * 0.5, -1, dz * 0.5), kinn + (dx, -1, dz)], "mandibula", s, (0.3, -1, 0), 2)], 1.6, 1, frei=("mandibula",))
    zunge = ecken("lingua", s)
    zz = zunge[:, 2].min()
    ast(m3, M3, [v(30, -93, 1474), v(21, -108, ein[2] - 8), v(14, -126, zz + 8), v(8, -142, zz + 12), v(5, -158, zz + 13)], 2.2, 1.2, frei=("mandibula",))

    # Abduzens: Unterkante der Brücke -> Innenfläche des äußeren geraden Augenmuskels
    start = pons(5, 1505) + (0, 2, 0)
    R = lies("FJ1304" if s > 0 else "FJ1355")[0] * (s, 1, 1)
    hinten = R[:, 1].max()
    S = R[np.abs(R[:, 1] - (hinten - 16)) < 3]
    ziel = v(S[:, 0].min(), hinten - 16, S[:, 2].mean())
    nerv("nervus-abducens", s).rohr([start, start + (3, -7, 2), v(11, -108, 1516), v(ziel[0] - 2, hinten + 1, ziel[2]), ziel + (-1, 0, 0), ziel + (1, -6, 0)],
                                    1.6, 1.4, frei=schaedel)

    # Gesichtsnerv und Hör-Gleichgewichtsnerv
    ecke = pons(17, 1506) + (0, 5, 0)
    gang_i = v(33, -73, 1503)
    nerv("nervus-vestibulocochlearis", s).rohr([ecke + (-1, 4, -1), (ecke + gang_i) / 2 + (0, 3, 0), gang_i + (1, 3, -1)], 3, 2.6, raus=False)
    T = ecken("os-temporale", s)
    aus = v(44, a["ohr"][1] + 17, 1475)
    fn = nerv("nervus-facialis", s)
    stamm = [ecke, gang_i, v(39, -78, 1502), v(44, -72, 1492), aus, v(a["ohr"][0] + 6, a["ohr"][1] + 13, a["ohr"][2] - 26)]
    haut = "mandibula masseter os-zygomaticum os-temporale maxilla"
    kern = auf([v(a["ohr"][0] + 8, a["ohr"][1] + 3, a["ohr"][2] - 24)], haut, s, (1, 0, 0), 2)[0]
    N = fn.rohr(stamm + [kern], 3, 2.6, spitz=(False, False), frei=schaedel)
    faecher = {
        "schlaefe": [(3, -10, 22), (0, -24, 40), (-6, -40, 50)],
        "jochbein": [(1, -18, 8), (-4, -36, 14), (-9, -48, 24)],
        "wange": [(1, -18, -5), (-6, -38, -8), (-17, -58, -8)],
        "rand": [(-1, -5, -26), (-4, -26, -38), (-14, -52, -42), (-24, -66, -38)],
        "hals": [(-2, 4, -28), (-10, -6, -50), (-20, -18, -62)],
    }
    for name, weg in faecher.items():
        P = kurve([kern] + [kern + o for o in weg], 7)[1:]
        if name == "hals":
            P = auf(P, "mandibula sternocleidomastoideus", s, (1, 0, 0), 4)
        else:
            P = auf(P, haut + " temporalis buccinator os-frontale os-sphenoidale", s, (1, -0.2, 0), 3.5)
        fn.rohr([kern, *P], 2.2, 1.2, als=name)

    # IX, X, XI: durch das Drosselvenenloch
    loch = jugularloch(s) + (-5, -3, 0)
    ica1 = a["ica1"]
    zg = v(8, zunge[:, 1].max() - 4, zz + 14)
    gp = nerv("nervus-glossopharyngeus", s)
    gp.rohr([medulla(9, 1492, False) * (0, 1, 1) + (11, -8, 0), loch + (0, 0, 2), ica1 + (6, 8, 12), ica1 + (6, 0, -2),
             v(ica1[0] - 1, ica1[1] - 10, zz + 22), v(14, zg[1] + 8, zz + 14), zg], 2, 1.6, frei=schaedel)

    scm = ecken("sternocleidomastoideus", s)
    tra = ecken("trapezius", s)
    xi = nerv("nervus-accessorius", s)
    c, h = mitte(scm, 1442)
    q = c + (-h[0] * 0.3, h[1] * 0.3, 0)
    spaet = [c + (8, 14, -30)]
    for z, x, anteil in ((1398, 48, 0.0), (1370, 70, 0.0), (1352, 85, 0.0)):
        S = tra[(np.abs(tra[:, 2] - z) < 6) & (np.abs(tra[:, 0] - x) < 6)]
        spaet.append(v(x, S[:, 1].min() - 2.5 if len(S) else -40, z))
    X = xi.rohr([medulla(8, 1472, False) * (0, 1, 1) + (9, -4, 0), medulla(8, 1484, False) * (0, 1, 1) + (11, -5, 0), loch + (2, 2, 3),
                 ica1 + (11, 14, 8), q + (-3, 0, 12), q, *spaet], 2, 1.6, frei=schaedel)

    # XII: vor dem verlängerten Mark, im Bogen außen um die Halsschlagader unter die Zunge
    hy = ecken("os-hyoideum", s)
    horn = rand(hy, (1, 1, 0), 3)
    xii = nerv("nervus-hypoglossus", s)
    anfang = medulla(6, 1478) + (0, 2, 0)
    H = xii.rohr([anfang, v(16, -76, 1474), v(ica1[0] + 3, ica1[1] + 13, 1462), ica1 + (8, 4, 14), v(ica1[0] + 8, ica1[1] - 6, horn[2] + 8),
                  v(horn[0] + 3, horn[1] - 12, horn[2] + 8), v(15, -135, zz - 1), v(8, -150, zz + 3), v(5, -160, zz + 5)], 2.2, 1.4, frei=schaedel)

    # Riechkolben und Riechstrang auf der Siebplatte
    sieb = ecken("os-ethmoidale", s)
    S = sieb[(np.abs(sieb[:, 0] - 6) < 3) & (sieb[:, 1] > -168) & (sieb[:, 1] < -135)]
    z = (np.percentile(S[:, 2], 98) if len(S) else 1528) + 2.5
    nerv("nervi-olfactorii", s).rohr([v(6, -162, z), v(6, -153, z + 0.5), v(6, -143, z + 1), v(8, -128, z + 9), v(10, -112, z + 12)], 3, 2.6,
                                     knoten=[(v(6, -153, z), 3, 11)], spitz=(True, True), frei=("os-ethmoidale",))
    a["jugloch"] = loch


def vagus(s, a):
    """Links und rechts verschieden: links um den Aortenbogen, rechts um die Schlüsselbeinarterie."""
    medulla = hirn("medulla-oblongata", 10 * s, 1486, False) * (s, 1, 1)
    loch, ica, cca, jug = a["jugloch"], a["ica"], a["cca"], a["jug"]
    nv = nerv("nervus-vagus", s)

    cv, jv = ecken("arteria-carotis-communis", s), ecken("vena-jugularis-interna", s)
    cca = np.concatenate([spur(cv, np.arange(a["cca0"][2] - 8, cv[:, 2].min(), -8), a["cca0"], 20), cca])
    jug = np.concatenate([spur(jv, np.arange(a["j0"][2] - 8, jv[:, 2].min(), -8), a["j0"], 20), jug])

    def zwischen(z):
        art = am(ica, z) if z > a["gabel"][2] else am(cca, z)
        ve = am(jug, z)
        return (art + ve) / 2 + (0, 4.5, 0)

    hals = [zwischen(z) for z in (1450, 1425, 1400, 1375, 1350)]
    oes = ecken("oesophagus", s)
    br = ecken("bronchus-principalis", s)
    mag = ecken("gaster", s)
    bog = ecken("arcus-aortae", s)
    sub = ecken("arteria-subclavia", s)

    def speise(z, dx, dy):
        m, h = mitte(oes, z)
        return m + (dx * (h[0] + 2), dy * (h[1] + 2), 0)

    bm, bh = mitte(br[br[:, 0] > 12], br[:, 2].mean())
    if s > 0:
        bogen_top = rand(bog[bog[:, 1] > -100], (0, 0, 1), 2)
        vor_bogen = rand(bog[np.abs(bog[:, 2] - 1300) < 6], (1, 0, 0), 3) + (3, 0, 0)
        thorax = [v(vor_bogen[0] - 2, vor_bogen[1] - 8, 1325), vor_bogen, v(bm[0], bm[1] + bh[1] + 6, bm[2] + 8),
                  speise(1215, 1, -0.3), speise(1180, 0.6, -1), speise(1150, 0.3, -1)]
    else:
        S = sub[np.abs(sub[:, 0] - 24) < 4]
        oben_sub = (S.min(0) + S.max(0)) / 2
        thorax = [oben_sub + (0, -9, 4), oben_sub + (-6, -4, -12), v(bm[0], bm[1] + bh[1] + 6, bm[2] + 8),
                  speise(1215, 1, 0.5), speise(1180, 0.3, 1), speise(1150, -0.2, 1)]
    cardia = v(mitte(oes, oes[:, 2].min() + 6)[0][0] * 1.0, mitte(oes, oes[:, 2].min() + 6)[0][1], oes[:, 2].min())
    cardia = cardia + (0, -9 if s > 0 else 9, 0)
    V = nv.rohr([medulla + (-1, -3, 0), loch, ica[-1] * 0.4 + loch * 0.6 + (5, 3, -4), *hals, *thorax, cardia], 3.5, 2)
    g = mag.mean(0)
    seite = (0, -1, 0) if s > 0 else (0, 1, 0)
    for ziel in (g + (-18 * s, 0, 34), g + (6 * s, 0, 6), g + (-26 * s, 0, -18)):
        q = auf([(cardia + ziel) / 2, ziel], "gaster", s, seite, 2.5, 90)
        nv.rohr([cardia, *q], 1.8, 1, raus=False, als="magen")

    kk = ecken("cartilago-cricoidea", s)
    ring = v(rand(kk, (1, 0, 0))[0] + 2, rand(kk, (0, 1, 0))[1], kk[:, 2].min())
    if s > 0:
        unter = rand(bog[(bog[:, 1] > -100) & (bog[:, 0] < 24)], (0, 0, -1), 2)
        schleife = [vor_bogen + (-1, 0, -6), v(unter[0] + 4, unter[1], unter[2] - 4), v(unter[0] - 8, unter[1] + 4, unter[2] - 2),
                    speise(1320, 0.6, -1)]
        start = vor_bogen
    else:
        schleife = [oben_sub + (0, -8, -2), oben_sub + (0, 1, -9), oben_sub + (-4, 9, -2)]
        start = oben_sub + (0, -9, 4)
    ast(nv, V, [start, *schleife, speise(1350, 1, -0.7), speise(1375, 1, -0.7), ring + (0, 3, -8), ring + (0, 1, 8)], 2.2, 1.4, als="kehlkopf")
    heart = ecken("atrium-sinistrum atrium-dextrum arteria-coronaria-sinistra arteria-coronaria-dextra venae-cordis", s)
    top = heart[:, 2].max()
    ast(nv, V, [hals[-1], v(16, a["cca0"][1] + 4, 1330), v(17, -88, 1300), v(13, mitte(heart, top - 6)[0][1], top - 4)], 1.8, 1, als="herz")


def halsgeflecht_und_arm(s, a):
    F = foramen(s)
    sa, sm = ecken("scalenus-anterior", s), ecken("scalenus-medius", s)
    spalt = lambda z: (rand(scheibe(sa, z), (0, 1, 0)) + rand(scheibe(sm, z), (0, -1, 0))) / 2

    # Halsgeflecht: kurze Bögen C1-C4
    pc = nerv("plexus-cervicalis", s)
    aus = {}
    for n in ("C1", "C2", "C3", "C4"):
        i, o = F[n]
        aus[n] = o + (9, -6, -4)
        pc.rohr([i, o, aus[n]], 2.2, 2, spitz=(False, False), frei=("vertebra",), raus=False)
    for x, y in (("C1", "C2"), ("C2", "C3"), ("C3", "C4")):
        m = (aus[x] + aus[y]) / 2 + (7, -3, 0)
        pc.rohr([aus[x], m, aus[y]], 2, 2, spitz=(False, False))
    for n, d in (("C2", (16, -6, 10)), ("C3", (22, -16, -4)), ("C4", (18, -8, -22))):
        pc.rohr([aus[n], aus[n] + np.array(d) / 2 + (3, 0, 0), aus[n] + d], 1.8, 1.2)

    # Zwerchfellnerv
    ph = nerv("nervus-phrenicus", s)
    vorn_sa = lambda z: rand(scheibe(sa, z), (0, -1, 0)) + (0, -2, 0)
    heart = ecken("atrium-dextrum" if s < 0 else "arteria-coronaria-sinistra venae-cordis atrium-sinistrum", s)
    if s < 0:
        heart = np.concatenate([heart, ecken("vena-cava-superior", s), ecken("vena-cava-inferior", s)])
    zf = ecken("diaphragma", s)

    def neben_herz(z):
        S = scheibe(heart, z, 4)
        y = -105 if z > 1260 else (-122 if s > 0 else -112)
        N = S[np.abs(S[:, 1] - y) < 18]
        return v((N if len(N) else S)[:, 0].max() + 4, y, z)

    weg = [F["C4"][1] + (3, -5, -3), vorn_sa(1400), vorn_sa(1372), vorn_sa(1348), v(30, -108, 1322)]
    weg += [neben_herz(z) for z in ((1290, 1262, 1234, 1206, 1178) if s > 0 else (1290, 1262, 1234, 1206, 1180))]
    ende = weg[-1]
    S = zf[(np.abs(zf[:, 0] - ende[0] - 4) < 10) & (np.abs(zf[:, 1] - ende[1]) < 10)]
    boden = v(ende[0] + 5, ende[1], (S[:, 2].max() if len(S) else 1150) + 2)
    P = ph.rohr(weg + [boden], 2.2, 2, spitz=(False, False))
    for n in ("C3", "C5"):
        ph.rohr([F[n][0], F[n][1], (F[n][1] + vorn_sa(F[n][1][2] - 18)) / 2 + (2, -3, 0), an(P, vorn_sa(F[n][1][2] - 24))], 1.6, 1.6, spitz=(False, False), frei=("vertebra",))
    for d in ((14, -4, -5), (-4, -16, -4), (6, 16, -6)):
        ph.rohr([boden, boden + np.array(d) * 0.55 + (0, 0, 1), boden + d], 1.6, 1, raus=False)

    # Armgeflecht: Wurzeln C5-T1, drei Stämme in der Scalenuslücke, Bündel um die Achselschlagader
    pb = nerv("plexus-brachialis", s)
    k = ecken("clavicula", s)
    S = k[np.abs(k[:, 0] - 62) < 4]
    unter_k = v(62, S[:, 1].max() + 9, S[:, 2].min() + 2)
    art = ecken("arteria-axillaris", s)
    P = []
    q = aderende(ecken("arteria-subclavia", s), False)[0]
    for x in (100, 115, 130, 145, 158, 170):
        S = art[np.abs(art[:, 0] - x) < 3]
        # Hauptstamm: die Ecken nahe dem vorigen Punkt
        d = np.linalg.norm(S - q, axis=1)
        S = S[d < d.min() + 8]
        q = (S.min(0) + S.max(0)) / 2
        P.append(q)
    a["achsel"] = P
    staemme = {}
    for name, wurzeln, z, off in (("oben", ("C5", "C6"), 1372, (2, 0, 5)), ("mitte", ("C7",), 1360, (1, 0, 0)), ("unten", ("C8", "T1"), 1346, (0, 1, -1))):
        mm = spalt(z + 8) + off
        sm_ = v(max(mm[0], 30), mm[1], mm[2])
        for n in wurzeln:
            pb.rohr([F[n][0], F[n][1], (F[n][1] + sm_) / 2 + (3, 0, 0), sm_], 3.2, 3.5, spitz=(False, False), frei=("vertebra",))
        staemme[name] = sm_
    vor = unter_k + (0, 0, 0)
    buendel = {}
    for name, off, von in (("lateral", (0, -2, 7), ("oben", "mitte")), ("hinten", (1, 7, 2), ("mitte", "oben", "unten")), ("medial", (-2, 4, -6), ("unten",))):
        weg = [staemme[von[0]], vor + off, P[0] + off, P[1] + off, P[2] + off, P[3] + off]
        buendel[name] = pb.rohr(weg, 3.6, 3.2, spitz=(False, False))
        for n in von[1:]:
            pb.rohr([staemme[n], (staemme[n] + vor + off) / 2 + (0, 0, 2), an(buendel[name], vor + off)], 3, 3, spitz=(False, False))
    arm(s, a, buendel)


def arm(s, a, b):
    hu, ra, ul = ecken("humerus", s), ecken("radius", s), ecken("ulna", s)

    def um(V, z, dx, dy, plus=3.0):
        """Punkt neben einem Röhrenknochen: dx, dy = Richtung, plus = Abstand zur Oberfläche."""
        m, h = mitte(V, z)
        d = np.array([dx, dy], float)
        d /= np.linalg.norm(d)
        return m + (*(d * (np.linalg.norm(d * h) + plus)), 0)

    ab = a["achsel"][3]
    za = ab[2]
    hals = hu[:, 2].max() - 58
    ax = nerv("nervus-axillaris", s)
    A = ax.rohr([an(b["hinten"], a["achsel"][2]), um(hu, hals - 6, -0.6, 1, 6), um(hu, hals - 2, 0.3, 1, 6), um(hu, hals, 1, 0.3, 6),
                 um(hu, hals + 2, 0.7, -0.8, 7)], 3.5, 1.5)
    ast(ax, A, [um(hu, hals, 1, 0.3, 6), um(hu, hals - 20, 1, 0.2, 14), um(hu, hals - 35, 1, -0.3, 17)], 2, 1.2)

    mc = nerv("nervus-musculocutaneus", s)
    unterarm = lambda z, dx, dy, plus: um(ra, z, dx, dy, plus)
    mc.rohr([an(b["lateral"], a["achsel"][2]), a["achsel"][3] + (9, -8, -6), um(hu, za - 55, 0.2, -1, 17), um(hu, 1150, 0.3, -1, 18), um(hu, 1095, 0.8, -1, 17),
             um(hu, 1050, 1, -0.8, 14), unterarm(1000, 0.8, -1, 15), unterarm(920, 1, -0.6, 10), unterarm(830, 1, -0.3, 7)], 3.4, 1.3)

    rd = nerv("nervus-radialis", s)
    unten = hu[:, 2].min()
    R = rd.rohr([an(b["hinten"], a["achsel"][3]), um(hu, za - 35, -0.7, 1, 7), um(hu, za - 80, 0, 1, 4), um(hu, 1155, 0.8, 1, 3.5),
                 um(hu, 1110, 1, 0.1, 4), um(hu, unten + 45, 1, -0.6, 6), um(hu, unten + 12, 0.6, -1, 7)], 4, 3)
    R = R[:-1]
    gabel = an(R, um(hu, unten + 22, 0.8, -1, 6))
    zm = [ecken(f"os-metacarpale-{i}", s) for i in range(1, 6)]
    hand = rd.rohr([gabel, unterarm(1000, 0.3, -1, 9), unterarm(940, 0.6, -1, 8), unterarm(880, 1, -0.4, 5), unterarm(835, 1, 0.5, 4),
                    unterarm(805, 0.4, 1, 6), v(mitte(zm[1], 770)[0][0] + 2, mitte(zm[1], 770)[0][1] + 11, 770)], 3, 1.8)
    for i in (0, 1, 2):
        V = zm[i]
        z0 = V[:, 2].min() + 6
        ziel = mitte(V, z0)[0] + (0, mitte(V, z0)[1][1] + 3, 0)
        ast(rd, hand, [unterarm(800, 0.4, 1, 6), (hand[-1] + ziel) / 2 + (0, 3, 0), ziel], 1.8, 1)
    ast(rd, R, [um(hu, unten + 18, 0.7, -1, 7), unterarm(unten - 25, 1, -0.2, 6), unterarm(unten - 55, 0.6, 1, 5), um(ul, 960, 1, 0.6, 12), um(ul, 890, 1, 0.8, 11)], 2.4, 1.3, als="tief")

    # Mittelnerv und Ellennerv: mit der Oberarmschlagader, dann durch Karpaltunnel bzw. hinter dem Obergelenkknorren
    bra = ecken("arteria-brachialis", s)
    B = spur(bra, np.arange(1265, 1035, -12), a["achsel"][-1], 25)
    ret = ecken("retinaculum-musculorum-flexorum", s)
    tunnel = ret.mean(0)

    def zwischen(z, k, plus):
        r_, u_ = mitte(ra, z)[0], mitte(ul, z)[0]
        return r_ * k + u_ * (1 - k) + (0, -plus, 0)

    med = nerv("nervus-medianus", s)
    start = (an(b["lateral"], a["achsel"][3]) + an(b["medial"], a["achsel"][3])) / 2 + (2, -5, -6)
    brach = [am(B, z) + (0, -6, 0) for z in (1220, 1175, 1130, 1085, 1050)]
    M = med.rohr([start, *brach, zwischen(1005, 0.4, 17), zwischen(950, 0.5, 13), zwischen(890, 0.5, 11), zwischen(830, 0.55, 11),
                  tunnel + (1, 8, 14), tunnel + (0, 5, -3), tunnel + (2, 3, -18)], 4, 2.6, spitz=(False, False))
    for n in ("lateral", "medial"):
        med.rohr([an(b[n], a["achsel"][3]), (an(b[n], a["achsel"][3]) + start) / 2 + (0, -3, 0), start], 3, 3.4, spitz=(False, False))

    def finger(T, stamm, n, dx=0.0):
        """Ast auf der Handflächenseite an den Fingerknochen entlang."""
        weg = []
        knochen = [f"os-metacarpale-{n}", f"phalanx-proximalis-manus-{n}"] + ([f"phalanx-media-manus-{n}"] if n > 1 else []) + [f"phalanx-distalis-manus-{n}"]
        for j, name in enumerate(knochen):
            V = ecken(name, s)
            zo, zu = V[:, 2].max(), V[:, 2].min()
            for t in ((0.82,) if j == 0 else (0.5,) if j < len(knochen) - 1 else (0.3, 0.75)):
                m, h = mitte(V, zo - (zo - zu) * t)
                weg.append(m + (dx, -h[1] - (4 if j == 0 else 2.2), 0))
        ast(T, stamm, [stamm[-1], (stamm[-1] + weg[0]) / 2 + (0, -1, 0), *weg], 2, 1)

    for n in (1, 2, 3):
        finger(med, M, n)

    ell = nerv("nervus-ulnaris", s)
    knorren = rand(hu[hu[:, 2] < unten + 30], (-1, 0, 0), 3)
    pis = ecken("os-pisiforme", s).mean(0)
    innen = lambda z, plus: um(ul, z, 0.3, -1, plus)
    E = ell.rohr([an(b["medial"], a["achsel"][3]), *[am(B, z) + (-6, 2, 0) for z in (1225, 1185)], um(hu, 1140, -1, 0.6, 9),
                  knorren + (0, 11, 30), knorren + (3, 9, 0), knorren + (7, 6, -22), innen(985, 9), innen(930, 8), innen(870, 7),
                  innen(820, 7), pis + (7, -5, 8), pis + (8, -5, -6)], 3.8, 2.2, spitz=(False, False))
    for n, dx in ((4, -2.0), (5, 0.0)):
        finger(ell, E, n, dx)


# ---------- Rumpf ----------

def rumpf(s, a):
    F = foramen(s)
    sp = nerv("nervi-spinales", s)
    spinal = {}
    for n, (i, o) in F.items():
        weg = [i, o, o + (3, -1.5, -2)]
        spinal[n] = sp.rohr(weg, 3, 2.6, spitz=(False, True), frei=("vertebra", "os-sacrum"), raus=n[0] != "S", als=n)

    # Zwischenrippennerven am unteren Rippenrand
    ic = nerv("nervi-intercostales", s)
    for k in range(1, 12):
        V = ecken(f"costa-{k}", s)
        w = np.arctan2(V[:, 0], V[:, 1] + 105)                  # 0 = hinten, pi = vorn
        lo, hi = np.percentile(w, 3), np.percentile(w, 98)
        weg = []
        for t in np.linspace(lo + 0.06, hi - 0.04, 13):
            S = V[np.abs(w - t) < 0.09]
            if len(S):
                rr = np.hypot(S[:, 0], S[:, 1] + 105)
                unten = S[S[:, 2] < S[:, 2].min() + 3]
                q = unten.mean(0)
                richt = v(q[0], q[1] + 105, 0)
                weg.append(v(q[0], q[1], S[:, 2].min() - 1.8) - richt / np.linalg.norm(richt) * 1.0)
        i, o = F[f"T{k}"]
        ic.rohr([i, o, (o + weg[0]) / 2 + (2, 0, -2), *weg], 2.2, 1.5, frei=("vertebra",), als=str(k))

    # Grenzstrang mit Ganglien
    ts = nerv("truncus-sympathicus", s)
    punkte = []
    z2 = D[0][0] + 12
    for z, y, bx, ty in [(z2, D[0][1], D[0][2], D[0][3])] + D:
        if z > D[5][0]:                      # Hals: vor den Querfortsätzen
            punkte.append(v(bx + 2, y - ty * 0.6, z))
        elif z > D[17][0]:                   # Brust: vor den Rippenköpfchen
            punkte.append(v(bx + 4, y + ty * 0.35, z))
        else:                                # Lende: vorn seitlich am Wirbelkörper
            punkte.append(v(bx + 1, y - ty * 0.55, z))
    K = ecken("os-sacrum", s)
    for n in ("S1", "S2", "S3", "S4"):
        i, o = F[n]
        punkte.append(o + (-8 if n != "S4" else -12, -3, 0))
    punkte.append(punkte[-1] + (-4, -2, -14))
    glieder = [punkte[j] for j in range(len(punkte) - 1) if not (D[5][0] < punkte[j][2] and j not in (0, 4))]
    T = ts.rohr(punkte, 2.2, 1.8, spitz=(True, True), knoten=[(q, 2.6, 5) for q in glieder])
    namen = [f"C{i}" for i in range(2, 9)] + [f"T{i}" for i in range(1, 13)] + [f"L{i}" for i in range(1, 6)] + ["S1", "S2", "S3"]
    for n in namen:
        i, o = F[n]
        q = an(T, (o[0], o[1] - 6, o[2] - 4))
        ziel = an(spinal[n], o)
        ts.rohr([q, (q + ziel) / 2 + (1, -2, 0), ziel], 1.4, 1.2, spitz=(False, False), als="ramus", frei=("os-sacrum", "vertebra"))


def becken_und_bein(s, a):
    F = foramen(s)
    lp = nerv("plexus-lumbosacralis", s)
    # nur der Stamm: das andere Stück enthält die Bauchdecken-Äste
    ili = min((lies(k)[0] for k in INDEX["arteria-iliaca-externa", "links" if s > 0 else "rechts"]), key=len) * (s, 1, 1)
    fa = ecken("arteria-femoralis", s)
    AI = spur(ili, np.arange(908, 815, -9), aderende(ili, True)[0], 25)
    AF = spur(fa, np.arange(830, 480, -14), AI[-1], 45)
    a["femoralis_spur"] = AF
    leiste = am(AF, 838)
    # Sammelpunkte der Wurzeln
    lumbal = v(D[21][2] + 17, D[21][1] + 8, D[21][0] - 4)
    pir = ecken("piriformis", s)
    hu = ecken("os-coxae", s)
    S = pir[np.abs(pir[:, 0] - 62) < 5]
    austritt = v(62, -31, S[:, 2].min() - 5)                     # durch das große Sitzbeinloch, hinter dem Knochen
    sakral = v(36, F["S1"][1][1] - 9, austritt[2] + 28)
    wurzel = {}
    for n in ("L1", "L2", "L3", "L4"):
        i, o = F[n]
        z = o[2]
        wurzel[n] = lp.rohr([i, o, o + (10, -5, -16), v(o[0] + 14, (o[1] - 8 + lumbal[1]) / 2, (z + lumbal[2]) / 2 - 8), lumbal], 3.5, 3.5,
                spitz=(False, False), frei=("vertebra",), als=n)
    for x, y in (("L1", "L2"), ("L2", "L3"), ("L3", "L4")):
        lp.rohr([an(wurzel[x], F[x][1]), F[x][1] + (11, -7, -14), an(wurzel[y], F[y][1] + (6, -5, -6))], 2.2, 2.2, spitz=(False, False), als="schlinge")
    for n in ("L4", "L5", "S1", "S2", "S3"):
        i, o = F[n]
        lp.rohr([i, o, (o * 2 + sakral) / 3 + (2, -5, 0), sakral], 3.5, 3.8, spitz=(False, False), frei=("vertebra", "os-sacrum"), als="sakral " + n)
    ischiadikus = lp.rohr([sakral, v(46, -56, austritt[2] + 26), v(52, -40, austritt[2] + 23), v(58, austritt[1] + 1, austritt[2] + 13), austritt], 5.5, 8, spitz=(False, False))

    fe, ti, fi = ecken("femur", s), ecken("tibia", s), ecken("fibula", s)

    def um(V, z, dx, dy, plus):
        m, h = mitte(V, z)
        d = np.array([dx, dy], float)
        d /= np.linalg.norm(d)
        return m + (*(d * (np.linalg.norm(d * h) + plus)), 0)

    # Ischiasnerv: zwischen Sitzbeinhöcker und großem Rollhügel, hinten mitten am Oberschenkel
    S = hu[(hu[:, 2] < 800) & (hu[:, 0] > 20)]
    hoecker = rand(S, (0, 1, 0), 3)
    troch = rand(fe[(fe[:, 2] > 740) & (fe[:, 2] < 800)], (0, 1, 0), 3)
    zw = (hoecker + troch) / 2
    knie = fe[:, 2].min()
    teilung = knie + 120
    weg = [austritt, v(zw[0], max(hoecker[1], troch[1]) + 4, 785), v(zw[0] + 2, hoecker[1] - 2, 750)]
    for z in (700, 620, 540, teilung):
        m, h = mitte(fe, z)
        weg.append(v(m[0] - 4, m[1] + h[1] + 24, z))
    isch = nerv("nervus-ischiadicus", s)
    I = isch.rohr(weg, 9.5, 8, spitz=(False, False))

    # Schienbeinnerv
    pop = ecken("arteria-poplitea", s)
    atp = ecken("arteria-tibialis-posterior", s)
    PO = spur(pop, np.arange(470, 290, -12), (am(AF, 485)), 45)
    TP = spur(atp, np.arange(atp[:, 2].max() - 4, -8, -12), aderende(atp, True)[0], 25)
    tib = nerv("nervus-tibialis", s)
    mall = rand(ti[ti[:, 2] < ti[:, 2].min() + 25], (-1, 0, 0), 3)
    hinter = [am(PO, z) + (3, 7, 0) for z in (430, 390, 350, 315)] + [am(TP, z) + (3, 4, 0) for z in (260, 200, 130, 70, 25)]
    cal = ecken("calcaneus", s)
    innen = v(mitte(cal, -35)[0][0] - mitte(cal, -35)[1][0] - 1, mall[1] + 14, -30)
    sohle = v(innen[0] + 8, mall[1] - 6, -48)
    T = tib.rohr([I[-12], I[-1], (I[-1] + hinter[0]) / 2 + (0, 1, 0), *hinter, mall + (2, 13, -4), innen, sohle], 5.5, 3, spitz=(False, False))
    for n in range(1, 6):
        mt = ecken(f"os-metatarsale-{n}", s)
        zeh = []
        lo, hi = mt[:, 1].min(), mt[:, 1].max()
        for t in (0.55, 0.12):
            y = lo + (hi - lo) * t
            S = mt[np.abs(mt[:, 1] - y) < 4]
            zeh.append(v(S[:, 0].mean(), y, S[:, 2].min() - 4))
        for name in (f"phalanx-proximalis-pedis-{n}", f"phalanx-distalis-pedis-{n}"):
            V = ecken(name, s)
            c = V.mean(0)
            zeh.append(v(c[0], c[1], V[:, 2].min() - 1.5))
        ast(tib, T, [sohle, (sohle + zeh[0]) / 2 + (0, 0, -4), *zeh], 2.2, 1.2)

    # Gemeinsamer Wadenbeinnerv
    kopf_z = fi[:, 2].max()
    fk = nerv("nervus-fibularis-communis", s)
    C = fk.rohr([I[-12], I[-4] + (3, 0, 0), um(fe, knie + 70, 0.7, 1, 16), um(fe, knie + 30, 1, 0.8, 9), um(fi, kopf_z - 12, 0.4, 1, 6), um(fi, kopf_z - 28, 1, 0.3, 4),
                 um(fi, kopf_z - 40, 0.8, -0.8, 5)], 4.5, 3.4, spitz=(False, False))
    ata = ecken("arteria-tibialis-anterior", s)
    TA = spur(ata, np.arange(ata[:, 2].max() - 25, -8, -12), aderende(ata, True)[0] + (0, -10, -20), 45)
    tief = [am(TA, z) + (3, -3, 0) for z in (270, 210, 150, 90, 40)]
    m1, m2 = ecken("os-metatarsale-1", s), ecken("os-metatarsale-2", s)
    def ruecken(V, y):
        y = float(np.clip(y, V[:, 1].min() + 3, V[:, 1].max() - 3))
        S = V[np.abs(V[:, 1] - y) < 5]
        return v(S[:, 0].mean(), y, S[:, 2].max() + 3.5)
    fk.rohr([C[-1], tief[0] + (0, 0, 25), *tief, am(TA, 5) + (1, -3, 2), ruecken(m2, -125), (ruecken(m1, -160) + ruecken(m2, -160)) / 2], 3, 1.5, als="tief")
    seitl = [um(fi, z, 0.6, -1, 8) for z in (260, 190, 120)]
    vor = um(ti, 45, 1, -1, 12)
    S_ = fk.rohr([C[-1], um(fi, kopf_z - 70, 1, -0.4, 7), *seitl, vor, ruecken(ecken("os-metatarsale-3", s), -105)], 3, 2, als="oben")
    for n in (2, 3, 4):
        mt = ecken(f"os-metatarsale-{n}", s)
        lo = mt[:, 1].min()
        ast(fk, S_, [ruecken(mt, -105), ruecken(mt, -135), ruecken(mt, lo + 10), v(*(mt[mt[:, 1] < lo + 4].mean(0))) + (0, -14, 5)], 1.8, 1.2)

    # Femoralis, Saphenus, Obturatorius
    ilio = "iliacus psoas-major"
    nf = nerv("nervus-femoralis", s)
    weg = [lumbal]
    for z in (905, 875):
        q = am(AI, z) + (13, 0, 0)
        weg.append(auf([q], ilio, s, (0, -1, 0), 2.5)[0])
    weg += [am(AF, 838) + (11, 4, 0), am(AF, 815) + (11, 2, 0), am(AF, 780) + (13, 2, 0)]
    N = nf.rohr(weg, 5, 3.6, spitz=(False, False))
    for i, (dx, z, dy) in enumerate(((30, 640, -4), (15, 560, -12), (2, 610, -8), (20, 700, 0))):
        ziel = am(AF, max(z, 500))
        ende = v(mitte(fe, z)[0][0] + dx - 6, mitte(fe, z)[0][1] - mitte(fe, z)[1][1] - 28 + dy, z)
        ast(nf, N, [N[-1], (N[-1] + ende) / 2 + (6 - 3 * i, -6, 0), ende], 2.4, 1.3, als=str(i))
    sa = nerv("nervus-saphenus", s)
    weg = [N[-1]] + [am(AF, z) + (3, -6, 0) for z in (720, 640, 560)]
    weg += [um(fe, knie + 70, -1, 0.3, 20), um(fe, knie + 15, -1, 0.4, 6), um(ti, 300, -1, 0.2, 6), um(ti, 210, -1, -0.3, 5), um(ti, 120, -1, -0.6, 5),
            um(ti, 40, -1, -0.8, 5), um(ti, 0, -1, -0.8, 5)]
    m1 = ecken("os-metatarsale-1", s)
    y = m1[:, 1].max() - 10
    S = m1[np.abs(m1[:, 1] - y) < 5]
    weg.append(v(S[:, 0].min() - 4, y, S[:, 2].max()))
    sa.rohr(weg, 3, 1.5)

    ob = nerv("nervus-obturatorius", s)
    aus_o = ecken("obturatorius-externus", s)
    S = aus_o[aus_o[:, 0] < np.percentile(aus_o[:, 0], 40)]
    fo = v(S[:, 0].mean() + 8, S[:, 1].min() + 6, S[:, 2].max() - 4)
    O = ob.rohr([lumbal, v(D[22][2] + 12, D[22][1] - 4, D[22][0] - 6), v(47, -82, 850), v(46, fo[1] + 2, 812), fo, fo + (4, -8, -18)], 4, 3, spitz=(False, False))
    grac = ecken("adductor-longus", s)
    for z, dy in ((700, -1), (620, 0)):
        m = mitte(grac, max(z, grac[:, 2].min() + 10))[0]
        ast(ob, O, [O[-1], (O[-1] + m) / 2 + (-2, 4 * dy, 0), v(m[0] - 4, m[1] + 8, m[2])], 2.6, 1.3)


# ---------- Ausgabe ----------

# Dateien der Augenhöhle, die es im Modell schon gibt: Nummer -> (Teil, Seite)
AUGE = {
    "nervus-ophthalmicus": "1283 1288 1290 1296 1300 1310 1311 1312 1315 1318 1319 1325 1326 1333 1339 1341 1347 1351 1361 1362 1363 1366 1369 1370 1376 1377",
    "nervus-oculomotorius": "1293 1321 1344 1372",
    "nervus-trochlearis": "1330 1381",
}


def schreibe():
    ARG.aus.mkdir(parents=True, exist_ok=True)
    for alt in ARG.aus.glob("NN-*.obj"):
        alt.unlink()
    tabelle = {}
    for teil, nummern in AUGE.items():
        for nr in nummern.split():
            x = lies("FJ" + nr)[0][:, 0]
            tabelle["FJ" + nr] = {"teil": teil, "seite": "links" if x.mean() > 0 else "rechts", "gewebe": "nerv", "schicht": 4}
    for t in TEILE:
        seite = "links" if t.s > 0 else "rechts"
        name = f"NN-{'n' if t.gewebe == 'nerv' else 'g'}-{t.name}-{seite}"
        assert name not in tabelle, name
        V = np.concatenate(t.V) * (t.s, 1, 1)
        with open(ARG.aus / f"{name}.obj", "w", newline="\n") as f:
            f.writelines(f"v {x:.3f} {y:.3f} {z:.3f}\n" for x, y, z in V)
            f.writelines("f " + " ".join(str(i + 1) for i in (q if t.s > 0 else q[::-1])) + "\n" for q in t.F)
        tabelle[name] = {"teil": t.teil, "seite": seite, "gewebe": t.gewebe, "schicht": t.schicht}
    zeilen = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v_)}" for k, v_ in tabelle.items())
    ARG.tabelle.write_text("{\n" + zeilen + "\n}\n", encoding="utf-8", newline="\n")


def pruefe():
    print(f"{'Teil':34} {'Seite':6} Röhren  Länge  im Knochen (max je Röhre)  Winkel")
    schlecht = []
    for t in TEILE:
        ganz, drin, lang, wmax, schlimm, wo = 0, 0, 0.0, 0.0, 0.0, defaultdict(int)
        for als, P, frei in t.pfade:
            tief = [n for n in tief_drin(P, t.s, frei) if n]
            ganz += len(P)
            drin += len(tief)
            for n in tief:
                wo[n] += 1
            schlimm = max(schlimm, len(tief) / len(P))
            if len(tief) / len(P) >= 0.03:
                schlecht.append((t.name, t.s, als, round(100 * len(tief) / len(P), 1), sorted(set(tief))))
            lang += np.linalg.norm(np.diff(P, axis=0), axis=1).sum()
            wmax = max(wmax, winkel(P).max(initial=0))
        frei = sorted({f for _, _, fr in t.pfade for f in fr})
        print(f"{t.name:34} {'links' if t.s > 0 else 'rechts':6} {len(t.pfade):4} {lang:7.0f}  {100 * drin / ganz:4.1f} % ({100 * schlimm:4.1f} %)  {wmax:4.0f}°"
              + (f"  {dict(wo)}" if wo else "") + (f"  frei: {','.join(frei)}" if frei else ""))
    for x in schlecht:
        print("ZU VIEL IM KNOCHEN:", x)
    print("Offene Anschlüsse (stumpfes Ende mehr als 1 mm von jeder anderen Röhre und vom Modell):")
    modell = {}
    for t in TEILE:
        if t.s not in modell:
            namen = "medulla-oblongata pons mesencephalon arteria- vena- lingua gaster diaphragma nervus-opticus"
            ks = [k for (n, seite), ds in INDEX.items() if n.startswith(tuple(namen.split())) and seite in ("links" if t.s > 0 else "rechts", None) for k in ds]
            modell[t.s] = np.concatenate([lies(k)[0] * (t.s, 1, 1) for k in ks + [("FJ1312 FJ1321 FJ1293 FJ1304" if t.s > 0 else "FJ1363 FJ1372 FJ1344 FJ1355").split()][0]])
        for nr, q, r in t.enden:
            als = t.pfade[nr][0]
            fremd = [P for u in TEILE if u.s == t.s for j, (_, P, _) in enumerate(u.pfade) if not (u is t and j == nr)]
            d = min(np.linalg.norm(np.concatenate(fremd) - q, axis=1).min(), np.linalg.norm(modell[t.s] - q, axis=1).min())
            if d > r + 1:
                print(f"  {t.name} {'links' if t.s > 0 else 'rechts'} {als} bei {q.round()}: {d - r:.1f}")
    print("Lücken zu den Modelladern (mm):")
    for name, teil, ende in (("carotis-communis", "arteria-carotis-communis", 0), ("carotis-interna", "arteria-carotis-interna", -1),
                             ("vertebralis", "arteria-vertebralis", -1), ("jugularis-interna", "vena-jugularis-interna", 0)):
        for t in TEILE:
            if t.teil == teil:
                q = t.pfade[0][1][ende]
                d = np.linalg.norm(ecken(teil, t.s) - q, axis=1).min()
                r = np.linalg.norm(t.V[0][:-2].reshape(-1, 8, 3)[ende] - q, axis=1).mean()
                print(f"  {name:20} {'links' if t.s > 0 else 'rechts':6} {max(d - r, 0):.1f}")


for s in (1, -1):
    lage = adern(s)
    kopfnerven(s, lage)
    vagus(s, lage)
    halsgeflecht_und_arm(s, lage)
    rumpf(s, lage)
    becken_und_bein(s, lage)
schreibe()
pruefe()
print(f"{len(TEILE)} Netze in {time.time() - START:.0f} s")
