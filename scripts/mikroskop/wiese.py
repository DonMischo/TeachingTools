"""Rendert die sechs Aufnahmen "Buche auf der Wiese" und schreibt foto.json.

Neu bauen (aus dem Repo-Wurzelverzeichnis, je Bild ein eigener Aufruf):
  B="C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
  for i in 1 2 3 4 5 6; do "$B" -b --factory-startup -P scripts/mikroskop/wiese.py -- --bilder $i --breite 1600 --proben 112 --aus <ordner>; done
  "$B" -b --factory-startup -P scripts/mikroskop/klinge.py -- <ordner>
  python scripts/mikroskop/webp.py <ordner>        # PNG -> frontend/public/mikroskop/foto-N.webp und klinge.webp
foto.json allein (ohne Rendern): ... wiese.py -- --nur-json
"""
import argparse
import json
import math
import os
import sys
import time

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
sys.dont_write_bytecode = True

import numpy as np
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

import gemeinsam as g
import baum
import blatt
import landschaft

JSON = os.path.join(HIER, "..", "..", "frontend", "src", "lib", "mikroskop", "foto.json")


def schreibe_json():
    bilder = []
    for i, b in enumerate(g.BREITEN):
        x, y = g.mitte(b)
        bilder.append({"datei": f"foto-{i + 1}.webp", "b": b, "x": round(x, 6), "y": round(y, 6)})
    daten = {"bilder": bilder, **blatt.linien()}
    with open(JSON, "w", encoding="utf-8", newline="\n") as f:
        json.dump(daten, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def pruefe(cam):
    """Punkte der K-Ebene durch jede Kamera projizieren und mit b, x, y vergleichen"""
    sc = bpy.context.scene
    schlimm = 0.0
    for b in g.BREITEN:
        g.stelle(cam.data, b)
        bpy.context.view_layer.update()
        x, y = g.mitte(b)
        for u, v in ((0.5, 0.5), (0.0, 0.0), (1.0, 1.0), (0.2, 0.8)):
            X = x + (u - 0.5) * b
            Y_unten = y + (v - 0.5) * b * 9 / 16
            p = world_to_camera_view(sc, cam, Vector(g.welt(X, -Y_unten).tolist()))
            fehler = max(abs(p.x - u), abs((1 - p.y) - v)) * 1600
            schlimm = max(schlimm, fehler)
    print(f"PRUEFUNG Ausschnitt-Fehler max {schlimm:.4f} px (bei 1600)")
    assert schlimm < 0.6


def szene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    rinde, zweig = baum.rinde_material(), baum.zweigrinde_material()
    kronenlaub = baum.kronenlaub_material()
    knospen = g.matt("knospe", (0.10, 0.040, 0.015), (0.32, 0.17, 0.065), 700.0, False, 0.45)
    n = baum.geruest(rinde, zweig, kronenlaub)
    print("Zweigfaecher:", n, "Blaetter etwa:", n * 27)
    blatt.zweig(zweig, knospen)
    landschaft.wiese()
    landschaft.ferne()
    landschaft.himmel()
    landschaft.licht()
    landschaft.pollen()
    return sc


def einstellungen(sc, breite, proben):
    sc.render.engine = "CYCLES"
    sc.render.resolution_x, sc.render.resolution_y = breite, breite * 9 // 16
    c = sc.cycles
    c.samples = proben
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.015 if proben > 80 else 0.03
    c.use_denoising = True
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.denoising_prefilter = "ACCURATE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 2, 2
    c.transmission_bounces, c.transparent_max_bounces = 4, 8
    c.sample_clamp_indirect = 6.0
    c.caustics_reflective = c.caustics_refractive = False
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.15
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"


def main():
    if os.name == "nt":       # niedrige Prioritaet: der Rechner bleibt bedienbar
        import ctypes
        k = ctypes.windll.kernel32
        k.GetCurrentProcess.restype = ctypes.c_void_p
        k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x4000)
    p = argparse.ArgumentParser()
    p.add_argument("--bilder", default="1,2,3,4,5,6")
    p.add_argument("--breite", type=int, default=640)
    p.add_argument("--proben", type=int, default=32)
    p.add_argument("--aus", default=".")
    p.add_argument("--name", default="foto-{i}")
    p.add_argument("--nur-json", action="store_true")
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if a.nur_json:
        schreibe_json()
        return
    t0 = time.time()
    sc = szene()
    cam = g.kamera(g.BREITEN[0])
    einstellungen(sc, a.breite, a.proben)
    pruefe(cam)
    schreibe_json()
    print(f"BAUZEIT {time.time() - t0:.1f} s")
    for i in (int(s) for s in a.bilder.split(",")):
        g.stelle(cam.data, g.BREITEN[i - 1])
        sc.render.filepath = os.path.join(os.path.abspath(a.aus), a.name.format(i=i) + ".png")
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"RENDERZEIT Bild {i}: {time.time() - t:.1f} s")


main()
