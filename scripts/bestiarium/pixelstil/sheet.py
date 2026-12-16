import sys, glob, os
from PIL import Image
src, out, tag = sys.argv[1], sys.argv[2], sys.argv[3]
fs = sorted(glob.glob(os.path.join(src, f"*_{tag}.png")))
w = 340
im = Image.new("RGB", (w * 3, w * ((len(fs) + 2) // 3)), (20, 22, 30))
for k, f in enumerate(fs):
    t = Image.open(f).convert("RGB").resize((w, w), Image.NEAREST)
    im.paste(t, ((k % 3) * w, (k // 3) * w))
im.save(out)
