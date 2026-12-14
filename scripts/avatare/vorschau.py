"""
Zeichnet fertige Avatar-.glb nebeneinander (Vorderansicht, Eevee) in ein Bild – zum Prüfen der Modelle.

  blender -b --factory-startup --python scripts/avatare/vorschau.py -- <bild.png> <datei.glb> [...]
Optional: Umgebungsvariable VORSCHAU_ZEILE=<n> Figuren je Zeile (Standard 7), VORSCHAU_NAH=1 für Kopf-und-Schulter-Ausschnitt.
"""
import bpy, os, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
bild, dateien = argv[0], argv[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
je_zeile = int(os.environ.get("VORSCHAU_ZEILE", "7"))
nah = os.environ.get("VORSCHAU_NAH") == "1"
GRUPPE = int(os.environ.get("VORSCHAU_GRUPPE", "1"))   # je GRUPPE aufeinanderfolgende Dateien stehen übereinander (Figur mit Frisur/Zubehör)
ABSTAND = 1.2 if not nah else 0.95
ZEILENHOEHE = 1.9 if not nah else 1.3
for i, d in enumerate(dateien):
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=d)
    neu = [o for o in bpy.data.objects if o not in vorher]
    slot = i // GRUPPE
    spalte, zeile = slot % je_zeile, slot // je_zeile
    for o in neu:
        if o.parent is None:
            o.location = (spalte * ABSTAND, 0, -zeile * ZEILENHOEHE)
            o.rotation_mode = "XYZ"
            o.rotation_euler = (0, 0, math.radians(float(os.environ.get("VORSCHAU_DREH", "0"))))
plaetze = (len(dateien) - 1) // GRUPPE + 1
zeilen = (plaetze - 1) // je_zeile + 1
spalten = min(plaetze, je_zeile)
mitte = Vector(((spalten - 1) * ABSTAND / 2, 0, 0.55 - (zeilen - 1) * ZEILENHOEHE / 2 if not nah else 1.05 - (zeilen - 1) * ZEILENHOEHE / 2))
kd = bpy.data.cameras.new("k"); kd.type = "ORTHO"
BW, BH = spalten * ABSTAND * 1.05, zeilen * ZEILENHOEHE * 1.05
kd.ortho_scale = max(BW, BH)
kam = bpy.data.objects.new("k", kd); bpy.context.scene.collection.objects.link(kam)
kam.location = mitte + Vector((0, -30, 0))
kam.rotation_euler = (math.radians(90), 0, 0)
bpy.context.scene.camera = kam
w = bpy.data.worlds.new("w"); w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.72, 0.8, 0.9, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.1
bpy.context.scene.world = w
for pos, e in (((3, -6, 8), 3.0), ((-4, -5, 4), 1.2)):
    l = bpy.data.lights.new("l", "SUN"); l.energy = e
    o = bpy.data.objects.new("l", l); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (math.radians(55), 0, math.radians(30 if pos[0] > 0 else -40))
sc = bpy.context.scene
for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
    try:
        sc.render.engine = eng; break
    except TypeError:
        pass
sc.render.resolution_x = int(1600 * BW / max(BW, BH)); sc.render.resolution_y = int(1600 * BH / max(BW, BH))
sc.render.filepath = bild
bpy.ops.render.render(write_still=True)
print("BILD", bild)
