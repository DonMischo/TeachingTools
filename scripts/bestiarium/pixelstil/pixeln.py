"""Raw FLUX sprite -> real pixel sprite: BiRefNet cut-out (ComfyUI) -> crop -> box downscale -> limited palette -> 1 px outline.
Usage: python pixeln.py <raw_dir> <out_dir> [--h 112] [--colors 24]   (ComfyUI on 127.0.0.1:8188, birefnet in D:\\models\\background_removal)"""
import json, os, shutil, sys, time, urllib.request, glob
import numpy as np
from PIL import Image
COMFY = "http://127.0.0.1:8188"; IN = os.environ.get("COMFY_INPUT", os.path.expanduser(r"~\Documents\ComfyUI\input")) + r"\sprites_in"; OUTLINE = (20, 16, 28, 255)

def api(path, data=None):
    req = urllib.request.Request(COMFY + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())

def cut(src, dst):
    name = "ps_" + os.path.basename(src); os.makedirs(IN, exist_ok=True); shutil.copyfile(src, os.path.join(IN, name))
    g = {"1": {"class_type": "LoadImage", "inputs": {"image": "sprites_in/" + name}},
         "2": {"class_type": "LoadBackgroundRemovalModel", "inputs": {"bg_removal_name": "birefnet.safetensors"}},
         "3": {"class_type": "RemoveBackground", "inputs": {"bg_removal_model": ["2", 0], "image": ["1", 0], "resolution": 1024}},
         "9": {"class_type": "InvertMask", "inputs": {"mask": ["3", 0]}},
         "4": {"class_type": "JoinImageWithAlpha", "inputs": {"image": ["1", 0], "alpha": ["9", 0]}},
         "5": {"class_type": "SaveImage", "inputs": {"images": ["4", 0], "filename_prefix": "bestiarium_pixelstil/tmp/cut"}}}
    pid = api("/prompt", {"prompt": g})["prompt_id"]
    while True:
        h = api("/history/" + pid)
        if pid in h:
            img = next(iter(h[pid]["outputs"].values()))["images"][0]
            shutil.copyfile(os.path.join(r"D:\outputs\comfy", img.get("subfolder", ""), img["filename"]), dst); return
        time.sleep(1)

CELL = 128

def _nearest(rgb, pal):
    d = ((rgb[:, None, :].astype(np.int32) - pal[None, :, :].astype(np.int32)) ** 2).sum(-1)
    return pal[d.argmin(1)]

def pixel(cutfile, H=116, COLORS=24, W=122, accents=4):
    """Cut-out -> square CELL x CELL pixel sprite: feet on one baseline, centred, limited palette that keeps small bright accents (eyes, glow)."""
    a = Image.open(cutfile).convert("RGBA"); bb = a.getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox(); a = a.crop(bb)
    s = min(H / a.height, W / a.width); a = a.resize((max(1, round(a.width * s)), max(1, round(a.height * s))), Image.BOX)
    al = np.array(a.getchannel("A")) > 128
    rgb = np.array(a.convert("RGB"))
    px = rgb[al]
    base = Image.fromarray(px.reshape(1, -1, 3)).quantize(colors=COLORS - accents, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = np.array(base.getpalette()[: (COLORS - accents) * 3], np.uint8).reshape(-1, 3)
    mx, mn = px.max(1).astype(float), px.min(1).astype(float)
    sat = (mx - mn) / np.maximum(mx, 1)
    hot = px[(sat > 0.55) & (mx > 175)]
    if len(hot) >= 6:
        acc = np.array(Image.fromarray(hot.reshape(1, -1, 3)).quantize(colors=accents, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")).reshape(-1, 3)
        acc = np.unique(acc, axis=0)
        pal = np.concatenate([pal, acc])
    out = np.zeros(rgb.shape[:2] + (4,), np.uint8)
    out[al, :3] = _nearest(px, pal); out[al, 3] = 255
    p = np.pad(al, 1); ring = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~al
    big = np.zeros((out.shape[0] + 2, out.shape[1] + 2, 4), np.uint8); big[1:-1, 1:-1] = out
    big[np.pad(ring, 1) & (big[..., 3] == 0)] = OUTLINE
    sp = Image.fromarray(big); cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    cell.paste(sp, ((CELL - sp.width) // 2, CELL - 3 - sp.height), sp)
    return cell

if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]; H = int(sys.argv[sys.argv.index("--h") + 1]) if "--h" in sys.argv else 112
    C = int(sys.argv[sys.argv.index("--colors") + 1]) if "--colors" in sys.argv else 24
    os.makedirs(dst, exist_ok=True); os.makedirs(os.path.join(dst, "cut"), exist_ok=True)
    for f in sorted(glob.glob(os.path.join(src, "*.png"))):
        b = os.path.splitext(os.path.basename(f))[0]; c = os.path.join(dst, "cut", b + ".png")
        if not os.path.exists(c): cut(f, c)
        px = pixel(c); px.save(os.path.join(dst, b + ".png")); print(b, px.size, flush=True)
