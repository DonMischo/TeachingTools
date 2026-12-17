"""Knall-Duell: die Spielregeln eines Duells, ohne Netz und ohne Uhr.

Zwei Figuren auf einem Raster (13 × 11): feste Mauern, Kisten, die sich
wegsprengen lassen, und Knaller, die nach kurzer Zeit in einem Kreuz zünden.
Wer in die Flammen gerät, verliert ein Herz. Power-ups gibt es nur über
Fragen: alle ``intervall`` Sekunden Spielzeit erscheint eine Frage bei beiden,
wer zuerst richtig antwortet, bekommt ein zufälliges Power-up.

Bewegung wie im klassischen Vorbild des Genres: Figuren gleiten stufenlos
(Koordinaten in Feldern, Feldmitte = ganze Zahl), laufen nur in Spuren und
rutschen an Ecken von selbst in die freie Spur (``bewege``). Die eigene Figur
rechnet das Gerät selbst vorweg (frontend/src/lib/knallduell/bewegung.ts,
dieselbe Regel) und meldet ihre Lage; der Server prüft sie (``position``:
Tempo-Budget, keine Mauer, kein fremder Knaller) und schickt bei Unsinn eine
Korrektur (``sprung``). Knaller und Treffer gelten für das Feld unter der
Figurmitte.

Zwei Uhren:
- ``t`` ist die **Spielzeit**. Sie steht, solange eine Frage offen ist (wenn
  ``pause`` an ist). Knaller, Flammen, Bewegung und die nächste Frage rechnen
  in Spielzeit — eine Frage friert das Feld also ein, ohne dass jemand
  hinterher von einem Knaller überrascht wird, der während der Frage
  weitergetickt hat.
- ``jetzt`` ist die echte Zeit (Sekunden, monoton) aus dem Aufrufer. Die
  Antwortzeit einer Frage und die Ergebnisanzeige laufen in echter Zeit.

Der Router (aktivitaeten/knallduell/router.py) ruft ``schritt(jetzt)`` etwa 20-mal je
Sekunde und schickt ``fuer(key, jetzt)`` an die Geräte. Zufall kommt aus
einem ``random.Random`` — in den Tests mit festem Startwert.
"""
from __future__ import annotations

import math
import random
from collections import deque
from dataclasses import dataclass, field
from typing import Callable

from .knallduell_fragen import richtige

BREITE, HOEHE = 13, 11
ZUENDZEIT = 2.4          # s Spielzeit bis ein Knaller zündet
FLAMMENZEIT = 0.55       # s, so lange brennt das Kreuz
SCHUTZZEIT = 2.5         # s unverwundbar nach einem Treffer
TEMPO_BASIS = 4.0        # Felder je Sekunde ohne Tempo-Power-up
TEMPO_PLUS = 0.6         # Felder je Sekunde mehr je Tempo-Stufe
BOT_LANGSAMER = 0.8      # der Bot geht etwas gemächlicher
BUDGET_MAX = 1.0         # so viele Felder darf ein Gerät »auf Vorrat« melden
ERGEBNISZEIT = 2.6       # s echte Zeit, so lange steht das Ergebnis einer Frage
MAX = {"knaller": 5, "feuer": 7, "tempo": 4}
EPS = 1e-6

RICHTUNGEN = {"o": (0, -1), "u": (0, 1), "l": (-1, 0), "r": (1, 0)}

# Power-up → (Name, Symbol). Spiegel in frontend/src/lib/knallduell/typen.ts.
POWERUPS = {
    "knaller": ("Ein Knaller mehr", "💣"),
    "feuer": ("Größere Reichweite", "🔥"),
    "tempo": ("Schneller laufen", "👟"),
    "schild": ("Schild gegen einen Treffer", "🛡️"),
    "herz": ("Ein Herz mehr", "❤️"),
}

STANDARD = {
    "intervall": 20,      # s Spielzeit zwischen zwei Fragen
    "antwortzeit": 15,    # s für eine Antwort
    "herzen": 3,
    "dauer": 240,         # s Spielzeit, dann entscheiden Herzen und Treffer
    "pause": True,        # Feld steht, solange eine Frage offen ist
    "kisten": 0.6,        # Anteil Kisten auf freien Feldern
    "bot": True,          # wer übrig bleibt, spielt gegen den Bot
    "auto": True,         # nach Spielende automatisch neue Gegner·in
}
GRENZEN = {
    "intervall": (8, 120), "antwortzeit": (5, 60), "herzen": (1, 9),
    "dauer": (60, 900), "kisten": (0.0, 0.85),
}


def einstellungen(roh: dict | None, alt: dict | None = None) -> dict:
    """Einstellungen der Lehrkraft prüfen; Unbekanntes fällt weg, Zahlen werden begrenzt."""
    out = dict(alt or STANDARD)
    for k, v in (roh or {}).items():
        if k not in STANDARD:
            continue
        if isinstance(STANDARD[k], bool):
            out[k] = bool(v)
        elif isinstance(v, (int, float)) and not isinstance(v, bool):
            lo, hi = GRENZEN[k]
            v = min(hi, max(lo, v))
            out[k] = int(v) if isinstance(STANDARD[k], int) else float(v)
    return out


def rund(v: float) -> int:
    """Feld unter einer Koordinate (0,5 rundet auf, anders als Pythons round)."""
    return math.floor(v + 0.5)


def ueberlappt(x: float, y: float, cx: int, cy: int) -> bool:
    return abs(x - cx) < 1 - EPS and abs(y - cy) < 1 - EPS


# blockiert(feld_x, feld_y, figur_x, figur_y) → darf die Figur dort nicht hinein?
Blockiert = Callable[[int, int, float, float], bool]


def _teilschritt(x: float, y: float, dx: int, dy: int, s: float, blockiert: Blockiert) -> tuple[float, float]:
    """Höchstens ``s`` Felder in eine Richtung. Spiegel: bewegung.ts, ``teilschritt``."""
    if dx:
        l, q, dl = x, y, dx
    else:
        l, q, dl = y, x, dy

    def frei(cl: int, cq: int) -> bool:
        return not (blockiert(cl, cq, x, y) if dx else blockiert(cq, cl, x, y))

    def zurueck(l2: float, q2: float) -> tuple[float, float]:
        return (l2, q2) if dx else (q2, l2)

    cq = rund(q)
    versatz = q - cq
    if abs(versatz) > EPS:
        # Quer nicht in der Spur: erst hineinrutschen — in die nähere, wenn dort
        # voraus frei ist, sonst in die andere (Ecken-Hilfe).
        cl = rund(l)
        ziel = None
        if frei(cl + dl, cq):
            ziel = cq
        else:
            andere = cq + (1 if versatz > 0 else -1)
            if frei(cl + dl, andere) and frei(cl, andere):
                ziel = andere
        if ziel is None:
            return x, y
        m = abs(ziel - q)
        if m >= s - EPS:
            return zurueck(l, q + (s if ziel > q else -s))
        # in der Spur angekommen: der Rest des Schritts geht geradeaus weiter
        x2, y2 = zurueck(l, float(ziel))
        return _teilschritt(x2, y2, dx, dy, s - m, blockiert)
    if dl > 0:
        naechste = math.floor(l + EPS) + 1
    else:
        naechste = math.ceil(l - EPS) - 1
    if not frei(naechste, cq):
        return x, y
    neu = l + dl * s
    neu = min(neu, naechste) if dl > 0 else max(neu, naechste)
    return zurueck(neu, float(cq))


def bewege(x: float, y: float, r: str, d: float, blockiert: Blockiert) -> tuple[float, float]:
    """Figur um ``d`` Felder in Richtung ``r`` bewegen, mit Spuren und Ecken-Hilfe."""
    dx, dy = RICHTUNGEN[r]
    while d > EPS:
        s = min(d, 0.25)
        d -= s
        nx, ny = _teilschritt(x, y, dx, dy, s, blockiert)
        if abs(nx - x) < EPS and abs(ny - y) < EPS:
            break
        x, y = nx, ny
    return x, y


def _bis_mitte(x: float, y: float, r: str) -> float:
    """Weg bis zur nächsten Feldmitte in Richtung ``r`` (an einer Mitte: 1)."""
    dx, dy = RICHTUNGEN[r]
    if dx > 0:
        return math.floor(x + EPS) + 1 - x
    if dx < 0:
        return x - (math.ceil(x - EPS) - 1)
    if dy > 0:
        return math.floor(y + EPS) + 1 - y
    return y - (math.ceil(y - EPS) - 1)


def leeres_feld(rng: random.Random, kisten: float) -> list[list[str]]:
    """'#' Mauer, '+' Kiste, '.' frei. Rand und jedes zweite Feld innen sind Mauern;
    die Ecken der beiden Startplätze bleiben frei, damit man den ersten Knaller
    legen und ausweichen kann."""
    feld = []
    frei_halten = {(1, 1), (2, 1), (1, 2), (BREITE - 2, HOEHE - 2), (BREITE - 3, HOEHE - 2), (BREITE - 2, HOEHE - 3)}
    for y in range(HOEHE):
        zeile = []
        for x in range(BREITE):
            if x in (0, BREITE - 1) or y in (0, HOEHE - 1) or (x % 2 == 0 and y % 2 == 0):
                zeile.append("#")
            elif (x, y) in frei_halten:
                zeile.append(".")
            else:
                zeile.append("+" if rng.random() < kisten else ".")
        feld.append(zeile)
    return feld


START = [(1, 1), (BREITE - 2, HOEHE - 2)]


@dataclass
class Figur:
    key: str
    name: str
    start: tuple[int, int]
    herzen: int
    bot: bool = False
    x: float = 0.0
    y: float = 0.0
    knaller: int = 1
    feuer: int = 2
    tempo: int = 0
    schild: bool = False
    schutz_bis: float = 0.0
    # Korrekturzähler: ändert er sich, setzt das Gerät seine Figur auf die Serverlage
    sprung: int = 0
    # so viele Felder darf das Gerät noch melden (füllt sich mit dem Tempo auf)
    budget: float = 0.5
    # nur der Bot
    richtung: str | None = None
    warten_bis: float = 0.0
    # Zähler für die Auswertung
    treffer: int = 0
    richtig: int = 0
    falsch: int = 0
    schneller: int = 0
    antwortzeiten: list[float] = field(default_factory=list)

    def __post_init__(self):
        self.x, self.y = float(self.start[0]), float(self.start[1])

    @property
    def v(self) -> float:
        return TEMPO_BASIS + TEMPO_PLUS * self.tempo - (BOT_LANGSAMER if self.bot else 0)

    @property
    def zelle(self) -> tuple[int, int]:
        return rund(self.x), rund(self.y)


@dataclass
class Knaller:
    x: int
    y: int
    von: str
    feuer: int
    zuendet: float


@dataclass
class Frage:
    nr: int
    text: str
    antworten: list[str]
    richtig: set[int]
    start: float           # echte Zeit
    bis: float             # echte Zeit
    gegeben: dict[str, tuple[int, float]] = field(default_factory=dict)  # key → (Index, Sekunden)
    sieger: str | None = None
    powerup: str | None = None
    ergebnis_bis: float | None = None
    bot_plan: dict[str, tuple[float, int]] = field(default_factory=dict)


class Duell:
    def __init__(self, id: str, a: tuple[str, str, bool], b: tuple[str, str, bool], fragen: list[dict],
                 einst: dict, jetzt: float, rng: random.Random | None = None):
        self.id = id
        self.rng = rng or random.Random()
        self.einst = einstellungen(einst)
        self.feld = leeres_feld(self.rng, self.einst["kisten"])
        self.figuren = [Figur(k, n, START[i], self.einst["herzen"], bot=bot) for i, (k, n, bot) in enumerate((a, b))]
        self.knaller: list[Knaller] = []
        self.flammen: dict[tuple[int, int], tuple[float, str]] = {}  # Feld → (brennt bis, wer)
        self.t = 0.0
        self.zuletzt = jetzt
        self.phase = "spiel"   # spiel | frage | ergebnis | ende
        self.fragen = fragen
        self.reihe: list[int] = []
        self.frage: Frage | None = None
        self.fragen_gestellt = 0
        self.naechste_frage = float(self.einst["intervall"])
        self.sieger: str | None = None   # key, None = unentschieden
        self.grund: str | None = None    # besiegt | zeit | aufgegeben | abgebrochen
        self.version = 0
        self.ereignisse: list[dict] = []  # für die Verläufe der Lernenden, holt der Router ab

    # ── Hilfen ─────────────────────────────────────────────────────────────
    def figur(self, key: str) -> Figur | None:
        return next((f for f in self.figuren if f.key == key), None)

    def gegner(self, key: str) -> Figur | None:
        return next((f for f in self.figuren if f.key != key), None)

    def _knaller_bei(self, cx: int, cy: int) -> Knaller | None:
        return next((k for k in self.knaller if k.x == cx and k.y == cy), None)

    def blockiert(self, cx: int, cy: int, fx: float, fy: float) -> bool:
        """Mauer, Kiste oder ein Knaller, auf dem die Figur nicht gerade steht."""
        if not (0 <= cx < BREITE and 0 <= cy < HOEHE) or self.feld[cy][cx] != ".":
            return True
        return self._knaller_bei(cx, cy) is not None and not ueberlappt(fx, fy, cx, cy)

    def _frei(self, x: int, y: int) -> bool:
        """Ganzes Feld frei (für Wege des Bots)."""
        return 0 <= x < BREITE and 0 <= y < HOEHE and self.feld[y][x] == "." and self._knaller_bei(x, y) is None

    def _laeuft_uhr(self) -> bool:
        return self.phase == "spiel" or (self.phase in ("frage", "ergebnis") and not self.einst["pause"])

    def _geaendert(self):
        self.version += 1

    # ── Eingaben ───────────────────────────────────────────────────────────
    def _lage_erlaubt(self, f: Figur, x: float, y: float) -> bool:
        if not (1 - EPS <= x <= BREITE - 2 + EPS and 1 - EPS <= y <= HOEHE - 2 + EPS):
            return False
        # immer in mindestens einer Spur
        if abs(x - rund(x)) > 0.02 and abs(y - rund(y)) > 0.02:
            return False
        for cx in {math.floor(x), math.ceil(x)}:
            for cy in {math.floor(y), math.ceil(y)}:
                if abs(x - cx) >= 0.98 or abs(y - cy) >= 0.98:
                    continue
                if self.feld[cy][cx] != ".":
                    return False
                if self._knaller_bei(cx, cy) and not ueberlappt(f.x, f.y, cx, cy):
                    return False
        return True

    def position(self, key: str, x, y) -> bool:
        """Lage, die das Gerät vorweggerechnet hat. Unsinn → Korrektur (``sprung``)."""
        f = self.figur(key)
        if not f or f.bot or self.phase == "ende":
            return False
        if not all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in (x, y)):
            return False
        x, y = float(x), float(y)
        weg = abs(x - f.x) + abs(y - f.y)
        if weg < 1e-4:
            return True
        if not self._laeuft_uhr() or weg > f.budget + 0.05 or not self._lage_erlaubt(f, x, y):
            f.sprung += 1
            self._geaendert()
            return False
        f.budget = max(0.0, f.budget - weg)
        f.x, f.y = x, y
        self._geaendert()
        return True

    def knall(self, key: str) -> bool:
        f = self.figur(key)
        if not f or not self._laeuft_uhr():
            return False
        cx, cy = f.zelle
        eigene = sum(1 for k in self.knaller if k.von == key)
        if eigene >= f.knaller or self._knaller_bei(cx, cy):
            return False
        self.knaller.append(Knaller(cx, cy, key, f.feuer, self.t + ZUENDZEIT))
        self._geaendert()
        return True

    def antwort(self, key: str, i: int, jetzt: float) -> bool:
        """Antwort auf die offene Frage. Die erste richtige beendet sie."""
        fr = self.frage
        f = self.figur(key)
        if self.phase != "frage" or not fr or not f or key in fr.gegeben:
            return False
        if not isinstance(i, int) or isinstance(i, bool) or not 0 <= i < len(fr.antworten):
            return False
        dauer = round(jetzt - fr.start, 2)
        fr.gegeben[key] = (i, dauer)
        if i in fr.richtig:
            f.richtig += 1
            f.antwortzeiten.append(dauer)
            if fr.sieger is None:
                fr.sieger = key
                f.schneller += 1
                fr.powerup = self._schenke(f)
                self._frage_ende(jetzt)
        else:
            f.falsch += 1
            if all(x.key in fr.gegeben for x in self.figuren):
                self._frage_ende(jetzt)
        self._geaendert()
        return True

    def aufgeben(self, key: str):
        """Jemand ist zu lange weg: der andere gewinnt."""
        if self.phase == "ende":
            return
        g = self.gegner(key)
        self._ende(g.key if g else None, "aufgegeben")

    def abbrechen(self):
        if self.phase != "ende":
            self._ende(None, "abgebrochen")

    # ── Zeit ───────────────────────────────────────────────────────────────
    def schritt(self, jetzt: float):
        dt = max(0.0, min(0.5, jetzt - self.zuletzt))
        self.zuletzt = jetzt
        if self.phase == "ende":
            return
        if self._laeuft_uhr():
            self.t += dt
            for f in self.figuren:
                if not f.bot:
                    f.budget = min(BUDGET_MAX, f.budget + f.v * dt * 1.4)
            self._bots_laufen(dt)
            self._zuenden()
            self._flammen_aus()
            self._treffer()
            if self.phase == "ende":
                return
            if self.t >= self.einst["dauer"]:
                self._zeit_um()
                return
        if self.phase == "spiel" and self.t >= self.naechste_frage and self.fragen:
            self._frage_stellen(jetzt)
        elif self.phase == "frage" and self.frage:
            for key, (wann, i) in list(self.frage.bot_plan.items()):
                if jetzt >= wann and self.phase == "frage":
                    self.antwort(key, i, jetzt)
            if self.phase == "frage" and jetzt >= self.frage.bis:
                self._frage_ende(jetzt)
        elif self.phase == "ergebnis" and self.frage and jetzt >= (self.frage.ergebnis_bis or 0):
            self.phase = "spiel"
            self.naechste_frage = self.t + self.einst["intervall"]
            self._geaendert()

    def _kreuz(self, k: Knaller) -> list[tuple[int, int]]:
        """Felder, die ein Knaller trifft. Mauern halten auf, Kisten fangen die Flamme."""
        zellen = [(k.x, k.y)]
        for dx, dy in RICHTUNGEN.values():
            for s in range(1, k.feuer + 1):
                x, y = k.x + dx * s, k.y + dy * s
                c = self.feld[y][x]
                if c == "#":
                    break
                zellen.append((x, y))
                if c == "+":
                    break
        return zellen

    def _zuenden(self):
        weg_kisten: set[tuple[int, int]] = set()
        while True:
            faellig = [k for k in self.knaller if k.zuendet <= self.t]
            if not faellig:
                break
            for k in faellig:
                self.knaller.remove(k)
                for z in self._kreuz(k):
                    self.flammen[z] = (self.t + FLAMMENZEIT, k.von)
                    if self.feld[z[1]][z[0]] == "+":
                        weg_kisten.add(z)
                    for k2 in self.knaller:            # Kettenreaktion
                        if (k2.x, k2.y) == z:
                            k2.zuendet = min(k2.zuendet, self.t)
            self._geaendert()
        for x, y in weg_kisten:
            self.feld[y][x] = "."

    def _flammen_aus(self):
        aus = [z for z, (bis, _) in self.flammen.items() if bis <= self.t]
        for z in aus:
            del self.flammen[z]
        if aus:
            self._geaendert()

    def _treffer(self):
        getroffen = [f for f in self.figuren if f.zelle in self.flammen and self.t >= f.schutz_bis]
        for f in getroffen:
            wer = self.flammen[f.zelle][1]
            if f.schild:
                f.schild = False
                f.schutz_bis = self.t + 1.5
                self.ereignisse.append({"key": f.key, "text": "🛡️ Schild hat einen Treffer abgefangen", "ok": True})
                continue
            f.herzen -= 1
            f.schutz_bis = self.t + SCHUTZZEIT
            g = self.gegner(f.key)
            if g and wer == g.key:
                g.treffer += 1
                self.ereignisse.append({"key": g.key, "text": f"💥 {f.name} getroffen", "ok": True})
            self.ereignisse.append({"key": f.key, "text": "💥 Getroffen" + (" (eigener Knaller)" if wer == f.key else ""), "ok": False})
            if f.herzen > 0:
                f.x, f.y = float(f.start[0]), float(f.start[1])
                f.richtung = None
                f.budget = 0.0
                f.sprung += 1
        if getroffen:
            self._geaendert()
        tot = [f for f in self.figuren if f.herzen <= 0]
        if len(tot) == 2:
            self._ende(None, "besiegt")
        elif tot:
            self._ende(self.gegner(tot[0].key).key, "besiegt")

    def _zeit_um(self):
        a, b = self.figuren
        if a.herzen != b.herzen:
            self._ende(a.key if a.herzen > b.herzen else b.key, "zeit")
        elif a.treffer != b.treffer:
            self._ende(a.key if a.treffer > b.treffer else b.key, "zeit")
        else:
            self._ende(None, "zeit")

    def _ende(self, sieger: str | None, grund: str):
        self.phase = "ende"
        self.sieger = sieger
        self.grund = grund
        self.knaller.clear()
        for f in self.figuren:
            f.richtung = None
        self._geaendert()

    # ── Fragen ─────────────────────────────────────────────────────────────
    def _frage_stellen(self, jetzt: float):
        if not self.reihe:
            self.reihe = list(range(len(self.fragen)))
            self.rng.shuffle(self.reihe)
        q = self.fragen[self.reihe.pop()]
        ordnung = list(range(len(q["antworten"])))
        self.rng.shuffle(ordnung)
        alt_richtig = richtige(q)
        self.fragen_gestellt += 1
        self.frage = Frage(
            nr=self.fragen_gestellt, text=q["frage"], antworten=[q["antworten"][j] for j in ordnung],
            richtig={ordnung.index(j) for j in alt_richtig}, start=jetzt, bis=jetzt + self.einst["antwortzeit"])
        for f in self.figuren:
            if f.bot:
                n = len(self.frage.antworten)
                ok = self.rng.random() < 0.6
                falsche = [j for j in range(n) if j not in self.frage.richtig]
                i = self.rng.choice(sorted(self.frage.richtig)) if ok or not falsche else self.rng.choice(falsche)
                wann = jetzt + self.rng.uniform(0.35, 0.8) * self.einst["antwortzeit"]
                self.frage.bot_plan[f.key] = (wann, i)
        self.phase = "frage"
        self._geaendert()

    def _frage_ende(self, jetzt: float):
        fr = self.frage
        if not fr or self.phase != "frage":
            return
        fr.ergebnis_bis = jetzt + ERGEBNISZEIT
        self.phase = "ergebnis"
        richtig_text = " / ".join(fr.antworten[i] for i in sorted(fr.richtig))
        for f in self.figuren:
            g = fr.gegeben.get(f.key)
            if fr.sieger == f.key:
                name, _ = POWERUPS[fr.powerup] if fr.powerup else ("nichts mehr frei", "")
                text, ok = f"❓ {fr.text} → {richtig_text} ✓ {g[1]:.1f} s, schneller: {name}", True
            elif g and g[0] in fr.richtig:
                text, ok = f"❓ {fr.text} → {richtig_text} ✓ {g[1]:.1f} s, zu langsam", True
            elif g:
                text, ok = f"❓ {fr.text} → {fr.antworten[g[0]]} ✗ (richtig: {richtig_text})", False
            else:
                text, ok = f"❓ {fr.text} → keine Antwort (richtig: {richtig_text})", False
            self.ereignisse.append({"key": f.key, "text": text, "ok": ok})
        self._geaendert()

    def _schenke(self, f: Figur) -> str | None:
        """Zufälliges Power-up, das noch etwas bringt."""
        moeglich = []
        if f.knaller < MAX["knaller"]:
            moeglich += ["knaller"] * 3
        if f.feuer < MAX["feuer"]:
            moeglich += ["feuer"] * 3
        if f.tempo < MAX["tempo"]:
            moeglich += ["tempo"] * 2
        if not f.schild:
            moeglich += ["schild"] * 2
        if f.herzen < self.einst["herzen"] + 2:
            moeglich += ["herz"]
        if not moeglich:
            return None
        p = self.rng.choice(moeglich)
        if p == "knaller":
            f.knaller += 1
        elif p == "feuer":
            f.feuer += 1
        elif p == "tempo":
            f.tempo += 1
        elif p == "schild":
            f.schild = True
        elif p == "herz":
            f.herzen += 1
        return p

    # ── Bot ────────────────────────────────────────────────────────────────
    def _gefahr(self, extra: Knaller | None = None) -> set[tuple[int, int]]:
        zellen = set(self.flammen)
        for k in self.knaller + ([extra] if extra else []):
            zellen.update(self._kreuz(k))
        return zellen

    def _weg_zu_sicher(self, f: Figur, gefahr: set[tuple[int, int]], max_tiefe: int = 8) -> str | None:
        """Erster Schritt zum nächsten sicheren Feld (Breitensuche), None = keiner."""
        start = f.zelle
        gesehen = {start}
        schlange = deque([(start, None, 0)])
        while schlange:
            (x, y), erste, tiefe = schlange.popleft()
            if (x, y) not in gefahr and erste is not None:
                return erste
            if tiefe >= max_tiefe:
                continue
            for r, (dx, dy) in RICHTUNGEN.items():
                n = (x + dx, y + dy)
                if n in gesehen or not self._frei(*n) or (n in self.flammen):
                    continue
                gesehen.add(n)
                schlange.append((n, erste or r, tiefe + 1))
        return None

    def _bot_entscheidet(self, f: Figur):
        gefahr = self._gefahr()
        cx, cy = f.zelle
        if (cx, cy) in gefahr:
            f.richtung = self._weg_zu_sicher(f, gefahr)
            return
        g = self.gegner(f.key)
        nachbar_kiste = any(self.feld[cy + dy][cx + dx] == "+" for dx, dy in RICHTUNGEN.values())
        gx, gy = g.zelle if g else (-99, -99)
        nah = (gx == cx and abs(gy - cy) <= f.feuer) or (gy == cy and abs(gx - cx) <= f.feuer)
        if (nachbar_kiste or nah) and self.rng.random() < 0.5:
            probe = Knaller(cx, cy, f.key, f.feuer, self.t + ZUENDZEIT)
            if self._weg_zu_sicher(f, self._gefahr(probe), 5) and self.knall(f.key):
                f.richtung = self._weg_zu_sicher(f, self._gefahr())
                return
        # Sonst gemütlich weiter, nie in eine Gefahrenzone
        wege = [r for r, (dx, dy) in RICHTUNGEN.items()
                if self._frei(cx + dx, cy + dy) and (cx + dx, cy + dy) not in gefahr]
        if not wege or self.rng.random() < 0.2:
            f.richtung = None
            f.warten_bis = self.t + 0.3
        elif f.richtung in wege and self.rng.random() < 0.7:
            pass
        else:
            f.richtung = self.rng.choice(wege)

    def _bots_laufen(self, dt: float):
        for f in self.figuren:
            if not f.bot or self.t < f.warten_bis:
                continue
            mitte = abs(f.x - rund(f.x)) < EPS and abs(f.y - rund(f.y)) < EPS
            if mitte or f.richtung is None:
                self._bot_entscheidet(f)
            if not f.richtung:
                continue
            # Feld für Feld: an jeder Feldmitte neu entscheiden
            rest = f.v * dt
            while rest > EPS and f.richtung:
                s = min(rest, _bis_mitte(f.x, f.y, f.richtung))
                nx, ny = bewege(f.x, f.y, f.richtung, s, self.blockiert)
                rest -= s
                if abs(nx - f.x) + abs(ny - f.y) < EPS:
                    f.richtung = None
                    break
                f.x, f.y = nx, ny
                self._geaendert()
                if abs(f.x - rund(f.x)) < 1e-4 and abs(f.y - rund(f.y)) < 1e-4:
                    f.x, f.y = float(rund(f.x)), float(rund(f.y))
                    self._bot_entscheidet(f)

    # ── Ausgabe ────────────────────────────────────────────────────────────
    def fuer(self, key: str | None, jetzt: float) -> dict:
        """Der Stand für ein Gerät. ``key`` = die eigene Figur (None: Zuschauer).
        Die richtige Antwort steht erst im Ergebnis drin."""
        fr = self.frage
        frage = None
        if fr and self.phase in ("frage", "ergebnis"):
            frage = {
                "nr": fr.nr, "text": fr.text, "antworten": fr.antworten,
                "rest": max(0, round((fr.bis - jetzt) * 1000)) if self.phase == "frage" else 0,
                "dauer": round((fr.bis - fr.start) * 1000),
                "gegeben": {k: v[0] for k, v in fr.gegeben.items()} if self.phase == "ergebnis" else
                           ({key: fr.gegeben[key][0]} if key in fr.gegeben else {}),
                "beantwortet": list(fr.gegeben),
            }
            if self.phase == "ergebnis":
                frage.update({"richtig": sorted(fr.richtig), "sieger": fr.sieger, "powerup": fr.powerup,
                              "zeiten": {k: v[1] for k, v in fr.gegeben.items()}})
        return {
            "typ": "duell", "id": self.id, "du": key, "phase": self.phase, "v": self.version,
            "feld": ["".join(z) for z in self.feld],
            "figuren": [{
                "key": f.key, "name": f.name, "x": round(f.x, 3), "y": round(f.y, 3), "herzen": f.herzen,
                "knaller": f.knaller, "feuer": f.feuer, "tempo": f.tempo, "schild": f.schild, "bot": f.bot,
                "schutz": self.t < f.schutz_bis, "geschw": round(f.v, 2), "sprung": f.sprung,
                "treffer": f.treffer, "richtig": f.richtig, "schneller": f.schneller,
            } for f in self.figuren],
            "knaller": [[k.x, k.y, round(max(0.0, k.zuendet - self.t) * 1000), k.von] for k in self.knaller],
            "flammen": [[x, y] for x, y in self.flammen],
            "frage": frage,
            "rest": round(max(0.0, self.einst["dauer"] - self.t) * 1000),
            "naechsteFrage": round(max(0.0, self.naechste_frage - self.t) * 1000) if self.fragen else None,
            "pause": self.einst["pause"],
            "sieger": self.sieger, "grund": self.grund,
        }
