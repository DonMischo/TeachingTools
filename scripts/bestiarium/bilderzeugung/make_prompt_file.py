"""Write the creature prompt file: bildprompts.json (+ bildprompts.md overview).
Needs: all_prompts.json (build_prompts_v2.py, with the chosen STYLE_FILE), briefs (merged), research_notes.json, style json."""
import glob, json, os, sys

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
BRIEFS = r"D:\outputs\comfy\bestiarium_qwen\briefs"
STYLE_FILE = os.environ.get("STYLE_FILE") or os.path.join(HERE, "style.json")
OUT_DIRS = [r"D:\outputs\comfy\bestiarium_qwen", r"C:\Users\micha\Documents\GitHub\TeachingTools\data\bestiarium"]

prompts = {e["id"]: e for e in json.load(open(os.path.join(HERE, "all_prompts.json"), encoding="utf-8"))}
briefs = {}
for f in sorted(glob.glob(os.path.join(BRIEFS, "brief_*.json"))):
    briefs.update(json.load(open(f, encoding="utf-8")))
notes = json.load(open(os.path.join(BRIEFS, "research_notes.json"), encoding="utf-8"))
inputs = []
for n in (1, 2, 3, 4):
    inputs += json.load(open(os.path.join(BRIEFS, f"input_{n}.json"), encoding="utf-8"))
meta = {r["id"]: r for r in inputs}
style = json.load(open(STYLE_FILE, encoding="utf-8"))

out = {"_readme": ("Image prompts for the Bestiarium creature cards (Qwen-Image 2512, 1024x1024, 50 steps, cfg 4, euler/simple, shift 3.1, "
                   "seed = sum of the id's character codes + 7). 'prompt' is the full positive prompt, 'negative' is appended to the model's "
                   "default negative prompt. 'brief' holds the structured scene facts (look, size, habitat, time, light, pose). "
                   "'source' says where they come from: wiki = the game's own wiki text, research = web research (see 'sources')."),
       "style": style, "creatures": {}}
rows = []
for cid, p in prompts.items():
    m, b = meta[cid], briefs[cid]
    n = notes.get(cid)
    out["creatures"][cid] = {
        "name": m["name"], "category": m["category"], "culture": m["culture"], "game_region": p["region"],
        "source": "research" if n else "wiki", "confidence": b["confidence"],
        "sources": (n or {}).get("sources", []), "research_note": (n or {}).get("note"),
        "brief": {k: b[k] for k in ("visual", "scale", "scale_cue", "habitat", "time", "light", "pose", "group")},
        "prompt": p["prompt"], "negative": p["negative"],
    }
    rows.append((p["region"], m["name"], cid, b["scale"], b["time"], b["confidence"], "research" if n else "wiki"))

md = ["# Bestiarium image prompts", "", f"{len(rows)} creatures. Full prompts and sources are in `bildprompts.json`.", "",
      "| Region | Creature | Id | Size | Time | Confidence | Basis |", "|---|---|---|---|---|---|---|"]
md += [f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {r[5]} | {r[6]} |" for r in rows]
for d in OUT_DIRS:
    json.dump(out, open(os.path.join(d, "bildprompts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(os.path.join(d, "bildprompts.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
    print("written", d)
print(len(out["creatures"]), "creatures;", sum(1 for c in out["creatures"].values() if c["source"] == "research"), "researched;",
      sum(1 for c in out["creatures"].values() if c["confidence"] == "low"), "low confidence")
