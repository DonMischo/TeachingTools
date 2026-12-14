"""Creature card -> side-view pose set (FLUX 3 Klein edit) -> cut-outs -> 256 px pixel sheet with idle / move / special rows.

Needs ComfyUI running on 127.0.0.1:8188. Run:
  uv run --no-project --with pillow --with numpy --with opencv-python-headless python sprite_poses.py <id> [<id> ...] [--redo-poses]
The cards come from ..\\all\\<id>.png (a repainted card, if you made one, can be put into D:\\models\\sprites_in\\<id>.png first with --use-input).
Outputs per creature in D:\\outputs\\comfy\\sprites\\poses\\<id>\\ (poses + cut-outs) and sprites_final\\<id>_{sheet.png,preview.gif,idle.png,move.png,special.png}.
"""
import json, math, os, shutil, sys, time, urllib.request
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CARDS = os.path.join(os.path.dirname(HERE), "all")
IN = r"D:\models\sprites_in"
OUT = r"D:\outputs\comfy\sprites\poses"
FINAL = os.path.join(HERE, "sprites_final")
COMFY = "http://127.0.0.1:8188"
CELL, COLS, FIG, COLORS, OUTLINE_PX = 256, 8, 224, 32, 2
OUTLINE = (24, 18, 28, 255)
os.makedirs(IN, exist_ok=True); os.makedirs(FINAL, exist_ok=True)

SAME = ("Redraw this exact same creature on the same plain flat light grey background, in strict side view facing right, with identical design, colours, clothing, "
        "proportions, size and illustration style, the whole creature fully inside the frame. Pose: ")
POSES = {
    "side":  "standing still in a relaxed neutral pose.",
    "idle2": "the same standing pose a moment later, breathing in deeply: chest and shoulders clearly raised, head tilted up a little, hair, cloth, tail or wings shifted slightly upward and the weight on the other foot, a subtle but clearly visible difference from the neutral pose.",
    "walkA": "mid-stride contact pose of a walk cycle: the front leg stretched forward with the heel touching the ground, the back leg stretched behind with the heel lifted, arms swinging opposite to the legs.",
    "walkB": "passing pose of a walk cycle: the legs close together under the body, one foot lifted and passing the standing leg, the body slightly higher, arms hanging near the body.",
    "walkC": "mid-stride contact pose of a walk cycle with the opposite legs: the other leg forward with the heel touching the ground and the first leg behind with the heel lifted, arms swinging opposite to the legs.",
    "walkD": "passing pose of a walk cycle with the other foot lifted and passing the standing leg, the body slightly higher, arms hanging near the body.",
}
MOVE_TYPE = {"jersey-devil": "fly", "peri": "fly"}   # default is walk; fly = wing-flap poses, feet off the ground
FLY_POSES = {
    "flapA": "flying in the air, wings raised high above the body at the top of the wing beat, body hovering, legs hanging relaxed.",
    "flapB": "flying in the air, wings held out level to the sides at the middle of the wing beat, body hovering, legs hanging relaxed.",
    "flapC": "flying in the air, wings swept down low below the body at the bottom of the wing beat, body slightly lifted, legs hanging relaxed.",
}
# three phases of a signature action per creature: anticipation, peak, follow-through
SPECIAL = {
    "butzemann": ["crouching low and leaning forward, both arms drawn back, hands clawed.",
                  "lunging forward with both arms raised high and clawed fingers spread wide, mouth open in a startling roar.",
                  "straightening up again, arms coming down, still leaning slightly forward."],
    "bilwis-bilwiz": ["winding up, the scythe drawn back behind his shoulder, knees slightly bent.",
                      "swinging the scythe in a big forward arc at full extension, body leaning into the swing.",
                      "finishing the swing, the scythe low in front, body turned forward, recovering."],
    "nekomata-bakeneko": ["crouching low with the front paws stretched forward and the haunches raised, both tails curled up.",
                          "rising up on the hind legs with the front paws lifted, both long tails swirling high in the air, mouth open.",
                          "dropping back down onto all four paws, tails still swaying."],
    "jersey-devil": ["crouching with the wings folded and the head lowered.",
                     "rearing up with both wings spread wide open and the head thrown back in a shriek.",
                     "folding the wings halfway back while settling down."],
    "peri": ["lifting one hand, wings starting to open.",
             "wings spread wide open and one hand raised high, glowing sparkles floating above the hand.",
             "lowering the hand, wings halfway closed, sparkles fading."],
}
EXTRA = {}
_pj = os.path.join(HERE, "batch20_poses.json")
if os.path.exists(_pj):
    EXTRA = json.load(open(_pj, encoding="utf-8"))
GENERIC_SPECIAL = ["crouching and gathering energy for its signature move.", "performing its signature move at full extension, dramatic and clear.", "finishing the move and recovering."]


def api(path, data=None):
    req = urllib.request.Request(COMFY + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def wait(pid, timeout=900):
    t = time.time()
    while time.time() - t < timeout:
        h = api("/history/" + pid)
        if pid in h:
            if h[pid]["status"]["status_str"] != "success":
                raise RuntimeError(json.dumps(h[pid]["status"])[:300])
            return
        time.sleep(2)
    raise TimeoutError(pid)


def edit_graph(ref, prompt, seed, prefix):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux3-image-klein-bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "flux3", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "11": {"class_type": "LoadImage", "inputs": {"image": ref}},
        "17": {"class_type": "ReferenceMultiLatent", "inputs": {"positive": ["4", 0], "negative": ["5", 0], "vae": ["3", 0], "resolution": "resize",
                                                                "resolution.megapixels": 1.0, "images.image0": ["11", 0]}},
        "7": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["17", 0], "negative": ["17", 1], "latent_image": ["17", 2], "seed": seed,
                                                    "steps": 16, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": prefix}},
    }


def cut_graph(ref, prefix):
    return {
        "1": {"class_type": "LoadImage", "inputs": {"image": ref}},
        "2": {"class_type": "LoadBackgroundRemovalModel", "inputs": {"bg_removal_name": "birefnet.safetensors"}},
        "3": {"class_type": "RemoveBackground", "inputs": {"bg_removal_model": ["2", 0], "image": ["1", 0], "resolution": 1024}},
        "9": {"class_type": "InvertMask", "inputs": {"mask": ["3", 0]}},
        "4": {"class_type": "JoinImageWithAlpha", "inputs": {"image": ["1", 0], "alpha": ["9", 0]}},
        "5": {"class_type": "SaveImage", "inputs": {"images": ["4", 0], "filename_prefix": prefix}},
    }


def newest(folder, stem):
    fs = [f for f in os.listdir(folder) if f.startswith(stem + "_")] if os.path.isdir(folder) else []
    return os.path.join(folder, max(fs, key=lambda f: os.path.getmtime(os.path.join(folder, f)))) if fs else None


def generate(i, use_input=False, redo=False):
    d = os.path.join(OUT, i); os.makedirs(d, exist_ok=True)
    card = f"sprites_in/{i}.png"
    if not use_input:
        shutil.copyfile(os.path.join(CARDS, i + ".png"), os.path.join(IN, i + ".png"))
    sp = (EXTRA.get(i) or {}).get("special") or SPECIAL.get(i, GENERIC_SPECIAL)
    jobs = dict(POSES)
    ex = EXTRA.get(i) or {}
    if ex.get("move_type") == "custom" and ex.get("move_poses"):
        for k in ("walkA", "walkB", "walkC", "walkD"): jobs.pop(k)
        for n, t in zip("ABC", ex["move_poses"]): jobs["move" + n] = t
    elif MOVE_TYPE.get(i) == "fly":
        for k in ("walkA", "walkB", "walkC", "walkD"): jobs.pop(k)
        jobs.update(FLY_POSES)
    for k, t in enumerate(sp):
        jobs[f"spec{k + 1}"] = t
    # 1) side view from the card
    sidefile = os.path.join(d, "side.png")
    if redo or not os.path.exists(sidefile):
        pid = api("/prompt", {"prompt": edit_graph(card, SAME + POSES["side"], 1, f"sprites/poses/{i}/side")})["prompt_id"]; wait(pid)
        shutil.copyfile(newest(d, "side"), sidefile)
    shutil.copyfile(sidefile, os.path.join(IN, f"{i}_side.png"))
    # 2) all other poses from the side view
    pend = []
    for k, text in jobs.items():
        if k == "side": continue
        if not redo and os.path.exists(os.path.join(d, k + ".png")): continue
        pid = api("/prompt", {"prompt": edit_graph(f"sprites_in/{i}_side.png", SAME + text, 5, f"sprites/poses/{i}/{k}")})["prompt_id"]
        pend.append((k, pid))
    for k, pid in pend:
        wait(pid)
        shutil.copyfile(newest(d, k), os.path.join(d, k + ".png"))
    # 3) cut-outs
    for k in jobs:
        cut = os.path.join(d, k + "_cut.png")
        if os.path.exists(cut) and not redo: continue
        shutil.copyfile(os.path.join(d, k + ".png"), os.path.join(IN, f"{i}_{k}_p.png"))
        pid = api("/prompt", {"prompt": cut_graph(f"sprites_in/{i}_{k}_p.png", f"sprites/poses/{i}/cut_{k}")})["prompt_id"]; wait(pid)
        shutil.copyfile(newest(d, "cut_" + k), cut)
    return d, list(jobs)


# ---------- animation ----------
def load_cut(path):
    a = np.array(Image.open(path).convert("RGBA"))
    al = a[..., 3] > 40
    # drop tiny islands (shadows, specks)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(al.astype(np.uint8), 8)
    keep = np.zeros_like(al)
    if n > 1:
        big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        for l in range(1, n):
            if l == big or stats[l, cv2.CC_STAT_AREA] > 0.04 * stats[big, cv2.CC_STAT_AREA]:
                keep |= lab == l
    a[..., 3] = np.where(keep, a[..., 3], 0)
    return a


def place_all(arrs):
    """Same scale for every pose; feet on one baseline, body centre of mass on one vertical line."""
    def ext(a):
        ys, xs = np.where(a[..., 3] > 40); return ys.max() - ys.min() + 1, xs.max() - xs.min() + 1
    h0 = ext(arrs[0])[0]
    scale = FIG / h0
    for a in arrs:  # keep the widest/tallest pose inside the cell
        h, w = ext(a); scale = min(scale, (CELL - 10) / w, (CELL - 14) / h)
    outs = []
    for a in arrs:
        ys, xs = np.where(a[..., 3] > 40)
        cx = xs.mean(); bottom = ys.max()
        im = Image.fromarray(a).resize((round(a.shape[1] * scale), round(a.shape[0] * scale)), Image.LANCZOS)
        cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
        ox = round(CELL / 2 - cx * scale); oy = round(CELL - 12 - bottom * scale)
        cell.alpha_composite(im, (0, 0)) if False else cell.paste(im, (ox, oy), im)
        outs.append(np.array(cell))
    return outs


def flow_blend(A, B, t):
    """Morph between two RGBA frames with optical flow (premultiplied so the alpha edge stays clean)."""
    def pm(x):
        f = x.astype(np.float32); f[..., :3] *= f[..., 3:4] / 255.0; return f
    pa, pb = pm(A), pm(B)
    ga = cv2.cvtColor(A[..., :3], cv2.COLOR_RGB2GRAY); gb = cv2.cvtColor(B[..., :3], cv2.COLOR_RGB2GRAY)
    ga = np.where(A[..., 3] > 40, ga, 0).astype(np.uint8); gb = np.where(B[..., 3] > 40, gb, 0).astype(np.uint8)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    fab = dis.calc(ga, gb, None); fba = dis.calc(gb, ga, None)
    h, w = ga.shape; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wa = cv2.remap(pa, gx - fab[..., 0] * t, gy - fab[..., 1] * t, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    wb = cv2.remap(pb, gx - fba[..., 0] * (1 - t), gy - fba[..., 1] * (1 - t), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    m = (1 - t) * wa + t * wb
    al = m[..., 3:4]; rgb = np.where(al > 1, m[..., :3] / np.maximum(al, 1) * 255.0, 0)
    return np.concatenate([np.clip(rgb, 0, 255), np.clip(al, 0, 255)], axis=2).astype(np.uint8)


def path_frames(keys, us):
    """Sample a polyline through the key frames at positions us (0 = keys[0], 1 = keys[1], ...)."""
    out = []
    for u in us:
        k = int(math.floor(u)); t = u - k
        if k >= len(keys) - 1: k, t = len(keys) - 2, 1.0
        out.append(keys[k].copy() if t < 1e-6 else (keys[k + 1].copy() if t > 1 - 1e-6 else flow_blend(keys[k], keys[k + 1], t)))
    return out


def lift(f):
    from PIL import ImageEnhance
    a = f[..., 3].copy()
    im = ImageEnhance.Brightness(ImageEnhance.Color(Image.fromarray(f[..., :3])).enhance(1.25)).enhance(1.12)
    o = np.array(im); return np.concatenate([o, a[..., None]], axis=2)


def pixelize(frames):
    frames = [lift(f) for f in frames]
    allrgb = np.concatenate([f[f[..., 3] > 110][:, :3] for f in frames])
    strip = Image.fromarray(allrgb.reshape(1, -1, 3).astype(np.uint8))
    pal = strip.quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    outs = []
    for f in frames:
        a = f[..., 3] > 110
        rgb = np.array(Image.fromarray(f[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert("RGB"))
        o = np.zeros(f.shape, np.uint8); o[a, :3] = rgb[a]; o[a, 3] = 255
        cur = a
        for _ in range(OUTLINE_PX):
            p = np.pad(cur, 1); cur = cur | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        o[cur & ~a] = OUTLINE
        outs.append(o)
    return outs


def animate(i, d, keys):
    arrs = place_all([load_cut(os.path.join(d, k + "_cut.png")) for k in keys])
    P = dict(zip(keys, arrs))
    idle = path_frames([P["side"], P["idle2"]], [0, .25, .5, .75, 1, .75, .5, .25])
    if "moveA" in P:
        move = [P[k].copy() for k in ("moveA", "moveB", "moveC", "moveB") * 2]
    elif "flapA" in P:   # flight: key poses directly, two wing beats per row (blending far-apart wing poses would ghost)
        move = [P[k].copy() for k in ("flapA", "flapB", "flapC", "flapB") * 2]
    else:
        move = path_frames([P["walkA"], P["walkB"], P["walkC"], P["walkD"], P["walkA"]], [0, .5, 1, 1.5, 2, 2.5, 3, 3.5])
    sp = [P[k].copy() for k in keys if k.startswith("spec")]
    spec = [P["side"].copy(), sp[0], sp[0], sp[1], sp[1], sp[2], sp[2], P["side"].copy()]   # held key poses, no blends
    rows = [idle, move, spec]
    px = [pixelize(r) for r in rows]
    # same palette per row is not enforced across rows on purpose (each row quantised from its own frames) - keep 32 colours each
    sheet = Image.new("RGBA", (CELL * COLS, CELL * 3), (0, 0, 0, 0))
    for r, fr in enumerate(px):
        strip = Image.new("RGBA", (CELL * COLS, CELL), (0, 0, 0, 0))
        for c, f in enumerate(fr):
            sheet.paste(Image.fromarray(f), (c * CELL, r * CELL)); strip.paste(Image.fromarray(f), (c * CELL, 0))
        strip.save(os.path.join(FINAL, f"{i}_{['idle', 'move', 'special'][r]}.png"))
    sheet.save(os.path.join(FINAL, f"{i}_sheet.png"))
    seq = []
    for fr in px[0] * 2 + px[1] * 2 + px[2]:
        bg = Image.new("RGBA", (CELL, CELL), (112, 150, 110, 255)); bg.alpha_composite(Image.fromarray(fr))
        seq.append(bg.convert("P", palette=Image.ADAPTIVE))
    seq[0].save(os.path.join(FINAL, f"{i}_preview.gif"), save_all=True, append_images=seq[1:], duration=110, loop=0, disposal=2)


def main():
    ids = [a for a in sys.argv[1:] if not a.startswith("--")]
    for i in ids:
        t = time.time()
        d, keys = generate(i, use_input="--use-input" in sys.argv, redo="--redo-poses" in sys.argv)
        animate(i, d, keys)
        print(f"{i}: done in {time.time() - t:.0f}s", flush=True)


if __name__ == "__main__":
    main()
