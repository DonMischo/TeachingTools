"""
Spielfiguren des Bestiariums: aus dem Laufbogen der Zelda-Figur (public/challenge/pixel/gfx/character.png, CC0) entstehen
  1. mehrere Aussehen (Hemd, Haar, Hose, Hautton) durch Umfärben der Palette und
  2. acht Blickrichtungen: die vier des Bogens plus die vier Diagonalen, die aus Kopf und Rumpf von vorn oder hinten und den Beinen
     von der Seite zusammengesetzt werden (Kopf einen Pixel zur Seite geschoben, Schulter zur Seite gedreht).

Ausgabe: frontend/public/bestiarium/figuren/<id>.png (Bogen 64 × 256: acht Reihen zu je vier Laufbildern, 16 × 32) und manifest.json.
Reihenfolge der Reihen: runter, runter-rechts, rechts, hoch-rechts, hoch, hoch-links, links, runter-links.

Aufruf (aus dem Repo-Wurzelordner):  uv run --no-project --with pillow python scripts/bestiarium/figuren_bauen.py
"""
import json
from pathlib import Path
from PIL import Image

WURZEL = Path(__file__).resolve().parents[2]
QUELLE = WURZEL / "frontend/public/challenge/pixel/gfx/character.png"
ZIEL = WURZEL / "frontend/public/bestiarium/figuren"
W, H = 16, 32
KOPF = (6, 18)        # Zeilen des Kopfes im 32er Bild (von … bis ausschließlich)
KOERPER = (18, 24)    # Rumpf
BEINE = (24, 28)

# Farben des Originals (Hemd rot, Haar braun, Haut, Hose, Schuhe)
HEMD = ["#c43c3c", "#882e2e", "#681c1c"]
HAAR = ["#6a4834", "#432e27"]
HAUT = ["#e8d4b2", "#bfa787"]
HOSE = ["#5586b9", "#65659b"]


def farbe(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def tauschtabelle(**neu):
    t = {}
    for name, alt in (("hemd", HEMD), ("haar", HAAR), ("haut", HAUT), ("hose", HOSE)):
        if name in neu:
            for a, n in zip(alt, neu[name]):
                t[farbe(a)] = farbe(n)
    return t


# id → (Name deutsch, englisch, Tauschtabelle)
AUSSEHEN = {
    "wanderer": ("Wanderer", "Wanderer", {}),
    "waldlaeufer": ("Waldläufer", "Ranger", tauschtabelle(hemd=["#3c8a4c", "#2e6a38", "#1c4224"], haar=["#a08040", "#7a5e2c"], hose=["#8a6a44", "#6a4e30"])),
    "magierin": ("Magierin", "Mage", tauschtabelle(hemd=["#8a4cc4", "#6a3898", "#4a2468"], haar=["#34344a", "#1c1c2a"], haut=["#f0e0c8", "#c8b498"], hose=["#383858", "#2c2c48"])),
    "haendler": ("Händler", "Trader", tauschtabelle(hemd=["#3c64c4", "#2e4a88", "#1c2c68"], haar=["#e0c060", "#b8964a"], hose=["#6a5a48", "#54463a"])),
    "schmiedin": ("Schmiedin", "Smith", tauschtabelle(hemd=["#d8802c", "#a8601c", "#784010"], haar=["#2a2018", "#161008"], haut=["#c8a070", "#a07850"], hose=["#4a3a30", "#382c24"])),
    "gelehrter": ("Gelehrter", "Scholar", tauschtabelle(hemd=["#d8c03c", "#a89228", "#786818"], haar=["#d0d0d8", "#a0a0ac"], haut=["#a87c50", "#80582e"], hose=["#46506a", "#363e54"])),
    "heilerin": ("Heilerin", "Healer", tauschtabelle(hemd=["#f0f0e8", "#c8c8c0", "#a0a098"], haar=["#a8442c", "#7a301e"], haut=["#f4dcc0", "#d0b898"], hose=["#5a8a68", "#46705a"])),
    "dieb": ("Schatten", "Shadow", tauschtabelle(hemd=["#4a4a58", "#34343e", "#22222a"], haar=["#8a8a98", "#585866"], haut=["#e0c8a8", "#b8a082"], hose=["#2a2a34", "#1e1e26"])),
}


def umfaerben(bild, tabelle):
    if not tabelle:
        return bild.copy()
    aus = bild.copy()
    px = aus.load()
    for y in range(aus.height):
        for x in range(aus.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in tabelle:
                px[x, y] = tabelle[(r, g, b)] + (a,)
    return aus


def rahmen(bogen, spalte, zeile):
    return bogen.crop((spalte * W, zeile * H, (spalte + 1) * W, (zeile + 1) * H))


def verschiebe(bild, dx, von, bis):
    """Verschiebt die Zeilen von…bis um dx Pixel zur Seite (die übrigen bleiben)."""
    aus = bild.copy()
    px = aus.load()
    for y in range(von, bis):
        for x in range(W):
            px[x, y] = (0, 0, 0, 0)
    src = bild.load()
    for y in range(von, bis):
        for x in range(W):
            nx = x + dx
            if 0 <= nx < W and src[x, y][3]:
                px[nx, y] = src[x, y]
    return aus


def zeilen(bild, von, bis):
    aus = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    aus.paste(bild.crop((0, von, W, bis)), (0, von))
    return aus


def diagonale(vorn_oder_hinten, seite, nach_rechts=True):
    """Diagonalbild: Kopf und Rumpf von vorn (oder hinten), um einen Pixel zur Blickseite verschoben und an der abgewandten Schulter
    leicht schmaler; die Beine mit dem Schritt von der Seite. Für links wird gespiegelt."""
    kopf = verschiebe(zeilen(vorn_oder_hinten, KOPF[0], KOPF[1]), 1, KOPF[0], KOPF[1])
    rumpf = zeilen(vorn_oder_hinten, KOERPER[0], KOERPER[1])
    beine = zeilen(seite, BEINE[0], H)
    aus = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for teil in (beine, rumpf, kopf):
        aus.alpha_composite(teil)
    # Die Schulter der abgewandten Seite liegt halb hinter dem Rumpf: eine Spalte weg
    px = aus.load()
    for y in range(KOERPER[0], KOERPER[1]):
        for x in range(W):
            if px[x, y][3]:
                px[x, y] = (0, 0, 0, 0)
                break
    return aus if nach_rechts else aus.transpose(Image.FLIP_LEFT_RIGHT)


def baue(bogen):
    """Acht Reihen aus dem Originalbogen: runter, runter-rechts, rechts, hoch-rechts, hoch, hoch-links, links, runter-links."""
    ausgabe = Image.new("RGBA", (4 * W, 8 * H), (0, 0, 0, 0))
    for i in range(4):
        runter, rechts, hoch, links = (rahmen(bogen, i, z) for z in (0, 1, 2, 3))
        reihe = [runter, diagonale(runter, rechts, True), rechts, diagonale(hoch, rechts, True), hoch, diagonale(hoch, links, False), links, diagonale(runter, links, False)]
        # links-Rücken/Front: Blickrichtung der Diagonalen nach links nutzt die gespiegelte Rechts-Variante
        reihe[5] = diagonale(hoch, rechts, True).transpose(Image.FLIP_LEFT_RIGHT)
        reihe[7] = diagonale(runter, rechts, True).transpose(Image.FLIP_LEFT_RIGHT)
        for r, bild in enumerate(reihe):
            ausgabe.paste(bild, (i * W, r * H))
    return ausgabe


def main():
    bogen = Image.open(QUELLE).convert("RGBA")
    ZIEL.mkdir(parents=True, exist_ok=True)
    liste = []
    for kennung, (de, en, tabelle) in AUSSEHEN.items():
        umgefaerbt = umfaerben(bogen, tabelle)
        baue(umgefaerbt).save(ZIEL / f"{kennung}.png", optimize=True)
        liste.append({"id": kennung, "name": {"de": de, "en": en}})
    (ZIEL / "manifest.json").write_text(json.dumps({"frame": [W, H], "reihen": ["runter", "runter-rechts", "rechts", "hoch-rechts", "hoch", "hoch-links", "links", "runter-links"], "figuren": liste}, ensure_ascii=False, indent=1), encoding="utf-8")
    # Vorschau (nicht im Repo): alle Aussehen, alle acht Richtungen, erstes Laufbild
    print(len(liste), "Figuren nach", ZIEL)


if __name__ == "__main__":
    main()
