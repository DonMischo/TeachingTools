"""Kartenbilder der Gebietsbauten aus denselben Sculta-Modellen wie die 3D-Ansicht → pixelbauten/<name>.png und anker.json.

Schräg von vorn und oben (orthografisch), 16 px je Feld; karte_malen.py zieht den Umriss und verdoppelt auf 32 px.
anker: wo im Bild der Ursprung des Modells liegt, damit das Bild genau dort steht, wo das 3D-Modell steht.
Aufruf: blender -b --factory-startup --python scripts/bestiarium/pixel_bauten.py
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Vector

HIER = os.path.dirname(os.path.abspath(__file__))
SCULTA, ZIEL = os.path.join(HIER, "modelle", "sculta"), os.path.join(HIER, "pixelbauten")
NEIGUNG, JE_FELD, RAND = math.radians(38), 16, 2
# Farbe der Teile, die das Spiel sonst einfärbt (wie gebietsbau in drei/szene.ts)
DACH = {"meer_leuchtturm": (0.75, 0.22, 0.17), "meer_mast": (0.54, 0.35, 0.20), "eis_haus": (0.54, 0.35, 0.20), "himmel_haus": (0.25, 0.53, 0.85),
        "regen_tempel": (0.24, 0.56, 0.45), "wueste_turm": (0.90, 0.68, 0.22)}
TUCH = {"meer_mast": (0.95, 0.92, 0.84)}
NAMEN = ["wueste_turm", "meer_leuchtturm", "meer_mast", "eis_iglu", "eis_haus", "himmel_turm", "himmel_haus", "regen_tempel"]


def srgb_zu_linear(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


os.makedirs(ZIEL, exist_ok=True)
anker = {}
for name in NAMEN:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SCULTA, "gebiet_" + name + ".glb"))
    bpy.context.view_layer.update()
    sz = bpy.context.scene
    ecken = []
    for o in [o for o in sz.objects if o.type == "MESH"]:
        teil = o.name.split("_")[0]
        for slot in o.material_slots:
            m = slot.material
            knoten = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.use_nodes else None
            farbe = tuple(knoten.inputs["Base Color"].default_value)[:3] if knoten else (0.8, 0.8, 0.8)
            if teil == "dach" and name in DACH:
                farbe = srgb_zu_linear(DACH[name])
            if teil == "tuch" and name in TUCH:
                farbe = srgb_zu_linear(TUCH[name])
            if teil == "licht":
                farbe = srgb_zu_linear((1.0, 0.84, 0.45))
            m.diffuse_color = (*farbe, 1.0)
        bm = bmesh.new()   # alles unter dem Boden abschneiden (Iglukern, Wolken)
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
        bm.transform(o.matrix_world.inverted())
        bm.to_mesh(o.data)
        bm.free()
        ecken += [o.matrix_world @ v.co for v in o.data.vertices]
    ecken = [p for p in ecken if p.z >= -0.01]
    hoch = Vector((0, math.sin(NEIGUNG), math.cos(NEIGUNG)))
    vorn = Vector((0, math.cos(NEIGUNG), -math.sin(NEIGUNG)))
    us, vs = [p.x for p in ecken], [p.dot(hoch) for p in ecken]
    links, rechts = math.floor(min(us) * JE_FELD) - RAND, math.ceil(max(us) * JE_FELD) + RAND
    unten, oben = math.floor(min(vs) * JE_FELD) - RAND, math.ceil(max(vs) * JE_FELD) + RAND
    b, h = rechts - links, oben - unten
    cam = bpy.data.cameras.new("c")
    cam.type, cam.ortho_scale = "ORTHO", max(b, h) / JE_FELD
    ko = bpy.data.objects.new("c", cam)
    sz.collection.objects.link(ko)
    mitte = Vector(((links + rechts) / 2 / JE_FELD, 0, 0)) + hoch * ((unten + oben) / 2 / JE_FELD)
    ko.location = mitte - vorn * 30
    ko.rotation_euler = (math.radians(90) - NEIGUNG, 0, 0)
    sz.camera = ko
    sz.render.engine = "BLENDER_WORKBENCH"
    sz.display.shading.light, sz.display.shading.color_type = "STUDIO", "MATERIAL"
    sz.display.shading.show_cavity = True
    sz.display.render_aa = "OFF"
    sz.view_settings.view_transform = "Standard"
    sz.render.film_transparent = True
    sz.render.resolution_x, sz.render.resolution_y = b, h
    sz.render.image_settings.file_format, sz.render.image_settings.color_mode = "PNG", "RGBA"
    sz.render.filepath = os.path.join(ZIEL, name + ".png")
    bpy.ops.render.render(write_still=True)
    anker[name] = [-links, oben]
with open(os.path.join(ZIEL, "anker.json"), "w", encoding="utf-8") as f:
    json.dump(anker, f, indent=1)
print("pixelbauten:", len(anker))
