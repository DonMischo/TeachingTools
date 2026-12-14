"""Tiere der klassischen Ruhe-Safari-Szenen (Savanne, Riff, Wald, Arktis, Dschungel, Urzeit).

Jedes Tier ist eine Figur aus Teilen (Ellipse, Kapsel, Vieleck; Zeichner: kreaturen_zeichnen.py)
und vier bis fünf Abläufen aus je acht Bildern (Zeilen wie bei allen Bögen: 0 ruhig, 1 bewegen,
2 Aktion, 3 ausruhen, 4 zweite Bewegung). Aus derselben Beschreibung entstehen

- der Pixel-Bogen        frontend/public/pixel/kreaturen/<id>.png (8 × 5 Bilder à 64 × 64)
- die Vektor-Fassung     frontend/public/pixel/kreaturen/vektor/<id>.json (Teile als Formen,
                         je Bild eine Matrix je Teil) für den Vektor-Stil: gleiche Figur, gleiche
                         Bewegung, nur glatt statt gepixelt
- der Eintrag in         frontend/src/lib/pixel/kreaturen.json (Gruppe = Szene)

Die Tiere stehen in tiere_<szene>.py. So sieht eins aus:

    @tier("savanne", "zebra", "Zebra", H, 0.24, "Kein Streifenmuster gleicht dem anderen …")
    def zebra():
        f = Figur()
        f.kap("beinHH", GRAU, 1, (22, 48), (22, 59), 2.2)      # Teile: Name, Farbe, Ebene, Geometrie
        f.ell("koerper", WEISS, 2, 31, 43, 14, 8)
        …
        f.auge("kopf", 50, 24)
        f.ruhig = atmen(koerper="koerper", kopf=KOPF, schwanz=SCHWANZ)
        f.bewegen = schritt(a=("beinHH", "beinVV"), b=("beinHV", "beinVH"), schwanz=SCHWANZ)
        f.aktion = lambda p, c: p.setze(KOPF, rot=-14 * huelle(c))      # eigener Ablauf
        f.ausruhen = liegen(beine=BEINE, tief=7, kopf=KOPF)
        return f

Regeln für gute Figuren (64 × 64, Blick nach rechts, Füße auf Zeile 61 = FUSS):
- Teile, die sich gemeinsam drehen (Kopf mit Ohren und Schnauze, Bein mit Huf), bekommen
  dasselbe Gelenk (gelenk=(x, y)); eine Kapsel dreht sich sonst um ihren ersten Punkt.
- Muster (Streifen, Flecken) sind kleine Teile mit kante=False auf höherer Ebene, keine Punkte.
- Hintere Beine (vom Betrachter weg) dunkler und auf tieferer Ebene als der Körper, vordere darüber.
- Jeder Ablauf beginnt und endet nah an der Ruhe: Schleifen mit welle(c) (ist bei c = 0 null),
  einmalige Abläufe mit huelle(c), Hinlegen mit runter(c).

- Niedlich wie die übrigen Fabelwesen: lieber ein etwas zu großer Kopf und klare, runde Formen als
  richtige Proportionen; die Figur soll schon als Schattenriss zu erkennen sein.
- Größe im Bild: Riesen (groesse ab 0,3) füllen das Bild (55–60 Pixel hoch oder breit), mittlere
  Tiere 40–55, kleine 30–45. Winzige Tiere nicht winzig zeichnen: die Bühne bekommt von selbst
  einen kleiner gezeichneten Bogen (kreaturen_masse.py).

Aufruf: python scripts/ruhesafari/tiere.py [vorschau.png] [--probe] [szene oder id …]
  vorschau.png: alle Bilder (2-fach) und daneben <vorschau>_gross.png mit den Ruhebildern (6-fach)
  --probe: nur die Vorschau zeichnen, nichts in die App schreiben
Danach kreaturen_masse.py (Maße, kleine Bühnenbögen).
"""
import importlib
import json
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import kreaturen_zeichnen as kz  # noqa: E402
from kreaturen_zeichnen import FUSS, N, SPALTEN, TAU, ZEILEN, L, huelle, misch, runter, welle  # noqa: E402,F401

VEKTOR_ORDNER = os.path.join(kz.PNG_ORDNER, "vektor")
SZENEN = {"savanne": "Savanne", "riff": "Korallenriff", "wald": "Wald", "arktis": "Arktis", "dschungel": "Dschungel", "urzeit": "Urzeit"}
H, U, S, E = "haeufig", "ungewoehnlich", "selten", "episch"

TIERE = {}


def tier(szene, kid, name, seltenheit, groesse, info, fliegt=False):
    """Tier anmelden. groesse: Höhe auf der Bühne als Anteil der Bühnenhöhe; fliegt: schwebt frei
    (Vögel am Himmel, Fische im Wasser) statt am Boden zu stehen."""
    def deko(fn):
        TIERE[kid] = dict(szene=szene, name=name, seltenheit=seltenheit, groesse=groesse, info=info, fliegt=fliegt, fn=fn)
        return fn
    return deko


# ── Figur und Pose ────────────────────────────────────────────────────────

class Figur:
    def __init__(self):
        self.teile, self.augen, self.wangen, self.punkte = [], [], [], []
        self.ruhig = self.bewegen = self.aktion = self.ausruhen = None
        #: zweite Bewegung: ("fliegen" | "rennen", Ablauf)
        self.zweit = None
        #: die Bewegung ist ein Flug vom Boden aus (Vogel, der sonst sitzt)
        self.flug = False
        #: Zeile, auf der die Figur steht bzw. an der sie hängt, wenn es nicht ihre unterste ist
        #: (Faultier unter dem Ast: die Zeile des Asts)
        self.fuss = None

    def ell(self, name, farbe, z, cx, cy, rx, ry, rot=0, **k):
        self.teile.append(kz.ell(name, farbe, z, cx, cy, rx, ry, rot, **k))
        return name

    def kap(self, name, farbe, z, p1, p2, r, **k):
        self.teile.append(kz.kap(name, farbe, z, p1, p2, r, **k))
        return name

    def eck(self, name, farbe, z, punkte, **k):
        self.teile.append(kz.eck(name, farbe, z, punkte, **k))
        return name

    def auge(self, teil, x, y):
        """Auge 2 × 3 mit Glanzpunkt, linke obere Ecke bei (x | y); blinzelt und schläft mit"""
        self.augen.append((teil, x, y))

    def wange(self, teil, x, y):
        self.wangen.append((teil, x, y))

    def punkt(self, teil, x, y, farbe):
        """einzelner Pixel, der sich mit dem Teil bewegt (Nasenloch, Zahn)"""
        self.punkte.append((teil, x, y, farbe))

    def namen(self):
        return [t.name for t in self.teile]

    def ablaeufe(self):
        return [self.ruhig, self.bewegen, self.aktion, self.ausruhen, self.zweit[1] if self.zweit else None]

    def pose(self, r, c):
        fn = self.ablaeufe()[r]
        if fn is None:
            return None
        p = Pose(self)
        fn(p, c)
        pkt = list(p.pkt)
        if p.augen:
            for teil, x, y in self.augen:
                pkt += kz.auge(teil, x, y, not p.offen)
        for w in self.wangen:
            pkt += kz.wange(*w)
        return p.lage, pkt + self.punkte

    def wesen(self):
        return {"teile": self.teile, "posen": self.pose}


class Pose:
    """Lage der Teile in einem Bild; Angaben zum selben Teil addieren sich"""

    def __init__(self, figur):
        self.figur, self.lage, self.pkt = figur, {}, []
        #: Augen offen (False: Strich)
        self.offen = True
        #: Augen überhaupt zeichnen
        self.augen = True

    def setze(self, namen, dx=0, dy=0, rot=0, sx=1, sy=1):
        for n in ((namen,) if isinstance(namen, str) else namen):
            a = self.lage.get(n, (0, 0, 0, 1, 1))
            self.lage[n] = (a[0] + dx, a[1] + dy, a[2] + rot, a[3] * sx, a[4] * sy)

    def alle(self, dx=0, dy=0, sx=1, sy=1):
        """die ganze Figur verschieben oder um den Fußpunkt strecken"""
        self.setze("*", dx, dy, 0, sx, sy)

    def ausser(self, *gruppen):
        weg = {n for g in gruppen for n in ((g,) if isinstance(g, str) else g)}
        return [n for n in self.figur.namen() if n not in weg]

    def anteil(self, f):
        """alles bisher Gesetzte nur zum Anteil f einnehmen (0 = Grundhaltung)"""
        self.lage = misch(self.lage, f)

    def funke(self, teil, x, y, farbe=(255, 240, 170)):
        self.pkt += kz.funke(teil, x, y, farbe)

    def punkt(self, teil, x, y, farbe):
        self.pkt.append((teil, x, y, (*farbe[:3], 255)))


# ── fertige Abläufe ───────────────────────────────────────────────────────
# Jeder gibt eine Funktion (Pose, Bild 0–7) zurück. Eigene Abläufe sind genauso gebaut und
# dürfen die fertigen aufrufen: f.aktion = lambda p, c: (atmen(...)(p, c), p.setze(...))

def _g(x):
    return (x,) if isinstance(x, str) else tuple(x)


def atmen(koerper=(), kopf=(), schwanz=(), staerke=0.03, kopf_rot=2, schwanz_rot=6, blinzeln=True):
    """Ruhe: der Körper hebt und senkt sich, Kopf und Schwanz wiegen, einmal blinzeln"""
    def ablauf(p, c):
        a = welle(c)
        p.setze(_g(koerper), sy=1 + staerke * a)
        p.setze(_g(kopf), rot=kopf_rot * a)
        p.setze(_g(schwanz), rot=schwanz_rot * a)
        if blinzeln and c == 6:
            p.offen = False
    return ablauf


def schritt(a, b, winkel=16, schwanz=(), kopf=(), wipp=0.6, schwanz_rot=8, kopf_rot=0, kopf_dy=0):
    """Gehen: Beingruppen a und b schwingen gegeneinander; beginnt mit geschlossenen Beinen"""
    def ablauf(p, c):
        w = winkel * welle(c)
        p.setze(_g(a), rot=w)
        p.setze(_g(b), rot=-w)
        p.alle(dy=wipp * abs(welle(c)))
        p.setze(_g(schwanz), rot=schwanz_rot * welle(c))
        p.setze(_g(kopf), rot=kopf_rot * welle(c), dy=kopf_dy * abs(welle(c)))
    return ablauf


def rennen(a, b, winkel=30, schwanz=(), kopf=(), sprung=2, streck=1.05):
    """Rennen: weiter Ausschlag, der Körper hebt in der Schwebephase ab und streckt sich"""
    def ablauf(p, c):
        w = winkel * welle(c)
        p.setze(_g(a), rot=w)
        p.setze(_g(b), rot=-w * 0.8)
        hoch = abs(welle(c))
        p.alle(dy=-sprung * hoch, sx=1 + (streck - 1) * hoch)
        p.setze(_g(schwanz), rot=-12 * hoch)
        p.setze(_g(kopf), rot=-4 * hoch)
    return ablauf


def huepfen(hoch=7, beine=(), kopf=(), schwanz=(), mal=1):
    """Hüpfen: ducken, Sprung, landen (mal = 2: zwei kleine Hüpfer)"""
    bogen = [0, 0.35, 0.8, 1, 0.9, 0.55, 0.2, 0] if mal == 1 else [0, 0.7, 1, 0.4, 0, 0.7, 1, 0.3]
    stauch = [0.9, 1.02, 1.08, 1.06, 1.04, 1, 0.94, 0.97] if mal == 1 else [0.94, 1.05, 1.06, 0.98, 0.94, 1.05, 1.06, 0.98]
    def ablauf(p, c):
        p.alle(dy=-hoch * bogen[c], sy=stauch[c])
        p.setze(_g(beine), rot=-18 * bogen[c])
        p.setze(_g(kopf), rot=-5 * bogen[c])
        p.setze(_g(schwanz), rot=10 * bogen[c])
    return ablauf


def flattern(fluegel, mitte=-18, ausschlag=30, gegen=(), schwanz=(), wipp=1.5, beine=(), beine_rot=0):
    """Fliegen: Flügel schlagen um ihre Mitte (Grad), »gegen« schlägt entgegengesetzt (hinterer Flügel)"""
    def ablauf(p, c):
        f = mitte + ausschlag * welle(c)
        p.setze(_g(fluegel), rot=f)
        p.setze(_g(gegen), rot=-f * 0.7)
        p.alle(dy=-wipp * welle(c))
        p.setze(_g(schwanz), rot=5 * welle(c))
        p.setze(_g(beine), rot=beine_rot)
    return ablauf


def schwimmen(schwanz=(), flossen=(), koerper=(), ausschlag=16, flossen_rot=14, wiegen=2, wipp=1):
    """Schwimmen: Schwanzflosse schlägt, Flossen paddeln, der Körper wiegt leicht"""
    def ablauf(p, c):
        p.setze(_g(schwanz), rot=ausschlag * welle(c))
        p.setze(_g(flossen), rot=flossen_rot * welle(c + 2))
        p.setze(_g(koerper), rot=wiegen * welle(c + 4))
        p.alle(dy=wipp * welle(c))
    return ablauf


def kriechen(vorn=(), hinten=(), streck=0.08):
    """Kriechen: vorn strecken, hinten nachziehen"""
    def ablauf(p, c):
        st = streck * 0.5 * (1 - math.cos(TAU * c / SPALTEN))
        p.setze(_g(vorn), dx=30 * st)
        p.setze(_g(hinten), dx=10 * st)
        p.alle(sx=1 + st * 0.5)
    return ablauf


def liegen(beine=(), tief=6, kopf=(), kopf_dy=2, kopf_rot=10, stauch=0.35, schwanz=(), schwanz_rot=-10):
    """Hinlegen: Beine knicken ein (stauch = Rest ihrer Länge), der Rumpf sinkt um tief Pixel, Kopf ab, Augen zu.
    tief ≈ 0,65 × Beinlänge, damit die Füße am Boden bleiben."""
    def ablauf(p, c):
        p.setze(p.ausser(beine), dy=tief)
        p.setze(_g(beine), dy=tief, sy=stauch)
        p.setze(_g(kopf), dy=kopf_dy, rot=kopf_rot)
        p.setze(_g(schwanz), rot=schwanz_rot)
        p.anteil(runter(c))
        p.offen = c < 3
    return ablauf


def ducken(sx=1.04, sy=0.88, kopf=(), kopf_dy=2, kopf_rot=8):
    """Ausruhen ohne Beine: die ganze Figur wird flach, Augen zu"""
    def ablauf(p, c):
        p.alle(sx=sx, sy=sy)
        p.setze(_g(kopf), dy=kopf_dy, rot=kopf_rot)
        p.anteil(runter(c))
        p.offen = c < 3
    return ablauf


def treiben(koerper=(), flossen=(), schwanz=(), wipp=1):
    """Ruhe im Wasser oder in der Luft: sanft auf und ab, Flossen fächeln, einmal blinzeln"""
    def ablauf(p, c):
        p.alle(dy=wipp * welle(c))
        p.setze(_g(flossen), rot=8 * welle(c + 2))
        p.setze(_g(schwanz), rot=6 * welle(c))
        p.setze(_g(koerper), sy=1 + 0.02 * welle(c))
        if c == 6:
            p.offen = False
    return ablauf


def schlafen_im_treiben(kopf=(), kippen=6):
    """Ausruhen für Schwebende: leicht kippen, Augen zu"""
    def ablauf(p, c):
        p.setze(p.ausser(), rot=0)
        p.alle(dy=2)
        p.setze(_g(kopf), rot=kippen)
        p.anteil(runter(c))
        p.offen = c < 3
    return ablauf


# ── Vektor-Fassung ────────────────────────────────────────────────────────

def _hex(c):
    return "#%02x%02x%02x" % tuple(int(v) for v in c[:3])


def _matrix(teil, lage):
    """SVG-Matrix [a, b, c, d, e, f]: Teil-Koordinaten → Bild (64 × 64), wie kz.zeichne"""
    adx, ady, _, asx, asy = lage.get("*", (0, 0, 0, 1, 1))
    dx, dy, rot, sx, sy = lage.get(teil.name, (0, 0, 0, 1, 1))
    gx, gy = teil.gelenk
    w = math.radians(rot)
    co, si = math.cos(w), math.sin(w)
    # p' = R·S·(p − g) + g + d, danach um den Fußpunkt (32 | FUSS) strecken und verschieben
    a, b, c, d = co * sx, si * sx, -si * sy, co * sy
    e = gx + dx - (a * gx + c * gy)
    f = gy + dy - (b * gx + d * gy)
    m = [asx * a, asy * b, asx * c, asy * d, asx * (e - 32) + 32 + adx, asy * (f - FUSS) + FUSS + ady]
    if all(abs(v - z) < 1e-4 for v, z in zip(m, (1, 0, 0, 1, 0, 0))):
        return 0
    return [round(v, 4) for v in m[:4]] + [round(v, 2) for v in m[4:]]


def vektor(figur):
    """Figur als Daten für den Vektor-Stil: Teile nach Ebene sortiert, je Bild Matrizen und Punkte"""
    reihenfolge = sorted(range(len(figur.teile)), key=lambda i: figur.teile[i].z)
    teile = []
    for i in reihenfolge:
        t = figur.teile[i]
        if t.typ == "ell":
            form = {"e": [round(v, 2) for v in t.geo]}
        elif t.typ == "kap":
            (x1, y1), (x2, y2), r = t.geo
            form = {"k": [x1, y1, x2, y2, r]}
        else:
            form = {"p": [round(v, 2) for p in t.geo for v in p]}
        d = {**form, "f": [_hex(c) for c in kz.rampe(t.farbe)]}
        if t.leuchtet:
            d["l"] = 1
        if not t.kante:
            d["o"] = 1
        if t.flach or t.typ == "eck":
            d["fl"] = 1
        teile.append(d)
    nach_name = {t.name: t for t in figur.teile}
    farben, bilder = [], []
    for r in range(ZEILEN):
        for c in range(SPALTEN):
            pose = figur.pose(r, c)
            if pose is None:
                bilder.append(None)
                continue
            lage, punkte = pose
            if r == 3 and c == SPALTEN - 1:
                dx, dy, rot, sx, sy = lage.get("*", (0, 0, 0, 1, 1))
                lage = {**lage, "*": (dx, dy, rot, sx, sy * 1.03)}
            ms = [_matrix(figur.teile[i], lage) for i in reihenfolge]
            ps = []
            for teilname, x, y, farbe in punkte:
                t = nach_name[teilname]
                m = _matrix(t, lage) or [1, 0, 0, 1, 0, 0]
                wx, wy = m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]
                h = _hex(farbe)
                if h not in farben:
                    farben.append(h)
                ps += [round(wx, 1), round(wy, 1), farben.index(h)]
            bilder.append({"m": ms, "p": ps})
    return {"teile": teile, "farben": farben, "bilder": bilder, "umriss": _hex(kz.UMRISS)}


# ── Bauen ─────────────────────────────────────────────────────────────────

def lade_szenen():
    """alle tiere_<szene>.py laden (sie melden ihre Tiere mit @tier an)"""
    for s in SZENEN:
        if os.path.exists(os.path.join(os.path.dirname(__file__), f"tiere_{s}.py")):
            importlib.import_module(f"tiere_{s}")


def eintragen(fertig):
    with open(kz.JSON_DATEI, encoding="utf-8") as f:
        d = json.load(f)
    for s, name in SZENEN.items():
        d["gruppen"][s] = name
    alt = {e["id"]: e for e in d["kreaturen"]}
    for kid, fuss, figur in fertig:
        t = TIERE[kid]
        e = {**alt.get(kid, {}), "id": kid, "name": t["name"], "gruppe": t["szene"], "seltenheit": t["seltenheit"],
             "info": t["info"], "fuss": fuss, "groesse": t["groesse"], "vektor": True}
        for feld in ("fliegt", "ruht", "zweit", "flug"):
            e.pop(feld, None)
        if t["fliegt"]:
            e["fliegt"] = True
        if figur.ausruhen:
            e["ruht"] = True
        if figur.zweit:
            e["zweit"] = figur.zweit[0]
        if figur.flug:
            e["flug"] = True
        if kid in alt:
            d["kreaturen"][d["kreaturen"].index(alt[kid])] = e
        else:
            d["kreaturen"].append(e)
    with open(kz.JSON_DATEI, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)


def baue(kid):
    figur = TIERE[kid]["fn"]()
    for name, fn in zip(("ruhig", "bewegen", "aktion"), figur.ablaeufe()):
        assert fn, f"{kid}: Ablauf »{name}« fehlt"
    b = kz.bogen(figur.wesen())
    pruefe(kid, b)
    return figur, b


def pruefe(kid, b):
    """warnt, wenn ein Bild an den Rand stößt (abgeschnitten) oder ein Ablauf weit weg von der Ruhe beginnt"""
    a = np.array(b)[:, :, 3] > 0
    ruhe = a[:N, :N]
    for r in range(ZEILEN):
        for c in range(SPALTEN):
            bild = a[r * N:(r + 1) * N, c * N:(c + 1) * N]
            if bild[0].any() or bild[-1].any() or bild[:, 0].any() or bild[:, -1].any():
                print(f"  Achtung {kid}: Zeile {r} Bild {c} stößt an den Bildrand (abgeschnitten?)")
        erstes = a[r * N:(r + 1) * N, :N]
        if erstes.any() and r != 4:
            gleich = (erstes & ruhe).sum() / max(1, (erstes | ruhe).sum())
            if gleich < 0.75:
                print(f"  Achtung {kid}: Zeile {r} beginnt weit weg von der Ruhe (Überdeckung {gleich:.2f})")


def main(argv):
    vorschau = argv[0] if argv and argv[0].endswith(".png") else None
    probe = "--probe" in argv
    nur = set(a for a in argv[1 if vorschau else 0:] if a != "--probe")
    lade_szenen()
    os.makedirs(VEKTOR_ORDNER, exist_ok=True)
    fertig, bilder = [], []
    for kid, t in TIERE.items():
        if nur and kid not in nur and t["szene"] not in nur:
            continue
        figur, b = baue(kid)
        daten = vektor(figur)
        if not probe:
            kz.sichern(kz.als_index(b), os.path.join(kz.PNG_ORDNER, f"{kid}.png"), optimize=True, transparency=0)
            with open(os.path.join(VEKTOR_ORDNER, f"{kid}.json"), "w", encoding="utf-8") as f:
                json.dump(daten, f, separators=(",", ":"))
        fertig.append((kid, figur.fuss if figur.fuss is not None else kz.fuss_von(b), figur))
        bilder.append(b)
        print("gezeichnet:", kid)
    if not probe:
        eintragen(fertig)
    if vorschau and bilder:
        je = 2
        v = Image.new("RGBA", (N * SPALTEN * je, N * ZEILEN * ((len(bilder) + je - 1) // je)), (232, 240, 224, 255))
        for i, b in enumerate(bilder):
            v.alpha_composite(b, (N * SPALTEN * (i % je), N * ZEILEN * (i // je)))
        v.resize((v.width * 2, v.height * 2), Image.NEAREST).save(vorschau)
        # dazu die Ruhebilder groß (zum Beurteilen der Figur)
        g = Image.new("RGBA", (N * 6 * min(5, len(bilder)), N * 6 * ((len(bilder) + 4) // 5)), (232, 240, 224, 255))
        for i, b in enumerate(bilder):
            g.alpha_composite(b.crop((0, 0, N, N)).resize((N * 6, N * 6), Image.NEAREST), (N * 6 * (i % 5), N * 6 * (i // 5)))
        g.save(vorschau.replace(".png", "_gross.png"))
    print(len(fertig), "Tiere")


if __name__ == "__main__":
    # über den Modulnamen aufrufen, damit tiere_<szene>.py dieselbe Liste TIERE füllt
    import tiere
    tiere.main(sys.argv[1:])
