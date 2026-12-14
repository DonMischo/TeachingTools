"""Drachenstatue für den Altar: sitzender Drache aus dunklem Stein mit goldenen Augen, 24 × 24 px im Stil des Tilesets."""
from PIL import Image, ImageChops, ImageDraw, ImageFilter

DUNKEL, MITTEL, HELL, GOLD, UMRISS = (58, 70, 74, 255), (96, 112, 116, 255), (150, 168, 170, 255), (240, 208, 96, 255), (28, 32, 40, 255)


def drachenstatue():
    b = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    d.polygon([(11, 12), (1, 3), (3, 9), (0, 10), (3, 14), (2, 17), (9, 17)], fill=DUNKEL)            # linker Flügel
    d.polygon([(12, 12), (22, 3), (20, 9), (23, 10), (20, 14), (21, 17), (14, 17)], fill=DUNKEL)      # rechter Flügel
    for x0, x1, y in ((1, 9, 9), (2, 9, 13), (22, 14, 9), (21, 14, 13)):                              # Flügelrippen
        d.line((x0, y - 5 if y == 9 else y - 4, x1, y + 2), fill=MITTEL)
    d.polygon([(17, 20), (21, 21), (23, 19), (21, 17), (19, 18), (17, 17)], fill=MITTEL)               # Schwanz
    d.ellipse((7, 11, 16, 22), fill=MITTEL)                                                           # Rumpf
    d.ellipse((9, 14, 14, 21), fill=HELL)                                                              # Brust
    d.rectangle((8, 20, 10, 23), fill=DUNKEL)                                                         # Vorderpfoten
    d.rectangle((13, 20, 15, 23), fill=DUNKEL)
    d.rectangle((10, 8, 13, 13), fill=MITTEL)                                                         # Hals
    d.ellipse((8, 2, 15, 9), fill=MITTEL)                                                             # Kopf
    d.polygon([(9, 3), (7, 0), (11, 2)], fill=HELL)                                                    # Hörner
    d.polygon([(14, 3), (16, 0), (12, 2)], fill=HELL)
    d.rectangle((10, 7, 13, 9), fill=HELL)                                                            # Schnauze
    d.point([(10, 5), (13, 5)], fill=GOLD)                                                            # Augen
    d.point([(10, 8), (13, 8)], fill=DUNKEL)                                                          # Nüstern
    a = b.split()[3]
    rand = ImageChops.subtract(a.filter(ImageFilter.MaxFilter(3)), a)
    umriss = Image.new("RGBA", b.size, UMRISS)
    umriss.putalpha(rand.point(lambda v: 255 if v else 0))
    return Image.alpha_composite(umriss, b)


if __name__ == "__main__":
    drachenstatue().resize((192, 192), Image.NEAREST).save("drache_vorschau.png")
