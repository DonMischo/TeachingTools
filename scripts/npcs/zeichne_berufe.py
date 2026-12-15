"""
Pixelfiguren für alle 14 Berufe des Bestiariums, je als Mann und Frau (eigene Arbeit, CC BY 4.0).
32×32 wie die Figuren aus zeichne_npcs.py, je vier Standbilder (ruhig, eingeatmet, ruhig, Blinzeln).

Frauen sind deutlich eigenständig gezeichnet: schmalere Schultern, Taille mit Gürtel, ausgestellter Rock bis zum Boden,
Wimpern und Lippen, längeres oder aufwendigeres Haar und eigener Schmuck. Haarstile: kurz, wuschel, glatze, pferd, zopf,
dutt, bob, lang, zwilling, seitenzopf, spitz.

Aufruf (aus dem Repo-Wurzelordner):  uv run --no-project --with pillow python scripts/npcs/zeichne_berufe.py [--vorschau datei.png]
Schreibt nach frontend/public/challenge/pixel/npcs/bes_<beruf>_<m|w>_idle_<1..4>.png und ergänzt manifest.json.
"""
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from zeichne_npcs import Blatt, N, ZIEL, dunkler, farbe, heller  # noqa: E402

HAUT = ["#f6d5b8", "#f1c27d", "#d9a066", "#a8714a", "#7a4a30"]
LIPPE = "#c94a62"


# ── Haar ──────────────────────────────────────────────────────────

def haar_hinten(b, stil, c):
    """Haar hinter Kopf und Körper (wird zuerst gemalt)"""
    d = dunkler(c, 0.82)
    if stil == "lang":
        b.rect(9, 8, 22, 24, d)
        b.rect(9, 8, 9, 24, dunkler(c, 0.65)); b.rect(22, 8, 22, 24, dunkler(c, 0.65))
    elif stil == "bob":
        b.rect(9, 8, 22, 16, d)
    elif stil == "dutt":
        b.zeilen(0, [(14, 17), (13, 18), (13, 18), (14, 17)], d)
    elif stil == "zwilling":
        for x0 in (7, 22):
            b.rect(x0, 9, x0 + 2, 18, d)
            b.rect(x0 + 1, 19, x0 + 1, 20, d)
    elif stil == "pferd":
        b.rect(22, 7, 24, 12, d); b.rect(23, 13, 24, 19, d); b.px(24, 20, d)
    elif stil == "seitenzopf":
        b.rect(7, 12, 9, 21, d); b.rect(7, 22, 8, 24, d)
    elif stil == "zopf":
        b.rect(14, 8, 17, 9, d)


def haar_vorn(b, stil, c, hut=False):
    """Haaransatz, Fransen und Stirn (nach dem Kopf)"""
    h2, h3 = dunkler(c, 0.85), heller(c, 0.25)
    if stil == "glatze":
        b.rect(10, 9, 10, 11, h2); b.rect(21, 9, 21, 11, h2)    # nur Schläfen
        return
    # Kappe: oben, seitlich bis zu den Ohren
    top = 6 if hut else 4
    b.zeilen(top, [(13, 18), (11, 20), (10, 21), (10, 21)][: 4 if not hut else 3], c)
    b.rect(10, 8, 11, 13 if stil in ("kurz", "wuschel", "spitz", "pferd", "dutt", "zopf") else 15, c)
    b.rect(20, 8, 21, 13 if stil in ("kurz", "wuschel", "spitz", "pferd", "dutt", "zopf") else 15, c)
    b.rect(12, 8, 19, 8, c)
    b.px(15, 8, h2); b.px(16, 8, h2)
    b.rect(12, 5 if not hut else 6, 15, 5 if not hut else 6, h3)
    if stil == "wuschel":
        for x in (11, 13, 15, 17, 19):
            b.px(x, 3, c)
        b.px(12, 4, h3); b.px(18, 4, h3)
    elif stil == "spitz":
        for x, y in ((12, 3), (14, 2), (16, 1), (18, 2), (20, 3)):
            b.px(x, y, c); b.px(x, y + 1, c)
    elif stil == "dutt":
        b.zeilen(0, [(14, 17), (13, 18), (13, 18), (14, 17)], c)
        b.px(14, 0, h3)
    elif stil == "bob":
        b.rect(10, 14, 11, 16, c); b.rect(20, 14, 21, 16, c)
    elif stil == "lang":
        b.rect(9, 9, 10, 20, c); b.rect(21, 9, 22, 20, c)
        b.rect(9, 21, 10, 22, h2); b.rect(21, 21, 22, 22, h2)
    elif stil == "zopf":
        b.rect(9, 9, 10, 22, c); b.rect(9, 12, 10, 12, h2); b.rect(9, 16, 10, 16, h2); b.rect(9, 20, 10, 20, h2)
        b.rect(9, 23, 10, 24, dunkler(c, 0.6))
    elif stil == "seitenzopf":
        b.rect(9, 9, 10, 13, c)
        b.rect(7, 13, 9, 20, c); b.rect(7, 16, 9, 16, h2); b.rect(7, 19, 9, 19, h2)
    elif stil == "pferd":
        b.rect(22, 7, 23, 12, c); b.rect(22, 13, 23, 18, h2)
        b.px(22, 8, farbe("#d8344a"))
    elif stil == "zwilling":
        for x0 in (7, 21):
            b.rect(x0 + 1, 9, x0 + 2, 17, c); b.px(x0 + 1, 10, farbe("#d8344a")); b.px(x0 + 2, 10, farbe("#d8344a"))


# ── Körper ────────────────────────────────────────────────────────

def beine_m(b, hose, schuh):
    b.rect(12, 27, 14, 29, hose, fest=True); b.rect(17, 27, 19, 29, hose, fest=True)
    b.rect(14, 27, 14, 29, dunkler(hose), fest=True); b.rect(19, 27, 19, 29, dunkler(hose), fest=True)
    b.rect(11, 30, 14, 30, schuh, fest=True); b.rect(17, 30, 20, 30, schuh, fest=True)


def rock(b, stoff, saum, schuh):
    """Weibliches Gewand: Taille, ausgestellter Rock bis zum Boden, Saumband"""
    zeilen = [(11, 20), (10, 21), (10, 21), (9, 22), (9, 22), (9, 22)]
    for i, (x0, x1) in enumerate(zeilen):
        b.rect(x0, 24 + i, x1, 24 + i, stoff, fest=True)
        b.px(x0, 24 + i, dunkler(stoff), fest=True); b.px(x1, 24 + i, dunkler(stoff), fest=True)
    for x in range(9, 23, 2):
        b.px(x, 29, saum, fest=True)
    b.rect(15, 25, 16, 29, dunkler(stoff, 0.86), fest=True)    # Falte
    b.rect(12, 30, 14, 30, schuh, fest=True); b.rect(17, 30, 19, 30, schuh, fest=True)


def rumpf_m(b, stoff, haut, aermel=None):
    aermel = aermel or stoff
    b.rect(10, 18, 21, 26, stoff)
    b.rect(10, 18, 10, 26, dunkler(stoff)); b.rect(21, 18, 21, 26, dunkler(stoff))
    b.rect(8, 19, 9, 24, aermel); b.rect(22, 19, 23, 24, aermel)
    b.rect(8, 19, 8, 24, dunkler(aermel)); b.rect(23, 19, 23, 24, dunkler(aermel))
    b.rect(8, 25, 9, 26, haut); b.rect(22, 25, 23, 26, haut)
    b.rect(14, 18, 17, 18, dunkler(haut, 0.9))                    # Hals


def rumpf_w(b, stoff, haut, aermel=None, guertel=None):
    """Schmalere Schultern, Taille, Ausschnitt"""
    aermel = aermel or stoff
    b.rect(11, 18, 20, 23, stoff)
    b.rect(11, 18, 11, 23, dunkler(stoff)); b.rect(20, 18, 20, 23, dunkler(stoff))
    b.rect(12, 21, 19, 23, stoff)
    b.rect(12, 22, 12, 22, heller(stoff, 0.18)); b.rect(19, 22, 19, 22, heller(stoff, 0.18))   # Brust
    b.rect(9, 19, 10, 24, aermel); b.rect(21, 19, 22, 24, aermel)
    b.rect(9, 19, 9, 24, dunkler(aermel)); b.rect(22, 19, 22, 24, dunkler(aermel))
    b.rect(9, 25, 10, 26, haut); b.rect(21, 25, 22, 26, haut)
    b.rect(14, 18, 17, 18, dunkler(haut, 0.9))
    b.rect(15, 19, 16, 19, haut); b.px(15, 20, haut)               # V-Ausschnitt
    b.rect(11, 23, 20, 23, guertel or dunkler(stoff, 0.6))        # Taille betont
    b.px(15, 23, farbe("#e8c54a")); b.px(16, 23, farbe("#e8c54a"))


def kopf(b, haut, w, augen="#2b2a4a", brauen=None):
    b.zeilen(6, [(12, 19), (11, 20)] + [(10, 21)] * 8 + [(11, 20), (12, 19)], haut)
    b.rect(21, 8, 21, 15, dunkler(haut, 0.9)); b.rect(12, 17, 19, 17, dunkler(haut, 0.9))
    a = farbe(augen)
    if b.blinzeln:
        b.rect(12, 12, 13, 12, a); b.rect(18, 12, 19, 12, a)
    else:
        b.rect(12, 11, 13, 12, a); b.rect(18, 11, 19, 12, a)
        b.px(12, 11, heller(a, 0.75)); b.px(18, 11, heller(a, 0.75))
    if w:
        b.px(11, 10, a); b.px(20, 10, a)                                  # Wimpern
        b.px(12, 10, dunkler(farbe(brauen or "#6b3f26"), 0.9)); b.px(19, 10, dunkler(farbe(brauen or "#6b3f26"), 0.9))
        b.rect(15, 15, 16, 15, farbe(LIPPE))                              # Lippen
        b.px(11, 14, farbe("#f08a8a")); b.px(20, 14, farbe("#f08a8a"))     # Wangen kräftiger
    else:
        b.rect(12, 10, 13, 10, farbe(brauen or "#3b2a20")); b.rect(18, 10, 19, 10, farbe(brauen or "#3b2a20"))   # kräftige Brauen
        b.rect(15, 15, 16, 15, dunkler(haut, 0.55))
        b.px(11, 14, farbe("#e8907c")); b.px(20, 14, farbe("#e8907c"))


# ── Kopfbedeckungen, Schmuck, Gerät ───────────────────────────────

def helm(b):
    s = farbe("#aab4c8")
    b.zeilen(2, [(13, 18), (11, 20), (10, 21), (10, 21), (10, 21), (10, 21)], s)
    b.rect(10, 8, 21, 8, dunkler(s, 0.8)); b.rect(15, 9, 16, 12, dunkler(s, 0.85))          # Nasenschutz
    b.rect(10, 2, 10, 8, dunkler(s)); b.rect(21, 2, 21, 8, dunkler(s))
    b.rect(14, 0, 17, 1, farbe("#d8344a"))                                                  # Kamm


def hut_breit(b, c, band="#5a3a22", feder=None, krempe=7):
    b.rect(krempe, 5, 32 - krempe - 1, 6, c)
    b.zeilen(1, [(13, 18), (12, 19), (12, 19), (12, 19)], c)
    b.rect(12, 4, 19, 4, farbe(band))
    b.rect(krempe, 6, 32 - krempe - 1, 6, dunkler(c, 0.8))
    if feder:
        b.rect(19, 0, 20, 3, farbe(feder)); b.px(21, 0, heller(farbe(feder)))


def kappe(b, c, schirm=None):
    b.zeilen(3, [(12, 19), (11, 20), (10, 21), (10, 21)], c)
    b.rect(10, 6, 21, 6, dunkler(c, 0.8))
    if schirm:
        b.rect(8, 6, 14, 7, farbe(schirm))


def kochmuetze(b):
    w = farbe("#fbfbf4")
    b.zeilen(0, [(14, 17), (12, 19), (11, 20), (11, 20)], w)
    b.rect(11, 4, 20, 6, w)
    b.rect(11, 6, 20, 6, farbe("#dcd6c4"))
    b.px(13, 2, farbe("#e8e2d0")); b.px(18, 3, farbe("#e8e2d0"))


def kopftuch(b, c):
    b.zeilen(3, [(12, 19), (11, 20), (10, 21), (10, 21)], c)
    b.rect(10, 7, 21, 7, dunkler(c, 0.8)); b.rect(9, 8, 10, 12, c); b.rect(21, 8, 22, 12, c)
    b.rect(22, 6, 24, 8, dunkler(c, 0.85))                                                      # Knoten
    for x in (12, 14, 17, 19):
        b.px(x, 4, heller(c, 0.5))


def kapuze(b, c, innen="#2b2a30"):
    b.zeilen(2, [(14, 17), (12, 19), (11, 20), (10, 21), (10, 21)], c)
    b.rect(9, 7, 11, 18, c); b.rect(20, 7, 22, 18, c); b.rect(10, 7, 21, 7, dunkler(c))
    b.rect(12, 8, 19, 8, farbe(innen))


def krone(b, gold="#f2c14e"):
    g = farbe(gold)
    b.rect(11, 3, 20, 4, g)
    for x in (11, 14, 17, 20):
        b.px(x, 2, g)
    b.px(14, 3, farbe("#d8344a")); b.px(17, 3, farbe("#4de1ff"))


def diadem(b, gold="#f2c14e"):
    g = farbe(gold)
    b.rect(11, 6, 20, 6, g)
    b.px(15, 5, farbe("#4de1ff")); b.px(16, 5, farbe("#4de1ff")); b.px(15, 4, heller(g, 0.5))


def geweih(b, c="#d9c3a0"):
    k = farbe(c)
    for x0, s in ((9, -1), (22, 1)):
        for i in range(5):
            b.px(x0 + s * (i // 2), 4 - i, k)
        b.px(x0 + s * 3, 1, k); b.px(x0 + s * 2, 3, k)


def barett(b, c, feder="#f2c14e"):
    b.zeilen(3, [(12, 19), (10, 21), (9, 22), (10, 21)], c)
    b.rect(9, 6, 21, 6, dunkler(c, 0.8))
    b.rect(20, 0, 21, 4, farbe(feder))


def brille(b, rahmen="#2b2b3a"):
    r = farbe(rahmen)
    for x in (11, 14, 17, 20):
        b.px(x, 11, r); b.px(x, 12, r)
    b.rect(12, 10, 13, 10, r); b.rect(12, 13, 13, 13, r); b.rect(18, 10, 19, 10, r); b.rect(18, 13, 19, 13, r)
    b.px(15, 11, r); b.px(16, 11, r)


def schutzbrille(b):
    b.rect(11, 9, 20, 9, farbe("#5a3a22"))
    for x in (11, 17):
        b.rect(x, 9, x + 2, 10, farbe("#7fe3ff"))
        b.px(x, 9, heller(farbe("#7fe3ff"), 0.6))


def schuerze(b, c, w):
    x0, x1 = (12, 19) if w else (11, 20)
    b.rect(x0, 20, x1, 28 if not w else 23, c); b.rect(x0 - 1 if not w else x0, 20, x0 - 1 if not w else x0, 22, dunkler(c))
    if w:
        b.rect(11, 24, 20, 29, c, fest=True); b.rect(14, 24, 17, 29, heller(c, 0.12), fest=True)
    b.rect(x0 + 2, 21, x0 + 5, 21, dunkler(c))


def bart(b, c, kurz=False):
    d = farbe(c)
    b.rect(11, 14, 20, 14 if kurz else 15, d)
    b.rect(12, 15, 19, 15 if kurz else 17, d); b.rect(15, 15, 16, 15, dunkler(d, 0.5))


def umhang(b, c, rand="#f2c14e"):
    k = farbe(c)
    b.rect(8, 19, 9, 29, k, fest=False); b.rect(22, 19, 23, 29, k)
    b.rect(8, 19, 23, 19, farbe(rand)) if False else None
    b.rect(8, 28, 9, 29, dunkler(k)); b.rect(22, 28, 23, 29, dunkler(k))
    b.rect(10, 18, 21, 18, farbe(rand))


# Gerät in der rechten Hand (x ab 24); Bilder liegen rechts, damit die Arme frei bleiben
def stab(b, c, spitze=None, hoehe=8):
    h = farbe(c)
    b.rect(24, hoehe, 24, 29, h, fest=True)
    b.rect(25, hoehe, 25, 29, dunkler(h), fest=True)
    if spitze:
        b.rect(24, hoehe - 3, 25, hoehe - 1, farbe(spitze), fest=True)
        b.px(24, hoehe - 4, heller(farbe(spitze), 0.5), fest=True)


def hammer(b):
    b.rect(24, 17, 25, 26, farbe("#6b4a2b"))
    b.rect(22, 14, 27, 17, farbe("#8e98ac")); b.rect(22, 14, 27, 14, farbe("#c7d0e0")); b.rect(22, 17, 27, 17, dunkler(farbe("#8e98ac")))


def laute(b):
    f = farbe("#b8742a")
    b.zeilen(20, [(23, 26), (22, 27), (22, 27), (22, 27), (23, 26)], f)
    b.px(24, 22, farbe("#2b1a10")); b.px(25, 22, farbe("#2b1a10"))
    b.rect(24, 12, 25, 19, dunkler(f, 0.7))
    b.rect(23, 10, 26, 11, dunkler(f, 0.55))


def bogen(b):
    h = farbe("#6b4a2b")
    for y, x in ((10, 26), (11, 25), (12, 25), (13, 24), (14, 24), (15, 24), (16, 24), (17, 24), (18, 24), (19, 25), (20, 25), (21, 26)):
        b.px(x, y, h)
    b.rect(26, 11, 26, 20, farbe("#e8e2d0"))


def buch(b, c="#7b3a2a"):
    b.rect(21, 22, 25, 26, farbe(c), fest=False)
    b.rect(22, 23, 24, 25, farbe("#f4ecd8")); b.rect(21, 22, 21, 26, dunkler(farbe(c)))


def korb(b, inhalt="#e8c54a"):
    b.rect(21, 24, 26, 27, farbe("#a8742a")); b.rect(21, 24, 26, 24, dunkler(farbe("#a8742a")))
    for x in (22, 24, 26):
        b.px(x, 23, farbe(inhalt)); b.px(x - 1, 22, farbe(inhalt))
    b.rect(21, 21, 21, 23, farbe("#6b4a2b")); b.rect(26, 21, 26, 23, farbe("#6b4a2b"))


def angel(b):
    for i in range(14):
        b.px(24 + i // 4, 14 - i + 4 if False else 22 - i, farbe("#6b4a2b"), fest=False)
    b.rect(27, 8, 27, 12, farbe("#e8e2d0"), fest=True)
    b.rect(26, 13, 29, 14, farbe("#6bbfe8"), fest=True); b.px(30, 13, farbe("#6bbfe8"), fest=True)


def forke(b):
    stab(b, "#6b4a2b", hoehe=10)
    b.rect(23, 6, 23, 9, farbe("#aab4c8")); b.rect(25, 6, 25, 9, farbe("#aab4c8")); b.rect(24, 8, 24, 9, farbe("#aab4c8"))


def laterne(b):
    b.rect(24, 12, 24, 17, farbe("#4a3a2a"))
    b.rect(22, 18, 26, 18, farbe("#4a3a2a")); b.rect(22, 24, 26, 24, farbe("#4a3a2a"))
    b.rect(23, 19, 25, 23, farbe("#ffe27a")); b.px(24, 21, farbe("#fff6c0"))
    b.rect(22, 19, 22, 23, farbe("#4a3a2a")); b.rect(26, 19, 26, 23, farbe("#4a3a2a"))


def brot(b):
    f = farbe("#d89a4a")
    b.zeilen(22, [(22, 27), (21, 28), (21, 28), (22, 27)], f)
    for x in (23, 25, 27):
        b.px(x, 23, dunkler(f, 0.7))
    b.rect(22, 25, 27, 25, dunkler(f, 0.75))


def beutel(b, c="#7a5230"):
    b.zeilen(23, [(23, 26), (22, 27), (22, 27), (23, 26)], farbe(c))
    b.rect(23, 22, 26, 22, dunkler(farbe(c))); b.px(24, 24, farbe("#f2c14e")); b.px(25, 24, farbe("#f2c14e"))


def rucksack(b, c="#7a5230"):
    b.rect(6, 17, 8, 26, farbe(c)); b.rect(6, 17, 6, 26, dunkler(farbe(c))); b.rect(6, 21, 8, 21, dunkler(farbe(c), 0.7))
    b.rect(5, 22, 6, 28, farbe("#e8e2d0"))


def speer(b):
    stab(b, "#6b3e1f", spitze="#c7d0e0", hoehe=6)
    b.rect(25, 7, 27, 8, farbe("#d8344a"))


# ── Berufe ─────────────────────────────────────────────────────────
# stoff, hose, saum/Akzent, haar (m, w), stil (m, w), hut(b, w), werkzeug(b, w)

def _m_nichts(b): pass


def beruf_figur(name, w, rel):
    return name, w, rel


BERUFE = {
    "waechter": dict(stoff="#5a6a8a", hose="#3a4358", akzent="#f2c14e", haar=("#7a5a3a", "#9fb4e0"), stil=("kurz", "pferd"), schuh="#2e2018",
                     hut=lambda b, w: helm(b), geraet=lambda b, w: speer(b), kopf_hut=True, bart=False),
    "haendler": dict(stoff="#b8742a", hose="#5a4030", akzent="#d8344a", haar=("#d2691e", "#f2b84b"), stil=("wuschel", "zwilling"), schuh="#3a281c",
                     hut=lambda b, w: None, geraet=lambda b, w: beutel(b), bart=False),
    "schmied": dict(stoff="#8a3a2a", hose="#4a3a30", akzent="#5a4030", haar=("#c2410c", "#7f1d1d"), stil=("kurz", "pferd"), schuh="#2a2018",
                    hut=lambda b, w: None, geraet=lambda b, w: hammer(b), schuerze="#5a4030", bart="#8a3a10"),
    "gelehrte": dict(stoff="#6b5aa8", hose="#3a3060", akzent="#f2c14e", haar=("#7b8fc4", "#b79cf2"), stil=("bob", "seitenzopf"), schuh="#2a2030",
                     hut=lambda b, w: None, geraet=lambda b, w: buch(b), brille=True, bart=False),
    "jaeger": dict(stoff="#4a6a3a", hose="#5a4a30", akzent="#8b4a2b", haar=("#3b2a20", "#8b4a2b"), stil=("wuschel", "zopf"), schuh="#3a281c",
                   hut=lambda b, w: hut_breit(b, farbe("#6b4a2b"), "#3f7d5a", "#d8344a"), geraet=lambda b, w: bogen(b), kopf_hut=True, bart=False),
    "barde": dict(stoff="#2aa89a", hose="#7a2a6a", akzent="#f2c14e", haar=("#62e0c0", "#ff8fc7"), stil=("spitz", "zwilling"), schuh="#5a2a40",
                  hut=lambda b, w: barett(b, farbe("#2aa89a")), geraet=lambda b, w: laute(b), kopf_hut=True, bart=False),
    "heiler": dict(stoff="#e8efe0", hose="#8aa868", akzent="#3f8f2a", haar=("#6b4a2b", "#c97a3a"), stil=("kurz", "dutt"), schuh="#5a4030",
                   hut=lambda b, w: kopftuch(b, farbe("#e8efe0")) if w else None, geraet=lambda b, w: korb(b, "#7fc45a"), kopf_hut=True, bart=False),
    "forscher": dict(stoff="#c88a3a", hose="#5a4a30", akzent="#7a5230", haar=("#1a1a2a", "#8b4a2b"), stil=("kurz", "pferd"), schuh="#3a281c",
                     hut=lambda b, w: (hut_breit(b, farbe("#e0c890"), "#7a5230", None, krempe=8), schutzbrille(b)), geraet=lambda b, w: rucksack(b), kopf_hut=True, bart=False),
    "fischer": dict(stoff="#2a6a98", hose="#3a4a5a", akzent="#f2c14e", haar=("#d9c3a0", "#e8a85a"), stil=("kurz", "zopf"), schuh="#2a3a4a",
                    hut=lambda b, w: kappe(b, farbe("#f2c14e"), "#c9a227"), geraet=lambda b, w: angel(b), kopf_hut=True, bart="#d9c3a0"),
    "bauer": dict(stoff="#c8b88a", hose="#6b4a2b", akzent="#5f8f1a", haar=("#4a2a10", "#d89a4a"), stil=("wuschel", "zopf"), schuh="#3a281c",
                  hut=lambda b, w: hut_breit(b, farbe("#e9c46a"), "#c1440e", None, krempe=6), geraet=lambda b, w: forke(b), kopf_hut=True, bart=False),
    "adlige": dict(stoff="#2a5ac2", hose="#1c2f6a", akzent="#f2c14e", haar=("#3a2a30", "#ff9fc8"), stil=("kurz", "lang"), schuh="#1a1a2a",
                   hut=lambda b, w: diadem(b) if w else krone(b), geraet=lambda b, w: stab(b, "#f2c14e", spitze="#d8344a", hoehe=10), bart=False,
                   umhang="#8a1c3a", rock="#b02a7a"),
    "druide": dict(stoff="#3f7a52", hose="#5a4a30", akzent="#8a6a3a", haar=("#d8d8d0", "#6b3f26"), stil=("lang", "lang"), schuh="#4a3a28",
                   hut=lambda b, w: geweih(b), geraet=lambda b, w: stab(b, "#6b4a2b", spitze="#6bbf5a", hoehe=7), bart="#d8d8d0", kopf_hut=False),
    "laternentraeger": dict(stoff="#4a3a6a", hose="#2a2040", akzent="#ffe27a", haar=("#3a3a4a", "#c8c8e0"), stil=("kurz", "bob"), schuh="#1a1420",
                            hut=lambda b, w: kappe(b, farbe("#2a2040"), None), geraet=lambda b, w: laterne(b), kopf_hut=True, bart=False),
    "baecker": dict(stoff="#f4f1ea", hose="#6b5a4a", akzent="#c97a3a", haar=("#4a2a1a", "#d8884a"), stil=("kurz", "dutt"), schuh="#3a281c",
                    hut=lambda b, w: kochmuetze(b), geraet=lambda b, w: brot(b), schuerze="#c9b898", kopf_hut=True, bart=False),
}
# Frauen bekommen zusätzlich einen eigenen Hauptfarbton für das Gewand, damit sie sich auch farblich abheben
KLEID_W = {"waechter": "#6a7aa8", "haendler": "#d8884a", "schmied": "#a84a3a", "gelehrte": "#8a6ac8", "jaeger": "#5a8a4a", "barde": "#e04a9a",
           "heiler": "#f2f6ec", "forscher": "#d89a4a", "fischer": "#3a8ac0", "bauer": "#d8a85a", "adlige": "#b02a7a", "druide": "#4f9a62",
           "laternentraeger": "#6a4a98", "baecker": "#f8f4ee"}
HAUT_BERUF = {b: HAUT[i % 5] for i, b in enumerate(BERUFE)}


def figur(beruf, w, nr, d=None):
    d = d or BERUFE[beruf]
    b = Blatt(**[dict(dy=0), dict(dy=1), dict(dy=0), dict(dy=0, blinzeln=True)][nr - 1])
    if d.get("haut"):
        haut = farbe(d["haut"])
    else:
        haut = farbe(HAUT_BERUF[beruf] if not w else HAUT[(list(BERUFE).index(beruf) + 2) % 5])
    stoff = farbe(d.get("kleid") or KLEID_W[beruf] if w else d["stoff"])
    hose, schuh, akz = farbe(d["hose"]), d["schuh"], farbe(d["akzent"])
    haarc = farbe(d["haar"][1 if w else 0])
    stil = d["stil"][1 if w else 0]
    hut = d.get("kopf_hut", False)
    haar_hinten(b, stil, haarc)
    if w:
        rock(b, farbe(d["rock"]) if d.get("rock") else (stoff if beruf not in ("schmied", "jaeger", "waechter", "forscher") else hose), akz, farbe(schuh))
        rumpf_w(b, stoff, haut, guertel=akz)
    else:
        beine_m(b, hose, farbe(schuh))
        rumpf_m(b, stoff, haut)
        b.rect(10, 25, 21, 25, akz)                                       # Gürtel
        b.rect(15, 25, 16, 25, farbe("#e8c54a"))
    if d.get("schuerze"):
        schuerze(b, farbe(d["schuerze"]), w)
    if d.get("umhang"):
        umhang(b, d["umhang"])
    kopf(b, haut, w, brauen="#3b2a20")
    if d.get("bart") and not w:
        bart(b, d["bart"], kurz=beruf == "fischer")
    haar_vorn(b, stil, haarc, hut=hut)
    if d.get("brille"):
        brille(b)
    d["hut"](b, w)
    d["geraet"](b, w)
    return b.bild()


# ── Hüter: jede und jeder mit eigener Gestalt, nichts davon teilen sich zwei Gebiete ──

def laubkranz(b, c="#4fa84a", beeren="#d8344a"):
    for x in range(10, 22, 2):
        b.px(x, 5, farbe(c)); b.px(x + 1, 4, farbe(c)); b.px(x, 4, dunkler(farbe(c), 0.8))
    b.px(13, 4, farbe(beeren)); b.px(18, 4, farbe(beeren))


def blumenkranz(b):
    for i, x in enumerate(range(10, 22, 2)):
        b.px(x, 5, farbe("#5aa04a")); b.px(x + 1, 4, farbe(("#ffffff", "#ffb0d0", "#e8d8ff")[i % 3])); b.px(x, 4, farbe("#ffe066"))


def spitzhut(b, c="#8a7a4a"):
    b.zeilen(0, [(15, 16), (14, 17), (13, 18), (12, 19), (11, 20)], farbe(c))
    b.rect(8, 5, 23, 6, farbe(c)); b.rect(8, 6, 23, 6, dunkler(farbe(c), 0.78))
    for x in (13, 17, 20):
        b.px(x, 3, dunkler(farbe(c), 0.85))


def dreizack(b):
    stab(b, "#6b8aa0", hoehe=8)
    b.rect(23, 4, 23, 7, farbe("#c7d8e8")); b.rect(25, 4, 25, 7, farbe("#c7d8e8")); b.rect(24, 3, 24, 7, farbe("#c7d8e8"))
    b.px(23, 3, farbe("#c7d8e8")); b.px(25, 3, farbe("#c7d8e8"))


def hacke(b):
    b.rect(24, 12, 24, 27, farbe("#6b4a2b"))
    b.rect(21, 10, 27, 11, farbe("#9aa4b8")); b.rect(21, 11, 21, 13, farbe("#9aa4b8")); b.rect(27, 11, 27, 13, farbe("#9aa4b8"))
    b.rect(21, 10, 27, 10, farbe("#d8e0f0"))


def grubenlampe(b):
    b.zeilen(3, [(12, 19), (11, 20), (10, 21), (10, 21)], farbe("#6a6f80"))
    b.rect(10, 6, 21, 6, farbe("#4a4f60"))
    b.rect(14, 2, 17, 4, farbe("#ffd23f")); b.px(15, 3, farbe("#fff6c0")); b.rect(14, 5, 17, 5, farbe("#8a6a20"))


def kristallstab(b):
    stab(b, "#8aa0c0", hoehe=11)
    b.rect(23, 5, 25, 10, farbe("#9fe8ff")); b.rect(24, 3, 24, 4, farbe("#d8f6ff")); b.rect(23, 5, 23, 10, farbe("#6ac0e0"))
    b.px(24, 6, farbe("#ffffff"))


def grabstab(b):
    stab(b, "#5a5a60", hoehe=8)
    b.rect(23, 4, 25, 7, farbe("#e8e4d4")); b.px(23, 5, farbe("#2a2a30")); b.px(25, 5, farbe("#2a2a30")); b.rect(24, 7, 24, 7, farbe("#2a2a30"))
    b.rect(25, 9, 26, 12, farbe("#7fe8a0"))


def sternenstab(b):
    stab(b, "#c8b8e8", hoehe=9)
    for x, y in ((24, 3), (23, 4), (25, 4), (24, 5), (22, 6), (26, 6)):
        b.px(x, y, farbe("#fff6a0"))
    b.px(24, 4, farbe("#ffffff"))


def pelzkragen(b, c="#f4f6fa"):
    b.rect(10, 18, 21, 19, farbe(c)); b.rect(11, 20, 20, 20, dunkler(farbe(c), 0.9))
    for x in range(10, 22, 2):
        b.px(x, 21, farbe(c))


def reif_krone(b):
    g = farbe("#c8e0f0")
    b.rect(11, 4, 20, 5, g)
    for x in (12, 15, 18):
        b.px(x, 3, heller(g, 0.5)); b.px(x, 2, farbe("#ffffff"))


def spaeher_kapuze(b):
    kapuze(b, farbe("#2a2a3a"), innen="#101018")
    b.rect(12, 9, 19, 9, farbe("#6b4a8a"))


HUETER = {
    "village": dict(name="Barnabas", w=False, stoff="#6a8a4a", hose="#5a4a30", akzent="#8b6a3a", haar=("#b8b8b0", ""), stil=("wuschel", ""), schuh="#3a281c",
                    hut=lambda b, w: hut_breit(b, farbe("#8a6a3a"), "#5f8f1a", "#e9c46a", krempe=7), geraet=lambda b, w: forke(b), kopf_hut=True, bart="#b8b8b0", umhang="#4a6a38", haut="#d9a066"),
    "forest": dict(name="Ylva", w=True, stoff="#4a7a48", kleid="#4a7a48", hose="#3a5a38", akzent="#d8a040", haar=("", "#8a4a26"), stil=("", "lang"), schuh="#3a281c",
                   hut=lambda b, w: laubkranz(b), geraet=lambda b, w: stab(b, "#6b4a2b", spitze="#6bbf5a", hoehe=7), haut="#f2cdb0"),
    "mythic_forest": dict(name="Morwen", w=True, kleid="#e8e0f8", stoff="#e8e0f8", hose="#c8b8e8", akzent="#ffb0d0", haar=("", "#f4f0ff"), stil=("", "lang"), schuh="#8a7aa8",
                          hut=lambda b, w: blumenkranz(b), geraet=lambda b, w: sternenstab(b), haut="#f6dcc8"),
    "dark_forest": dict(name="Rurik", w=False, stoff="#2a2a44", hose="#1a1a2c", akzent="#d8a040", haar=("#555566", ""), stil=("kurz", ""), schuh="#14141c",
                        hut=lambda b, w: spaeher_kapuze(b), geraet=lambda b, w: laterne(b), kopf_hut=True, bart=False, umhang="#3a2a5a", haut="#c8a888"),
    "castle": dict(name="Mechthild", w=True, kleid="#8a1c3a", stoff="#8a1c3a", hose="#5a1028", akzent="#f2c14e", haar=("", "#2a1a20"), stil=("", "lang"), schuh="#2a1018",
                   hut=lambda b, w: krone(b), geraet=lambda b, w: stab(b, "#f2c14e", spitze="#4de1ff", hoehe=9), umhang="#2a2a6a", rock="#8a1c3a", haut="#f6d5b8"),
    "graveyard": dict(name="Ansgar", w=False, stoff="#3a3a40", hose="#26262c", akzent="#7fe8a0", haar=("#d8d8d8", ""), stil=("glatze", ""), schuh="#14141a",
                      hut=lambda b, w: kapuze(b, farbe("#2a2a32"), "#10141a"), geraet=lambda b, w: grabstab(b), kopf_hut=True, bart=False, haut="#d8d8d0"),
    "waters": dict(name="Wilma", w=True, kleid="#2a8aa8", stoff="#2a8aa8", hose="#1c5a78", akzent="#f2e8a0", haar=("", "#f0d890"), stil=("", "zopf"), schuh="#1c4a5a",
                   hut=lambda b, w: (kappe(b, farbe("#e8f4f8"), None), b.px(15, 3, farbe("#ff9fc8")), b.px(16, 3, farbe("#ff9fc8"))), geraet=lambda b, w: dreizack(b), kopf_hut=True, haut="#f2cdb0"),
    "moor": dict(name="Fokko", w=False, stoff="#5a6a3a", hose="#4a4a30", akzent="#c8a040", haar=("#8a8a70", ""), stil=("wuschel", ""), schuh="#2e2a18",
                 hut=lambda b, w: spitzhut(b), geraet=lambda b, w: (stab(b, "#5a4a2a", hoehe=9), b.rect(23, 5, 25, 8, farbe("#9fe8c0")), b.px(24, 6, farbe("#ffffff"))), kopf_hut=True,
                 bart="#8a8a70", umhang="#3a4a28", haut="#c89a70"),
    "caves": dict(name="Skadi", w=True, kleid="#5a6a8a", stoff="#5a6a8a", hose="#3a4358", akzent="#ffd23f", haar=("", "#2a2a3a"), stil=("", "zopf"), schuh="#2a2018",
                  hut=lambda b, w: grubenlampe(b), geraet=lambda b, w: hacke(b), kopf_hut=True, schuerze="#8a6a3a", haut="#d9a066"),
    "mountains": dict(name="Alma", w=True, kleid="#dce8f6", stoff="#dce8f6", hose="#aac0dc", akzent="#6ac0e0", haar=("", "#e8e8f0"), stil=("", "bob"), schuh="#5a6a88",
                      hut=lambda b, w: reif_krone(b), geraet=lambda b, w: kristallstab(b), umhang="#4a6a9a", haut="#f6e0d0"),
    # Unterwelt (Stufe 5): Schattenfürstin Nyx, Kleid aus Nacht, Krone aus Knochengold, Stab mit Seelenflamme
    "underworld": dict(name="Nyx", w=True, kleid="#2a1838", stoff="#2a1838", hose="#1a0e24", akzent="#ff7a3a", haar=("", "#e8e0f0"), stil=("", "lang"), schuh="#120a18",
                       hut=lambda b, w: krone(b, "#c8b890"), geraet=lambda b, w: stab(b, "#3a2a3a", spitze="#ff7a3a", hoehe=9), umhang="#5a1a2a", rock="#2a1838", haut="#d8ccd8"),
}


def main():
    namen = [f"{r}_{g}" for r in BERUFE for g in ("m", "w")]
    if "--vorschau" in sys.argv:
        ziel = sys.argv[sys.argv.index("--vorschau") + 1]
        s = 6
        spalten = 14
        bogen = Image.new("RGBA", (spalten * N * s, 2 * N * s), (86, 120, 74, 255))
        for i, r in enumerate(BERUFE):
            for j, g in enumerate(("m", "w")):
                bogen.alpha_composite(figur(r, g == "w", 1).resize((N * s, N * s), Image.NEAREST), (i * N * s, j * N * s))
        hz = Image.new("RGBA", (len(HUETER) * N * s, N * s), (86, 120, 74, 255))
        for i, (reg, d) in enumerate(HUETER.items()):
            hz.alpha_composite(figur("waechter", d["w"], 1, d=d).resize((N * s, N * s), Image.NEAREST), (i * N * s, 0))
        bogen.save(ziel); hz.save(ziel.replace(".png", "_hueter.png"))
        return
    ZIEL.mkdir(parents=True, exist_ok=True)
    for reg, d in HUETER.items():
        for nr in range(1, 5):
            figur("waechter", d["w"], nr, d=d).save(ZIEL / f"bes_hueter_{reg}_idle_{nr}.png")
    for r in BERUFE:
        for g in ("m", "w"):
            for nr in range(1, 5):
                figur(r, g == "w", nr).save(ZIEL / f"bes_{r}_{g}_idle_{nr}.png")
    mf = ZIEL / "manifest.json"
    m = json.loads(mf.read_text(encoding="utf-8"))
    for n in namen:
        if f"bes_{n}" not in m["characters"]:
            m["characters"].append(f"bes_{n}")
    for reg in HUETER:
        if f"bes_hueter_{reg}" not in m["characters"]:
            m["characters"].append(f"bes_hueter_{reg}")
    mf.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(namen) * 4} Bilder nach {ZIEL}")


if __name__ == "__main__":
    main()
