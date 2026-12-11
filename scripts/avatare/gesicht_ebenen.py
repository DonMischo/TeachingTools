"""
Anime-Gesicht in Ebenen für die Figurenwahl: Augenform, Augenfarbe und Mund sind im Spiel frei kombinierbar.

Das Gesicht der Figuren ist eine Textur auf einem Kugelstück (basis.gesicht). Statt jede Kombination zu backen, malt dieses
Skript die Bestandteile einzeln als PNG (512 × 512, transparent, gleiche Gradkoordinaten wie basis.gesicht_textur):
  weiss_<augen>   Augäpfel                          iris_<augen>   Iris in Grau (Spiel färbt: dunkel → hell)
  ober_<augen>    Glanzlichter, Lidstrich, Wimpern   braue_<augen>  Brauen in Weiß (Spiel färbt)
  mund_<mund>     Mund und Nase                      wange          Wangenröte
Das Spiel (components/gebaeude/anpassen.ts) legt sie zur Textur zusammen.

Aufruf: blender -b --factory-startup --python scripts/avatare/gesicht_ebenen.py -- <zielordner>
"""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from basis import rgb, G_LON, G_LAT, STIL

AUGEN = {
    "gross": {**{k: v for k, v in STIL["w"].items() if k not in ("mund", "roete")}, "froh": False},
    "klein": {**{k: v for k, v in STIL["m"].items() if k not in ("mund", "roete")}, "froh": False},
    "sanft": dict(auge_b=10.5, auge_h=13.0, auge_y=-2.5, lid_bogen=0.3, lid_hoch=0.85, lid_neig=-0.04, lid_dick=0.09, fluegel=False,
                  iris_b=8.0, iris_h=11.0, glanz=(2.6, 3.2, 1.1), braue_y=18.5, braue_bogen=1.8, braue_dick=0.8, braue_innen=-0.3, froh=False),
    "muede": dict(auge_b=10.0, auge_h=11.0, auge_y=-3.5, lid_bogen=0.05, lid_hoch=0.15, lid_neig=0.0, lid_dick=0.14, fluegel=False,
                  iris_b=6.8, iris_h=9.5, glanz=(1.8, 2.2, 0.8), braue_y=15.5, braue_bogen=0.8, braue_dick=1.0, braue_innen=0.3, froh=False),
    "froh": dict(auge_b=10.0, auge_h=11.0, auge_y=-2.0, lid_bogen=0.2, lid_hoch=0.8, lid_neig=0.0, lid_dick=0.11, fluegel=False,
                 iris_b=7.0, iris_h=9.0, glanz=(2.0, 2.4, 0.9), braue_y=19.5, braue_bogen=1.8, braue_dick=0.85, braue_innen=-0.4, froh=True),
}
MUND = ("laecheln", "breit", "katze", "ruhig")
SCHICHTEN_AUGEN = ("weiss", "iris", "ober", "braue")


def male(schicht, augen=None, mund=None, aufl=512):
    """Eine Ebene als Pixelliste (RGBA, linear, unten links beginnend wie Blender)"""
    st = AUGEN[augen] if augen else None
    W = H = aufl
    px = [0.0] * (W * H * 4)
    weiss = rgb(0xfbfbff); lid = rgb(0x231626); rot = rgb(0xff7c96)
    schatten = rgb(0x5a3a30); lippe = rgb(0x5e3030); mundf = rgb(0x8a2a3a); zunge = rgb(0xf07a8a); zahn = rgb(0xfbfbff)
    ih, idk = (1.0, 1.0, 1.0), (0.35, 0.35, 0.35)   # Iris als Grauwerte: Spiel färbt dunkel → hell

    def ueber(i, farbe, a):
        if a <= 0:
            return
        a = min(1.0, a)
        r, g, b, aa = px[i:i + 4]
        na = a + aa * (1 - a)
        if na <= 0:
            return
        px[i] = (farbe[0] * a + r * aa * (1 - a)) / na
        px[i + 1] = (farbe[1] * a + g * aa * (1 - a)) / na
        px[i + 2] = (farbe[2] * a + b * aa * (1 - a)) / na
        px[i + 3] = na

    def kante(d, weich=0.08):
        return max(0.0, min(1.0, (1 - d) / weich + 0.5))

    for y in range(H):
        lat = G_LAT[0] + (y + 0.5) / H * (G_LAT[1] - G_LAT[0])
        # Zeilen ohne Inhalt überspringen (Augen und Brauen liegen hoch, Mund niedrig)
        if schicht in SCHICHTEN_AUGEN and not (-10 < lat < 27):
            continue
        if schicht == "mund" and not (-31 < lat < -9):
            continue
        if schicht == "wange" and not (-17 < lat < -7):
            continue
        for x in range(W):
            lon = G_LON[0] + (x + 0.5) / W * (G_LON[1] - G_LON[0])
            i = (y * W + x) * 4
            if schicht == "wange":
                for s in (-1, 1):
                    d = ((lon - s * 27) / 7) ** 2 + ((lat + 12) / 3.4) ** 2
                    if d < 1.6:
                        ueber(i, rot, 0.4 * math.exp(-d * 1.6))
            elif schicht == "mund":
                if mund == "breit":
                    if 0 < lon < 1.0 and -14.5 < lat < -9.5:   # Nase: kurzer Schattenstrich
                        ueber(i, schatten, 0.4 * (1 - abs(lat + 12) / 2.5))
                    if abs(lon) < 10.8:                       # breites, offenes Grinsen mit oberer Zahnreihe
                        oben = -23.2 + 1.4 * (lon / 10.0) ** 2
                        unten = oben - 4.8 * math.sqrt(max(0.0, 1 - (lon / 10.0) ** 2))
                        if unten < lat < oben:
                            ueber(i, zahn if lat > oben - 1.5 and abs(lon) < 8.0 else rgb(0x3a1a1a), 1.0)
                        if abs(lat - oben) < 0.5 or (abs(lat - unten) < 0.45 and abs(lon) < 9.4):
                            ueber(i, lippe, 0.95)
                else:
                    d = (lon / 1.1) ** 2 + ((lat + 13) / 0.8) ** 2   # Nase: zarter Schattenpunkt
                    if d < 1.5:
                        ueber(i, schatten, 0.35 * kante(d, 0.4))
                    if mund == "laecheln" and abs(lon) < 6.0 and -29.5 < lat < -22:   # kleines offenes D mit Zunge
                        oben = -23.0 + 0.3 * (lon / 5.4) ** 2
                        unten = -23.2 - 4.4 * math.sqrt(max(0.0, 1 - (lon / 5.4) ** 2))
                        if unten < lat < oben:
                            ueber(i, zunge if lat < unten + 1.8 and abs(lon) < 3.2 else mundf, 1.0)
                        if abs(lat - oben) < 0.5 and abs(lon) < 5.8:
                            ueber(i, lid, 0.9)
                    elif mund == "katze":                      # ω: zwei kleine Bögen unter der Nase
                        for s in (-1, 1):
                            u = (lon - s * 2.7) / 2.7
                            if abs(u) < 1:
                                ya = -23.0 - 2.2 * math.sqrt(1 - u * u)
                                if abs(lat - ya) < 0.5:
                                    ueber(i, lid, 0.92)
                    elif mund == "ruhig" and abs(lon) < 4.4:   # kleines, ruhiges Lächeln
                        ya = -24.6 + 1.3 * (lon / 4.4) ** 2
                        if abs(lat - ya) < 0.45:
                            ueber(i, lippe, 0.95)
            elif schicht == "braue":
                for s in (-1, 1):
                    ex = (lon - s * 20) / 9.5
                    if abs(ex) < 1:
                        innen = -s * ex
                        bogen_y = st["braue_y"] + st["braue_bogen"] * (1 - ex * ex) - st["braue_innen"] * innen
                        if abs(lat - bogen_y) < st["braue_dick"] * (1 - 0.35 * abs(ex)):
                            ueber(i, (1, 1, 1), 0.95)
            else:   # weiss, iris, ober
                for cx, s in ((-20.0, -1), (20.0, 1)):
                    cy = st["auge_y"]
                    ex, ey = (lon - cx) / st["auge_b"], (lat - cy) / st["auge_h"]
                    if abs(ex) > 1.45 or abs(ey) > 1.4:
                        continue
                    if st["froh"]:   # geschlossenes, frohes Auge: nur ein Bogen
                        if schicht == "ober" and abs(ex) < 1.0:
                            bogen_y = cy - 0.5 + 0.75 * (1 - ex * ex) * st["auge_h"] * 0.5
                            if abs(lat - bogen_y) < 0.95 * (1.0 - 0.55 * abs(ex)):
                                ueber(i, lid, 1.0)
                        continue
                    aussen = 1.0 if ex * s > 0 else 0.0
                    deckel = st["lid_hoch"] - st["lid_bogen"] * ex * ex - st["lid_neig"] * ex * s
                    if ey < deckel:
                        d = ex * ex + ey * ey
                        if schicht == "weiss" and d < 1.0:
                            ueber(i, weiss, kante(d, 0.06))
                        if schicht == "iris":
                            ix, iy = (lon - cx) / st["iris_b"], (lat - (cy - 1.0)) / st["iris_h"]
                            di = ix * ix + iy * iy
                            if di < 1.0 and d < 1.0:
                                t = max(0.0, min(1.0, 0.5 - iy * 0.6))
                                c = tuple(a_ + (b_ - a_) * t for a_, b_ in zip(idk, ih))
                                if di > 0.72:
                                    c = tuple(v * 0.55 for v in c)
                                ueber(i, c, kante(di, 0.05))
                                dp = ((lon - cx) / (st["iris_b"] * 0.42)) ** 2 + ((lat - (cy + 0.5)) / (st["iris_h"] * 0.45)) ** 2
                                if dp < 1.0:
                                    ueber(i, tuple(v * 0.35 for v in idk), kante(dp, 0.1))
                        if schicht == "ober":
                            gb, gh, gk = st["glanz"]
                            for gx, gy, rx, ry in ((-3.0 * s, st["iris_h"] * 0.4, gb, gh), (2.8 * s, -st["iris_h"] * 0.5, gk, gk)):
                                dg = ((lon - cx - gx) / rx) ** 2 + ((lat - cy - gy) / ry) ** 2
                                if dg < 1.0 and d < 1.0:
                                    ueber(i, weiss, kante(dg, 0.12))
                    if schicht == "ober":
                        fluegel = aussen if st["fluegel"] else 0.0
                        dick = st["lid_dick"] + 0.07 * fluegel * min(1.0, abs(ex))
                        if abs(ex) < 1.08 and abs(ey - deckel) < dick:
                            ueber(i, lid, 1.0)
                        elif fluegel and 1.0 <= abs(ex) < 1.35:
                            spitze = deckel + (abs(ex) - 1.0) * 0.9
                            if abs(ey - spitze) < 0.1 * (1.35 - abs(ex)) / 0.35:
                                ueber(i, lid, 1.0)
                        if abs(ex) < 0.45 and abs(ey + 0.97) < 0.04:
                            ueber(i, lid, 0.55 if st["fluegel"] else 0.3)
    return px


def speichere(px, pfad, aufl=512):
    img = bpy.data.images.new(os.path.basename(pfad), aufl, aufl, alpha=True)
    img.pixels.foreach_set(px)
    img.filepath_raw = pfad
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


if __name__ == "__main__":
    ziel = sys.argv[sys.argv.index("--") + 1]
    os.makedirs(ziel, exist_ok=True)
    nur = sys.argv[sys.argv.index("--") + 2:]
    for a in AUGEN:
        for sch in SCHICHTEN_AUGEN:
            if nur and a not in nur:
                continue
            speichere(male(sch, a), os.path.join(ziel, f"{sch}_{a}.png"))
            print("FERTIG", sch, a, flush=True)
    for m in MUND:
        if not nur or m in nur:
            speichere(male("mund", mund=m), os.path.join(ziel, f"mund_{m}.png")); print("FERTIG mund", m, flush=True)
    if not nur or "wange" in nur:
        speichere(male("wange"), os.path.join(ziel, "wange.png")); print("FERTIG wange", flush=True)
