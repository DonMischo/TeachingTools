"""Hüterfigur einer neuen Region: die Pixelfigur einer vorhandenen Hüterin umgefärbt.

Aufruf: python scripts/bestiarium/hueter_umfaerben.py <region> <vorlage> <farbton 0..360> [sättigung] [helligkeit]
        z. B.  hueter_umfaerben.py desert forest 38 1.1 1.05
Liest bes_hueter_<vorlage>_idle_1…4.png, dreht den Farbton aller Pixel (Haut ausgenommen: Pixel mit geringer Sättigung bleiben)
und schreibt bes_hueter_<region>_idle_1…4.png in frontend/public/challenge/pixel/npcs/. Den Eintrag in manifest.json setzt das Skript ebenfalls.
"""
import colorsys
import json
import os
import sys

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NPCS = os.path.join(WURZEL, "frontend", "public", "challenge", "pixel", "npcs")


def umfaerben(region, vorlage, ton, sat=1.0, hell=1.0):
    for i in range(1, 5):
        bild = Image.open(os.path.join(NPCS, f"bes_hueter_{vorlage}_idle_{i}.png")).convert("RGBA")
        px = bild.load()
        for y in range(bild.height):
            for x in range(bild.width):
                r, g, b, a = px[x, y]
                if not a:
                    continue
                h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                if s > 0.25:   # Haut und Grautöne bleiben, Stoffe und Haare bekommen den neuen Ton
                    h = ton / 360
                    s = min(1, s * sat)
                v = min(1, v * hell)
                r, g, b = (round(c * 255) for c in colorsys.hsv_to_rgb(h, s, v))
                px[x, y] = (r, g, b, a)
        bild.save(os.path.join(NPCS, f"bes_hueter_{region}_idle_{i}.png"))
    pfad = os.path.join(NPCS, "manifest.json")
    m = json.load(open(pfad, encoding="utf-8"))
    name = f"bes_hueter_{region}"
    for schluessel, liste in m.items():
        if isinstance(liste, list) and "bes_hueter_village" in liste and name not in liste:
            liste.append(name)
    with open(pfad, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=2)
        f.write("\n")


if __name__ == "__main__":
    a = sys.argv
    umfaerben(a[1], a[2], float(a[3]), float(a[4]) if len(a) > 4 else 1.0, float(a[5]) if len(a) > 5 else 1.0)
    print("ok", a[1])
