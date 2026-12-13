"""usage: pixel_sheet_side.py <poses_dir> <out_dir> [per_page=20] [ids...]  -> pages of pixel ref | result"""
import os, sys, json
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; per = int(sys.argv[3]) if len(sys.argv) > 3 else 20
ids = sys.argv[4:] or sorted(d for d in os.listdir(src) if os.path.exists(os.path.join(src, d, "side.png")))
SPR = r"C:\Users\micha\Documents\GitHub\TeachingTools\frontend\public\bestiarium\sprites"
os.makedirs(out, exist_ok=True); T = 256; cols = 5
for p in range(0, len(ids), per):
    ch = ids[p:p+per]; rows = (len(ch) + cols - 1) // cols
    sh = Image.new("RGB", (cols * 2 * T, rows * (T + 16)), (40, 40, 40)); d = ImageDraw.Draw(sh)
    for k, i in enumerate(ch):
        x, y = (k % cols) * 2 * T, (k // cols) * (T + 16)
        r = Image.open(os.path.join(SPR, i + ".png")).convert("RGBA"); bg = Image.new("RGBA", r.size, (200,200,200,255)); bg.alpha_composite(r)
        sh.paste(bg.convert("RGB").resize((T, T), Image.NEAREST), (x, y + 16))
        s = Image.open(os.path.join(src, i, "side.png")).convert("RGB"); s.thumbnail((T, T)); sh.paste(s, (x + T, y + 16))
        d.text((x + 4, y + 2), i, fill=(255, 255, 255))
    sh.save(os.path.join(out, f"page_{p//per+1:02d}_{ch[0]}_to_{ch[-1]}.png"))
