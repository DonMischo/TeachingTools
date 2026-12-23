"""Copy finished animation sheets (idle, walk, special) into the game and write their sizes.
  python deploy_bewegt.py <folder with id.png + id.json> [--exclude a,b]
    -> frontend/public/bestiarium/pixel/bewegt/<id>.png + frontend/src/lib/bestiarium/pixelbewegt.json
Json per id: [frame width, frame height, y of the feet, pixels walked per walk loop]. The feet are always at half the width.
Same for every sheet, so constants in components/bestiarium/WesenBewegt.tsx: rows idle/walk/special with 12/12/16 frames."""
import glob, json, os, shutil, sys
SRC = sys.argv[1]; ex = set((sys.argv[sys.argv.index("--exclude") + 1] if "--exclude" in sys.argv else "").split(","))
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "frontend"))
DST = os.path.join(ROOT, "public", "bestiarium", "pixel", "bewegt"); os.makedirs(DST, exist_ok=True)
aus = {}
for f in sorted(glob.glob(os.path.join(SRC, "*.json"))):
    j = json.load(open(f, encoding="utf-8"))
    if "clips" not in j or j["id"] in ex: continue
    c = j["clips"]; i = j["id"]
    assert [(c[k]["row"], c[k]["frames"]) for k in ("idle", "walk", "special")] == [(0, 12), (1, 12), (2, 16)], i
    assert j["pivot"][0] * 2 == j["frameWidth"], i
    shutil.copyfile(f[:-5] + ".png", os.path.join(DST, i + ".png"))
    aus[i] = [j["frameWidth"], j["frameHeight"], j["pivot"][1], c["walk"]["pixelsPerLoop"]]
with open(os.path.join(ROOT, "src", "lib", "bestiarium", "pixelbewegt.json"), "w", encoding="utf-8", newline="\n") as d:
    d.write("{\n" + ",\n".join(f"{json.dumps(i)}: {json.dumps(v)}" for i, v in aus.items()) + "\n}\n")
print(len(aus), "sheets deployed,", sum(os.path.getsize(os.path.join(DST, i + ".png")) for i in aus) // 1024, "KB; pixels per loop", min(v[3] for v in aus.values()), "to", max(v[3] for v in aus.values()))
