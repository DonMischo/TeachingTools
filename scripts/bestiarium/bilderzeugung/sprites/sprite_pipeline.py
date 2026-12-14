"""Creature card -> transparent cut-out -> tightly cropped -> detailed SVG -> cleaned SVG + transparent PNG.

Usage (ComfyUI must be running on 127.0.0.1:8188, run with: uv run --no-project --with pillow python sprite_pipeline.py ...):
  sprite_pipeline.py butzemann kappa            cards from ..\\all\\<id>.png
  sprite_pipeline.py --unocclude butzemann      first repaint the card without things standing in front of the creature
  sprite_pipeline.py --fast kappa               plain SVG settings (about 60 s instead of about 340 s)
Results: sprites_final\\<id>.svg (no background), sprites_final\\<id>.png (512 px, transparent), cutout PNG kept in D:\\outputs\\comfy\\sprites.
"""
import glob, json, os, shutil, subprocess, sys, time, urllib.request
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svg_post import strip_backgrounds

HERE = os.path.dirname(os.path.abspath(__file__))
CARDS = os.path.join(os.path.dirname(HERE), "all")
IN = r"D:\models\sprites_in"          # ComfyUI input folder (--input-directory D:\models)
OUT = r"D:\outputs\comfy"
FINAL = os.path.join(HERE, "sprites_final")
COMFY = "http://127.0.0.1:8188"
INKSCAPE = r"C:\Program Files\Inkscape\bin\inkscape.exe"
os.makedirs(IN, exist_ok=True); os.makedirs(FINAL, exist_ok=True)

UNOCCLUDE_PROMPT = ("Remove everything that stands in front of the central creature (poles, plants, fences, branches, rocks) and paint the parts of the creature "
                    "that were hidden behind them, completing its body, limbs and clothing naturally in the same illustration style. Keep the creature itself, its face, "
                    "colours, the setting and the lighting exactly unchanged. Nothing may cover the creature any more.")


def post(path, data=None):
    req = urllib.request.Request(COMFY + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def run(graph, timeout=1500):
    pid = post("/prompt", {"prompt": graph})["prompt_id"]
    t = time.time()
    while time.time() - t < timeout:
        h = json.loads(urllib.request.urlopen(COMFY + "/history/" + pid, timeout=60).read())
        if pid in h:  # the history entry appears when the job has finished
            if h[pid]["status"]["status_str"] != "success":
                raise RuntimeError(json.dumps(h[pid]["status"])[:400])
            return h[pid]["outputs"]
        time.sleep(3)
    raise TimeoutError("ComfyUI job")


def newest(pattern):
    fs = glob.glob(pattern)
    return max(fs, key=os.path.getmtime) if fs else None


def unocclude(i, seed=11):
    g = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux3-image-klein-bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "flux3", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": UNOCCLUDE_PROMPT, "clip": ["2", 0]}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "11": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/{i}.png"}},
        "17": {"class_type": "ReferenceMultiLatent", "inputs": {"positive": ["4", 0], "negative": ["5", 0], "vae": ["3", 0], "resolution": "resize",
                                                                "resolution.megapixels": 1.0, "images.image0": ["11", 0]}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["17", 0], "negative": ["17", 1], "latent_image": ["17", 2], "seed": seed,
                                                    "steps": 16, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": f"sprites/unoccluded/{i}"}},
    }
    run(g)
    shutil.copyfile(newest(os.path.join(OUT, "sprites", "unoccluded", i + "_*.png")), os.path.join(IN, i + ".png"))


def cutout(i):
    g = {
        "1": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/{i}.png"}},
        "2": {"class_type": "LoadBackgroundRemovalModel", "inputs": {"bg_removal_name": "birefnet.safetensors"}},
        "3": {"class_type": "RemoveBackground", "inputs": {"bg_removal_model": ["2", 0], "image": ["1", 0], "resolution": 1024}},
        "9": {"class_type": "InvertMask", "inputs": {"mask": ["3", 0]}},  # ComfyUI alpha convention is the opposite of the model's mask
        "4": {"class_type": "JoinImageWithAlpha", "inputs": {"image": ["1", 0], "alpha": ["9", 0]}},
        "5": {"class_type": "SaveImage", "inputs": {"images": ["4", 0], "filename_prefix": f"sprites/cutout/{i}"}},
    }
    run(g)
    return newest(os.path.join(OUT, "sprites", "cutout", i + "_*.png"))


def crop_square(src, dst, margin=0.04, size=1024):
    a = Image.open(src).convert("RGBA")
    bb = a.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    if not bb:
        raise RuntimeError("empty cut-out")
    x0, y0, x1, y1 = bb; w, h = x1 - x0, y1 - y0
    m = int(margin * max(w, h)); s = max(w, h) + 2 * m
    c = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    c.alpha_composite(a.crop(bb), (m + (s - 2 * m - w) // 2, m + (s - 2 * m - h) // 2))
    c.resize((size, size), Image.LANCZOS).save(dst)


def vectorize(i, fast=False, seed=0):
    vec = {"model": ["6", 0], "images": ["1", 0], "mask": ["1", 1], "seed": seed, "crop_to_image": True, "loop_guard": True}
    if fast:
        vec.update({"temperature": 0.6, "max_new_tokens": 20000})
    else:  # full detail: about 340 s
        vec.update({"temperature": 0.4, "max_new_tokens": 31000, "candidates": 3, "color_refine": 0.85, "geometry_snap": 0.6, "detail_patches": 2})
    g = {
        "1": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/{i}_crop.png"}},
        "6": {"class_type": "FLUnlimitedSVGModelLoader", "inputs": {"download_if_missing": False, "precision": "bf16", "cuda_graphs": True}},
        "7": {"class_type": "FLUnlimitedSVGVectorize", "inputs": vec},
        "8": {"class_type": "FLUnlimitedSVGSave", "inputs": {"svg": ["7", 0], "filename_prefix": f"sprites/svg_raw/{i}"}},
    }
    run(g)
    return newest(os.path.join(OUT, "sprites", "svg_raw", i + "_*.svg"))


def finish(i, raw_svg):
    svg = strip_backgrounds(open(raw_svg, encoding="utf-8").read())
    dst = os.path.join(FINAL, i + ".svg")
    open(dst, "w", encoding="utf-8").write(svg)
    subprocess.run([INKSCAPE, dst, "-o", os.path.join(FINAL, i + ".png"), "-w", "512", "-h", "512", "--export-background-opacity=0"], check=True, capture_output=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    fast, unocc = "--fast" in sys.argv, "--unocclude" in sys.argv
    for i in args:
        t = time.time()
        src = os.path.join(CARDS, i + ".png")
        shutil.copyfile(src, os.path.join(IN, i + ".png"))
        if unocc:
            unocclude(i)
        cut = cutout(i)
        crop_square(cut, os.path.join(IN, i + "_crop.png"))
        finish(i, vectorize(i, fast=fast))
        print(f"{i}: done in {time.time() - t:.0f}s -> {FINAL}", flush=True)


if __name__ == "__main__":
    main()
