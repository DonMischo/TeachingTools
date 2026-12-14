"""Prüfbilder des Bausatzes aus der Sicht des Spiels (hohe Dreiviertelsicht von Süden), mit Wiese, Sonne und den
Farben, die das Spiel Dächern, Kronen und Tüchern gibt. Nur zum Ansehen.

Aufruf:
    blender -b --factory-startup --python scripts/bestiarium/modelle/pruefbild.py -- <bestiarium.glb> <zielordner> [gruppe …]
Gruppen: burg, verstecke, burgstadt, gebirge, einzeln (jedes Versteck groß), oder Modellnamen.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
GLB, ZIEL, WAHL = ARGS[0], os.path.abspath(ARGS[1]), ARGS[2:] or ["burg", "verstecke", "burgstadt"]

VERSTECKE = ["uralt", "baumhoehle", "wurzelhoehle", "hohlstamm", "hoehleneingang", "felsnadel", "steinkreis", "pilzring", "quelle",
             "dickicht", "ruinenbogen", "kristall", "tropfstein", "truhe", "mimik"]
GEBIRGE = ["gipfel1", "gipfel2", "findling", "berghoehle", "stollen", "berghuette", "steinmann", "wegweiser", "bergkiefer", "schneetanne",
           "gipfelkreuz", "lagerfeuer"]
BURGSTADT = ["wehrturm", "fahne", "laterne", "karren", "heu", "kornfeld", "kai", "brunnen", "m_treppe", "m_treppe_ab"]
TEILE = ("wand", "ding", "stamm", "dach", "krone", "tuch", "licht", "wasser")
TON = {"dach": (0x5d, 0x64, 0x80), "krone": (0x4f, 0xae, 0x4a), "tuch": (0xc0, 0x39, 0x2b)}   # Schiefer, Eiche, Rot


def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def stoff(name, ton=None, glut=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.9
    farbe = nt.nodes.new("ShaderNodeVertexColor")
    aus = farbe.outputs["Color"]
    if ton:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(aus, mix.inputs["A"])
        mix.inputs["B"].default_value = (*[lin(c) for c in ton], 1.0)
        aus = mix.outputs["Result"]
    nt.links.new(aus, bsdf.inputs["Base Color"])
    if glut:
        nt.links.new(aus, bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.6
    return m


def teil_von(name):
    for t in TEILE:
        if name.endswith("_" + t):
            return name[:-len(t) - 1], t
    return name, "ding"


def bild(namen, datei, je_zeile, abstand, breit=1800, hoch=1200):
    szene = bpy.context.scene
    kopien = []
    for i, n in enumerate(namen):
        for o in MODELLE.get(n, []):
            k = o.copy()
            k.hide_render = False
            k.location = ((i % je_zeile) * abstand, -(i // je_zeile) * abstand, 0)
            szene.collection.objects.link(k)
            kopien.append(k)
    bpy.context.view_layer.update()
    ecken = [k.matrix_world @ Vector(c) for k in kopien for c in k.bound_box]
    lo = Vector([min(e[i] for e in ecken) for i in range(3)])
    hi = Vector([max(e[i] for e in ecken) for i in range(3)])
    kam = szene.camera
    kam.rotation_euler = (math.radians(52), 0, 0)
    r = kam.rotation_euler.to_matrix()
    rechts, oben = r @ Vector((1, 0, 0)), r @ Vector((0, 1, 0))
    us = [e.dot(rechts) for e in ecken]
    vs = [e.dot(oben) for e in ecken]
    mitte = rechts * (min(us) + max(us)) / 2 + oben * (min(vs) + max(vs)) / 2
    kam.location = mitte + r @ Vector((0, 0, 80))
    kam.data.ortho_scale = max((max(us) - min(us)) * 1.06, (max(vs) - min(vs)) * 1.06 * breit / hoch)
    szene.render.resolution_x, szene.render.resolution_y = breit, hoch
    szene.render.filepath = datei
    bpy.ops.render.render(write_still=True)
    for k in kopien:
        bpy.data.objects.remove(k)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
STOFFE = {t: stoff(t, TON.get(t), glut=t == "licht") for t in TEILE}
MODELLE = {}
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    modell, t = teil_von(o.name)
    o.data.materials.clear()
    o.data.materials.append(STOFFE[t])
    o.hide_render = True
    MODELLE.setdefault(modell, []).append(o)
szene = bpy.context.scene
wiese = bpy.data.materials.new("wiese")
wiese.use_nodes = True
next(n for n in wiese.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (lin(0x86), lin(0xb8), lin(0x58), 1)
bpy.ops.mesh.primitive_plane_add(size=400)
bpy.context.object.data.materials.append(wiese)
sonne = bpy.data.lights.new("sonne", "SUN")
sonne.energy, sonne.angle = 3.2, math.radians(4)
so = bpy.data.objects.new("sonne", sonne)
so.rotation_euler = (math.radians(48), 0, math.radians(-38))
szene.collection.objects.link(so)
welt = bpy.data.worlds.new("welt")
welt.use_nodes = True
welt.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.85, 1.0, 1)
welt.node_tree.nodes["Background"].inputs[1].default_value = 0.9
szene.world = welt
kd = bpy.data.cameras.new("kamera")
kd.type = "ORTHO"
kd.clip_end = 300
szene.camera = bpy.data.objects.new("kamera", kd)
szene.collection.objects.link(szene.camera)
try:
    szene.render.engine = "BLENDER_EEVEE"
except TypeError:
    szene.render.engine = "BLENDER_EEVEE_NEXT"
szene.view_settings.view_transform = "Standard"
os.makedirs(ZIEL, exist_ok=True)
for w in WAHL:
    if w == "burg":
        bild(["burg"], os.path.join(ZIEL, "burg.png"), 1, 14)
    elif w == "verstecke":
        bild(VERSTECKE, os.path.join(ZIEL, "verstecke.png"), 5, 6.6, 2400, 1900)
    elif w == "burgstadt":
        bild(BURGSTADT, os.path.join(ZIEL, "burgstadt.png"), 5, 3.4, 2000, 1100)
    elif w == "gebirge":
        bild(GEBIRGE, os.path.join(ZIEL, "gebirge.png"), 4, 6.4, 2400, 1900)
    elif w == "einzeln":
        for n in VERSTECKE + BURGSTADT:
            bild([n], os.path.join(ZIEL, f"{n}.png"), 1, 5, 900, 900)
    else:
        bild([w], os.path.join(ZIEL, f"{w}.png"), 1, 5, 1100, 1000)
