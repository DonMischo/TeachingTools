"""Anatomie, Stufe 1: 3D-Modell (OBJ in Millimetern) je Ansicht als ID-Bild, Lichtbild und Tiefenkarte rendern.

Läuft in Blender (siehe README.md). Achsen wie in der Datei: x = links am Körper, y = hinten, z = oben.
"""
import argparse, json, math, os, sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

UEBER = 8          # Unterpunkte je Pixel und Richtung
PROBEN = 32        # Cycles-Proben
HIMMEL = 0.42      # weiße Umgebung: verschattet Höhlen und Spalten (Ambient Occlusion)
HAUPTLICHT = 2.4   # Sonne von links oben vorn (im Bild)
AUFHELLER = 0.35   # schwache kühle Sonne von rechts

# Seite der Kamera -> (Blickrichtung, Bildoben)
SEITEN = {
    "vorn": ((0, 1, 0), (0, 0, 1)), "hinten": ((0, -1, 0), (0, 0, 1)),
    "links": ((-1, 0, 0), (0, 0, 1)), "rechts": ((1, 0, 0), (0, 0, 1)),
    "oben": ((0, 0, -1), (0, -1, 0)), "unten": ((0, 0, 1), (0, -1, 0)),
}


def argumente():
    p = argparse.ArgumentParser()
    p.add_argument("--obj", required=True, action="append")
    for n in ("teile", "ansichten", "aus"):
        p.add_argument("--" + n, required=True)
    p.add_argument("--nur", action="append")
    p.add_argument("--ueber", type=int, default=UEBER)
    return p.parse_args(sys.argv[sys.argv.index("--") + 1:])


def abtrennen(o, z):
    """Trennt alles unterhalb der Höhe z als eigenes Objekt ab (das Modell hat Kreuz- und Steißbein in einem Stück)."""
    m = o.data
    neu = []
    for unten in (False, True):
        flaechen = [p.vertices[:] for p in m.polygons if (sum(m.vertices[i].co.z for i in p.vertices) / len(p.vertices) < z) == unten]
        netz = bpy.data.meshes.new(o.name)
        netz.from_pydata([v.co[:] for v in m.vertices], [], flaechen)
        netz.shade_smooth()
        neu.append(netz)
    o.data = neu[0]
    u = bpy.data.objects.new(o.name + "-unten", neu[1])
    bpy.context.scene.collection.objects.link(u)
    return u


def lade(ordner, tabelle):  # ordner: Liste, jede Datei nur aus einem davon
    """OBJ-Dateien mit Blenders Importer lesen; liefert [(Objekt, (teil, seite, gewebe))]."""
    teile, ohne = [], []
    for datei in sorted((d for o in ordner for d in Path(o).glob("*.obj")), key=lambda d: d.stem):
        e = tabelle.get(datei.stem)
        if not e:
            ohne.append(datei.stem)
            continue
        bpy.ops.object.select_all(action="DESELECT")
        bpy.ops.wm.obj_import(filepath=str(datei.resolve()), forward_axis="Y", up_axis="Z",
                              use_split_objects=False, use_split_groups=False)
        for o in bpy.context.selected_objects:
            if o.type == "MESH" and o.data.polygons:
                o.data.materials.clear()
                teile.append((o, (e["teil"], e.get("seite"), e["gewebe"])))
                if "unter" in e:
                    teile.append((abtrennen(o, e["unter"]["z"]), (e["unter"]["teil"], e.get("seite"), e["gewebe"])))
    if ohne:
        print(f"WARNUNG: {len(ohne)} Dateien ohne Eintrag in teile.json: {', '.join(ohne[:20])}")
    return teile


def grundszene():
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o)
    sc.render.film_transparent = True
    sc.render.dither_intensity = 0
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.threads_mode = "FIXED"
    sc.render.threads = max(1, (os.cpu_count() or 2) // 2)   # der Rechner wird geteilt
    welt = sc.world = bpy.data.worlds.new("welt")
    welt.use_nodes = True
    hg = welt.node_tree.nodes["Background"]
    hg.inputs["Color"].default_value = (1, 1, 1, 1)
    hg.inputs["Strength"].default_value = HIMMEL

    mat = bpy.data.materials.new("matt")
    mat.use_nodes = True
    n = mat.node_tree.nodes
    n.remove(n["Principled BSDF"])
    diffus = n.new("ShaderNodeBsdfDiffuse")
    diffus.inputs["Color"].default_value = (0.65, 0.65, 0.65, 1)
    mat.node_tree.links.new(diffus.outputs[0], n["Material Output"].inputs["Surface"])

    kamera = bpy.data.objects.new("kamera", bpy.data.cameras.new("kamera"))
    kamera.data.type = "ORTHO"
    sc.collection.objects.link(kamera)
    sc.camera = kamera
    sonnen = []
    for name, staerke, farbe, winkel in (("haupt", HAUPTLICHT, (1, 0.98, 0.95), 12), ("fuell", AUFHELLER, (0.8, 0.88, 1), 30)):
        s = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
        s.data.energy, s.data.color, s.data.angle = staerke, farbe, math.radians(winkel)
        sc.collection.objects.link(s)
        sonnen.append(s)
    return sc, mat, kamera, sonnen


def id_einstellen(sc, pfad):
    """Workbench ohne jede Glättung: Objektfarbe = Nummer, 16 Stufen je Kanal."""
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.render_aa = "OFF"
    s = sc.display.shading
    s.light, s.color_type = "FLAT", "OBJECT"
    s.show_shadows = s.show_cavity = s.show_object_outline = s.show_specular_highlight = False
    sc.view_settings.view_transform = "Raw"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.render.filepath = str(pfad)


def licht_einstellen(sc, pfad):
    sc.render.engine = "CYCLES"
    c = sc.cycles
    c.device, c.samples, c.seed = "CPU", PROBEN, 0
    c.use_denoising = False          # pixeln mittelt je Pixel über ueber² Punkte; ohne Filter doppelt so schnell
    c.pixel_filter_type, c.filter_width = "BOX", 0.01   # harte Kanten wie im ID-Bild
    c.max_bounces = c.diffuse_bounces = 1               # wenig Rücklicht, Höhlen bleiben dunkel
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.color_mode = "BW"
    sc.render.image_settings.color_depth = "16"
    sc.render.filepath = str(pfad)


def tiefe(dreiecke, nummern, ecken, ursprung, rechts, oben, blick, b, h, mm):
    """Strahlen auf dem doppelten Pixelraster: braucht weder Compositor noch Renderpässe,
    hat an Kanten keine Mischwerte und ist bitgenau wiederholbar."""
    baum = BVHTree.FromPolygons(ecken, dreiecke)
    d = np.full((h * 2, b * 2), np.inf, np.float32)
    n = np.zeros((h * 2, b * 2), np.int32)
    for j in range(h * 2):
        zeile = ursprung + oben * ((h / 2 - (j + 0.5) / 2) * mm)
        for i in range(b * 2):
            _, _, flaeche, weite = baum.ray_cast(zeile + rechts * (((i + 0.5) / 2 - b / 2) * mm), blick)
            if flaeche is not None:
                d[j, i], n[j, i] = weite, nummern[flaeche]
    return d, n


def ansicht_rendern(a, teile, sc, mat, kamera, sonnen, aus, ueber, licht):
    wahl = [(o, e) for o, e in teile
            if (a["teile"] == "alle" or e[0] in a["teile"]) and (not a.get("seite") or e[1] in (a["seite"], None))]
    if not wahl:
        print(f"WARNUNG: {a['id']}: keine Teile, übersprungen")
        return
    schluessel = sorted({e for _, e in wahl}, key=lambda e: (e[0], e[1] or "", e[2]))
    nummer = {e: n + 1 for n, e in enumerate(schluessel)}
    assert len(schluessel) < 4096

    for o, _ in teile:
        o.hide_render = True
        o.matrix_world = Matrix.Identity(4)
    roh = [np.array([v.co for v in o.data.vertices], float) for o, _ in wahl]
    alle = np.concatenate(roh)
    mitte = Vector((alle.min(0) + alle.max(0)) / 2)
    rx, ry, rz = (math.radians(w) for w in a.get("drehung", (0, 0, 0)))
    dreh = (Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X"))
    lage = Matrix.Translation(mitte) @ dreh @ Matrix.Translation(-mitte)
    m = np.array(lage)
    punkte = [p @ m[:3, :3].T + m[:3, 3] for p in roh]
    alle = np.concatenate(punkte)

    blick, oben = (Vector(v) for v in SEITEN[a["richtung"]])
    rechts = blick.cross(oben)
    achsen = np.array([rechts, oben, blick])
    proj = alle @ achsen.T
    lo, hi = proj.min(0), proj.max(0)
    b, h, rand = a["breite"], a["hoehe"], a.get("rand", 6)
    mm = a.get("mmProPixel") or max((hi[0] - lo[0]) / (b - 2 * rand), (hi[1] - lo[1]) / (h - 2 * rand))
    ziel = (lo + hi) / 2
    ursprung = rechts * ziel[0] + oben * ziel[1] + blick * (lo[2] - 100)

    kamera.location = ursprung
    kamera.rotation_euler = Matrix((rechts, oben, -blick)).transposed().to_euler()
    kamera.data.ortho_scale = mm * max(b, h)
    kamera.data.clip_start, kamera.data.clip_end = 1, hi[2] - lo[2] + 1000
    # Sonnen im Kameraraum, damit »links oben vorn« in jeder Ansicht gilt
    for sonne, richtung in zip(sonnen, (-rechts * 0.65 + oben * 0.7 - blick * 0.45, rechts * 0.9 + oben * 0.05 - blick * 0.3)):
        sonne.rotation_euler = richtung.to_track_quat("Z", "Y").to_euler()

    ecken, dreiecke, nummern = [], [], []
    for (o, e), p in zip(wahl, punkte):
        n = nummer[e]
        o.hide_render = False
        o.matrix_world = lage
        o.color = ((n % 16) * 17 / 255, (n // 16 % 16) * 17 / 255, (n // 256) * 17 / 255, 1)
        o.data.materials.clear()
        o.data.materials.append(mat)
        o.data.calc_loop_triangles()
        start = len(ecken)
        ecken.extend(p.tolist())
        for t in o.data.loop_triangles:
            dreiecke.append([start + v for v in t.vertices])
            nummern.append(n)

    sc.render.resolution_x, sc.render.resolution_y = b * ueber, h * ueber
    name = a["id"]
    if licht:
        licht_einstellen(sc, aus / f"{name}.licht.png")
        bpy.ops.render.render(write_still=True)
        print(f"LICHT {name}")
        return
    id_einstellen(sc, aus / f"{name}.id.png")
    bpy.ops.render.render(write_still=True)
    d, n = tiefe(dreiecke, nummern, ecken, ursprung, rechts, oben, blick, b, h, mm)
    np.save(aus / f"{name}.tiefe.npy", d)
    np.save(aus / f"{name}.treffer.npy", n.astype(np.uint16))
    info = {"id": name, "breite": b, "hoehe": h, "ueber": ueber, "mmProPixel": round(float(mm), 5),
            "teile": [{"teil": t, "seite": s, "gewebe": g} for t, s, g in schluessel]}
    if "kante" in a:
        info["kante"] = a["kante"]
    (aus / f"{name}.json").write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
    print(f"FERTIG {name}: {len(schluessel)} Teile, {mm:.3f} mm je Pixel")


def haupt():
    arg = argumente()
    lies = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
    tabelle, ansichten = lies(arg.teile), lies(arg.ansichten)
    if arg.nur:
        unbekannt = set(arg.nur) - {a["id"] for a in ansichten}
        if unbekannt:
            sys.exit(f"Unbekannte Ansicht: {', '.join(sorted(unbekannt))}")
        ansichten = [a for a in ansichten if a["id"] in arg.nur]
    aus = Path(arg.aus).resolve()
    aus.mkdir(parents=True, exist_ok=True)
    sc, mat, kamera, sonnen = grundszene()
    teile = lade(arg.obj, tabelle)
    # Erst alle ID-Bilder, dann alle Lichtbilder: nach mehreren Cycles-Läufen setzt Workbench
    # an Silhouettenkanten vereinzelt Mischfarben (mit Blender 5.3 nachgestellt).
    for licht in (False, True):
        for a in ansichten:
            ansicht_rendern(a, teile, sc, mat, kamera, sonnen, aus, arg.ueber, licht)


haupt()
