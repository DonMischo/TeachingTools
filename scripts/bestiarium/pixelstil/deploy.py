"""Copy finished pixel sprites into the game and write the id list.
  python deploy.py <tag> [--exclude a,b]   -> frontend/public/bestiarium/pixel/<id>.png + frontend/src/lib/bestiarium/pixelfiguren.json
                                              greeting poses (<tag>\\gruss, gen_pose.py) -> pixel/gruss/<id>.png + pixelgruss.json
Ids in `--exclude` (failed review) are left out so the old figure shows."""
import glob, json, os, shutil, sys
tag = sys.argv[1]; ex = set((sys.argv[sys.argv.index("--exclude") + 1] if "--exclude" in sys.argv else "").split(","))
SRC = os.path.join(r"D:\outputs\comfy\bestiarium_pixelstil", tag, "px")
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "frontend"))
DST = os.path.join(ROOT, "public", "bestiarium", "pixel"); os.makedirs(DST, exist_ok=True)
ids = []
for f in sorted(glob.glob(os.path.join(SRC, "*.png"))):
    i = os.path.splitext(os.path.basename(f))[0]
    if i in ex: continue
    shutil.copyfile(f, os.path.join(DST, i + ".png")); ids.append(i)
json.dump(ids, open(os.path.join(ROOT, "src", "lib", "bestiarium", "pixelfiguren.json"), "w"), indent=0)
gruss = []
aus = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pose_aus.txt")   # only the pose is skipped, the sprite stays
ohne_pose = {z.strip() for z in open(aus, encoding="utf-8") if z.strip() and not z.startswith("#")} if os.path.exists(aus) else set()
os.makedirs(os.path.join(DST, "gruss"), exist_ok=True)
for i in ids:
    f = os.path.join(r"D:\outputs\comfy\bestiarium_pixelstil", tag, "gruss", i + ".png")
    ziel = os.path.join(DST, "gruss", i + ".png")
    if i in ohne_pose:
        if os.path.exists(ziel): os.remove(ziel)
        continue
    if os.path.exists(f): shutil.copyfile(f, ziel); gruss.append(i)
json.dump(gruss, open(os.path.join(ROOT, "src", "lib", "bestiarium", "pixelgruss.json"), "w"), indent=0)
print(len(ids), "sprites deployed,", len(gruss), "greeting poses")
