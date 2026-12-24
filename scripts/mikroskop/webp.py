"""PNG-Aufnahmen -> WebP nach frontend/public/mikroskop, zusammen hoechstens 3 MB.
Aufruf: python scripts/mikroskop/webp.py <ordner mit foto-1.png ... foto-6.png, klinge.png>"""
import io
import os
import sys

from PIL import Image

ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "public", "mikroskop")
GRENZE = 2_950_000


def klinge(ordner):
    """auf den Inhalt zuschneiden, 640 px breit, mit Alpha"""
    pfad = os.path.join(ordner, "klinge.png")
    if not os.path.exists(pfad):
        return 0
    bild = Image.open(pfad).convert("RGBA")
    bild = bild.crop(bild.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    rand = 6
    bild = bild.resize((640 - 2 * rand, round(bild.height * (640 - 2 * rand) / bild.width)), Image.LANCZOS)
    ganz = Image.new("RGBA", (640, bild.height + 2 * rand))
    ganz.paste(bild, (rand, rand))
    ziel = os.path.join(ZIEL, "klinge.webp")
    ganz.save(ziel, "WEBP", quality=90, method=6)
    print(f"klinge.webp {ganz.width}x{ganz.height} {os.path.getsize(ziel)} Bytes")
    return os.path.getsize(ziel)


def main(ordner):
    bilder = {i: Image.open(os.path.join(ordner, f"foto-{i}.png")).convert("RGB")
              for i in range(1, 7) if os.path.exists(os.path.join(ordner, f"foto-{i}.png"))}
    os.makedirs(ZIEL, exist_ok=True)
    frei = GRENZE - klinge(ordner)
    if not bilder:
        return
    for q in range(92, 40, -2):
        daten = {}
        for i, bild in bilder.items():
            puffer = io.BytesIO()
            bild.save(puffer, "WEBP", quality=q, method=6)
            daten[i] = puffer.getvalue()
        summe = sum(map(len, daten.values()))
        if summe <= frei:
            break
    for i, inhalt in daten.items():
        with open(os.path.join(ZIEL, f"foto-{i}.webp"), "wb") as f:
            f.write(inhalt)
        print(f"foto-{i}.webp {len(inhalt)} Bytes")
    print(f"Qualitaet {q}, Summe {summe} Bytes")


main(sys.argv[1])
