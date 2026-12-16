"""3D-Bausatz des Bestiariums im Bilderbuch-Stil: Bäume, Fachwerkhäuser, die großen Bauten der Hauptstadt,
Dorf- und Friedhofsdinge und Möbel für die Innenräume.

Aufruf:
    blender -b --factory-startup --python scripts/bestiarium/modelle/baue.py -- frontend/public/modelle/bestiarium
    … -- <zielordner> --bild <ordner>      rendert zusätzlich Übersichten (nur zum Ansehen)
    … -- <zielordner> --sculta             erzeugt vorher die Modelle in sculta/*.sculta neu (braucht Node: npx sculta-3d);
                                           ohne den Schalter werden die abgelegten sculta/*.glb gelesen
Prüfbilder aus der Sicht des Spiels: pruefbild.py im selben Ordner.

Ergebnis: bestiarium.glb. Maße in Feldern der Karte (1 = ein Feld), Fuß auf z = 0, Mitte des Grundrisses im Ursprung,
Vorderseite nach −y (Süden, zur Kamera). Jedes Modell besteht aus benannten Teilen `<modell>_<teil>`:
    _wand, _stamm, _ding   tragen ihre fertige Farbe je Ecke
    _dach, _krone, _tuch   tragen nur Helligkeit; die Farbe gibt das Spiel je Stück (Dachfarbe, Baumart, Markise)
    _licht                 leuchtet (Teleportstein, Fenster der Kathedrale)
Die Proportionen folgen echten Bauten — Kathedrale mit Doppelturmfassade, Langhaus, Seitenschiffen, Strebepfeilern
und Chor; Bibliothek als Säulenhalle mit Giebel und Kuppel —, nur höher und bunter. Kanten sind leicht gefast,
damit sie Licht fangen: Das nimmt den Klötzchen-Eindruck.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ZIEL = ARGS[0] if ARGS else "frontend/public/modelle/bestiarium"
BILD = ARGS[ARGS.index("--bild") + 1] if "--bild" in ARGS else None


# Stoff je Ecke, abgelegt in der Deckkraft der Eckenfarbe: Das Spiel legt danach Mauerwerk, Maserung, Putz oder Glanz darüber
GLATT, MAUER, HOLZIG, VERPUTZT, GLAESERN = 1.0, 0.8, 0.6, 0.4, 0.2


def rgb(h, f=1.0, stoff=GLATT):
    """#rrggbb (sRGB) → lineare Farbe für die Ecken; stoff = Kennung der Oberfläche"""
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(min(1.0, lin(int(h[i:i + 2], 16) / 255) * f) for i in (1, 3, 5)) + (stoff,)


WEISS = (1.0, 1.0, 1.0, 1.0)
HOLZ_D, HOLZ, HOLZ_H = rgb("#4a3426", stoff=HOLZIG), rgb("#8a5a34", stoff=HOLZIG), rgb("#b8824a", stoff=HOLZIG)
STEIN_D, STEIN, STEIN_H = rgb("#8e897e", stoff=MAUER), rgb("#b9b4a8", stoff=MAUER), rgb("#d9d3c4")
SAND, SAND_H = rgb("#d8c8a8", stoff=MAUER), rgb("#efe6d0")
GLAS, GLAS_WARM, TUER = rgb("#7fc4e8", stoff=GLAESERN), rgb("#ffe08a", stoff=GLAESERN), rgb("#6b4226", stoff=HOLZIG)
PUTZ = [rgb(h, stoff=VERPUTZT) for h in ("#f2e6c8", "#ecd6a6", "#f2d8cc", "#dfe8ec", "#eee2b0", "#f6eedb", "#e9cfa0")]
BUNT = [rgb(h) for h in ("#e04848", "#f0b838", "#48a8e0", "#58c878", "#a868d8")]
RINDE, BIRKE = rgb("#6b4a34", stoff=HOLZIG), rgb("#ece8dc")
GOLD, WASSER, EISEN = rgb("#f0c850"), rgb("#4fb6e8"), rgb("#4a4a56")
ROT, TUCH = rgb("#c0392b"), rgb("#f4ecd8", stoff=VERPUTZT)
M_D, M_M, M_H = rgb("#8a5e3a", stoff=HOLZIG), rgb("#c08a54", stoff=HOLZIG), rgb("#deb478", stoff=HOLZIG)   # Möbelholz: heller und wärmer als das Fachwerk
BLUMEN = [rgb(h) for h in ("#e8483a", "#f6c83a", "#f08ac0", "#f4f4f0", "#9a6ad8")]
GRUEN = rgb("#4a9a44")


class Bau:
    """Sammelt Körper in einem bmesh; jede Fläche bekommt ihre Farbe an den Ecken."""

    def __init__(self):
        self.bm = bmesh.new()
        self.f = self.bm.loops.layers.color.new("Farbe")

    def _farbe(self, geo, farbe):
        for fl in {f for v in geo["verts"] for f in v.link_faces}:
            for l in fl.loops:
                l[self.f] = farbe

    def kiste(self, x0, y0, z0, x1, y1, z1, farbe):
        m = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), 1))
        self._farbe(bmesh.ops.create_cube(self.bm, size=1, matrix=m), farbe)

    def stab(self, p0, p1, dx, dy, farbe):
        """Balken von p0 nach p1 mit Querschnitt dx × dy"""
        p0, p1 = Vector(p0), Vector(p1)
        r = (p1 - p0)
        m = Matrix.Translation((p0 + p1) / 2) @ Vector((0, 0, 1)).rotation_difference(r.normalized()).to_matrix().to_4x4() @ Matrix.Diagonal((dx, dy, r.length, 1))
        self._farbe(bmesh.ops.create_cube(self.bm, size=1, matrix=m), farbe)

    def zyl(self, x, y, z0, z1, r0, r1=None, n=14, farbe=WEISS):
        r1 = r0 if r1 is None else r1
        geo = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=n, radius1=r0, radius2=max(r1, 0.0001), depth=z1 - z0,
                                    matrix=Matrix.Translation((x, y, (z0 + z1) / 2)))
        self._farbe(geo, farbe)

    def kugel(self, c, r, farbe, fein=2, mass=(1, 1, 1)):
        geo = bmesh.ops.create_icosphere(self.bm, subdivisions=fein, radius=r, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*mass, 1)))
        self._farbe(geo, farbe)

    def _flaeche(self, punkte, farbe):
        fl = self.bm.faces.new([self.bm.verts.new(p) for p in punkte])
        for l in fl.loops:
            l[self.f] = farbe

    def flaeche(self, punkte, farbe, dicke=0.05):
        """Dünne geschlossene Platte über dem Vieleck (je zur Hälfte nach beiden Seiten). Eine offene Einzelfläche
        würde in der Schattenkarte auf sich selbst fallen und flimmern."""
        pts = [Vector(q) for q in punkte]
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized() * (dicke / 2)
        vorn, hinten = [q + n for q in pts], [q - n for q in pts]
        self._flaeche(vorn, farbe)
        self._flaeche(hinten[::-1], farbe)
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            self._flaeche((vorn[j], vorn[i], hinten[i], hinten[j]), farbe)

    def sattel(self, x0, y0, x1, y1, z, h, farbe, first="x", giebel=None, dick=0.06):
        """Satteldach: First entlang x (Traufe nach Süden) oder entlang y (Giebel nach Süden); giebel = Farbe der Giebelfelder"""
        g = giebel or farbe
        if first == "x":
            ym = (y0 + y1) / 2
            a, b, c, d = (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)
            e, f = (x0, ym, z + h), (x1, ym, z + h)
            for q in ((a, b, f, e), (c, d, e, f)):
                self._flaeche(q, farbe)
            self._flaeche((a, e, d), g); self._flaeche((b, c, f), g)
        else:
            xm = (x0 + x1) / 2
            a, b, c, d = (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)
            e, f = (xm, y0, z + h), (xm, y1, z + h)
            for q in ((d, a, e, f), (b, c, f, e)):
                self._flaeche(q, farbe)
            self._flaeche((a, b, e), g); self._flaeche((c, d, f), g)
        self._flaeche((d, c, b, a), farbe)

    def walm(self, x0, y0, x1, y1, z, h, farbe):
        """Zeltdach / Pyramide"""
        s = ((x0 + x1) / 2, (y0 + y1) / 2, z + h)
        e = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        for i in range(4):
            self._flaeche((e[i], e[(i + 1) % 4], s), farbe)
        self._flaeche(e[::-1], farbe)

    def _haut(self, flaechen, farbe):
        for fl in flaechen:
            for l in fl.loops:
                l[self.f] = farbe

    def prisma(self, unten, oben, farbe):
        """Geschlossener Körper zwischen zwei gleich langen Vielecken (Keilstufe, Zinne am Rundturm, Truhendeckel)"""
        a, b = [self.bm.verts.new(p) for p in unten], [self.bm.verts.new(p) for p in oben]
        n = len(a)
        self._haut([self.bm.faces.new(a[::-1]), self.bm.faces.new(b)] +
                   [self.bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)], farbe)

    def ring(self, x, y, z0, z1, ri, ra, n=24, farbe=WEISS):
        """Geschlossener Ring: Beckenrand, Radkranz, Brunnenschacht"""
        kr = [[self.bm.verts.new((x + math.cos(i / n * math.tau) * r, y + math.sin(i / n * math.tau) * r, z)) for i in range(n)]
              for r, z in ((ra, z0), (ra, z1), (ri, z1), (ri, z0))]
        self._haut([self.bm.faces.new((kr[k][i], kr[k][(i + 1) % n], kr[(k + 1) % 4][(i + 1) % n], kr[(k + 1) % 4][i]))
                    for k in range(4) for i in range(n)], farbe)

    def rohr(self, punkte, radien, n=6, farbe=WEISS, platt=1.0, quer=None):
        """Schlauch entlang einer Punktfolge (Wurzel, Ast, Handlauf, Zunge), an beiden Enden geschlossen.
        platt < 1 drückt den Querschnitt flach; quer = Richtung der breiten Seite am Anfang"""
        pts = [Vector(p) for p in punkte]
        rad = list(radien) if hasattr(radien, "__len__") else [radien] * len(pts)
        ringe, u = [], Vector(quer) if quer else None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = t.orthogonal() if u is None else u - t * u.dot(t)
            u = u.normalized() if u.length > 1e-6 else t.orthogonal().normalized()
            w = t.cross(u)
            ringe.append([self.bm.verts.new(p + (u * math.cos(k / n * math.tau) + w * math.sin(k / n * math.tau) * platt) * rad[i]) for k in range(n)])
        fl = [self.bm.faces.new(ringe[0][::-1]), self.bm.faces.new(ringe[-1])]
        for a, b in zip(ringe, ringe[1:]):
            fl += [self.bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])) for k in range(n)]
        self._haut(fl, farbe)

    def kegel(self, p0, p1, r0, r1=0.0, n=6, farbe=WEISS):
        """Kegel(stumpf) in beliebiger Richtung: Kristall, Dorn, Zweig"""
        p0, p1 = Vector(p0), Vector(p1)
        r = p1 - p0
        m = Matrix.Translation((p0 + p1) / 2) @ Vector((0, 0, 1)).rotation_difference(r.normalized()).to_matrix().to_4x4()
        self._farbe(bmesh.ops.create_cone(self.bm, cap_ends=True, segments=n, radius1=r0, radius2=max(r1, 0.0001), depth=r.length, matrix=m), farbe)

    def klumpen(self, c, mass, farbe=WEISS, dreh=0.0, kipp=0.0, fein=2):
        """Ball mit den Halbachsen mass, um z gedreht und gekippt: Rohstoff für Fels, Erde, Wurzelstock und Heu"""
        m = Matrix.Translation(c) @ Matrix.Rotation(dreh, 4, "Z") @ Matrix.Rotation(kipp, 4, "X") @ Matrix.Diagonal((*mass, 1))
        self._farbe(bmesh.ops.create_icosphere(self.bm, subdivisions=fein, radius=1.0, matrix=m), farbe)

    def marke(self):
        return len(self.bm.verts)

    def versetze(self, marke, matrix):
        """Alles, was seit der Marke gebaut wurde, drehen und verschieben (Rad, aufgeklappter Deckel)"""
        for v in list(self.bm.verts)[marke:]:
            v.co = matrix @ v.co

    def fertig(self, name, fase=0.025, schatten=True, stufen=2, schraeg=0.0):
        """schraeg: Das Haus neigt sich (x wandert mit der Höhe) — schiefe Giebel wie im Bilderbuch"""
        bm = self.bm
        nach_aussen(bm)
        if schraeg:
            for v in bm.verts:
                v.co.x += v.co.z * schraeg
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        if fase:
            m = o.modifiers.new("fase", "BEVEL")
            m.width, m.segments, m.limit_method, m.angle_limit = fase, stufen, "ANGLE", math.radians(50)
            backe(o)
        return glaetten(o, schatten)

def nach_aussen(bm):
    """Flächen jedes Körpers nach außen drehen. Geschlossene Körper über ihr Volumen (sicherer als die Blender-Schätzung,
    die manche Dachprismen umstülpte: schwarze Dächer), offene Flächen weg von der Modellmitte bzw. nach oben."""
    bm.verts.ensure_lookup_table()
    mitte = sum((v.co for v in bm.verts), Vector()) / max(1, len(bm.verts))
    offen = set(bm.faces)
    while offen:
        start = offen.pop()
        insel, stapel = [start], [start]
        while stapel:
            f = stapel.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g in offen:
                        offen.discard(g); insel.append(g); stapel.append(g)
        bmesh.ops.recalc_face_normals(bm, faces=insel)
        geschlossen = all(len(e.link_faces) == 2 for f in insel for e in f.edges)
        if geschlossen:
            vol = 0.0
            for f in insel:
                vs = [v.co for v in f.verts]
                for k in range(1, len(vs) - 1):
                    vol += vs[0].dot(vs[k].cross(vs[k + 1]))
            if vol < 0:
                bmesh.ops.reverse_faces(bm, faces=insel)
        else:
            n = sum((f.normal * f.calc_area() for f in insel), Vector())
            c = sum((f.calc_center_median() for f in insel), Vector()) / len(insel)
            aus = c - mitte
            aus.z = 0
            if (n.dot(aus) < 0) if (abs(n.z) < 0.5 and aus.length > 0.05) else (n.z < 0):
                bmesh.ops.reverse_faces(bm, faces=insel)
    bm.normal_update()


def backe(o):
    dg = bpy.context.evaluated_depsgraph_get()
    neu = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    alt, name = o.data, o.name
    o.modifiers.clear()
    o.data = neu
    bpy.data.meshes.remove(alt)
    neu.name = name
    return o


def glaetten(o, schatten=True, hell=None, baum=None, kantig=(), weich=False):
    """Weich schattieren, harte Kanten ab 38° scharf lassen. Farbige Teile bekommen gebackene Umgebungsverdeckung:
    In Ecken, unter Dachüberständen und zwischen Balken wird es dunkler — das gibt den Körpern Halt und Tiefe.
    hell = Funktion(ort, normale) → Helligkeit, ersetzt die Farbe (für Teile, die das Spiel einfärbt).
    baum = fertiger Suchbaum des ganzen Modells (dann werfen auch die anderen Teile Schatten);
    kantig = Nummern der Flächen, die kantig bleiben (Naturfels); weich = Verdeckung nach Abstand gewichtet und je Ecke
    über alle anliegenden Flächen gemittelt (ruhige große Wände)."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(o.data)
    f = bm.loops.layers.color.get("Farbe") or bm.loops.layers.color.new("Farbe")
    zs = [v.co.z for v in bm.verts] or [0, 1]
    z0, z1 = min(zs), max(zs)
    baum = baum or (BVHTree.FromBMesh(bm) if (schatten or hell) and len(bm.faces) < 40000 else None)
    kantig = set(kantig)
    merk = {}

    def weich_ao(l):
        """Verdeckung an der Ecke, gemeinsam für alle Flächen, die dort fast in dieselbe Richtung schauen"""
        vn = l.face.normal
        sch = (l.vert.index, round(vn.x * 2), round(vn.y * 2), round(vn.z * 2))
        if sch not in merk:
            nn = sum((g.normal for g in l.vert.link_faces if g.normal.dot(vn) > 0.7), Vector()).normalized()
            a = nn.orthogonal().normalized()
            b2 = nn.cross(a)
            start, summe, zahl = l.vert.co + nn * 0.05, 0.0, 0
            for hoch, quer, ws in ((0.35, 0.94, (0.0, 0.79, 1.57, 2.36, 3.14, 3.93, 4.71, 5.5)), (0.75, 0.66, (0.4, 1.45, 2.5, 3.55, 4.6, 5.65)), (1.0, 0.0, (0.0,))):
                for w in ws:
                    tr = baum.ray_cast(start, (nn * hoch + (a * math.cos(w) + b2 * math.sin(w)) * quer).normalized(), 0.8)
                    zahl += 1
                    if tr[0] is not None:
                        summe += 1.0 - tr[3] / 0.8
            merk[sch] = 1.0 - 0.55 * summe / zahl
        return merk[sch]
    for fl in bm.faces:
        fl.smooth = fl.index not in kantig
        n = fl.normal
        # acht Strahlen in den Halbraum der Fläche
        a = n.orthogonal().normalized()
        b2 = n.cross(a)
        richtungen = [(n * 0.55 + (a * math.cos(w) + b2 * math.sin(w)) * 0.83).normalized() for w in (0.3, 1.87, 3.44, 5.01)] + \
                     [(n * 0.9 + (a * math.cos(w) + b2 * math.sin(w)) * 0.43).normalized() for w in (1.1, 3.2, 5.3)] + [n]
        for l in fl.loops:
            ao = 1.0
            if baum:
                mitte = fl.calc_center_median()
                if weich:
                    ao = weich_ao(l)
                else:
                    start = l.vert.co + (mitte - l.vert.co) * 0.12 + n * 0.015
                    treffer = sum(1 for r in richtungen if baum.ray_cast(start, r, 0.55)[0] is not None)
                    ao = 1.0 - 0.5 * treffer / len(richtungen)
            if hell:
                h = max(0.0, min(1.0, hell(l.vert.co, l.vert.normal) * (0.6 + 0.4 * ao)))
                l[f] = (h, h, h, 1.0)
            elif schatten:
                t = (l.vert.co.z - z0) / max(0.001, z1 - z0)
                k = (0.84 + 0.16 * min(1.0, t * 1.6)) * (0.88 if n.z < -0.4 else 1.0) * ao
                k *= 1.0 + 0.04 * noise.noise(l.vert.co * 2.3)
                c = l[f]
                l[f] = (c[0] * k, c[1] * k, c[2] * k, c[3])
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38))
    bm.to_mesh(o.data)
    bm.free()
    o.data.color_attributes.active_color = o.data.color_attributes["Farbe"]
    o.data.color_attributes.render_color_index = o.data.color_attributes.find("Farbe")
    return o


def huelle(o, feinheit, dreiecke):
    """Körper zu einer weichen Hülle verschmelzen und eindampfen"""
    m = o.modifiers.new("huelle", "REMESH")
    m.mode, m.voxel_size = "VOXEL", feinheit
    backe(o)
    m = o.modifiers.new("weich", "SMOOTH")
    m.factor, m.iterations = 0.6, 4
    backe(o)
    o.data.calc_loop_triangles()
    n = len(o.data.loop_triangles)
    if n > dreiecke:
        m = o.modifiers.new("weniger", "DECIMATE")
        m.ratio = dreiecke / n
        backe(o)
    return o


def ausschneiden(o, schnitt):
    """Die Körper des Baus schnitt aus dem Teil herausnehmen: Höhlenmund, Astloch, Kante am Boden"""
    s = schnitt.fertig("schnitt", fase=0, schatten=False)
    m = o.modifiers.new("loch", "BOOLEAN")
    m.operation, m.object, m.solver = "DIFFERENCE", s, "EXACT"
    backe(o)
    me = s.data
    bpy.data.objects.remove(s)
    bpy.data.meshes.remove(me)
    return o


def ei(c, mass, fein=2):
    """Eiförmiger Schnittkörper und die Probe, ob ein Ort darin liegt"""
    s = Bau()
    s.klumpen(c, mass, fein=fein)
    return s, eiprobe(c, mass, 1.04)


def eiprobe(c, mass, f=1.0):
    return lambda p: sum(((p[i] - c[i]) / (mass[i] * f)) ** 2 for i in range(3)) < 1.0


def dunkelboden(x, y, rx, ry, farbe=None):
    """Flache dunkle Scheibe als Boden einer Höhlung: Sonst leuchtet darin die Wiese"""
    s = Bau()
    e = [(x + math.cos(i / 12 * math.tau) * rx, y + math.sin(i / 12 * math.tau) * ry) for i in range(12)]
    s.prisma([(px, py, 0.0) for px, py in e], [(px, py, 0.02) for px, py in e], farbe or rgb("#1a1418"))
    return s.fertig("boden", fase=0, schatten=False)


def hohlform(b, name, feinheit, dreiecke, schnitte=(), rauh=0.0):
    """Klumpen zu einer Hülle verschmelzen, unter dem Boden abschneiden und Löcher herausnehmen.
    rauh verschiebt die Ecken der Hülle entlang der Normalen: schroffer Fels statt Kiesel"""
    o = b.fertig(name, fase=0, schatten=False)
    huelle(o, feinheit, dreiecke)
    if rauh:
        for v in o.data.vertices:
            v.co += v.normal * (rauh * 2.0 * noise.noise(v.co * 2.6 + Vector((5.0, 1.0, 9.0))))
    boden = Bau()
    boden.kiste(-30, -30, -6, 30, 30, 0, WEISS)
    for s in (boden, *schnitte):
        ausschneiden(o, s)
    return o


def faerbe(o, fn=None, flach=True, tief=0.5, licht=(0.0, 0.0, 1.0), schatten=0.72):
    """Hülle einfärben: fn(ort, normale) → Farbe je Fläche; schattiert wird kantig (flach, wie die Felsen) oder weich.
    Dazu Licht aus der Richtung licht, Verdeckung in Fugen und Löchern, etwas Körnung. fn = None lässt die Farbe stehen."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(o.data)
    f = bm.loops.layers.color.get("Farbe") or bm.loops.layers.color.new("Farbe")
    bm.normal_update()
    baum = BVHTree.FromBMesh(bm) if tief else None
    li = Vector(licht).normalized()
    for fl in bm.faces:
        fl.smooth = not flach
        n, mitte = fl.normal.copy(), fl.calc_center_median()
        a = n.orthogonal().normalized()
        b2 = n.cross(a)
        richtungen = [(n * 0.55 + (a * math.cos(w) + b2 * math.sin(w)) * 0.83).normalized() for w in (0.3, 1.87, 3.44, 5.01)] + \
                     [(n * 0.9 + (a * math.cos(w) + b2 * math.sin(w)) * 0.43).normalized() for w in (1.1, 3.2, 5.3)] + [n]
        for l in fl.loops:
            ort, nn = (mitte, n) if flach else (l.vert.co, l.vert.normal)
            k = schatten + (1.0 - schatten) * max(0.0, nn.dot(li)) + 0.06 * noise.noise(ort * 4)
            if baum:
                start = l.vert.co + (mitte - l.vert.co) * (0.6 if flach else 0.12) + n * 0.015
                k *= 1.0 - tief * sum(1 for r in richtungen if baum.ray_cast(start, r, 0.6)[0] is not None) / len(richtungen)
            c = fn(mitte, n) if fn else l[f]
            l[f] = (c[0] * k, c[1] * k, c[2] * k, c[3])
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38))
    bm.to_mesh(o.data)
    bm.free()
    o.data.color_attributes.active_color = o.data.color_attributes["Farbe"]
    o.data.color_attributes.render_color_index = o.data.color_attributes.find("Farbe")
    return o


def vereine(name, *teile):
    """Mehrere fertige Teile zu einem Teil des Modells zusammenlegen (das Spiel erwartet je Art genau eines)"""
    bm = bmesh.new()
    for o in teile:
        bm.from_mesh(o.data)
    for o in teile:
        me = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.color_attributes.active_color = me.color_attributes["Farbe"]
    me.color_attributes.render_color_index = me.color_attributes.find("Farbe")
    return o


MODELLE = {}   # name → [Teile]


def modell(name, *teile):
    MODELLE[name] = list(teile)


# ── Modelle aus Sculta ───────────────────────────────────────────────────────
# Die aufwendigeren Modelle sind in Sculta gebaut (sculta/<modell>.sculta, eine Zeile je Körper). Daraus entsteht
# sculta/<modell>.glb; dieses Skript liest die .glb und macht daraus die Teile des Bausatzes:
#   Name des Körpers   <teil>_<frei>      teil = wand, ding, stamm, dach, krone, tuch, licht oder wasser
#   Name des Stoffs    <frei>_<stoff>     stoff = mauer, holz, putz, glas (sonst glatt); Farbe = Farbe des Stoffs
# Neu erzeugen:  … baue.py -- <zielordner> --sculta   (ruft `npx -y -p sculta-3d sculta eval` für jede .sculta-Datei)

SCULTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sculta")
SCULTA_STOFF = {"mauer": MAUER, "holz": HOLZIG, "putz": VERPUTZT, "glas": GLAESERN}
SCULTA_TEILE = ("wand", "ding", "stamm", "dach", "krone", "tuch", "licht", "wasser")


def sculta_erzeugen(name):
    import subprocess
    quelle, ziel = os.path.join(SCULTA, name + ".sculta"), os.path.join(SCULTA, name + ".glb")
    lauf = subprocess.run(f'npx -y -p sculta-3d sculta eval --no-strict --scene --out "{ziel}" "{quelle}"', shell=True, capture_output=True, text=True)
    if lauf.returncode:
        raise RuntimeError(f"sculta {name}: {lauf.stdout[-800:]} {lauf.stderr[-800:]}")


def sculta_palette(name):
    """Optional sculta/<name>.palette.json (Format von palettekit): flache Streifen färben die Stoffe gleichen Namens um.
    {"strips": [{"name": "fass_holz", "color": "#57210a"}], "map": {"stoff": "streifen"}}. Verläufe werden hier nicht gelesen."""
    import json
    pfad = os.path.join(SCULTA, name + ".palette.json")
    if not os.path.exists(pfad):
        return {}
    with open(pfad, encoding="utf-8") as f:
        pal = json.load(f)

    def linear(h):                                               # #rrggbb (sRGB) → lineare Blender-Farbe
        v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)
    streifen = {st["name"]: linear(st["color"]) for st in pal["strips"] if "color" in st}
    out = dict(streifen)
    for stoff, st in pal.get("map", {}).items():
        if st in streifen:
            out[stoff] = streifen[st]
    return out


def sculta(name, stoffe=None, kantig=(), boden=True, hell=None, ziel=None):
    """Liest sculta/<name>.glb und liefert {teil: Objekt}, benannt <ziel oder name>_<teil>, fertig gefärbt und schattiert.
    stoffe: Stoffname → Funktion(ort, normale, grundfarbe) → Farbe, für gewachsene Oberflächen (Moos auf Fels, Maserung);
    kantig: Stoffnamen, deren Flächen kantig bleiben; boden: alles unter z = 0 abschneiden;
    hell: Teil → Funktion(ort, normale) → Helligkeit für Teile, die das Spiel einfärbt (sonst Dach- bzw. Kronenformel)."""
    from mathutils.bvhtree import BVHTree
    if "--sculta" in ARGS:
        sculta_erzeugen(name)
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SCULTA, name + ".glb"))
    bpy.context.view_layer.update()
    neu = [o for o in bpy.data.objects if o not in vorher]
    bms, flach = {}, {}
    palette = sculta_palette(name)
    for o in sorted((o for o in neu if o.type == "MESH"), key=lambda o: o.name):
        teil = o.name.split("_")[0]
        if teil not in SCULTA_TEILE:
            raise ValueError(f"sculta {name}: Körper {o.name} nennt kein Teil")
        mat = o.data.materials[0] if o.data.materials else None
        grund, stoffname = (0.8, 0.8, 0.8, 1.0), ""
        if mat:
            bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            c = bsdf.inputs["Base Color"].default_value
            stoffname = mat.name.split(".")[0]
            if stoffname in palette:
                c = palette[stoffname]
            grund = (c[0], c[1], c[2], SCULTA_STOFF.get(stoffname.split("_")[-1], GLATT))
        fn = (stoffe or {}).get(stoffname)
        bm = bms.setdefault(teil, bmesh.new())
        fa = bm.loops.layers.color.get("Farbe") or bm.loops.layers.color.new("Farbe")
        tmp = bmesh.new()
        tmp.from_mesh(o.data)
        tmp.transform(o.matrix_world)
        bmesh.ops.remove_doubles(tmp, verts=tmp.verts[:], dist=1e-5)
        bmesh.ops.dissolve_limit(tmp, angle_limit=math.radians(0.6), verts=tmp.verts[:], edges=tmp.edges[:])   # Sculta teilt ebene Flächen fein auf: wieder zusammenlegen
        bmesh.ops.triangulate(tmp, faces=tmp.faces[:])
        if boden and any(v.co.z < -1e-4 for v in tmp.verts):
            bmesh.ops.bisect_plane(tmp, geom=tmp.verts[:] + tmp.edges[:] + tmp.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
        for _ in range(3):                                       # große Flächen teilen: Sonst zieht der gebackene Schatten einer Ecke über die ganze Wand
            lang = [e for e in tmp.edges if e.calc_length() > 1.5]
            if not lang:
                break
            bmesh.ops.bisect_edges(tmp, edges=lang, cuts=1)
            bmesh.ops.triangulate(tmp, faces=[f for f in tmp.faces if len(f.verts) > 3])
        tmp.normal_update()
        n0 = len(bm.faces)
        me = bpy.data.meshes.new("tmp")
        tmp.to_mesh(me)
        tmp.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bm.faces.ensure_lookup_table()
        for fl in bm.faces[n0:]:
            for l in fl.loops:                                   # kantige Stoffe je Fläche färben, weiche je Ecke
                l[fa] = (fn(fl.calc_center_median() if stoffname in kantig else l.vert.co, fl.normal, grund) if fn else grund)
        if stoffname in kantig:
            flach.setdefault(teil, set()).update(range(n0, len(bm.faces)))
    for o in neu:
        daten = o.data if o.type == "MESH" else None
        bpy.data.objects.remove(o)
        if daten and daten.users == 0:
            bpy.data.meshes.remove(daten)
    alle = bmesh.new()
    teile = {}
    for teil, bm in bms.items():
        me = bpy.data.meshes.new(f"{ziel or name}_{teil}")
        bm.to_mesh(me)
        bm.free()
        alle.from_mesh(me)
        o = bpy.data.objects.new(me.name, me)
        bpy.context.scene.collection.objects.link(o)
        teile[teil] = o
    baum = BVHTree.FromBMesh(alle)
    alle.free()
    for teil, o in teile.items():
        if teil in ("wand", "ding", "stamm"):
            glaetten(o, baum=baum, kantig=flach.get(teil, ()), weich=True)
        elif teil == "tuch":                                     # Helligkeit aus Sculta: Streifen und Säume bleiben
            glaetten(o, schatten=False)
            for d in o.data.color_attributes["Farbe"].data:
                h = 0.3 * d.color[0] + 0.59 * d.color[1] + 0.11 * d.color[2]
                d.color = (h, h, h, 1.0)
        elif teil in ("dach", "krone"):
            fn = (hell or {}).get(teil) or (krone_hell if teil == "krone" else (lambda co, n: 0.72 + 0.24 * max(0.0, n.z) + 0.05 * noise.noise(co * 3.0)))
            glaetten(o, hell=fn, baum=baum, weich=True)
        else:
            glaetten(o, schatten=False)
    return teile


# ── Pflanzen ─────────────────────────────────────────────────────────────────

def krone_hell(co, n):
    return 0.66 + 0.26 * max(0.0, min(1.0, (n.z + 1) / 2)) + 0.08 * noise.noise(co * 3.0)


def laubbaum(name, hoehe, breite, saat, stammfarbe=RINDE, schlank=False, haengend=False):
    rnd = random.Random(saat)
    b = Bau()
    sh = hoehe * (0.42 if schlank else 0.32)
    b.zyl(0, 0, 0, sh + 0.2, breite * (0.07 if schlank else 0.10), breite * (0.045 if schlank else 0.06), 8, stammfarbe)
    if schlank:   # Birke: dunkle Flecken
        for i in range(5):
            w = rnd.uniform(0, 6.28)
            b.kiste(math.cos(w) * 0.05 - 0.03, math.sin(w) * 0.05 - 0.03, sh * rnd.uniform(0.1, 0.9), math.cos(w) * 0.05 + 0.03, math.sin(w) * 0.05 + 0.03, sh * rnd.uniform(0.1, 0.9) + 0.04, rgb("#3a3a40"))
    for i in range(3):   # Wurzelansätze
        w = i * 2.1 + rnd.uniform(0, 0.5)
        b.stab((0, 0, 0.12), (math.cos(w) * breite * 0.16, math.sin(w) * breite * 0.16, 0), 0.05, 0.05, stammfarbe)
    stamm = b.fertig(f"{name}_stamm", fase=0)
    k = Bau()
    kh = hoehe - sh
    r = breite / 2
    k.kugel((0, 0, sh + kh * 0.5), r * 0.78, WEISS, mass=(1, 1, kh / breite * (1.25 if schlank else 1.0)))
    for i in range(6 + int(breite * 2)):
        w, d = rnd.uniform(0, 6.28), r * rnd.uniform(0.35, 0.62)
        z = sh + kh * rnd.uniform(0.25, 0.8)
        k.kugel((math.cos(w) * d, math.sin(w) * d, z), r * rnd.uniform(0.38, 0.55), WEISS)
    if haengend:
        for i in range(14):
            w = i / 14 * 6.28
            k.zyl(math.cos(w) * r * 0.8, math.sin(w) * r * 0.8, sh * 0.35, sh + kh * 0.4, 0.07, 0.11, 6, WEISS)
    o = k.fertig(f"{name}_krone", fase=0, schatten=False)
    huelle(o, max(0.05, breite / 26), 420 if breite < 1.6 else 620)
    glaetten(o, hell=krone_hell)
    modell(name, stamm, o)


def tanne(name, hoehe, breite, saat):
    rnd = random.Random(saat)
    b = Bau()
    b.zyl(0, 0, 0, hoehe * 0.3, breite * 0.07, breite * 0.05, 8, RINDE)
    stamm = b.fertig(f"{name}_stamm", fase=0)
    k = Bau()
    n = 4 + int(hoehe)
    for i in range(n):
        t = i / n
        z0 = hoehe * (0.14 + 0.80 * t)
        r = breite / 2 * (1 - t * 0.86)
        k.zyl(rnd.uniform(-0.02, 0.02), rnd.uniform(-0.02, 0.02), z0, z0 + hoehe * 0.86 / n * 1.7, r, r * 0.12, 10, WEISS)
    o = k.fertig(f"{name}_krone", fase=0, schatten=False)
    glaetten(o, hell=lambda co, nn: 0.60 + 0.30 * max(0.0, nn.z) + 0.10 * (co.z / hoehe))
    modell(name, stamm, o)


def toter_baum(name, hoehe, saat):
    rnd = random.Random(saat)
    b = Bau()
    grau = rgb("#6a6068")
    b.zyl(0, 0, 0, hoehe * 0.6, 0.10, 0.05, 7, grau)
    for i in range(5):
        w = i * 1.3 + rnd.uniform(0, 0.6)
        z = hoehe * rnd.uniform(0.3, 0.58)
        l = hoehe * rnd.uniform(0.25, 0.45)
        e = (math.cos(w) * l * 0.6, math.sin(w) * l * 0.6, z + l * 0.7)
        b.stab((0, 0, z), e, 0.05, 0.05, grau)
        b.stab(e, (e[0] * 1.3 + rnd.uniform(-0.1, 0.1), e[1] * 1.3, e[2] + l * 0.3), 0.03, 0.03, grau)
    modell(name, b.fertig(f"{name}_stamm", fase=0))


def busch(name, saat):
    rnd = random.Random(saat)
    k = Bau()
    for i in range(5):
        k.kugel((rnd.uniform(-0.2, 0.2), rnd.uniform(-0.15, 0.15), rnd.uniform(0.16, 0.3)), rnd.uniform(0.2, 0.3), WEISS)
    o = k.fertig(f"{name}_krone", fase=0, schatten=False)
    huelle(o, 0.05, 200)
    glaetten(o, hell=krone_hell)
    modell(name, o)


def fels(name, saat):
    rnd = random.Random(saat)
    b = Bau()
    for i in range(3):
        b.kugel((rnd.uniform(-0.15, 0.15), rnd.uniform(-0.1, 0.1), rnd.uniform(0.1, 0.22)), rnd.uniform(0.2, 0.32), STEIN, fein=1, mass=(1.2, 1.0, 0.75))
    o = b.fertig(f"{name}_ding", fase=0, schatten=False)
    huelle(o, 0.07, 160)
    glaetten(o, hell=None, schatten=False)
    bm = bmesh.new(); bm.from_mesh(o.data)
    f = bm.loops.layers.color.new("Farbe")
    for fl in bm.faces:
        fl.smooth = False
        k = 0.7 + 0.3 * max(0.0, fl.normal.z) + 0.06 * noise.noise(fl.calc_center_median() * 4)
        for l in fl.loops:
            l[f] = (STEIN[0] * k, STEIN[1] * k, STEIN[2] * k * 1.03, 1.0)
    bm.to_mesh(o.data); bm.free()
    o.data.color_attributes.active_color = o.data.color_attributes["Farbe"]
    modell(name, o)


# ── Fachwerkhaus ─────────────────────────────────────────────────────────────

def fenster(b, x, z, w=0.26, h=0.34, y=0.0, warm=False, quer=False, schmuck=None):
    """Fenster auf einer Südwand bei y. schmuck = (Zufall, Ladenfarbe oder None, Blumenkasten ja/nein)"""
    g = GLAS_WARM if warm else GLAS
    b.kiste(x - w / 2 - 0.03, y - 0.025, z - 0.03, x + w / 2 + 0.03, y + 0.01, z + h + 0.03, HOLZ_D)
    b.kiste(x - w / 2, y - 0.035, z, x + w / 2, y, z + h, g)
    b.kiste(x - 0.012, y - 0.04, z, x + 0.012, y, z + h, HOLZ_D)
    b.kiste(x - w / 2, y - 0.04, z + h * 0.52, x + w / 2, y, z + h * 0.52 + 0.024, HOLZ_D)
    if schmuck:
        rnd, laden, kasten = schmuck
        if laden:
            for vz in (-1, 1):
                b.kiste(x + vz * (w / 2 + 0.035), y - 0.045, z - 0.01, x + vz * (w / 2 + 0.035 + w * 0.42), y - 0.02, z + h + 0.01, laden)
        if kasten:
            b.kiste(x - w / 2 - 0.04, y - 0.11, z - 0.09, x + w / 2 + 0.04, y - 0.02, z - 0.02, HOLZ)
            for i in range(4):
                b.kugel((x - w / 2 + (i + 0.5) * w / 4, y - 0.07, z + 0.005 + rnd.uniform(0, 0.02)), 0.045, rnd.choice(BLUMEN), fein=1)
            b.kugel((x, y - 0.07, z - 0.02), 0.07, GRUEN, fein=1, mass=(w * 4, 1, 0.7))


def tuer(b, x, y, w=0.36, h=0.62, farbe=TUER):
    b.kiste(x - w / 2 - 0.04, y - 0.03, 0, x + w / 2 + 0.04, y + 0.02, h + 0.05, HOLZ_D)
    b.kiste(x - w / 2, y - 0.045, 0, x + w / 2, y, h, farbe)
    b.kiste(x + w * 0.28, y - 0.06, h * 0.45, x + w * 0.28 + 0.03, y - 0.04, h * 0.45 + 0.03, GOLD)


def fachwerk(name, breite, stock, giebel, saat):
    """Fachwerkhaus: Steinsockel, vorkragende Obergeschosse, Blumenkästen und Fensterläden, Laterne an der Tür,
    leicht geneigt. Die Tür steht mitten in einem Feld (bei gerader Breite also ein halbes Feld rechts der Mitte)."""
    rnd = random.Random(saat)
    putz = rnd.choice(PUTZ)
    laden = rnd.choice([None, rgb("#3f7a5a"), rgb("#a8483a"), rgb("#3a5a9a"), None])
    b = Bau()
    B, T, SH = breite - 0.3, 1.7, 0.92     # Breite, Tiefe, Stockwerkshöhe
    x0, y0 = -B / 2, -T / 2
    tx = 0.5 if breite % 2 == 0 else 0.0
    stein_eg = rnd.random() < 0.55
    b.kiste(x0 - 0.04, y0 - 0.04, 0, -x0 + 0.04, -y0 + 0.04, 0.14, STEIN_D)          # Sockel
    for s in range(stock):
        v = 0.07 * s                       # Obergeschosse kragen vor
        z = s * SH
        b.kiste(x0 - v, y0 - v, z, -x0 + v, -y0 + v, z + SH, STEIN if (s == 0 and stein_eg) else putz)
        yv = y0 - v
        if not (s == 0 and stein_eg):
            n = max(2, round(B / 0.62))
            for i in range(n + 1):         # Ständer
                x = x0 - v + i * (B + 2 * v) / n
                b.kiste(x - 0.035, yv - 0.02, z, x + 0.035, yv + 0.02, z + SH, HOLZ_D)
            for xa, xb in ((x0 - v, x0 - v + (B + 2 * v) / n), (-x0 + v, -x0 + v - (B + 2 * v) / n)):   # Streben in den Eckfeldern
                b.stab((xa, yv - 0.012, z + 0.05), (xb, yv - 0.012, z + SH - 0.05), 0.05, 0.03, HOLZ_D)
            for seite in (x0 - v, -x0 + v):   # Seitenwände: Eckständer und Mittelständer
                for y in (y0 - v, 0, -y0 + v):
                    b.kiste(seite - 0.02, y - 0.035, z, seite + 0.02, y + 0.035, z + SH, HOLZ_D)
        b.kiste(x0 - v - 0.03, y0 - v - 0.03, z + SH - 0.07, -x0 + v + 0.03, -y0 + v + 0.03, z + SH, HOLZ_D)   # Rähm
        if s:                              # Knaggen unter dem vorkragenden Geschoss
            for i in range(breite + 1):
                x = x0 + i * B / breite
                b.kiste(x - 0.04, y0 - v - 0.01, z - 0.12, x + 0.04, y0 - v + 0.06, z, HOLZ_D)
        fn = max(1, breite - (1 if s == 0 else 0))
        for i in range(fn):
            x = x0 + (i + 0.5) * B / fn
            if s == 0 and abs(x - tx) < 0.42:
                continue
            fenster(b, x, z + 0.30, y=yv, warm=rnd.random() < 0.3, schmuck=(rnd, laden if s else None, s > 0 and rnd.random() < 0.45))
        for seite, vz in ((x0 - v, -1), (-x0 + v, 1)):
            b.kiste(seite - 0.03 if vz < 0 else seite, -0.14, z + 0.3, seite if vz < 0 else seite + 0.03, 0.14, z + 0.64, GLAS)
    tuer(b, tx, y0)
    b.kiste(tx - 0.32, y0 - 0.16, 0, tx + 0.32, y0, 0.07, STEIN_H)                    # Türstufe
    b.stab((tx + 0.3, y0 - 0.02, 0.78), (tx + 0.3, y0 - 0.14, 0.78), 0.025, 0.025, EISEN)   # Laterne
    b.kiste(tx + 0.26, y0 - 0.19, 0.62, tx + 0.34, y0 - 0.11, 0.76, GLAS_WARM)
    b.kiste(tx + 0.25, y0 - 0.2, 0.76, tx + 0.35, y0 - 0.1, 0.79, EISEN)
    top = stock * SH
    v = 0.07 * (stock - 1)
    d = Bau()
    u = 0.2
    if giebel:
        h = B * 0.56
        # Giebelfeld mit Fachwerk gehört zur Wand
        b.flaeche(((x0 - v, y0 - v, top), (-x0 + v, y0 - v, top), (0, y0 - v, top + h)), putz)
        b.flaeche(((-x0 + v, -y0 + v, top), (x0 - v, -y0 + v, top), (0, -y0 + v, top + h)), putz)
        for t in (0.34, 0.66):
            hw = (B / 2 + v) * (1 - t)
            b.kiste(-hw, y0 - v - 0.03, top + h * t - 0.03, hw, y0 - v - 0.005, top + h * t + 0.03, HOLZ_D)
        b.kiste(-0.035, y0 - v - 0.03, top, 0.035, y0 - v - 0.005, top + h * 0.9, HOLZ_D)
        fenster(b, 0, top + h * 0.36, w=0.2, h=0.22, y=y0 - v - 0.03)
        for vz in (-1, 1):                 # zwei Dachflächen als dicke Platten
            a = (vz * (B / 2 + v + u), 0, top - u * 0.9)
            f = (0, 0, top + h + 0.05)
            m = Vector(((a[0] + f[0]) / 2, 0, (a[2] + f[2]) / 2))
            laenge = (Vector(f) - Vector(a)).length
            w = math.atan2(f[2] - a[2], f[0] - a[0])
            mat = Matrix.Translation(m) @ Matrix.Rotation(-w, 4, "Y") @ Matrix.Diagonal((laenge, T + 2 * v + 2 * u, 0.1, 1))
            d._farbe(bmesh.ops.create_cube(d.bm, size=1, matrix=mat), WEISS)
        d.kiste(-0.06, y0 - v - u - 0.02, top + h, 0.06, -y0 + v + u + 0.02, top + h + 0.13, WEISS)   # First
    else:
        h = T * 0.52
        d.sattel(x0 - v - u, y0 - v - u, -x0 + v + u, -y0 + v + u, top - 0.04, h, WEISS, first="x")
        d.kiste(x0 - v - u - 0.02, -0.06, top + h - 0.06, -x0 + v + u + 0.02, 0.06, top + h + 0.05, WEISS)       # First
        b.flaeche(((x0 - v, y0 - v, top), (x0 - v, -y0 + v, top), (x0 - v, 0, top + h * 0.86)), putz)
        b.flaeche(((-x0 + v, -y0 + v, top), (-x0 + v, y0 - v, top), (-x0 + v, 0, top + h * 0.86)), putz)
        for i in range(max(1, breite // 2)):   # Gauben
            x = x0 + (i + 0.5) * B / max(1, breite // 2)
            b.kiste(x - 0.17, y0 - v - 0.02, top + 0.05, x + 0.17, y0 - v + 0.3, top + 0.42, putz)
            fenster(b, x, top + 0.12, w=0.18, h=0.2, y=y0 - v - 0.02)
            d.sattel(x - 0.24, y0 - v - 0.08, x + 0.24, y0 - v + 0.32, top + 0.42, 0.2, WEISS, first="y")
    cx = rnd.uniform(-B * 0.3, B * 0.3)
    b.kiste(cx - 0.11, 0.15, top, cx + 0.11, 0.37, top + h + 0.28, STEIN_D)
    b.kiste(cx - 0.14, 0.12, top + h + 0.28, cx + 0.14, 0.40, top + h + 0.34, STEIN)
    schief = rnd.uniform(-0.03, 0.03)
    modell(name, b.fertig(f"{name}_wand", fase=0, schraeg=schief), d.fertig(f"{name}_dach", fase=0.025, schatten=False, stufen=1, schraeg=schief))
    glaetten(MODELLE[name][1], hell=lambda co, n: 0.78 + 0.22 * max(0.0, n.z))


def markise(name, breite):
    """Vordach über dem Laden: fällt von der Wand zur Gasse hin ab, farbige und helle Bahnen im Wechsel, vorn ein Volant"""
    d, b = Bau(), Bau()
    B = breite - 0.3
    n = max(4, int(B / 0.26))
    oben, unten = (-0.87, 0.9), (-1.5, 0.66)          # (y, z) an der Wand und an der Vorderkante
    for i in range(n):
        xa, xb = -B / 2 + i * B / n, -B / 2 + (i + 1) * B / n
        ziel = d if i % 2 else b
        farbe = WEISS if i % 2 else TUCH
        ziel.flaeche(((xa, oben[0], oben[1]), (xa, unten[0], unten[1]), (xb, unten[0], unten[1]), (xb, oben[0], oben[1])), farbe)
        ziel.flaeche(((xa, unten[0], unten[1]), (xa, unten[0], unten[1] - 0.1), (xb, unten[0], unten[1] - 0.1), (xb, unten[0], unten[1])), farbe)
    for x in (-B / 2 + 0.04, B / 2 - 0.04):
        b.stab((x, unten[0] + 0.03, 0), (x, unten[0] + 0.03, unten[1]), 0.04, 0.04, HOLZ_D)
    b.stab((-B / 2, unten[0] + 0.03, unten[1] - 0.01), (B / 2, unten[0] + 0.03, unten[1] - 0.01), 0.03, 0.03, HOLZ_D)
    tuch = d.fertig(f"{name}_tuch", fase=0, schatten=False)
    glaetten(tuch, hell=lambda co, nn: 0.95)
    modell(name, tuch, b.fertig(f"{name}_ding", fase=0))


# ── Große Bauten ─────────────────────────────────────────────────────────────

def mauerband(b, x0, y0, x1, y1, z, farbe=STEIN_H, d=0.05, h=0.08):
    b.kiste(x0 - d, y0 - d, z, x1 + d, y1 + d, z + h, farbe)


def zinnen(b, x0, y0, x1, y1, z, farbe=STEIN, h=0.22, t=0.12):
    """Zinnenkranz um ein Rechteck"""
    n = max(2, round((x1 - x0) / 0.36))
    for i in range(n):
        if i % 2 == 0:
            xa = x0 + i * (x1 - x0) / n
            for y in (y0, y1 - t):
                b.kiste(xa, y, z, xa + (x1 - x0) / n, y + t, z + h, farbe)
    n = max(2, round((y1 - y0) / 0.36))
    for i in range(n):
        if i % 2 == 0:
            ya = y0 + i * (y1 - y0) / n
            for x in (x0, x1 - t):
                b.kiste(x, ya, z, x + t, ya + (y1 - y0) / n, z + h, farbe)


def spitzfenster(b, l, x, z, w, h, y, rnd):
    """Gotisches Fenster: Steinrahmen und leuchtendes Buntglas (eigenes Teil l)"""
    b.kiste(x - w / 2 - 0.04, y - 0.03, z - 0.04, x + w / 2 + 0.04, y + 0.02, z + h, STEIN_D)
    b.zyl(x, y - 0.005, z + h - 0.001, z + h, 0.001, 0.001, 3, STEIN_D)
    farbe = rnd.choice(BUNT)
    l.kiste(x - w / 2, y - 0.05, z, x + w / 2, y - 0.02, z + h, farbe)
    for i in range(3):
        l.kiste(x - w / 2 * (0.75 - i * 0.25), y - 0.05, z + h + i * w * 0.2, x + w / 2 * (0.75 - i * 0.25), y - 0.02, z + h + (i + 1) * w * 0.2, rnd.choice(BUNT))
        b.kiste(x - w / 2 * (0.75 - i * 0.25) - 0.04, y - 0.03, z + h + i * w * 0.2, x + w / 2 * (0.75 - i * 0.25) + 0.04, y + 0.02, z + h + (i + 1) * w * 0.2 + 0.03, STEIN_D)


def portal(b, x, y, w, h):
    b.kiste(x - w / 2 - 0.12, y - 0.10, 0, x + w / 2 + 0.12, y + 0.05, h + w * 0.55, STEIN_H)
    b.kiste(x - w / 2, y - 0.13, 0, x + w / 2, y - 0.02, h, TUER)
    b.kiste(x - 0.015, y - 0.14, 0, x + 0.015, y - 0.02, h, HOLZ_D)
    for i in range(3):
        b.kiste(x - w / 2 * (1 - i * 0.3), y - 0.13, h + i * w * 0.15, x + w / 2 * (1 - i * 0.3), y - 0.02, h + (i + 1) * w * 0.15, rgb("#48a8e0"))


def kathedrale(name="kathedrale"):
    rnd = random.Random(31)
    b, d, l = Bau(), Bau(), Bau()
    W, y0 = 10.4, -0.9                      # Breite der Westfassade, Vorderkante
    L = 7.5                                  # Länge des Langhauses nach Norden
    tb, th = 2.5, 7.2                        # Turmbreite, Turmhöhe
    mh, sh = 5.0, 3.0                        # Höhe Mittelschiff, Seitenschiffe
    mw = W - 2 * tb                          # Breite Mittelschiff
    # Türme
    for vz in (-1, 1):
        xa = vz * (W / 2 - tb) if vz > 0 else -W / 2
        b.kiste(xa, y0, 0, xa + tb, y0 + tb, th, STEIN)
        for z in (2.4, 4.2, 5.9):
            mauerband(b, xa, y0, xa + tb, y0 + tb, z)
        for z, h in ((2.7, 0.9), (4.5, 0.9), (6.0, 0.7)):
            spitzfenster(b, l, xa + tb / 2, z, 0.5, h, y0, rnd)
        mauerband(b, xa, y0, xa + tb, y0 + tb, th, d=0.1, h=0.14)
        d.walm(xa - 0.05, y0 - 0.05, xa + tb + 0.05, y0 + tb + 0.05, th + 0.14, 3.6, WEISS)
        for ex, ey in ((xa, y0), (xa + tb, y0), (xa, y0 + tb), (xa + tb, y0 + tb)):   # Fialen
            b.kiste(ex - 0.12, ey - 0.12, th, ex + 0.12, ey + 0.12, th + 0.5, STEIN_H)
            d.walm(ex - 0.14, ey - 0.14, ex + 0.14, ey + 0.14, th + 0.5, 0.5, WEISS)
        b.kiste(xa + tb / 2 - 0.02, y0 + tb / 2 - 0.02, th + 3.6, xa + tb / 2 + 0.02, y0 + tb / 2 + 0.02, th + 4.2, GOLD)
    # Mittelschiff mit Giebel und Rosette
    b.kiste(-mw / 2, y0 + 0.2, 0, mw / 2, y0 + L, mh, STEIN)
    b.flaeche(((-mw / 2, y0 + 0.2, mh), (mw / 2, y0 + 0.2, mh), (0, y0 + 0.2, mh + mw * 0.45)), STEIN)
    d.sattel(-mw / 2 - 0.12, y0 + 0.1, mw / 2 + 0.12, y0 + L + 0.1, mh, mw * 0.45 + 0.08, WEISS, first="y")
    b.zyl(0, y0 + 0.2, 0, 0.001, 0.001, 0.001, 3, STEIN)
    ro = Matrix.Translation((0, y0 + 0.16, 3.7)) @ Matrix.Rotation(math.radians(90), 4, "X")
    b._farbe(bmesh.ops.create_cone(b.bm, cap_ends=True, segments=20, radius1=0.95, radius2=0.95, depth=0.14, matrix=ro), STEIN_H)
    for i in range(12):
        w = i / 12 * 6.28
        m = Matrix.Translation((math.cos(w) * 0.5, y0 + 0.07, 3.7 + math.sin(w) * 0.5)) @ Matrix.Rotation(math.radians(90), 4, "X")
        l._farbe(bmesh.ops.create_cone(l.bm, cap_ends=True, segments=8, radius1=0.2, radius2=0.2, depth=0.04, matrix=m), BUNT[i % 5])
    m = Matrix.Translation((0, y0 + 0.06, 3.7)) @ Matrix.Rotation(math.radians(90), 4, "X")
    l._farbe(bmesh.ops.create_cone(l.bm, cap_ends=True, segments=10, radius1=0.22, radius2=0.22, depth=0.05, matrix=m), GLAS_WARM)
    portal(b, 0, y0 + 0.2, 1.3, 1.6)
    for vz in (-1, 1):
        portal(b, vz * (W / 2 - tb / 2), y0, 0.8, 1.0)
    # Seitenschiffe mit Pultdach, Strebepfeiler und Obergaden
    for vz in (-1, 1):
        xa, xb = (mw / 2, W / 2 - 0.3) if vz > 0 else (-W / 2 + 0.3, -mw / 2)
        b.kiste(xa, y0 + tb, 0, xb, y0 + L, sh, STEIN)
        aussen, innen = (xb, xa) if vz > 0 else (xa, xb)
        d.flaeche(((aussen + vz * 0.12, y0 + tb, sh), (aussen + vz * 0.12, y0 + L + 0.1, sh), (innen, y0 + L + 0.1, sh + 0.9), (innen, y0 + tb, sh + 0.9)), WEISS)
        for i in range(4):
            y = y0 + tb + 0.6 + i * (L - tb - 0.8) / 3
            b.kiste(aussen - 0.14, y - 0.14, 0, aussen + vz * 0.32 + 0.14 * (1 if vz > 0 else -1) * 0 + 0.14, y + 0.14, sh + 0.5, STEIN_H) if vz > 0 else b.kiste(aussen - 0.46, y - 0.14, 0, aussen + 0.14, y + 0.14, sh + 0.5, STEIN_H)
            d.walm(aussen - 0.2 + (0.16 if vz > 0 else -0.16), y - 0.18, aussen + 0.2 + (0.16 if vz > 0 else -0.16), y + 0.18, sh + 0.5, 0.4, WEISS)
            b.stab((aussen + vz * 0.1, y, sh + 0.45), (innen, y, mh - 0.5), 0.12, 0.16, STEIN_H)   # Strebebogen
    # Chor (halbrunder Abschluss im Norden)
    b.zyl(0, y0 + L, 0, mh - 0.6, mw / 2, mw / 2, 16, STEIN)
    d.zyl(0, y0 + L, mh - 0.6, mh + 1.3, mw / 2 + 0.1, 0.02, 16, WEISS)
    b.kiste(-W / 2 - 0.2, y0 - 0.35, 0, W / 2 + 0.2, y0, 0.14, STEIN_H)      # Stufen
    b.kiste(-W / 2, y0 - 0.2, 0.14, W / 2, y0, 0.26, STEIN_H)
    dach = d.fertig(f"{name}_dach", fase=0.02, schatten=False)
    glaetten(dach, hell=lambda co, n: 0.72 + 0.24 * max(0.0, n.z) + 0.05 * noise.noise(co * 3))
    modell(name, b.fertig(f"{name}_wand", fase=0.03), dach, l.fertig(f"{name}_licht", fase=0, schatten=False))


def bibliothek(name="bibliothek"):
    rnd = random.Random(8)
    b, d = Bau(), Bau()
    W, T, H, y0 = 8.4, 4.4, 2.9, -0.9
    for i, (dz, dd) in enumerate(((0, 0.5), (0.12, 0.3), (0.24, 0.1))):          # Stufen
        b.kiste(-W / 2 - dd, y0 - dd, dz, W / 2 + dd, y0 + T, dz + 0.12, SAND_H)
    z0 = 0.36
    b.kiste(-W / 2 + 0.2, y0 + 0.9, z0, W / 2 - 0.2, y0 + T, z0 + H, SAND)       # Baukörper hinter der Vorhalle
    n = 8
    for i in range(n):                                                           # Säulen
        x = -W / 2 + 0.35 + i * (W - 0.7) / (n - 1)
        b.zyl(x, y0 + 0.3, z0, z0 + H - 0.2, 0.17, 0.14, 12, SAND_H)
        b.kiste(x - 0.22, y0 + 0.08, z0, x + 0.22, y0 + 0.52, z0 + 0.12, SAND_H)
        b.kiste(x - 0.2, y0 + 0.1, z0 + H - 0.22, x + 0.2, y0 + 0.5, z0 + H - 0.08, SAND_H)
    b.kiste(-W / 2, y0, z0 + H - 0.08, W / 2, y0 + T, z0 + H + 0.3, SAND_H)       # Gebälk
    b.flaeche(((-W / 2, y0, z0 + H + 0.3), (W / 2, y0, z0 + H + 0.3), (0, y0, z0 + H + 1.4)), SAND)   # Giebelfeld
    b.zyl(0, y0, 0, 0.001, 0.001, 0.001, 3, SAND)
    m = Matrix.Translation((0, y0 - 0.02, z0 + H + 0.72)) @ Matrix.Rotation(math.radians(90), 4, "X")
    b._farbe(bmesh.ops.create_cone(b.bm, cap_ends=True, segments=14, radius1=0.3, radius2=0.3, depth=0.06, matrix=m), GOLD)
    d.sattel(-W / 2 - 0.1, y0 - 0.1, W / 2 + 0.1, y0 + T + 0.1, z0 + H + 0.3, 1.14, WEISS, first="y")
    for i in range(n - 1):
        x = -W / 2 + 0.35 + (i + 0.5) * (W - 0.7) / (n - 1)
        if abs(x) > 0.7:
            fenster(b, x, z0 + 0.9, w=0.34, h=1.1, y=y0 + 0.9)
    tuer(b, 0, y0 + 0.9, w=0.8, h=1.7)
    b.zyl(0, y0 + T * 0.62, z0 + H + 0.3, z0 + H + 1.6, 1.9, 1.9, 20, SAND)       # Tambour
    for i in range(10):
        w = i / 10 * 6.28
        b.kiste(math.cos(w) * 1.9 - 0.09, y0 + T * 0.62 + math.sin(w) * 1.9 - 0.09, z0 + H + 0.6, math.cos(w) * 1.9 + 0.09, y0 + T * 0.62 + math.sin(w) * 1.9 + 0.09, z0 + H + 1.3, GLAS)
    d.kugel((0, y0 + T * 0.62, z0 + H + 1.6), 2.0, WEISS, fein=3, mass=(1, 1, 0.85))
    b.zyl(0, y0 + T * 0.62, z0 + H + 3.2, z0 + H + 3.7, 0.2, 0.2, 8, SAND_H)
    b.kugel((0, y0 + T * 0.62, z0 + H + 3.85), 0.16, GOLD, fein=1)
    dach = d.fertig(f"{name}_dach", fase=0, schatten=False)
    glaetten(dach, hell=lambda co, n: 0.70 + 0.26 * max(0.0, n.z) + 0.05 * noise.noise(co * 2))
    modell(name, b.fertig(f"{name}_wand", fase=0.03), dach)


def halle(name, breite, dach_turm, saat):
    """Rathaus (mit Uhrturm) und Gildenhaus: Arkaden, Fensterreihen, Staffelgiebel"""
    rnd = random.Random(saat)
    b, d, t = Bau(), Bau(), Bau()
    W, T, SH, stock, y0 = breite - 0.4, 2.6, 1.0, 3, -0.9
    H = stock * SH
    b.kiste(-W / 2, y0, 0, W / 2, y0 + T, H, SAND)
    for s in range(1, stock):
        mauerband(b, -W / 2, y0, W / 2, y0 + T, s * SH - 0.04, SAND_H)
    n = breite
    tx = 0.5 if breite % 2 == 0 else 0.0
    for i in range(n):
        x = -W / 2 + (i + 0.5) * W / n
        if abs(x - tx) > 0.45:                                                    # Arkadenbögen
            b.kiste(x - 0.28, y0 - 0.03, 0, x + 0.28, y0 + 0.02, 0.62, rgb("#3a3040"))
            b.kiste(x - 0.2, y0 - 0.03, 0.62, x + 0.2, y0 + 0.02, 0.74, rgb("#3a3040"))
        for s in range(1, stock):
            fenster(b, x, s * SH + 0.26, w=0.3, h=0.48, y=y0, warm=rnd.random() < 0.3)
    tuer(b, tx, y0, w=0.6, h=0.8)
    for i in range(5):                                                            # Staffelgiebel vorn und hinten
        hw = W / 2 * (1 - i / 5)
        for y in (y0, y0 + T - 0.2):
            b.kiste(-hw, y, H + i * 0.3, hw, y + 0.2, H + (i + 1) * 0.3, SAND)
            mauerband(b, -hw, y, hw, y + 0.2, H + (i + 1) * 0.3 - 0.04, SAND_H, d=0.03, h=0.05)
    d.sattel(-W / 2 + 0.05, y0 + 0.2, W / 2 - 0.05, y0 + T - 0.2, H, 1.45, WEISS, first="y")
    for x in (-W / 2 + 0.5, W / 2 - 0.5):                                         # Banner
        t.kiste(x - 0.14, y0 - 0.06, H - 1.3, x + 0.14, y0 - 0.03, H - 0.3, WEISS)
        b.kiste(x - 0.18, y0 - 0.08, H - 0.3, x + 0.18, y0 - 0.02, H - 0.25, HOLZ_D)
    teile = []
    if dach_turm:
        ty = y0 + T / 2
        b.kiste(-0.55, ty - 0.55, H, 0.55, ty + 0.55, H + 3.0, SAND)
        mauerband(b, -0.55, ty - 0.55, 0.55, ty + 0.55, H + 3.0, SAND_H, d=0.08, h=0.1)
        m = Matrix.Translation((0, ty - 0.57, H + 2.3)) @ Matrix.Rotation(math.radians(90), 4, "X")
        b._farbe(bmesh.ops.create_cone(b.bm, cap_ends=True, segments=16, radius1=0.38, radius2=0.38, depth=0.06, matrix=m), rgb("#f8f4e8"))
        b.kiste(-0.015, ty - 0.62, H + 2.3, 0.015, ty - 0.6, H + 2.58, HOLZ_D)
        b.kiste(0, ty - 0.62, H + 2.285, 0.2, ty - 0.6, H + 2.315, HOLZ_D)
        d.walm(-0.68, ty - 0.68, 0.68, ty + 0.68, H + 3.1, 1.5, WEISS)
        b.kiste(-0.02, ty - 0.02, H + 4.6, 0.02, ty + 0.02, H + 5.0, GOLD)
    dach = d.fertig(f"{name}_dach", fase=0.02, schatten=False)
    glaetten(dach, hell=lambda co, n: 0.74 + 0.22 * max(0.0, n.z) + 0.05 * noise.noise(co * 4))
    tuch = t.fertig(f"{name}_tuch", fase=0, schatten=False)
    modell(name, b.fertig(f"{name}_wand", fase=0.03, stufen=1), dach, tuch)


def rundturm(b, d, x, y, r, h, dachh, zinn=True):
    b.zyl(x, y, 0, h, r, r * 0.96, 18, STEIN)
    b.zyl(x, y, h, h + 0.16, r + 0.1, r + 0.1, 18, STEIN_H)
    if dachh:   # unter einem Kegeldach keine Zinnen (sie stachen durch das Dach), sondern ein Kranzgesims
        b.zyl(x, y, h + 0.16, h + 0.3, r + 0.18, r + 0.18, 18, STEIN)
        d.zyl(x, y, h + 0.3, h + 0.3 + dachh, r + 0.3, 0.02, 18, WEISS)
    elif zinn:
        for i in range(10):
            w = i / 10 * 6.28
            b.kiste(x + math.cos(w) * (r + 0.02) - 0.1, y + math.sin(w) * (r + 0.02) - 0.1, h + 0.16, x + math.cos(w) * (r + 0.02) + 0.1, y + math.sin(w) * (r + 0.02) + 0.1, h + 0.4, STEIN)
    for z in (h * 0.45, h * 0.75):
        b.kiste(x - 0.05, y - r - 0.02, z, x + 0.05, y - r + 0.05, z + 0.3, rgb("#241c28"))


def stadttor(name="stadttor"):
    b, d = Bau(), Bau()
    W = 7.4
    for vz in (-1, 1):
        rundturm(b, d, vz * (W / 2 - 1.3), 0, 1.3, 4.2, 1.8)
        b.kiste(vz * 1.0 - 0.35, -0.6, 0, vz * 1.0 + 0.35 + vz * 0.9, 0.6, 3.2, STEIN)     # Torpfeiler
    b.kiste(-1.3, -0.6, 2.0, 1.3, 0.6, 3.2, STEIN)                                       # Sturz über der Durchfahrt
    for i in range(4):                                                                   # Bogen
        b.kiste(-0.65 + i * 0.17 - 0.65 + 0.65, -0.62, 2.0 - (4 - i) * 0.0, 0.65 - i * 0.17, 0.62, 2.0, STEIN) if False else None
    b.kiste(-0.65, -0.62, 1.78, -0.45, 0.62, 2.0, STEIN_H); b.kiste(0.45, -0.62, 1.78, 0.65, 0.62, 2.0, STEIN_H)
    zinnen(b, -1.6, -0.6, 1.6, 0.6, 3.2)
    for x in (-0.5, -0.25, 0, 0.25, 0.5):                                                # Fallgitter, halb hochgezogen
        b.kiste(x - 0.025, -0.1, 1.5, x + 0.025, -0.05, 2.0, EISEN)
    b.kiste(-0.62, -0.1, 1.5, 0.62, -0.05, 1.56, EISEN)
    dach = d.fertig(f"{name}_dach", fase=0, schatten=False)
    glaetten(dach, hell=lambda co, n: 0.74 + 0.22 * max(0.0, n.z))
    modell(name, b.fertig(f"{name}_wand", fase=0.03), dach)


def kleinbauten():
    # Mauerstück (ein Feld lang, entlang x), Wehrturm, Ruine
    b = Bau()
    b.kiste(-0.5, -0.3, 0, 0.5, 0.3, 1.5, STEIN)
    b.kiste(-0.5, -0.36, 1.5, 0.5, 0.36, 1.6, STEIN_H)
    for x in (-0.5, 0.0):
        for y in (-0.36, 0.24):
            b.kiste(x, y, 1.6, x + 0.25, y + 0.12, 1.86, STEIN)
    modell("mauer", b.fertig("mauer_wand", fase=0.02))
    b = Bau()
    b.kiste(-1.3, -1.3, 0, 1.3, 1.3, 4.0, STEIN)
    for z in (1.6, 3.0):
        mauerband(b, -1.3, -1.3, 1.3, 1.3, z)
    b.kiste(-1.42, -1.42, 4.0, 1.42, 1.42, 4.18, STEIN_H)
    zinnen(b, -1.42, -1.42, 1.42, 1.42, 4.18)
    tuer(b, 0, -1.3, w=0.5, h=0.8)
    for z in (1.9, 3.2):
        b.kiste(-0.06, -1.33, z, 0.06, -1.28, z + 0.4, rgb("#241c28"))
    modell("turm", b.fertig("turm_wand", fase=0.03))
    b = Bau()
    for x, h in ((-0.35, 0.9), (0.0, 0.55), (0.3, 0.3)):
        b.kiste(x - 0.2, -0.22, 0, x + 0.2, 0.22, h, STEIN_D)
    b.kiste(-0.1, -0.5, 0, 0.2, -0.3, 0.16, STEIN)
    modell("ruine", b.fertig("ruine_wand", fase=0.03))
    # Scheune
    b, d = Bau(), Bau()
    b.kiste(-2.2, -1.6, 0, 2.2, 1.6, 1.7, HOLZ)
    for i in range(12):
        x = -2.2 + i * 0.4
        b.kiste(x - 0.015, -1.62, 0, x + 0.015, -1.58, 1.7, HOLZ_D)
    b.kiste(-0.7, -1.64, 0, 0.7, -1.58, 1.3, HOLZ_D); b.kiste(-0.62, -1.66, 0, 0.62, -1.6, 1.22, HOLZ_H)
    b.stab((-0.62, -1.67, 0.05), (0.62, -1.67, 1.2), 0.07, 0.03, HOLZ_D); b.stab((0.62, -1.67, 0.05), (-0.62, -1.67, 1.2), 0.07, 0.03, HOLZ_D)
    b.flaeche(((-2.2, -1.6, 1.7), (2.2, -1.6, 1.7), (0, -1.6, 3.3)), HOLZ); b.flaeche(((2.2, 1.6, 1.7), (-2.2, 1.6, 1.7), (0, 1.6, 3.3)), HOLZ)
    b.kiste(-0.2, -1.63, 2.1, 0.2, -1.58, 2.5, rgb("#241c28"))
    d.sattel(-2.4, -1.8, 2.4, 1.8, 1.7, 1.66, WEISS, first="y")
    dach = d.fertig("scheune_dach", fase=0.02, schatten=False); glaetten(dach, hell=lambda co, n: 0.72 + 0.24 * max(0.0, n.z))
    modell("scheune", b.fertig("scheune_wand"), dach)
    # Windmühle: runder Steinturm, Kegeldach, vier Flügel
    b, d = Bau(), Bau()
    b.zyl(0, 0, 0, 2.8, 1.2, 0.9, 16, STEIN)
    tuer(b, 0, -1.19, w=0.4, h=0.7)
    b.kiste(-0.1, -1.0, 1.7, 0.1, -0.9, 2.0, GLAS)
    d.zyl(0, 0, 2.8, 3.9, 1.05, 0.03, 16, WEISS)
    b.stab((0, -0.9, 3.0), (0, -1.5, 3.0), 0.1, 0.1, HOLZ_D)
    for i in range(4):
        w = i * math.pi / 2 + 0.3
        e = (math.cos(w) * 1.9, -1.45, 3.0 + math.sin(w) * 1.9)
        b.stab((0, -1.45, 3.0), e, 0.06, 0.06, HOLZ_D)
        q = (math.cos(w + 1.57) * 0.3, 0, math.sin(w + 1.57) * 0.3)
        a = (math.cos(w) * 0.5, -1.47, 3.0 + math.sin(w) * 0.5)
        b.flaeche((a, e, (e[0] + q[0], e[1], e[2] + q[2]), (a[0] + q[0], a[1], a[2] + q[2])), TUCH)
    dach = d.fertig("muehle_dach", fase=0, schatten=False); glaetten(dach, hell=lambda co, n: 0.74 + 0.22 * max(0.0, n.z))
    modell("muehle", b.fertig("muehle_wand", fase=0.02), dach)
    # Steinhaus (Dorfbücherei, Kapelle)
    b, d = Bau(), Bau()
    b.kiste(-1.8, -1.2, 0, 1.8, 1.2, 1.5, SAND)
    for x in (-1.7, -0.95, -0.05, 0.85, 1.7):
        b.zyl(x, -1.35, 0, 1.5, 0.11, 0.09, 10, SAND_H)
    b.kiste(-1.9, -1.5, 1.5, 1.9, 1.25, 1.66, SAND_H)
    b.flaeche(((-1.9, -1.5, 1.66), (1.9, -1.5, 1.66), (0, -1.5, 2.5)), SAND)
    tuer(b, -0.5, -1.2, w=0.6, h=1.0)                                          # Tür mitten im Feld (das Haus ist vier Felder breit)
    for x in (-1.25, 0.55, 1.2):
        fenster(b, x, 0.5, w=0.3, h=0.6, y=-1.2)
    d.sattel(-1.95, -1.55, 1.95, 1.3, 1.66, 0.88, WEISS, first="y")
    dach = d.fertig("steinhaus_dach", fase=0.02, schatten=False); glaetten(dach, hell=lambda co, n: 0.74 + 0.22 * max(0.0, n.z))
    modell("steinhaus", b.fertig("steinhaus_wand", fase=0.03), dach)
    # Brunnen (sculta/brunnen.sculta): gestuftes Becken, gedrechselte Säule mit Schale; Wasser und Gischt sind eigene Teile
    f = sculta("brunnen")
    modell("brunnen", f["wand"], f["wasser"], f["licht"])
    # Marktstand
    b, t = Bau(), Bau()
    b.kiste(-1.9, -0.6, 0.55, 1.9, 0.6, 0.66, HOLZ_H)
    for x in (-1.85, 1.85):
        for y in (-0.55, 0.55):
            b.stab((x, y, 0), (x, y, 1.75), 0.07, 0.07, HOLZ_D)
    for i, f in enumerate((rgb("#e8c030"), rgb("#3fa64a"), rgb("#d84a30"), rgb("#f0d040"), rgb("#8a4ac0"))):
        b.kiste(-1.6 + i * 0.7, -0.4, 0.66, -1.1 + i * 0.7, 0.2, 0.86, HOLZ)
        b.kugel((-1.35 + i * 0.7, -0.1, 0.9), 0.2, f, fein=1, mass=(1.1, 1.2, 0.6))
    for i in range(10):
        h = 1.0 if i % 2 else 0.55
        x = -2.0 + i * 0.4
        t.flaeche(((x, -1.0, 1.55), (x + 0.4, -1.0, 1.55), (x + 0.4, 0, 2.05), (x, 0, 2.05)), (h, h, h, 1))
        t.flaeche(((x, 0, 2.05), (x + 0.4, 0, 2.05), (x + 0.4, 0.75, 1.7), (x, 0.75, 1.7)), (h, h, h, 1))
    modell("stand", b.fertig("stand_ding", fase=0.015), t.fertig("stand_tuch", fase=0, schatten=False))
    # Teleportstein: gestufter Sockel, Runenring, fünf Menhire, in der Mitte ein schwebender Kristall
    b, l = Bau(), Bau()
    dunkel, hellst, blau = rgb("#6a7088", stoff=MAUER), rgb("#9aa0b8", stoff=MAUER), rgb("#68c0ff")
    b.zyl(0, 0, 0, 0.1, 0.92, 0.98, 24, dunkel); b.zyl(0, 0, 0.1, 0.18, 0.78, 0.84, 24, hellst)
    l.zyl(0, 0, 0.18, 0.2, 0.7, 0.7, 24, blau); b.zyl(0, 0, 0.18, 0.215, 0.56, 0.56, 24, hellst)
    l.zyl(0, 0, 0.215, 0.235, 0.4, 0.4, 20, rgb("#bfe6ff"))
    rnd = random.Random(9)
    for i in range(5):
        a = i * 1.2566 + 0.4
        x, y = math.cos(a) * 0.74, math.sin(a) * 0.74
        h = 0.95 + rnd.uniform(0, 0.45)
        oben = (x * 0.94 + rnd.uniform(-0.04, 0.04), y * 0.94 + rnd.uniform(-0.04, 0.04), h)
        b.stab((x, y, 0.08), oben, 0.2, 0.13, hellst if i % 2 else dunkel)
        b.kugel(oben, 0.1, hellst if i % 2 else dunkel, fein=1, mass=(1, 0.7, 0.8))
        for k in range(3):        # leuchtende Runen an der Innenseite
            t = 0.3 + k * 0.2
            l.kiste(x * (0.985 - 0.02 * t) * 0.83 - 0.035, y * 0.83 - 0.035, 0.08 + h * t, x * 0.83 + 0.035, y * 0.83 + 0.035, 0.08 + h * t + 0.06, blau)
    kristall = bmesh.ops.create_cone(l.bm, cap_ends=True, segments=6, radius1=0.16, radius2=0.001, depth=0.34, matrix=Matrix.Translation((0, 0, 1.0)))
    l._farbe(kristall, rgb("#dff4ff"))
    kristall = bmesh.ops.create_cone(l.bm, cap_ends=True, segments=6, radius1=0.001, radius2=0.16, depth=0.26, matrix=Matrix.Translation((0, 0, 0.7)))
    l._farbe(kristall, blau)
    modell("stein", b.fertig("stein_ding", fase=0.025, stufen=1), l.fertig("stein_licht", fase=0, schatten=False))
    # Kleinkram
    b = Bau(); b.zyl(0, 0, 0, 0.6, 0.22, 0.22, 12, M_M); b.zyl(0, 0, 0.1, 0.5, 0.26, 0.26, 12, M_H); b.zyl(0, 0, 0.08, 0.12, 0.27, 0.27, 12, EISEN); b.zyl(0, 0, 0.48, 0.52, 0.27, 0.27, 12, EISEN)
    modell("fass", b.fertig("fass_ding", fase=0.01))
    b = Bau(); b.kiste(-0.25, -0.25, 0, 0.25, 0.25, 0.5, M_H)
    for a in (-0.25, 0.21):
        b.kiste(a, -0.26, 0, a + 0.04, 0.26, 0.5, M_D); b.kiste(-0.26, a, 0, 0.26, a + 0.04, 0.5, M_D)
    modell("kiste", b.fertig("kiste_ding", fase=0.01))
    b = Bau(); b.kugel((0, 0, 0.2), 0.24, rgb("#c8b088"), fein=2, mass=(1, 0.85, 0.9)); b.zyl(0, 0, 0.36, 0.48, 0.06, 0.1, 8, rgb("#c8b088"))
    modell("sack", b.fertig("sack_ding", fase=0))
    b = Bau(); b.kiste(-0.2, -0.06, 0, 0.2, 0.06, 0.5, STEIN); b.zyl(0, 0, 0, 0.001, 0.001, 0.001, 3, STEIN)
    m = Matrix.Translation((0, 0, 0.5)) @ Matrix.Rotation(math.radians(90), 4, "X")
    b._farbe(bmesh.ops.create_cone(b.bm, cap_ends=True, segments=12, radius1=0.2, radius2=0.2, depth=0.12, matrix=m), STEIN)
    modell("grab1", b.fertig("grab1_ding", fase=0.015))
    b = Bau(); b.kiste(-0.05, -0.05, 0, 0.05, 0.05, 0.75, STEIN_D); b.kiste(-0.22, -0.05, 0.42, 0.22, 0.05, 0.52, STEIN_D); b.kiste(-0.2, -0.16, 0, 0.2, 0.16, 0.08, STEIN)
    modell("grab2", b.fertig("grab2_ding", fase=0.015))
    b, d = Bau(), Bau()
    b.kiste(-0.8, -0.7, 0, 0.8, 0.7, 1.1, STEIN); b.kiste(-0.75, -0.73, 0, -0.25, -0.68, 0.8, rgb("#241c28"))
    for x in (-0.7, 0.7):
        b.zyl(x, -0.8, 0, 1.1, 0.08, 0.07, 8, STEIN_H)
    d.sattel(-0.9, -0.9, 0.9, 0.8, 1.1, 0.5, WEISS, first="y")
    dach = d.fertig("gruft_dach", fase=0.02, schatten=False); glaetten(dach, hell=lambda co, n: 0.72 + 0.2 * max(0.0, n.z))
    modell("gruft", b.fertig("gruft_wand", fase=0.02), dach)
    b = Bau(); b.kiste(-0.7, -0.7, 0, 0.7, 0.7, 0.1, STEIN_D); b.kiste(-0.55, -0.55, 0.1, 0.55, 0.55, 0.16, HOLZ); b.zyl(0.2, -0.2, 0.16, 0.2, 0.08, 0.08, 8, EISEN)
    modell("falltuer", b.fertig("falltuer_ding", fase=0.015))
    b = Bau(); b.kiste(-0.28, -0.28, 0, 0.28, 0.28, 0.5, STEIN_H); b.zyl(0, 0, 0.5, 1.15, 0.16, 0.11, 10, STEIN); b.kugel((0, 0, 1.3), 0.15, STEIN, fein=2)
    b.stab((-0.12, 0, 0.95), (-0.3, -0.05, 0.7), 0.07, 0.07, STEIN); b.stab((0.12, 0, 0.95), (0.3, -0.1, 1.05), 0.07, 0.07, STEIN)
    modell("statue", b.fertig("statue_ding", fase=0.015))
    b = Bau(); b.stab((-0.5, 0, 0), (-0.5, 0, 0.6), 0.09, 0.09, HOLZ_D); b.stab((-0.5, 0, 0.45), (0.5, 0, 0.45), 0.05, 0.05, HOLZ); b.stab((-0.5, 0, 0.22), (0.5, 0, 0.22), 0.05, 0.05, HOLZ)
    modell("zaun", b.fertig("zaun_ding", fase=0))
    b = Bau(); b.zyl(0, 0, 0, 0.32, 0.3, 0.26, 10, RINDE); b.zyl(0, 0, 0.32, 0.34, 0.25, 0.25, 10, rgb("#d8b880"))
    for i in range(4):
        w = i * 1.6
        b.stab((0, 0, 0.1), (math.cos(w) * 0.42, math.sin(w) * 0.42, 0), 0.1, 0.1, RINDE)
    modell("stumpf", b.fertig("stumpf_ding", fase=0))
    b = Bau(); m = Matrix.Translation((0, 0, 0.2)) @ Matrix.Rotation(math.radians(90), 4, "Y")
    b._farbe(bmesh.ops.create_cone(b.bm, cap_ends=True, segments=10, radius1=0.2, radius2=0.18, depth=1.4, matrix=m), RINDE)
    modell("stamm", b.fertig("stamm_ding", fase=0))
    # Brücke (ein Feld, Bohlen quer zu x)
    b = Bau()
    for i in range(5):
        b.kiste(-0.5 + i * 0.2 + 0.01, -0.5, 0.05, -0.5 + (i + 1) * 0.2 - 0.01, 0.5, 0.13, M_H if i % 2 else M_M)
    for y in (-0.5, 0.44):
        b.kiste(-0.5, y, 0.13, 0.5, y + 0.06, 0.2, M_D)
        b.stab((-0.4, y + 0.03, 0.13), (-0.4, y + 0.03, 0.5), 0.06, 0.06, M_D); b.stab((0.4, y + 0.03, 0.13), (0.4, y + 0.03, 0.5), 0.06, 0.06, M_D)
        b.stab((-0.5, y + 0.03, 0.46), (0.5, y + 0.03, 0.46), 0.05, 0.05, M_M)
    modell("bruecke", b.fertig("bruecke_ding", fase=0))
    b = Bau()   # Ursprung an der Brückenkante, das Widerlager reicht nach +x aufs Land
    b.kiste(-0.06, -0.56, 0.0, 0.5, 0.56, 0.1, STEIN)
    b.kiste(-0.02, -0.5, 0.1, 0.34, 0.5, 0.15, STEIN_H)
    for y in (-0.56, 0.44):
        b.kiste(0.0, y, 0.0, 0.16, y + 0.12, 0.62, STEIN_D); b.kiste(-0.02, y - 0.02, 0.62, 0.18, y + 0.14, 0.68, STEIN_H)
    modell("brueckenkopf", b.fertig("brueckenkopf_ding", fase=0.015, stufen=1))


def drachenstatue(b, z0):
    """Sitzender Drache aus dunklem Stein mit Flügeln, Hörnern und goldenen Augen; blickt nach −y, steht auf z0"""
    DUNKELSTEIN = rgb("#4a5a5e", stoff=MAUER)
    b.kugel((0, 0.02, z0 + 0.27), 0.25, STEIN_D, fein=2, mass=(0.95, 1.25, 1.0))                    # Rumpf
    b.kugel((0, -0.17, z0 + 0.25), 0.16, STEIN, fein=2, mass=(1.0, 0.7, 1.2))                      # Brust
    b.rohr([(0, -0.14, z0 + 0.38), (0, -0.2, z0 + 0.6), (0, -0.2, z0 + 0.74)], [0.12, 0.085, 0.075], n=8, farbe=STEIN_D)   # Hals
    b.kugel((0, -0.22, z0 + 0.8), 0.105, STEIN_D, fein=2)                                          # Kopf
    b.kiste(-0.055, -0.38, z0 + 0.72, 0.055, -0.22, z0 + 0.81, STEIN_D)                            # Schnauze
    for s in (-1, 1):
        b.kegel((s * 0.06, -0.2, z0 + 0.87), (s * 0.12, -0.12, z0 + 1.05), 0.03, 0.0, 6, STEIN_H)  # Hörner
        b.kugel((s * 0.05, -0.3, z0 + 0.83), 0.022, GOLD, fein=1)                                  # Augen
        b.kiste(s * 0.19 - 0.05, -0.28, z0, s * 0.19 + 0.05, -0.1, z0 + 0.13, DUNKELSTEIN)         # Vorderpfoten
        m = Matrix.Translation((s * 0.36, 0.1, z0 + 0.55)) @ Matrix.Rotation(math.radians(s * 38), 4, "Y") @ Matrix.Diagonal((0.5, 0.03, 0.46, 1))
        b._farbe(bmesh.ops.create_cube(b.bm, size=1, matrix=m), DUNKELSTEIN)                      # Flügel
        b.stab((s * 0.14, 0.1, z0 + 0.4), (s * 0.5, 0.1, z0 + 0.82), 0.035, 0.035, STEIN)          # Flügelknochen
    b.rohr([(0, 0.22, z0 + 0.12), (0.12, 0.45, z0 + 0.07), (0.3, 0.55, z0 + 0.05)], [0.09, 0.05, 0.015], n=6, farbe=STEIN_D)   # Schwanz


def moebel():
    b = Bau()      # Eckpfeiler der Stadt- und Burgmauern: schließt Winkel und Abzweige
    b.kiste(-0.36, -0.36, 0, 0.36, 0.36, 1.9, STEIN)
    b.kiste(-0.42, -0.42, 1.9, 0.42, 0.42, 2.0, STEIN_H)
    mauerband(b, -0.36, -0.36, 0.36, 0.36, 1.1)
    modell("mauerecke", b.fertig("mauerecke_wand", fase=0.02))
    def bein(b, x, y, h):
        b.zyl(x, y, 0, h * 0.2, 0.055, 0.07, 8, M_M); b.zyl(x, y, h * 0.2, h * 0.75, 0.07, 0.045, 8, M_M); b.zyl(x, y, h * 0.75, h, 0.045, 0.075, 8, M_M)
    b = Bau(); b.kiste(-1.3, -0.8, 0.62, 1.3, 0.8, 0.72, M_H); b.kiste(-1.2, -0.7, 0.54, 1.2, 0.7, 0.62, M_M)
    for x in (-1.15, 1.15):
        for y in (-0.65, 0.65):
            bein(b, x, y, 0.56)
    modell("m_tisch", b.fertig("m_tisch_ding", fase=0.04, stufen=2))
    b = Bau(); b.kiste(-1.42, -0.38, 0.6, 1.42, 0.38, 0.7, M_H)
    for x in (-1.2, 1.2):
        for y in (-0.26, 0.26):
            bein(b, x, y, 0.6)
        b.stab((x, -0.26, 0.18), (x, 0.26, 0.18), 0.05, 0.05, M_M)
    b.stab((-1.2, 0, 0.18), (1.2, 0, 0.18), 0.05, 0.05, M_M)
    modell("m_tafel", b.fertig("m_tafel_ding", fase=0.04, stufen=2))
    b = Bau(); b.kiste(-0.2, -0.2, 0.36, 0.2, 0.2, 0.42, M_H); b.kiste(-0.2, 0.15, 0.42, 0.2, 0.2, 0.9, M_M)
    for x in (-0.17, 0.17):
        for y in (-0.17, 0.17):
            b.kiste(x - 0.03, y - 0.03, 0, x + 0.03, y + 0.03, 0.36, M_M)
    modell("m_stuhl", b.fertig("m_stuhl_ding", fase=0.01))
    b = Bau(); b.kiste(-0.3, -0.25, 0.4, 0.3, 0.25, 0.5, ROT); b.kiste(-0.32, 0.2, 0, 0.32, 0.3, 1.5, M_D); b.kiste(-0.3, -0.25, 0, 0.3, 0.25, 0.4, M_D)
    b.kiste(-0.36, -0.25, 0.5, -0.28, 0.25, 0.75, M_D); b.kiste(0.28, -0.25, 0.5, 0.36, 0.25, 0.75, M_D); b.kugel((0, 0.25, 1.56), 0.09, GOLD, fein=1)
    modell("m_thron", b.fertig("m_thron_ding", fase=0.015))
    b = Bau(); b.kiste(-0.4, -0.9, 0.2, 0.4, 0.9, 0.42, M_M); b.kiste(-0.38, -0.86, 0.42, 0.38, 0.5, 0.5, rgb("#e8d890")); b.kiste(-0.3, 0.52, 0.42, 0.3, 0.84, 0.54, rgb("#f6f6f0"))
    b.kiste(-0.42, 0.88, 0, 0.42, 0.96, 0.85, M_D); b.kiste(-0.42, -0.96, 0, 0.42, -0.9, 0.5, M_D)
    modell("m_bett", b.fertig("m_bett_ding", fase=0.025))
    b = Bau(); b.kiste(-1.35, -0.3, 0, 1.35, 0.3, 1.9, M_M); b.kiste(-1.4, -0.34, 1.9, 1.4, 0.34, 1.98, M_D)
    for x in (-0.9, 0, 0.9):
        b.kiste(x - 0.4, -0.33, 0.12, x + 0.4, -0.29, 1.8, M_H); b.kiste(x + 0.3, -0.36, 0.95, x + 0.34, -0.32, 1.05, GOLD)
    modell("m_schrank", b.fertig("m_schrank_ding", fase=0.02))
    b = Bau(); b.kiste(-1.35, -0.3, 0, 1.35, 0.3, 0.95, M_M); b.kiste(-1.4, -0.34, 0.95, 1.4, 0.34, 1.02, M_H)
    for z in (0.1, 0.4, 0.68):
        b.kiste(-1.25, -0.33, z, 1.25, -0.29, z + 0.22, M_D)
    modell("m_kommode", b.fertig("m_kommode_ding", fase=0.02))
    rnd = random.Random(4)
    b = Bau(); b.kiste(-1.4, 0.2, 0, 1.4, 0.3, 2.1, M_D)                 # Rückwand, Seiten, Deckel: die Bücher stehen sichtbar davor
    b.kiste(-1.4, -0.28, 0, -1.32, 0.3, 2.1, M_D); b.kiste(1.32, -0.28, 0, 1.4, 0.3, 2.1, M_D); b.kiste(-1.4, -0.28, 2.04, 1.4, 0.3, 2.1, M_D)
    for z in (0.08, 0.58, 1.08, 1.56):
        b.kiste(-1.32, -0.28, z, 1.32, 0.2, z + 0.04, M_M)
        x = -1.28
        while x < 1.2:
            w = rnd.uniform(0.07, 0.14)
            b.kiste(x, -0.24, z + 0.04, x + w, 0.12, z + 0.04 + rnd.uniform(0.3, 0.42), rnd.choice(BUNT + [M_H, rgb("#f0e8d0"), rgb("#2a4a8a")]))
            x += w + 0.012
    modell("m_regal", b.fertig("m_regal_ding", fase=0))
    b = Bau(); b.kiste(-1.35, -0.75, 0, 1.35, -0.25, 0.95, M_M); b.kiste(-1.4, -0.8, 0.95, 1.4, -0.2, 1.03, M_H)
    for i in range(4):
        b.zyl(-0.9 + i * 0.6, -0.5, 1.03, 1.25, 0.08, 0.05, 8, rgb("#8ab848") if i % 2 else rgb("#b87838"))
    modell("m_theke", b.fertig("m_theke_ding", fase=0.02))
    b, l = Bau(), Bau()
    b.kiste(-0.9, -0.35, 0, 0.9, 0.35, 1.3, STEIN); b.kiste(-0.6, -0.38, 0.1, 0.6, -0.2, 0.9, rgb("#241c28")); b.kiste(-1.0, -0.42, 1.3, 1.0, 0.36, 1.44, STEIN_H); b.kiste(-0.5, -0.2, 1.44, 0.5, 0.35, 2.6, STEIN)
    for i in range(3):
        l.zyl(-0.25 + i * 0.25, -0.26, 0.12, 0.5 + (i % 2) * 0.2, 0.14, 0.02, 6, rgb("#ffb030") if i % 2 else rgb("#ff7020"))
    modell("m_kamin", b.fertig("m_kamin_ding", fase=0.02), l.fertig("m_kamin_licht", fase=0, schatten=False))
    b, l = Bau(), Bau()
    b.zyl(0, 0, 0, 0.9, 0.85, 0.85, 14, rgb("#c8a888")); b.kugel((0, 0, 0.9), 0.85, rgb("#c8a888"), fein=2, mass=(1, 1, 0.6)); b.kiste(-0.35, -0.9, 0.2, 0.35, -0.7, 0.75, rgb("#241c28"))
    l.kiste(-0.25, -0.86, 0.22, 0.25, -0.8, 0.45, rgb("#ffb030"))
    modell("m_ofen", b.fertig("m_ofen_ding", fase=0.02), l.fertig("m_ofen_licht", fase=0, schatten=False))
    b = Bau(); b.zyl(0, 0, 0, 0.3, 0.2, 0.25, 10, rgb("#b8683a"))
    for i in range(6):
        w = i * 1.05
        b.kugel((math.cos(w) * 0.16, math.sin(w) * 0.16, 0.55 + (i % 3) * 0.18), 0.2, rgb("#3fa64a"), fein=1, mass=(1, 1, 1.2))
    modell("m_pflanze", b.fertig("m_pflanze_ding", fase=0))
    b = Bau()
    b.zyl(0, 0, 0, 0.06, 0.34, 0.34, 8, STEIN_H); b.zyl(0, 0, 0.06, 0.12, 0.3, 0.26, 16, STEIN_H)                    # Basis
    for i in range(8):                                                                                              # Dienste: Bündelpfeiler
        w = i * 0.785
        b.zyl(math.cos(w) * 0.17, math.sin(w) * 0.17, 0.12, 1.0, 0.07, 0.065, 8, STEIN)
    b.zyl(0, 0, 0.12, 1.0, 0.17, 0.16, 12, STEIN)
    b.zyl(0, 0, 1.0, 1.06, 0.24, 0.3, 16, STEIN_H); b.zyl(0, 0, 1.06, 1.14, 0.34, 0.34, 8, STEIN_H)                 # Kapitell
    modell("m_saeule", b.fertig("m_saeule_ding", fase=0))
    # Spitzbogen zwischen zwei Pfeilern (drei Felder Spannweite entlang y), Scheitel 1,3 über dem Kämpfer
    b = Bau()
    n = 10
    for vz in (-1, 1):
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            p = lambda t: (0, vz * (1.5 - 1.5 * math.sin(t * 1.5708) ** 1.15), 1.3 * math.sin(t * 1.5708) ** 0.8 * (0.35 + 0.65 * t) / 1.0 + 0.0)
            b.stab(p(t0), p(t1), 0.34, 0.26, STEIN)
    b.kiste(-0.2, -1.5, 1.28, 0.2, 1.5, 1.5, STEIN_H)
    modell("m_bogen", b.fertig("m_bogen_ding", fase=0))
    # Kleinigkeiten für Tische: Kerze (leuchtet), Bücherstapel, Krug und Teller
    b, l = Bau(), Bau()
    b.zyl(0, 0, 0, 0.03, 0.07, 0.07, 8, GOLD); b.zyl(0, 0, 0.03, 0.2, 0.025, 0.025, 6, rgb("#f4ecd8"))
    l.zyl(0, 0, 0.2, 0.3, 0.03, 0.004, 6, rgb("#ffc040"))
    modell("m_kerze", b.fertig("m_kerze_ding", fase=0), l.fertig("m_kerze_licht", fase=0, schatten=False))
    b = Bau()
    for i, f in enumerate((BUNT[0], BUNT[2], rgb("#f0e8d0"), BUNT[3])):
        b.kiste(-0.16 + i * 0.01, -0.11, i * 0.05, 0.16 - i * 0.015, 0.11 - i * 0.01, i * 0.05 + 0.045, f)
    modell("m_buecher", b.fertig("m_buecher_ding", fase=0.008, stufen=1))
    b = Bau(); b.zyl(0, 0, 0, 0.02, 0.13, 0.15, 12, rgb("#e8e0d0")); b.zyl(0.25, 0.05, 0, 0.16, 0.06, 0.05, 10, rgb("#b8683a")); b.zyl(0.25, 0.05, 0.16, 0.2, 0.05, 0.035, 10, rgb("#b8683a"))
    b.kugel((0, 0, 0.04), 0.07, rgb("#d8a850"), fein=1, mass=(1, 1, 0.6))
    modell("m_geschirr", b.fertig("m_geschirr_ding", fase=0))
    # Wendeltreppen hinauf und hinab (sculta/m_treppe.sculta, sculta/m_treppe_ab.sculta), je ein Feld; die erste Stufe liegt vorn (−y)
    modell("m_treppe", sculta("m_treppe")["ding"])
    modell("m_treppe_ab", sculta("m_treppe_ab")["ding"])
    # Kronleuchter (hängt; Ursprung am Leuchterring)
    b, l = Bau(), Bau()
    b.zyl(0, 0, 0.0, 0.05, 0.5, 0.5, 14, EISEN); b.zyl(0, 0, 0.05, 1.6, 0.015, 0.015, 5, EISEN)
    for i in range(6):
        w = i * 1.047
        b.zyl(math.cos(w) * 0.45, math.sin(w) * 0.45, 0.05, 0.16, 0.025, 0.025, 6, rgb("#f4ecd8"))
        l.zyl(math.cos(w) * 0.45, math.sin(w) * 0.45, 0.16, 0.26, 0.035, 0.004, 6, rgb("#ffc040"))
    modell("m_leuchter", b.fertig("m_leuchter_ding", fase=0), l.fertig("m_leuchter_licht", fase=0, schatten=False))
    b = Bau(); b.kiste(-0.12, -0.12, 0, 0.12, 0.12, 0.9, M_M); b.kiste(-0.3, -0.3, 0, 0.3, 0.3, 0.08, M_D)
    m = Matrix.Translation((0, -0.05, 1.0)) @ Matrix.Rotation(math.radians(28), 4, "X") @ Matrix.Diagonal((0.7, 0.5, 0.06, 1))
    b._farbe(bmesh.ops.create_cube(b.bm, size=1, matrix=m), M_H)
    m = Matrix.Translation((0, -0.07, 1.05)) @ Matrix.Rotation(math.radians(28), 4, "X") @ Matrix.Diagonal((0.56, 0.38, 0.05, 1))
    b._farbe(bmesh.ops.create_cube(b.bm, size=1, matrix=m), rgb("#f4ecd0"))
    modell("m_pult", b.fertig("m_pult_ding", fase=0.01))
    b = Bau(); b.kiste(-1.3, -0.7, 0, 1.3, 0.7, 0.9, STEIN_H); b.kiste(-1.4, -0.8, 0.9, 1.4, 0.8, 0.98, rgb("#f6f6f0")); b.kiste(-1.4, -0.82, 0.5, 1.4, -0.8, 0.98, rgb("#f6f6f0"))
    for x in (-1.05, 1.05):          # Kerzenständer an den Enden; in der Mitte steht eine Drachenstatue
        b.zyl(x, 0, 0.98, 1.3, 0.05, 0.04, 8, GOLD)
    drachenstatue(b, 0.98)
    modell("m_altar", b.fertig("m_altar_ding", fase=0.02))
    b = Bau(); b.kiste(-1.35, -0.2, 0.36, 1.35, 0.2, 0.44, M_H); b.kiste(-1.35, 0.14, 0.44, 1.35, 0.2, 0.95, M_M)
    for x in (-1.35, 1.27):
        b.kiste(x, -0.22, 0, x + 0.08, 0.22, 0.75, M_D)
    modell("m_kirchenbank", b.fertig("m_kirchenbank_ding", fase=0.015))
    b = Bau(); b.kiste(-0.8, -0.85, 0, 0.8, 0.85, 0.2, STEIN_D); b.kiste(-0.65, -0.72, 0.2, 0.65, 0.72, 0.7, STEIN); b.kiste(-0.72, -0.78, 0.7, 0.72, 0.78, 0.84, STEIN_H)
    b.kiste(-0.04, -0.5, 0.84, 0.04, 0.5, 0.88, STEIN_D); b.kiste(-0.3, 0.1, 0.84, 0.3, 0.18, 0.88, STEIN_D)
    modell("m_sarkophag", b.fertig("m_sarkophag_ding", fase=0.025))
    b = Bau(); b.zyl(0, 0, 0, 0.35, 0.85, 0.85, 18, STEIN); b.zyl(0, 0, 0.35, 0.65, 0.8, 0.8, 18, STEIN_H); b.zyl(0, 0, 0.65, 0.95, 0.07, 0.07, 6, M_D)
    modell("m_muehlstein", b.fertig("m_muehlstein_ding", fase=0.02))


# ── Verstecke in der Wildnis ─────────────────────────────────────────────────
# Kleinbiotope, in denen sich Wesen verbergen: von oben gut lesbar, runde, leicht übertriebene Formen.
# Dunkle Öffnungen sind wirklich ausgeschnitten und fast schwarz gefärbt.

DUNKEL = rgb("#1a1418")
MOOS, GRAS, ERDE, STROH = rgb("#6f9a3c"), rgb("#7cb24a"), rgb("#8c6a46"), rgb("#e4c45c")
FELS = rgb("#aaa69c")
RINDE_D = rgb("#4a3428", stoff=HOLZIG)


def mische(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3)) + (a[3],)


def felsfarbe(grund=FELS, moos=0.0, innen=None, tiefe=None, baender=0.0):
    """Farbe für kantigen Naturfels: warme und kühle Flecken, Moos auf flachen Stellen, Dunkel in den Höhlen.
    tiefe(ort) → 0…1 hellt den Rand einer Höhle etwas auf, damit man hineinsieht; baender zeichnet Gesteinsschichten"""
    lippe = rgb("#4c4038")

    def fn(p, n):
        if innen and innen(p):
            return mische(DUNKEL, lippe, 1.0 - min(1.0, max(0.0, tiefe(p)))) if tiefe else DUNKEL
        if moos and n.z > 0.78 and noise.noise(p * 1.9 + Vector((3.1, 0.7, 5.2))) > 0.12 - moos:
            return MOOS
        w = noise.noise(p * 1.3 + Vector((7.0, 3.0, 1.0)))
        k = 1.0 - baender * (0.5 + 0.5 * math.sin(p.z * 9.0 + 2.0 * noise.noise(p * 0.9)))
        return (grund[0] * (1.0 + 0.07 * w) * k, grund[1] * (1.0 + 0.03 * w) * k, grund[2] * (1.0 - 0.07 * w) * k, GLATT)
    return fn


def rindenfarbe(grund=RINDE, innen=None, moos=0.0, rand=None):
    """Rinde mit Längsmaserung; innen → dunkle Höhlung, rand → heller Wulst um das Loch, moos auf den Oberseiten"""
    wulst = rgb("#9a7250", stoff=HOLZIG)

    def fn(p, n):
        if innen and innen(p):
            return DUNKEL
        if rand and rand(p):
            return wulst
        if moos and n.z > 0.5 and noise.noise(p * 2.4 + Vector((1.0, 4.0, 2.0))) > 0.18 - moos:
            return MOOS
        k = 0.9 + 0.22 * noise.noise(Vector((p.x * 5.0, p.y * 5.0, p.z * 0.9)))
        return (grund[0] * k, grund[1] * k, grund[2] * k, grund[3])
    return fn


def laubkrone(name, kugeln, feinheit, dreiecke):
    k = Bau()
    for c, r, mass in kugeln:
        k.kugel(c, r, WEISS, mass=mass)
    o = k.fertig(name, fase=0, schatten=False)
    huelle(o, feinheit, dreiecke)
    return glaetten(o, hell=krone_hell)


def uralt(name="uralt"):
    """Uralte Eiche: dicker knorriger Stamm mit Wurzelanläufen, Baumpilzen und einer dunklen Höhlung nach vorn
    und eine gewaltige Krone aus einzelnen Laubballen (sculta/uralt.sculta)"""
    mitte, mass = (0.0, -0.7, 0.55), (0.33, 0.5, 0.625)
    rinde = rindenfarbe(rgb("#94694a", stoff=HOLZIG), eiprobe(mitte, mass, 1.05), moos=0.04, rand=eiprobe(mitte, mass, 1.3))
    t = sculta(name, stoffe={"rinde_holz": lambda p, n, g: rinde(p, n)})
    modell(name, t["stamm"], t["krone"])


def baumhoehle(name="baumhoehle"):
    """Hoher Baum mit rundem Astloch nach vorn, Wulst und Sims davor (Platz für eine Eule — ihre Augen leuchten schon
    aus dem Dunkel) und einer Krone aus Laubballen (sculta/baumhoehle.sculta)"""
    mitte, mass = (0.0, -0.42, 1.38), (0.165, 0.34, 0.2)
    rinde = rindenfarbe(rgb("#94694a", stoff=HOLZIG), eiprobe(mitte, mass, 1.06), rand=eiprobe(mitte, mass, 1.35))
    t = sculta(name, stoffe={"rinde_holz": lambda p, n, g: rinde(p, n)})
    modell(name, t["stamm"], t["krone"])


def wurzelhoehle(name="wurzelhoehle"):
    """Grasiger Erdhügel unter einem alten Baumstumpf; dicke Wurzeln laufen über den Hügel, eine wölbt sich über den
    dunklen Eingang eines Baus; Farnbüsche (sculta/wurzelhoehle.sculta)"""
    innen = eiprobe((0.0, -0.84, 0.08), (0.42, 0.62, 0.6), 1.05)
    stein, rinde = rgb("#9a8a70"), rindenfarbe(rgb("#8a6244", stoff=HOLZIG))

    def erde(p, n, g):
        if innen(p):
            return mische(DUNKEL, rgb("#4a3626"), max(0.0, min(1.0, (-0.62 - p.y) / 0.3)))
        if n.z > 0.5 + 0.1 * noise.noise(p * 3.0):
            return GRAS
        return stein if noise.noise(p * 3.4 + Vector((2.0, 9.0, 4.0))) > 0.34 else ERDE
    t = sculta(name, stoffe={"erde": erde, "rinde_holz": lambda p, n, g: rinde(p, n)}, hell={"krone": lambda co, n: 0.8 + 0.2 * max(0.0, n.z)})
    modell(name, t["ding"], t["krone"])


def hohlstamm(name="hohlstamm"):
    """Großer umgestürzter hohler Stamm entlang x: Am schräg abgebrochenen Ende bei +x sieht man hinein,
    vorn klafft ein Loch, oben wächst Moos (sculta/hohlstamm.sculta)"""
    z, nrm = 0.45, Vector((1.0, -0.5, 0.25)).normalized()
    im_loch = eiprobe((-0.38, -0.5, 0.5), (0.3, 0.32, 0.21), 1.06)
    holz, rinde = rgb("#d6b47c", stoff=HOLZIG), rindenfarbe(rgb("#8a6244", stoff=HOLZIG), moos=0.14)

    def farbe(p, n, g):
        if im_loch(p) or (p.x > 0.1 and (p.y ** 2 + (p.z - z) ** 2) < 0.34 ** 2):
            return DUNKEL
        if abs(p.dot(nrm) - 1.12) < 0.05 and n.dot(nrm) > 0.6:
            return holz
        return rinde(p, n)
    modell(name, sculta(name, stoffe={"rinde_holz": farbe})["ding"])


def hoehleneingang(name="hoehleneingang"):
    """Höhleneingang wie ein Hünengrab: zwei mächtige Blöcke tragen einen Sturzstein, dahinter der Felsrücken;
    der dunkle Mund öffnet sich nach vorn (sculta/hoehleneingang.sculta)"""
    innen = eiprobe((0.0, -0.8, 0.0), (0.58, 0.98, 1.15), 1.05)
    fels = felsfarbe(FELS, moos=0.24, innen=innen, tiefe=lambda p: (p.y + 0.8) / 0.5)
    modell(name, sculta(name, stoffe={"fels": lambda p, n, g: fels(p, n)}, kantig=("fels",))["ding"])


def felsnadel(name="felsnadel"):
    """Steile Felsnadel aus geschichteten Blöcken mit flachem Sims auf halber Höhe und einem großen Reisignest
    mit drei Eiern auf der Spitze (sculta/felsnadel.sculta)"""
    fels = felsfarbe(rgb("#b6b0a4"), moos=0.2, baender=0.16)
    modell(name, sculta(name, stoffe={"fels": lambda p, n, g: fels(p, n)}, kantig=("fels",))["ding"])


def steinkreis(name="steinkreis"):
    """Sieben kantige Menhire im Kreis um einen Altartisch mit eingeritzter Spirale (sculta/steinkreis.sculta)"""
    grau = felsfarbe(rgb("#aeaba3"), moos=0.2)
    modell(name, sculta(name, stoffe={"fels": lambda p, n, g: grau(p, n)}, kantig=("fels", "altar"))["ding"])


def pilzring(name="pilzring"):
    """Hexenring aus elf Pilzen, rot und braun mit weißen Tupfen; drei Hüte leuchten. Alles flach: Man läuft hindurch
    (sculta/pilzring.sculta)"""
    t = sculta(name)
    modell(name, t["ding"], t["licht"])


def quelle(name="quelle"):
    """Quelle: Ring kantiger Steine um ein kleines Becken mit Seerosenblättern, aus einem höheren Stein rinnt Wasser
    (sculta/quelle.sculta)"""
    fels = felsfarbe(rgb("#a6a8a4"), moos=0.26)
    t = sculta(name, stoffe={"fels": lambda p, n, g: fels(p, n)}, kantig=("fels",))
    modell(name, t["ding"], t["wasser"])


def dickicht(name="dickicht"):
    """Dichtes Dornengestrüpp als bucklige Kuppel, vorn unten eine dunkle Lücke; Dornen, dunkle Ranken und rote Beeren
    (sculta/dickicht.sculta)"""
    innen = eiprobe((0.0, -0.9, 0.06), (0.36, 0.54, 0.52), 1.06)

    def hell(co, n):
        if innen(co):
            return 0.14
        aussen = (co.x / 0.9) ** 2 + ((co.y - 0.05) / 0.86) ** 2 + ((co.z - 0.34) / 0.98) ** 2
        return 0.92 if aussen > 1.5 else krone_hell(co, n) - 0.16 * noise.noise(co * 6.0)
    t = sculta(name, hell={"krone": hell})
    modell(name, t["krone"], t["stamm"])


def ruinenbogen(name="ruinenbogen"):
    """Verfallener Steinbogen: links steht der Pfeiler aus Quaderlagen, der Bogen bricht hinter dem Scheitel ab, rechts
    ein Stumpf, davor herabgefallene Quader; Efeu klettert am Pfeiler (sculta/ruinenbogen.sculta)"""
    t = sculta(name)
    modell(name, t["wand"], t["krone"])


def kristall(name="kristall"):
    """Kristalldruse: Sechskantige blassblaue und violette Kristalle wachsen aus dunklem Fels und leuchten (sculta/kristall.sculta)"""
    fels = felsfarbe(rgb("#827c98"))
    t = sculta(name, stoffe={"fels": lambda p, n, g: fels(p, n)}, kantig=("fels",))
    faerbe(t["licht"], None, flach=True, tief=0, licht=(-0.45, -0.5, 0.74), schatten=0.8)
    modell(name, t["ding"], t["licht"])


def tropfstein(name="tropfstein"):
    """Gruppe von Stalagmiten aus hellem Kalk mit Wülsten, wie von oben getropft (sculta/tropfstein.sculta)"""
    kalk, band = rgb("#ece2c8"), rgb("#cdb994")
    farbe = lambda p, n, g: mische(kalk, band, max(0.0, min(1.0, 0.35 + 0.9 * noise.noise(Vector((p.x * 0.6, p.y * 0.6, p.z * 5.0))))))
    modell(name, sculta(name, stoffe={"kalk": farbe})["ding"])


def truhe(name, lebendig=False):
    """Schatztruhe aus Holz mit Eisenbändern, Nieten und goldenem Schloss (sculta/truhe.sculta). lebendig: der Mimik
    (sculta/mimik.sculta) — Deckel halb offen, runde weiße Zähne, heraushängende rosa Zunge, zwei Kulleraugen."""
    modell(name, sculta(name)["ding"])


# ── Burgstadt ────────────────────────────────────────────────────────────────

def bogenform(w, h, n=3):
    """Umriss eines Spitzbogenfensters (x, z) ab der Sohle, gegen den Uhrzeigersinn; nach außen gewölbt"""
    s = h - w * 0.866                                            # Kämpferhöhe; die Bögen schlagen um den gegenüberliegenden Kämpfer
    rechts = [(-w / 2 + w * math.cos(a), s + w * math.sin(a)) for a in (i / n * math.pi / 3 for i in range(n))]
    return [(-w / 2, 0), (w / 2, 0)] + rechts + [(0, h)] + [(-x, z) for x, z in rechts[::-1]]


def spitzbogen(rahmen, scheibe, x, z, w, h, y, farbe, stein=STEIN_H, sprosse=True):
    """Spitzbogenfenster auf einer Südwand bei y: Steinrahmen in rahmen, Scheibe in scheibe (Licht oder Glas)"""
    rahmen.prisma([(x + px * 1.28, y - 0.035, z - 0.05 + pz * (h + 0.1) / h) for px, pz in bogenform(w, h)],
                  [(x + px * 1.28, y + 0.02, z - 0.05 + pz * (h + 0.1) / h) for px, pz in bogenform(w, h)], stein)
    scheibe.prisma([(x + px, y - 0.055, z + pz) for px, pz in bogenform(w, h)], [(x + px, y - 0.02, z + pz) for px, pz in bogenform(w, h)], farbe)
    if sprosse:
        rahmen.kiste(x - 0.014, y - 0.068, z, x + 0.014, y - 0.05, z + h * 0.96, stein)
        rahmen.kiste(x - w / 2, y - 0.068, z + (h - w * 0.866) - 0.014, x + w / 2, y - 0.05, z + (h - w * 0.866) + 0.014, stein)


def wimpel(kl, t, x, y, z, hoch=0.9, lang=0.62):
    """Fahnenstange mit goldener Kugel und dreieckigem Wimpel (weht nach +x)"""
    kl.zyl(x, y, z, z + hoch, 0.025, 0.02, 6, HOLZ_D)
    kl.kugel((x, y, z + hoch + 0.03), 0.045, GOLD, fein=1)
    t.flaeche(((x + 0.02, y, z + hoch - 0.3), (x + lang, y - 0.03, z + hoch - 0.19), (x + 0.02, y, z + hoch - 0.02)), WEISS, dicke=0.03)


def banner(kl, t, x, y, z, w, lang):
    """Langes Banner mit Schwalbenschwanz vor einer Südwand bei y; z = Oberkante"""
    kl.kiste(x - w / 2 - 0.05, y - 0.09, z, x + w / 2 + 0.05, y - 0.03, z + 0.05, HOLZ_D)
    grau = (0.72, 0.72, 0.72, 1.0)
    t.kiste(x - w / 2, y - 0.075, z - lang * 0.72, x + w / 2, y - 0.045, z, WEISS)
    t.kiste(x - w / 2, y - 0.08, z - lang * 0.2, x + w / 2, y - 0.04, z - lang * 0.12, grau)
    for vz in (-1, 1):
        ecken = [(x + vz * w / 2, z - lang * 0.72), (x, z - lang * 0.72), (x, z - lang * 0.84), (x + vz * w / 2, z - lang)]
        t.prisma([(px, y - 0.075, pz) for px, pz in ecken], [(px, y - 0.045, pz) for px, pz in ecken], WEISS)


def zinnenreihe(kl, x0, y0, x1, y1, z, h=0.36, dick=0.17, farbe=STEIN, teilung=0.42):
    """Zinnen entlang einer geraden Mauerkante von (x0, y0) nach (x1, y1); dick wächst nach innen (links der Laufrichtung)"""
    lx, ly = x1 - x0, y1 - y0
    laenge = math.hypot(lx, ly)
    n = max(1, round(laenge / teilung / 2)) * 2 + 1
    ex, ey = lx / laenge, ly / laenge
    for i in range(0, n, 2):
        a, e = i * laenge / n, (i + 1) * laenge / n
        xa, ya, xb, yb = x0 + ex * a, y0 + ey * a, x0 + ex * e - ey * dick, y0 + ey * e + ex * dick
        kl.kiste(min(xa, xb), min(ya, yb), z, max(xa, xb), max(ya, yb), z + h, farbe)


def rundturm_teile(b, kl, d, t, x, y, r, h, dachh, zinnen_n=0, schlitze=(), fahne=True, stein=None, dunkel=None, hell=None):
    """Runder Turm mit Sockel, Gurt, Kragsteinen und Kegeldach. zinnen_n > 0: Zinnenkranz bis zur Höhe h, das Dach
    sitzt dahinter; sonst kragt das Dach über ein Gesims. b = gefaste Mauermassen, kl = Kleinteile, d = Dach, t = Tuch"""
    stein, dunkel, hell = stein or STEIN, dunkel or STEIN_D, hell or STEIN_H
    krag = h - (0.66 if zinnen_n else 0.3)                       # Unterkante der Auskragung
    b.zyl(x, y, 0, 0.16, r + 0.03, r + 0.03, 18, dunkel)
    b.zyl(x, y, 0.16, krag, r, r * 0.95, 18, stein)
    b.zyl(x, y, krag * 0.52, krag * 0.52 + 0.08, r * 0.975 + 0.04, r * 0.975 + 0.04, 18, hell)
    b.zyl(x, y, krag, krag + 0.2, r * 0.95, r + 0.1, 18, hell)
    for i in range(12):                                          # Kragsteine
        w = i / 12 * math.tau + 0.26
        kl.kiste(x + math.cos(w) * (r + 0.01) - 0.05, y + math.sin(w) * (r + 0.01) - 0.05, krag - 0.14, x + math.cos(w) * (r + 0.01) + 0.05, y + math.sin(w) * (r + 0.01) + 0.05, krag + 0.06, dunkel)
    if zinnen_n:
        b.zyl(x, y, krag + 0.2, h - 0.26, r + 0.1, r + 0.1, 18, stein)
        for i in range(zinnen_n):
            w0, w1 = (i + 0.2) / zinnen_n * math.tau, (i + 0.8) / zinnen_n * math.tau
            ecken = [(x + math.cos(w) * q, y + math.sin(w) * q) for w, q in ((w0, r - 0.08), (w0, r + 0.1), ((w0 + w1) / 2, r + 0.1), (w1, r + 0.1), (w1, r - 0.08))]
            kl.prisma([(px, py, h - 0.26) for px, py in ecken], [(px, py, h) for px, py in ecken], stein)
        d.zyl(x, y, h - 0.26, h - 0.26 + dachh, r - 0.1, 0.02, 18, WEISS)
        spitze = h - 0.26 + dachh
    else:
        b.zyl(x, y, krag + 0.2, h, r + 0.1, r + 0.1, 18, stein)
        d.zyl(x, y, h, h + dachh, r + 0.2, 0.02, 18, WEISS)
        spitze = h + dachh
    for z in schlitze:
        rz = r * (1 - 0.05 * z / krag)
        kl.kiste(x - 0.045, y - rz - 0.012, z, x + 0.045, y - rz + 0.06, z + 0.34, rgb("#241c28"))
    if fahne:
        wimpel(kl, t, x, y, spitze - 0.12)
    return spitze


def dachfarbe(dach, korn=3.0):
    return glaetten(dach, hell=lambda co, n: 0.72 + 0.24 * max(0.0, n.z) + 0.05 * noise.noise(co * korn))


def burg(name="burg"):
    """Die Burg der Hauptstadt (12 × 8 Felder, Tor bei x = +0,5 an der Südseite), gebaut in sculta/burg.sculta:
    hoher Bergfried mit Zinnen, Scharwachttürmchen und geschweiftem Zeltdach; Palas mit steilem Satteldach, hohen
    Spitzbogenfenstern, Strebepfeilern und Gauben; zwei runde Ecktürme mit Kegeldächern; Wehrmauer mit Zinnen;
    Torhaus mit Eckpfeilern, dunklem Tor und halb gezogenem Fallgitter."""
    t = sculta(name)
    modell(name, t["wand"], t["dach"], t["tuch"], t["licht"])


def wehrturm(name="wehrturm"):
    """Runder Mauerturm (2 × 2 Felder) mit Zinnenkranz, geschweiftem Kegeldach, Pforte und Wimpel (sculta/wehrturm.sculta)"""
    t = sculta(name)
    modell(name, t["wand"], t["dach"], t["tuch"])


def burgkram():
    """Fahne, Laterne, Heukarren, Heuhaufen, Kornbüschel und Kaimauer"""
    # Fahne und Laterne kommen aus Sculta (sculta/fahne.sculta, sculta/laterne.sculta)
    f = sculta("fahne")
    modell("fahne", f["ding"], f["tuch"])
    f = sculta("laterne")
    modell("laterne", f["ding"], f["licht"])
    # Heukarren, Heuhaufen, Kornbüschel und Kaimauer (sculta/karren.sculta, heu.sculta, kornfeld.sculta, kai.sculta)
    strohfarbe = lambda p, n, g: mische(STROH, rgb("#d2ac48"), max(0.0, min(1.0, 0.3 + 1.2 * noise.noise(Vector((p.x * 3.0, p.y * 3.0, p.z * 9.0))))))
    modell("karren", sculta("karren", stoffe={"stroh": strohfarbe})["ding"])
    modell("heu", sculta("heu", stoffe={"stroh": strohfarbe})["ding"])
    modell("kornfeld", sculta("kornfeld", hell={"krone": lambda co, n: 0.55 + 0.45 * min(1.0, co.z / 0.55)})["krone"])
    modell("kai", sculta("kai")["wand"])
    # Dorfhäuser mit Fachwerk, Läden und Blumenkästen (sculta/dorfhaus_s.sculta, dorfhaus_s2.sculta)
    for quelle, name in (("dorfhaus_s", "fachwerk1"), ("dorfhaus_s2", "fachwerk2")):
        f = sculta(quelle, ziel=name, boden=False)
        modell(name, f["wand"], f["dach"], f["licht"])
    # Eigene Bauten der neuen Gebiete (sculta/gebiet_*.sculta): Die Karte nennt weiter turm, haus, hof und gruft, szene.ts wählt je Region
    for name in ("wueste_turm", "meer_leuchtturm", "meer_mast", "eis_iglu", "eis_haus", "himmel_turm", "himmel_haus", "regen_tempel"):
        f = sculta("gebiet_" + name, ziel=name)
        modell(name, *f.values())


VERSTECKE = ["uralt", "baumhoehle", "wurzelhoehle", "hohlstamm", "hoehleneingang", "felsnadel", "steinkreis", "pilzring", "quelle",
             "dickicht", "ruinenbogen", "kristall", "tropfstein", "truhe", "mimik"]
BURGSTADT = ["burg", "wehrturm", "fahne", "laterne", "karren", "heu", "kornfeld", "kai"]


def verstecke():
    uralt(); baumhoehle(); wurzelhoehle(); hohlstamm(); hoehleneingang(); felsnadel(); steinkreis(); pilzring(); quelle()
    dickicht(); ruinenbogen(); kristall(); tropfstein(); truhe("truhe"); truhe("mimik", lebendig=True)
    # Verstecke je Gegend und ihre Mimiken (sculta/tarn_<art>.sculta, sculta/mimik_<art>.sculta; mimik.ts im Spiel)
    for art in ("fass", "stumpf", "korb", "lore", "rucksack"):
        truhe("tarn_" + art); truhe("mimik_" + art, lebendig=True)


def burgstadt():
    burg(); wehrturm(); burgkram()


# ── Gebirge ──────────────────────────────────────────────────────────────────
# Alle Modelle der Region »Gebirge« kommen aus Sculta (sculta/<modell>.sculta).

GEBIRGE = ["gipfel1", "gipfel2", "findling", "berghoehle", "stollen", "berghuette", "steinmann", "wegweiser", "bergkiefer", "schneetanne",
           "gipfelkreuz", "lagerfeuer"]
SCHNEE = rgb("#f2f6ff")


def schneefels(grund, ab, innen=None, tiefe=None, baender=0.12, steil=0.42):
    """Kantiger Bergfels: Schichtbänder, auf flachen Stellen oberhalb der Höhe ab liegt Schnee (Grenze ausgefranst);
    steil = ab welcher Neigung der Fläche Schnee liegen bleibt (klein: auch an steilen Gipfelflanken)"""
    fels = felsfarbe(grund, innen=innen, tiefe=tiefe, baender=baender)

    def fn(p, n, g):
        if not (innen and innen(p)) and n.z > steil and p.z > ab + 0.5 * noise.noise(p * 1.7 + Vector((4.0, 2.0, 8.0))) - 0.6 * (n.z - steil):
            return SCHNEE
        return fels(p, n)
    return fn


def gebirge():
    """Gipfel, Findling, Berghöhle, Stollen, Berghütte, Steinmann, Wegweiser, Bergkiefer, Schneetanne, Gipfelkreuz, Lagerfeuer"""
    grau = rgb("#b6b0aa")
    for name, ab, steil in (("gipfel1", 3.2, 0.08), ("gipfel2", 2.2, 0.08), ("findling", 0.95, 0.42), ("gipfelkreuz", 0.36, 0.42)):
        modell(name, sculta(name, stoffe={"fels": schneefels(grau, ab, steil=steil)}, kantig=("fels",))["ding"])
    innen = eiprobe((0.0, -0.85, 0.0), (0.64, 1.0, 1.4), 1.05)
    modell("berghoehle", sculta("berghoehle", stoffe={"fels": schneefels(grau, 1.9, innen=innen, tiefe=lambda p: (p.y + 0.85) / 0.5)}, kantig=("fels",))["ding"])
    im_stollen = lambda p: abs(p.x) < 0.47 and p.y < 0.02 and p.z < 1.27
    t = sculta("stollen", stoffe={"fels": schneefels(rgb("#aea69e"), 1.75, innen=im_stollen)}, kantig=("fels",))
    modell("stollen", t["ding"], t["licht"])
    t = sculta("berghuette")
    modell("berghuette", t["wand"], t["dach"], t["licht"])
    stein = felsfarbe(grau, moos=0.1)
    for name in ("steinmann", "wegweiser"):
        modell(name, sculta(name, stoffe={"fels": lambda p, n, g: stein(p, n)}, kantig=("fels", "hell"))["ding"])
    t = sculta("bergkiefer")
    modell("bergkiefer", t["stamm"], t["krone"])
    t = sculta("schneetanne", hell={"krone": lambda co, n: 0.62 + 0.22 * max(0.0, n.z) + 0.06 * noise.noise(co * 3.0)})
    modell("schneetanne", t["stamm"], t["krone"], t["ding"])
    t = sculta("lagerfeuer", stoffe={"fels": lambda p, n, g: stein(p, n)}, kantig=("fels",))
    modell("lagerfeuer", t["ding"], t["licht"])
    # Ritualkreis auf dem Friedhof (Schwelle der Unterwelt): flach, 3 × 3 Felder, Kerzenflammen leuchten
    t = sculta("ritualkreis")
    modell("ritualkreis", t["ding"], t["licht"])


def lexi(name="lexi"):
    haut, haar, rosa, kleid, rot, blau = rgb("#ffe3d2"), rgb("#f4f2ee"), rgb("#ff9ab8"), rgb("#22335e"), rgb("#d8344a"), rgb("#3f6fe0")
    b = Bau()
    # Körper: Kleid als Kegel, Kragen, Schleife, Beine, Schuhe
    b.zyl(0, 0, 0.16, 0.62, 0.27, 0.15, 14, kleid)
    b.zyl(0, 0, 0.56, 0.64, 0.19, 0.12, 12, rgb("#f6f6f2"))
    b.kiste(-0.035, -0.16, 0.44, 0.035, -0.13, 0.6, rot)
    for x in (-0.09, 0.09):
        b.zyl(x, 0, 0.03, 0.2, 0.05, 0.05, 8, haut); b.kugel((x, -0.03, 0.035), 0.065, rgb("#5a3a2a"), fein=1, mass=(1, 1.4, 0.6))
    # Arme halten ein aufgeschlagenes Buch
    for vz in (-1, 1):
        b.stab((vz * 0.2, 0, 0.56), (vz * 0.13, -0.2, 0.42), 0.075, 0.075, kleid)
        b.kugel((vz * 0.12, -0.22, 0.41), 0.05, haut, fein=1)
        m = Matrix.Translation((vz * 0.085, -0.25, 0.44)) @ Matrix.Rotation(math.radians(-35), 4, "X") @ Matrix.Rotation(math.radians(vz * 12), 4, "Y") @ Matrix.Diagonal((0.17, 0.22, 0.025, 1))
        b._farbe(bmesh.ops.create_cube(b.bm, size=1, matrix=m), rgb("#f6efd8"))
    m = Matrix.Translation((0, -0.262, 0.425)) @ Matrix.Rotation(math.radians(-35), 4, "X") @ Matrix.Diagonal((0.36, 0.24, 0.02, 1))
    b._farbe(bmesh.ops.create_cube(b.bm, size=1, matrix=m), rgb("#3a8a6a"))
    # Kopf (groß, wie im Pixelbild), Haare, Zöpfe, Schleifen, Locke
    kz = 0.96
    b.kugel((0, 0, kz), 0.33, haut, fein=3)
    b.kugel((0, 0.03, kz + 0.04), 0.355, haar, fein=3, mass=(1.02, 1.0, 1.0))
    b.kugel((0, -0.2, kz + 0.2), 0.2, haar, fein=2, mass=(1.5, 0.7, 0.6))                      # Pony
    for vz in (-1, 1):
        b.kugel((vz * 0.36, 0.04, kz - 0.12), 0.17, haar, fein=2, mass=(0.75, 0.8, 1.9))       # Zopf
        b.kugel((vz * 0.4, 0.04, kz - 0.42), 0.1, haar, fein=2, mass=(0.7, 0.75, 1.3))
        for k in (-1, 1):                                                                     # Schleife
            b.kugel((vz * 0.27 + k * 0.075, -0.02, kz + 0.3), 0.07, rosa, fein=1, mass=(1.2, 0.6, 0.9))
        b.kugel((vz * 0.27, -0.03, kz + 0.3), 0.035, rgb("#f06a98"), fein=1)
        # Auge, Glanzpunkt, Brillenglas, Wange
        b.kugel((vz * 0.125, -0.295, kz - 0.02), 0.062, blau, fein=2, mass=(0.9, 0.45, 1.15))
        b.kugel((vz * 0.125 - 0.02, -0.325, kz + 0.01), 0.02, rgb("#ffffff"), fein=1)
        ring = bmesh.ops.create_circle(b.bm, cap_ends=False, segments=14, radius=0.098, matrix=Matrix.Translation((vz * 0.125, -0.325, kz - 0.02)) @ Matrix.Rotation(math.radians(90), 4, "X"))
        for v1, v2 in zip(ring["verts"], ring["verts"][1:] + ring["verts"][:1]):
            b.stab(v1.co, v2.co, 0.02, 0.02, rot)
        bmesh.ops.delete(b.bm, geom=ring["verts"], context="VERTS")
        b.kugel((vz * 0.21, -0.27, kz - 0.1), 0.035, rgb("#ffb0b8"), fein=1, mass=(1.2, 0.4, 0.7))
    b.kiste(-0.03, -0.335, kz - 0.03, 0.03, -0.315, kz - 0.01, rot)                            # Brillensteg
    b.kiste(-0.035, -0.325, kz - 0.14, 0.035, -0.315, kz - 0.125, rgb("#c05060"))              # Lächeln
    b.stab((0, 0, kz + 0.36), (0.05, -0.03, kz + 0.47), 0.02, 0.02, haar)                      # Locke
    o = b.fertig(f"{name}_ding", fase=0, schatten=True)
    m = Matrix.Scale(1.15, 4)
    o.data.transform(m)
    modell(name, o)


# ── Alles bauen, ansehen, ausgeben ───────────────────────────────────────────

def alles():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, (h, w) in enumerate(((1.7, 1.3), (2.4, 1.9), (3.3, 2.6)), 1):
        laubbaum(f"rund{i}", h, w, 10 + i)
    for i, (h, w) in enumerate(((2.2, 1.0), (3.1, 1.4)), 1):
        laubbaum(f"schlank{i}", h, w, 20 + i, stammfarbe=BIRKE, schlank=True)
    laubbaum("weide1", 2.6, 2.6, 31, haengend=True)
    for i, (h, w) in enumerate(((1.9, 0.95), (2.8, 1.3), (3.9, 1.7)), 1):
        tanne(f"tanne{i}", h, w, 40 + i)
    toter_baum("tot1", 1.8, 51); toter_baum("tot2", 2.5, 52)
    busch("busch1", 61); busch("busch2", 62)
    fels("fels1", 71); fels("fels2", 72)
    for b in (3, 4, 5):
        for stock in (2, 3, 4):
            for g in (0, 1):
                fachwerk(f"fw{b}{stock}{g}", b, stock, g, b * 100 + stock * 10 + g)
        markise(f"markise{b}", b)
    kathedrale(); bibliothek(); halle("rathaus", 8, True, 5); halle("gildenhaus", 6, False, 6); stadttor()
    kleinbauten(); moebel(); verstecke(); burgstadt(); gebirge(); lexi()
    mat = bpy.data.materials.new("Hell")
    mat.use_nodes = True
    baum = mat.node_tree
    bsdf = baum.nodes.get("Principled BSDF")
    farbe = baum.nodes.new("ShaderNodeVertexColor")
    farbe.layer_name = "Farbe"
    baum.links.new(farbe.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 1.0
    for teile in MODELLE.values():
        for o in teile:
            o.data.materials.append(mat)


def uebersicht(namen, datei, abstand, breit=2400, hoch=1300, je_zeile=9):
    szene = bpy.context.scene
    kopien = []
    for teile in MODELLE.values():      # die Urbilder stehen alle im Ursprung: für das Bild ausblenden
        for o in teile:
            o.hide_render = True
    for i, n in enumerate(namen):
        for o in MODELLE[n]:
            k = o.copy()
            k.hide_render = False
            k.location = ((i % je_zeile) * abstand, -(i // je_zeile) * abstand * 1.15, 0)
            szene.collection.objects.link(k)
            kopien.append(k)
    zeilen = (len(namen) - 1) // je_zeile + 1
    spalten = min(len(namen), je_zeile)
    kd = bpy.data.cameras.new("Kamera")
    kd.type = "ORTHO"
    kd.ortho_scale = max(spalten * abstand * 1.08, zeilen * abstand * 1.9)
    kam = bpy.data.objects.new("Kamera", kd)
    mitte = Vector(((spalten - 1) * abstand / 2, -(zeilen - 1) * abstand * 1.15 / 2, abstand * 0.35))
    kam.rotation_euler = (math.radians(58), 0, math.radians(20))
    kam.location = mitte + kam.rotation_euler.to_matrix() @ Vector((0, 0, 60))
    szene.collection.objects.link(kam)
    szene.camera = kam
    szene.render.engine = "BLENDER_WORKBENCH"
    szene.display.shading.light = "STUDIO"
    szene.display.shading.color_type = "VERTEX"
    szene.display.shading.show_shadows = True
    szene.display.shading.show_cavity = True
    szene.render.resolution_x, szene.render.resolution_y = breit, hoch
    szene.render.filepath = datei
    bpy.ops.render.render(write_still=True)
    for k in kopien + [kam]:
        bpy.data.objects.remove(k)
    for teile in MODELLE.values():
        for o in teile:
            o.hide_render = False


if __name__ == "__main__":
    alles()
    os.makedirs(ZIEL, exist_ok=True)
    if BILD:
        os.makedirs(BILD, exist_ok=True)
        n = list(MODELLE)
        uebersicht([x for x in n if x[:2] != "fw" and x[:2] != "m_" and x not in ("kathedrale", "bibliothek", "rathaus", "gildenhaus", "stadttor") and not x.startswith("markise")
                    and x not in VERSTECKE and x not in BURGSTADT and x not in GEBIRGE],
                   os.path.join(os.path.abspath(BILD), "klein.png"), 4.6)
        uebersicht([x for x in n if x[:2] == "fw" or x.startswith("markise")], os.path.join(os.path.abspath(BILD), "haeuser.png"), 6.2, je_zeile=7)
        uebersicht(["kathedrale", "bibliothek", "rathaus", "gildenhaus", "stadttor"], os.path.join(os.path.abspath(BILD), "gross.png"), 12.5, je_zeile=5)
        uebersicht(VERSTECKE, os.path.join(os.path.abspath(BILD), "verstecke.png"), 5.4, je_zeile=5, hoch=1700)
        uebersicht(["burg"], os.path.join(os.path.abspath(BILD), "burg.png"), 13.0, je_zeile=1, breit=2000, hoch=1500)
        uebersicht([x for x in BURGSTADT if x != "burg"], os.path.join(os.path.abspath(BILD), "burgstadt.png"), 3.6, je_zeile=7, hoch=900)
        uebersicht(GEBIRGE, os.path.join(os.path.abspath(BILD), "gebirge.png"), 5.4, je_zeile=6, hoch=1300)
        uebersicht([x for x in n if x[:2] == "m_"], os.path.join(os.path.abspath(BILD), "moebel.png"), 3.4, je_zeile=10, hoch=900)
    for o in bpy.context.scene.collection.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ZIEL, "bestiarium.glb"), export_format="GLB", export_apply=True, export_yup=True,
                              export_vertex_color="ACTIVE", export_materials="EXPORT",
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
    dreiecke = {}
    for name, teile in MODELLE.items():
        n = 0
        for o in teile:
            o.data.calc_loop_triangles()
            n += len(o.data.loop_triangles)
        dreiecke[name] = n
    print("BESTIARIUM", len(MODELLE), "Modelle,", sum(dreiecke.values()), "Dreiecke", dreiecke)
