"""Gerenderte Landschaften (landschaften.py) in die App legen.

Je Szene und Tageszeit:
- frontend/public/ruhesafari/<szene>-<tag|nacht>.webp         für den Vektor-Stil (1920 × 1080)
- frontend/public/ruhesafari/<szene>-pixel-<tag|nacht>.png    Pixel-Art-Fassung 480 × 270 (pixel_hintergrund.py)

Aufruf: python scripts/ruhesafari/landschaften_fertig.py <ordner-mit-den-renders> [vorschau-ordner] [szene …]
"""
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixel_hintergrund import umwandeln  # noqa: E402

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ZIEL = os.path.join(WURZEL, "frontend", "public", "ruhesafari")
SZENEN = ["savanne", "riff", "wald", "arktis", "dschungel", "urzeit"]

if __name__ == "__main__":
    quelle = sys.argv[1]
    rest = sys.argv[2:]
    vorschau = rest[0] if rest and rest[0] not in SZENEN else None
    nur = [a for a in rest if a in SZENEN] or SZENEN
    for s in nur:
        for zeit in ("tag", "nacht"):
            png = os.path.join(quelle, f"{s}-{zeit}.png")
            if not os.path.exists(png):
                print("fehlt:", png)
                continue
            Image.open(png).convert("RGBA").save(os.path.join(ZIEL, f"{s}-{zeit}.webp"), quality=88, method=6)
            umwandeln(png, os.path.join(ZIEL, f"{s}-pixel-{zeit}.png"), 480, 48,
                      os.path.join(vorschau, f"{s}-pixel-{zeit}.png") if vorschau else None)
            print("fertig:", s, zeit)
