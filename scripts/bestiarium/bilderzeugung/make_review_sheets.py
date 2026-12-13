"""Build labelled review sheets (6 tiles each, 3x2) of all finished images + review_input_N.json (brief per tile) for N review agents.
Snapshot of the images present when it runs. Output: D:\\outputs\\comfy\\bestiarium_qwen\\review\\"""
import glob, json, math, os, sys
from PIL import Image, ImageDraw, ImageFont

sys.stdout.reconfigure(encoding="utf-8")
D = r"D:\outputs\comfy\bestiarium_qwen"
OUT = os.environ.get("REVIEW_DIR") or os.path.join(D, "review")
os.makedirs(OUT, exist_ok=True)
AGENTS = int(sys.argv[1]) if len(sys.argv) > 1 else 4
TILE = 640
IMGD = os.environ.get("IMG_DIR") or os.path.join(D, "all")

data = json.load(open(os.path.join(D, "bildprompts.json"), encoding="utf-8"))["creatures"]
order = [e["id"] for e in json.load(open(os.path.join(D, "all_prompts.json"), encoding="utf-8"))]
done = [i for i in order if os.path.exists(os.path.join(IMGD, i + ".png"))]
if os.environ.get("EXCLUDE_JSON"):  # review only images that were not reviewed yet
    _ex = json.load(open(os.environ["EXCLUDE_JSON"], encoding="utf-8"))
    done = [i for i in done if i not in _ex]
OVR = json.load(open(os.environ["OVERRIDES_FILE"], encoding="utf-8")) if os.environ.get("OVERRIDES_FILE") else {}
if OVR:  # redo review: only the re-rendered creatures, judged against the corrected brief
    done = [i for i in done if i in OVR]
try:
    font = ImageFont.truetype("arialbd.ttf", 30)
except Exception:
    font = ImageFont.load_default()

sheets = []
for s in range(0, len(done), 6):
    ids = done[s:s + 6]
    sheet = Image.new("RGB", (TILE * 3, TILE * 2), "white")
    tiles = []
    for k, cid in enumerate(ids):
        im = Image.open(os.path.join(IMGD, cid + ".png")).convert("RGB").resize((TILE, TILE), Image.LANCZOS)
        d = ImageDraw.Draw(im)
        label = f"{k + 1}: {cid}"
        w = d.textlength(label, font=font)
        d.rectangle([0, 0, w + 16, 42], fill=(0, 0, 0))
        d.text((8, 4), label, fill=(255, 255, 0), font=font)
        sheet.paste(im, ((k % 3) * TILE, (k // 3) * TILE))
        c = data[cid]
        brief = dict(c["brief"])
        ov = OVR.get(cid, {})
        for kk in ("visual", "scale", "scale_cue", "habitat", "time", "group", "pose", "light"):
            if kk in ov:
                brief[kk] = ov[kk]
        if ov.get("extra"):
            brief["must_have"] = ov["extra"]
        if ov.get("negative"):
            brief["must_not_show"] = ov["negative"]
        tiles.append({"pos": k + 1, "id": cid, "name": c["name"], "category": c["category"], "culture": c["culture"],
                      "confidence": c["confidence"], "brief": brief})
    path = os.path.join(OUT, f"sheet_{s // 6 + 1:03d}.png")
    sheet.save(path)
    sheets.append({"sheet": path, "tiles": tiles})

per = math.ceil(len(sheets) / AGENTS)
for a in range(AGENTS):
    chunk = sheets[a * per:(a + 1) * per]
    json.dump(chunk, open(os.path.join(OUT, f"review_input_{a + 1}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"agent {a + 1}: {len(chunk)} sheets, {sum(len(c['tiles']) for c in chunk)} images")
print(len(done), "images in", len(sheets), "sheets")
