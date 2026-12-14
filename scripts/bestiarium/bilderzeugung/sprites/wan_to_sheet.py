"""Wan clips -> 256 px pixel sprite sheet (rows: idle, move, special; 8 frames each) in sprites_final/<id>_sheet.png (+ strips, gif preview).

ComfyUI must run (BiRefNet cut-outs). Usage:
  uv run --no-project --with pillow --with numpy --with opencv-python-headless python wan_to_sheet.py <id> [<id> ...]
Clips: D:\\outputs\\comfy\\sprites\\wan\\<id>\\{walk,idle,special}_NNNNN_.png (from wan_clips.py).
Loop rows (idle, walk): the period (in frames) with the best match between frame t and t+P is chosen; 8 frames are taken evenly inside one period.
Special row: 8 frames evenly over the whole clip (the clip returns to its start pose).
"""
import json, os, shutil, sys, time, urllib.request
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sprite_poses as sp

WAN = r"D:\outputs\comfy\sprites\wan"
TMP = r"D:\models\sprites_in\wan_tmp"
CUTS = r"D:\outputs\comfy\sprites\wan_cut"
COMFY = "http://127.0.0.1:8188"
FINAL = sp.FINAL
os.makedirs(TMP, exist_ok=True); os.makedirs(CUTS, exist_ok=True)


def variants(i, clip):
    d = os.path.join(WAN, i)
    names = sorted({f.rsplit("_", 2)[0] for f in os.listdir(d) if f.startswith(clip + "-") and f.endswith(".png") and "preview" not in f})
    return names or [clip]


def turn_penalty(files):
    """How much the chest width changes over the clip (a body turning toward the camera gets much wider/narrower than in side view)."""
    ws = []
    for f in files[::2]:
        im = cv2.imread(f); h, w = im.shape[:2]
        bg = np.median(np.concatenate([im[:12, :12].reshape(-1, 3), im[:12, -12:].reshape(-1, 3), im[-12:, :12].reshape(-1, 3), im[-12:, -12:].reshape(-1, 3)]), axis=0)
        m = np.abs(im.astype(np.int32) - bg).sum(axis=2) > 60
        ys, xs = np.where(m)
        if len(ys) < 50: continue
        y0, y1 = ys.min(), ys.max(); band = m[int(y0 + 0.25 * (y1 - y0)):int(y0 + 0.55 * (y1 - y0))]
        cols = np.where(band.any(axis=0))[0]
        if len(cols): ws.append(cols.max() - cols.min() + 1)
    if len(ws) < 4: return 0.0
    w0 = float(np.median(ws[:4]))
    return float(max(abs(w / w0 - 1.0) for w in ws))


def clip_score(files, loop):
    """higher = better: lots of body motion, little drift of the look, (loops: small gap between start and loop end)"""
    g = [small(f) for f in files]
    mov = float(np.mean([np.mean(np.abs(g[k] - g[0])) for k in range(0, len(g), 3)]))
    drift = float(np.mean(np.abs(g[-1] - g[0]))) if not loop else 0.0
    return mov - (0.6 * drift if not loop else 0.0) - 25.0 * max(0.0, turn_penalty(files) - 0.25)


def frames_of(i, clip):
    d = os.path.join(WAN, i)
    fs = sorted(f for f in os.listdir(d) if f.startswith(clip + "_") and f.endswith(".png") and "preview" not in f)
    return [os.path.join(d, f) for f in fs]


def small(p):
    return cv2.resize(cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2GRAY), (88, 88), interpolation=cv2.INTER_AREA).astype(np.float32)


def pick_loop(files, n=8):
    g = [small(f) for f in files]
    best = None
    for P in range(12, min(40, len(g) - 4)):
        for s0 in range(0, min(10, len(g) - P)):
            d = float(np.mean(np.abs(g[s0] - g[s0 + P])))
            # also reward a clearly moving clip (not a still image)
            mov = float(np.mean([np.mean(np.abs(g[s0 + k] - g[s0])) for k in range(0, P, 3)]))
            score = d / (mov + 1.0)
            if best is None or score < best[0]: best = (score, s0, P)
    _, s0, P = best
    return [files[s0 + round(k * P / n)] for k in range(n)], (s0, P)


def pick_once(files, n=8):
    return [files[round(k * (len(files) - 1) / (n - 1))] for k in range(n)]


def pick_return(files, n=8):
    """one-shot action: from frame 0 to the late frame that looks most like the start again; 8 frames evenly between."""
    g = [small(f) for f in files]
    lo = int(len(g) * 0.55)
    end = min(range(lo, len(g)), key=lambda k: float(np.mean(np.abs(g[k] - g[0]))))
    return [files[round(k * end / (n - 1))] for k in range(n)]


def api(path, data=None):
    req = urllib.request.Request(COMFY + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def cut_all(paths, tag):
    """BiRefNet cut-out for each file -> list of RGBA arrays (cached in CUTS)."""
    jobs = []
    for n, p in enumerate(paths):
        out = os.path.join(CUTS, f"{tag}_{n}.png")
        if os.path.exists(out): jobs.append((out, None)); continue
        tmp = os.path.join(TMP, f"{tag}_{n}.png"); shutil.copyfile(p, tmp)
        g = {"1": {"class_type": "LoadImage", "inputs": {"image": f"sprites_in/wan_tmp/{tag}_{n}.png"}},
             "2": {"class_type": "LoadBackgroundRemovalModel", "inputs": {"bg_removal_name": "birefnet.safetensors"}},
             "3": {"class_type": "RemoveBackground", "inputs": {"bg_removal_model": ["2", 0], "image": ["1", 0], "resolution": 1024}},
             "9": {"class_type": "InvertMask", "inputs": {"mask": ["3", 0]}},
             "4": {"class_type": "JoinImageWithAlpha", "inputs": {"image": ["1", 0], "alpha": ["9", 0]}},
             "5": {"class_type": "SaveImage", "inputs": {"images": ["4", 0], "filename_prefix": f"sprites/wan_cutraw/{tag}_{n}"}}}
        jobs.append((out, api("/prompt", {"prompt": g})["prompt_id"]))
    res = []
    for out, pid in jobs:
        if pid:
            t = time.time()
            while time.time() - t < 1500:
                h = api("/history/" + pid)
                if pid in h:
                    img = next(iter(h[pid]["outputs"].values()))["images"][0]
                    shutil.copyfile(os.path.join(r"D:\outputs\comfy", img.get("subfolder", ""), img["filename"]), out); break
                time.sleep(0.5)
        res.append(sp.load_cut(out))
    return res


def build(i):
    rows = {}
    info = {}
    for row, clip, loop in (("idle", "idle", True), ("move", "walk", True), ("special", "special", False)):
        cands = [(clip_score(frames_of(i, v), loop), v) for v in variants(i, clip)]
        sc, best = max(cands)
        fs = frames_of(i, best)
        if not fs: raise RuntimeError(f"no {clip} frames for {i}")
        if loop: sel, info[row] = pick_loop(fs); info[row] = (best, round(sc, 1)) + tuple(info[row])
        else:
            sel = pick_return(fs); info[row] = (best, round(sc, 1), "once")
        rows[row] = cut_all(sel, f"{i}_{row}")
    # one common scale and baseline for all 24 frames
    order = [(r, k) for r in ("idle", "move", "special") for k in range(8)]
    arrs = [rows[r][k] for r, k in order]
    placed = sp.place_all(arrs)
    px = {}
    for r in ("idle", "move", "special"):
        fr = [placed[order.index((r, k))] for k in range(8)]
        px[r] = sp.pixelize(fr)
    sheet = Image.new("RGBA", (sp.CELL * sp.COLS, sp.CELL * 3), (0, 0, 0, 0))
    for r, name in enumerate(("idle", "move", "special")):
        strip = Image.new("RGBA", (sp.CELL * sp.COLS, sp.CELL), (0, 0, 0, 0))
        for c, f in enumerate(px[name]):
            sheet.paste(Image.fromarray(f), (c * sp.CELL, r * sp.CELL)); strip.paste(Image.fromarray(f), (c * sp.CELL, 0))
        strip.save(os.path.join(FINAL, f"{i}_{name}.png"))
    sheet.save(os.path.join(FINAL, f"{i}_sheet.png"))
    seq = []
    for fr in px["idle"] * 2 + px["move"] * 3 + px["special"]:
        bg = Image.new("RGBA", (sp.CELL, sp.CELL), (112, 150, 110, 255)); bg.alpha_composite(Image.fromarray(fr))
        seq.append(bg.convert("P", palette=Image.ADAPTIVE))
    seq[0].save(os.path.join(FINAL, f"{i}_preview.gif"), save_all=True, append_images=seq[1:], duration=100, loop=0, disposal=2)
    return info


if __name__ == "__main__":
    for i in sys.argv[1:]:
        t = time.time()
        print(i, build(i), f"{time.time() - t:.0f}s", flush=True)
