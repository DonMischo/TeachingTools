"""Themen des Bestiariums: 8-Bit-Chiptune (Pulswellen, Dreieck, Rauschen), ohne Orgel, Glocken und Kirchentöne-Schema.

Je Gegend ein Tag- und ein Nacht-Stück (Schleife), dazu Verlies, Duell, Hüter-Duell und zwei kurze Stinger
(Sieg, Niederlage). Alles wird hier in Python synthetisiert; kein REAPER nötig.

Ausgabe: scripts/bestiarium/musik/themen/<name>.ogg. Schleifen sind nahtlos (alles läuft im Kreis),
Stinger laufen einmal durch. Alle Stücke haben dieselbe mittlere Lautstärke, damit sie im Spiel gleich laut klingen.

Aufruf (aus dem TeachingTools-Ordner):
    uv run --with numpy --with soundfile python scripts/bestiarium/musik/themen.py            # alle
    uv run --with numpy --with soundfile python scripts/bestiarium/musik/themen.py village_nacht  # eines
"""
import sys
import zlib
from pathlib import Path

import numpy as np

SR = 32000  # Abtastrate: reicht für Chiptune und hält die Dateien klein

MODI = {
    "dur_pent": [0, 2, 4, 7, 9],
    "moll_pent": [0, 3, 5, 7, 10],
    "ionisch": [0, 2, 4, 5, 7, 9, 11],
    "mixo": [0, 2, 4, 5, 7, 9, 10],
    "dorisch": [0, 2, 3, 5, 7, 9, 10],
    "aeolisch": [0, 2, 3, 5, 7, 8, 10],
    "phrygisch": [0, 1, 3, 5, 7, 8, 10],
    "harmonisch": [0, 2, 3, 5, 7, 8, 11],
    "lydisch": [0, 2, 4, 6, 7, 9, 11],
}
TON = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    """»A4«, »Bb3«, »F#5« → MIDI-Nummer (A4 = 69)"""
    n, rest = TON[name[0]], name[1:]
    if rest[0] in "#b":
        n += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + n


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def gradton(stufe, grund, modus):
    """Tonleiterstufe (0 = Grundton, auch negativ oder darüber) → MIDI-Nummer"""
    okt, i = divmod(stufe, len(modus))
    return grund + 12 * okt + modus[i]


# ── Klangerzeuger ─────────────────────────────────────────────────────────────

def ausklang(n):
    """Die letzten 8 ms werden weich ausgeblendet, damit nichts knackt."""
    m = np.ones(n)
    r = min(n, int(0.008 * SR))
    m[n - r:] = np.linspace(1, 0, r)
    return m


def ton_signal(form, f, n, vol, abkling, t_anschlag=0.004):
    """form: 'puls12' / 'puls25' / 'puls50' (Pulswelle mit Tastverhältnis) oder 'dreieck'."""
    t = np.arange(n) / SR
    ph = (f * t) % 1.0
    if form.startswith("puls"):
        w = np.where(ph < int(form[4:]) / 100.0, 1.0, -1.0)
    else:
        w = 4 * np.abs(ph - 0.5) - 1.0
    return vol * w * np.exp(-abkling * t) * np.minimum(1.0, t / t_anschlag) * ausklang(n)


def kick(v):
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    f = 45 + 120 * np.exp(-t * 28)
    ph = np.cumsum(f) / SR
    tri = 4 * np.abs((ph % 1.0) - 0.5) - 1
    return v * tri * np.exp(-t * 14)


def snare(v, rng):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    rauschen = rng.uniform(-1, 1, n)
    ton = np.where((190 * t) % 1.0 < 0.5, 1.0, -1.0)
    return v * (0.8 * rauschen * np.exp(-t * 24) + 0.25 * ton * np.exp(-t * 36))


def hat(v, rng, offen=False):
    n = int((0.16 if offen else 0.04) * SR)
    t = np.arange(n) / SR
    r = np.diff(rng.uniform(-1, 1, n), prepend=0.0)   # Hochpass: klingt metallischer
    return v * 0.6 * r * np.exp(-t * (14 if offen else 90))


# ── Spur: Töne auf eine Zeitleiste legen (läuft im Kreis, wenn sie eine Schleife ist) ──

class Puffer:
    def __init__(self, sekunden, rund=True):
        self.n = int(round(sekunden * SR))
        self.rund = rund
        self.b = np.zeros(self.n)

    def setze(self, sek, sig):
        s = int(round(sek * SR))
        m = len(sig)
        if self.rund:
            idx = (s + np.arange(m)) % self.n   # Indizes sind eindeutig, solange ein Ton kürzer als die Schleife ist
            self.b[idx] += sig
        else:
            k = min(m, self.n - s)
            if k > 0 and s >= 0:
                self.b[s:s + k] += sig[:k]


def note(p, sek, dauer, f, form, vol, abkling=3.0):
    n = max(2, int(dauer * SR))
    p.setze(sek, ton_signal(form, f, n, vol, abkling))


def echo(x, sek, gain):
    """Kreis-Echo: vier abnehmende Wiederholungen (bleibt nahtlos)"""
    d = int(round(sek * SR))
    y = x.copy()
    for k in range(1, 5):
        y += (gain ** k) * np.roll(x, k * d)
    return y


def masterisieren(x, ziel=0.16):
    """Alle Stücke auf gleiche mittlere Lautstärke, dann sanft begrenzen."""
    r = np.sqrt(np.mean(x ** 2)) + 1e-9
    x = x * (ziel / r)
    return np.tanh(1.4 * x) * 0.9


# ── Spuren ────────────────────────────────────────────────────────────────────

BASS = {   # (Schlag, Dauer in Schlägen, Stufe zur Akkordwurzel, Oktave hoch)
    "walk": [(0, 1, 0, 0), (1, 1, 2, 0), (2, 1, 4, 0), (3, 1, 6, 0)],
    "achtel": [(k * 0.5, 0.42, 0, k % 2) for k in range(8)],
    "offbeat": [(0.5, 0.4, 0, 0), (1.5, 0.4, 0, 1), (2.5, 0.4, 0, 0), (3.5, 0.4, 4, 0)],
    "sechzehntel": [(k * 0.25, 0.2, [0, 0, 4, 0][k % 4], k % 2) for k in range(16)],
    "bordun": [(0, 4, 0, 0)],
}


def bass(p, s, grund, modus, cds, beat):
    muster = BASS[s["bass"]]
    vol = s.get("bass_vol", 0.3)
    ab = 0.5 if s["bass"] == "bordun" else 1.4
    for bar, cd in enumerate(cds):
        for b, d, st, okt in muster:
            f = hz(gradton(cd + st, grund - 12, modus) + 12 * okt)
            note(p, (bar * 4 + b) * beat, d * beat * 0.92, f, "dreieck", vol, ab)


DRUM = {   # Schritte in Sechzehnteln je Takt (0 … 15)
    "pop": {"kick": [0, 10], "snare": [4, 12], "hat": list(range(0, 16, 2))},
    "sanft": {"kick": [0, 8], "snare": [12], "hat": [6, 14], "hatleise": [2, 10]},
    "marsch": {"kick": [0, 8], "snare": [4, 12, 14, 15], "hat": []},
    "kampf": {"kick": [0, 2, 8, 10], "snare": [4, 12], "hat": list(range(0, 16, 2)), "hatleise": list(range(1, 16, 2))},
}


def drums(p, s, rng, cds, beat):
    muster = DRUM[s["drums"]]
    dv = s.get("drum_vol", 0.8)
    for bar in range(len(cds)):
        for schritt in muster["kick"]:
            p.setze((bar * 4 + schritt / 4) * beat, kick(0.55 * dv))
        for schritt in muster["snare"]:
            p.setze((bar * 4 + schritt / 4) * beat, snare(0.35 * dv, rng))
        for schritt in muster["hat"]:
            p.setze((bar * 4 + schritt / 4) * beat, hat(0.25 * dv, rng, offen=(schritt % 4 == 2)))
        for schritt in muster.get("hatleise", []):
            p.setze((bar * 4 + schritt / 4) * beat, hat(0.12 * dv, rng))


RHYTHMEN = {   # (Schlag im Takt, Dauer in Schlägen); Lücken sind Pausen
    "sparsam": [
        [(0, 2), (2, 2)],
        [(0, 1), (1.5, 0.5), (2, 2)],
        [(0, 3), (3, 1)],
        [(0.5, 1.5), (2, 1), (3, 1)],
    ],
    "normal": [
        [(0, 1), (1, 0.5), (1.5, 0.5), (2, 1), (3, 1)],
        [(0, 0.5), (0.5, 0.5), (1, 1), (2, 1.5), (3.5, 0.5)],
        [(0, 1.5), (1.5, 0.5), (2, 1), (3, 1)],
        [(0, 1), (1, 1), (2, 0.5), (2.5, 0.5), (3, 1)],
    ],
    "dicht": [
        [(k * 0.5, 0.5) for k in range(8)],
        [(0, 0.5), (0.5, 0.5), (1, 1), (2, 0.5), (2.5, 0.5), (3, 1)],
        [(0, 0.75), (0.75, 0.25), (1, 0.5), (1.5, 0.5), (2, 1), (3, 1)],
    ],
}


def lead(p, s, rng, grund, modus, cds, beat):
    form = s.get("lead", "puls25")
    vol = s.get("lead_vol", 0.18)
    vorlagen = RHYTHMEN[s.get("dichte", "normal")]
    tief, hoch = -1, len(modus) + len(modus) // 2   # rund eineinhalb Oktaven über dem Grundton
    pos = cds[0] + 2
    tpl = vorlagen[0]
    for bar, cd in enumerate(cds):
        if bar % 2 == 0:   # je zwei Takte ein neues Motiv: wiedererkennbar, nicht starr
            tpl = vorlagen[int(rng.integers(len(vorlagen)))]
        letzter = max(b for b, _ in tpl)
        for b0, dau in tpl:
            if not b0 % 1 == 0 and rng.random() < 0.12:
                continue   # gelegentliche Pause auf schwachen Schlägen
            t = (bar * 4 + b0) * beat
            if bar % 4 == 3 and b0 == letzter:   # Phrasenende: auf den Akkord
                pos = min((cd + len(modus) * o for o in (-1, 0, 1, 2)), key=lambda c: abs(c - pos))
            elif b0 % 1 == 0:                     # starker Schlag: Akkordton, möglichst nah dran
                kand = [c + len(modus) * o for c in (cd, cd + 2, cd + 4) for o in (-1, 0, 1)]
                kand = [c for c in kand if tief <= c <= hoch] or [cd]
                kand.sort(key=lambda c: abs(c - pos) + rng.random() * 1.5)
                pos = kand[0]
            else:                                 # schwacher Schlag: kleiner Schritt
                pos = min(hoch, max(tief, pos + int(rng.choice([-2, -1, -1, 1, 1, 2]))))
            note(p, t, dau * beat * 0.9, hz(gradton(pos, grund, modus)), form, vol, abkling=2.2)


def arp(p, s, rng, grund, modus, cds, beat):
    a = s["arp"]
    schritt, vol = a["schritt"], a["vol"]
    form, reihe = a.get("form", "puls12"), a.get("reihe", "auf")
    n = int(round(4 / schritt))
    for bar, cd in enumerate(cds):
        akk = [cd, cd + 2, cd + 4, cd + len(modus)]
        folge = akk + akk[-2:0:-1] if reihe == "auf_ab" else akk
        for k in range(n):
            st = int(rng.choice(akk)) if reihe == "zufall" else folge[k % len(folge)]
            t = (bar * 4 + k * schritt) * beat
            note(p, t, schritt * beat * 0.8, hz(gradton(st, grund, modus)), form, vol, abkling=7.0)


def pad(p, s, grund, modus, cds, beat):
    vol = s["pad"]
    for bar, cd in enumerate(cds):
        for st in (cd, cd + 2, cd + 4):
            note(p, bar * 4 * beat, 4 * beat * 0.99, hz(gradton(st, grund - 12, modus)), "dreieck", vol, abkling=0.15)


def drone(p, s, grund, modus, cds, beat):
    for bar, cd in enumerate(cds):
        note(p, bar * 4 * beat, 4 * beat * 0.99, hz(gradton(cd, grund - 24, modus)), "dreieck", s.get("drone_vol", 0.28), abkling=0.2)


def tropf(p, s, rng, grund, modus, cds, beat):
    """Tropfen und Zirpen: zwei kurze hohe Pulse je Takt"""
    vol = s.get("tropf_vol", 0.06)
    for bar, cd in enumerate(cds):
        for _ in range(2):
            schlag = float(rng.integers(0, 16)) / 4
            st = cd + int(rng.choice([0, 2, 4]))
            note(p, (bar * 4 + schlag) * beat, 0.25 * beat, hz(gradton(st, grund + 12, modus)), "puls12", vol, abkling=12.0)


def rendere(s):
    rng = np.random.default_rng(zlib.crc32(s["name"].encode()))
    beat = 60.0 / s["bpm"]
    takte = s["takte"]
    p = Puffer(takte * 4 * beat)
    grund = midi(s["grund"])
    modus = MODI[s["modus"]]
    folge = [d - 1 for d in s["folge"]]
    cds = [folge[t % len(folge)] for t in range(takte)]

    if s.get("bass"):
        bass(p, s, grund, modus, cds, beat)
    if s.get("drums"):
        drums(p, s, rng, cds, beat)
    if s.get("pad"):
        pad(p, s, grund, modus, cds, beat)
    if s.get("drone"):
        drone(p, s, grund, modus, cds, beat)
    if s.get("tropf"):
        tropf(p, s, rng, grund, modus, cds, beat)
    lead(p, s, rng, grund, modus, cds, beat)
    if s.get("arp"):
        arp(p, s, rng, grund, modus, cds, beat)

    x = p.b
    if s.get("echo"):
        x = echo(x, *s["echo"])
    # Schleifennaht: 5 ms ein- und ausblenden, damit die Stelle, an der es von vorn beginnt, nicht knackt
    r = int(0.005 * SR)
    fade = np.ones(len(x))
    fade[:r] = np.linspace(0, 1, r)
    fade[-r:] = np.linspace(1, 0, r)
    return masterisieren(x * fade)


# ── Stücke ────────────────────────────────────────────────────────────────────
# Jede Gegend: Tag (hell, Dur oder Mixolydisch, mehr Schlagzeug) und Nacht (langsamer, Moll/Phrygisch, Flächen, Echo).
# folge: Akkorde je Takt als Tonleiterstufen (1 = Grundton), vier Takte, wiederholt sich.

def _stueck(name, bpm, modus, folge, **kw):
    d = dict(name=name, bpm=bpm, grund=kw.pop("grund", "D4"), modus=modus, folge=folge, takte=16)
    d.update(kw)
    return d


STUECKE = {
    # Aldermark, die Hauptstadt
    "aldermark_tag": _stueck("aldermark_tag", 112, "ionisch", [1, 6, 4, 5], grund="D4",
                             bass="offbeat", bass_vol=0.3, drums="pop", drum_vol=0.75,
                             lead="puls25", dichte="normal", lead_vol=0.17,
                             arp=dict(schritt=0.5, vol=0.07)),
    "aldermark_nacht": _stueck("aldermark_nacht", 84, "aeolisch", [1, 6, 3, 7], grund="D4",
                               bass="achtel", bass_vol=0.22, drums="sanft", drum_vol=0.6,
                               lead="puls12", dichte="sparsam", lead_vol=0.14,
                               arp=dict(schritt=0.5, vol=0.05), pad=0.06, echo=(0.357, 0.3)),

    # Dorf
    "village_tag": _stueck("village_tag", 120, "ionisch", [1, 4, 5, 4], grund="G4",
                           bass="walk", bass_vol=0.3, drums="sanft", drum_vol=0.7,
                           lead="puls50", dichte="normal", lead_vol=0.17,
                           arp=dict(schritt=0.5, vol=0.06)),
    "village_nacht": _stueck("village_nacht", 80, "dorisch", [1, 4, 1, 5], grund="G4",
                             bass="bordun", bass_vol=0.2, lead="puls12", dichte="sparsam", lead_vol=0.13,
                             pad=0.07, echo=(0.75, 0.25)),

    # Wald
    "forest_tag": _stueck("forest_tag", 108, "dur_pent", [1, 6, 4, 5], grund="F4",
                          bass="walk", bass_vol=0.28, drums="sanft", drum_vol=0.6,
                          lead="puls25", dichte="normal", lead_vol=0.16,
                          arp=dict(schritt=0.25, vol=0.045, reihe="zufall")),
    "forest_nacht": _stueck("forest_nacht", 76, "moll_pent", [1, 4, 1, 5], grund="F4",
                            bass="achtel", bass_vol=0.2, lead="puls12", dichte="sparsam", lead_vol=0.13,
                            pad=0.05, tropf=True, tropf_vol=0.05, echo=(0.5, 0.3)),

    # Zauberwald
    "mythic_forest_tag": _stueck("mythic_forest_tag", 100, "lydisch", [1, 2, 1, 6], grund="A4",
                                 bass="offbeat", bass_vol=0.24, drums="sanft", drum_vol=0.5,
                                 lead="puls25", dichte="normal", lead_vol=0.16,
                                 arp=dict(schritt=0.25, vol=0.05), echo=(0.6, 0.25)),
    "mythic_forest_nacht": _stueck("mythic_forest_nacht", 70, "dorisch", [1, 4, 7, 1], grund="A4",
                                   bass="bordun", bass_vol=0.2, lead="puls12", dichte="sparsam", lead_vol=0.13,
                                   pad=0.07, echo=(0.5, 0.35)),

    # Finsterwald: auch am Tag düster
    "dark_forest_tag": _stueck("dark_forest_tag", 96, "phrygisch", [1, 2, 1, 2], grund="E4",
                               bass="achtel", bass_vol=0.22, lead="puls12", dichte="sparsam", lead_vol=0.13,
                               tropf=True, tropf_vol=0.07, echo=(0.5, 0.3)),
    "dark_forest_nacht": _stueck("dark_forest_nacht", 66, "phrygisch", [1, 2, 1, 2], grund="E4",
                                 bass="bordun", bass_vol=0.28, drone=True, lead="puls12", dichte="sparsam",
                                 lead_vol=0.13, pad=0.06, tropf=True, tropf_vol=0.07, echo=(0.75, 0.4)),

    # Burg
    "castle_tag": _stueck("castle_tag", 128, "harmonisch", [1, 6, 3, 7], grund="A4",
                          bass="achtel", bass_vol=0.28, drums="marsch", drum_vol=0.7,
                          lead="puls12", dichte="normal", lead_vol=0.16,
                          arp=dict(schritt=0.25, vol=0.05, reihe="auf_ab")),
    "castle_nacht": _stueck("castle_nacht", 84, "harmonisch", [1, 4, 6, 5], grund="A4",
                            bass="walk", bass_vol=0.22, lead="puls50", dichte="sparsam", lead_vol=0.14,
                            pad=0.07, echo=(0.714, 0.3)),

    # Friedhof
    "graveyard_tag": _stueck("graveyard_tag", 88, "dorisch", [1, 4, 1, 6], grund="D4",
                             bass="bordun", bass_vol=0.2, lead="dreieck", dichte="sparsam", lead_vol=0.14,
                             pad=0.07, echo=(0.6, 0.3)),
    "graveyard_nacht": _stueck("graveyard_nacht", 60, "aeolisch", [1, 7, 6, 7], grund="D4",
                               bass="bordun", bass_vol=0.22, drone=True, lead="dreieck", dichte="sparsam",
                               lead_vol=0.14, pad=0.07, tropf=True, tropf_vol=0.05, echo=(0.75, 0.45)),

    # Gewässer
    "waters_tag": _stueck("waters_tag", 108, "dur_pent", [1, 4, 1, 5], grund="C4",
                          bass="achtel", bass_vol=0.25, drums="sanft", drum_vol=0.6,
                          lead="puls50", dichte="normal", lead_vol=0.16,
                          arp=dict(schritt=0.25, vol=0.045, reihe="auf_ab")),
    "waters_nacht": _stueck("waters_nacht", 78, "moll_pent", [1, 4, 6, 1], grund="C4",
                            bass="achtel", bass_vol=0.18, lead="dreieck", dichte="sparsam", lead_vol=0.14,
                            arp=dict(schritt=0.5, vol=0.05), echo=(0.5, 0.3)),

    # Moor
    "moor_tag": _stueck("moor_tag", 96, "dorisch", [1, 7, 4, 1], grund="C4",
                        bass="walk", bass_vol=0.25, drums="sanft", drum_vol=0.5,
                        lead="puls12", dichte="sparsam", lead_vol=0.14,
                        pad=0.06, tropf=True, tropf_vol=0.05, echo=(0.5, 0.3)),
    "moor_nacht": _stueck("moor_nacht", 68, "phrygisch", [1, 2, 1, 7], grund="C4",
                          bass="bordun", bass_vol=0.28, drone=True, lead="dreieck", dichte="sparsam",
                          lead_vol=0.13, pad=0.08, tropf=True, tropf_vol=0.05, echo=(0.75, 0.4)),

    # Gebirge
    "mountains_tag": _stueck("mountains_tag", 104, "mixo", [1, 7, 4, 1], grund="E4",
                             bass="offbeat", bass_vol=0.27, drums="pop", drum_vol=0.7,
                             lead="puls25", dichte="normal", lead_vol=0.17,
                             arp=dict(schritt=0.25, vol=0.05)),
    "mountains_nacht": _stueck("mountains_nacht", 72, "aeolisch", [1, 6, 7, 1], grund="E4",
                               bass="bordun", bass_vol=0.22, drone=True, lead="dreieck", dichte="sparsam",
                               lead_vol=0.14, pad=0.08, echo=(0.5, 0.35)),

    # Verlies (Höhlen, Ruinen, Grotten): kein Tag, kein Wetter
    "verlies": _stueck("verlies", 84, "aeolisch", [1, 1, 6, 7], grund="D4",
                       bass="bordun", bass_vol=0.3, drone=True, drone_vol=0.25, tropf=True, tropf_vol=0.06,
                       lead="puls12", dichte="sparsam", lead_vol=0.14, pad=0.06, echo=(0.357, 0.45)),

    # Kämpfe
    "duell": _stueck("duell", 150, "harmonisch", [1, 6, 3, 7], grund="A4",
                     bass="sechzehntel", bass_vol=0.24, drums="kampf", drum_vol=0.8,
                     lead="puls25", dichte="dicht", lead_vol=0.17,
                     arp=dict(schritt=0.25, vol=0.05, reihe="auf_ab")),
    "huetersduell": _stueck("huetersduell", 170, "phrygisch", [1, 2, 1, 7], grund="E4",
                            bass="sechzehntel", bass_vol=0.26, drums="kampf", drum_vol=0.85,
                            lead="puls50", dichte="dicht", lead_vol=0.18,
                            arp=dict(schritt=0.25, vol=0.05)),
}


def stinger(name):
    """Kurze Fanfare oder Abgesang, läuft einmal durch. Liste: (Schlag, Dauer, Stufe, Form, Lautstärke)"""
    if name == "sieg":
        beat, grund, modus = 60 / 126, midi("C4"), MODI["ionisch"]
        notes = [(0, .5, 0, "puls25", .17), (.5, .5, 2, "puls25", .17), (1, .5, 4, "puls25", .17), (1.5, .5, 2, "puls25", .17),
                 (2, 1, 4, "puls25", .17), (3, .5, 4, "puls25", .17), (3.5, .5, 5, "puls25", .17), (4, 1, 6, "puls25", .17),
                 (5, .5, 7, "puls50", .19), (5.5, .5, 6, "puls50", .19), (6, 1, 4, "puls50", .19),
                 (7, .5, 4, "puls50", .19), (7.5, .5, 2, "puls50", .19), (8, 3, 0, "puls50", .19)]
        akkord = [(8, 3, s, "dreieck", .09) for s in (0, 2, 4)]
        bassn = [(0, 2, 0, "dreieck", .3), (2, 2, 0, "dreieck", .3), (4, 2, 0, "dreieck", .3), (6, 2, 0, "dreieck", .3)]
        allen = notes + akkord + bassn
    else:
        beat, grund, modus = 60 / 84, midi("A4"), MODI["aeolisch"]
        allen = [(0, 1, 4, "dreieck", .15), (1, 1, 3, "dreieck", .15), (2, 1, 2, "dreieck", .15),
                 (3, 1, 1, "dreieck", .15), (4, 3, 0, "dreieck", .15), (7, 2, -2, "dreieck", .09)]
        allen += [(4, 3, -2, "dreieck", .08)]
    ende = max(b + d for b, d, *_ in allen) * beat + 0.5
    p = Puffer(ende, rund=False)
    for b, d, st, form, vol in allen:
        note(p, b * beat, d * beat * 0.9, hz(gradton(st, grund, modus)), form, vol, abkling=1.6 if form == "dreieck" else 2.4)
    return masterisieren(p.b)


STINGER = ["sieg", "niederlage"]


def speichere(name, x, ordner):
    """16-Bit-WAV über die Standardbibliothek (libsndfile stürzte auf diesem Rechner ab)."""
    import wave
    pfad = ordner / f"{name}.wav"
    daten = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(pfad), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(daten.tobytes())
    return pfad


def main():
    ordner = Path(__file__).resolve().parent / "themen"
    ordner.mkdir(exist_ok=True)
    wahl = sys.argv[1:] or list(STUECKE) + STINGER
    for name in wahl:
        if name in STUECKE:
            x = rendere(STUECKE[name])
        elif name in STINGER:
            x = stinger(name)
        else:
            sys.exit(f"Unbekanntes Stück: {name}")
        pfad = speichere(name, x, ordner)
        print(f"{name:22s} {len(x) / SR:6.1f} s  Spitze {np.max(np.abs(x)):.2f}  -> {pfad.name}")


if __name__ == "__main__":
    main()
