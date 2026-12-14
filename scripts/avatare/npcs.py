"""
Dorfleute und andere Nebenfiguren (NPCs): vierzehn Berufe je männlich/weiblich im selben Chibi-Anime-Stil wie die Spielerfiguren,
aber mit eigenen Frisuren (spitz, Seitenschwung, Bob, Zwillingszöpfe, Pferdeschwanz, Dutts, Seitenzopf, wuschelig),
Kopfschmuck (Kopfhörer, Brille, Schutzbrille, Helm mit Lampe, Strohhut, Mützen, Kochmütze, Diadem, Geweih)
und Ausrüstung je Beruf (Speer, Rucksack, Hammer, Buch, Bogen, Laute, Korb, Spitzhacke, Angel, Mistgabel, Laterne ...).

Aufruf wie bei den anderen Avataren: baue.py -- <zielordner> npc_<beruf>_<m|w>
Die Bewegung (idle) schreibt rigge_npc() selbst: ohne die Universal Animation Library, nur ein ruhiges Atmen und Kopfwiegen.
Namen der Einzelteile bestimmen, woran sie hängen: halt_* in der Hand (links/rechts nach Lage), rumpf_* am Oberkörper, kopf_* am Kopf.
"""
import bpy, bmesh, math
from mathutils import Vector, Quaternion
from basis import (Blob, blob_mesh, material, kugel, kegel, stab, bogen, wurzel, verlinken, auf_kopf, misch, stufe)
from menschen import KOPF, KR, HAND, koerper, haare, figur, ring, stab_in_hand
from rig import skelett, binden, clip

V = Vector

# ---------- Bausteine ----------
def quader(name, mitte, groesse, mat, drehung=(0, 0, 0), eltern=None, rund=0.012):
    """Kantiger Kasten (Buch, Hammerkopf, Schild), leicht abgerundet"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    obj = verlinken(bpy.data.objects.new(name, me), eltern)
    obj.location, obj.scale, obj.rotation_euler = mitte, groesse, drehung
    me.materials.append(mat)
    mod = obj.modifiers.new("kante", "BEVEL")
    mod.width, mod.segments = rund, 2
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return obj

def tuch(name, x0, x1, z0, z1, y, mat, eltern, ausstellen=0.1, kurve=0.1, dicke=0.016, nx=8, nz=8):
    """Gebogene Fläche hinter dem Rücken (Umhang): unten nach hinten ausgestellt, seitlich nach vorn gebogen"""
    bm = bmesh.new()
    gitter = []
    for j in range(nz + 1):
        t = j / nz
        zeile = []
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            zeile.append(bm.verts.new((x0 + (x1 - x0) * (u + 1) / 2, y + (1 - t) * ausstellen - kurve * u * u, z1 - (z1 - z0) * t)))
        gitter.append(zeile)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((gitter[j][i], gitter[j][i + 1], gitter[j + 1][i + 1], gitter[j + 1][i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    obj = verlinken(bpy.data.objects.new(name, me), eltern)
    me.materials.append(mat)
    mod = obj.modifiers.new("dicke", "SOLIDIFY")
    mod.thickness = dicke
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return obj

def bogen_punkte(mitte, r, a0, a1, n=14, ebene="xz", tiefe=0.0):
    pts = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        if ebene == "xz":
            pts.append(tuple(mitte + V((r * math.sin(a), tiefe, r * math.cos(a)))))
        else:
            pts.append(tuple(mitte + V((r * math.cos(a), r * math.sin(a), tiefe))))
    return pts

# ---------- Frisuren ----------
def frisur(root, farbe, stil, unter_hut=False, akzent=0xff6fae, seite=-1):
    """Neue Frisuren: spitz, schwung, bob, zwilling, pferd, dutts, seitenzopf, wuschel – dazu lang/kurz aus menschen.haare"""
    mat = material("Haar", farbe, rau=0.45)
    K = KOPF
    h = Blob()
    flach = 0.86 if unter_hut else 1.0
    h.ellipse(K + V((0, 0.05, 0.04)), KR * 1.06, (1, 1, flach))
    h.kugel(K + V((0, 0.1, -0.08)), KR * 0.95)

    def fransen(n=5, breite=0.17, z=0.17, laenge=1.2, schraeg=0.0):
        for i in range(n):
            x = -breite + 2 * breite * i / (n - 1)
            h.ellipse(K + V((x, -0.2, z - abs(x) * 0.3)), 0.085, (1.0, 0.6, laenge),
                      Quaternion((0, 1, 0), x * 1.5 + schraeg))

    def strang(s, tief=-0.3, vor=-0.08, r=0.07):
        h.kette([K + V((s * 0.26, -0.06, -0.04)), K + V((s * 0.25, vor, tief))], [r, r * 0.8])

    zapfen = []   # (gier, nick, länge, Zusatzrichtung)
    schmuck = []  # (Name, Ort, r, Farbe)
    if stil == "spitz":
        fransen(5, laenge=0.9)
        for g, n_, l, d in ((0.4, 1.2, 0.22, (0.3, 1.5, -0.6)), (-0.6, 1.1, 0.2, (-0.3, 1.4, -0.5)), (1.6, 1.0, 0.2, (0.5, 1.2, -0.3)), (-1.7, 1.0, 0.2, (-0.5, 1.2, -0.3)),
                            (2.5, 0.8, 0.23, (0.2, 1.1, -0.1)), (-2.6, 0.75, 0.22, (-0.2, 1.1, -0.1)), (3.14, 0.6, 0.25, (0, 1.0, -0.2))):
            zapfen.append((g, n_, l, V(d)))
        for g, l in ((-0.6, 0.2), (-0.2, 0.27), (0.2, 0.27), (0.6, 0.2)):   # Stirnsträhnen: nach vorn unten über die Stirn
            zapfen.append((g, 0.62, l, V((g * 0.7, -0.4, -1.0))))
        strang(-1, -0.18); strang(1, -0.18)
    elif stil == "schwung":
        for p, r in ((V((-0.12, -0.12, 0.28)), 0.12), (V((0.08, -0.2, 0.2)), 0.12), (V((0.22, -0.2, 0.06)), 0.1), (V((0.28, -0.12, -0.12)), 0.07)):
            h.kugel(K + p, r)
        h.kette([K + V((0.26, -0.1, -0.02)), K + V((0.27, -0.14, -0.28))], [0.075, 0.05])
        fransen(3, 0.1, laenge=0.9)
        strang(-1, -0.12, r=0.06)
        for g, l in ((0.5, 0.2), (0.75, 0.2)):
            zapfen.append((g, 0.1, l, V((0.7, -0.4, -0.6))))
    elif stil == "bob":
        for s in (-1, 1):
            h.ellipse(K + V((s * 0.25, 0.04, -0.13)), 0.14, (0.55, 1.1, 1.2))
            h.ellipse(K + V((s * 0.24, -0.12, -0.2)), 0.1, (0.45, 0.7, 1.5))
        h.ellipse(K + V((0, 0.2, -0.14)), 0.2, (1.2, 0.7, 1.15))
        fransen(5, laenge=1.0, z=0.15)
    elif stil == "zwilling":
        fransen(5, laenge=1.05)
        for s in (-1, 1):
            h.kette([K + V((s * 0.27, 0.1, 0.18)), K + V((s * 0.4, 0.14, 0.0)), K + V((s * 0.46, 0.1, -0.3)), K + V((s * 0.45, 0.06, -0.56))], [0.09, 0.085, 0.075, 0.04])
            schmuck.append((f"kopf_band{s}", K + V((s * 0.27, 0.08, 0.2)), 0.05, akzent))
    elif stil == "pferd":
        fransen(5, laenge=1.0)
        h.kette([K + V((0, 0.27, 0.22)), K + V((0, 0.42, 0.12)), K + V((0, 0.5, -0.14)), K + V((0, 0.46, -0.42))], [0.1, 0.1, 0.09, 0.05])
        strang(-1, -0.2); strang(1, -0.2)
        schmuck.append(("kopf_band", K + V((0, 0.27, 0.22)), 0.055, akzent))
    elif stil == "dutts":
        fransen(5, laenge=1.0)
        for s in (-1, 1):
            ort = K + V((s * 0.27, 0.17, 0.08)) if unter_hut else K + V((s * 0.2, 0.1, 0.35))
            h.kugel(ort, 0.11)
            schmuck.append((f"kopf_band{s}", ort + V((s * -0.04, -0.03, -0.07)), 0.04, akzent))
        strang(-1, -0.22); strang(1, -0.22)
    elif stil == "seitenzopf":
        fransen(5, laenge=1.0, schraeg=0.1)
        s = seite
        pts = [K + V((s * 0.27, -0.03, -0.05)), K + V((s * 0.3, -0.12, -0.2)), K + V((s * 0.28, -0.18, -0.36)), K + V((s * 0.26, -0.2, -0.5)), K + V((s * 0.25, -0.2, -0.62))]
        for p, r in zip(pts, (0.085, 0.08, 0.07, 0.06, 0.04)):
            h.kugel(p, r)
        schmuck.append(("kopf_zopfband", pts[-1] + V((0, 0, 0.02)), 0.05, akzent))
        strang(-s, -0.2)
    elif stil == "wuschel":
        fransen(5, laenge=1.1, schraeg=0.15)
        for g, n_, l, d in ((0.7, 1.15, 0.2, (0.3, 1.4, -0.5)), (-0.9, 1.05, 0.19, (-0.3, 1.3, -0.4)), (1.9, 0.85, 0.19, (0.2, 1.1, -0.2)),
                            (-2.0, 0.9, 0.2, (-0.3, 1.1, -0.2)), (3.0, 0.7, 0.22, (0, 1.0, 0.0)), (-2.9, 0.5, 0.18, (-0.2, 0.9, -0.1))):
            zapfen.append((g, n_, l, V(d)))
        strang(-1, -0.16); strang(1, -0.2)
    else:
        raise ValueError(stil)
    blob_mesh("haare", h, mat=mat, glatt=8, ziel_flaechen=5500, eltern=root)
    mitte = K + V((0, 0.04, 0.05))
    if unter_hut:   # unter Hut/Helm nur Spitzen an Seiten und Hinterkopf, nichts sticht oben durch
        zapfen = [z for z in zapfen if abs(z[0]) > 1.4 and z[1] <= 0.65]
    for k, (g, n_, l, zus) in enumerate(zapfen):
        p, n = auf_kopf(mitte, KR * 1.0, g, n_)
        kegel(f"zapfen{k}", p, 0.075, l, n + zus, mat, segmente=8, stufe_=1, eltern=root)
    for name, ort, r, f in schmuck:
        kugel(name, ort, r, material("Band", f, rau=0.4), eltern=root)

def haar(root, farbe, stil, form, unter_hut=False, akzent=0xff6fae, seite=-1):
    """Alte Stile aus menschen.haare, neue aus frisur()"""
    if stil in ("kurz", "lang", "zopf", "dutt"):
        haare(root, farbe, stil, unter_hut=unter_hut, pony=0 if unter_hut else 4, maennlich=(form == "m" and stil == "lang"))
    else:
        frisur(root, farbe, stil, unter_hut, akzent, seite)

# ---------- Kopfschmuck ----------
def brille(root, farbe=0x2b2b3a, r=0.082, sonne=False):
    gl = material("Brille", farbe, rau=0.3, metall=0.4)
    for s in (-1, 1):
        p, n = auf_kopf(KOPF, KR * 1.012 + 0.006, s * 0.35, -0.03, tief=1.0)
        ring(f"kopf_brille{s}", p, r, 0.0085, gl, drehung=(math.pi / 2, 0, s * 0.35), eltern=root)
        stab(f"kopf_buegel{s}", p + V((s * r, 0.0, 0.0)), V((s * 0.31, 0.0, KOPF.z + 0.0)), 0.007, gl, eltern=root)
    stab("kopf_steg", V((-0.03, -0.3, KOPF.z)), V((0.03, -0.3, KOPF.z)), 0.008, gl, eltern=root)

def kopfhoerer(root, farbe=0x24d6c9, band=0x23232f):
    k = material("Hoerer", band, rau=0.4)
    bogen("kopf_hoererbuegel", bogen_punkte(KOPF + V((0, 0.03, 0)), 0.345, -1.5, 1.5), 0.02, k, eltern=root)
    for s in (-1, 1):
        kugel(f"kopf_muschel{s}", KOPF + V((s * 0.335, 0.03, -0.02)), 0.1, k, groesse=(0.55, 1, 1), eltern=root)
        kugel(f"kopf_muschelglanz{s}", KOPF + V((s * 0.375, 0.03, -0.02)), 0.07, material("Neon", farbe, rau=0.2, leucht=2.2), groesse=(0.25, 1, 1), eltern=root)

def schutzbrille(root, rahmen=0x5a3a22, glas=0x7fe3ff):
    m = material("Leder", rahmen, rau=0.6)
    ring("kopf_riemen", KOPF + V((0, 0.04, 0.19)), KR * 1.05, 0.02, m, eltern=root)
    for s in (-1, 1):
        ring(f"kopf_gogglerand{s}", KOPF + V((s * 0.115, -0.255, 0.3)), 0.075, 0.016, material("Metall", 0xb08d57, rau=0.3, metall=0.7), drehung=(1.2, 0, s * 0.2), eltern=root)
        kugel(f"kopf_gogglerglas{s}", KOPF + V((s * 0.115, -0.26, 0.295)), 0.068, material("Glas", glas, rau=0.1, metall=0.3, leucht=0.5), groesse=(1, 0.2, 1), drehung=Quaternion((1, 0, 0), 1.2 - math.pi / 2 * 0), eltern=root)

def kappe(root, farbe, schirm=None, hoehe=0.9, name="kopf_kappe"):
    """Mütze/Kappe, eng am Kopf"""
    m = material("Hut", farbe, rau=0.7)
    kugel(name, KOPF + V((0, 0.04, 0.07)), KR * 1.1, m, groesse=(1, 1, hoehe), segmente=32, eltern=root)
    if schirm:
        kugel(name + "_schirm", KOPF + V((0, -0.3, 0.1)), 0.17, material("Schirm", schirm, rau=0.6), groesse=(1.05, 1, 0.12), eltern=root)

def strohhut(root, farbe=0xe9c46a, band=0xc1440e, kuppel=0.5):
    m = material("Stroh", farbe, rau=0.9)
    kugel("kopf_krempe", KOPF + V((0, 0.02, 0.17)), 0.52, m, groesse=(1, 1, 0.07), segmente=40, eltern=root)
    kugel("kopf_kuppel", KOPF + V((0, 0.03, 0.14)), 0.3, m, groesse=(1, 1, kuppel * 1.1), segmente=32, eltern=root)
    ring("kopf_hutband", KOPF + V((0, 0.03, 0.22)), 0.28, 0.025, material("Band", band, rau=0.6), eltern=root)

def helm_lampe(root, farbe=0xffd23f):
    m = material("Helm", farbe, rau=0.35, metall=0.2)
    kugel("kopf_helm", KOPF + V((0, 0.04, 0.07)), KR * 1.14, m, groesse=(1, 1, 0.9), segmente=32, eltern=root)
    kugel("kopf_helmrand", KOPF + V((0, 0.04, 0.07)), KR * 1.18, material("Helmrand", 0x3a3f4f, rau=0.4), groesse=(1, 1, 0.1), segmente=32, eltern=root)
    stab("kopf_helmkamm", KOPF + V((0, -0.2, 0.33)), KOPF + V((0, 0.2, 0.34)), 0.03, material("Helmrand", 0x3a3f4f, rau=0.4), eltern=root)
    kugel("kopf_lampe", KOPF + V((0, -0.29, 0.24)), 0.07, material("Lampenfassung", 0x3a3f4f, rau=0.3), groesse=(1, 0.7, 1), eltern=root)
    kugel("kopf_licht", KOPF + V((0, -0.34, 0.24)), 0.05, material("Licht", 0xfff4c2, leucht=6.0), groesse=(1, 0.5, 1), eltern=root)

def kochmuetze(root):
    m = material("Muetze", 0xfdfcf8, rau=0.8)
    stab("kopf_kochband", KOPF + V((0, 0.03, 0.26)), KOPF + V((0, 0.03, 0.36)), 0.29, m, eltern=root)
    for k, (x, y, z, r) in enumerate(((0, 0, 0.5, 0.26), (-0.14, 0.0, 0.46, 0.17), (0.14, 0.0, 0.46, 0.17), (0, 0.1, 0.46, 0.17), (0, -0.1, 0.46, 0.17))):
        kugel(f"kopf_koch{k}", KOPF + V((x, 0.03 + y, z)), r, m, groesse=(1, 1, 0.85), segmente=24, eltern=root)

def diadem(root, gold=0xf2c14e, stein=0x4de1ff):
    g = material("Gold", gold, rau=0.25, metall=0.8, leucht=0.3)
    bogen("kopf_diadem", bogen_punkte(KOPF + V((0, 0.0, 0.2)), 0.31, -1.1, 1.1, ebene="xy", tiefe=0.0), 0.015, g, eltern=root)
    kegel("kopf_zacke", KOPF + V((0, -0.3, 0.31)), 0.05, 0.12, V((0, -0.1, 1)), g, segmente=8, eltern=root)
    for s in (-1, 1):
        kegel(f"kopf_zacke{s}", KOPF + V((s * 0.14, -0.27, 0.29)), 0.035, 0.08, V((s * 0.1, -0.1, 1)), g, segmente=8, eltern=root)
    kugel("kopf_edelstein", KOPF + V((0, -0.305, 0.285)), 0.04, material("Edelstein", stein, rau=0.1, leucht=2.5), eltern=root)

def geweih(root, farbe=0xd9c3a0):
    m = material("Geweih", farbe, rau=0.7)
    for s in (-1, 1):
        fuss = KOPF + V((s * 0.18, 0.04, 0.26))
        kegel(f"kopf_geweih{s}", fuss, 0.04, 0.45, V((s * 0.5, 0.0, 1)), m, biegung=(s * 0.1, 0.0), segmente=8, spitze=0.018, stufe_=1, eltern=root)
        for k, (hoch, laenge, nach) in enumerate(((0.14, 0.2, 1.1), (0.27, 0.17, 0.5))):
            kegel(f"kopf_ast{s}{k}", fuss + V((s * (0.05 + hoch * 0.45), 0, hoch)), 0.025, laenge, V((s * nach, -0.35, 1)), m, segmente=6, spitze=0.01, stufe_=0, eltern=root)

def blume(root, ort, farbe=0xff7eb6, mitte=0xffe066, r=0.04):
    for k in range(5):
        a = k / 5 * 6.2832
        kugel(f"kopf_blatt{k}_{farbe:x}", ort + V((math.cos(a) * r * 1.1, -0.01, math.sin(a) * r * 1.1)), r * 0.8, material("Blume", farbe, rau=0.6), eltern=root)
    kugel(f"kopf_bluete{farbe:x}", ort + V((0, -0.025, 0)), r * 0.7, material("Bluetenmitte", mitte, rau=0.5), eltern=root)

# ---------- Körperschmuck ----------
def schal(root, farbe, ende=0xffffff, lang=0.3, seite=1):
    m = material("Schal", farbe, rau=0.8)
    ring("rumpf_schal", V((0, -0.015, 0.855)), 0.135, 0.05, m, eltern=root)
    kegel("rumpf_schalende", V((seite * 0.07, -0.16, 0.83)), 0.06, lang, V((seite * 0.05, -0.1, -1)), m, segmente=10, spitze=0.045, flach=0.35, stufe_=1, eltern=root)

def rucksack(root, farbe, gross=1.0, rolle=None, tasche=None):
    m = material("Rucksack", farbe, rau=0.7)
    kugel("rumpf_rucksack", V((0, 0.24, 0.66)), 0.2 * gross, m, groesse=(1.05, 0.75, 1.15), segmente=24, eltern=root)
    if tasche:
        kugel("rumpf_ruckfach", V((0, 0.37, 0.58)), 0.1 * gross, material("Rucksackfach", tasche, rau=0.7), groesse=(1.2, 0.5, 0.9), eltern=root)
    if rolle:
        stab("rumpf_schlafrolle", V((-0.2 * gross, 0.25, 0.9 * gross + 0.02)), V((0.2 * gross, 0.25, 0.9 * gross + 0.02)), 0.07, material("Rolle", rolle, rau=0.8), eltern=root)
    for s in (-1, 1):
        stab(f"rumpf_gurt{s}", V((s * 0.1, 0.1, 0.84)), V((s * 0.115, -0.1, 0.7)), 0.018, material("Gurt", 0x2b2118, rau=0.7), eltern=root)

def umhang(root, farbe, rand=0xf2c14e, kragen=None, laenge=0.7, breite=0.22):
    m = material("Umhang", farbe, rau=0.75)
    tuch("rumpf_umhang", -breite, breite, 0.84 - laenge, 0.86, 0.17, m, root, ausstellen=0.12, kurve=0.08)
    ring("rumpf_umhangkragen", V((0, -0.01, 0.865)), 0.14, 0.032, material("Kragen", kragen if kragen is not None else farbe, rau=0.9), eltern=root)
    kugel("rumpf_spange", V((0, -0.14, 0.835)), 0.03, material("Gold", rand, rau=0.3, metall=0.8, leucht=0.3), eltern=root)

def guertel_tasche(root, farbe=0x6b4a2b, seite=1, gross=0.07):
    kugel(f"rumpf_guerteltasche{seite}", V((seite * 0.17, -0.02, 0.45)), gross, material("Leder", farbe, rau=0.6), groesse=(0.8, 0.8, 1.0), eltern=root)

def schulterriemen(root, farbe=0x5a3a22, bis=V((0.2, 0.0, 0.4))):
    stab("rumpf_riemen", V((-0.14, -0.08, 0.84)), bis, 0.016, material("Leder", farbe, rau=0.6), eltern=root)

# ---------- Gehaltenes ----------
def hand_stab(root, name, seite, mat, unten, oben, neigung=0.12):
    return stab_in_hand("halt_" + name, seite, unten, oben, mat, root, neigung=neigung)

# ---------- Berufe ----------
def beruf_vorlage(rolle, form, iris, braue):
    return figur(f"npc_{rolle}_{form}", form, iris, braue)

def waechter(form):
    w = form == "w"
    ST, TABARD, GOLD, DUNKEL = 0x5b7db1, 0xf1f5f9, 0xf2c14e, 0x232b45
    root = beruf_vorlage("waechter", form, (0x9fd0ff, 0x2b5fa6), 0x3a3f55)
    def f(co, n):
        if co.y < -0.08 and abs(co.x) < 0.07 and 0.3 < co.z < 0.8: return GOLD if abs(co.x) < 0.012 else TABARD
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x4a3220
        if co.z > 0.76 and abs(co.x) > 0.12: return 0xa0b4d8
        return None
    koerper(root, form, ST, DUNKEL, 0x14182a, faerben=f)
    haar(root, 0x9fb4e0 if w else 0xdfe6f2, "pferd" if w else "kurz", form, unter_hut=True, akzent=0xf2c14e)
    stahl = material("Stahl", 0xc7d0e0, rau=0.3, metall=0.7)
    kugel("kopf_helmkappe", KOPF + V((0, 0.05, 0.1)), KR * 1.13, stahl, groesse=(1, 1, 0.7), segmente=32, eltern=root)
    stab("kopf_visier", KOPF + V((-0.3, -0.15, 0.2)), KOPF + V((0.3, -0.15, 0.2)), 0.03, material("Stahlband", 0x7e8aa6, rau=0.3, metall=0.6), eltern=root)
    kegel("kopf_helmkamm", KOPF + V((0, -0.02, 0.35)), 0.05, 0.14, V((0, 0.4, 1)), material("Kamm", 0xd8344a, rau=0.6), segmente=8, eltern=root)
    for s in (-1, 1):
        kugel(f"rumpf_schulter{s}", V((s * 0.2, 0, 0.82)), 0.09, stahl, groesse=(1, 1, 0.7), eltern=root)
    umhang(root, 0xd8344a, GOLD, laenge=0.55, breite=0.17)
    spitze = hand_stab(root, "speer", 1, material("Holz", 0x6b3e1f), 0.5, 0.95, neigung=0.05)
    kegel("halt_speerspitze", spitze, 0.04, 0.17, V((0.05, -0.04, 1)), stahl, segmente=8, spitze=0.0, stufe_=1, eltern=root)
    kugel("halt_wimpel", spitze + V((0, 0.0, -0.12)), 0.05, material("Wimpel", 0xd8344a, rau=0.7), groesse=(1.6, 0.2, 1.0), eltern=root)
    return root

def haendler(form):
    w = form == "w"
    root = beruf_vorlage("haendler", form, (0x7ee8d0, 0x138a7a), 0x3a2410)
    def f(co, n):
        if co.z > 0.8 and abs(co.x) < 0.15: return 0xfdf1dc
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x5a3a22
        return None
    koerper(root, form, 0x14b8a6, 0x7a5a3a, 0x3a2418, faerben=f, schuh_gross=1.1)
    haar(root, 0xf2b84b if w else 0xd2691e, "zwilling" if w else "wuschel", form, akzent=0xd8344a)
    schutzbrille(root, glas=0xffd98a)
    schal(root, 0xfdf1dc, ende=0xfdf1dc, lang=0.32)
    rucksack(root, 0x8a5a2f, 1.25, rolle=0xc1440e, tasche=0x6b4a2b)
    kugel("rumpf_topf", V((0.1, 0.4, 0.5)), 0.07, material("Topf", 0x9aa3b2, rau=0.3, metall=0.7), groesse=(1, 1, 0.9), eltern=root)
    guertel_tasche(root, 0xf2c14e, 1, 0.08)
    kugel("rumpf_muenze", V((0.19, -0.06, 0.5)), 0.03, material("Gold", 0xf2c14e, rau=0.3, metall=0.8, leucht=0.4), groesse=(1, 0.3, 1), eltern=root)
    return root

def schmied(form):
    w = form == "w"
    root = beruf_vorlage("schmied", form, (0xffb36a, 0xb8470c), 0x2a1208)
    LEDER = 0x7a4a2b
    def f(co, n):
        if co.y < 0.12 and abs(co.x) < 0.15 and 0.38 < co.z < 0.8: return LEDER
        if co.z > 0.8 and abs(co.x) < 0.13: return 0x2a2a30
        return None
    koerper(root, form, 0x3a3f4f, 0x2b2b35, 0x1a1a1f, faerben=f, schuh_gross=1.2)
    haar(root, 0x7f1d1d if w else 0xc2410c, "pferd" if w else "schwung", form, akzent=0xf97316)
    ring("kopf_stirnband", KOPF + V((0, 0.03, 0.14)), KR * 1.04, 0.026, material("Band", 0xd8344a, rau=0.7), drehung=(0.12, 0, 0), eltern=root)
    schutzbrille(root, rahmen=0x3a2a1c)
    for s in (-1, 1):
        ring(f"rumpf_handschuh{s}", V((s * 0.292, -0.065, 0.54)), 0.064, 0.026, material("Leder", LEDER, rau=0.6), drehung=(0, s * 0.45, 0), eltern=root)
    spitze = hand_stab(root, "hammerstiel", 1, material("Holz", 0x6b3e1f), 0.25, 0.4, neigung=0.05)
    quader("halt_hammerkopf", spitze + V((0.02, 0, 0.0)), (0.22, 0.12, 0.12), material("Eisen", 0x6b7280, rau=0.35, metall=0.8), eltern=root)
    kugel("rumpf_zange", V((-0.17, -0.03, 0.4)), 0.05, material("Eisen", 0x6b7280, rau=0.35, metall=0.8), eltern=root)
    return root

def gelehrte(form):
    w = form == "w"
    root = beruf_vorlage("gelehrte", form, (0xd6c2ff, 0x5b3fbf), 0x2a2250)
    MANTEL, BORTE = 0x2b3a67, 0xf2c14e
    def f(co, n):
        if co.y < -0.08 and abs(co.x) < 0.02 and 0.25 < co.z < 0.85: return BORTE
        if co.z > 0.84 and abs(co.x) < 0.14: return 0xf7f3ec
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x1a2342
        return None
    koerper(root, form, MANTEL, 0x3d4560, 0x3a2418, faerben=f)
    haar(root, 0xb79cf2 if w else 0x7b8fc4, "seitenzopf" if w else "bob", form, akzent=0xf2c14e)
    brille(root, 0xc9a24b, 0.09)
    quader("halt_buch", V((0.3, -0.18, 0.5)), (0.17, 0.05, 0.22), material("Buch", 0x8a2a3a, rau=0.6), (0.2, 0.0, 0.2), eltern=root)
    quader("halt_buchseiten", V((0.3, -0.17, 0.5)), (0.15, 0.045, 0.2), material("Seiten", 0xf7efd8, rau=0.8), (0.2, 0.0, 0.2), eltern=root)
    stab("rumpf_schriftrolle", V((-0.2, 0.1, 0.4)), V((-0.2, 0.1, 0.62)), 0.032, material("Papier", 0xf1e4bf, rau=0.8), eltern=root)
    stab("rumpf_feder", V((-0.17, -0.16, 0.74)), V((-0.2, -0.15, 0.95)), 0.01, material("Feder", 0xffffff, rau=0.6), eltern=root)
    return root

def jaeger(form):
    w = form == "w"
    root = beruf_vorlage("jaeger", form, (0xb6f08a, 0x2f7a1f), 0x2a1c10)
    GRUEN = 0x3f7d5a
    def f(co, n):
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x3a2814
        if co.z > 0.8 and abs(co.x) < 0.15: return 0x8a6a3a
        if co.y < -0.1 and abs(co.x) < 0.012 and 0.5 < co.z < 0.8: return 0x2a5a40
        return None
    koerper(root, form, GRUEN, 0x4a3524, 0x2a1c10, faerben=f, schuh_gross=1.1)
    haar(root, 0x8b4a2b if w else 0x3b2a20, "pferd" if w else "wuschel", form, unter_hut=True, akzent=0x3f7d5a)
    kappe(root, 0x2f6a4a, hoehe=0.95)
    kegel("kopf_feder", KOPF + V((0.22, 0.0, 0.26)), 0.035, 0.28, V((0.5, 0.5, 1)), material("Feder", 0xd8344a, rau=0.6), biegung=(0.03, 0.0), segmente=6, flach=0.4, stufe_=1, eltern=root)
    umhang(root, 0x6b8f3a, 0xd8c18a, laenge=0.45, breite=0.19)
    mat = material("Holz", 0x6b3e1f)
    pts = [(0.0, 0.3 + 0.1 * (1 - t * t), 0.7 + 0.5 * t) for t in [i / 7 * 2 - 1 for i in range(8)]]
    bogen("rumpf_bogen", pts, 0.016, mat, eltern=root)
    stab("rumpf_bogensehne", pts[0], pts[-1], 0.004, material("Sehne", 0xf1e4bf), eltern=root)
    stab("rumpf_koecher", V((-0.12, 0.2, 0.5)), V((-0.2, 0.28, 0.98)), 0.055, material("Leder", 0x7a4a2b, rau=0.6), eltern=root)
    for k in range(3):
        kegel(f"rumpf_pfeil{k}", V((-0.2 + k * 0.025, 0.28, 0.98)), 0.012, 0.1, V((-0.2 + k * 0.1, 0, 1)), material("Pfeilfeder", 0xf1f5f9, rau=0.6), segmente=6, spitze=0.0, stufe_=0, eltern=root)
    ring("rumpf_armschutz", V((-0.292, -0.065, 0.54)), 0.064, 0.024, material("Leder", 0x7a4a2b, rau=0.6), drehung=(0, -0.45, 0), eltern=root)
    return root

def barde(form):
    w = form == "w"
    root = beruf_vorlage("barde", form, (0xffb0e0, 0xc2268a) if w else (0xa8fff0, 0x0e8f7a), 0x2a1030)
    def f(co, n):
        if abs(co.x) > 0.2 and 0.5 < co.z < 0.82: return 0xfff3e6
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x1f2230
        if co.y < -0.1 and abs(co.x) < 0.018 and 0.5 < co.z < 0.82: return 0xffe066
        return None
    koerper(root, form, 0xf2616b, 0x1f2230, 0xfdfcf8, faerben=f, schuh_gross=1.2)
    haar(root, 0xff8fc7 if w else 0x62e0c0, "zwilling" if w else "spitz", form, akzent=0x24d6c9)
    kopfhoerer(root)
    for s in (-1, 1):
        ring(f"rumpf_armband{s}", V((s * 0.292, -0.065, 0.54)), 0.064, 0.022, material("Neon", 0x24d6c9, rau=0.4, leucht=1.5), drehung=(0, s * 0.45, 0), eltern=root)
    g = wurzel("rumpf_laute")
    g.parent = root
    g.location, g.rotation_euler = (0, 0.24, 0.62), (0, -0.55, 0)
    kugel("rumpf_lautenkorpus", (0, 0, 0), 0.17, material("Laute", 0xc77b3a, rau=0.4), groesse=(1, 0.5, 1.15), eltern=g)
    kugel("rumpf_lautenloch", (0, -0.075, 0.0), 0.05, material("Loch", 0x2a1810, rau=0.8), groesse=(1, 0.2, 1), eltern=g)
    stab("rumpf_lautenhals", (0, 0, 0.1), (0, 0, 0.62), 0.025, material("Holz", 0x6b3e1f), eltern=g)
    kugel("rumpf_lautenkopf", (0, 0, 0.66), 0.045, material("Holz", 0x2a1810), groesse=(1, 0.5, 1.4), eltern=g)
    schulterriemen(root, 0xffe066, V((0.2, 0.18, 0.46)))
    return root

def heiler(form):
    w = form == "w"
    root = beruf_vorlage("heiler", form, (0xcaf5a0, 0x3f8f2a), 0x2a3a1c)
    GRUEN = 0x6fae6b
    def f(co, n):
        if co.y < 0.12 and abs(co.x) < 0.14 and 0.28 < co.z < 0.8: return 0xfdf6e3
        if 0.46 < co.z < 0.52 and abs(co.x) < 0.2: return 0x8a5a3a
        return None
    koerper(root, form, GRUEN, GRUEN, GRUEN, robe=GRUEN, faerben=f)
    haar(root, 0xe8c27a if w else 0x9ccf9c, "dutts" if w else "wuschel", form, akzent=0xff7eb6)
    if w:
        blume(root, KOPF + V((0.22, -0.2, 0.3)), 0xff7eb6)
        blume(root, KOPF + V((0.15, -0.24, 0.33)), 0xffe066, 0xff7eb6, 0.03)
    else:
        for k, (dx, dz) in enumerate(((0.9, 0.8), (1.0, 0.2))):   # zwei Blätter seitlich über dem Ohr
            kegel(f"kopf_blatt{k}", KOPF + V((0.2, -0.16, 0.2)), 0.05, 0.17, V((dx, -0.3, dz)), material("Blatt", 0x4caf50, rau=0.6), segmente=8, flach=0.4, stufe_=1, eltern=root)
    # Korb am Arm mit Kräutern
    hand = V((HAND.x, HAND.y, HAND.z))
    kugel("halt_korb", hand + V((0.02, -0.02, -0.1)), 0.11, material("Korb", 0xc08a54, rau=0.9), groesse=(1.1, 1, 0.75), eltern=root)
    bogen("halt_korbhenkel", bogen_punkte(hand + V((0.02, -0.02, -0.06)), 0.1, -1.5, 1.5, ebene="xz"), 0.012, material("Korb", 0xc08a54, rau=0.9), eltern=root)
    for k, (x, c) in enumerate(((-0.04, 0x4caf50), (0.04, 0xa5d65c), (0.0, 0xff7eb6))):
        kugel(f"halt_kraut{k}", hand + V((0.02 + x, -0.02, -0.05)), 0.045, material("Kraut", c, rau=0.7), eltern=root)
    kugel("rumpf_beutel", V((-0.2, -0.03, 0.46)), 0.07, material("Leder", 0x8a5a3a, rau=0.7), groesse=(0.8, 0.8, 1.0), eltern=root)
    return root

def forscher(form):
    w = form == "w"
    root = beruf_vorlage("forscher", form, (0xffd29a, 0xc2540c), 0x1a1a2a)
    def f(co, n):
        if abs(co.x) > 0.17 and 0.5 < co.z < 0.8 and int(co.z * 50) % 3 == 0: return 0xf1f5f9
        if co.z > 0.54 and co.y < -0.1 and abs(co.x) < 0.2 and int(co.z * 40) % 4 == 0: return 0xf1f5f9
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x2a2a30
        if co.z < 0.3 and abs(co.x) > 0.0 and co.z > 0.1: return 0x4a4f5f
        return None
    koerper(root, form, 0xff8a3d, 0x3a3f4f, 0x2a2a30, faerben=f, schuh_gross=1.25)
    haar(root, 0x26304f if not w else 0x4a6fa5, "pferd" if w else "kurz", form, unter_hut=True, akzent=0xff8a3d)
    helm_lampe(root)
    rucksack(root, 0x2a6f8f, 1.3, rolle=0xff8a3d, tasche=0x1e4f66)
    ring("rumpf_seil", V((0.0, 0.42, 0.62)), 0.12, 0.035, material("Seil", 0xe8dcc0, rau=0.9), drehung=(math.pi / 2, 0, 0), eltern=root)
    spitze = hand_stab(root, "hackenstiel", 1, material("Holz", 0x6b3e1f), 0.2, 0.45, neigung=0.18)
    bogen("halt_hackenkopf", [tuple(spitze + V((-0.14, 0, -0.06))), tuple(spitze + V((-0.05, 0, 0.02))), tuple(spitze + V((0.05, 0, 0.02))), tuple(spitze + V((0.14, 0, -0.06)))],
          0.022, material("Eisen", 0x6b7280, rau=0.35, metall=0.8), eltern=root)
    return root

def fischer(form):
    w = form == "w"
    root = beruf_vorlage("fischer", form, (0xa0ecff, 0x1b84b8), 0x1a2a3a)
    def f(co, n):
        if co.z < 0.36 and co.z > 0.1: return 0x24476b
        if co.y < -0.1 and abs(co.x) < 0.012 and 0.5 < co.z < 0.8: return 0xc9961a
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x2a3a52
        return None
    koerper(root, form, 0xffd23f, 0x24476b, 0x1a2a3a, faerben=f, schuh_gross=1.2)
    haar(root, 0x4cc9f0 if w else 0xe0873a, "seitenzopf" if w else "wuschel", form, unter_hut=True, akzent=0xffd23f)
    m = material("Hut", 0xf3ead3, rau=0.8)
    kegel("kopf_eimerhut", KOPF + V((0, 0.03, 0.12)), 0.33, 0.2, V((0, 0, 1)), m, spitze=0.24, segmente=32, stufe_=1, eltern=root)
    kugel("kopf_eimerrand", KOPF + V((0, 0.03, 0.13)), 0.46, m, groesse=(1, 1, 0.07), segmente=40, eltern=root)
    ring("kopf_eimerband", KOPF + V((0, 0.03, 0.18)), 0.325, 0.02, material("Band", 0x24476b, rau=0.6), eltern=root)
    spitze = hand_stab(root, "angel", 1, material("Holz", 0x8a5a2f), 0.35, 1.0, neigung=0.35)
    stab("halt_schnur", spitze, spitze + V((0.05, -0.12, -0.5)), 0.003, material("Schnur", 0xf1f5f9), eltern=root)
    kugel("halt_fisch", spitze + V((0.05, -0.12, -0.52)), 0.06, material("Fisch", 0xff8a5c, rau=0.4), groesse=(0.5, 1.0, 1.7), eltern=root)
    kugel("rumpf_eimer", V((-0.2, -0.02, 0.44)), 0.07, material("Eimer", 0x9aa3b2, rau=0.4, metall=0.5), groesse=(1, 1, 0.9), eltern=root)
    return root

def bauer(form):
    w = form == "w"
    root = beruf_vorlage("bauer", form, (0xd9ffa0, 0x5f8f1a), 0x4a2a10)
    LATZ = 0x3b6fb6
    def f(co, n):
        if co.z < 0.62 and abs(co.x) < 0.2: return LATZ
        if co.z >= 0.62 and abs(co.x) < 0.14 and co.y < 0.0 and co.z < 0.8: return LATZ
        if co.z >= 0.62 and abs(co.x) < 0.07 and co.y > 0.0 and co.z < 0.78: return LATZ
        if co.y < -0.12 and abs(abs(co.x) - 0.08) < 0.012 and 0.58 < co.z < 0.62: return 0xf2c14e
        # karierte Ärmel
        if co.z > 0.5 and abs(co.x) > 0.2: return 0xd8444a if (int(co.z * 30) + int(co.y * 30)) % 2 == 0 else 0xf7e8d4
        return None
    koerper(root, form, 0xd8444a, LATZ, 0x4a3524, faerben=f, schuh_gross=1.2)
    haar(root, 0xff9a62 if w else 0xf0d264, "dutts" if w else "wuschel", form, unter_hut=True, akzent=0xd8444a)
    strohhut(root)
    spitze = hand_stab(root, "gabelstiel", -1, material("Holz", 0x8a5a2f), 0.45, 0.85, neigung=0.05)
    stab("halt_gabelbalken", spitze + V((-0.07, 0, 0)), spitze + V((0.07, 0, 0)), 0.015, material("Eisen", 0x6b7280, rau=0.35, metall=0.8), eltern=root)
    for k, x in enumerate((-0.07, 0.0, 0.07)):
        kegel(f"halt_zinke{k}", spitze + V((x, 0, 0)), 0.012, 0.15, V((0, 0, 1)), material("Eisen", 0x6b7280, rau=0.35, metall=0.8), segmente=6, spitze=0.004, stufe_=0, eltern=root)
    for k in range(3):
        kegel(f"rumpf_aehre{k}", V((0.18, -0.06 + k * 0.02, 0.5 + k * 0.01)), 0.02, 0.2, V((0.3 + k * 0.1, -0.2, 1)), material("Weizen", 0xe8c35a, rau=0.7), segmente=6, spitze=0.005, stufe_=1, eltern=root)
    return root

def adlige(form):
    w = form == "w"
    root = beruf_vorlage("adlige", form, (0xffc6e6, 0xb02a7a) if w else (0xb8d8ff, 0x2a5ac2), 0x3a2a30)
    LILA, GOLD = 0x6d3fc0, 0xf2c14e
    def f(co, n):
        if co.y < -0.08 and abs(co.x) < 0.02 and 0.3 < co.z < 0.85: return GOLD
        if 0.46 < co.z < 0.53 and abs(co.x) < 0.2: return GOLD
        if co.z < 0.3 and co.z > 0.0 and co.z < 0.04: return GOLD
        if abs(co.x) > 0.24 and 0.5 < co.z < 0.56: return 0xfdf6e3
        return None
    koerper(root, form, LILA, 0xf1e8d8, 0x3a2418, faerben=f, schuh_gross=1.1)
    haar(root, 0xf4a6b7 if w else 0xf3e6c4, "lang" if w else "schwung", form, akzent=GOLD)
    diadem(root)
    umhang(root, 0x2a2a5a, GOLD, kragen=0xfdfcf8, laenge=0.75, breite=0.24)
    kugel("rumpf_brosche", V((0.1, -0.15, 0.7)), 0.035, material("Edelstein", 0x4de1ff, rau=0.1, leucht=2.0), eltern=root)
    hand_stab_spitze = hand_stab(root, "zepter", -1, material("Gold", GOLD, rau=0.25, metall=0.8, leucht=0.3), 0.15, 0.4, neigung=0.05)
    kugel("halt_zepterkugel", hand_stab_spitze + V((0, 0, 0.04)), 0.05, material("Edelstein", 0x4de1ff, rau=0.1, leucht=2.5), eltern=root)
    return root

def druide(form):
    w = form == "w"
    root = beruf_vorlage("druide", form, (0xb8ffd0, 0x1a9a62), 0x2a3a2a)
    MOOS = 0x5f8f4e
    def f(co, n):
        if 0.46 < co.z < 0.52 and abs(co.x) < 0.2: return 0x6b4a2b
        if co.z < 0.2 and co.z > 0.0: return 0x7a4a2b
        if co.y < -0.1 and abs(co.x) < 0.02 and 0.52 < co.z < 0.84: return 0xa5d65c
        return None
    koerper(root, form, MOOS, 0x6b4a2b, 0x4a3524, faerben=f, schuh_gross=1.1)
    haar(root, 0xa8f0d0 if w else 0xe3f2d8, "seitenzopf" if w else "lang", form, akzent=0x4caf50, seite=1)
    geweih(root)
    umhang(root, 0x3f7d3a, 0xa5d65c, kragen=0x8fbf5a, laenge=0.6, breite=0.2)
    for k, (x, z) in enumerate(((-0.1, 0.85), (0.0, 0.88), (0.1, 0.85))):
        kegel(f"rumpf_blatt{k}", V((x, -0.1, z)), 0.04, 0.12, V((x * 2, -0.3, -1)), material("Blatt", 0xa5d65c, rau=0.6), segmente=8, flach=0.35, stufe_=1, eltern=root)
    spitze = hand_stab(root, "druidenstab", -1, material("Holz", 0x5a3a22), 0.45, 0.62, neigung=0.12)
    for k, a in enumerate((0.0, 2.1, 4.2)):
        kegel(f"halt_dorn{k}", spitze + V((math.cos(a) * 0.04, math.sin(a) * 0.04, -0.05)), 0.02, 0.1, V((math.cos(a), math.sin(a), 0.9)), material("Holz", 0x5a3a22), segmente=6, stufe_=0, eltern=root)
    kugel("halt_druidenkugel", spitze + V((0, 0, 0.07)), 0.085, material("Lebenskraft", 0x7dffa8, rau=0.1, leucht=3.0), eltern=root)
    return root

def laternentraeger(form):
    w = form == "w"
    root = beruf_vorlage("laternentraeger", form, (0xffe2a0, 0xb0680c), 0x2a1a40)
    COAT = 0x2f2a5a
    def f(co, n):
        if co.y < -0.08 and abs(co.x) < 0.012 and 0.3 < co.z < 0.85: return 0xf2c14e
        if 0.47 < co.z < 0.53 and abs(co.x) < 0.2: return 0x1a1a2a
        if co.z < 0.12: return 0x14141f
        return None
    koerper(root, form, COAT, 0x1a1a2a, 0x14141f, faerben=f)
    haar(root, 0x7e57c2 if w else 0x2a2f55, "bob" if w else "kurz", form, unter_hut=True)
    m = material("Hut", 0x1f1b40, rau=0.7)
    kugel("kopf_dreispitz", KOPF + V((0, 0.04, 0.1)), KR * 1.12, m, groesse=(1, 1, 0.75), segmente=32, eltern=root)
    kugel("kopf_dreispitzrand", KOPF + V((0, 0.04, 0.12)), 0.43, m, groesse=(1, 1, 0.07), segmente=32, eltern=root)
    kugel("kopf_dreispitzschnalle", KOPF + V((0, -0.33, 0.18)), 0.04, material("Gold", 0xf2c14e, rau=0.3, metall=0.8), eltern=root)
    schal(root, 0xff8a3d, lang=0.34, seite=-1)
    spitze = hand_stab(root, "laternenstab", 1, material("Holz", 0x3a2a1c), 0.35, 0.78, neigung=0.04)
    bogen("halt_laternenhaken", bogen_punkte(spitze + V((0.05, 0, 0.0)), 0.05, -1.6, 1.6, ebene="xz"), 0.008, material("Eisen", 0x3a3f4f, rau=0.4, metall=0.7), eltern=root)
    kegel("halt_laternenfuss", spitze + V((0.1, 0, -0.17)), 0.045, 0.03, V((0, 0, 1)), material("Eisen", 0x3a3f4f, rau=0.4, metall=0.7), segmente=8, eltern=root)
    kugel("halt_laterne", spitze + V((0.1, 0, -0.08)), 0.07, material("Laternenlicht", 0xffd98a, rau=0.2, leucht=5.0), groesse=(1, 1, 1.25), eltern=root)
    kegel("halt_laternendach", spitze + V((0.1, 0, -0.02)), 0.06, 0.06, V((0, 0, 1)), material("Eisen", 0x3a3f4f, rau=0.4, metall=0.7), segmente=8, spitze=0.0, eltern=root)
    return root

def baecker(form):
    w = form == "w"
    root = beruf_vorlage("baecker", form, (0xffd8b0, 0xa8541c), 0x4a2a1a)
    def f(co, n):
        if co.y < 0.12 and abs(co.x) < 0.14 and 0.2 < co.z < 0.52: return 0xf3e6c8
        if co.y < -0.1 and 0.5 < co.z < 0.8 and abs(abs(co.x) - 0.05) < 0.014 and (int(co.z * 40) % 2 == 0): return 0xc9b48a
        return None
    koerper(root, form, 0xfdf9f2, 0x5a6a8a, 0x3a2418, faerben=f)
    haar(root, 0xc27c4b if w else 0x6b4a2b, "dutts" if w else "kurz", form, unter_hut=True, akzent=0xfdf9f2)
    kochmuetze(root)
    spitze = hand_stab(root, "nudelholz", 1, material("Holz", 0xd9b27a), 0.1, 0.12, neigung=0.04)
    stab("halt_nudelholzwalze", spitze + V((0, 0, -0.2)), spitze + V((0, 0, 0.08)), 0.045, material("Holz", 0xd9b27a, rau=0.6), eltern=root)
    kugel("halt_brot", V((-HAND.x - 0.01, HAND.y - 0.02, HAND.z + 0.04)), 0.09, material("Brot", 0xd89a4a, rau=0.7), groesse=(1.3, 0.8, 0.8), eltern=root)
    kugel("halt_brotschnitt", V((-HAND.x - 0.01, HAND.y - 0.05, HAND.z + 0.1)), 0.02, material("Brotkruste", 0xa8682a, rau=0.7), groesse=(2.5, 0.4, 0.3), eltern=root)
    return root

NPCS = {f"npc_{r}_{f}": (lambda r=r, f=f: BERUFE[r](f)) for r in ("waechter", "haendler", "schmied", "gelehrte", "jaeger", "barde", "heiler", "forscher",
                                                                  "fischer", "bauer", "adlige", "druide", "laternentraeger", "baecker") for f in ("m", "w")}
BERUFE = {"waechter": waechter, "haendler": haendler, "schmied": schmied, "gelehrte": gelehrte, "jaeger": jaeger, "barde": barde, "heiler": heiler,
          "forscher": forscher, "fischer": fischer, "bauer": bauer, "adlige": adlige, "druide": druide, "laternentraeger": laternentraeger, "baecker": baecker}
ROBE = ("heiler",)

# ---------- Skelett und ruhige Bewegung ----------
def rigge_npc(root):
    """Skelett wie bei den Spielerfiguren; Gehaltenes (halt_*) an die Hand, rumpf_* an den Oberkörper, kopf_* an den Kopf; dazu ein sanftes idle"""
    from bewegung import MENSCH
    from bewegung import robe_steif
    arm = skelett(root, MENSCH)
    starr = {}
    for o in root.children_recursive:
        if o.type != "MESH":
            continue
        if o.name.startswith(("kopf_", "haare", "zapfen", "gesicht")) or o.name.endswith("_gesicht"):
            starr[o.name] = "head"
        elif o.name.startswith("rumpf_"):
            starr[o.name] = "spine_02"
        elif o.name.startswith("halt_"):
            mitte = o.matrix_world @ (sum((v.co for v in o.data.vertices), Vector()) / max(1, len(o.data.vertices)))
            starr[o.name] = "hand_l" if mitte.x > 0 else "hand_r"
    binden(root, arm, starr)
    if root.name.split("_")[1] in ROBE:
        robe_steif(bpy.data.objects["kleidung"])
    def r(x=0, y=0, z=0):
        return {"r": (x, y, z)}
    clip(arm, "idle", 3.2, {
        "pelvis": [(0, {"l": (0, 0, 0)}), (1.6, {"l": (0, 0, -0.007)})],
        "spine_02": [(0, r()), (1.6, r(2.0, 0, 0))],
        "neck_01": [(0, r()), (1.1, r(-1, 0, 3)), (2.2, r(0, 0, -3))],
        "head": [(0, r()), (1.1, r(-1.5, 0, 4)), (2.2, r(1.0, 0, -4))],
        "upperarm_l": [(0, r()), (1.6, r(0, 3, 0))],
        "upperarm_r": [(0, r()), (1.6, r(0, -3, 0))],
    })
    return arm
