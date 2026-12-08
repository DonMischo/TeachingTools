"""Pixel-Art-Fassung eines gerenderten Ruhe-Safari-Hintergrunds.

Nimmt ein Bild mit durchsichtigem Himmel (z. B. den Blender-Render
frontend/public/ruhesafari/fantasie-tag.webp), verkleinert es blockweise auf
die gewünschte Pixelbreite (16:9), schärft die Farben leicht, setzt es auf eine
kleine Palette ohne Rasterung und schneidet den Himmel hart ab. Akzentfarben
(Wasser, Lava, Kristall, Fensterlicht) bleiben erhalten, aber nur dort, wo ein
Pixel ihnen wirklich nahe ist. Die Nachtfassung (»nacht« im Dateinamen) hat
eigene Akzente.

Aufruf:
  python scripts/ruhesafari/pixel_hintergrund.py <eingabe> <ausgabe.png> [breite=480] [farben=48] [vorschau.png]
"""
import sys
from PIL import Image, ImageEnhance

AKZENTE_TAG = ["#3f8fd8", "#6ab0ec", "#ff6a2a", "#c8a0ff", "#ffd86a"]
AKZENTE_NACHT = ["#2a4a8a", "#ff5a1e", "#ffb03a", "#ffe27a", "#e0c4ff"]


def abstand(a, b):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2


def umwandeln(eingabe, ausgabe, breite=480, farben=48, vorschau=None):
    b, h = breite, breite * 9 // 16
    akzente_hex = AKZENTE_NACHT if "nacht" in eingabe else AKZENTE_TAG
    roh = Image.open(eingabe).convert("RGBA")
    klein = roh.resize((b, h), Image.BOX)                  # Mittel je Block
    rgb = klein.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(1.15)            # klare Farben
    rgb = ImageEnhance.Contrast(rgb).enhance(1.08)

    basis = rgb.quantize(colors=farben - len(akzente_hex), method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    werte = basis.getpalette()[: (farben - len(akzente_hex)) * 3]
    grund = [tuple(werte[i:i + 3]) for i in range(0, len(werte), 3)]
    akzente = [tuple(int(x[i:i + 2], 16) for i in (1, 3, 5)) for x in akzente_hex]

    pal = Image.new("RGB", (b, h))
    q, z = rgb.load(), pal.load()
    merk = {}
    for y in range(h):
        for x in range(b):
            p = q[x, y]
            if p not in merk:
                g = min(grund, key=lambda c: abstand(p, c))
                ak = min(akzente, key=lambda c: abstand(p, c))
                # Lava nur bei kräftigem Rot-Orange (die Felsen sind ähnlich warm)
                streng = ak in (akzente[2],) and "nacht" not in eingabe or ak == akzente[1] and "nacht" in eingabe
                faktor, grenze = (0.25, 34) if streng else (0.45, 50)
                merk[p] = ak if abstand(p, ak) < faktor * abstand(p, g) and abstand(p, ak) < grenze ** 2 else g
            z[x, y] = merk[p]
    pal = pal.convert("RGBA")
    pal.putalpha(klein.getchannel("A").point(lambda a: 255 if a >= 140 else 0))
    pal.save(ausgabe, optimize=True)

    if vorschau:
        himmel = Image.new("RGBA", (b, h), (30, 36, 80, 255) if "nacht" in eingabe else (122, 180, 236, 255))
        himmel.alpha_composite(pal)
        himmel.resize((b * (1920 // b), h * (1920 // b)), Image.NEAREST).save(vorschau)
    return pal


if __name__ == "__main__":
    a = sys.argv
    umwandeln(a[1], a[2], int(a[3]) if len(a) > 3 else 480, int(a[4]) if len(a) > 4 else 48, a[5] if len(a) > 5 else None)
    print("geschrieben:", a[2])
