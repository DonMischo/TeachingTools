"""Puppet walk cycle from one side-view cut-out: legs = blue-skin pixels below the hem, rotated +-theta about the hip; robe sways; body bobs.
usage: puppet_walk.py <id> <cut_png> [theta_deg] [sway_px]"""
import os, sys, math
import cv2, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sprite_poses as sp
# far (back) leg outline in crop coordinates: everything of the leg mask inside this polygon belongs to the far leg
FAR_POLY = [(150, 760), (200, 760), (205, 830), (272, 858), (274, 892), (240, 892), (215, 882), (190, 872), (160, 864), (150, 830)]
FAR_FULL = [(100, 760), (200, 760), (205, 830), (272, 858), (274, 892), (240, 892), (215, 882), (190, 872), (160, 862), (100, 862)]

def build(i, cut, theta=12.0, sway=10.0, hip_y=775, hip_x=165, hem_y=560, leg_y=770, n=8, bob=8.0, lift=14.0):
    a = sp.load_cut(cut); ys, xs = np.where(a[..., 3] > 40); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    a = a[y0:y1 + 1, x0:x1 + 1].copy(); H, W = a.shape[:2]
    rgb = a[..., :3].astype(int); alpha = a[..., 3] > 40
    yy = np.arange(H)[:, None] * np.ones((1, W))
    blue = (rgb[..., 2] - rgb[..., 0] > 18) & alpha & (yy >= leg_y)
    blue = cv2.morphologyEx(blue.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    legm = cv2.dilate(blue.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & alpha & (yy >= leg_y)
    nlab, lab, st, _ = cv2.connectedComponentsWithStats(legm.astype(np.uint8), 8)       # drop stray specks of blue robe tatters
    keepm = np.zeros_like(legm)
    for l in range(1, nlab):
        if st[l, cv2.CC_STAT_AREA] > 600: keepm |= lab == l
    legm = keepm
    robe = a.copy(); robe[legm, 3] = 0
    # fill the holes left by the legs with robe colour so nothing shows through when the legs swing away
    hole = legm.astype(np.uint8) * 255
    fill = cv2.inpaint(np.ascontiguousarray(a[..., :3]), hole, 5, cv2.INPAINT_TELEA)
    robe[legm, :3] = fill[legm]; robe[legm, 3] = 255
    robe[..., 3] = np.where(legm, 0, robe[..., 3])        # holes stay empty below the hem line; legs fill them
    far = np.zeros((H, W), np.uint8)
    cv2.fillPoly(far, [np.array(FAR_POLY, np.int32) - 0], 1)
    farm = legm & (far > 0); nearm = legm & ~farm
    far2 = np.zeros((H, W), np.uint8); cv2.fillPoly(far2, [np.array(FAR_FULL, np.int32)], 1)   # far leg incl. the shin hidden behind the near leg
    leg_far = a.copy(); leg_far[~(legm & (far2 > 0)), 3] = 0
    leg_near = a.copy(); leg_near[~nearm, 3] = 0
    pad = 60; CW = W + 2 * pad; CH = H + 40
    def canvas(layer, dx=0, dy=0):
        c = np.zeros((CH, CW, 4), np.uint8); c[20 + dy:20 + dy + H, pad + dx:pad + dx + W] = layer if (dx == 0 and dy == 0) else c[20 + dy:20 + dy + H, pad + dx:pad + dx + W]; return c
    def over(dst, src):
        s = src[..., 3:4] / 255.0; d = dst[..., 3:4] / 255.0; o = s + d * (1 - s)
        rgb_ = (src[..., :3] * s + dst[..., :3] * d * (1 - s)) / np.maximum(o, 1e-6)
        return np.concatenate([rgb_, o * 255], -1).astype(np.uint8)
    frames = []
    for k in range(n):
        ph = 2 * math.pi * k / n
        b = bob * abs(math.sin(ph))                         # body rises at the passing poses
        c = np.zeros((CH, CW, 4), np.uint8)
        # legs: two copies rotated in antiphase; swinging-forward leg lifts
        for sgn, shade, layer in ((-1, 0.8, leg_far), (1, 1.0, leg_near)):
            th = sgn * theta * math.sin(ph); fw = max(0.0, sgn * math.cos(ph))
            M = cv2.getRotationMatrix2D((hip_x + pad, hip_y + 20), -th, 1.0); M[1, 2] += -lift * fw - b; M[0, 2] += sgn * 58.0 * math.sin(ph)
            L = np.zeros((CH, CW, 4), np.uint8); L[20:20 + H, pad:pad + W] = layer
            L = cv2.warpAffine(L, M, (CW, CH), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
            L[..., :3] = (L[..., :3] * shade).astype(np.uint8)
            c = over(c, L)
        # robe: rows below hem_y shift sideways in a travelling wave, growing toward the hem; whole body bobs
        R = np.zeros((CH, CW, 4), np.uint8); R[20:20 + H, pad:pad + W] = robe
        mapx = np.tile(np.arange(CW, dtype=np.float32), (CH, 1)); mapy = np.tile(np.arange(CH, dtype=np.float32)[:, None], (1, CW))
        t = np.clip((mapy - 20 - hem_y) / (H - hem_y), 0, 1)
        dx = -sway * t ** 1.3 * np.sin(ph - 5.0 * t) - 0.5 * sway * t
        yy_ = mapy - 20
        upper = np.clip((hip_y - yy_) / hip_y, 0, 1)                      # 0 at the hips, 1 at the top
        dx = dx - 5.0 * math.sin(ph + 0.6) * upper                          # torso leans and counter-sways
        headw = np.clip((300 - yy_) / 120, 0, 1)                           # head blends in above the shoulders
        dx = dx - 5.0 * math.sin(2 * ph + 1.0) * headw
        up = np.where(yy_ < hip_y, b, 0) - 5.0 * math.sin(2 * ph) * headw   # head nods twice per stride
        R = cv2.remap(R, (mapx - dx).astype(np.float32), (mapy + up).astype(np.float32), cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
        c = over(c, R); frames.append(c)
    return frames

if __name__ == "__main__":
    i, cut = sys.argv[1], sys.argv[2]
    th = float(sys.argv[3]) if len(sys.argv) > 3 else 8.0; sw = float(sys.argv[4]) if len(sys.argv) > 4 else 10.0
    fr = build(i, cut, th, sw)
    placed = sp.place_all(fr); pix = sp.pixelize(placed)
    out = os.path.join(r"D:\outputs\comfy\sprites\puppet", i); os.makedirs(out, exist_ok=True)
    strip = Image.new("RGBA", (256 * len(pix), 256)); [strip.paste(Image.fromarray(p), (256 * k, 0)) for k, p in enumerate(pix)]
    strip.save(os.path.join(out, "walk_strip.png"))
    gifs = []
    for p in pix:
        bg = Image.new("RGBA", (256, 256), (118, 126, 140, 255)); bg.alpha_composite(Image.fromarray(p)); gifs.append(bg.resize((512, 512), Image.NEAREST).convert("P"))
    gifs[0].save(os.path.join(out, "walk.gif"), save_all=True, append_images=gifs[1:], duration=110, loop=0)
    print("ok", len(pix))
