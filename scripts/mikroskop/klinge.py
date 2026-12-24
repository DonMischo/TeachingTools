"""Rasierklinge (zweischneidig, 43 x 22 mm) freigestellt als frontend/public/mikroskop/klinge.webp.

  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P scripts/mikroskop/klinge.py -- <ordner>
  python scripts/mikroskop/webp.py <ordner>     (schneidet klinge.png zu und wandelt sie um)
"""
import math
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
sys.dont_write_bytecode = True

import numpy as np
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
import gemeinsam as g

DICK = 0.14          # halbe Dicke in mm (etwas kraeftiger als echt, damit die Kante lesbar bleibt)


def umriss():
    rechts = [(19.0, 9.3), (19.0, 8.3), (21.0, 7.6), (21.5, 6.9), (21.5, 3.3), (21.0, 2.8), (19.7, 2.6),
              (19.7, -2.6), (21.0, -2.8), (21.5, -3.3), (21.5, -6.9), (21.0, -7.6), (19.0, -8.3), (19.0, -9.3)]
    return rechts + [(-x, y) for x, y in reversed(rechts)]


def schlitz():
    xs = np.linspace(-16.2, 16.2, 260)
    h = np.where(np.abs(xs) < 15.6, 1.05, 0.0)
    for c, r in ((0.0, 2.85), (-13.4, 2.5), (13.4, 2.5), (-7.2, 1.75), (7.2, 1.75)):
        h = np.maximum(h, np.sqrt(np.clip(r * r - (xs - c) ** 2, 0, None)))
    h[0] = h[-1] = 0.25
    return [(float(x), float(y)) for x, y in zip(xs, h)] + [(float(x), float(-y)) for x, y in zip(xs[::-1], h[::-1])]


def platte(b):
    loecher = [umriss(), schlitz()]
    pts = [p for l in loecher for p in l]
    dreiecke = tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in loecher])
    n = len(pts)
    v = [(x, y, DICK) for x, y in pts] + [(x, y, -DICK) for x, y in pts]
    b.dazu(np.array(v) * 0.001, [list(t) for t in dreiecke] + [[i + n for i in t[::-1]] for t in dreiecke], 0)
    start = 0
    for l in loecher:
        m = len(l)
        for i in range(m):
            a, c = start + i, start + (i + 1) % m
            if abs(pts[a][1] - pts[c][1]) < 1e-6 and abs(pts[a][1]) > 9.0:
                continue          # hier setzt die Fase an
            q = np.array([v[a], v[c], v[c + n], v[a + n]]) * 0.001
            b.dazu(q, [[0, 1, 2, 3]], 0)
        start += m


def fase(b, s):
    """zwei Schliffbahnen bis zur Schneide, s = +1 oben, -1 unten"""
    stufen = ((9.3, DICK, 19.0), (10.2, 0.062, 19.2), (11.0, 0.004, 19.0))
    for k in range(2):
        (y0, z0, x0), (y1, z1, x1) = stufen[k], stufen[k + 1]
        for vz in (1, -1):
            q = np.array(((-x0, s * y0, vz * z0), (x0, s * y0, vz * z0), (x1, s * y1, vz * z1), (-x1, s * y1, vz * z1))) * 0.001
            b.dazu(q, [[0, 1, 2, 3]] if s * vz < 0 else [[3, 2, 1, 0]], 1 + k)
    for x in (-1, 1):
        q = np.array([(x * x0, s * y, vz * z) for (y, z, x0), vz in ((stufen[0], 1), (stufen[1], 1), (stufen[2], 1), (stufen[1], -1), (stufen[0], -1))]) * 0.001
        b.dazu(q, [[0, 1, 2, 3, 4]], 0)


def stahl(name, farbe, rauh, buerste, baender=1.0, glut=0.0):
    def bauen(n):
        pos = n("ShaderNodeNewGeometry").outputs["Position"]
        eng = n("ShaderNodeVectorMath", {0: pos, 1: (60.0, 4000.0, 4000.0)}, operation="MULTIPLY").outputs[0]
        r = n.rauschen(eng, 1.0, 3.0)
        f = n.misch(farbe, tuple(c * 0.6 for c in farbe), n.rampe(r, [(0.35, (0, 0, 0)), (0.65, (buerste,) * 3)]))
        # Spiegelbaender eines Studios, schraeg ueber die Flaeche
        ort = n("ShaderNodeTexCoord").outputs["Object"]
        lauf = n("ShaderNodeVectorMath", {0: ort, 1: (21.0, 13.0, 0.0)}, operation="DOT_PRODUCT").outputs["Value"]
        lauf = n.mathe("ADD", lauf, 0.5)
        band = n.rampe(lauf, [(0.02, (0.45, 0.47, 0.50)), (0.17, (1.45, 1.45, 1.45)), (0.28, (0.17, 0.20, 0.23)), (0.44, (0.55, 0.58, 0.60)),
                              (0.55, (1.75, 1.70, 1.60)), (0.63, (0.90, 0.93, 0.95)), (0.76, (0.14, 0.17, 0.20)), (0.93, (1.25, 1.28, 1.32))])
        f = n.misch(f, band, baender, "MULTIPLY")
        unten = n.rampe(n.mathe("MULTIPLY_ADD", n("ShaderNodeSeparateXYZ", {0: ort}).outputs["Y"], -55.0), [(0.0, (1, 1, 1)), (0.6, (0.86, 1.0, 0.74))])
        f = n.misch(f, unten, 1.0, "MULTIPLY")
        p = n("ShaderNodeBsdfPrincipled", {"Base Color": f, "Metallic": 1.0, "Roughness": rauh})
        bump = n("ShaderNodeBump", {"Height": r, "Strength": buerste, "Distance": 0.00003})
        n.t.links.new(bump.outputs[0], p.inputs["Normal"])
        if not glut:
            return p.outputs[0]
        return n.summe(p.outputs[0], n("ShaderNodeEmission", {0: f, 1: glut}).outputs[0])
    return g.material(name, bauen, mit_dunst=False)


def studio():
    welt = bpy.data.worlds.new("studio")
    bpy.context.scene.world = welt
    n = g.Knoten(welt)
    richt = n("ShaderNodeTexCoord").outputs["Generated"]
    z = n("ShaderNodeSeparateXYZ", {0: richt}).outputs["Y"]
    m = n.mathe("MULTIPLY_ADD", z, 0.5)
    m.node.inputs[2].default_value = 0.5
    farbe = n.rampe(m, [(0.0, (0.02, 0.05, 0.02)), (0.22, (0.14, 0.34, 0.08)), (0.40, (0.10, 0.12, 0.11)), (0.52, (0.55, 0.57, 0.60)),
                        (0.64, (0.13, 0.15, 0.17)), (0.78, (1.3, 1.25, 1.15)), (0.90, (0.3, 0.33, 0.36)), (1.0, (0.7, 0.72, 0.75))])
    n("ShaderNodeOutputWorld", {0: n("ShaderNodeBackground", {0: farbe, 1: 1.0}).outputs[0]})


def flaechenlicht(ort, staerke, farbe, gx, gy):
    l = bpy.data.lights.new("l", "AREA")
    l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", gx, gy, staerke, farbe
    ob = g.objekt("l", l)
    ob.location = ort
    ob.rotation_euler = Vector(ort).to_track_quat("Z", "Y").to_euler()


def main():
    aus = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    mats = [stahl("klinge", (0.52, 0.54, 0.57), 0.24, 0.35, 1.0, 0.04), stahl("fase", (0.42, 0.45, 0.48), 0.09, 0.2, 0.9, 0.05),
            stahl("schneide", (0.97, 0.99, 1.0), 0.05, 0.1, 0.2, 1.25)]
    b = g.Bau()
    platte(b)
    fase(b, 1)
    fase(b, -1)
    ob = g.objekt("klinge", b.netz("klinge", mats, glatt=False))
    ob.rotation_euler = (math.radians(-6), math.radians(11), math.radians(2.0))
    cam = bpy.data.cameras.new("k")
    cam.lens = 200
    co = g.objekt("k", cam)
    weit = 0.047 * 200 / 36
    hoch = math.radians(24)
    co.location = (0, -weit * math.sin(hoch), weit * math.cos(hoch))
    co.rotation_euler = (hoch, 0, 0)
    sc.camera = co
    studio()
    flaechenlicht((-0.06, 0.03, 0.08), 0.035, (1.0, 0.95, 0.85), 0.05, 0.02)
    flaechenlicht((0.07, 0.05, 0.04), 0.02, (0.85, 0.92, 1.0), 0.02, 0.06)
    flaechenlicht((0.02, -0.07, 0.015), 0.012, (0.45, 0.85, 0.25), 0.08, 0.02)
    sc.render.engine = "CYCLES"
    sc.render.resolution_x, sc.render.resolution_y = 660, 400
    sc.cycles.samples = 128
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.filepath = os.path.join(aus, "klinge.png")
    bpy.ops.render.render(write_still=True)


main()
