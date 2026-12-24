"""Gemeinsames: Kamera-Geometrie, Netz-Bausteine, Materialien (laeuft in Blenders Python)."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Vector

# Welt in Metern, Z nach oben. K = Punkt auf dem Heldenblatt, C = Kamera.
K = np.array((0.0, 0.0, 2.35))
C = np.array((0.0, -13.2, 1.30))
D = float(np.linalg.norm(K - C))
F = (K - C) / D                       # Blickachse
R = np.array((1.0, 0.0, 0.0))         # rechts im Bild
U = np.cross(R, F)                    # oben im Bild
SENSOR = 36.0
BLENDE_MM = 70.0                      # gleiche Oeffnung fuer alle Aufnahmen

SONNE_AZ, SONNE_EL = math.radians(-4.6), math.radians(11.5)
SONNE = np.array((math.sin(SONNE_AZ) * math.cos(SONNE_EL),
                  math.cos(SONNE_AZ) * math.cos(SONNE_EL), math.sin(SONNE_EL)))

# Aufnahmen: Bildbreite bei K; Mitten (x rechts, y unten) nur fuer die drei Stationen
BREITEN = [12.0, 4.41, 1.62, 0.6, 0.22, 0.08]
STATIONEN = {12.0: (0.30, 0.04), 0.6: (0.045, -0.035), 0.08: (-0.0012, -0.0012)}


def mitte(b):
    """c(b) = A + (B - A) * (A.b - b) / (A.b - B.b) zwischen den Stationen."""
    st = sorted(STATIONEN, reverse=True)
    i = 0
    while i < len(st) - 2 and b < st[i + 1]:
        i += 1
    a, z = st[i], st[i + 1]
    t = (a - b) / (a - z)
    A, B = STATIONEN[a], STATIONEN[z]
    return (A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t)


def welt(X, Y, Z=0.0):
    """Bildkoordinaten in der K-Ebene (X rechts, Y oben, Z Tiefe) -> Weltpunkt(e)."""
    X, Y, Z = np.broadcast_arrays(np.asarray(X, float), np.asarray(Y, float), np.asarray(Z, float))
    m = (D + Z) / D
    return C + (D + Z)[..., None] * F + (X * m)[..., None] * R + (Y * m)[..., None] * U


def bild(P):
    """Weltpunkt(e) -> (X rechts, Y oben, Z Tiefe) in der K-Ebene."""
    v = np.asarray(P, float) - C
    tief = v @ F
    t = D / tief
    return np.stack((v @ R * t, v @ U * t, tief - D), axis=-1)


def kamera(b):
    cam = bpy.data.cameras.new("kamera")
    ob = bpy.data.objects.new("kamera", cam)
    bpy.context.scene.collection.objects.link(ob)
    M = Matrix(((R[0], U[0], -F[0], C[0]), (R[1], U[1], -F[1], C[1]),
                (R[2], U[2], -F[2], C[2]), (0, 0, 0, 1)))
    ob.matrix_world = M
    cam.sensor_width = SENSOR
    cam.sensor_fit = "HORIZONTAL"
    cam.clip_start, cam.clip_end = 0.5, 6000.0
    cam.dof.use_dof = True
    cam.dof.focus_distance = D
    stelle(cam, b)
    bpy.context.scene.camera = ob
    return ob


def stelle(cam, b):
    x, y = mitte(b)
    cam.lens = SENSOR * D / b
    cam.shift_x = x / b
    cam.shift_y = -y / b
    cam.dof.aperture_fstop = cam.lens / BLENDE_MM


# ---------------------------------------------------------------- Netze

def netz(name, verts, faces, mats=(), mat_idx=None, attr=None, uv=None, glatt=True):
    """Netz aus Feldern; attr = {name: je Ecke ein float}, uv = je Ecke (u, v)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts, float).tolist(), [], faces)
    for m in mats:
        me.materials.append(m)
    if mat_idx is not None:
        me.polygons.foreach_set("material_index", np.asarray(mat_idx, np.int32))
    if glatt:
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    for n, werte in (attr or {}).items():
        a = me.attributes.new(n, "FLOAT", "POINT")
        a.data.foreach_set("value", np.asarray(werte, np.float32))
    if uv is not None:
        ecken = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get("vertex_index", ecken)
        lage = me.uv_layers.new(name="uv")
        lage.data.foreach_set("uv", np.asarray(uv, np.float32)[ecken].ravel())
    me.update()
    return me


def objekt(name, me, sammlung=None):
    ob = bpy.data.objects.new(name, me)
    (sammlung or bpy.context.scene.collection).objects.link(ob)
    return ob


class Bau:
    """Sammelt viele Teile in ein Netz."""

    def __init__(self):
        self.v, self.f, self.m, self.a = [], [], [], []
        self.lage = []
        self.n = 0

    def dazu(self, verts, faces, mat=0, var=0.0, lage=None):
        """lage = je Ecke (laengs, quer) im Blatt, fuer die Aderzeichnung"""
        verts = np.asarray(verts, float)
        self.v.append(verts)
        self.f.extend([[i + self.n for i in f] for f in faces])
        self.m.extend([mat] * len(faces))
        self.a.append(np.broadcast_to(var, len(verts)).astype(np.float32))
        self.lage.append(np.zeros((len(verts), 2)) if lage is None else lage)
        self.n += len(verts)

    def netz(self, name, mats, glatt=True):
        lage = np.concatenate(self.lage)
        return netz(name, np.concatenate(self.v), self.f, mats, self.m,
                    {"var": np.concatenate(self.a), "laengs": lage[:, 0], "quer": lage[:, 1]}, glatt=glatt)


def norm(v):
    return v / (np.linalg.norm(v) + 1e-12)


def bezier(p0, p1, p2, p3, n):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = map(np.asarray, (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3


def rohr(punkte, radien, seiten=8, kappe=True):
    """Roehre entlang eines Linienzugs."""
    p = np.asarray(punkte, float)
    n = len(p)
    rad = np.broadcast_to(radien, n)
    tang = np.gradient(p, axis=0)
    tang /= np.linalg.norm(tang, axis=1)[:, None] + 1e-12
    ref = np.array((0.0, 0.0, 1.0)) if abs(tang[0][2]) < 0.9 else np.array((1.0, 0.0, 0.0))
    a = norm(np.cross(tang[0], ref))
    ringe = []
    w = np.linspace(0, 2 * math.pi, seiten, endpoint=False)
    for i in range(n):
        a = norm(a - tang[i] * (a @ tang[i]))
        b = np.cross(tang[i], a)
        ringe.append(p[i] + rad[i] * (np.cos(w)[:, None] * a + np.sin(w)[:, None] * b))
    v = np.concatenate(ringe)
    f = []
    for i in range(n - 1):
        for j in range(seiten):
            k = (j + 1) % seiten
            f.append([i * seiten + j, i * seiten + k, (i + 1) * seiten + k, (i + 1) * seiten + j])
    if kappe:
        f.append([(n - 1) * seiten + j for j in range(seiten)])
    return v, f


def streuen(name, proto, orte, drehungen, groessen):
    """Instanzen ueber Geometry Nodes: proto (Objekt) an jedem Ort."""
    orte = np.asarray(orte, np.float32)
    if len(orte) == 0:
        return None
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(orte))
    me.vertices.foreach_set("co", orte.ravel())
    a = me.attributes.new("dreh", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", np.asarray(drehungen, np.float32).ravel())
    g = np.asarray(groessen, np.float32)
    if g.ndim == 1:
        g = np.repeat(g[:, None], 3, axis=1)
    a = me.attributes.new("mass", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", g.ravel())
    ob = objekt(name, me)
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = ng.nodes, ng.links
    ein, aus = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    iop = N.new("GeometryNodeInstanceOnPoints")
    info = N.new("GeometryNodeObjectInfo")
    info.inputs[0].default_value = proto
    L.new(ein.outputs[0], iop.inputs["Points"])
    L.new(info.outputs["Geometry"], iop.inputs["Instance"])
    for attr, ziel in (("dreh", "Rotation"), ("mass", "Scale")):
        na = N.new("GeometryNodeInputNamedAttribute")
        na.data_type = "FLOAT_VECTOR"
        na.inputs[0].default_value = attr
        L.new(na.outputs[0], iop.inputs[ziel])
    L.new(iop.outputs[0], aus.inputs[0])
    ob.modifiers.new("g", "NODES").node_group = ng
    return ob


def vorbild(name, me):
    """Objekt, das nur als Instanz-Vorlage dient (nicht in der Szene)."""
    return bpy.data.objects.new(name, me)


def euler(matrix3):
    return Matrix([list(map(float, z)) for z in matrix3]).to_euler()


# ---------------------------------------------------------------- Materialien

class Knoten:
    """Kurzschreibweise fuer Shader-Knoten."""

    def __init__(self, mat_oder_welt):
        mat_oder_welt.use_nodes = True
        self.t = mat_oder_welt.node_tree
        self.t.nodes.clear()

    def __call__(self, art, ein=None, **eig):
        k = self.t.nodes.new(art)
        for n, w in eig.items():
            setattr(k, n, w)
        for i, w in (ein or {}).items():
            if isinstance(w, bpy.types.NodeSocket):
                self.t.links.new(w, k.inputs[i])
            else:
                k.inputs[i].default_value = w
        return k

    def mathe(self, op, a, b=None, clamp=False):
        ein = {0: a} if b is None else {0: a, 1: b}
        return self("ShaderNodeMath", ein, operation=op, use_clamp=clamp).outputs[0]

    def misch(self, a, b, f, art="MIX"):
        k = self("ShaderNodeMix", data_type="RGBA", blend_type=art)
        for i, w in ((0, f), (6, a), (7, b)):
            if isinstance(w, bpy.types.NodeSocket):
                self.t.links.new(w, k.inputs[i])
            else:
                k.inputs[i].default_value = (*w, 1) if i else w
        return k.outputs[2]

    def rampe(self, x, stellen):
        k = self("ShaderNodeValToRGB", {0: x})
        el = k.color_ramp.elements
        while len(el) < len(stellen):
            el.new(0.5)
        for e, (p, c) in zip(el, stellen):
            e.position, e.color = p, (*c, 1)
        return k.outputs[0]

    def rauschen(self, vektor, mass, detail=3.0):
        ein = {"Scale": mass, "Detail": detail}
        if vektor is not None:
            ein["Vector"] = vektor
        return self("ShaderNodeTexNoise", ein).outputs[0]

    def summe(self, a, b):
        return self("ShaderNodeAddShader", {0: a, 1: b}).outputs[0]

    def blende(self, a, b, f):
        return self("ShaderNodeMixShader", {0: f, 1: a, 2: b}).outputs[0]


def rgb(c):
    return (*c, 1.0)


def dunst(n, schatten):
    """Luftperspektive ohne Volumen: mit der Entfernung in Dunstfarbe ueberblenden (nur Kamerastrahl)."""
    dist = n("ShaderNodeCameraData").outputs["View Distance"]
    weg = n.mathe("MAXIMUM", n.mathe("SUBTRACT", dist, 17.0), 0.0)
    f = n.mathe("SUBTRACT", 1.0, n.mathe("EXPONENT", n.mathe("MULTIPLY", weg, -1 / 420.0)))
    f = n.mathe("MULTIPLY", f, 0.93)
    f = n.mathe("MULTIPLY", f, n("ShaderNodeLightPath").outputs["Is Camera Ray"])
    blick = n("ShaderNodeNewGeometry").outputs["Incoming"]
    cos = n("ShaderNodeVectorMath", {0: blick, 1: tuple(-SONNE)}, operation="DOT_PRODUCT").outputs["Value"]
    nah = n.mathe("POWER", n.mathe("MAXIMUM", cos, 0.0), 22.0)
    farbe = n.misch((0.30, 0.44, 0.62), (1.35, 0.78, 0.30), nah)
    em = n("ShaderNodeEmission", {0: farbe, 1: 1.0}).outputs[0]
    return n.blende(schatten, em, f)


def material(name, bauen, mit_dunst=True):
    """bauen(n) liefert den Shader-Ausgang."""
    m = bpy.data.materials.new(name)
    n = Knoten(m)
    s = bauen(n)
    if mit_dunst:
        s = dunst(n, s)
    n("ShaderNodeOutputMaterial", {0: s})
    m.cycles.emission_sampling = "NONE"
    return m


def baumschatten(n):
    """langer, weicher Schatten vom Stamm zur Kamera: 0.3 innen, 1 ausserhalb"""
    pos = n("ShaderNodeNewGeometry").outputs["Position"]
    teile = n("ShaderNodeSeparateXYZ", {0: pos}).outputs
    x, y = teile["X"], teile["Y"]
    qx = n.mathe("MULTIPLY", n.mathe("ADD", x, n.mathe("SUBTRACT", n.mathe("MULTIPLY", y, 0.08), 2.85)), 1 / 2.5)
    qy = n.mathe("MULTIPLY", n.mathe("ADD", y, 1.8), 1 / 4.8)
    rho = n.mathe("SQRT", n.mathe("ADD", n.mathe("POWER", n.mathe("ABSOLUTE", qx), 2.0), n.mathe("POWER", n.mathe("ABSOLUTE", qy), 2.0)))
    flecken = n.mathe("MULTIPLY", n.mathe("SUBTRACT", n.rauschen(pos, 1.6, 2.0), 0.5), 1.1)
    rho = n.mathe("ADD", rho, flecken)
    return n.rampe(rho, [(0.65, (0.30, 0.40, 0.55)), (1.12, (1, 1, 1))])


def laub(name, auflicht, durch_a, durch_b, glimmen=0.10, glanz=0.05, mit_dunst=True, schatten=False):
    """Duennes Blattgewebe: Auflicht, kraeftiges Durchlicht, etwas Eigenleuchten, schwacher Glanz."""
    def bauen(n):
        zufall = n("ShaderNodeObjectInfo").outputs["Random"]
        var = n("ShaderNodeAttribute", attribute_name="var").outputs["Fac"]
        mix = n.mathe("FRACT", n.mathe("ADD", zufall, var))
        durch = n.misch(durch_a, durch_b, mix)
        auf = n.misch(auflicht, tuple(1.6 * c for c in auflicht), n.mathe("FRACT", n.mathe("MULTIPLY", mix, 7.3)))
        if schatten:
            s = baumschatten(n)
            durch, auf = n.misch(durch, s, 1.0, "MULTIPLY"), n.misch(auf, s, 1.0, "MULTIPLY")
        d = n("ShaderNodeBsdfDiffuse", {0: auf}).outputs[0]
        t = n("ShaderNodeBsdfTranslucent", {0: durch}).outputs[0]
        hell = n.mathe("MULTIPLY", n.mathe("POWER", n.mathe("FRACT", n.mathe("MULTIPLY", mix, 3.7)), 2.0), glimmen * 2.5)
        em = n("ShaderNodeEmission", {0: durch, 1: n.mathe("ADD", hell, glimmen * 0.25)}).outputs[0]
        s = n.summe(n.summe(d, t), em)
        g = n("ShaderNodeBsdfGlossy", {0: rgb((0.9, 0.95, 0.8)), "Roughness": 0.38}).outputs[0]
        return n.blende(s, g, glanz)
    return material(name, bauen, mit_dunst)


def matt(name, farbe_a, farbe_b, mass, mit_dunst=True, rauh=0.9, relief=0.0, koord="Position"):
    def bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        r = n.rauschen(pos, mass, 5.0)
        farbe = n.rampe(r, [(0.35, farbe_a), (0.65, farbe_b)])
        b = n("ShaderNodeBsdfPrincipled", {"Base Color": farbe, "Roughness": rauh})
        if relief:
            h = n.rauschen(pos, mass * 7, 4.0)
            bump = n("ShaderNodeBump", {"Height": h, "Strength": 1.0, "Distance": relief})
            n.t.links.new(bump.outputs[0], b.inputs["Normal"])
        return b.outputs[0]
    return material(name, bauen, mit_dunst)


def leuchten(name, farbe, staerke, mit_dunst=False):
    return material(name, lambda n: n("ShaderNodeEmission", {0: rgb(farbe), 1: staerke}).outputs[0], mit_dunst)
