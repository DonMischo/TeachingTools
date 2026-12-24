"""Anatomie, Stufe 1: 3D-Modell (OBJ in Millimetern) je Ansicht als ID-Bild, Lichtbild und Tiefenkarte rendern.

Läuft in Blender (siehe README.md). Achsen wie in der Datei: x = links am Körper, y = hinten, z = oben.
"""
import argparse, json, math, os, sys, time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

UEBER = 8          # Unterpunkte je Pixel und Richtung
PROBEN = 32        # Cycles-Proben (Vorgabe von --proben)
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
    for n in ("obj", "teile"):
        p.add_argument("--" + n, required=True, action="append")
    for n in ("ansichten", "aus"):
        p.add_argument("--" + n, required=True)
    p.add_argument("--nur", action="append")
    p.add_argument("--ueber", type=int, default=UEBER)
    p.add_argument("--proben", type=int, default=PROBEN)
    return p.parse_args(sys.argv[sys.argv.index("--") + 1:])


def punkte_von(netz):
    p = np.empty(len(netz.vertices) * 3)
    netz.vertices.foreach_get("co", p)
    return p.reshape(-1, 3)


def unter(o, z):
    """Alles unterhalb der Höhe z (das Modell hat Kreuz- und Steißbein in einem Stück)."""
    return punkte_von(o.data)[:, 2] < z


def sehnig(o, anteil=0.5):
    """Die dünnen Enden eines Muskels: Er wird längs in Scheiben geteilt; Scheiben jenseits des Bauchs, deren
    mittlere Dicke unter `anteil` der größten liegt, sind Sehne."""
    m = o.data
    p = punkte_von(m)
    baum = BVHTree.FromPolygons(p.tolist(), [f.vertices[:] for f in m.polygons])
    dicke = np.zeros(len(p))
    for v in m.vertices:
        n = v.normal
        weite = baum.ray_cast(v.co - n * 0.05, -n)[3]
        dicke[v.index] = 0 if weite is None else min(weite, 40)
    achse = np.linalg.svd(p - p.mean(0), full_matrices=False)[2][0]
    lage = (p - p.mean(0)) @ achse
    scheibe = np.minimum(((lage - lage.min()) / 6).astype(int), int(np.ptp(lage) / 6))
    d = np.array([np.median(dicke[scheibe == i]) if (scheibe == i).any() else 0 for i in range(scheibe.max() + 1)])
    d = np.convolve(np.pad(d, 2, "edge"), np.ones(5) / 5, "valid")
    dick = np.flatnonzero(d >= anteil * d.max())
    # gezackter Übergang wie im Lehrbuch: Fasern laufen verschieden weit in die Sehne
    quer = p @ np.linalg.svd(p - p.mean(0), full_matrices=False)[2][1]
    zacke = 5 * np.sin(quer * 1.9) + 3 * np.sin(quer * 4.3 + 1)
    s = (lage - lage.min() + zacke) / 6
    return (s < dick[0]) | (s > dick[-1] + 1)


def abtrennen(o, maske):
    """Trennt die Flächen, deren Ecken überwiegend in der Maske liegen, als eigenes Objekt ab."""
    m = o.data
    neu = []
    for ab in (False, True):
        flaechen = [p.vertices[:] for p in m.polygons if (sum(maske[i] for i in p.vertices) * 2 > len(p.vertices)) == ab]
        netz = bpy.data.meshes.new(o.name)
        netz.from_pydata([v.co[:] for v in m.vertices], [], flaechen)
        netz.shade_smooth()
        neu.append(netz)
    o.data = neu[0]
    u = bpy.data.objects.new(o.name + "-ab", neu[1])
    bpy.context.scene.collection.objects.link(u)
    return u


def lade(ordner, tabelle):  # ordner: Liste; liegt eine Datei in mehreren, zählt die erste
    """OBJ-Dateien mit Blenders Importer lesen; liefert [(Objekt, (teil, seite, gewebe), schicht)], Schicht 0 = Knochen."""
    teile, ohne = [], []
    dateien = {d.stem: d for o in reversed(ordner) for d in Path(o).glob("*.obj")}
    for _, datei in sorted(dateien.items()):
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
                if not o.data.has_custom_normals:
                    o.data.shade_smooth()
                schicht = e.get("schicht", 0)
                teile.append((o, (e["teil"], e.get("seite"), e["gewebe"]), schicht))
                if "unter" in e:
                    teile.append((abtrennen(o, unter(o, e["unter"]["z"])), (e["unter"]["teil"], e.get("seite"), e["gewebe"]), schicht))
                if "sehne" in e:
                    teile.append((abtrennen(o, sehnig(o, e["sehne"])), (e["teil"], e.get("seite"), "sehne"), schicht))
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


def licht_einstellen(sc, pfad, proben):
    sc.render.engine = "CYCLES"
    c = sc.cycles
    c.device, c.samples, c.seed = "CPU", proben, 0
    c.use_denoising = False          # pixeln mittelt je Pixel über ueber² Punkte; ohne Filter doppelt so schnell
    c.pixel_filter_type, c.filter_width = "BOX", 0.01   # harte Kanten wie im ID-Bild
    c.max_bounces = c.diffuse_bounces = 1               # wenig Rücklicht, Höhlen bleiben dunkel
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.color_mode = "BW"
    sc.render.image_settings.color_depth = "16"
    sc.render.filepath = str(pfad)


def tiefe(dreiecke, nummern, ecken, ursprung, rechts, oben, blick, weit, b, h, mm):
    """Strahlen auf dem doppelten Pixelraster: braucht weder Compositor noch Renderpässe,
    hat an Kanten keine Mischwerte und ist bitgenau wiederholbar."""
    baum = BVHTree.FromPolygons(ecken, dreiecke)
    d = np.full((h * 2, b * 2), np.inf, np.float32)
    n = np.zeros((h * 2, b * 2), np.int32)
    for j in range(h * 2):
        zeile = ursprung + oben * ((h / 2 - (j + 0.5) / 2) * mm)
        for i in range(b * 2):
            _, _, flaeche, weite = baum.ray_cast(zeile + rechts * (((i + 0.5) / 2 - b / 2) * mm), blick, weit)
            if flaeche is not None:
                d[j, i], n[j, i] = weite, nummern[flaeche]
    return d, n


def wegwerfen(objekte):
    for o in objekte:
        netz = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(netz)


def aufschneiden(o, punkt, blick):
    """Kopie des Objekts, an der Ebene durch `punkt` vorn abgeschnitten; die Schnittfläche ist gefüllt."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    schnitt = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=punkt, plane_no=blick, clear_inner=True)
    kanten = [e for e in schnitt["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    if kanten:
        flaechen = [f for f in bmesh.ops.triangle_fill(bm, edges=kanten, use_beauty=True)["geom"] if isinstance(f, bmesh.types.BMFace)]
        for f in flaechen:
            f.smooth = False
        bmesh.ops.split_edges(bm, edges=kanten)     # scharfe Schnittkante
    netz = bpy.data.meshes.new("schnitt")
    bm.to_mesh(netz)
    bm.free()
    neu = bpy.data.objects.new("schnitt", netz)
    bpy.context.scene.collection.objects.link(neu)
    return neu


def ansicht_rendern(a, teile, sc, mat, kamera, sonnen, aus, ueber, proben, licht):
    ab = a.get("schicht")            # nur Schichten ab dieser Nummer, die Knochen (0) immer; 0 = nur Knochen
    weg, ordnung, als = set(a.get("weg", ())), a.get("ordnung", {}), a.get("als", {})
    wahl = []
    for o, (teil, seite, gewebe), schicht in teile:
        schicht = ordnung.get(teil, schicht)
        if ((a["teile"] == "alle" or teil in a["teile"]) and (not a.get("seite") or seite in (a["seite"], None))
                and (not schicht or (ab and schicht >= ab)) and teil not in weg and f"{teil}:{seite}" not in weg):
            neu = als.get(teil, teil)    # erst hier umbenennen: alles davor meint den ursprünglichen Namen
            if isinstance(neu, str):
                neu = {"teil": neu}
            wahl.append((o, (neu["teil"], neu.get("seite", seite), gewebe)))
    if not wahl:
        print(f"WARNUNG: {a['id']}: keine Teile, übersprungen")
        return
    schluessel = sorted({e for _, e in wahl}, key=lambda e: (e[0], e[1] or "", e[2]))
    nummer = {e: n + 1 for n, e in enumerate(schluessel)}
    assert len(schluessel) < 4096

    for o, *_ in teile:
        o.hide_render = True
        o.matrix_world = Matrix.Identity(4)
    reste = []
    if "schnitt" in a:      # Ebene quer zur Blickrichtung durch `mitte`; nur ohne `drehung`
        blick = Vector(SEITEN[a["richtung"]][0])
        punkt = Vector(a["mitte"]) + blick * a["schnitt"].get("bei", 0)
        nur = a["schnitt"].get("teile", "alle")
        for i, (o, e) in enumerate(wahl):
            d = (punkte_von(o.data) - np.array(punkt)) @ np.array(blick)
            if nur != "alle" and e[0] not in nur or d.min() >= 0:
                continue
            wahl[i] = None
            if d.max() > 0:
                reste.append(aufschneiden(o, punkt, blick))
                wahl[i] = (reste[-1], e)
        wahl = [w for w in wahl if w]
    roh = [punkte_von(o.data) for o, _ in wahl]
    alle = np.concatenate(roh)
    # fester Ausschnitt: alle Schichten einer Ansicht liegen Punkt auf Punkt
    mitte = Vector(a["mitte"]) if "mitte" in a else Vector((alle.min(0) + alle.max(0)) / 2)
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
    ziel = achsen @ np.array(mitte) if "mitte" in a else (lo + hi) / 2
    # "tiefe": [von, bis] schneidet entlang der Blickrichtung zu, gemessen ab `mitte` (negativ = näher an der Kamera)
    nah, fern = (ziel[2] + t for t in a["tiefe"]) if "tiefe" in a else (lo[2] - 100, hi[2] + 900)
    ursprung = rechts * ziel[0] + oben * ziel[1] + blick * (nah - 1)

    kamera.location = ursprung
    kamera.rotation_euler = Matrix((rechts, oben, -blick)).transposed().to_euler()
    kamera.data.ortho_scale = mm * max(b, h)
    kamera.data.clip_start, kamera.data.clip_end = 1, fern - nah + 1
    # Sonnen im Kameraraum, damit »links oben vorn« in jeder Ansicht gilt
    for sonne, richtung in zip(sonnen, (-rechts * 0.65 + oben * 0.7 - blick * 0.45, rechts * 0.9 + oben * 0.05 - blick * 0.3)):
        sonne.rotation_euler = richtung.to_track_quat("Z", "Y").to_euler()

    ecken, dreiecke, nummern = [], [], []
    halb = np.array([b, h]) * mm / 2 + 20
    for (o, e), p in zip(wahl, punkte):
        im_bild = p @ achsen[:2].T - ziel[:2]
        if (im_bild.min(0) > halb).any() or (im_bild.max(0) < -halb).any():
            continue
        n = nummer[e]
        o.hide_render = False
        o.matrix_world = lage
        o.color = ((n % 16) * 17 / 255, (n // 16 % 16) * 17 / 255, (n // 256) * 17 / 255, 1)
        o.data.materials.clear()
        o.data.materials.append(mat)
        o.data.calc_loop_triangles()
        start = len(ecken)
        ecken.extend(p.tolist())
        d = np.empty(len(o.data.loop_triangles) * 3, np.int32)
        o.data.loop_triangles.foreach_get("vertices", d)
        dreiecke.extend((d.reshape(-1, 3) + start).tolist())
        nummern.extend([n] * (len(d) // 3))

    sc.render.resolution_x, sc.render.resolution_y = b * ueber, h * ueber
    name = a["id"]
    if licht:
        licht_einstellen(sc, aus / f"{name}.licht.png", proben)
        bpy.ops.render.render(write_still=True)
        print(f"LICHT {name} ({time.process_time():.0f} s)")
        wegwerfen(reste)
        return
    id_einstellen(sc, aus / f"{name}.id.png")
    bpy.ops.render.render(write_still=True)
    d, n = tiefe(dreiecke, nummern, ecken, ursprung + blick, rechts, oben, blick, fern - nah, b, h, mm)
    wegwerfen(reste)
    np.save(aus / f"{name}.tiefe.npy", d)
    np.save(aus / f"{name}.treffer.npy", n.astype(np.uint16))
    info = {"id": name, "breite": b, "hoehe": h, "ueber": ueber, "mmProPixel": round(float(mm), 5),
            "teile": [{"teil": t, "seite": s, "gewebe": g} for t, s, g in schluessel]}
    info.update({k: a[k] for k in ("kante", "gamma") if k in a})
    (aus / f"{name}.json").write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
    print(f"FERTIG {name}: {len(schluessel)} Teile, {mm:.3f} mm je Pixel ({time.process_time():.0f} s)")


def haupt():
    arg = argumente()
    lies = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
    tabelle = {k: v for t in arg.teile for k, v in lies(t).items()}
    # "schichten": [1, 2, 0] macht aus einer Ansicht drei Bilder: <id>-1, <id>-2, <id>-0
    # "schichten": {"1": ["@lunge", "trachea"]} nennt je Bild die Teile selbst; »@name« steht für eine Gruppe aus gruppen.json
    gruppen = lies(Path(__file__).parent / "gruppen.json")
    offen = lambda liste: liste if liste == "alle" else [t for x in liste for t in (offen(gruppen[x[1:]]) if x[0] == "@" else [x])]
    ansichten = []
    for a in lies(arg.ansichten):
        s = a.get("schichten")
        if s is None:
            ansichten.append(a)
        for n in s or ():
            b = {**a, "id": f"{a['id']}-{n}", "schicht": n, "weg": a.get("weg", {}).get(str(n), [])}
            if isinstance(s, dict):
                b.update(schicht=-1, teile=s[n])
            ansichten.append(b)
    # Ein Organ aus zwei Hälften: Die Seite zählt beim Auswählen, im Bild ist es ein Teil.
    einzeln = {e["teil"]: {"teil": e["teil"], "seite": None} for e in tabelle.values() if e and e.get("einzeln")}
    for a in ansichten:
        a["teile"], a["weg"] = offen(a["teile"]), offen(a.get("weg", []))
        for f in ("ordnung", "als"):
            if f in a:
                a[f] = {t: v for k, v in a[f].items() for t in offen([k])}
        a["als"] = {**einzeln, **a.get("als", {})}
        if a.get("schnitt", {}).get("teile", "alle") != "alle":
            a["schnitt"] = {**a["schnitt"], "teile": offen(a["schnitt"]["teile"])}
    if arg.nur:
        unbekannt = set(arg.nur) - {a["id"] for a in ansichten} - {a["id"].rsplit("-", 1)[0] for a in ansichten}
        if unbekannt:
            sys.exit(f"Unbekannte Ansicht: {', '.join(sorted(unbekannt))}")
        ansichten = [a for a in ansichten if a["id"] in arg.nur or a["id"].rsplit("-", 1)[0] in arg.nur]
    aus = Path(arg.aus).resolve()
    aus.mkdir(parents=True, exist_ok=True)
    sc, mat, kamera, sonnen = grundszene()
    if all(a["teile"] != "alle" for a in ansichten):    # nur lesen, was in einem Bild vorkommt
        noetig = {t for a in ansichten for t in a["teile"]}
        tabelle = {k: e for k, e in tabelle.items() if not e or e["teil"] in noetig or "unter" in e}
    teile = lade(arg.obj, tabelle)
    # Erst alle ID-Bilder, dann alle Lichtbilder: nach mehreren Cycles-Läufen setzt Workbench
    # an Silhouettenkanten vereinzelt Mischfarben (mit Blender 5.3 nachgestellt).
    for licht in (False, True):
        for a in ansichten:
            ansicht_rendern(a, teile, sc, mat, kamera, sonnen, aus, arg.ueber, arg.proben, licht)


haupt()
