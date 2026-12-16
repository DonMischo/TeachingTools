import sys, glob, os
from PIL import Image, ImageDraw
src, out, z = sys.argv[1], sys.argv[2], int(sys.argv[3]); cols = int(sys.argv[4]) if len(sys.argv) > 4 else 4
fs = sorted(glob.glob(os.path.join(src, "*.png")))[int(sys.argv[5]) if len(sys.argv) > 5 else 0:][: int(sys.argv[6]) if len(sys.argv) > 6 else 999]
cw = 128 * z; ch = 128 * z + 14
im = Image.new("RGB", (cw * cols, ch * ((len(fs) + cols - 1) // cols)), (28, 32, 44)); d = ImageDraw.Draw(im)
for k, f in enumerate(fs):
    t = Image.open(f).convert("RGBA"); t = t.resize((t.width * z, t.height * z), Image.NEAREST)
    x, y = (k % cols) * cw, (k // cols) * ch
    im.paste(t, (x, y + 14), t); d.text((x + 3, y + 1), os.path.splitext(os.path.basename(f))[0][:28], fill=(200, 205, 220))
im.save(out)
