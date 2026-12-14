"""Zusätzliche Pflanzen für die 3D-Welt des Bestiariums, im Stil der TaskCrawler-Bäume (baue.py):
Birken, Trauerweiden, tote Bäume und Schilf — die Wälder, Moore, Ufer und Friedhöfe des Bestiariums brauchen sie,
der TaskCrawler hat sie nicht.

Aufruf:
    blender -b --factory-startup --python scripts/welten/baue_bestiarium.py -- frontend/public/modelle/welten
    … -- <zielordner> --bild <datei.png>   rendert zusätzlich eine Übersicht

Ergebnis ist bestiarium_natur.glb mit denselben Regeln wie welten.glb: benannte Teile ohne Farbe, nur Helligkeit
je Ecke; die Farbe kommt im Spiel aus der Palette des Gebiets (components/bestiarium/drei/szene.ts).
    birke1_stamm, birke1_krone, weide1_stamm, weide1_krone, totbaum1_stamm, schilf1_krone, schilf1_stamm …
Alle Modelle sind 1 hoch und stehen auf z = 0.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baue import (beule, einpassen, helligkeit, kugel, laub_hell, material, objekt, rinde, rohr,  # noqa: E402
                  uebersicht, vereinfache, verschmelze)

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ZIEL = ARGS[0] if ARGS else "frontend/public/modelle/welten"
BILD = ARGS[ARGS.index("--bild") + 1] if "--bild" in ARGS else None


def krone_aus(name, bm, seed, dreiecke, feinheit=0.3, beulen=0.25):
    """Kugelwolke → eine Hülle mit Beulen, eingedampft, oben hell"""
    krone = verschmelze(objekt(name + "_krone", bm), feinheit)
    bm = bmesh.new()
    bm.from_mesh(krone.data)
    beule(bm, beulen, 0.9, seed)
    bm.to_mesh(krone.data)
    bm.free()
    vereinfache(krone, dreiecke)
    zs = [v.co.z for v in krone.data.vertices]
    helligkeit(krone, laub_hell(min(zs), max(zs)))
    return krone


def birke(name, seed):
    """schlank und gerade, weiße Rinde mit dunklen Querstreifen, lichte Krone in Büscheln am oberen Stamm"""
    r = random.Random(seed)
    bm = bmesh.new()
    neige = Vector((r.uniform(-0.25, 0.25), r.uniform(-0.25, 0.25), 0))
    weg = [((0, 0, 0), 0.34), ((0, 0, 0.3), 0.24)]
    for i, z in enumerate((2.0, 4.0, 6.0, 7.6)):
        weg.append((Vector((0, 0, z)) + neige * (z / 7.6) ** 1.4, 0.21 - i * 0.04))
    rohr(bm, weg, 7)
    aeste = []
    for k in range(r.randint(3, 4)):
        a = r.uniform(0, math.tau)
        ab = Vector(weg[r.randint(3, 5)][0])
        ende = ab + Vector((math.cos(a) * r.uniform(0.8, 1.3), math.sin(a) * r.uniform(0.8, 1.3), r.uniform(0.6, 1.2)))
        rohr(bm, [(ab, 0.08), (ende, 0.03)], 4)
        aeste.append(ende)
    stamm = objekt(name + "_stamm", bm)
    # Birkenrinde: hell, mit dunklen Querstreifen
    helligkeit(stamm, lambda co, n: 0.35 if noise.noise(Vector((co.x * 3, co.y * 3, co.z * 4.5))) > 0.32 else 0.82 + 0.1 * n.z)

    bm = bmesh.new()
    spitze = Vector(weg[-1][0])
    for mitte in [spitze + Vector((0, 0, 0.5))] + aeste:
        kugel(bm, mitte + Vector((r.uniform(-0.2, 0.2), r.uniform(-0.2, 0.2), r.uniform(0, 0.3))), r.uniform(0.75, 1.05), 2, 1.2)
    for k in range(6):
        z = r.uniform(3.4, 7.0)
        a = r.uniform(0, math.tau)
        kugel(bm, Vector((math.cos(a) * 0.7, math.sin(a) * 0.7, z)) + neige * (z / 7.6) ** 1.4, r.uniform(0.6, 0.85), 2, 1.25)
    krone = krone_aus(name, bm, seed, 300, 0.26)
    einpassen([stamm, krone], hoehe=1)
    return [stamm, krone]


def weide(name, seed):
    """Trauerweide: dicker, kurzer Stamm, breite Kuppel, an deren Rand die Zweige wie ein Vorhang herabhängen"""
    r = random.Random(seed)
    bm = bmesh.new()
    weg = [((0, 0, 0), 0.8), ((0, 0, 0.4), 0.55), ((r.uniform(-0.2, 0.2), r.uniform(-0.2, 0.2), 2.2), 0.45), ((r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3), 3.4), 0.36)]
    rohr(bm, weg, 8)
    spitze = Vector(weg[-1][0])
    for k in range(4):
        a = k / 4 * math.tau + r.uniform(-0.4, 0.4)
        ende = spitze + Vector((math.cos(a) * 2.0, math.sin(a) * 2.0, 1.3))
        rohr(bm, [(spitze - Vector((0, 0, 0.4)), 0.2), (ende, 0.08)], 5)
    stamm = objekt(name + "_stamm", bm)
    helligkeit(stamm, rinde)

    bm = bmesh.new()
    # Kuppel
    kugel(bm, spitze + Vector((0, 0, 1.4)), 2.6, 2, 0.6)
    for k in range(5):
        a = r.uniform(0, math.tau)
        kugel(bm, spitze + Vector((math.cos(a) * 1.6, math.sin(a) * 1.6, r.uniform(0.9, 1.5))), r.uniform(1.2, 1.6), 2, 0.6)
    # Vorhang: lange, schmale Strähnen rund um den Rand, bis fast zum Boden
    # (weit genug auseinander, dass die Hülle sie nicht zu einer Glocke verschmilzt)
    n = 14
    for k in range(n):
        a = k / n * math.tau + r.uniform(-0.1, 0.1)
        rad = (3.1 if k % 2 else 2.45) + r.uniform(-0.1, 0.15)
        oben = spitze.z + r.uniform(1.3, 1.7)
        lang = r.uniform(3.4, 4.6)
        mitte = Vector((spitze.x + math.cos(a) * rad, spitze.y + math.sin(a) * rad, oben - lang / 2))
        kugel(bm, mitte, 0.36, 1, lang / 0.72)
    krone = krone_aus(name, bm, seed, 520, 0.32, 0.2)
    einpassen([stamm, krone], hoehe=1)
    return [stamm, krone]


def totbaum(name, seed):
    """toter Baum: kahler, krummer Stamm mit verzweigten Ästen (Friedhof, Moor, Dunkelwald)"""
    r = random.Random(seed)
    bm = bmesh.new()
    neige = Vector((r.uniform(-0.6, 0.6), r.uniform(-0.6, 0.6), 0))
    weg = [((0, 0, 0), 0.6), ((0, 0, 0.3), 0.38)]
    for i, z in enumerate((1.5, 3.0, 4.3, 5.4)):
        weg.append((Vector((0, 0, z)) + neige * (z / 5.4) ** 1.6 + Vector((r.uniform(-0.2, 0.2), r.uniform(-0.2, 0.2), 0)), 0.32 - i * 0.065))

    def ast(ab, richtung, lang, dick, tiefe):
        knick = ab + richtung * lang * 0.5 + Vector((r.uniform(-0.25, 0.25), r.uniform(-0.25, 0.25), r.uniform(0, 0.3)))
        ende = knick + (richtung + Vector((r.uniform(-0.4, 0.4), r.uniform(-0.4, 0.4), r.uniform(0.1, 0.5)))).normalized() * lang * 0.5
        rohr(bm, [(ab, dick), (knick, dick * 0.7), (ende, dick * 0.35)], 5)
        if tiefe > 0:
            for _ in range(2):
                a = r.uniform(0, math.tau)
                neu = (richtung + Vector((math.cos(a) * 0.8, math.sin(a) * 0.8, 0.4))).normalized()
                ast(ende if r.random() < 0.6 else knick, neu, lang * 0.55, dick * 0.45, tiefe - 1)

    rohr(bm, weg, 7)
    for k in range(r.randint(3, 4)):
        a = k / 4 * math.tau + r.uniform(-0.5, 0.5)
        ab = Vector(weg[r.randint(3, 5)][0])
        ast(ab, Vector((math.cos(a), math.sin(a), r.uniform(0.3, 0.9))).normalized(), r.uniform(1.8, 2.6), 0.14, 1)
    # Wurzeln
    for k in range(3):
        a = k / 3 * math.tau + r.uniform(-0.3, 0.3)
        rohr(bm, [((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.3), 0.16), ((math.cos(a) * 0.9, math.sin(a) * 0.9, 0.0), 0.08)], 5)
    stamm = objekt(name + "_stamm", bm)
    helligkeit(stamm, rinde)
    vereinfache(stamm, 1400)
    einpassen([stamm], hoehe=1)
    return [stamm]


def schilf(name, seed):
    """Schilfbüschel: schmale, gebogene Halme (Krone) und braune Rohrkolben (Stamm)"""
    r = random.Random(seed)
    bm = bmesh.new()
    kolben = bmesh.new()
    for k in range(r.randint(13, 17)):
        a = r.uniform(0, math.tau)
        d = r.uniform(0, 0.45)
        fuss = Vector((math.cos(a) * d, math.sin(a) * d, 0))
        lang = r.uniform(1.1, 1.7)
        bogen = Vector((math.cos(a), math.sin(a), 0)) * r.uniform(0.15, 0.45)
        weg = [(fuss, 0.035), (fuss + bogen * 0.25 + Vector((0, 0, lang * 0.5)), 0.03), (fuss + bogen + Vector((0, 0, lang)), 0.008)]
        rohr(bm, weg, 3)
        if r.random() < 0.35:
            spitze = fuss + bogen * 0.45 + Vector((0, 0, lang * 0.78))
            kugel(kolben, spitze, 0.055, 1, 3.2)
    halme = objekt(name + "_krone", bm)
    helligkeit(halme, lambda co, n: 0.5 + 0.45 * min(1.0, co.z / 1.5))
    teile = [halme]
    if len(kolben.verts):
        k = objekt(name + "_stamm", kolben)
        helligkeit(k, lambda co, n: 0.55 + 0.2 * n.z)
        teile.append(k)
    else:
        kolben.free()
    einpassen(teile, hoehe=1)
    return teile


def alles():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    modelle = []
    for i in (1, 2):
        modelle.append(birke(f"birke{i}", 110 + i))
    for i in (1, 2):
        modelle.append(weide(f"weide{i}", 120 + i))
    for i in (1, 2):
        modelle.append(totbaum(f"totbaum{i}", 130 + i))
    for i in (1, 2):
        modelle.append(schilf(f"schilf{i}", 140 + i))
    for teile in modelle:
        for o in teile:
            material(o)
    return modelle


if __name__ == "__main__":
    modelle = alles()
    os.makedirs(ZIEL, exist_ok=True)
    if BILD:
        uebersicht(modelle, os.path.abspath(BILD))
    for o in bpy.context.scene.collection.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ZIEL, "bestiarium_natur.glb"), export_format="GLB", export_apply=True, export_yup=True,
                              export_vertex_color="ACTIVE", export_materials="EXPORT",
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
    dreiecke = {}
    for o in bpy.context.scene.collection.objects:
        o.data.calc_loop_triangles()
        dreiecke[o.name] = len(o.data.loop_triangles)
    print("NATUR", sum(dreiecke.values()), dreiecke)
