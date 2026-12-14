"""Landschaften der klassischen Ruhe-Safari-Szenen als Blender-Szenen aus Code.

Savanne, Korallenriff, Wald, Arktis, Dschungel und Urzeit im selben Bilderbuch-3D wie die
Sagenwelten: weiche Formen, klare Farben, Himmel durchsichtig (ihn, Sonne, Mond und Sterne
zeichnet die Bühne). Alle Szenen haben dieselbe Kamera und dieselbe Aufteilung: freier Boden
unten (Bühnen-y 0,8–0,97) für die Tiere, Landschaft in der Mitte, Himmel oben.

Aufruf (Blender 5.x, ohne Fenster):
    blender -b --factory-startup --python scripts/ruhesafari/landschaften.py -- <zielordner> [--probe] [--gpu] [szene …]

Schreibt je Szene <szene>-tag.png und <szene>-nacht.png (1920 × 1080, RGBA). --probe rendert
klein und schnell (640 × 360, nur Tag; mit --nacht auch die Nacht). Gerendert wird auf dem
Prozessor (etwa eine Minute je Bild); --gpu nimmt die Grafikkarte, wenn sie frei ist.
--nur-tag bzw. --nur-nacht rendert nur eine Tageszeit (ist der Speicher knapp: je Bild ein Aufruf). Danach macht landschaften_fertig.py daraus die WebP-Bilder für
den Vektor-Stil und die Pixel-Art-Fassung.

Orte in den Szenen sind in Bühnen-Koordinaten gedacht: P(x, y) ist der Punkt am Boden, der im
Bild bei x (0 links … 1 rechts) und y (0 oben … 1 unten) liegt. So passen Wasserloch, Ast und
freie Flächen zu den Bereichen der Tiere in frontend/src/lib/ruhesafari/szenen/*.ts.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ZIEL = next((a for a in ARGS if not a.startswith("--") and (os.sep in a or "/" in a or ":" in a)), "landschaften")
PROBE = "--probe" in ARGS
NUR = [a for a in ARGS if a in ("savanne", "riff", "wald", "arktis", "dschungel", "urzeit")]

KAMERA_ORT = Vector((0, -22, 4.0))
KAMERA_ZIEL = Vector((0, 8, 3.4))
BRENNWEITE = 32


# ── Werkzeug ──────────────────────────────────────────────────────────────

def rgb(h):
    """#rrggbb → lineares RGBA für Blender"""
    h = h.lstrip("#")
    def lin(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (*[lin(int(h[i:i + 2], 16)) for i in (0, 2, 4)], 1)


class Szene:
    """sammelt Geometrie je Farbe und macht am Ende je Farbe ein Objekt"""

    def __init__(self, nacht):
        self.nacht = nacht
        self.netze = {}
        self.zufall = random.Random(7)
        self.hoehe = lambda x, y: 0.0
        self._kam = None

    # Material und Netz je (Farbe, Art)
    def bm(self, farbe, glatt=True, leucht=0.0, rau=1.0, alpha=1.0):
        k = (farbe, glatt, leucht, rau, alpha)
        if k not in self.netze:
            self.netze[k] = bmesh.new()
        return self.netze[k]

    def fertig(self):
        for (farbe, glatt, leucht, rau, alpha), bm in self.netze.items():
            me = bpy.data.meshes.new("Netz")
            bm.normal_update()
            bm.to_mesh(me)
            bm.free()
            for p in me.polygons:
                p.use_smooth = glatt
            m = bpy.data.materials.new("Farbe" + farbe)
            m.use_nodes = True
            b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            b.inputs["Base Color"].default_value = rgb(farbe)
            b.inputs["Roughness"].default_value = rau
            if leucht:
                b.inputs["Emission Color"].default_value = rgb(farbe)
                b.inputs["Emission Strength"].default_value = leucht
            if alpha < 1:
                b.inputs["Alpha"].default_value = alpha
            me.materials.append(m)
            o = bpy.data.objects.new("Teil", me)
            bpy.context.scene.collection.objects.link(o)
        self.netze = {}

    # Grundformen
    def kugel(self, farbe, ort, r, skala=(1, 1, 1), rausch=0.0, fein=2, **k):
        bm = self.bm(farbe, **k)
        saat = self.zufall.random() * 50
        for v in bmesh.ops.create_icosphere(bm, subdivisions=fein, radius=1.0)["verts"]:
            d = 1 + rausch * noise.noise(v.co * 1.6 + Vector((saat, saat * 0.7, saat * 1.3)))
            v.co = Vector((v.co.x * r * skala[0] * d + ort[0], v.co.y * r * skala[1] * d + ort[1], v.co.z * r * skala[2] * d + ort[2]))

    def rohr(self, farbe, p0, p1, r0, r1=None, seiten=9, **k):
        """Kegelstumpf von p0 nach p1"""
        p0, p1 = Vector(p0), Vector(p1)
        achse = p1 - p0
        m = Matrix.Translation((p0 + p1) / 2) @ achse.to_track_quat("Z", "Y").to_matrix().to_4x4()
        bmesh.ops.create_cone(self.bm(farbe, **k), cap_ends=True, cap_tris=False, segments=seiten,
                              radius1=r0, radius2=r0 if r1 is None else r1, depth=achse.length, matrix=m)

    def kegel(self, farbe, ort, r, h, seiten=10, oben=0.0, **k):
        self.rohr(farbe, ort, (ort[0], ort[1], ort[2] + h), r, oben, seiten, **k)

    def schlauch(self, farbe, punkte, r0, r1=None, seiten=9, **k):
        """Rohr entlang von Punkten (Ast, Liane), an den Knicken rund"""
        r1 = r0 if r1 is None else r1
        n = len(punkte) - 1
        for i in range(n):
            a, b = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
            self.rohr(farbe, punkte[i], punkte[i + 1], a, b, seiten, **k)
            self.kugel(farbe, punkte[i + 1], b, fein=1, **k)

    def boden(self, farbe, hoehe, x=(-46, 46), y=(-13, 70), n=140, **k):
        """Gelände: Gitter mit Höhe hoehe(x, y); merkt sich die Höhe für alles, was daraufsteht"""
        self.hoehe = hoehe
        bm = self.bm(farbe, **k)
        vs = [[bm.verts.new((x[0] + (x[1] - x[0]) * i / n, y[0] + (y[1] - y[0]) * j / n, 0)) for i in range(n + 1)] for j in range(n + 1)]
        for reihe in vs:
            for v in reihe:
                v.co.z = hoehe(v.co.x, v.co.y)
        for j in range(n):
            for i in range(n):
                bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))

    def fleck(self, farbe, ort, rx, ry, hoch=0.04, **k):
        """flache Scheibe auf dem Boden (Wasser, Weg, Sandfleck), folgt dem Gelände nicht"""
        bm = self.bm(farbe, **k)
        z = self.hoehe(ort[0], ort[1]) + hoch
        saat = self.zufall.random() * 30
        vs = []
        for i in range(28):
            w = math.tau * i / 28
            d = 1 + 0.13 * noise.noise(Vector((math.cos(w) * 1.4 + saat, math.sin(w) * 1.4, saat)))
            vs.append(bm.verts.new((ort[0] + math.cos(w) * rx * d, ort[1] + math.sin(w) * ry * d, z)))
        bm.faces.new(vs)

    def blatt(self, farbe, fuss, spitze, breite, dick=0.12, **k):
        """längliches Blatt vom Fuß zur Spitze (flacher Ellipsoid entlang der Strecke)"""
        a, b = Vector(fuss), Vector(spitze)
        achse = b - a
        dreh = achse.to_track_quat("Z", "Y").to_matrix()
        bm = self.bm(farbe, **k)
        for v in bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)["verts"]:
            v.co = (a + b) / 2 + dreh @ Vector((v.co.x * breite, v.co.y * breite * dick, v.co.z * achse.length / 2))

    def ebene(self, farbe, x, y, z, **k):
        """waagrechte Fläche (offenes Wasser)"""
        bm = self.bm(farbe, **k)
        bm.faces.new([bm.verts.new(p) for p in ((x[0], y[0], z), (x[1], y[0], z), (x[1], y[1], z), (x[0], y[1], z))])

    def band(self, farbe, unten, hoehe, **k):
        """senkrechtes Band über einer Linie aus Punkten (Polarlicht)"""
        bm = self.bm(farbe, **k)
        vs = [(bm.verts.new(p), bm.verts.new((p[0], p[1], p[2] + hoehe(i / (len(unten) - 1))))) for i, p in enumerate(unten)]
        for (a, b), (c, d) in zip(vs, vs[1:]):
            bm.faces.new((a, c, d, b))

    def auf(self, x, y, dz=0.0):
        return (x, y, self.hoehe(x, y) + dz)

    # Kamera: Bühnenpunkt → Punkt am Boden
    def P(self, sx, sy, dz=0.0):
        """Punkt am Boden, der im Bild bei (sx, sy) liegt (sy 0 oben, 1 unten)"""
        vor = (KAMERA_ZIEL - KAMERA_ORT).normalized()
        rechts = vor.cross(Vector((0, 0, 1))).normalized()
        hoch = rechts.cross(vor)
        halb_b = 18 / BRENNWEITE
        halb_h = halb_b * 9 / 16
        strahl = (vor + rechts * (2 * sx - 1) * halb_b + hoch * (1 - 2 * sy) * halb_h).normalized()
        # den Strahl entlanglaufen, bis er im Gelände verschwindet, dann den Treffer eingrenzen
        unter = lambda t: (KAMERA_ORT + strahl * t).z <= self.hoehe((KAMERA_ORT + strahl * t).x, (KAMERA_ORT + strahl * t).y)
        t0, t1 = 0.0, 0.5
        while t1 < 400 and not unter(t1):
            t0, t1 = t1, t1 + 0.5
        for _ in range(18):
            m = (t0 + t1) / 2
            if unter(m):
                t1 = m
            else:
                t0 = m
        p = KAMERA_ORT + strahl * t1
        return (p.x, p.y, self.hoehe(p.x, p.y) + dz)

    def Q(self, sx, sy, tiefe):
        """Punkt in der Luft: im Bild bei (sx, sy), tiefe Meter vor der Kamera (für Äste, Lianen)"""
        vor = (KAMERA_ZIEL - KAMERA_ORT).normalized()
        rechts = vor.cross(Vector((0, 0, 1))).normalized()
        hoch = rechts.cross(vor)
        halb_b = 18 / BRENNWEITE
        halb_h = halb_b * 9 / 16
        return tuple(KAMERA_ORT + (vor + rechts * (2 * sx - 1) * halb_b + hoch * (1 - 2 * sy) * halb_h) * tiefe)

    # Bausteine
    def fels(self, ort, r, farbe="#8a8480", flach=0.65):
        self.kugel(farbe, (ort[0], ort[1], ort[2] + r * flach * 0.4), r, (1, 0.9, flach), rausch=0.35)

    def busch(self, ort, r, farbe):
        for i in range(3):
            w = self.zufall.random() * math.tau
            self.kugel(farbe, (ort[0] + math.cos(w) * r * 0.5, ort[1] + math.sin(w) * r * 0.4, ort[2] + r * 0.45), r * (0.6 + 0.3 * self.zufall.random()), (1, 1, 0.75), rausch=0.25)

    def laubbaum(self, ort, h, krone, stamm="#6b4a32", breit=1.0):
        x, y, z = ort
        self.rohr(stamm, (x, y, z), (x, y, z + h * 0.6), h * 0.07, h * 0.045)
        for i in range(5):
            w = self.zufall.random() * math.tau
            a = self.zufall.random() * h * 0.22 * breit
            self.kugel(krone, (x + math.cos(w) * a, y + math.sin(w) * a * 0.6, z + h * (0.68 + 0.2 * self.zufall.random())), h * (0.2 + 0.1 * self.zufall.random()) * breit, (1, 1, 0.85), rausch=0.3)

    def tanne(self, ort, h, farbe="#2f6b4a", stamm="#5a3d2a"):
        x, y, z = ort
        self.rohr(stamm, (x, y, z), (x, y, z + h * 0.3), h * 0.04)
        for i in range(4):
            self.kegel(farbe, (x, y, z + h * (0.16 + 0.19 * i)), h * (0.3 - 0.055 * i), h * 0.36, 9)

    def gras(self, ort, h, farbe, n=5):
        x, y, z = ort
        for i in range(n):
            w = self.zufall.random() * math.tau
            d = self.zufall.random() * h * 0.5
            spitze = (x + math.cos(w) * (d + h * 0.35), y + math.sin(w) * d * 0.5, z + h * (0.7 + 0.5 * self.zufall.random()))
            self.rohr(farbe, (x + math.cos(w) * d * 0.4, y + math.sin(w) * d * 0.3, z), spitze, h * 0.07, 0.0, 4)

    def streue(self, wie_oft, fn, x=(0.02, 0.98), y=(0.5, 0.99), frei=None):
        """fn(Punkt am Boden) an zufälligen Bildpunkten; frei(sx, sy) → True hält Stellen leer"""
        for _ in range(wie_oft):
            sx = x[0] + self.zufall.random() * (x[1] - x[0])
            sy = y[0] + self.zufall.random() * (y[1] - y[0])
            if frei and frei(sx, sy):
                continue
            fn(self.P(sx, sy), sy)


def huegel(wellen, saat=0.0, flach_bis=2.0, ab=10.0):
    """Geländehöhe: vorn eben (bis y = flach_bis), dahinter sanfte Hügel, die nach hinten anwachsen"""
    def h(x, y):
        t = max(0.0, min(1.0, (y - flach_bis) / ab))
        t = t * t * (3 - 2 * t)
        z = 0.0
        for hoehe, weite in wellen:
            z += hoehe * (0.5 + 0.5 * noise.noise(Vector((x / weite + saat, y / weite + saat * 0.5, saat))))
        return z * t + 0.12 * noise.noise(Vector((x / 3.0, y / 3.0, saat + 9)))
    return h


# ── Szenen ────────────────────────────────────────────────────────────────

def savanne(s):
    gras, gras2, halm = "#dcb45c", "#cda24a", "#b8862f"
    h = huegel([(2.2, 16), (1.0, 6)], 3.0, 9.0, 12.0)
    s.boden(gras, h)
    # ferne Ebene und Kilimandscharo
    s.kugel("#c9b08a", (0, 120, -14), 60, (3.2, 1, 0.42), rausch=0.1, fein=3)
    s.kegel("#a99bc0", (-34, 150, 4), 46, 34, 24, oben=9)
    s.kegel("#f3eef6", (-34, 150, 31), 14.5, 8, 24, oben=8.6)
    # Wasserloch links in der Mitte, mit Ufer
    w = s.P(0.22, 0.715)
    s.fleck("#b8935a", w, 7.4, 3.0, 0.03)
    s.fleck("#4f9fe0", w, 6.4, 2.3, 0.06)
    for sx, sy in ((0.04, 0.705), (0.4, 0.7), (0.33, 0.69), (0.1, 0.69)):
        s.gras(s.P(sx, sy), 1.0, "#7f9a3c", 7)
    # Schirmakazien
    def akazie(ort, hh):
        x, y, z = ort
        s.rohr("#6b4a2b", (x, y, z), (x + hh * 0.08, y, z + hh * 0.55), hh * 0.06, hh * 0.04)
        for dx in (-0.28, 0.3):
            s.rohr("#6b4a2b", (x + hh * 0.08, y, z + hh * 0.5), (x + hh * dx, y, z + hh * 0.86), hh * 0.035, hh * 0.02)
        for i in range(6):
            a = (i / 5 - 0.5) * hh * 1.0
            s.kugel("#7d9a3e" if i % 2 else "#8cab48", (x + a + hh * 0.04, y + (i % 3 - 1) * hh * 0.1, z + hh * (0.92 + 0.04 * (i % 2))), hh * 0.27, (1.25, 1, 0.34), rausch=0.25)
    akazie(s.P(0.78, 0.60), 7.5)
    akazie(s.P(0.52, 0.545), 6.5)
    akazie(s.P(0.94, 0.72), 6.0)
    akazie(s.P(0.05, 0.585), 7.0)
    # Termitenhügel, Felsen, Büsche
    t = s.P(0.63, 0.7)
    s.kegel("#b07a4a", t, 0.9, 2.6, 8, oben=0.25)
    s.kegel("#b07a4a", (t[0] + 0.7, t[1], t[2]), 0.55, 1.5, 8, oben=0.15)
    for sx, sy, r in ((0.45, 0.7, 0.9), (0.48, 0.715, 0.5), (0.88, 0.8, 0.7), (0.02, 0.76, 0.8)):
        s.fels(s.P(sx, sy), r, "#a08a78")
    for sx, sy in ((0.33, 0.575), (0.68, 0.565), (0.9, 0.6), (0.15, 0.56)):
        s.busch(s.P(sx, sy), 1.3, "#8a9c44")
    # trockenes Gras: hinten dicht, vorn nur am Rand (die Mitte bleibt frei für die Tiere)
    s.streue(260, lambda p, sy: s.gras(p, 0.35 + 0.5 * (sy - 0.5), halm if s.zufall.random() < 0.6 else gras2, 4),
             y=(0.56, 0.8), frei=lambda sx, sy: abs(sx - 0.22) < 0.24 and abs(sy - 0.715) < 0.04)
    s.streue(26, lambda p, sy: s.gras(p, 0.55, halm, 6), y=(0.965, 0.995))
    return dict(sonne=("#fff0d0", 4.2, (58, 0, -35)), welt=("#f4d8a8", 0.9), mond=("#8fa0e0", 0.5), nachtwelt=("#28305a", 0.35))


def riff(s):
    sand, sand2 = "#e8d6a0", "#d8c288"
    h = huegel([(1.6, 12), (0.5, 4)], 5.0, 3.0, 12.0)
    s.boden(sand, h)
    # ferne Felsen im blauen Dunst
    for x, y, r, f in ((-30, 60, 16, "#2f7fa8"), (8, 70, 20, "#2a7aa2"), (40, 58, 15, "#3486ae"), (-8, 42, 9, "#3a8fb4"), (26, 40, 8, "#3a8fb4")):
        s.kugel(f, (x, y, -2), r, (1.3, 1, 0.75), rausch=0.4)
    # Riffblöcke links und rechts
    for sx, sy, r, f in ((0.07, 0.66, 4.5, "#8a7f9a"), (0.93, 0.64, 5.0, "#857a94"), (0.5, 0.6, 3.4, "#8f84a0"), (0.28, 0.6, 2.4, "#8a7f9a"), (0.74, 0.6, 2.6, "#8a7f9a")):
        p = s.P(sx, sy)
        s.kugel(f, (p[0], p[1], p[2] + r * 0.2), r, (1.2, 1, 0.6), rausch=0.45)

    def astkoralle(ort, hh, farbe):
        x, y, z = ort
        for i in range(5):
            w = (i - 2) * 0.42 + (s.zufall.random() - 0.5) * 0.2
            m = (x + math.sin(w) * hh * 0.5, y, z + math.cos(w) * hh * 0.55)
            s.schlauch(farbe, [(x, y, z), m, (m[0] + math.sin(w * 1.5) * hh * 0.3, y, m[2] + hh * 0.42)], hh * 0.075, hh * 0.05, seiten=7)
            s.rohr(farbe, m, (m[0] - math.sin(w) * hh * 0.25, y + 0.1, m[2] + hh * 0.3), hh * 0.05, hh * 0.035, 6)

    def hirnkoralle(ort, r, farbe):
        s.kugel(farbe, (ort[0], ort[1], ort[2] + r * 0.25), r, (1, 1, 0.7), rausch=0.12, fein=3)

    def faecher(ort, hh, farbe):
        x, y, z = ort
        s.rohr(farbe, (x, y, z), (x, y, z + hh * 0.3), hh * 0.05)
        s.kugel(farbe, (x, y, z + hh * 0.72), hh * 0.5, (1, 0.07, 1), rausch=0.25, fein=3)

    def roehren(ort, hh, farbe):
        for i in range(4):
            dx = (i - 1.5) * hh * 0.24
            l = hh * (0.6 + 0.4 * s.zufall.random())
            s.rohr(farbe, (ort[0] + dx, ort[1], ort[2]), (ort[0] + dx * 1.3, ort[1], ort[2] + l), hh * 0.1, hh * 0.13, 8)

    def tang(ort, hh, farbe):
        x, y, z = ort
        pk = [(x + math.sin(i * 0.9 + x) * hh * 0.08, y, z + hh * i / 6) for i in range(7)]
        s.schlauch(farbe, pk, hh * 0.035, hh * 0.012, seiten=5)

    astkoralle(s.P(0.12, 0.74), 3.4, "#f0617a")
    astkoralle(s.P(0.85, 0.72), 3.0, "#f49a3a")
    astkoralle(s.P(0.46, 0.66), 2.4, "#f0617a")
    astkoralle(s.P(0.66, 0.68), 2.0, "#b07ae0")
    hirnkoralle(s.P(0.3, 0.72), 1.7, "#f2a24a")
    hirnkoralle(s.P(0.95, 0.84), 1.5, "#e8884a")
    hirnkoralle(s.P(0.58, 0.7), 1.2, "#f4c85a")
    faecher(s.P(0.2, 0.69), 4.0, "#a070e0")
    faecher(s.P(0.76, 0.7), 3.6, "#e86a90")
    roehren(s.P(0.38, 0.7), 2.2, "#f4d04a")
    roehren(s.P(0.03, 0.86), 2.0, "#5ad0c0")
    for sx, sy, hh in ((0.06, 0.78, 5.5), (0.16, 0.8, 4.0), (0.9, 0.77, 5.0), (0.98, 0.8, 6.0), (0.54, 0.65, 3.5), (0.34, 0.66, 3.0), (0.72, 0.66, 3.2)):
        tang(s.P(sx, sy), hh, "#3f9a5a" if hh > 3.6 else "#58b06a")
    for sx, sy, r in ((0.25, 0.83, 0.5), (0.7, 0.86, 0.6), (0.62, 0.79, 0.35), (0.44, 0.8, 0.4)):
        s.fels(s.P(sx, sy), r, "#b8ac98")
    # Sandrippel und Muscheln vorn
    s.streue(60, lambda p, sy: s.kugel(sand2, (p[0], p[1], p[2] - 0.05), 1.1, (2.2, 0.35, 0.07)), y=(0.72, 0.99))
    s.streue(14, lambda p, sy: s.kugel("#f6e8dc", (p[0], p[1], p[2] + 0.05), 0.16, (1, 1, 0.6)), y=(0.8, 0.99))
    return dict(sonne=("#d8f4ff", 3.0, (20, 0, -20)), welt=("#3a9ac8", 1.3), mond=("#7aa0e8", 0.6), nachtwelt=("#12406a", 0.6))


def wald(s):
    wiese, wiese2 = "#5c9a48", "#4f8a40"
    h = huegel([(2.4, 14), (0.8, 5)], 11.0)
    s.boden(wiese, h)
    # Waldrand hinten: dichte Reihen aus Laubbäumen und Tannen
    for i in range(26):
        sx = -0.05 + 1.1 * i / 25 + (s.zufall.random() - 0.5) * 0.03
        sy = 0.535 + 0.035 * s.zufall.random()
        p = s.P(sx, sy)
        if i % 3 == 1:
            s.tanne(p, 9 + 4 * s.zufall.random(), "#2a5f44" if i % 2 else "#33704c")
        else:
            s.laubbaum(p, 9 + 4 * s.zufall.random(), ("#4d9044", "#5aa24c", "#437f3e")[i % 3])
    # große Bäume am Rand der Lichtung; links die Eiche mit dem Ast für den Kauz (Bild 0,2 | 0,478)
    eiche = s.P(0.085, 0.8)
    s.rohr("#6a4a30", eiche, (eiche[0], eiche[1], eiche[2] + 9), 0.75, 0.5)
    ast = [s.Q(0.105, 0.5, 19.2), s.Q(0.17, 0.49, 19.2), s.Q(0.24, 0.485, 19.2), s.Q(0.3, 0.47, 19.2)]
    s.schlauch("#6a4a30", ast, 0.28, 0.14)
    for sx, sy, r in ((0.05, 0.2, 3.2), (0.14, 0.1, 3.6), (0.0, 0.36, 2.6), (0.24, 0.22, 2.8), (0.31, 0.4, 1.3)):
        q = s.Q(sx, sy, 19.5)
        s.kugel("#4a8e42" if r > 2.7 else "#58a04a", q, r, (1.1, 1, 0.85), rausch=0.3)
    birke = s.P(0.93, 0.78)
    s.rohr("#ece8dc", birke, (birke[0] + 0.3, birke[1], birke[2] + 10), 0.36, 0.2)
    for i in range(6):
        z = birke[2] + 1.2 + i * 1.3
        s.rohr("#3a3530", (birke[0] - 0.3 + i * 0.03, birke[1] - 0.25, z), (birke[0] + 0.1 + i * 0.03, birke[1] - 0.3, z + 0.05), 0.09, 0.05, 5)
    for sx, sy, r in ((0.9, 0.16, 2.8), (0.99, 0.28, 2.6), (0.84, 0.3, 2.0), (0.96, 0.05, 2.4)):
        s.kugel("#7fbf55", s.Q(sx, sy, 20), r, (1, 1, 0.9), rausch=0.3)
    s.laubbaum(s.P(0.72, 0.6), 8, "#5aa24c")
    s.tanne(s.P(0.6, 0.585), 9)
    s.tanne(s.P(0.36, 0.59), 8, "#33704c")
    s.laubbaum(s.P(0.47, 0.575), 7.5, "#437f3e")
    # Bach, Baumstumpf, liegender Stamm, Steine, Pilze, Farn
    for i in range(7):
        t = i / 6
        p = s.P(0.62 + 0.2 * t + 0.03 * math.sin(t * 6), 0.62 + 0.14 * t)
        s.fleck("#4a98dc", p, 1.5 + 1.2 * t, 0.75 + 0.3 * t, 0.05)
    st = s.P(0.36, 0.72)
    s.rohr("#7a5638", st, (st[0], st[1], st[2] + 0.9), 0.75, 0.65, 10)
    s.rohr("#c9a878", (st[0], st[1], st[2] + 0.9), (st[0], st[1], st[2] + 0.93), 0.62, 0.62, 10)
    a, b = s.P(0.44, 0.69), s.P(0.57, 0.71)
    s.rohr("#6f4e34", (a[0], a[1], a[2] + 0.45), (b[0], b[1], b[2] + 0.5), 0.5, 0.45, 10)
    for sx, sy, r in ((0.22, 0.7, 0.8), (0.26, 0.71, 0.45), (0.8, 0.84, 0.6), (0.52, 0.64, 0.5)):
        s.fels(s.P(sx, sy), r, "#8f8f92")
    def pilz(p, sy):
        g = 0.22 + 0.2 * s.zufall.random()
        s.rohr("#efe6d2", p, (p[0], p[1], p[2] + g), g * 0.28, g * 0.22, 6)
        s.kugel("#d24a3a" if s.zufall.random() < 0.7 else "#c98a4a", (p[0], p[1], p[2] + g), g * 0.75, (1, 1, 0.55))
    s.streue(16, pilz, x=(0.15, 0.5), y=(0.7, 0.8))
    s.streue(10, pilz, x=(0.02, 0.2), y=(0.86, 0.99))
    def farn(p, sy):
        s.gras(p, 0.9, "#3f8a3e", 8)
    s.streue(30, farn, y=(0.6, 0.76), frei=lambda sx, sy: 0.6 < sx < 0.86)
    s.streue(14, farn, x=(0.0, 0.12), y=(0.8, 0.99))
    s.streue(14, farn, x=(0.88, 1.0), y=(0.8, 0.99))
    s.streue(120, lambda p, sy: s.gras(p, 0.3, wiese2, 4), y=(0.6, 0.99))
    s.streue(50, lambda p, sy: s.kugel(("#f6f0a0", "#ffffff", "#f2a0c0")[int(s.zufall.random() * 3)], (p[0], p[1], p[2] + 0.12), 0.07), y=(0.72, 0.99))
    if s.nacht:
        s.streue(40, lambda p, sy: s.kugel("#f6f0a0", (p[0], p[1], p[2] + 0.6 + 1.8 * s.zufall.random()), 0.06, leucht=30), y=(0.56, 0.95))
    return dict(sonne=("#fff4d8", 4.0, (50, 0, 30)), welt=("#cfe8c8", 0.9), mond=("#8fa8e8", 0.55), nachtwelt=("#1c2c4a", 0.35))


def arktis(s):
    schnee, eis, wasser = "#eef3f9", "#bfe0f2", "#2a6fa8"
    # vorn Schnee, dahinter (Bühne 0,585–0,67) offenes Wasser mit Schollen, hinten Packeis und Berge
    def h(x, y):
        z = 0.5 * noise.noise(Vector((x / 9, y / 9, 3.0))) + 0.15 * noise.noise(Vector((x / 2.5, y / 2.5, 8.0)))
        kante = 9.0 + 1.6 * noise.noise(Vector((x / 7, 0.0, 5.0)))
        ufer = min(1.0, max(0.0, (kante - y) / 1.2))
        hinten = min(1.0, max(0.0, (y - 34 - 2 * noise.noise(Vector((x / 9, 2.0, 1.0)))) / 1.5))
        return (z + 0.55) * ufer * 0.8 - 1.2 * (1 - ufer) * (1 - hinten) + hinten * (0.5 + 1.0 * (0.5 + 0.5 * noise.noise(Vector((x / 14, y / 14, 1.0)))))
    s.boden(schnee, h, n=180)
    s.ebene(wasser, (-80, 80), (6, 40), -0.35)
    # Eiskanten: blaue Stufe am vorderen und hinteren Ufer
    for i in range(40):
        x = -34 + 68 * i / 39
        s.kugel(eis, (x, 9.4 + 1.6 * noise.noise(Vector((x / 7, 0.0, 5.0))), -0.3), 1.2, (1.3, 0.45, 0.36), rausch=0.3)
    # ferne Schneeberge: rund, mit blauen Schattenseiten
    for x, y, r, hh in ((-70, 140, 34, 30), (-36, 150, 30, 40), (0, 160, 36, 34), (34, 150, 28, 44), (70, 140, 34, 30)):
        s.kegel("#f2f6fb", (x, y, 0), r, hh, 7, glatt=False)
        s.kegel("#e2ecf6", (x + r * 0.7, y - 6, 0), r * 0.6, hh * 0.55, 6, glatt=False)
    # Eisberge im Wasser und am hinteren Ufer
    for sx, sy, r in ((0.14, 0.575, 4.5), (0.74, 0.57, 6.0), (0.93, 0.585, 3.2), (0.4, 0.565, 3.0)):
        p = s.P(sx, sy)
        s.kegel("#a8d4ee", (p[0], p[1], -0.6), r, r * 1.5, 5, oben=r * 0.22, glatt=False)
        s.kegel("#e4f2fb", (p[0] + r * 0.55, p[1] + 0.6, -0.6), r * 0.62, r * 0.95, 5, oben=r * 0.12, glatt=False)
    # Schollen im Wasser (flach, mit blauem Rand)
    for sx, sy, r in ((0.3, 0.645, 2.2), (0.55, 0.615, 2.8), (0.86, 0.65, 2.0), (0.07, 0.63, 1.7), (0.68, 0.66, 1.3), (0.2, 0.6, 1.2)):
        p = s.P(sx, sy)
        s.kugel(eis, (p[0], -0.0 + p[1], -0.42), r * 1.05, (1.3, 0.75, 0.1), rausch=0.2)
        s.kugel(schnee, (p[0], p[1], -0.3), r, (1.3, 0.75, 0.1), rausch=0.2)
    # Schneewehen, Eisblöcke und blaue Schatten vorn
    for sx, sy, r in ((0.12, 0.78, 2.6), (0.5, 0.76, 2.2), (0.86, 0.8, 3.0), (0.33, 0.9, 2.4), (0.7, 0.93, 2.2)):
        p = s.P(sx, sy)
        s.kugel("#ffffff", (p[0], p[1], p[2] - 0.05), r, (1.6, 0.9, 0.22), rausch=0.2)
    for sx, sy, r in ((0.04, 0.74, 1.5), (0.96, 0.73, 1.7), (0.93, 0.88, 1.0), (0.2, 0.72, 0.7), (0.6, 0.705, 0.8)):
        p = s.P(sx, sy)
        s.kegel("#a8d4ee", p, r, r * 1.7, 5, oben=r * 0.3, glatt=False)
        s.kegel("#d8ecf8", (p[0] + r * 0.9, p[1] - 0.3, p[2]), r * 0.55, r * 0.9, 5, oben=r * 0.15, glatt=False)
    if s.nacht:
        # Polarlicht: leuchtende Vorhänge am Himmel
        for k, (farbe, z0, hh) in enumerate((("#58f0a8", 44, 20), ("#7ad8ff", 56, 16), ("#b890ff", 70, 14))):
            unten = [(-150 + 300 * i / 60, 220 + 12 * math.sin(i / 60 * 9 + k), z0 + 6 * math.sin(i / 60 * 7 + k * 2)) for i in range(61)]
            s.band(farbe, unten, lambda t, hh=hh, k=k: hh * (0.7 + 0.3 * math.sin(t * 23 + k)), leucht=1.3, alpha=0.66)
    return dict(sonne=("#fff2dc", 4.4, (64, 0, -50)), welt=("#9cc4f0", 1.15), mond=("#9ab4f0", 0.8), nachtwelt=("#1a2a55", 0.5))


def dschungel(s):
    boden_, moos = "#4f7f3a", "#3f6e34"
    h = huegel([(1.6, 12), (0.6, 4)], 13.0, 8.0, 9.0)
    s.boden(boden_, h)
    # Blätterwand hinten, bis oben
    for i in range(60):
        sx, sy = s.zufall.random() * 1.1 - 0.05, 0.02 + 0.52 * s.zufall.random()
        q = s.Q(sx, sy, 60 + 14 * s.zufall.random())
        s.kugel(("#1f5a34", "#2a6a3a", "#1a5030", "#2f7440")[i % 4], q, 6.5 + 4 * s.zufall.random(), (1.2, 1, 0.8), rausch=0.4)
    for i in range(34):
        sx, sy = s.zufall.random() * 1.1 - 0.05, 0.3 + 0.24 * s.zufall.random()
        q = s.Q(sx, sy, 40 + 8 * s.zufall.random())
        s.kugel(("#3a8a40", "#4a9a44", "#5aaa4c")[i % 3], q, 3.2 + 2.4 * s.zufall.random(), (1.2, 1, 0.75), rausch=0.4)
    # Urwaldriesen mit Brettwurzeln links und rechts, Stämme in der Mitte hinten
    def riese(sx, sy, r, hh, farbe="#6a5238"):
        p = s.P(sx, sy)
        s.rohr(farbe, p, (p[0], p[1], p[2] + hh), r, r * 0.8, 12)
        for i in range(5):
            w = math.pi * (0.9 + 1.2 * i / 4)
            s.rohr(farbe, (p[0] + math.cos(w) * r * 2.4, p[1] + math.sin(w) * r * 1.6, p[2] - 0.1), (p[0], p[1], p[2] + r * 3.4), r * 0.28, r * 0.5, 6)
    riese(0.04, 0.7, 1.5, 26)
    riese(0.97, 0.68, 1.7, 26)
    riese(0.32, 0.57, 1.1, 30, "#5e4a34")
    riese(0.7, 0.56, 1.2, 30, "#5e4a34")
    # der große Ast quer durchs Bild (Bühne y = 0,42): darauf sitzen Vögel, Affe, Leguan, daran hängt das Faultier
    ast = [s.Q(-0.03, 0.455, 20), s.Q(0.15, 0.44, 20), s.Q(0.35, 0.432, 20), s.Q(0.55, 0.432, 20), s.Q(0.78, 0.44, 20), s.Q(1.03, 0.452, 20)]
    s.schlauch("#6f5236", ast, 0.36, 0.33, seiten=10)
    for sx in (0.12, 0.3, 0.47, 0.66, 0.84):
        q = s.Q(sx, 0.428, 19.9)
        s.kugel(moos, q, 0.5, (2.2, 0.8, 0.35), rausch=0.3)
    # Lianen hängen vom Blätterdach
    for sx, lang in ((0.1, 0.34), (0.22, 0.26), (0.4, 0.3), (0.6, 0.22), (0.74, 0.3), (0.9, 0.36), (0.52, 0.16)):
        pk = [s.Q(sx + 0.012 * math.sin(i * 1.3 + sx * 20), -0.02 + lang * i / 7, 19.4 + 2 * sx) for i in range(8)]
        s.schlauch("#5a4a2e", pk, 0.2, 0.14, seiten=6)
        for i in (2, 4, 6):
            s.blatt("#6ab84c", pk[i], (pk[i][0] + 0.7, pk[i][1], pk[i][2] - 0.5), 0.28)
    # Blätterdach oben und große Blätter an den Rändern
    for i in range(18):
        q = s.Q(-0.05 + 1.1 * i / 17, 0.03 + 0.07 * s.zufall.random(), 19 + 3 * s.zufall.random())
        s.kugel(("#3f8a3e", "#4c9a44", "#357a38")[i % 3], q, 2.4 + 1.2 * s.zufall.random(), (1.3, 1, 0.6), rausch=0.35)
    def blattpflanze(p, sy, hh=None, farbe=None):
        """Staude aus großen, nach außen fallenden Blättern"""
        hh = hh or 1.6 + 1.6 * s.zufall.random()
        farbe = farbe or ("#3f9a44", "#52ae4c", "#2f8a40", "#64b850")[int(s.zufall.random() * 4)]
        for i in range(7):
            w = math.tau * i / 7 + s.zufall.random() * 0.5
            aus = 0.35 + 0.5 * s.zufall.random()
            spitze = (p[0] + math.cos(w) * hh * aus, p[1] + math.sin(w) * hh * aus * 0.5, p[2] + hh * (1.0 - 0.45 * aus))
            s.blatt(farbe, p, spitze, hh * 0.2)

    s.streue(26, blattpflanze, y=(0.58, 0.74))
    s.streue(9, blattpflanze, x=(0.0, 0.13), y=(0.8, 0.99))
    s.streue(9, blattpflanze, x=(0.87, 1.0), y=(0.8, 0.99))
    # Tümpel, Steine, Blüten
    t = s.P(0.5, 0.715)
    s.fleck("#3a98c8", t, 6.0, 2.2, 0.05)
    for sx, sy, r in ((0.33, 0.72, 0.7), (0.68, 0.715, 0.6), (0.25, 0.83, 0.5), (0.78, 0.8, 0.55)):
        s.fels(s.P(sx, sy), r, "#6f7a6a")
    s.streue(26, lambda p, sy: s.kugel(("#f25a6a", "#f6b03a", "#f070c0")[int(s.zufall.random() * 3)], (p[0], p[1], p[2] + 0.5 + s.zufall.random()), 0.16), y=(0.58, 0.76))
    s.streue(120, lambda p, sy: s.gras(p, 0.32, moos, 4), y=(0.62, 0.99))
    if s.nacht:
        s.streue(36, lambda p, sy: s.kugel("#b8f070", (p[0], p[1], p[2] + 0.5 + 2.2 * s.zufall.random()), 0.06, leucht=30), y=(0.5, 0.95))
    return dict(sonne=("#f4ffd8", 3.4, (40, 0, 20)), welt=("#bfe0a8", 1.0), mond=("#88b0d8", 0.5), nachtwelt=("#16302a", 0.4))


def urzeit(s):
    erde, erde2 = "#a8b060", "#96a054"
    h = huegel([(2.6, 15), (0.9, 5)], 17.0, 9.0, 12.0)
    s.boden(erde, h)
    # Vulkan mit Rauch und Lava, Bergkette
    vx, vy = 30, 130
    s.kegel("#6a5a5e", (vx, vy, -2), 44, 40, 24, oben=7)
    s.kegel("#4a3e44", (vx, vy, 36.5), 8.2, 2.5, 24, oben=7.4)
    lava = dict(leucht=4.0 if s.nacht else 1.6)
    s.kugel("#ff7a2a", (vx, vy, 38.6), 6.6, (1, 1, 0.15), **lava)
    for w, l in ((3.9, 26), (4.5, 18), (5.2, 24)):
        pk = []
        for i in range(7):
            z = 37.5 - l * i / 6
            r = 44 - 37 * (z + 2) / 40 + 0.6
            ww = w + 0.12 * math.sin(i * 1.7)
            pk.append((vx + math.cos(ww) * r, vy + math.sin(ww) * r, z))
        s.schlauch("#ff6a22", pk, 1.3, 0.8, seiten=6, **lava)
    for i in range(7):
        s.kugel("#8a8088" if i % 2 else "#9a9098", (vx + 2.5 * i + math.sin(i) * 2, vy, 43 + i * 5.5), 4.2 + i * 1.1, (1.1, 1, 0.9), rausch=0.3)
    for x, y, r, hh in ((-52, 140, 30, 24), (-18, 150, 26, 18), (70, 150, 30, 20)):
        s.kegel("#8a8a96", (x, y, -2), r, hh, 9, oben=r * 0.12)
    # See links, Schachtelhalme am Ufer
    see = s.P(0.22, 0.71)
    s.fleck("#8a9a50", see, 8.6, 3.0, 0.03)
    s.fleck("#4a9ad8", see, 7.6, 2.4, 0.05)

    def schachtelhalm(p, sy, hh=None):
        hh = hh or 1.4 + 1.4 * s.zufall.random()
        s.rohr("#4f9a50", p, (p[0], p[1], p[2] + hh), hh * 0.035, hh * 0.02, 6)
        for i in range(1, 6):
            z = p[2] + hh * i / 6
            s.kugel("#3f8a44", (p[0], p[1], z), hh * 0.05, (1, 1, 0.5), fein=1)
            s.kegel("#5aa85a", (p[0], p[1], z), hh * (0.2 - 0.025 * i), hh * 0.1, 7, oben=hh * 0.02)

    def palmfarn(p, hh, farbe="#3f9a48"):
        """Baumfarn oder Palmfarn: Stamm mit Schopf aus Wedeln"""
        x, y, z = p
        s.rohr("#6a5238", (x, y, z), (x + hh * 0.05, y, z + hh * 0.62), hh * 0.06, hh * 0.05, 9)
        for i in range(9):
            w = math.tau * i / 9
            spitze = (x + math.cos(w) * hh * 0.55, y + math.sin(w) * hh * 0.3, z + hh * (0.5 + 0.18 * math.sin(w)))
            mitte = (x + math.cos(w) * hh * 0.3 + hh * 0.05, y + math.sin(w) * hh * 0.15, z + hh * 0.78)
            s.schlauch(farbe, [(x + hh * 0.05, y, z + hh * 0.62), mitte, spitze], hh * 0.035, hh * 0.012, seiten=5)
            s.kugel(farbe, ((mitte[0] + spitze[0]) / 2, (mitte[1] + spitze[1]) / 2, (mitte[2] + spitze[2]) / 2), hh * 0.2, (abs(math.cos(w)) * 0.8 + 0.4, 0.3, 0.2), fein=1)

    def araukarie(p, hh):
        x, y, z = p
        s.rohr("#5e4634", (x, y, z), (x, y, z + hh), hh * 0.035, hh * 0.015, 8)
        for i in range(5):
            zz = z + hh * (0.45 + 0.12 * i)
            s.kugel("#2f7a4a", (x, y, zz), hh * (0.2 - 0.03 * i), (1, 1, 0.2), rausch=0.2)

    for sx, sy, hh in ((0.06, 0.6, 9), (0.42, 0.565, 8), (0.6, 0.575, 10), (0.9, 0.59, 9)):
        araukarie(s.P(sx, sy), hh)
    for sx, sy, hh in ((0.96, 0.74, 6.5), (0.03, 0.75, 6.0), (0.5, 0.6, 4.5), (0.75, 0.6, 5.0), (0.34, 0.585, 4.0)):
        palmfarn(s.P(sx, sy), hh)
    s.streue(24, schachtelhalm, x=(0.02, 0.46), y=(0.6, 0.69))
    s.streue(10, schachtelhalm, x=(0.86, 1.0), y=(0.78, 0.98))
    s.streue(8, schachtelhalm, x=(0.0, 0.12), y=(0.82, 0.98))
    for sx, sy, r in ((0.55, 0.68, 1.3), (0.6, 0.69, 0.7), (0.8, 0.82, 0.9), (0.13, 0.84, 0.8), (0.4, 0.64, 0.8)):
        s.fels(s.P(sx, sy), r, "#8f8a84")
    # Farne am Boden, ein Riesenknochen
    def farn(p, sy):
        s.gras(p, 0.7 + 0.5 * (sy - 0.5), "#4a9a4a" if s.zufall.random() < 0.5 else "#3a8840", 8)
    s.streue(60, farn, y=(0.58, 0.76), frei=lambda sx, sy: abs(sx - 0.22) < 0.26 and abs(sy - 0.71) < 0.04)
    s.streue(90, lambda p, sy: s.gras(p, 0.3, erde2, 4), y=(0.66, 0.99))
    k = s.P(0.68, 0.73)
    s.rohr("#efe8d6", (k[0] - 1.1, k[1], k[2] + 0.2), (k[0] + 1.1, k[1] + 0.3, k[2] + 0.2), 0.14, 0.14, 7)
    for dx in (-1.1, 1.1):
        for dy in (-0.16, 0.16):
            s.kugel("#efe8d6", (k[0] + dx, k[1] + dy + (0.3 if dx > 0 else 0), k[2] + 0.2), 0.22)
    return dict(sonne=("#ffe8c8", 4.0, (55, 0, -30)), welt=("#f0dcb8", 0.9), mond=("#a098e0", 0.5), nachtwelt=("#2a2444", 0.4))


SZENEN = {"savanne": savanne, "riff": riff, "wald": wald, "arktis": arktis, "dschungel": dschungel, "urzeit": urzeit}


# ── Rendern ───────────────────────────────────────────────────────────────

def leere():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for sammlung in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for d in list(sammlung):
            sammlung.remove(d)


def grafikkarte(sz):
    sz.render.engine = "CYCLES"
    if "--gpu" not in ARGS:
        sz.cycles.device = "CPU"
        return None
    try:
        p = bpy.context.preferences.addons["cycles"].preferences
        for typ in ("OPTIX", "CUDA"):
            try:
                p.compute_device_type = typ
                p.get_devices()
                if [d for d in p.devices if d.type == typ]:
                    for d in p.devices:
                        d.use = d.type == typ
                    sz.cycles.device = "GPU"
                    return typ
            except TypeError:
                continue
    except KeyError:
        pass
    return None


def rendere(name, nacht):
    leere()
    sz = bpy.context.scene
    s = Szene(nacht)
    licht = SZENEN[name](s)
    s.fertig()
    kam = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    kam.data.lens = BRENNWEITE
    kam.data.sensor_width = 36
    kam.data.clip_end = 600
    kam.location = KAMERA_ORT
    kam.rotation_euler = (KAMERA_ZIEL - KAMERA_ORT).to_track_quat("-Z", "Y").to_euler()
    sz.collection.objects.link(kam)
    sz.camera = kam
    farbe, staerke, winkel = licht["sonne"]
    if nacht:
        # Mondnacht: dunkel, aber die Landschaft bleibt lesbar (die Bühne legt noch einen Schleier darüber)
        farbe, staerke = licht["mond"]
        staerke *= 1.6
    sonne = bpy.data.objects.new("Sonne", bpy.data.lights.new("Sonne", "SUN"))
    sonne.data.energy = staerke
    sonne.data.color = rgb(farbe)[:3]
    sonne.data.angle = math.radians(6)
    sonne.rotation_euler = [math.radians(w) for w in winkel]
    sz.collection.objects.link(sonne)
    sz.world = bpy.data.worlds.new("Welt")
    sz.world.use_nodes = True
    wf, ws = licht["nachtwelt"] if nacht else licht["welt"]
    hg = sz.world.node_tree.nodes["Background"]
    hg.inputs["Color"].default_value = rgb(wf)
    hg.inputs["Strength"].default_value = ws * (1.7 if nacht else 1)
    gpu = grafikkarte(sz)
    sz.cycles.samples = 16 if PROBE else 64
    sz.cycles.use_denoising = True
    sz.cycles.denoiser = "OPTIX" if gpu == "OPTIX" else "OPENIMAGEDENOISE"
    sz.cycles.max_bounces = 3
    sz.render.film_transparent = True
    sz.view_settings.view_transform = "Standard"
    sz.view_settings.look = "None"
    sz.render.resolution_x, sz.render.resolution_y = (640, 360) if PROBE else (1920, 1080)
    sz.render.resolution_percentage = 100
    sz.render.image_settings.file_format = "PNG"
    sz.render.image_settings.color_mode = "RGBA"
    sz.render.filepath = os.path.join(ZIEL, f"{name}-{'nacht' if nacht else 'tag'}.png")
    bpy.ops.render.render(write_still=True)
    print("LANDSCHAFT", sz.render.filepath, gpu)


if __name__ == "__main__":
    os.makedirs(ZIEL, exist_ok=True)
    zeiten = (False,) if PROBE and "--nacht" not in ARGS else (False, True)
    if "--nur-tag" in ARGS:
        zeiten = (False,)
    if "--nur-nacht" in ARGS:
        zeiten = (True,)
    for name in NUR or SZENEN:
        for nacht in zeiten:
            rendere(name, nacht)
