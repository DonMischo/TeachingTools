"""
Bausteine für die Figurenwahl »Anpassen«: Frisuren und Zubehör als kleine, unbewegte .glb.

Das Spiel (components/gebaeude/anpassen.ts) hängt sie an die Knochen »head« und »spine_02« der Spielerfiguren:
alle Teile liegen im Koordinatensystem der Figur (Ruhelage), die Frisuren im Material »Haar« (das Spiel färbt es um).

Aufruf: blender -b --factory-startup --python scripts/avatare/anpassen.py -- <zielordner> [name ...]
Namen: haar_<stil>, zubehoer_<id>.   Gesichter: gesicht_ebenen.py.
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from basis import leeren, export, wurzel, material, kugel, kegel, stab, bogen
from menschen import KOPF, KR, haare, ring
from npcs import frisur, brille, kopfhoerer, blume, schal, rucksack, umhang, quader, bogen_punkte

V = Vector
HAAR_STANDARD = 0x4a2c17
BAND = 0xe11d48

STILE = ("kurz", "wuschel", "spitz", "schwung", "bob", "lang", "zopf", "pferd", "zwilling", "dutts", "seitenzopf")

def haar_stil(stil):
    def bau():
        root = wurzel("haar_" + stil)
        if stil in ("kurz", "lang", "zopf"):
            haare(root, HAAR_STANDARD, stil, pony=4)
        else:
            frisur(root, HAAR_STANDARD, stil, akzent=BAND)
        return root
    return bau

def brille_eckig(root, farbe=0x23232f):
    """Eckige Brille: Rahmen aus vier schmalen Leisten je Glas, Steg und Bügel"""
    m = material("Brille", farbe, rau=0.35, metall=0.3)
    for s in (-1, 1):
        cx, cz = s * 0.105, KOPF.z - 0.01
        y = -0.298
        b, h, d = 0.15, 0.115, 0.014
        for name, (dx, dz, w, hh) in {"o": (0, h / 2, b, d), "u": (0, -h / 2, b, d), "l": (-b / 2, 0, d, h), "r": (b / 2, 0, d, h)}.items():
            quader(f"brille{name}{s}", (cx + dx, y, cz + dz), (w, 0.016, hh), m, drehung=(0, 0, s * 0.35), eltern=root, rund=0.004)
        stab(f"buegel{s}", V((cx + s * b / 2, y + 0.02, cz)), V((s * 0.31, 0.0, cz)), 0.007, m, eltern=root)
    stab("steg", V((-0.03, -0.302, KOPF.z)), V((0.03, -0.302, KOPF.z)), 0.008, m, eltern=root)

def katzenohren(root, innen=0xffa3b8):
    """Katzenohren auf dem Kopf (Haarfarbe), mit Innenohr und schmalem Reif"""
    fell = material("Haar", HAAR_STANDARD, rau=0.5)
    ein = material("Band", innen, rau=0.6)
    for s in (-1, 1):
        fuss = KOPF + V((s * 0.17, -0.02, 0.24))
        kegel(f"ohr{s}", fuss, 0.105, 0.24, V((s * 0.45, -0.1, 1)), fell, flach=0.55, segmente=12, spitze=0.0, stufe_=1, eltern=root)
        kegel(f"ohrinnen{s}", fuss + V((s * 0.01, -0.04, 0.02)), 0.065, 0.16, V((s * 0.45, -0.1, 1)), ein, flach=0.4, segmente=10, spitze=0.0, stufe_=1, eltern=root)
    bogen("reif", bogen_punkte(KOPF + V((0, 0.03, 0.0)), 0.31, -1.0, 1.0), 0.016, material("Reif", 0x23232f, rau=0.4), eltern=root)

def blume_spange(root):
    blume(root, KOPF + V((0.2, -0.2, 0.25)), 0xff7eb6, 0xffe066, 0.045)
    blume(root, KOPF + V((0.27, -0.15, 0.17)), 0xffffff, 0xffd166, 0.03)
    for k in range(2):
        kegel(f"blatt{k}", KOPF + V((0.2, -0.2, 0.2)), 0.035, 0.12, V((0.7 + k * 0.4, -0.3, -0.3 - k * 0.3)), material("Blatt", 0x4caf50, rau=0.6), flach=0.3, stufe_=1, eltern=root)

def kopfhoerer_neon(root):
    kopfhoerer(root, 0x24d6c9, 0x23232f)

def schal_rot(root):
    schal(root, 0xe11d48, lang=0.3)
    ring("streifen", V((0, -0.015, 0.855)), 0.136, 0.025, material("Schalstreifen", 0xfdf1dc, rau=0.8), drehung=(0.12, 0, 0), eltern=root)

def rucksack_blau(root):
    rucksack(root, 0x2a6f8f, 1.0, tasche=0x1e4f66)

def umhang_lila(root):
    umhang(root, 0x6d3fc0, 0xf2c14e, kragen=0xfdfcf8, laenge=0.62, breite=0.2)

ZUBEHOER = {"kopfhoerer": kopfhoerer_neon, "katzenohren": katzenohren, "blume": blume_spange,
            "brille_rund": lambda r: brille(r, 0x23232f, 0.09), "brille_eckig": brille_eckig,
            "schal": schal_rot, "rucksack": rucksack_blau, "umhang": umhang_lila}

def zubehoer(k, f):
    def bau():
        root = wurzel("zubehoer_" + k)
        f(root)
        return root
    return bau

TEILE = {**{"haar_" + s: haar_stil(s) for s in STILE}, **{"zubehoer_" + k: zubehoer(k, f) for k, f in ZUBEHOER.items()}}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:]
    ziel, namen = argv[0], argv[1:] or list(TEILE)
    os.makedirs(ziel, exist_ok=True)
    for name in namen:
        leeren()
        root = TEILE[name]()
        bpy.context.view_layer.update()
        export(root, os.path.join(ziel, name + ".glb"))
        print("FERTIG", name, flush=True)
