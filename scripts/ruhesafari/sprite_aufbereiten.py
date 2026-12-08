"""Tilesheet (4 × 4 Bilder, 4 Aktionen) -> saubere Pixel-Animation für TT.

Eingabe: ein hochskaliertes, KI-erzeugtes Pixel-Tilesheet (z. B. 1024 × 1024,
Zelle 256 px, Kunstpixel 4 px) mit weißem Hintergrund; je Zeile eine Aktion.

Schritte:
1. Hintergrund weg: Flutfüllung vom Zellrand über fast weiße Pixel (helles Fell bleibt).
2. Farben säubern: ganzes Bild auf eine feste Palette (JPEG-Rauschen weg).
3. Auf das Kunstraster verkleinern: je Block die häufigste Farbe (keine Mischfarben).
4. Ausrichten: alle Bilder auf dieselbe Fußlinie und Kopfmitte, damit nichts zittert.
5. Flüssiger: Abläufe mit Zwischenschritten über Wiederholung, Pingpong, eigener
   Dauer je Bild und Bogen-Versatz (dy) beim Hüpfen und Fliegen.

Ausgabe: JSON wie lib/pixel/bibliothekarin.json (palette, alphabet, bilder) plus
breite/hoehe und animationen {name: {bilder, ms, dy}}; dazu Vorschau-PNG und GIFs.

Aufruf: python scripts/ruhesafari/sprite_aufbereiten.py <sheet> <ausgabe.json> [vorschau-ordner]
"""
import json
import os
import sys
from collections import Counter, deque

import numpy as np
from PIL import Image

ZELLE = 256          # Zellgröße im Sheet
RASTER = 4           # Kunstpixel im Sheet
N = ZELLE // RASTER  # 64 × 64 je Bild
FARBEN = 24
FUSS = N - 3         # gemeinsame Fußlinie
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
ZEILEN = ["sitzen", "huepfen", "fliegen", "ruhen"]


def flaechen(maske):
    """Zusammenhängende Flächen (4er-Nachbarschaft) als (ys, xs)-Arrays."""
    h, w = maske.shape
    gesehen = np.zeros((h, w), bool)
    for y0, x0 in zip(*np.nonzero(maske)):
        if gesehen[y0, x0]:
            continue
        teil = []
        q = deque([(y0, x0)])
        gesehen[y0, x0] = True
        while q:
            y, x = q.popleft()
            teil.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and maske[yy, xx] and not gesehen[yy, xx]:
                    gesehen[yy, xx] = True
                    q.append((yy, xx))
        ys, xs = np.array(teil).T
        yield ys, xs


def hintergrund_maske(zelle):
    """True = Hintergrund.

    1. Flutfüllung vom Rand über fast weiße Pixel.
    2. Eingeschlossene Inseln: große reinweiße in dunklerer Figur (zwischen Stab und Mantel)
       und kleinere, kaum getönte Lücken nah am Außenraum in dunkler Umgebung (Geweih).
       Weißes Fell und Kodamas sind getönt, Leuchtkerne liegen in hellem Schein – das bleibt.
    3. Saum: zwei Pixel weiter in helle, graue JPEG-Ränder hinein, außen wie um die Inseln
       (sonst bleiben weiße Punkte am Umriss).
    """
    h, w, _ = zelle.shape
    mn = zelle.min(axis=2).astype(int)
    sat = zelle.max(axis=2).astype(int) - mn
    hell = (mn > 228) & (sat < 20)
    weg = np.zeros((h, w), bool)
    q = deque([(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)])
    while q:
        y, x = q.popleft()
        if 0 <= y < h and 0 <= x < w and hell[y, x] and not weg[y, x]:
            weg[y, x] = True
            q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    # Nähe zum Außenraum (8 px): kleine Lücken dort (zwischen Geweihästen) sind Hintergrund,
    # Lichtpunkte im Auge liegen tiefer in der Figur
    # (größere Lücken ab 24 px dürfen tiefer liegen: 14 px)
    nah = weg.copy()
    for i in range(14):
        e = nah.copy()
        e[1:] |= nah[:-1]; e[:-1] |= nah[1:]; e[:, 1:] |= nah[:, :-1]; e[:, :-1] |= nah[:, 1:]
        nah = e
        if i == 7:
            nah8 = nah.copy()
    def ring_hell(ys, xs):
        """mittlere Helligkeit (min) im 3-px-Ring um die Fläche"""
        sel = np.zeros((h, w), bool)
        sel[ys, xs] = True
        d = sel.copy()
        for _ in range(3):
            e = d.copy()
            e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]
            d = e
        return mn[d & ~sel].mean()

    # a) große Inseln, reinweiß; Leuchtkerne (Irrlicht, Sylphe, Wolken) liegen in hellem
    #    Schein und bleiben
    for ys, xs in flaechen((mn > 244) & (sat < 8) & ~weg):
        if len(ys) >= 40 and sat[ys, xs].mean() < 3.5 and mn[ys, xs].mean() >= 248 and ring_hell(ys, xs) < 215:
            weg[ys, xs] = True
    # b) kleinere Lücken am Rand (zwischen Geweihästen): JPEG färbt sie etwas nach den
    #    Nachbarn, darum weniger streng – aber nur in dunkler Umgebung (nicht in weißem Fell)
    #    und fast weiß (Kodamas und Cremetöne sind deutlich getönt: min < 242, sat > 10)
    for ys, xs in flaechen((mn > 228) & (sat < 20) & ~weg):
        if (6 <= len(ys) <= 250 and (nah if len(ys) >= 24 else nah8)[ys, xs].any() and sat[ys, xs].mean() < 10
                and mn[ys, xs].mean() >= 242 and ring_hell(ys, xs) < 160):
            weg[ys, xs] = True
    saum = (mn > 200) & (sat < 25)
    for _ in range(2):
        d = weg.copy()
        d[1:] |= weg[:-1]; d[:-1] |= weg[1:]; d[:, 1:] |= weg[:, :-1]; d[:, :-1] |= weg[:, 1:]
        weg |= d & saum
    return weg


def aufbereiten(sheet_pfad):
    bild = Image.open(sheet_pfad).convert("RGB")
    a = np.asarray(bild)
    # Palette aus allen Figurenpixeln des Sheets
    masken = {}
    figur_px = []
    for r in range(4):
        for c in range(4):
            z = a[r * ZELLE:(r + 1) * ZELLE, c * ZELLE:(c + 1) * ZELLE]
            m = hintergrund_maske(z)
            masken[(r, c)] = m
            figur_px.append(z[~m])
    alle = np.concatenate(figur_px)
    probe = Image.fromarray(alle[np.random.default_rng(1).choice(len(alle), min(len(alle), 60000), replace=False)].reshape(-1, 1, 3))
    pal_bild = probe.quantize(colors=FARBEN, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    palette = np.array(pal_bild.getpalette()[:FARBEN * 3]).reshape(-1, 3)

    rohbilder = {}
    for (r, c), m in masken.items():
        z = a[r * ZELLE:(r + 1) * ZELLE, c * ZELLE:(c + 1) * ZELLE].astype(int)
        # jedes Pixel -> nächste Palettenfarbe (Index 1.., 0 = durchsichtig)
        d = ((z[:, :, None, :] - palette[None, None, :, :]) ** 2).sum(axis=3)
        idx = d.argmin(axis=2) + 1
        idx[m] = 0
        klein = np.zeros((N, N), int)
        for y in range(N):
            for x in range(N):
                block = idx[y * RASTER:(y + 1) * RASTER, x * RASTER:(x + 1) * RASTER].ravel()
                farbig = block[block > 0]
                if len(farbig) * 2 < len(block):
                    continue
                klein[y, x] = Counter(farbig.tolist()).most_common(1)[0][0]
        rohbilder[(r, c)] = klein

    # Ausrichten: Kopfmitte (oberes Drittel der Figur) und Fußlinie
    def ausrichten(k):
        ys, xs = np.nonzero(k)
        if len(ys) == 0:
            return k
        oben = ys.min() + (ys.max() - ys.min()) // 3
        kopf_x = xs[ys <= oben].mean()
        dx = int(round(N / 2 + 6 - kopf_x))       # Kopf leicht rechts der Mitte (Blick nach rechts)
        dy = FUSS - ys.max()
        neu = np.zeros_like(k)
        for y, x in zip(ys, xs):
            ny, nx = y + dy, x + dx
            if 0 <= ny < N and 0 <= nx < N:
                neu[ny, nx] = k[y, x]
        return neu

    bilder = {}
    for (r, c), k in rohbilder.items():
        bilder[f"{ZEILEN[r]}{c + 1}"] = ausrichten(k)

    # echte Zwischenbilder durch Strecken/Stauchen (klassische Pixel-Technik):
    # Oberkörper über der Schnittzeile 1 Pixel höher (Atmen) bzw. tiefer (Ducken)
    def strecken(k, schnitt, n=1):
        neu = np.zeros_like(k)
        neu[schnitt:] = k[schnitt:]
        neu[:schnitt - n] = k[n:schnitt]
        neu[schnitt - n:schnitt] = k[schnitt]
        return neu

    def stauchen(k, schnitt, n=1):
        neu = np.zeros_like(k)
        neu[schnitt:] = k[schnitt:]
        neu[n:schnitt] = k[:schnitt - n]
        return neu

    def schnittzeile(k, anteil):
        ys = np.nonzero(k)[0]
        return int(ys.min() + (ys.max() - ys.min()) * anteil)

    s1 = bilder["sitzen1"]
    bilder["sitzen1atmen"] = strecken(s1, schnittzeile(s1, 0.62))
    h1 = bilder["huepfen1"]
    bilder["huepfen1ducken"] = stauchen(h1, schnittzeile(h1, 0.55), 2)

    # Abläufe: Reihenfolge, Dauer je Bild (ms) und Versatz nach oben (dy, Pixel)
    animationen = {
        # ruhig sitzen, kurz umschauen, Blinzeln knapp
        "sitzen": {"bilder": ["sitzen1", "sitzen1atmen", "sitzen1", "sitzen2", "sitzen2", "sitzen1", "sitzen1atmen", "sitzen1",
                              "sitzen4", "sitzen1", "sitzen3", "sitzen1"],
                   "ms": [500, 420, 500, 240, 420, 240, 420, 500, 380, 240, 110, 420], "dy": [0] * 12},
        # Hüpfer mit Bogen: ducken, abstoßen, Flug (gestreckt), Landung, abfedern
        "huepfen": {"bilder": ["huepfen1", "huepfen1ducken", "huepfen2", "huepfen3", "huepfen3", "huepfen3", "huepfen2", "huepfen4",
                               "huepfen1ducken", "huepfen1"],
                    "ms": [160, 110, 80, 70, 70, 70, 80, 100, 110, 180], "dy": [0, 0, 3, 8, 11, 8, 3, 0, 0, 0]},
        # Flügelschlag als Pingpong, Körper schwingt mit
        "fliegen": {"bilder": ["fliegen1", "fliegen2", "fliegen3", "fliegen4", "fliegen3", "fliegen2"],
                    "ms": [90, 80, 80, 110, 80, 80], "dy": [10, 12, 14, 13, 11, 10]},
        # schnuppern, hinlegen, dösen, wieder aufrichten
        "ruhen": {"bilder": ["ruhen1", "ruhen2", "ruhen3", "ruhen3", "ruhen2", "ruhen4", "ruhen1"],
                  "ms": [400, 300, 900, 900, 300, 500, 300], "dy": [0] * 7},
    }

    hexpal = ["#%02x%02x%02x" % tuple(c) for c in palette]
    daten = {
        "breite": N, "hoehe": N, "fuss": FUSS,
        "palette": hexpal,
        "alphabet": ALPHABET[:len(hexpal)],
        "bilder": {n: ["".join("." if v == 0 else ALPHABET[v - 1] for v in zeile) for zeile in k] for n, k in bilder.items()},
        "animationen": animationen,
    }
    return daten, bilder, palette


def vorschau(daten, bilder, palette, ordner):
    os.makedirs(ordner, exist_ok=True)
    pal = [tuple(c) for c in palette]

    def rgba(k):
        im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        px = im.load()
        for y in range(N):
            for x in range(N):
                if k[y, x]:
                    px[x, y] = pal[k[y, x] - 1] + (255,)
        return im

    # alle 16 Bilder als Bogen
    bogen = Image.new("RGBA", (N * 4, N * 4), (232, 240, 224, 255))
    for r, zeile in enumerate(ZEILEN):
        for c in range(4):
            bogen.alpha_composite(rgba(bilder[f"{zeile}{c + 1}"]), (c * N, r * N))
    bogen.resize((N * 16, N * 16), Image.NEAREST).save(os.path.join(ordner, "bogen.png"))
    # je Ablauf ein GIF (4-fach, mit Boden und Bogen-Versatz)
    for name, a in daten["animationen"].items():
        frames = []
        for b, dy in zip(a["bilder"], a["dy"]):
            f = Image.new("RGBA", (N, N + 16), (232, 240, 224, 255))
            for x in range(N):
                f.putpixel((x, N + 13), (150, 190, 110, 255))
            f.alpha_composite(rgba(bilder[b]), (0, 13 - dy + (16 - 13)))
            frames.append(f.convert("RGB").resize((N * 4, (N + 16) * 4), Image.NEAREST))
        frames[0].save(os.path.join(ordner, f"{name}.gif"), save_all=True, append_images=frames[1:], duration=a["ms"], loop=0)
        streifen = Image.new("RGB", (frames[0].width * len(frames) // 2, frames[0].height // 2))
        for i, f in enumerate(frames):
            streifen.paste(f.resize((f.width // 2, f.height // 2), Image.NEAREST), (i * f.width // 2, 0))
        streifen.save(os.path.join(ordner, f"{name}-streifen.png"))


if __name__ == "__main__":
    sheet, aus = sys.argv[1], sys.argv[2]
    daten, bilder, palette = aufbereiten(sheet)
    with open(aus, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, separators=(",", ":"))
    if len(sys.argv) > 3:
        vorschau(daten, bilder, palette, sys.argv[3])
    print("geschrieben:", aus, "Farben:", len(daten["palette"]))
