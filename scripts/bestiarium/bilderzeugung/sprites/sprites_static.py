"""Static pixel sprite (256x256, transparent) for creature cards: card image -> BiRefNet cut-out (ComfyUI) -> crop -> palette + outline.

ComfyUI must run on 127.0.0.1:8188. Usage:
  uv run --no-project --with pillow --with numpy --with opencv-python-headless python sprites_static.py <id> [<id> ...]
  uv run ... sprites_static.py --ids-file ids.json          (json list)
  --out DIR   output folder (default: TeachingTools/frontend/public/bestiarium/sprites)
  --force     redo existing sprites
Cards are read from ..\\all\\<id>.png. Cut-outs are cached in D:\\outputs\\comfy\\sprites\\static_cut\\<id>.png.
"""
import json, os, shutil, sys, time, urllib.request
import numpy as np
from PIL import Image, ImageEnhance
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
CARDS = os.environ.get("CARDS_DIR") or os.path.join(os.path.dirname(HERE), "all")
IN = r"D:\models\sprites_in"
CUT = r"D:\outputs\comfy\sprites\static_cut"
OUTDIR = r"C:\Users\micha\Documents\GitHub\TeachingTools\frontend\public\bestiarium\sprites"
COMFY = "http://127.0.0.1:8188"
CELL, FIG, COLORS, OUTLINE_PX = 256, 232, 32, 2
OUTLINE = (24, 18, 28, 255)
os.makedirs(IN, exist_ok=True); os.makedirs(CUT, exist_ok=True)


def api(path, data=None):
    req = urllib.request.Request(COMFY + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def cut_graph(ref, prefix):
    return {
        "1": {"class_type": "LoadImage", "inputs": {"image": ref}},
        "2": {"class_type": "LoadBackgroundRemovalModel", "inputs": {"bg_removal_name": "birefnet.safetensors"}},
        "3": {"class_type": "RemoveBackground", "inputs": {"bg_removal_model": ["2", 0], "image": ["1", 0], "resolution": 1024}},
        "9": {"class_type": "InvertMask", "inputs": {"mask": ["3", 0]}},
        "4": {"class_type": "JoinImageWithAlpha", "inputs": {"image": ["1", 0], "alpha": ["9", 0]}},
        "5": {"class_type": "SaveImage", "inputs": {"images": ["4", 0], "filename_prefix": prefix}},
    }


def cutouts(ids):
    """Queue all missing cut-outs, then collect them."""
    jobs = []
    for i in ids:
        if os.path.exists(os.path.join(CUT, i + ".png")): continue
        shutil.copyfile(os.path.join(CARDS, i + ".png"), os.path.join(IN, f"st_{i}.png"))
        pid = api("/prompt", {"prompt": cut_graph(f"sprites_in/st_{i}.png", f"sprites/static_raw/{i}")})["prompt_id"]
        jobs.append((i, pid))
    for i, pid in jobs:
        t = time.time()
        while time.time() - t < 1200:
            h = api("/history/" + pid)
            if pid in h:
                if h[pid]["status"]["status_str"] != "success": print("cut failed", i, flush=True); break
                img = next(iter(h[pid]["outputs"].values()))["images"][0]
                src = os.path.join(r"D:\outputs\comfy", img.get("subfolder", ""), img["filename"])
                shutil.copyfile(src, os.path.join(CUT, i + ".png")); break
            time.sleep(1)


def load_figure(path):
    a = np.array(Image.open(path).convert("RGBA"))
    al = a[..., 3] > 40
    n, lab, stats, _ = cv2.connectedComponentsWithStats(al.astype(np.uint8), 8)
    keep = np.zeros_like(al)
    if n > 1:
        big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        for l in range(1, n):
            if l == big or stats[l, cv2.CC_STAT_AREA] > 0.05 * stats[big, cv2.CC_STAT_AREA]:
                keep |= lab == l
    a[..., 3] = np.where(keep, a[..., 3], 0)
    ys, xs = np.where(a[..., 3] > 40)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def pixelize(fig_arr):
    h, w = fig_arr.shape[:2]
    s = min((CELL - 6) / w, FIG / h)
    im = Image.fromarray(fig_arr).resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    rgb = ImageEnhance.Brightness(ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(1.25)).enhance(1.1)).enhance(1.1)
    al = np.array(im.getchannel("A")) > 110
    pal = Image.fromarray(np.array(rgb)[al].reshape(1, -1, 3)).quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    q = np.array(rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert("RGB"))
    out = np.zeros(q.shape[:2] + (4,), np.uint8); out[al, :3] = q[al]; out[al, 3] = 255
    cur = al
    for _ in range(OUTLINE_PX):
        p = np.pad(cur, 1); cur = cur | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    out[cur & ~al] = OUTLINE
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    o = Image.fromarray(out)
    cell.paste(o, ((CELL - o.width) // 2, CELL - 6 - o.height + OUTLINE_PX), o)   # feet on one baseline, centred
    return cell


def main():
    args = sys.argv[1:]
    force = "--force" in args
    out = OUTDIR
    ids = []
    k = 0
    while k < len(args):
        a = args[k]
        if a == "--out": out = args[k + 1]; k += 1
        elif a == "--ids-file": ids += json.load(open(args[k + 1], encoding="utf-8")); k += 1
        elif not a.startswith("--"): ids.append(a)
        k += 1
    os.makedirs(out, exist_ok=True)
    todo = [i for i in ids if force or not os.path.exists(os.path.join(out, i + ".png"))]
    cutouts(todo)
    done = 0
    for i in todo:
        c = os.path.join(CUT, i + ".png")
        if not os.path.exists(c): continue
        px = pixelize(load_figure(c))
        px.convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(out, i + ".png"), optimize=True) if False else px.save(os.path.join(out, i + ".png"), optimize=True)
        done += 1
    print(f"{done}/{len(todo)} sprites written to {out}", flush=True)


if __name__ == "__main__":
    main()
