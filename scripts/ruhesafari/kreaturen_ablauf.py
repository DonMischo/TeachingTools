"""Fabelwesen-Bögen mit acht Bildern je Ablauf bauen.

Quelle sind die gesäuberten KI-Bögen in scripts/ruhesafari/quellen/<id>.png (4 × 4
Schlüsselbilder à 64 × 64, von kreaturen.py). Deren Zeilen heißen zwar bei allen
»ruhig, bewegen, Aktion, ausruhen«, zeigen aber oft etwas anderes (der Goblin rennt
in Zeile 0, der Phönix fliegt dort). Darum legt REZEPTE je Wesen fest, welche
Schlüsselbilder welchen Ablauf ergeben.

Ausgabe: frontend/public/pixel/kreaturen/<id>.png, 8 Spalten × 5 Zeilen à 64 × 64:

    0 ruhig     Schleife, auf der Stelle (atmen, schauen)
    1 bewegen   Schleife (gehen, fliegen, schwimmen); beginnt im Bild, das der Ruhe am nächsten ist
    2 aktion    einmal; letztes Bild führt zurück zur Ruhe
    3 ausruhen  einmal hinein, die letzten beiden Bilder wechseln beim Verweilen,
                rückwärts wieder heraus (fehlt bei manchen: Zeile leer)
    4 bewegen2  Schleife: zweite Bewegung, fliegen oder rennen (fehlt bei den meisten)

Jeder Ablauf hat genau acht Bilder. Aus vier Schlüsselbildern werden acht, indem
zwischen je zwei ein Zwischenbild entsteht: optischer Fluss verschiebt die Pixel
halb von A nach B (4-fach überabgetastet, nur Farben der Palette, Mehrheit je Pixel).
Ist der Unterschied zu groß für ein sauberes Zwischenbild, bleibt das nähere
Schlüsselbild stehen. Jeder Ablauf beginnt und endet nah am Ruhebild, damit sich die
Abläufe ohne Sprung aneinanderreihen lassen.

Danach kreaturen_zeichnen.py (eigene Wesen) und kreaturen_masse.py aufrufen.

Aufruf: python scripts/ruhesafari/kreaturen_ablauf.py [vorschau-ordner] [nur_id ...]
"""
import json
import os
import sys
import time

import cv2
import numpy as np
from PIL import Image

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
QUELLEN = os.path.join(os.path.dirname(__file__), "quellen")
PNG_ORDNER = os.path.join(WURZEL, "frontend", "public", "pixel", "kreaturen")
JSON_DATEI = os.path.join(WURZEL, "frontend", "src", "lib", "pixel", "kreaturen.json")

N = 64
SPALTEN = 8
ZEILEN = ["ruhig", "bewegen", "aktion", "ausruhen", "bewegen2"]
SS = 4  # Überabtastung für die Zwischenbilder


# ── Rezepte ───────────────────────────────────────────────────────────────
# Ein Ablauf ist eine Liste aus acht Marken:
#   "21"     Schlüsselbild Zeile 2, Spalte 1 der Quelle
#   "I"      das Ruhebild (erstes Bild von »ruhig«)
#   "a~b"    Zwischenbild von a nach b
#   "a^"     a beim Einatmen (Oberkörper 1 Pixel höher)
# oder ("auto", zeile): Schleife über die vier Bilder der Zeile, Beginn beim Bild,
# das dem Ruhebild am ähnlichsten ist.

def sch(z, o="0123"):
    """Schleife über vier Schlüsselbilder mit Zwischenbildern"""
    k = [f"{z}{c}" for c in o]
    return [m for i in range(4) for m in (k[i], f"{k[i]}~{k[(i + 1) % 4]}")]


def lauf(z):
    return ("auto", z)


def fol(z, o="0123"):
    """einmalige Folge, am Ende zurück zur Ruhe (Einstieg weich, wenn das erste Bild weit weg ist)"""
    return ("folge", [f"{z}{c}" for c in o])


def ruh(z, o="0123"):
    """hinlegen und verweilen: letztes Bild und sein Atemzug wechseln"""
    k = [f"{z}{c}" for c in o]
    return [k[0], f"{k[0]}~{k[1]}", k[1], f"{k[1]}~{k[2]}", k[2], f"{k[2]}~{k[3]}", k[3], f"{k[3]}^"]


def wrk(z, o="0123"):
    """Tätigkeit auf der Stelle: die letzten beiden Bilder wechseln (fegen, rühren)"""
    k = [f"{z}{c}" for c in o]
    return [k[0], f"{k[0]}~{k[1]}", k[1], f"{k[1]}~{k[2]}", k[2], f"{k[2]}~{k[3]}", k[3], k[2]]


def steh(a, b):
    """Ruhe aus zwei Standbildern: atmen, Gewicht verlagern"""
    return [a, f"{a}^", a, f"{a}~{b}", b, f"{b}^", b, f"{b}~{a}"]


def flap(a, b):
    """Flügelschlag aus zwei Bildern"""
    return [a, f"{a}~{b}", b, f"{b}~{a}"] * 2


def pp(a, b, c):
    """drei Bilder hin und zurück"""
    return [a, f"{a}~{b}", b, f"{b}~{c}", c, f"{c}~{b}", b, f"{b}~{a}"]


STANDARD = {"ruhig": sch(0), "bewegen": lauf(1), "aktion": fol(2), "ausruhen": ruh(3)}
OHNE = None

# Abweichungen vom Standard. zweit = (Art, Ablauf): zweite Bewegung (Zeile 4).
# flug: die Bewegung in Zeile 1 ist ein Flug (das Wesen steht aber am Boden).
# boden: steht am Boden, auch wenn es Flügel hat (fliegt nur als zweite Bewegung).
# wasser: lebt im Wasser der Szene.
REZEPTE = {
    # ── Sagenwald ──
    "heinzelmaennchen": dict(ruhig=steh("01", "03"), bewegen=lauf(0), aktion=fol(3), ausruhen=wrk(1)),
    "dryade": dict(aktion=fol(3), ausruhen=ruh(2, "0122")),
    "hirschdryade": dict(aktion=fol(3), ausruhen=ruh(2, "0122")),
    "goblin": dict(ruhig=steh("30", "33"), bewegen=lauf(2), aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(0))),
    "eulenbaer": dict(ruhig=steh("30", "33"), aktion=fol(3), ausruhen=OHNE, zweit=("fliegen", lauf(0))),
    "zentaur": dict(aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(2))),
    "waldhirsch": dict(ruhig=sch(3), bewegen=lauf(0), aktion=fol(2), ausruhen=OHNE, zweit=("rennen", lauf(1))),
    "baumriese": dict(aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(2))),
    "hobgoblin": dict(ausruhen=OHNE),
    # ── Wolkenreich ──
    "mondhase": dict(ruhig=sch(2), bewegen=lauf(0), aktion=fol(1)),
    "engel": dict(bewegen=lauf(2), aktion=fol(3), ausruhen=OHNE),
    "pegasus": dict(boden=True, ausruhen=OHNE, zweit=("fliegen", lauf(3))),
    "hippogreif": dict(boden=True, aktion=["20", "20~21", "21", "21~22", "22", "21", "20", "20~I"], ausruhen=OHNE,
                       zweit=("fliegen", lauf(3))),
    "roc": dict(boden=True, flug=True, bewegen=lauf(2), aktion=["10", "10~11", "11", "11~12", "12", "11", "10", "10~I"],
                ausruhen=OHNE),
    "donnervogel": dict(boden=True, flug=True, ausruhen=OHNE),
    "phoenix": dict(boden=True, flug=True, ruhig=sch(1), bewegen=lauf(0), aktion=fol(3), ausruhen=OHNE),
    "fenghuang": dict(boden=True, flug=True, bewegen=lauf(2), aktion=fol(3), ausruhen=OHNE),
    # ── Drachenberge ──
    "wasserspeier": dict(boden=True, aktion=fol(3), ausruhen=OHNE, zweit=("fliegen", flap("22", "23"))),
    "ork": dict(ruhig=steh("30", "33"), bewegen=lauf(2), aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(0))),
    "kokatrix": dict(boden=True, ausruhen=OHNE),
    "milchdrache": dict(aktion=fol(3), ausruhen=ruh(2)),
    "minotaurus": dict(ausruhen=OHNE),
    "mantikor": dict(boden=True, ausruhen=OHNE, zweit=("fliegen", flap("32", "33"))),
    "drache": dict(boden=True, flug=True, ausruhen=OHNE),
    "jabberwock": dict(boden=True, ausruhen=OHNE, zweit=("fliegen", pp("31", "32", "33"))),
    # ── Nebelsee ──
    "shellycoat": dict(aktion=fol(3), ausruhen=ruh(2, "3012")),
    "asrai": dict(ruhig=sch(3), bewegen=lauf(0), aktion=fol(1), ausruhen=ruh(2, "0122")),
    "selkie": dict(ruhig=steh("01", "03"), bewegen=lauf(0), aktion=["20", "21", "22", "23", "23", "22", "20", "20~I"]),
    "blaue_maenner": dict(wasser=True, ruhig=steh("00", "03")),
    "kelpie": dict(aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(2))),
    # Nessie taucht beim Schwimmen ab und kommt ein Stück weiter wieder hoch
    "nessie": dict(bewegen=["11", "11~12", "12", "13", "20", "21", "22", "22~I"],
                   aktion=["I~23", "23", "23~10", "10", "23", "10", "10~I", "I"]),
    "seeschlange": dict(aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(2))),
    # ── Nordland ──
    "bigfoot": dict(aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(2))),
    "werwolf": dict(aktion=fol(3), ausruhen=OHNE),
    "wendigo": dict(aktion=fol(3), ausruhen=OHNE, zweit=("rennen", lauf(2))),
    "eisdrache": dict(boden=True, ausruhen=OHNE,
                      zweit=("fliegen", ["32", "32~33", "33", "33~31", "31", "31~33", "33", "33~32"])),
    # ── Geisterburg ──
    "teufelchen": dict(ausruhen=OHNE, zweit=("fliegen", flap("31", "32"))),
    "rauchgeist": dict(ausruhen=ruh(3, "3012")),
    "schemen": dict(ausruhen=ruh(3, "3012")),
    # ── Wüstenoase ──
    "aziza": dict(aktion=fol(3), ausruhen=ruh(2)),
    "dschinn": dict(ausruhen=OHNE, zweit=("fliegen", lauf(3))),
    "ifrit": dict(aktion=fol(3), ausruhen=OHNE),
    "airavata": dict(ausruhen=OHNE, zweit=("fliegen", lauf(3))),
    # ── nur Bibliothek ──
    "wolpertinger": dict(zweit=("fliegen", lauf(2))),
}


# ── Bilder ────────────────────────────────────────────────────────────────

def lade_quelle(kid):
    """4 × 4 Schlüsselbilder als Palettenindex (0 = durchsichtig) und die Palette"""
    im = Image.open(os.path.join(QUELLEN, kid + ".png"))
    assert im.mode == "P" and im.size == (N * 4, N * 4), f"{kid}: Quelle muss ein 256 × 256-Indexbild sein"
    pal = np.array(im.getpalette()[:768]).reshape(-1, 3)
    a = np.array(im)
    return {f"{r}{c}": a[r * N:(r + 1) * N, c * N:(c + 1) * N].copy() for r in range(4) for c in range(4)}, pal


def aehnlich(a, b):
    """Anteil gleicher Pixel an allen, die in a oder b decken (1 = gleich)"""
    voll = (a > 0) | (b > 0)
    return float(((a == b) & voll).sum()) / max(1, int(voll.sum()))


def _grau(k, pal):
    lum = pal[k].astype(np.float32) @ np.array([0.3, 0.59, 0.11], np.float32)
    g = np.where(k > 0, 70 + 0.7 * lum, 0).astype(np.float32)
    g = cv2.resize(g, (N * SS, N * SS), interpolation=cv2.INTER_NEAREST)
    return cv2.GaussianBlur(g, (0, 0), 2.0).clip(0, 255).astype(np.uint8)


def _ziehen(k, fluss, t):
    g = cv2.resize(k.astype(np.uint8), (N * SS, N * SS), interpolation=cv2.INTER_NEAREST)
    ys, xs = np.mgrid[0:N * SS, 0:N * SS].astype(np.float32)
    return cv2.remap(g, xs - t * fluss[..., 0], ys - t * fluss[..., 1], cv2.INTER_NEAREST, borderValue=0)


def _mehrheit(gross):
    """4-fach überabgetastetes Indexbild → 64 × 64: je Block die häufigste Farbe, wenn die Hälfte deckt"""
    aus = np.zeros((N, N), np.uint8)
    b = gross.reshape(N, SS, N, SS).transpose(0, 2, 1, 3).reshape(N, N, SS * SS)
    for y, x in zip(*np.nonzero((b > 0).sum(axis=2) * 2 >= SS * SS)):
        z = np.bincount(b[y, x], minlength=2)
        z[0] = 0
        aus[y, x] = z.argmax()
    return aus


def _putzen(k):
    """einzelne Pixel ohne Nachbarn entfernen, Ein-Pixel-Löcher füllen"""
    voll = k > 0
    p = np.pad(voll, 1)
    nachbarn = p[:-2, 1:-1].astype(int) + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]
    k = k.copy()
    k[voll & (nachbarn == 0)] = 0
    for y, x in zip(*np.nonzero(~voll & (nachbarn == 4))):
        k[y, x] = k[y - 1, x]
    return k


def deckung(a, b):
    """Überdeckung der Umrisse (Schnitt durch Vereinigung)"""
    ma, mb = a > 0, b > 0
    return float((ma & mb).sum()) / max(1, int((ma | mb).sum()))


# decken sich zwei Bilder kaum (aufrecht und liegend, Figur und bloßer Wasserring), gibt es kein
# sinnvolles Zwischenbild: das nähere bleibt stehen
ZU_FREMD = 0.2


def zwischen(a, b, pal, t=0.5):
    """Zwischenbild von a nach b. Wo beide gleich sind, bleibt das Pixel; sonst wandern die
    Pixel entlang des optischen Flusses. Stimmen die beiden gezogenen Bilder nicht überein,
    gilt das aus dem näheren Schlüsselbild (keine Doppelbilder)."""
    naeher = a if t <= 0.5 else b
    if deckung(a, b) < ZU_FREMD:
        return naeher.copy()
    ga, gb = _grau(a, pal), _grau(b, pal)
    f = dict(pyr_scale=0.5, levels=5, winsize=25, iterations=6, poly_n=7, poly_sigma=1.5, flags=0)
    va = _mehrheit(_ziehen(a, cv2.calcOpticalFlowFarneback(ga, gb, None, **f), t))
    vb = _mehrheit(_ziehen(b, cv2.calcOpticalFlowFarneback(gb, ga, None, **f), 1 - t))
    aus = np.where(va == vb, va, va if t <= 0.5 else vb)
    aus = _putzen(np.where(a == b, a, aus).astype(np.uint8))
    # zerrissen oder aufgebläht: lieber das Schlüsselbild
    flaeche, grenzen = int((aus > 0).sum()), sorted((int((a > 0).sum()), int((b > 0).sum())))
    if not 0.8 * grenzen[0] <= flaeche <= 1.2 * grenzen[1]:
        return naeher.copy()
    return aus


def atmen(k):
    """Oberkörper 1 Pixel höher: alles über der Schnittzeile rückt hoch, die Schnittzeile verdoppelt sich"""
    ys = np.nonzero(k.any(axis=1))[0]
    if len(ys) < 8:
        return k.copy()
    schnitt = int(ys.min() + (ys.max() - ys.min()) * 0.6)
    neu = k.copy()
    neu[:schnitt - 1] = k[1:schnitt]
    neu[schnitt - 1] = k[schnitt]
    return neu


def ausrichten(k, bezug, weit=2):
    """waagrecht verschieben, bis k am besten auf dem Bezugsbild liegt (nimmt das Zittern aus der
    Ruhe). Senkrecht bleibt alles: die Füße stehen in der Quelle schon auf einer Linie."""
    best, wert = k, aehnlich(k, bezug)
    for dx in range(-weit, weit + 1):
        if not dx:
            continue
        v = np.zeros_like(k)
        v[:, max(0, dx):N + min(0, dx)] = k[:, max(0, -dx):N + min(0, -dx)]
        if (v > 0).sum() != (k > 0).sum():
            continue  # nichts über den Rand schieben
        w = aehnlich(v, bezug)
        if w > wert + 0.02:
            best, wert = v, w
    return best


def sichern(bild, pfad, **k):
    """PNG speichern; unter Windows sperrt ein Dateiwächter die Datei manchmal kurz"""
    for versuch in range(8):
        try:
            bild.save(pfad, **k)
            return
        except OSError:
            if versuch == 7:
                raise
            time.sleep(0.3)


class Bauer:
    def __init__(self, kid):
        self.kid = kid
        self.q, self.pal = lade_quelle(kid)
        self.ruhe = None
        self._zw = {}

    def bild(self, marke):
        if marke == "I":
            return self.ruhe
        if marke.endswith("^"):
            return atmen(self.bild(marke[:-1]))
        if "~" in marke:
            if marke not in self._zw:
                a, b = marke.split("~")
                self._zw[marke] = zwischen(self.bild(a), self.bild(b), self.pal)
            return self._zw[marke]
        return self.q[marke]

    def ablauf(self, rezept):
        if isinstance(rezept, tuple) and rezept[0] == "auto":
            z = rezept[1]
            start = max(range(4), key=lambda c: aehnlich(self.q[f"{z}{c}"], self.ruhe))
            rezept = sch(z, "".join(str((start + i) % 4) for i in range(4)))
        elif isinstance(rezept, tuple) and rezept[0] == "folge":
            k = rezept[1]
            if aehnlich(self.q[k[0]], self.ruhe) < 0.3:
                # erstes Bild weit weg von der Ruhe: mit einem Zwischenbild hineinführen
                rezept = [f"I~{k[0]}", k[0], f"{k[0]}~{k[1]}", k[1], f"{k[1]}~{k[2]}", k[2], k[3], f"{k[3]}~I"]
            else:
                rezept = [k[0], f"{k[0]}~{k[1]}", k[1], f"{k[1]}~{k[2]}", k[2], f"{k[2]}~{k[3]}", k[3], f"{k[3]}~I"]
        assert len(rezept) == SPALTEN, f"{self.kid}: {rezept}"
        return [self.bild(m) for m in rezept]

    def bogen(self):
        r = {**STANDARD, **REZEPTE.get(self.kid, {})}
        # Ruhe: Schlüsselbilder der Ruhezeile aufs erste ausrichten
        erste = r["ruhig"][0]
        self.ruhe = self.q[erste]
        for m in {x for marke in r["ruhig"] for x in marke.rstrip("^").split("~")} - {erste, "I"}:
            self.q[m] = ausrichten(self.q[m], self.ruhe)
        zeilen = [self.ablauf(r["ruhig"]), self.ablauf(r["bewegen"]), self.ablauf(r["aktion"]),
                  self.ablauf(r["ausruhen"]) if r.get("ausruhen") else None,
                  self.ablauf(r["zweit"][1]) if r.get("zweit") else None]
        idx = np.zeros((N * len(ZEILEN), N * SPALTEN), np.uint8)
        for y, z in enumerate(zeilen):
            for x, k in enumerate(z or []):
                idx[y * N:(y + 1) * N, x * N:(x + 1) * N] = k
        return idx, r


def als_png(idx, pal):
    p = Image.fromarray(idx, "P")
    p.putpalette([int(v) for v in pal.reshape(-1)])
    p.info["transparency"] = 0
    return p


def als_rgba(idx, pal):
    a = np.zeros((*idx.shape, 4), np.uint8)
    a[..., :3] = pal[idx]
    a[..., 3] = (idx > 0) * 255
    return Image.fromarray(a, "RGBA")


def fuss_von(idx):
    """unterste deckende Zeile der Ruhebilder"""
    return int(np.nonzero(idx[:N].any(axis=1))[0].max())


def eintragen(e, r):
    """Angaben zum Ablauf in den Eintrag von kreaturen.json"""
    for feld in ("ruht", "zweit", "flug"):
        e.pop(feld, None)
    if r.get("ausruhen"):
        e["ruht"] = True
    if r.get("zweit"):
        e["zweit"] = r["zweit"][0]
    if r.get("flug"):
        e["flug"] = True
    if r.get("boden"):
        e.pop("fliegt", None)
    e.pop("wasser", None)
    if r.get("wasser"):
        e["wasser"] = True


if __name__ == "__main__":
    vorschau = sys.argv[1] if len(sys.argv) > 1 else None
    nur = set(sys.argv[2:])
    with open(JSON_DATEI, encoding="utf-8") as f:
        d = json.load(f)
    d["zeilen"] = ZEILEN
    d["spalten"] = SPALTEN
    fertig = []
    for e in d["kreaturen"]:
        kid = e["id"]
        if not os.path.exists(os.path.join(QUELLEN, kid + ".png")) or (nur and kid not in nur):
            continue
        b = Bauer(kid)
        idx, r = b.bogen()
        sichern(als_png(idx, b.pal), os.path.join(PNG_ORDNER, kid + ".png"), optimize=True, transparency=0)
        e["fuss"] = fuss_von(idx)
        eintragen(e, r)
        fertig.append((kid, idx, b.pal))
        print(kid)
    with open(JSON_DATEI, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    if vorschau:
        os.makedirs(vorschau, exist_ok=True)
        je = 6
        for n in range(0, len(fertig), je):
            g = Image.new("RGBA", (2 * N * SPALTEN * 2, 3 * N * len(ZEILEN) * 2), (232, 240, 224, 255))
            for i, (kid, idx, pal) in enumerate(fertig[n:n + je]):
                bild = als_rgba(idx, pal).resize((N * SPALTEN * 2, N * len(ZEILEN) * 2), Image.NEAREST)
                g.alpha_composite(bild, ((i % 2) * N * SPALTEN * 2, (i // 2) * N * len(ZEILEN) * 2))
            g.convert("RGB").save(os.path.join(vorschau, f"ablauf_{n // je:02d}.png"))
    print(len(fertig), "Bögen")
