"""Greeting pose for every pixel sprite: FLUX 3 Klein edit of the raw image -> cut-out -> 128 px sprite in <tag>\\gruss.
Shown in the game when a creature speaks (WesenBild zeile 2). Resumable. ComfyUI must run on 127.0.0.1:8188.
  uv run --no-project --with pillow --with numpy python gen_pose.py [--ids a,b] [--tag v1] [--seed 11]"""
import argparse, glob, json, os, shutil, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import test_flux_lib as tf
import pixeln

PROMPT = ("This exact same pixel art game sprite in a lively greeting pose: it raises one arm, paw or wing towards the viewer and opens its mouth as if calling out. "
          "If it has no arms or wings, it rears up and lifts its head. Add nothing new: no fire, no glow, no objects. "
          "Keep the same character, face, colours, clothing, drawing style, size in the picture and the same plain flat background. Exactly one subject, no text.")


# Lichter und Flammen haben keine Arme: Sie lodern auf
FLARE = ("This exact same pixel art light or flame sprite, flaring up: a little bigger and brighter with livelier flickering wisps and sparks. "
         "Same colours, same drawing style, same plain flat background. No face, no person, no text.")
LICHTER = {"ma-tr-i", "luz-mala", "mabui", "wisp", "min-min-light", "will-o-the-wisp", "bang-fai-phaya-nak"}


def edit_graph(ref, seed, prefix, prompt):
    g = tf.graph(prompt, seed, prefix)
    g["5"] = {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}}
    del g["6"]
    g["11"] = {"class_type": "LoadImage", "inputs": {"image": ref}}
    g["17"] = {"class_type": "ReferenceMultiLatent", "inputs": {"positive": ["4", 0], "negative": ["5", 0], "vae": ["3", 0], "resolution": "resize",
                                                              "resolution.megapixels": 1.0, "images.image0": ["11", 0]}}
    g["7"]["inputs"].update({"positive": ["17", 0], "negative": ["17", 1], "latent_image": ["17", 2]})
    return g


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default=""); ap.add_argument("--tag", default="v1"); ap.add_argument("--seed", type=int, default=11)
    a = ap.parse_args()
    root = os.path.join(r"D:\outputs\comfy\bestiarium_pixelstil", a.tag)
    ids = a.ids.split(",") if a.ids else sorted(os.path.splitext(os.path.basename(f))[0] for f in glob.glob(os.path.join(root, "px", "*.png")))
    for d in ("gruss_raw", "gruss_cut", "gruss"): os.makedirs(os.path.join(root, d), exist_ok=True)
    todo = [i for i in ids if not os.path.exists(os.path.join(root, "gruss_raw", i + ".png"))]
    print(len(todo), "to generate", flush=True)
    for k in range(0, len(todo), 30):
        jobs = []
        os.makedirs(pixeln.IN, exist_ok=True)
        for i in todo[k:k + 30]:
            ref = f"sprites_in/pose_ref_{i}.png"
            shutil.copyfile(os.path.join(root, "raw", i + ".png"), os.path.join(pixeln.IN, f"pose_ref_{i}.png"))
            jobs.append((i, tf.http("/prompt", {"prompt": edit_graph(ref, a.seed, f"bestiarium_pixelstil/tmp/g_{i}", FLARE if i in LICHTER else PROMPT)})["prompt_id"]))
        for i, pid in jobs:
            while True:
                h = tf.http("/history/" + pid)
                if pid in h and h[pid].get("outputs"):
                    img = next(iter(h[pid]["outputs"].values()))["images"][0]
                    shutil.copyfile(os.path.join(r"D:\outputs\comfy", img.get("subfolder", ""), img["filename"]), os.path.join(root, "gruss_raw", i + ".png")); break
                if pid in h and h[pid].get("status", {}).get("status_str") == "error": print("gen error", i, flush=True); break
                time.sleep(1.5)
            os.remove(os.path.join(pixeln.IN, f"pose_ref_{i}.png"))
        print("generated", min(k + 30, len(todo)), "/", len(todo), flush=True)
    for n, i in enumerate(ids):
        raw, cutf, pxf = (os.path.join(root, d, i + ".png") for d in ("gruss_raw", "gruss_cut", "gruss"))
        if os.path.exists(pxf) or not os.path.exists(raw): continue
        try:
            if not os.path.exists(cutf): pixeln.cut(raw, cutf)
            pixeln.pixel(cutf).save(pxf)
        except Exception as e: print("pixel error", i, e, flush=True)
        if n % 25 == 0: print("pixel", n, "/", len(ids), flush=True)
    print("done", flush=True)


main()
