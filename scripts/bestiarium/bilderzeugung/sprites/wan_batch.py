"""Batch driver: side view -> Wan clips (5B for bipeds, 14B for the rest) -> 256 px pixel sheet, for many creatures. Resumable (skips finished work).

ComfyUI must run. Prompts: sprites/motion/out_*.json (side, walk, idle, special per id); body types: sprites/bodytype/bodytype_all.json.
Usage (always with a uv cache that is not full):
  set UV_CACHE_DIR=D:\\cache\\uv-run
  uv run --no-project --with pillow --with numpy --with opencv-python-headless python wan_batch.py <phase> [--types biped,quadruped] [--limit N] [--ids a,b,c]
Phases:  side     Klein side views (all selected creatures; fast, ~10 s each)
         clips5b  Wan 2.2 5B clips for bipeds (2 seeds, ~4 min per creature)
         clips14b Wan 2.2 14B clips for the other body types (1 seed, ~5 min per creature)
         sheets   cut-outs, loop picking, pixelizing -> sprites_final/<id>_sheet.png (+ strips, gif)
Run the phases in this order so ComfyUI swaps models as rarely as possible.
"""
import glob, json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import wan_clips as wc
import wan_to_sheet as ws

BT = json.load(open(os.path.join(HERE, "bodytype", "bodytype_all.json"), encoding="utf-8"))
PROMPTS = {}
for f in sorted(glob.glob(os.path.join(HERE, "motion", "out_*.json"))):
    PROMPTS.update(json.load(open(f, encoding="utf-8")))
LOG = os.path.join(HERE, "batch.log")
SIDE_BASE = wc.SIDE_PROMPT


def log(msg):
    line = time.strftime("%H:%M:%S ") + msg
    print(line, flush=True)
    open(LOG, "a", encoding="utf-8").write(line + "\n")


def select(args):
    opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
    types = opt("--types"); types = types.split(",") if types else None
    ids = opt("--ids"); ids = ids.split(",") if ids else None
    limit = int(opt("--limit", "0"))
    out = []
    for i, v in sorted(BT.items(), key=lambda kv: (kv[1]["type"], kv[0])):
        if i not in PROMPTS or not os.path.exists(os.path.join(wc.CARDS, i + ".png")): continue
        if ids and i not in ids: continue
        if types and v["type"] not in types: continue
        if v.get("group") or v["type"] == "other": continue          # groups and objects: no creature animation
        out.append(i)
    return out[:limit] if limit else out


def phase_side(ids):
    for i in ids:
        f = os.path.join(wc.POSES, i, "side.png")
        if os.path.exists(f): continue
        wc.SIDE_PROMPT = SIDE_BASE.replace("Pose: standing still in a relaxed neutral pose.", "").strip() + " Pose: " + PROMPTS[i].get("side", "standing still in a relaxed neutral pose.")
        try: wc.side_view(i); log(f"side {i}")
        except Exception as e: log(f"side FAILED {i}: {str(e)[:120]}")


def clips_done(i, c):
    d = os.path.join(wc.OUT, i)
    return os.path.isdir(d) and any(x.startswith(c + "-0_") and x.endswith(".png") for x in os.listdir(d))


SEEDS = (7,)


def phase_clips(ids, big):
    for i in ids:
        if (BT[i]["type"] != "biped") != big: continue
        if not os.path.exists(os.path.join(wc.POSES, i, "side.png")): continue
        import shutil
        shutil.copyfile(os.path.join(wc.POSES, i, "side.png"), os.path.join(wc.IN, f"{i}_side.png"))
        t0 = time.time()
        for c in ("walk", "idle", "special"):
            if clips_done(i, c): continue
            text = PROMPTS[i].get(c) or wc.CLIPS[c]
            n = 65 if c == "special" else 49
            try:
                if big:
                    wc.wait(wc.api("/prompt", {"prompt": wc.wan_graph14(i, f"{c}-0", text, 640, n, 7)})["prompt_id"])
                else:
                    for k, sd in enumerate(SEEDS):
                        wc.wait(wc.api("/prompt", {"prompt": wc.wan_graph(i, f"{c}-{k}", text, 704, n, sd)})["prompt_id"])
            except Exception as e:
                log(f"clip FAILED {i} {c}: {str(e)[:120]}")
        log(f"clips {'14b' if big else '5b'} {i} {time.time() - t0:.0f}s")


def phase_sheets(ids):
    for i in ids:
        if os.path.exists(os.path.join(ws.FINAL, i + "_sheet.png")): continue
        if not all(clips_done(i, c) for c in ("walk", "idle", "special")): continue
        try:
            t0 = time.time(); info = ws.build(i); log(f"sheet {i} {time.time() - t0:.0f}s {info}")
        except Exception as e:
            log(f"sheet FAILED {i}: {str(e)[:150]}")


def auto(ids, chunk=25):
    """side views -> clips -> sheets, chunk by chunk, so finished sheets appear steadily. Resumable."""
    for a in range(0, len(ids), chunk):
        part = ids[a:a + chunk]
        part = [i for i in part if not os.path.exists(os.path.join(ws.FINAL, i + "_sheet.png"))]
        if not part: continue
        log(f"chunk {a // chunk + 1}/{(len(ids) + chunk - 1) // chunk}: {len(part)} creatures")
        phase_side(part)
        phase_clips(part, False)
        phase_clips(part, True)
        phase_sheets(part)


if __name__ == "__main__":
    phase = sys.argv[1]
    ids = select(sys.argv[2:])
    log(f"phase {phase}: {len(ids)} creatures")
    {"side": phase_side, "clips5b": lambda x: phase_clips(x, False), "clips14b": lambda x: phase_clips(x, True), "sheets": phase_sheets, "auto": auto}[phase](ids)
    log(f"phase {phase} done")
