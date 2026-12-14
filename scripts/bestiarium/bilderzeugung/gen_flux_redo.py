"""FLUX 3 Klein pass for creatures that still fail with Qwen. Writes flux_r3/<id>.png (does not touch all/)."""
import json, os, sys, time, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_flux3 import graph, http, COMFY
D = r"D:\outputs\comfy\bestiarium_qwen"
OUT = os.path.join(D, "flux_r3"); os.makedirs(OUT, exist_ok=True)
fails = json.load(open(os.path.join(D, "review_redo3", "redo3_all.json"), encoding="utf-8"))
ids = [k for k, v in fails.items() if v["verdict"] == "fail"]
pr = {}
for f in ("redo_prompts_3.json", "redo_prompts_4.json"):
    for e in json.load(open(os.path.join(D, f), encoding="utf-8")): pr[e["id"]] = e["prompt"]
SEED = int(os.environ.get("FLUX_SEED_OFFSET", "0"))
jobs = []
for i in ids:
    seed = sum(map(ord, i)) + 7 + SEED
    jobs.append((i, http("/prompt", {"prompt": graph(pr[i], seed, 15, "flux_r3_tmp/" + i)})["prompt_id"]))
for i, pid in jobs:
    while True:
        h = http("/history/" + pid)
        if pid in h and h[pid].get("outputs"):
            img = next(iter(h[pid]["outputs"].values()))["images"][0]
            q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img.get("subfolder", ""), "type": "output"})
            open(os.path.join(OUT, i + ".png"), "wb").write(urllib.request.urlopen(COMFY + "/view?" + q).read())
            print("ok", i, flush=True); break
        if pid in h and h[pid].get("status", {}).get("status_str") == "error":
            print("ERR", i, flush=True); break
        time.sleep(2)
