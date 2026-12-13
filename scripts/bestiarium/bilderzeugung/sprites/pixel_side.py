"""Pixel-faithful side views via Klein edit. usage: pixel_side.py <id> [<id>...] | --all [--limit N] [--seed S] [--out DIR] [--prompt-variant V]
Reference = repo pixel sprite 4x nearest on flat grey. Output D:\\outputs\\comfy\\sprites\\poses_pixel\\<id>\\side.png"""
import os, sys, json, shutil, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wan_clips as wc
from PIL import Image
REPO = r"C:\Users\micha\Documents\GitHub\TeachingTools\frontend"
SPR = REPO + r"\public\bestiarium\sprites"
OUT = r"D:\outputs\comfy\sprites\poses_pixel"
GREY = (200, 200, 200)
HERE = os.path.dirname(os.path.abspath(__file__))
SIDE = {}
for f in glob.glob(os.path.join(HERE, "motion", "out_*.json")):
    for k, v in json.load(open(f, encoding="utf-8")).items(): SIDE[k] = v.get("side", "")
BT = json.load(open(os.path.join(HERE, "bodytype", "bodytype_all.json"), encoding="utf-8"))
PROMPT = ("Redraw this exact same pixel art creature in strict side profile view facing right, on a plain flat light grey background. "
          "Keep the exact same colours, palette, clothing, markings, proportions and size, and keep the chunky pixel art style with hard pixel edges and no smoothing or painting. "
          "The whole figure is fully inside the frame, feet visible. Pose: {side}")

def ref(i):
    im = Image.open(os.path.join(SPR, i + ".png")).convert("RGBA")
    bg = Image.new("RGBA", im.size, GREY + (255,)); bg.alpha_composite(im)
    bg = bg.convert("RGB").resize((im.width * 4, im.height * 4), Image.NEAREST)
    bg.save(os.path.join(wc.IN, "px_" + i + ".png"))

def run(i, seed=1, out=OUT, prompt=PROMPT):
    f = os.path.join(out, i, "side.png")
    if os.path.exists(f): return
    ref(i)
    side = SIDE.get(i) or "standing still in a relaxed neutral pose."
    p = prompt.format(side=side)
    g = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux3-image-klein-bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "flux3", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": p, "clip": ["2", 0]}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "11": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/px_{i}.png"}},
        "17": {"class_type": "ReferenceMultiLatent", "inputs": {"positive": ["4", 0], "negative": ["5", 0], "vae": ["3", 0], "resolution": "resize", "resolution.megapixels": 1.0, "images.image0": ["11", 0]}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["17", 0], "negative": ["17", 1], "latent_image": ["17", 2], "seed": seed, "steps": 16, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": f"sprites/pixelside/{i}"}},
    }
    pid = wc.api("/prompt", {"prompt": g})["prompt_id"]; wc.wait(pid)
    h = wc.api("/history/" + pid)[pid]["outputs"]["9"]["images"][0]
    src = os.path.join(r"D:\outputs\comfy", h.get("subfolder", ""), h["filename"])
    os.makedirs(os.path.dirname(f), exist_ok=True); shutil.copyfile(src, f); print("done", i, flush=True)

if __name__ == "__main__":
    a = sys.argv[1:]; out = OUT; seed = 1
    if "--out" in a: k = a.index("--out"); out = a[k+1]; del a[k:k+2]
    if "--seed" in a: k = a.index("--seed"); seed = int(a[k+1]); del a[k:k+2]
    if a == ["--all"]:
        a = [i for i in json.load(open(os.path.join(REPO, "src/lib/bestiarium/sprites.json"), encoding="utf-8")) if not BT.get(i, {}).get("group")]
    for i in a:
        try: run(i, seed, out)
        except Exception as e: print("FAIL", i, e, flush=True)
