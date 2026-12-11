"""Die 30 Avatar-Tiere (ids wie in components/AvatarPicker.tsx und gebaeude/avatar.ts)."""
import math
from mathutils import Vector, Quaternion
from menschen import ring
from basis import (Blob, blob_mesh, material, kugel, kegel, stab, ohr, auf_kopf, auge, augen, wangen, laecheln, nase,
                   schnurrhaare, stacheln, wurzel, misch, stufe, flecken, auf_ellipse, mund_ellipse, richtung_q)

KOPF, KR = Vector((0, -0.02, 0.95)), 0.36
WEISS, SCHWARZ = 0xf8fafc, 0x1f2937

def chibi(b, kopf=KOPF, kr=KR, rumpf=0.3, arme=True, beine=True, kopf_form=(1, 1, 1)):
    """Großer Kopf, Eierbauch, Stummelarme und -beine"""
    b.ellipse(kopf, kr, kopf_form)
    b.ellipse((0, 0.05, 0.45), rumpf, (0.9, 1.0, 1.0))
    for s in (-1, 1):
        if arme:
            b.kapsel((s * 0.24, -0.06, 0.56), (s * 0.31, -0.13, 0.38), 0.065)
        if beine:
            b.kapsel((s * 0.13, -0.04, 0.26), (s * 0.14, -0.07, 0.07), 0.085)
            b.ellipse((s * 0.14, -0.1, 0.05), 0.08, (1, 1.3, 0.6))
    return b

def bauch(co, kopf=KOPF, tief=0.16, oben=0.82):
    """weicher heller Bauchfleck vorn (0..1)"""
    return stufe(-co.y, tief, tief + 0.08) * stufe(co.z, 0.14, 0.2) * (1 - stufe(co.z, oben - 0.06, oben))

def schnauzenfleck(co, kopf=KOPF, ab=0.3):
    return stufe(-(co.y - kopf.y), ab, ab + 0.06) * (1 - stufe(co.z, kopf.z + 0.02, kopf.z + 0.08))

def gesicht_tier(root, kopf=KOPF, kr=KR, gier=0.36, nick=0.08, gr=0.085, iris=None, mund=True, wange=True, nase_farbe=None, mund_nick=-0.3):
    augen(kopf, kr, gier, nick, gr, root, iris=iris)
    if wange:
        wangen(kopf, kr, 0.72, -0.22, root)
    if nase_farbe is not None:
        p, _ = auf_kopf(kopf, kr, 0, -0.12, tief=1.0)
        nase(p, root, farbe=nase_farbe)
    if mund:
        laecheln("mund", kopf, kr * 1.005, 0.32, mund_nick, root, tiefe=0.06)

def pfoten(root, farbe, z=0.045, y=-0.2, x=0.14, r=0.03):
    """Drei Zehen vorn an jedem Fuß"""
    m = material("Fell", farbe)
    for s in (-1, 1):
        for k in (-1, 0, 1):
            kugel(f"zeh{s}{k}", (s * x + k * r * 1.35, y - (0.014 if k == 0 else 0), z), r, m, groesse=(1, 1, 0.9), eltern=root)

def bambus(root, seite=1):
    """Bambusstängel in der Hand (Knoten und Blätter)"""
    g = material("Bambus", 0x84cc16, rau=0.5)
    stab("bambus", (seite * 0.33, -0.17, 0.2), (seite * 0.37, -0.23, 0.98), 0.03, g, eltern=root)
    for k, z in enumerate((0.35, 0.58, 0.8)):
        kugel(f"knoten{k}", (seite * (0.335 + 0.05 * (z - 0.2) / 0.78), -0.17 - 0.06 * (z - 0.2) / 0.78, z), 0.042, material("Knoten", 0x4d7c0f), groesse=(1, 1, 0.3), eltern=root)
    for k, (dx, dz) in enumerate(((0.7, 0.5), (-0.1, 0.9))):
        kegel(f"bambusblatt{k}", (seite * 0.37, -0.23, 0.9), 0.045, 0.22, Vector((dx, -0.3, dz)), material("Blatt", 0x65a30d), flach=0.3, stufe_=1, eltern=root)

def root_fuer(name):
    return wurzel("tier_" + name)

# ---------- Säugetiere ----------
def cat():
    root = root_fuer("cat")
    FELL, HELL, STREIF = 0xf59e0b, 0xfde68a, 0xc2410c
    b = chibi(Blob())
    b.kette([(0, 0.3, 0.3), (0, 0.46, 0.42), (0, 0.52, 0.62), (0, 0.46, 0.84)], [0.08, 0.075, 0.07, 0.065])
    for s in (-1, 1):   # Backenfell
        b.ellipse(KOPF + Vector((s * 0.31, -0.1, -0.1)), 0.075, (0.7, 0.6, 1.2))
    def farbe(co, n):
        c = misch(FELL, HELL, max(bauch(co), schnauzenfleck(co, ab=0.28)))
        streifen = stufe(math.sin(co.z * 26 + abs(co.x) * 5), 0.6, 0.9) * stufe(co.y, -0.05, 0.1)
        stirn = stufe(math.sin(co.x * 55), 0.75, 0.95) * stufe(co.z, KOPF.z + 0.2, KOPF.z + 0.24) * (1 - stufe(co.z, KOPF.z + 0.31, KOPF.z + 0.34)) * (1 - stufe(co.y, KOPF.y - 0.05, KOPF.y + 0.05))
        ring_ = stufe(math.sin(co.z * 40), 0.7, 0.95) * stufe(co.y, 0.38, 0.42)
        c = misch(c, STREIF, max(streifen * 0.85, stirn, ring_ * 0.9))
        return misch(c, HELL, stufe(co.z, 0.8, 0.84) * stufe(co.y, 0.4, 0.44))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):
        p, n = auf_kopf(KOPF, KR, s * 0.55, 0.85, tief=0.85)
        ohr(f"ohr{s}", p, 0.11, 0.26, n + Vector((s * 0.1, 0, 0.25)), material("Fell", FELL), material("Innen", 0xfda4af), root)
    pfoten(root, FELL)
    gesicht_tier(root, iris=0x84cc16, nase_farbe=0xf472b6)
    schnurrhaare(KOPF, KR, -0.15, root)
    return root

def dog():
    root = root_fuer("dog")
    FELL, HELL, BRAUN = 0xd6a36a, 0xfff1d6, 0x8b5a2b
    b = chibi(Blob())
    b.ellipse(KOPF + Vector((0, -0.3, -0.08)), 0.13, (1.1, 1.0, 0.8))     # Schnauze
    b.kette([(0, 0.3, 0.35), (0, 0.4, 0.56)], [0.075, 0.06])               # Wedelschwanz
    b.ellipse((0, 0.42, 0.62), 0.07, (0.7, 0.7, 1.3))                       # Fahne
    flecken_auge, _ = auf_kopf(KOPF, KR, 0.36, 0.08)
    def farbe(co, n):
        c = misch(FELL, HELL, max(bauch(co), schnauzenfleck(co, ab=0.3)))
        c = misch(c, BRAUN, 1 - stufe((co - flecken_auge).length, 0.1, 0.14))
        return misch(c, HELL, stufe(co.y, 0.38, 0.42) * stufe(co.z, 0.52, 0.56))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):   # Schlappohren
        kugel(f"ohr{s}", KOPF + Vector((s * 0.33, 0.02, -0.02)), 0.15, material("Ohr", BRAUN), groesse=(0.45, 0.55, 1.1),
              drehung=Quaternion((0, 1, 0), s * 0.35), eltern=root)
    ring("halsband", (0, -0.02, 0.62), 0.2, 0.028, material("Halsband", 0xef4444, rau=0.5), groesse=(1, 0.95, 1), eltern=root)
    kugel("marke", (0, -0.2, 0.58), 0.045, material("Gold", 0xfacc15, rau=0.3, metall=0.8), groesse=(1, 0.35, 1), eltern=root)
    pfoten(root, FELL)
    gesicht_tier(root, wange=True, mund=False)
    p, _ = auf_kopf(KOPF + Vector((0, -0.3, -0.08)), 0.13, 0, 0.3, tief=1.05)
    nase(p, root, farbe=0x1f1410, r=0.045)
    kugel("zunge", KOPF + Vector((0, -0.4, -0.2)), 0.05, material("Zunge", 0xf472b6), groesse=(1, 0.6, 1.2), eltern=root)
    return root

def fox():
    root = root_fuer("fox")
    ORANGE, CREME, DUNKEL = 0xf08a3c, 0xfff1d6, 0x4a2a1c
    b = chibi(Blob(), kr=0.37, beine=False, arme=False)
    for s in (-1, 1):
        b.ellipse((s * 0.3, 0.03, 0.83), 0.09, (1.1, 0.8, 0.75))
        b.kapsel((s * 0.13, -0.1, 0.32), (s * 0.13, -0.13, 0.08), 0.085)
        b.kapsel((s * 0.16, 0.17, 0.3), (s * 0.16, 0.15, 0.08), 0.095)
    b.ellipse((0, -0.32, 0.88), 0.13, (1.0, 1.25, 0.8))
    b.ellipse((0, -0.18, 0.58), 0.17, (1.1, 0.7, 1.0))
    b.kette([(0, 0.36, 0.38), (0, 0.55, 0.55), (0, 0.66, 0.8), (0, 0.66, 1.02)], [0.13, 0.19, 0.21, 0.17])
    def farbe(co, n):
        brust = stufe(-co.y, 0.16, 0.24) * stufe(co.z, 0.42, 0.5) * (1 - stufe(co.z, 0.8, 0.88))
        schnauze = stufe(-co.y, 0.33, 0.4) * (1 - stufe(co.z, 0.88, 0.94))
        wange = stufe(abs(co.x), 0.3, 0.36) * stufe(co.z, 0.74, 0.78) * (1 - stufe(co.z, 0.9, 0.94))
        spitze = stufe(co.y, 0.5, 0.56) * stufe(co.z, 0.86, 0.94)
        return misch(misch(ORANGE, CREME, max(brust, schnauze, wange, spitze)), DUNKEL, 1 - stufe(co.z, 0.06, 0.14))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):
        p, n = auf_kopf(KOPF, 0.37, s * 0.55, 0.85, tief=0.85)
        ohr(f"ohr{s}", p, 0.14, 0.36, n + Vector((s * 0.15, 0, 0.2)), material("Fell", ORANGE), material("Innen", CREME), root,
            spitze_farbe=material("Spitze", DUNKEL))
    augen(KOPF, 0.37, 0.36, 0.08, 0.085, root)
    wangen(KOPF, 0.37, 0.75, -0.25, root)
    nase((0, -0.45, 0.93), root)
    return root

def panda():
    root = root_fuer("panda")
    b = chibi(Blob())
    for s in (-1, 1):
        b.kugel(KOPF + Vector((s * 0.25, 0.03, 0.27)), 0.1)
    b.kugel((0, 0.33, 0.3), 0.09)
    flecken_pos = [auf_kopf(KOPF, KR, s * 0.36, 0.05)[0] for s in (-1, 1)]
    def farbe(co, n):
        if co.z > KOPF.z + 0.22 and abs(co.x) > 0.17: return SCHWARZ                          # Ohren
        if any(((co - p) * Vector((1, 1, 0.8))).length < 0.1 for p in flecken_pos): return SCHWARZ   # Augenflecken
        if (abs(co.x) > 0.2 and co.z < 0.62) or co.z < 0.2: return SCHWARZ                     # Arme, Beine
        if 0.56 < co.z < 0.7 and co.y > -0.1: return SCHWARZ                                   # Schulterband
        return WEISS
    blob_mesh("koerper", b, farbe, eltern=root)
    bambus(root, 1)
    gesicht_tier(root, iris=0x6b4f3a, nase_farbe=SCHWARZ, wange=False)
    return root

def koala():
    root = root_fuer("koala")
    GRAU, HELL = 0x9ca3af, 0xe5e7eb
    b = chibi(Blob())
    for s in (-1, 1):
        b.kugel(KOPF + Vector((s * 0.33, 0.04, 0.12)), 0.15)
    b.ellipse((0, 0.3, 0.3), 0.09, (1, 0.8, 0.8))
    blob_mesh("koerper", b, lambda co, n: misch(GRAU, HELL, bauch(co)), eltern=root)
    for s in (-1, 1):
        kugel(f"flausch{s}", KOPF + Vector((s * 0.34, -0.06, 0.12)), 0.09, material("Flausch", WEISS, rau=0.9), groesse=(1, 0.5, 1), eltern=root)
    # Eukalyptuszweig im Arm
    stab("zweig", (-0.33, -0.17, 0.18), (-0.4, -0.22, 0.72), 0.022, material("Holz", 0x78350f), eltern=root)
    for k, (z, dx) in enumerate(((0.42, -0.5), (0.52, 0.5), (0.62, -0.5), (0.72, 0.5))):
        kegel(f"blatt{k}", (-0.37, -0.2, z), 0.05, 0.2, Vector((dx, -0.4, 0.5)), material("Blatt", 0x5eead4 if k % 2 else 0x6ee7b7), flach=0.3, stufe_=1, eltern=root)
    pfoten(root, GRAU)
    augen(KOPF, KR, 0.4, 0.12, 0.07, root)
    wangen(KOPF, KR, 0.75, -0.2, root)
    p, _ = auf_kopf(KOPF, KR, 0, -0.08, tief=1.0)
    nase(p, root, farbe=0x374151, r=0.06, groesse=(1, 0.8, 1.35))
    laecheln("mund", KOPF, KR * 1.01, 0.28, -0.36, root, tiefe=0.05, dicke=0.013)   # unter der großen Nase
    return root

def tiger():
    root = root_fuer("tiger")
    FELL, HELL = 0xf97316, 0xfff7ed
    b = chibi(Blob())
    for s in (-1, 1):
        b.kugel(KOPF + Vector((s * 0.26, 0.03, 0.25)), 0.085)
        b.ellipse(KOPF + Vector((s * 0.31, -0.1, -0.1)), 0.08, (0.7, 0.6, 1.2))   # Backenfell
    b.kette([(0, 0.3, 0.3), (0, 0.48, 0.38), (0, 0.56, 0.55), (0, 0.52, 0.72)], [0.075, 0.07, 0.065, 0.06])
    def farbe(co, n):
        c = misch(FELL, HELL, max(bauch(co), schnauzenfleck(co, ab=0.28)))
        streifen = stufe(math.sin(co.z * 24 + abs(co.x) * 9 + co.y * 6), 0.7, 0.92) * (1 - bauch(co)) * (1 - schnauzenfleck(co, ab=0.25))
        stirn = stufe(math.sin(co.x * 50), 0.7, 0.92) * stufe(co.z, KOPF.z + 0.18, KOPF.z + 0.22) * (1 - stufe(co.z, KOPF.z + 0.31, KOPF.z + 0.34)) * (1 - stufe(co.y, KOPF.y - 0.05, KOPF.y + 0.05))
        backe = stufe(abs(co.x), 0.3, 0.33) * stufe(math.sin(co.z * 45), 0.6, 0.9) * stufe(co.z, KOPF.z - 0.2, KOPF.z - 0.15) * (1 - stufe(co.z, KOPF.z, KOPF.z + 0.05))
        c = misch(c, SCHWARZ, max(streifen, stirn, backe))
        return misch(c, SCHWARZ, stufe(co.z, 0.66, 0.7) * stufe(co.y, 0.48, 0.5))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):
        kugel(f"ohrinnen{s}", KOPF + Vector((s * 0.26, -0.03, 0.26)), 0.05, material("Innen", HELL), groesse=(1, 0.4, 1), eltern=root)
    pfoten(root, FELL)
    gesicht_tier(root, iris=0xfacc15, nase_farbe=0xf472b6)
    schnurrhaare(KOPF, KR, -0.15, root)
    return root

def lion():
    root = root_fuer("lion")
    FELL, HELL, MAEHNE = 0xeab308, 0xfef3c7, 0xb45309
    b = chibi(Blob())
    b.kette([(0, 0.3, 0.3), (0, 0.48, 0.36), (0, 0.6, 0.48)], [0.05, 0.045, 0.04])
    blob_mesh("koerper", b, lambda co, n: misch(FELL, HELL, max(bauch(co), schnauzenfleck(co, ab=0.28))), eltern=root)
    m = Blob()   # Mähne als Kranz hinter dem Gesicht
    for i in range(14):
        w = i / 14 * math.pi * 2
        m.kugel(KOPF + Vector((math.cos(w) * 0.34, 0.08, math.sin(w) * 0.34)), 0.14)
    m.kugel(KOPF + Vector((0, 0.18, 0)), 0.3)
    blob_mesh("maehne", m, mat=material("Maehne", MAEHNE, rau=0.8), glatt=8, ziel_flaechen=4000, eltern=root)
    kugel("quaste", (0, 0.66, 0.52), 0.07, material("Maehne", MAEHNE, rau=0.8), eltern=root)
    for s in (-1, 1):
        kugel(f"ohr{s}", KOPF + Vector((s * 0.24, -0.05, 0.27)), 0.07, material("Fell", FELL), eltern=root)
    gesicht_tier(root, iris=0xb45309, nase_farbe=0x7c2d12)
    return root

def cow():
    root = root_fuer("cow")
    b = chibi(Blob())
    b.ellipse(KOPF + Vector((0, -0.28, -0.12)), 0.16, (1.25, 0.9, 0.8))   # Maul
    for s in (-1, 1):
        b.ellipse(KOPF + Vector((s * 0.38, 0.0, 0.08)), 0.08, (1.3, 0.6, 0.6))
    b.kette([(0, 0.3, 0.3), (0, 0.38, 0.18), (0, 0.4, 0.06)], [0.035, 0.03, 0.03])
    b.ellipse((0, 0.4, 0.04), 0.07, (0.8, 0.8, 1.5))                      # Quaste
    def farbe(co, n):
        if (co - (KOPF + Vector((0, -0.28, -0.12)))).length < 0.17 and co.y < KOPF.y - 0.22: return 0xf9a8d4
        if co.z < 0.09 and co.y < 0.2: return 0x57534e                       # Hufe
        if co.y > 0.36 and co.z < 0.16: return SCHWARZ
        return misch(WEISS, SCHWARZ, flecken(co, 7.0, 1.7))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):
        kegel(f"horn{s}", KOPF + Vector((s * 0.2, 0.0, 0.3)), 0.045, 0.14, Vector((s * 0.7, 0, 1)), material("Horn", 0xfef3c7), biegung=(s * -0.03, 0), eltern=root)
        kugel(f"nuester{s}", KOPF + Vector((s * 0.06, -0.42, -0.12)), 0.022, material("Nase", 0x9d174d), eltern=root)
    augen(KOPF, KR, 0.42, 0.18, 0.075, root)
    ring("halsband", (0, -0.02, 0.63), 0.2, 0.03, material("Band", 0xef4444, rau=0.5), eltern=root)
    kugel("glocke", (0, -0.2, 0.58), 0.06, material("Gold", 0xfacc15, rau=0.3, metall=0.7), eltern=root)
    return root

def pig():
    root = root_fuer("pig")
    ROSA, DUNKEL = 0xf9a8d4, 0xec4899
    b = chibi(Blob())
    b.ellipse(KOPF + Vector((0, -0.33, -0.06)), 0.12, (1.1, 0.5, 0.8))
    blob_mesh("koerper", b, lambda co, n: misch(ROSA, 0xfbcfe8, bauch(co)) if co.y > KOPF.y - 0.38 else rgb_d(DUNKEL), eltern=root)
    for s in (-1, 1):
        kugel(f"nuester{s}", KOPF + Vector((s * 0.04, -0.4, -0.06)), 0.025, material("Nase", 0x9d174d), eltern=root)
        p, n = auf_kopf(KOPF, KR, s * 0.55, 0.85, tief=0.85)
        ohr(f"ohr{s}", p, 0.1, 0.18, n + Vector((s * 0.2, -0.2, 0.2)), material("Fell", ROSA), material("Innen", DUNKEL), root, biegung=(0, -0.06))
    ringel = Blob().kette([(0, 0.32, 0.4), (0.05, 0.38, 0.45), (0.0, 0.42, 0.5), (-0.05, 0.38, 0.52), (0, 0.36, 0.58)], [0.03] * 5)
    blob_mesh("schwanz", ringel, mat=material("Fell", ROSA), glatt=4, ziel_flaechen=1500, eltern=root)
    pfoten(root, 0xf472b6)
    kugel('schleife', KOPF + Vector((0.2, -0.05, 0.3)), 0.05, material('Schleife', 0xe11d48, rau=0.5), groesse=(1.4, 0.6, 1), eltern=root)
    gesicht_tier(root, nick=0.15, mund_nick=-0.45)
    return root

def rgb_d(h):
    from basis import rgb
    return rgb(h)

def otter():
    root = root_fuer("otter")
    FELL, HELL = 0x92400e, 0xfde68a
    b = chibi(Blob())
    for s in (-1, 1):
        b.kugel(KOPF + Vector((s * 0.27, 0.03, 0.22)), 0.06)
    b.ellipse((0, 0.38, 0.12), 0.22, (0.5, 1.0, 0.25), Quaternion((1, 0, 0), 0.4))   # flacher Schwanz
    blob_mesh("koerper", b, lambda co, n: misch(FELL, HELL, max(bauch(co), schnauzenfleck(co, ab=0.22))), eltern=root)
    kugel('muschel', (0, -0.22, 0.4), 0.1, material('Muschel', 0xfda4af, rau=0.4), groesse=(1.1, 0.5, 0.8), eltern=root)
    kugel('perle', (0, -0.27, 0.42), 0.035, material('Perle', 0xffffff, rau=0.1, leucht=0.5), eltern=root)
    pfoten(root, FELL)
    gesicht_tier(root, nase_farbe=0x3f1d0b)
    schnurrhaare(KOPF, KR, -0.15, root, farbe=0xfde68a)
    return root

def sloth():
    root = root_fuer("sloth")
    FELL, GESICHT, MASKE = 0xa8a29e, 0xf5f5f4, 0x57534e
    b = chibi(Blob(), arme=False)
    for s in (-1, 1):
        b.kapsel((s * 0.24, -0.06, 0.58), (s * 0.36, -0.16, 0.3), 0.07)
    augenpos = [auf_kopf(KOPF, KR, s * 0.34, 0.03)[0] for s in (-1, 1)]
    def farbe(co, n):
        if any(((co - p) * Vector((0.8, 1, 1.4))).length < 0.1 for p in augenpos): return MASKE
        return misch(FELL, GESICHT, max(schnauzenfleck(co, ab=0.18) * stufe(co.z, 0.78, 0.82), bauch(co) * 0.5))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):
        for k in range(3):
            kegel(f"kralle{s}{k}", (s * (0.36 + k * 0.02 - 0.02), -0.2, 0.26), 0.015, 0.07, Vector((0, -0.3, -1)), material("Kralle", 0x44403c), stufe_=0, eltern=root)
    pfoten(root, FELL)
    for k, (x, z) in enumerate(((0.12, 0.3), (-0.1, 0.42), (0.05, 0.55))):   # Moos im Fell
        kugel(f'moos{k}', (x, 0.2, z), 0.07, material('Moos', 0x84a98c, rau=0.95), groesse=(1.3, 0.5, 1), eltern=root)
    gesicht_tier(root, iris=0x78350f, nase_farbe=0x44403c, gier=0.34, nick=0.03)
    return root

def hedgehog():
    root = root_fuer("hedgehog")
    STACHEL, HELL = 0x57341c, 0xfde68a
    b = chibi(Blob())
    blob_mesh("koerper", b, lambda co, n: misch(0x78350f, HELL, max(bauch(co, tief=0.1), stufe(-co.y, 0.1, 0.2) * stufe(co.z, 0.55, 0.6))), eltern=root)
    mat = material("Stachel", STACHEL, rau=0.7)
    stacheln("st_kopf", KOPF, KR, root, mat, reihen=5, je_reihe=8, laenge=0.17)
    stacheln("st_bauch", (0, 0.05, 0.45), 0.3, root, mat, reihen=4, je_reihe=7, bis=0.75, laenge=0.17)
    stacheln("st_hell", (0, 0.05, 0.45), 0.3, root, material("Stachelspitze", 0xb08968, rau=0.7), reihen=2, je_reihe=5, von=0.1, bis=0.5, laenge=0.12, dicke=0.04)
    # Apfel auf den Stacheln, mit Blatt
    kugel("apfel", (0.05, 0.34, 0.66), 0.1, material("Apfel", 0xef4444, rau=0.3), groesse=(1, 1, 0.95), eltern=root)
    stab("apfelstiel", (0.05, 0.34, 0.74), (0.06, 0.34, 0.82), 0.01, material("Stiel", 0x78350f), eltern=root)
    kegel("apfelblatt", (0.06, 0.34, 0.8), 0.04, 0.12, Vector((0.7, 0, 0.5)), material("Blatt", 0x22c55e), flach=0.3, stufe_=1, eltern=root)
    pfoten(root, 0x78350f)
    gesicht_tier(root, nase_farbe=SCHWARZ)
    return root

def unicorn():
    root = root_fuer("unicorn")
    WEISS_, MAEHNE = 0xfdfcff, [0xf9a8d4, 0xc4b5fd, 0x93c5fd, 0xa7f3d0]
    b = chibi(Blob())
    b.ellipse(KOPF + Vector((0, -0.26, -0.1)), 0.15, (1.05, 1.0, 0.85))
    blob_mesh("koerper", b, lambda co, n: rgb_d(0xc4b5fd) if co.z < 0.1 else rgb_d(WEISS_), eltern=root)
    for s in (-1, 1):
        p, n = auf_kopf(KOPF, KR, s * 0.5, 0.8, tief=0.85)
        ohr(f"ohr{s}", p, 0.09, 0.22, n + Vector((s * 0.1, 0, 0.3)), material("Fell", WEISS_), material("Innen", 0xf9a8d4), root)
    kegel("horn", KOPF + Vector((0, -0.18, 0.28)), 0.06, 0.36, Vector((0, -0.4, 1)), material("Horn", 0xfacc15, rau=0.3, metall=0.5, leucht=0.3), drall=6.0, segmente=8, eltern=root)
    for i, (y, z) in enumerate([(0.05, 1.28), (0.2, 1.2), (0.3, 1.05), (0.33, 0.88)]):   # Regenbogenmähne
        kugel(f"maehne{i}", (0, y, z), 0.11, material("Maehne", MAEHNE[i % 4], rau=0.7), groesse=(0.7, 1, 1), eltern=root)
    for i, (y, z) in enumerate([(0.36, 0.45), (0.48, 0.38), (0.56, 0.28)]):
        kugel(f"schweif{i}", (0, y, z), 0.1 - i * 0.015, material("Maehne", MAEHNE[(i + 1) % 4], rau=0.7), eltern=root)
    for s in (-1, 1):   # goldene Hufe
        kugel(f'huf{s}', (s * 0.14, -0.1, 0.05), 0.085, material('Huf', 0xfacc15, rau=0.3, metall=0.7), groesse=(1, 1.3, 0.6), eltern=root)
    for k, (x, y, z) in enumerate(((0.3, -0.25, 1.2), (-0.34, -0.1, 1.05), (0.4, 0.0, 0.7))):   # Glitzersterne
        kegel(f'stern{k}', (x, y, z), 0.05, 0.08, Vector((0, 0, 1)), material('Stern', 0xfde047, leucht=2.0), segmente=4, spitze=0.0, stufe_=0, eltern=root)
        kegel(f'stern{k}u', (x, y, z), 0.05, 0.08, Vector((0, 0, -1)), material('Stern', 0xfde047, leucht=2.0), segmente=4, spitze=0.0, stufe_=0, eltern=root)
    gesicht_tier(root, iris=0xa855f7, nick=0.12, mund_nick=-0.42)
    return root

# ---------- Vögel ----------
def penguin():
    root = root_fuer("penguin")
    BLAU, HELL, GELB = 0x2e5fb8, 0xeaf4ff, 0xffc23a
    K, R = Vector((0, 0, 1.0)), 0.34
    b = Blob()
    b.ellipse((0, 0.02, 0.5), 0.38, (1.0, 0.95, 1.12))
    b.kugel(K, R)
    for s in (-1, 1):
        b.ellipse((s * 0.4, 0.02, 0.55), 0.22, (0.28, 0.6, 1.0), Quaternion((0, 1, 0), -s * 0.45))
    b.ellipse((0, 0.36, 0.2), 0.12, (0.9, 1.3, 0.7), Quaternion((1, 0, 0), -0.4))      # Bürzel
    def farbe(co, n):
        vorn = stufe(-co.y, 0.06, 0.16)
        bauch_ = vorn * stufe(co.z, 0.12, 0.2) * (1 - stufe(co.z, 0.78, 0.86))
        gesicht_ = stufe(-co.y, 0.16, 0.24) * stufe(co.z, 0.8, 0.86) * (1 - stufe(co.z, 1.14, 1.2)) * (1 - stufe(abs(co.x), 0.22, 0.3))
        return misch(BLAU, HELL, max(bauch_, gesicht_) * (1 - stufe(abs(co.x), 0.36, 0.42)))
    blob_mesh("koerper", b, farbe, eltern=root)
    for s in (-1, 1):   # Schwimmfüße mit Zehen
        kugel(f"fuss{s}", (s * 0.15, -0.16, 0.04), 0.11, material("Fuss", 0xff9a2e), groesse=(1.1, 1.7, 0.4), eltern=root)
        for k in (-1, 0, 1):
            kugel(f"zeh{s}{k}", (s * 0.15 + k * 0.06, -0.31, 0.04), 0.04, material("Fuss", 0xff9a2e), groesse=(1, 1.2, 0.5), eltern=root)
    # roter Schal
    ring("schal", (0, 0.0, 0.74), 0.27, 0.06, material("Schal", 0xe11d48, rau=0.8), groesse=(1, 0.95, 1), eltern=root)
    ring("schalstreifen", (0, 0.0, 0.74), 0.275, 0.03, material("Schalstreifen", 0xfdfcf8, rau=0.8), groesse=(1, 0.95, 1), drehung=(0.2, 0, 0), eltern=root)
    kegel("schalende", (0.14, -0.28, 0.7), 0.07, 0.3, Vector((0.1, -0.15, -1)), material("Schal", 0xe11d48, rau=0.8), flach=0.35, spitze=0.06, eltern=root)
    augen(K, R, 0.34, 0.12, 0.08, root)
    wangen(K, R, 0.7, -0.15, root)
    p, n = auf_kopf(K, R, 0, -0.1, tief=0.9)
    kegel("schnabel", p, 0.1, 0.2, Vector((0, -1, -0.15)), material("Schnabel", GELB, rau=0.4), flach=0.75, eltern=root)
    for k, (x, l) in enumerate([(-0.05, 0.16), (0.0, 0.22), (0.05, 0.16)]):
        kegel(f"kamm{k}", (x, 0.02, K.z + R * 0.92), 0.04, l, Vector((x * 2, 0.1, 1)), material("Kamm", GELB, rau=0.4), stufe_=1, eltern=root)
    return root

def duck():
    root = root_fuer("duck")
    GELB, ORANGE = 0xfde047, 0xfb923c
    b = chibi(Blob(), beine=False, arme=False)
    for s in (-1, 1):
        b.ellipse((s * 0.3, 0.05, 0.5), 0.15, (0.4, 0.8, 0.9), Quaternion((0, 1, 0), -s * 0.4))
    b.ellipse((0, 0.32, 0.36), 0.13, (0.9, 1.1, 0.7), Quaternion((1, 0, 0), -0.5))      # Bürzel
    blob_mesh("koerper", b, lambda co, n: misch(GELB, 0xfef9c3, bauch(co)), eltern=root)
    kugel("schnabel", KOPF + Vector((0, -0.37, -0.08)), 0.13, material("Schnabel", ORANGE, rau=0.4), groesse=(1.1, 0.9, 0.35), eltern=root)
    for s in (-1, 1):
        kugel(f"fuss{s}", (s * 0.13, -0.14, 0.04), 0.1, material("Fuss", ORANGE), groesse=(1.2, 1.9, 0.35), eltern=root)
        for k in (-1, 0, 1):
            kugel(f"zeh{s}{k}", (s * 0.13 + k * 0.06, -0.28, 0.04), 0.035, material("Fuss", ORANGE), groesse=(1, 1.2, 0.5), eltern=root)
    for k in range(3):
        kegel(f"feder{k}", KOPF + Vector(((k - 1) * 0.04, 0.02, KR * 0.95)), 0.035, 0.14, Vector(((k - 1) * 0.3, 0.3, 1)), material("Fell", GELB), stufe_=1, eltern=root)
    for k, x in enumerate((-0.07, 0.0, 0.07)):   # Schwanzfedern
        kegel(f"schwanz{k}", (x, 0.38, 0.4), 0.05, 0.16, Vector((x * 3, 1, 0.9)), material("Fell", GELB), flach=0.5, stufe_=1, eltern=root)
    # kleine Fliege
    for s in (-1, 1):
        kegel(f"fliege{s}", (s * 0.015, -0.27, 0.62), 0.05, 0.12, Vector((s * 1, -0.2, 0.2)), material("Fliege", 0xe11d48, rau=0.5), spitze=0.0, stufe_=1, eltern=root)
    kugel("fliegeknoten", (0, -0.28, 0.62), 0.03, material("Fliege", 0xbe123c, rau=0.5), eltern=root)
    augen(KOPF, KR, 0.38, 0.12, 0.08, root)
    wangen(KOPF, KR, 0.72, -0.15, root)
    return root

def owl():
    root = root_fuer("owl")
    BRAUN, HELL, DUNKEL = 0x92400e, 0xfde68a, 0x5a2a0a
    b = chibi(Blob(), arme=False)
    b.ellipse((0, 0.3, 0.22), 0.14, (1.0, 0.9, 1.3), Quaternion((1, 0, 0), 0.4))     # Schwanz
    def farbe(co, n):
        scheibe = stufe(-(co.y - KOPF.y), 0.24, 0.3) * stufe(co.z, KOPF.z - 0.25, KOPF.z - 0.18)
        c = misch(BRAUN, HELL, max(scheibe, bauch(co) * 0.7))
        schuppen = stufe(math.sin(co.x * 45) * math.sin(co.z * 55), 0.45, 0.8) * bauch(co) * stufe(-co.y, 0.2, 0.26)
        return misch(c, BRAUN, schuppen * 0.7)
    blob_mesh("koerper", b, farbe, eltern=root)
    def fluegel_farbe(co, n):   # dunkle Schwungfedern unten, helle Bänder
        return misch(misch(BRAUN, DUNKEL, 1 - stufe(co.z, 0.3, 0.5)), HELL, stufe(math.sin(co.z * 40), 0.8, 0.95) * 0.5)
    for s in (-1, 1):   # Flügel: flache Schwinge mit drei Federspitzen, leicht abgespreizt
        f = Blob()
        f.ellipse((s * 0.33, 0.06, 0.55), 0.22, (0.22, 0.75, 1.0), Quaternion((0, 1, 0), -s * 0.45))
        for k in range(3):
            f.ellipse((s * (0.42 + k * 0.04), 0.0 + k * 0.08, 0.33 - k * 0.02), 0.09, (0.25, 0.55, 1.2), Quaternion((0, 1, 0), -s * (0.55 + k * 0.12)))
        blob_mesh(f"fluegel{s}", f, fluegel_farbe, glatt=6, ziel_flaechen=2500, eltern=root)
    for s in (-1, 1):
        p, n = auf_kopf(KOPF, KR, s * 0.6, 0.75, tief=0.9)
        kegel(f"federohr{s}", p, 0.07, 0.2, n + Vector((s * 0.2, 0, 0.5)), material("Fell", BRAUN), flach=0.5, vorn=Vector((0, -1, 0)), eltern=root)
        kugel(f"braue{s}", KOPF + Vector((s * 0.13, -0.3, 0.18)), 0.07, material("Fell", DUNKEL), groesse=(1.6, 0.5, 0.5), drehung=Quaternion((0, 1, 0), s * -0.35), eltern=root)
        kugel(f"fussvogel{s}", (s * 0.14, -0.1, 0.05), 0.07, material("Fuss", 0xfacc15), groesse=(1, 1.3, 0.55), eltern=root)
        for k in (-1, 0, 1):
            kegel(f"kralle{s}{k}", (s * 0.14 + k * 0.045, -0.19, 0.045), 0.015, 0.06, Vector((0, -1, -0.2)), material("Kralle", 0x44403c), stufe_=0, eltern=root)
    augen(KOPF, KR, 0.36, 0.06, 0.1, root, iris=0xf59e0b)
    p, n = auf_kopf(KOPF, KR, 0, -0.12, tief=0.95)
    kegel("schnabel", p, 0.05, 0.11, Vector((0, -0.6, -1)), material("Schnabel", 0xfacc15, rau=0.4), eltern=root)
    return root

def parrot():
    root = root_fuer("parrot")
    GRUEN, ROT, BLAU, GELB = 0x22c55e, 0xef4444, 0x3b82f6, 0xfacc15
    b = chibi(Blob(), arme=False)
    for s in (-1, 1):
        b.ellipse((s * 0.31, 0.06, 0.52), 0.2, (0.35, 0.75, 1.0), Quaternion((0, 1, 0), -s * 0.3))
    def farbe(co, n):
        if abs(co.x) > 0.27 and co.z < 0.75: return BLAU
        c = misch(GRUEN, ROT, stufe(co.z, 0.78, 0.86))
        return misch(c, GELB, bauch(co) * 0.6)
    blob_mesh("koerper", b, farbe, eltern=root)
    for k, (f, x) in enumerate(((ROT, -0.07), (BLAU, 0.0), (GELB, 0.07))):
        kugel(f"feder{k}", (x, 0.35, 0.22), 0.25, material("Feder", f), groesse=(0.2, 0.25, 1), drehung=Quaternion((1, 0, 0), 0.5), eltern=root)
    # Hakenschnabel: oben kräftig und nach unten gebogen, darunter ein kleiner Unterschnabel
    p, n = auf_kopf(KOPF, KR, 0, -0.02, tief=0.9)
    kegel("schnabel", p, 0.1, 0.22, Vector((0, -1, -0.15)), material("Schnabel", 0xfef3c7, rau=0.4), biegung=(0, 0.12), flach=0.85, vorn=Vector((0, 0, 1)), eltern=root)
    p2, _ = auf_kopf(KOPF, KR, 0, -0.2, tief=0.92)
    kegel("unterschnabel", p2, 0.06, 0.09, Vector((0, -1, -0.3)), material("Unterschnabel", 0x78716c, rau=0.5), flach=0.8, vorn=Vector((0, 0, 1)), eltern=root)
    for k, x in enumerate((-0.06, 0.0, 0.06)):   # Federhaube
        kegel(f"haube{k}", KOPF + Vector((x, 0.12, KR * 0.9)), 0.05, 0.2, Vector((x * 2, 0.8, 1.0)), material("Haube", ROT), flach=0.5, stufe_=1, eltern=root)
    for k, (x, f) in enumerate(((-0.05, ROT), (0.0, BLAU), (0.05, GELB))):   # lange Schwanzfedern
        kegel(f"langfeder{k}", (x, 0.3, 0.3), 0.035, 0.5, Vector((x * 2, 0.5, -1)), material("Feder", f), flach=0.4, spitze=0.004, stufe_=1, eltern=root)
    augen(KOPF, KR, 0.42, 0.12, 0.075, root)
    return root

def flamingo():
    root = root_fuer("flamingo")
    ROSA, HELL, TIEF = 0xff9ebd, 0xffd9e6, 0xf0608f
    K, R = Vector((0, -0.12, 1.35)), 0.26
    b = Blob()
    b.ellipse((0, 0.06, 0.8), 0.31, (0.95, 1.25, 0.92))                      # rundlicher Rumpf
    b.ellipse((0, 0.4, 0.78), 0.15, (0.8, 1.5, 0.55), Quaternion((1, 0, 0), 0.25))   # Schwanzfedern
    b.kette([(0, 0.0, 0.95), (0, -0.1, 1.07), (0, -0.04, 1.19), (0, -0.1, 1.29)], [0.095, 0.085, 0.08, 0.085])   # dicker S-Hals
    b.kugel(K, R)
    def farbe(co, n):
        c = misch(ROSA, HELL, stufe(-co.y, 0.2, 0.3) * stufe(co.z, 0.6, 0.7) * (1 - stufe(co.z, 0.95, 1.0)))
        return misch(c, TIEF, stufe(co.y, 0.3, 0.4) * stufe(co.z, 0.6, 0.8) * 0.5)
    blob_mesh("koerper", b, farbe, eltern=root)
    def fluegel_farbe(co, n):   # rosa Deckfedern, schwarze Schwungfedern
        return misch(misch(ROSA, TIEF, stufe(abs(co.x), 0.3, 0.45) * 0.6), SCHWARZ, stufe(-co.z, -0.6, -0.5))
    for s in (-1, 1):
        f = Blob()
        f.ellipse((s * 0.28, 0.12, 0.84), 0.22, (0.3, 1.1, 0.85), Quaternion((0, 1, 0), -s * 0.1))
        for k in range(3):
            f.ellipse((s * (0.31 + k * 0.03), 0.18 + k * 0.1, 0.62 - k * 0.03), 0.09, (0.28, 0.6, 1.3), Quaternion((0, 1, 0), -s * (0.1 + k * 0.1)))
        blob_mesh(f"fluegel{s}", f, fluegel_farbe, glatt=6, ziel_flaechen=2500, eltern=root)
    mat = material("Bein", 0xf472b6)
    for s in (-1, 1):
        stab(f"bein{s}", (s * 0.09, 0.05, 0.6), (s * 0.09, 0.0, 0.3), 0.03, mat, eltern=root)
        stab(f"unterbein{s}", (s * 0.09, 0.0, 0.3), (s * 0.09, 0.03, 0.04), 0.024, mat, eltern=root)
        kugel(f"knie{s}", (s * 0.09, 0.0, 0.3), 0.04, material("Knie", TIEF), eltern=root)
        kugel(f"fuss{s}", (s * 0.09, -0.07, 0.03), 0.08, mat, groesse=(1.2, 1.7, 0.3), eltern=root)
        for k in (-1, 1):
            kugel(f"zeh{s}{k}", (s * 0.09 + k * 0.07, -0.14, 0.03), 0.03, mat, groesse=(1, 1.3, 0.5), eltern=root)
    # gebogener Schnabel: heller Ansatz, schwarze Spitze nach unten geknickt
    p, n = auf_kopf(K, R, 0, -0.1, tief=0.9)
    kegel("schnabel", p, 0.075, 0.16, Vector((0, -1, -0.15)), material("Schnabel", 0xfff1e6, rau=0.4), flach=0.8, eltern=root)
    kegel("schnabelspitze", p + Vector((0, -0.15, -0.025)), 0.06, 0.13, Vector((0, -0.55, -1)), material("Spitze", SCHWARZ), flach=0.8, spitze=0.01, eltern=root)
    augen(K, R, 0.4, 0.15, 0.065, root)
    wangen(K, R, 0.72, -0.15, root, groesse=0.045)
    return root

def peacock():
    root = root_fuer("peacock")
    BLAU, GRUEN, TUERKIS = 0x1d4ed8, 0x059669, 0x14b8a6
    b = chibi(Blob(), arme=False)
    b.kette([(0, 0.28, 0.3), (0, 0.5, 0.2), (0, 0.78, 0.1)], [0.1, 0.07, 0.05])      # Schleppe
    blob_mesh("koerper", b, lambda co, n: misch(BLAU, 0x60a5fa, bauch(co) * 0.6), eltern=root)
    def rad(vorn, laenge, anzahl, farbe_, gold):
        for i in range(anzahl):
            a = math.pi * (0.08 + i / (anzahl - 1) * 0.84)
            d = Vector((math.cos(a), 0, math.sin(a)))
            base = Vector((0, 0.3 + (0.02 if vorn else 0.06), 0.42))
            q = Vector((0, 0, 1)).rotation_difference(d)
            kugel(f"rad{vorn}{i}", base + d * laenge * 0.55, 0.2, material("Rad", farbe_, rau=0.5), groesse=(0.2, 0.06, laenge / 0.4 * 0.5), drehung=q, eltern=root)
            spitze = base + d * (laenge * 0.98)
            kugel(f"ring{vorn}{i}", spitze, 0.07, material("Radring", TUERKIS if vorn else 0x0f766e, rau=0.4), groesse=(1, 0.3, 1.3), drehung=q, eltern=root)
            kugel(f"auge{vorn}{i}", spitze, 0.05, material("Radauge", 0x1e3a8a, rau=0.3), groesse=(1, 0.5, 1.3), drehung=q, eltern=root)
            kugel(f"kern{vorn}{i}", spitze + Vector((0, -0.01, 0)), 0.024, material("Radkern", gold, rau=0.3, leucht=0.6), groesse=(1, 0.4, 1.2), drehung=q, eltern=root)
    rad(0, 0.92, 11, 0x0f9f78, 0xfacc15)
    rad(1, 0.72, 9, GRUEN, 0xfde047)
    for k in range(3):
        stab(f"krone{k}", KOPF + Vector(((k - 1) * 0.05, 0.0, KR * 0.95)), KOPF + Vector(((k - 1) * 0.1, 0.03, KR + 0.18)), 0.01, material("Krone", BLAU), eltern=root)
        kugel(f"kronenkugel{k}", KOPF + Vector(((k - 1) * 0.1, 0.03, KR + 0.19)), 0.03, material("Krone", 0x38bdf8, leucht=0.4), eltern=root)
    p, n = auf_kopf(KOPF, KR, 0, -0.08, tief=0.92)
    kegel("schnabel", p, 0.06, 0.14, Vector((0, -1, -0.2)), material("Schnabel", 0xcbd5e1, rau=0.4), eltern=root)
    augen(KOPF, KR, 0.4, 0.12, 0.075, root)
    return root

# ---------- Wassertiere (schweben) ----------
def schwimmer(b, kopf, kr, z=0.55):
    """Runder Kopf vorn (Gesicht sitzt darauf), Körper verjüngt nach hinten, Schwanzstiel steigt an, Seitenflossen"""
    b.kugel(kopf, kr)
    b.ellipse((0, kopf.y + kr * 0.85, z), kr * 0.92, (0.9, 1.5, 0.85))
    b.ellipse((0, kopf.y + kr * 1.7, z + 0.03), kr * 0.6, (0.7, 1.4, 0.7))
    b.kapsel((0, kopf.y + kr * 2.0, z + 0.05), (0, kopf.y + kr * 2.55, z + 0.17), kr * 0.26, kr * 0.15)
    for s in (-1, 1):
        b.ellipse((s * kr * 0.95, kopf.y + kr * 0.4, z - 0.15), 0.2, (1.25, 0.75, 0.2), Quaternion((0, 1, 0), s * 0.5))
    return b

def fluke(b, kopf, kr, z, spannweite=0.3, dicke=0.07):
    """Waagrechte Schwanzflosse, leicht angehoben"""
    for s in (-1, 1):
        b.ellipse((s * spannweite * 0.42, kopf.y + kr * 2.7, z + 0.2), spannweite * 0.42, (1.0, 0.8, dicke / spannweite * 1.8), Quaternion((0, 1, 0), s * 0.18))

def whale():
    root = root_fuer("whale")
    BLAU, HELL = 0x3b82f6, 0xdbeafe
    K, R = Vector((0, -0.2, 0.55)), 0.42
    b = schwimmer(Blob(), K, R)
    fluke(b, K, R, 0.55, 0.62)
    b.ellipse(K + Vector((0, -0.02, -0.22)), 0.3, (1.15, 1.0, 0.5))        # Unterkiefer, breites Maul
    def farbe(co, n):
        pleat = stufe(math.sin(co.y * 38), 0.55, 0.9) * stufe(-(co.z - K.z), 0.16, 0.28) * 0.35
        return misch(misch(BLAU, HELL, stufe(-(co.z - K.z), 0.12, 0.2)), 0x93c5fd, pleat)
    blob_mesh("koerper", b, farbe, eltern=root)
    augen(K, R, 0.5, 0.15, 0.075, root)
    wangen(K, R, 0.8, -0.05, root)
    laecheln("mund", K, R * 1.01, 1.0, -0.12, root, tiefe=0.07, dicke=0.013)
    for k, z in enumerate((1.05, 1.18, 1.3)):   # Fontäne
        kugel(f"fontaene{k}", (0, K.y + 0.05, z), 0.05 + k * 0.02, material("Wasser", 0x7dd3fc, rau=0.1, leucht=0.4), eltern=root)
    for s in (-1, 1):   # Tröpfchen seitlich
        kugel(f"tropfen{s}", (s * 0.14, K.y + 0.05, 1.18), 0.03, material("Wasser", 0x7dd3fc, rau=0.1, leucht=0.4), eltern=root)
    return root

def shark():
    root = root_fuer("shark")
    GRAU, HELL = 0x64748b, 0xf1f5f9
    K, R = Vector((0, -0.18, 0.55)), 0.38
    b = schwimmer(Blob(), K, R)
    # senkrechte Schwanzflosse: oben groß, unten klein
    b.ellipse((0, K.y + R * 2.75, K.z + 0.3), 0.2, (0.2, 0.7, 1.7), Quaternion((1, 0, 0), -0.5))
    b.ellipse((0, K.y + R * 2.6, K.z + 0.0), 0.12, (0.2, 0.7, 1.4), Quaternion((1, 0, 0), 0.5))
    blob_mesh("koerper", b, lambda co, n: misch(misch(GRAU, HELL, stufe(-(co.z - K.z), 0.1, 0.18)), 0x475569, stufe(co.y, K.y + R * 2.4, K.y + R * 2.8) * 0.5), eltern=root)
    flosse = material("Flosse", 0x475569)
    kegel("rueckenflosse", (0, K.y + 0.3, K.z + 0.3), 0.16, 0.38, Vector((0, 0.6, 1)), flosse, flach=0.28, biegung=(0, 0.1), vorn=Vector((1, 0, 0)), eltern=root)
    kegel("rueckenflosse2", (0, K.y + 0.85, K.z + 0.22), 0.07, 0.15, Vector((0, 0.6, 1)), flosse, flach=0.28, vorn=Vector((1, 0, 0)), eltern=root)
    for s in (-1, 1):   # Kiemenschlitze
        for k in range(3):
            kugel(f"kieme{s}{k}", (s * 0.34, K.y + 0.1 + k * 0.06, K.z + 0.02), 0.03, material("Kieme", 0x334155), groesse=(0.3, 0.6, 2.2), eltern=root)
    augen(K, R, 0.5, 0.2, 0.068, root)
    mund_ellipse("mund", K, R, (1, 1, 1), -0.1, 1.3, 0.05, root, dicke=0.013, zaehne=7, zahn_laenge=0.04)
    return root

def dolphin():
    root = root_fuer("dolphin")
    BLAU, HELL = 0x60a5fa, 0xe0f2fe
    K, R = Vector((0, -0.15, 0.56)), 0.36
    SCHNAUZE, SR, SFORM = K + Vector((0, -0.33, -0.08)), 0.11, (0.9, 1.5, 0.65)
    b = schwimmer(Blob(), K, R)
    fluke(b, K, R, 0.56, 0.5)
    b.ellipse(SCHNAUZE, SR, SFORM)
    blob_mesh("koerper", b, lambda co, n: misch(misch(BLAU, HELL, stufe(-(co.z - K.z), 0.06, 0.14)), 0x3b82f6, stufe(co.z, K.z + 0.15, K.z + 0.3) * 0.4), eltern=root)
    kegel("rueckenflosse", (0, K.y + 0.38, K.z + 0.26), 0.13, 0.3, Vector((0, 0.8, 1)), material("Flosse", 0x3b82f6), flach=0.28, biegung=(0, 0.14), vorn=Vector((1, 0, 0)), eltern=root)
    kugel("blasloch", (0, K.y + 0.1, K.z + R * 0.98), 0.03, material("Loch", 0x1e3a8a), groesse=(1.3, 0.8, 0.4), eltern=root)
    augen(K, R, 0.5, 0.18, 0.068, root)
    wangen(K, R, 0.78, -0.02, root, groesse=0.045)
    mund_ellipse("mund", SCHNAUZE, SR, SFORM, -0.015, 2.2, 0.0, root, dicke=0.011)   # Lächeln an der Schnauze entlang
    return root

def octopus():
    root = root_fuer("octopus")
    LILA, HELL, DUNKEL = 0xc084fc, 0xf5d0fe, 0x9333ea
    K, R = Vector((0, 0, 0.82)), 0.38
    b = Blob()
    b.ellipse(K + Vector((0, 0.03, 0.04)), R, (1.0, 1.0, 1.2))
    sauger = []
    for i in range(8):   # dicke Tentakel, außen nach oben eingerollt
        w = i / 8 * math.pi * 2 + math.pi / 8
        d = Vector((math.cos(w), math.sin(w), 0))
        pkt = [K + d * 0.2 + Vector((0, 0, -0.35)), K + d * 0.36 + Vector((0, 0, -0.58)), K + d * 0.5 + Vector((0, 0, -0.72)), K + d * 0.6 + Vector((0, 0, -0.66)), K + d * 0.63 + Vector((0, 0, -0.55))]
        b.kette(pkt, [0.14, 0.115, 0.09, 0.065, 0.045])
        for j in (1, 2, 3):
            sauger.append((i, j, pkt[j] + Vector((0, 0, -0.06)) + d * 0.0))
    def farbe(co, n):
        c = misch(LILA, HELL, stufe(-n.z, 0.3, 0.6) * (1 - stufe(co.z, 0.35, 0.45)))
        fleck = stufe(flecken(co, 9.0, 2.3), 0.2, 0.6) * stufe(co.z, 0.95, 1.05)
        return misch(c, DUNKEL, fleck * 0.55)
    blob_mesh("koerper", b, farbe, eltern=root)
    sm = material("Sauger", 0xfde7ff, rau=0.4)
    for i, j, p in sauger:
        kugel(f"sauger{i}_{j}", p, 0.032 - j * 0.004, sm, groesse=(1, 1, 0.6), eltern=root)
    augen(K, R, 0.36, 0.0, 0.09, root)
    wangen(K, R, 0.7, -0.25, root)
    laecheln("mund", K, R * 1.005, 0.35, -0.35, root, tiefe=0.07)
    return root

def crab():
    root = root_fuer("crab")
    ROT, HELL, DUNKEL = 0xef4444, 0xfecaca, 0xb91c1c
    K = Vector((0, 0, 0.42))
    b = Blob()
    b.ellipse(K, 0.36, (1.45, 1.0, 0.75))
    for s in (-1, 1):
        b.kapsel((s * 0.42, -0.08, 0.45), (s * 0.58, -0.2, 0.62), 0.07)                       # Scherenarme
        for k in range(3):
            b.kapsel((s * 0.38, 0.1 - k * 0.12, 0.35), (s * 0.62, 0.12 - k * 0.14, 0.05), 0.045)  # Beine
    def farbe(co, n):
        c = misch(ROT, HELL, stufe(-n.z, 0.4, 0.7))
        return misch(c, DUNKEL, stufe(flecken(co, 8.0, 4.1), 0.2, 0.6) * stufe(n.z, 0.4, 0.7) * 0.5)
    blob_mesh("koerper", b, farbe, eltern=root)
    schere = material("Schere", 0xdc2626, rau=0.45)
    for s in (-1, 1):
        kugel(f"schere{s}", (s * 0.62, -0.24, 0.72), 0.15, schere, groesse=(0.8, 0.7, 1.0), eltern=root)
        kegel(f"zange{s}", (s * 0.58, -0.3, 0.82), 0.065, 0.2, Vector((s * 0.15, -0.3, 1)), schere, spitze=0.01, eltern=root)
        kegel(f"zange2{s}", (s * 0.68, -0.3, 0.82), 0.065, 0.2, Vector((s * 0.5, -0.3, 1)), schere, spitze=0.01, eltern=root)
        stab(f"stiel{s}", (s * 0.12, -0.12, 0.62), (s * 0.15, -0.14, 0.82), 0.025, material("Panzer", ROT), eltern=root)
        kugel(f"stielauge{s}", (s * 0.15, -0.15, 0.86), 0.07, material("Panzer", ROT), eltern=root)
        for k in range(3):   # Beinspitzen
            kugel(f"fussspitze{s}{k}", (s * 0.62, 0.12 - k * 0.14, 0.05), 0.04, material("Panzer", DUNKEL), eltern=root)
    for s in (-1, 1):
        auge(f"auge{s}", Vector((s * 0.15, -0.15, 0.86)), 0.07, s * 0.15, 0.1, 0.045, eltern=root)
    laecheln("mund", K, 0.37, 0.6, -0.1, root, tiefe=0.05)
    return root

def turtle():
    root = root_fuer("turtle")
    HAUT_, PANZER, RAND = 0x84cc16, 0x65a30d, 0xfef08a
    b = chibi(Blob())
    blob_mesh("koerper", b, lambda co, n: misch(HAUT_, 0xd9f99d, bauch(co)), eltern=root)
    p = Blob(); p.ellipse((0, 0.24, 0.52), 0.4, (1.12, 0.72, 1.15))
    def panzer(co, n):
        waben = abs(math.sin(co.x * 13) * math.sin(co.z * 13 + co.x * 5))
        if co.y < 0.12: return rgb_d(RAND)
        return misch(0x7c9a2b, 0x3f5212, stufe(waben, 0.82, 0.92))
    blob_mesh("panzer", p, panzer, glatt=8, ziel_flaechen=4000, eltern=root)
    b2 = Blob(); b2.kette([(0, 0.42, 0.2), (0, 0.5, 0.15)], [0.06, 0.035])
    blob_mesh('schwanz', b2, mat=material('Haut2', 0x84cc16, rau=0.6), glatt=4, ziel_flaechen=800, eltern=root)
    pfoten(root, HAUT_)
    gesicht_tier(root, iris=0x713f12)
    return root

def axolotl():
    root = root_fuer("axolotl")
    ROSA, HELL, MAGENTA = 0xffa6c9, 0xffe0ee, 0xe0458f
    K, R = Vector((0, -0.02, 0.92)), 0.34
    b = Blob()
    b.ellipse(K, R, (1.28, 1.0, 0.9))
    b.ellipse((0, 0.06, 0.45), 0.29, (0.92, 1.0, 1.05))
    for s in (-1, 1):
        b.kapsel((s * 0.2, -0.1, 0.3), (s * 0.27, -0.16, 0.08), 0.07)
        b.kapsel((s * 0.18, 0.18, 0.28), (s * 0.24, 0.2, 0.07), 0.075)
    b.ellipse((0, 0.42, 0.32), 0.3, (0.22, 1.0, 0.55), Quaternion((1, 0, 0), 0.35))
    for s in (-1, 1):
        for k, w in enumerate((0.55, 0.15, -0.25)):
            a = Vector((s * 0.38, 0.06, K.z + 0.08 + k * 0.02))
            d = Vector((s * math.cos(w), 0.1, math.sin(w))).normalized()
            b.kapsel(a, a + d * 0.3, 0.045, 0.035)
            for j in range(1, 4):
                q = a + d * (0.1 * j)
                b.kugel(q + Vector((0, 0, 0.035)), 0.035).kugel(q - Vector((0, 0, 0.035)), 0.03)
    def farbe(co, n):
        kieme = stufe(abs(co.x), 0.44, 0.5) * stufe(co.z, 0.8, 0.86)
        bauch_ = stufe(-co.y, 0.12, 0.22) * (1 - stufe(co.z, 0.66, 0.74)) * stufe(co.z, 0.1, 0.16)
        return misch(misch(ROSA, HELL, bauch_), MAGENTA, kieme)
    blob_mesh("koerper", b, farbe, eltern=root)
    for k in range(5):   # Rückenkamm
        kegel(f'kamm{k}', (0, 0.12 + k * 0.07, 0.68 - k * 0.07), 0.06, 0.12, Vector((0, 0.3, 1)), material('Kamm', MAGENTA, rau=0.6), flach=0.3, stufe_=1, eltern=root)
    augen(K, R * 1.1, 0.5, 0.18, 0.06, root)
    wangen(K, R * 1.2, 0.85, -0.2, root, farbe=0xff6a9a, groesse=0.055)
    laecheln("mund", K, R * 1.03, 1.1, -0.18, root, farbe=0x7a1f45, tiefe=0.12)
    return root

# ---------- Insekten, Reptilien ----------
def bee():
    root = root_fuer("bee")
    GELB = 0xfacc15
    b = chibi(Blob(), rumpf=0.34)
    def farbe(co, n):
        if co.z > 0.72: return GELB
        return misch(GELB, SCHWARZ, stufe(math.sin(co.z * 30), 0.2, 0.5))
    blob_mesh("koerper", b, farbe, eltern=root)
    fluegel = material("Fluegel", 0xe0f2fe, rau=0.1, alpha=0.55)
    for s in (-1, 1):
        kugel(f"fluegel{s}", (s * 0.28, 0.3, 0.75), 0.24, fluegel, groesse=(1, 0.12, 0.65), drehung=Quaternion((0, 1, 0), s * -0.6), eltern=root)
        stab(f"fuehler{s}", KOPF + Vector((s * 0.1, 0, KR * 0.9)), KOPF + Vector((s * 0.2, -0.05, KR + 0.22)), 0.012, material("Fuehler", SCHWARZ), eltern=root)
        kugel(f"fuehlerkugel{s}", KOPF + Vector((s * 0.2, -0.05, KR + 0.24)), 0.035, material("Fuehler", SCHWARZ), eltern=root)
    kegel("stachel", (0, 0.32, 0.35), 0.04, 0.12, Vector((0, 1, -0.3)), material("Stachel", SCHWARZ), stufe_=0, eltern=root)
    for k in range(10):   # Fellkragen
        w = k / 10 * math.pi * 2
        kugel(f'kragen{k}', (math.cos(w) * 0.22, math.sin(w) * 0.2, 0.68), 0.07, material('Fellkragen', 0xfef08a, rau=0.9), eltern=root)
    gesicht_tier(root)
    return root

def butterfly():
    root = root_fuer("butterfly")
    ORANGE, SCHW = 0xfb923c, 0x292524
    K, R = Vector((0, 0, 0.95)), 0.3
    b = Blob()
    b.kugel(K, R)
    b.ellipse((0, 0.05, 0.66), 0.17, (1.0, 1.0, 1.15))                  # rundlicher Brustkorb
    b.kapsel((0, 0.08, 0.6), (0, 0.16, 0.18), 0.14, 0.07)               # Hinterleib
    def koerper(co, n):
        if co.z > 0.76: return rgb_d(0x57534e)
        return misch(0x57534e, 0xe7e5e4, stufe(math.sin(co.z * 55), 0.3, 0.7) * 0.7 * stufe(co.y, 0.04, 0.08))
    blob_mesh("koerper", b, koerper, eltern=root)
    def fluegel_farbe(co, n):
        x = abs(co.x)
        d = min(math.hypot(x - 0.38, co.z - 0.85) / 0.3, math.hypot(x - 0.3, co.z - 0.45) / 0.22)
        rand = stufe(d, 0.68, 0.78)
        punkt = (1 - stufe(abs(math.sin(math.atan2(co.z - 0.65, x - 0.3) * 7)), 0.0, 0.35)) * stufe(d, 0.84, 0.88) * (1 - stufe(d, 0.96, 1.0))
        ader = stufe(abs(math.sin(math.atan2(co.z - 0.65, x - 0.05) * 9)), 0.0, 0.08) * (1 - rand) * 0.55
        c = misch(ORANGE, SCHW, max(rand, ader))
        return misch(c, WEISS, punkt)
    for s in (-1, 1):
        f = Blob()
        f.ellipse((s * 0.4, 0.18, 0.88), 0.34, (1.0, 0.1, 0.85), Quaternion((0, 0, 1), s * -0.3))
        f.ellipse((s * 0.3, 0.2, 0.43), 0.25, (1.0, 0.1, 0.95), Quaternion((0, 0, 1), s * 0.2))
        f.ellipse((s * 0.3, 0.2, 0.22), 0.07, (0.8, 0.1, 2.0), Quaternion((0, 1, 0), s * 0.2))      # Schwänzchen
        blob_mesh(f"fluegel{s}", f, fluegel_farbe, voxel=0.009, glatt=4, ziel_flaechen=3500, eltern=root)
        stab(f"fuehler{s}", K + Vector((s * 0.08, -0.05, R * 0.9)), K + Vector((s * 0.2, -0.12, R + 0.25)), 0.01, material("Fuehler", SCHW), eltern=root)
        kugel(f"fuehlerkugel{s}", K + Vector((s * 0.2, -0.12, R + 0.27)), 0.04, material("Fuehler", SCHW), eltern=root)
    augen(K, R, 0.36, 0.05, 0.075, root)
    wangen(K, R, 0.72, -0.2, root, groesse=0.045)
    laecheln("mund", K, R * 1.01, 0.3, -0.3, root, tiefe=0.06)
    return root

def frog():
    root = root_fuer("frog")
    GRUEN, HELL = 0x4ade80, 0xd9f99d
    K, R, FORM = Vector((0, -0.02, 0.82)), 0.35, (1.3, 1.0, 0.82)
    b = Blob()
    b.ellipse(K, R, FORM)
    b.ellipse((0, 0.05, 0.4), 0.28, (1.0, 1.0, 0.9))
    domes = [K + Vector((s * 0.2, -0.04, 0.25)) for s in (-1, 1)]
    for d in domes:
        b.kugel(d, 0.13)
    for s in (-1, 1):
        b.kapsel((s * 0.22, -0.08, 0.45), (s * 0.3, -0.16, 0.25), 0.06)
        b.kapsel((s * 0.22, 0.05, 0.2), (s * 0.4, -0.1, 0.05), 0.08)
        b.ellipse((s * 0.42, -0.16, 0.03), 0.09, (1.2, 1.3, 0.35))
    blob_mesh("koerper", b, lambda co, n: misch(GRUEN, HELL, max(bauch(co, oben=0.72), stufe(-co.y, 0.3, 0.36) * (1 - stufe(co.z, 0.78, 0.82)))), eltern=root)
    for s, d in zip((-1, 1), domes):
        auge(f"auge{s}", d, 0.13, s * 0.2, 0.25, 0.075, eltern=root)
    for s in (-1, 1):   # Wangen genau auf dem breiten Kopf
        p, n = auf_ellipse(K, R, FORM, s * 0.75, -0.06)
        kugel(f"wange{s}", p, 0.055, material("Wange", 0xff8a9a, rau=0.8), groesse=(1, 0.3, 0.7), drehung=richtung_q(n), eltern=root)
    for k, (x, z) in enumerate(((-0.12, 0.95), (0.1, 0.9), (0.2, 0.55), (-0.18, 0.5))):   # Rückenflecken
        kugel(f'fleck{k}', (x, 0.3 if z < 0.7 else 0.3, z), 0.05, material('Fleck', 0x16a34a, rau=0.7), groesse=(1, 0.3, 1), eltern=root)
    mund_ellipse("mund", K, R, FORM, -0.06, 1.7, 0.06, root, dicke=0.014)
    return root

def dino():
    root = root_fuer("dino")
    TUERKIS, HELL, ORANGE = 0x2dd4bf, 0xccfbf1, 0xfb923c
    SCHNAUZE, SR, SFORM = KOPF + Vector((0, -0.27, -0.1)), 0.19, (1.15, 1.3, 0.78)   # lange Schnauze
    b = chibi(Blob())
    b.ellipse(SCHNAUZE, SR, SFORM)
    b.kette([(0, 0.32, 0.32), (0, 0.5, 0.24), (0, 0.68, 0.16), (0, 0.82, 0.12)], [0.15, 0.11, 0.08, 0.05])
    def farbe(co, n):
        kinn = stufe(-(co.z - SCHNAUZE.z), 0.04, 0.1) * stufe(-co.y, 0.3, 0.36)
        return misch(TUERKIS, HELL, max(bauch(co), kinn))
    blob_mesh("koerper", b, farbe, eltern=root)
    zacken = material("Zacken", ORANGE, rau=0.5)
    for k, (z0, r0, e, g) in enumerate([(KOPF, KR, 1.35, 1.0), (KOPF, KR, 0.95, 1.0), (KOPF, KR, 0.5, 0.9),
                                         (Vector((0, 0.05, 0.45)), 0.31, 0.6, 0.9), (Vector((0, 0.05, 0.45)), 0.31, 0.15, 0.8)]):
        n = Vector((0, math.cos(e), math.sin(e)))
        kegel(f"zacke{k}", Vector(z0) + n * r0 * 0.95, 0.06 * g, 0.15 * g, n, zacken, segmente=8, stufe_=1, eltern=root)
    for s in (-1, 1):   # Krallen
        for k in (-1, 0, 1):
            kegel(f'kralle{s}{k}', (s * 0.14 + k * 0.04, -0.17, 0.05), 0.016, 0.06, Vector((0, -1, 0)), material('Kralle', 0xfef3c7), stufe_=0, eltern=root)
    augen(KOPF, KR, 0.42, 0.2, 0.08, root, iris=0xf97316)
    wangen(KOPF, KR, 0.78, -0.08, root)
    # breites Grinsen entlang der Schnauze, mit spitzen Zähnchen oben
    mund_ellipse("mund", SCHNAUZE, SR, SFORM, -0.05, 2.4, 0.02, root, dicke=0.013, zaehne=6, zahn_laenge=0.045)
    for s in (-1, 1):
        kugel(f"nuester{s}", SCHNAUZE + Vector((s * 0.05, -SR * SFORM[1] * 0.92, 0.07)), 0.016, material("Nase", 0x115e59), eltern=root)
    return root

TIERE = {"tier_" + f.__name__: f for f in (cat, dog, fox, frog, panda, koala, tiger, lion, cow, pig, penguin, duck, owl, octopus, butterfly,
                                           unicorn, bee, turtle, dino, whale, shark, dolphin, otter, sloth, hedgehog, crab, parrot, flamingo, peacock, axolotl)}
