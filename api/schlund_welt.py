"""Die Arena von »SCHLUND«: Schwarze Löcher, die Sterne und einander verschlucken.

Reine Rechnung ohne Netz. Dieselben Regeln stehen für das Spiel allein in frontend/src/lib/schlund/welt.ts; beide müssen
gleich rechnen (api/tests/test_schlund.py schreibt den Vergleich, frontend/src/tests/schlund.test.ts prüft ihn).
Deshalb: eigener Zufall, und nur Grundrechenarten und Wurzeln, wo es auf das Ergebnis ankommt.
"""
import math
from dataclasses import dataclass

TAKT = 1 / 15
WEIT = 100.0                 # Radius der Arena für bis zu PLATZ Löcher, darüber wächst die Fläche mit
PLATZ = 10
WEIT_HOECHSTENS = 190.0
START = 10.0
VORTEIL = 1.2                # so viel schwerer muss sein, wer ein anderes Loch verschluckt
BLEIBT = 0.8                 # Anteil der Beute; der Rest geht als Gravitationswelle weg
WERT = (1.0, 2.0, 6.0, 12.0, 0.5)   # Roter Zwerg, Sonne, Blauer Riese, Neutronenstern, Staub
STAUB = 4
STERNE = 420                 # auf der Fläche von WEIT
ZELLE = 10.0
NACHSCHUB = 4.0               # neue Sterne je Sekunde, dazu so viele je Loch
NACHSCHUB_JE = 1.0
SCHWUND = 0.016              # Anteil je Sekunde, den ein Loch über 60 Massen verliert
ZUG = 12.0
NOVA_ALLE = 22.0
NOVA_WARNUNG = 3.0
NOVA_WEIT = 26.0
BOTS = ("Cygnus X-1", "Sagittarius A*", "M87*", "Gaia BH1", "V404 Cygni", "TON 618", "GW150914", "Gaia BH3", "A0620-00", "LMC X-1", "Holm 15A*")


def radius(m: float) -> float:
    return 0.55 * math.sqrt(m)


class Zufall:
    """mulberry32, in Python und TypeScript gleich"""
    def __init__(self, saat: int):
        self.a = saat & 0xFFFFFFFF

    def __call__(self) -> float:
        self.a = (self.a + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.a
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t ^= (t + ((t ^ (t >> 7)) * (t | 61) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296


@dataclass
class Loch:
    id: int
    name: str
    bot: bool
    x: float = 0.0
    y: float = 0.0
    vx: float = 0.0
    vy: float = 0.0
    m: float = START
    zx: float = 0.0          # Wunschrichtung, Länge höchstens 1
    zy: float = 0.0
    jet: bool = False
    tot: float = 0.0         # Sekunden bis zur Rückkehr
    schutz: float = 3.0
    hoch: float = START      # größte Masse in dieser Runde
    beute: int = 0           # verschluckte Löcher
    staub: float = 0.0


class Welt:
    def __init__(self, saat: int = 1, sterne: int = STERNE):
        self.rng = Zufall(saat)
        self.dicht = sterne / (WEIT * WEIT)
        self.weit = WEIT
        self.loecher: dict[int, Loch] = {}
        self.sterne: dict[int, tuple[float, float, int]] = {}
        self.zellen: dict[tuple[int, int], list[int]] = {}
        self.neu: list[list] = []        # Ereignisse seit dem letzten Abholen
        self.nr = 0
        self.takt = 0
        self.nova: list | None = None    # [Restzeit, x, y]
        self.nova_in = NOVA_ALLE
        self.vorrat = 0.0                # angesparter Nachschub an Sternen
        for _ in range(sterne):
            self._stern()
        self.neu.clear()

    # ── Auf- und Abbau ──
    def _id(self) -> int:
        self.nr += 1
        return self.nr

    def _ort(self, rand: float) -> tuple[float, float]:
        """Irgendwo in der Scheibe, ohne Sinus: Würfeln, bis es passt."""
        while True:
            x, y = self.rng() * 2 - 1, self.rng() * 2 - 1
            if x * x + y * y <= 1:
                return x * (self.weit - rand), y * (self.weit - rand)

    def _setze(self, x: float, y: float, art: int) -> None:
        i = self._id()
        self.sterne[i] = (x, y, art)
        self.zellen.setdefault((math.floor(x / ZELLE), math.floor(y / ZELLE)), []).append(i)
        self.neu.append(["+", i, round(x, 2), round(y, 2), art])

    def _stern(self) -> None:
        w = self.rng()
        art = 0 if w < 0.62 else 1 if w < 0.90 else 2 if w < 0.985 else 3
        x, y = self._ort(2)
        self._setze(x, y, art)

    def _weg(self, i: int) -> None:
        x, y, _ = self.sterne.pop(i)
        self.zellen[(math.floor(x / ZELLE), math.floor(y / ZELLE))].remove(i)

    def dazu(self, name: str, bot: bool = False) -> Loch:
        loch = Loch(self._id(), name, bot)
        self.loecher[loch.id] = loch
        self._erscheine(loch)
        return loch

    def _erscheine(self, loch: Loch) -> None:
        """An den Platz mit dem meisten Abstand zu größeren Löchern, aus acht gewürfelten."""
        bester, weit = (0.0, 0.0), -1.0
        for _ in range(8):
            x, y = self._ort(12)
            d = min((math.sqrt((o.x - x) ** 2 + (o.y - y) ** 2) - radius(o.m) for o in self.loecher.values()
                     if o is not loch and o.tot <= 0), default=1000.0)
            if d > weit:
                bester, weit = (x, y), d
        loch.x, loch.y = bester
        loch.vx = loch.vy = loch.staub = 0.0
        loch.m, loch.tot, loch.schutz = START, 0.0, 3.0

    def bots_auf(self, anzahl: int) -> None:
        """So viele Bots, dass mindestens `anzahl` Löcher da sind."""
        bots = [q for q in self.loecher.values() if q.bot]
        soll = max(0, min(len(BOTS), anzahl - (len(self.loecher) - len(bots))))
        for q in bots[soll:]:
            del self.loecher[q.id]
        namen = {q.name for q in bots}
        for n in [n for n in BOTS if n not in namen][:max(0, soll - len(bots))]:
            self.dazu(n, True)

    # ── Ein Takt ──
    def schritt(self, dt: float = TAKT) -> None:
        self.takt += 1
        ziel = min(WEIT_HOECHSTENS, WEIT * math.sqrt(max(1.0, len(self.loecher) / PLATZ)))
        self.weit += max(-1.0, min(1.0, ziel - self.weit)) * dt * 4
        if ziel < self.weit and self.takt % 15 == 0:      # Die Arena schrumpft: Was draußen liegt, verschwindet
            for i in [i for i, (x, y, _) in self.sterne.items() if x * x + y * y > self.weit * self.weit]:
                self._weg(i)
                self.neu.append(["-", i, 0])
        leben = [q for q in self.loecher.values() if q.tot <= 0]
        for q in leben:
            if q.bot and (self.takt + q.id) % 5 == 0:
                self._denke(q, leben)
        for q in leben:
            self._bewege(q, leben, dt)
        for q in leben:
            self._friss_sterne(q)
        self._friss_loecher(leben)
        for q in self.loecher.values():
            if q.tot > 0:
                q.tot -= dt
                if q.tot <= 0:
                    self._erscheine(q)
                    self.neu.append(["r", q.id])
        self._nova(dt)
        self.vorrat = min(3.0, self.vorrat + (NACHSCHUB + NACHSCHUB_JE * len(self.loecher)) * dt)
        while self.vorrat >= 1:
            self.vorrat -= 1
            if len(self.sterne) < self.dicht * self.weit * self.weit:
                self._stern()

    def _bewege(self, q: Loch, leben: list[Loch], dt: float) -> None:
        s = math.sqrt(math.sqrt(math.sqrt(math.sqrt(q.m / START))))   # ohne Potenzfunktion: die rundet nicht überall gleich
        tempo = 15.0 / (s * s * s)
        jet = q.jet and q.m > 14
        if jet:
            ab = q.m * 0.07 * dt
            q.m -= ab
            q.staub += ab
            tempo *= 1.85
        q.vx += (q.zx * tempo - q.vx) * min(1.0, dt * 3.2)
        q.vy += (q.zy * tempo - q.vy) * min(1.0, dt * 3.2)
        r = radius(q.m)
        if jet and q.staub >= 0.5:
            q.staub -= 0.5
            v = math.sqrt(q.vx * q.vx + q.vy * q.vy)
            if v > 1:
                x, y = q.x - q.vx / v * (r * 1.5 + 2.2), q.y - q.vy / v * (r * 1.5 + 2.2)
                if x * x + y * y < self.weit * self.weit:
                    self._setze(x, y, STAUB)
        for o in leben:                      # Größere ziehen einen an
            if o.m > q.m * VORTEIL and q.schutz <= 0:
                dx, dy, weit = o.x - q.x, o.y - q.y, 3.5 * radius(o.m)
                d = math.sqrt(dx * dx + dy * dy)
                if 0.01 < d < weit:
                    zug = ZUG * (1 - d / weit) * dt
                    q.x += dx / d * zug
                    q.y += dy / d * zug
        q.x += q.vx * dt
        q.y += q.vy * dt
        d = math.sqrt(q.x * q.x + q.y * q.y)
        if d > self.weit:
            q.x *= self.weit / d
            q.y *= self.weit / d
        if q.m > 60:
            q.m -= (q.m - 60) * SCHWUND * dt
        q.schutz = max(0.0, q.schutz - dt)
        q.hoch = max(q.hoch, q.m)

    def _friss_sterne(self, q: Loch) -> None:
        fang = 1.5 * radius(q.m) + 0.4
        for i in range(math.floor((q.x - fang) / ZELLE), math.floor((q.x + fang) / ZELLE) + 1):
            for j in range(math.floor((q.y - fang) / ZELLE), math.floor((q.y + fang) / ZELLE) + 1):
                for s in list(self.zellen.get((i, j), ())):
                    x, y, art = self.sterne[s]
                    if (x - q.x) ** 2 + (y - q.y) ** 2 < fang * fang:
                        self._weg(s)
                        q.m += WERT[art]
                        self.neu.append(["-", s, q.id])

    def _friss_loecher(self, leben: list[Loch]) -> None:
        reihe = sorted(leben, key=lambda q: (-q.m, q.id))
        for a in reihe:
            if a.tot > 0:
                continue
            for b in reihe:
                if b.tot > 0 or b.schutz > 0 or a.m <= b.m * VORTEIL:
                    continue
                weit = radius(a.m) + 0.2 * radius(b.m)
                if (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < weit * weit:
                    a.m += b.m * BLEIBT
                    a.beute += 1
                    b.tot = 3.0
                    b.jet = False
                    self.neu.append(["f", a.id, b.id, round(b.x, 2), round(b.y, 2), round(b.m)])

    def _nova(self, dt: float) -> None:
        if self.nova is None:
            self.nova_in -= dt
            if self.nova_in <= 0:
                x, y = self._ort(20)
                self.nova = [NOVA_WARNUNG, x, y]
                self.neu.append(["w", round(x, 2), round(y, 2)])
            return
        self.nova[0] -= dt
        if self.nova[0] > 0:
            return
        _, x, y = self.nova
        self.nova, self.nova_in = None, NOVA_ALLE
        self.neu.append(["n", round(x, 2), round(y, 2)])
        for q in self.loecher.values():
            dx, dy = q.x - x, q.y - y
            d = math.sqrt(dx * dx + dy * dy)
            if q.tot <= 0 and 0.01 < d < NOVA_WEIT:
                stoss = 55.0 * (1 - d / NOVA_WEIT)
                q.vx += dx / d * stoss
                q.vy += dy / d * stoss
        for _ in range(14):
            a, b = self.rng() * 2 - 1, self.rng() * 2 - 1
            if (x + a * 9) ** 2 + (y + b * 9) ** 2 < self.weit * self.weit:
                self._setze(x + a * 9, y + b * 9, 1)

    def _denke(self, q: Loch, leben: list[Loch]) -> None:
        """Bot: fliehen, jagen oder den lohnendsten Stern in der Nähe holen."""
        r, gefahr, nah, beute, jagd = radius(q.m), None, 1e9, None, 1e9
        for o in leben:
            if o is q:
                continue
            d = math.sqrt((o.x - q.x) ** 2 + (o.y - q.y) ** 2)
            if o.m > q.m * VORTEIL and d < 2.3 * radius(o.m) + 4 and d < nah:
                gefahr, nah = o, d
            if q.m > 25 and q.m > o.m * 1.35 and o.schutz <= 0 and d < r + 16 and d < jagd:
                beute, jagd = o, d
        q.jet = False
        if gefahr:
            zx, zy = q.x - gefahr.x - q.x * 0.12, q.y - gefahr.y - q.y * 0.12   # weg, aber nicht in die Ecke
            q.jet = q.m > 20 and nah < 1.6 * radius(gefahr.m)
        elif beute:
            zx, zy = beute.x - q.x, beute.y - q.y
            q.jet = q.m > 40 and r < jagd < r + 9
        else:
            zx, zy, bester = -q.x, -q.y, 0.0
            ci, cj = math.floor(q.x / ZELLE), math.floor(q.y / ZELLE)
            for i in range(ci - 2, ci + 3):
                for j in range(cj - 2, cj + 3):
                    for s in self.zellen.get((i, j), ()):
                        x, y, art = self.sterne[s]
                        d = math.sqrt((x - q.x) ** 2 + (y - q.y) ** 2)
                        w = WERT[art] / (d + 2)
                        if w > bester:
                            bester, zx, zy = w, x - q.x, y - q.y
        d = math.sqrt(zx * zx + zy * zy)
        q.zx, q.zy = (zx / d, zy / d) if d > 0.01 else (0.0, 0.0)

    def lage(self) -> list[list]:
        """Alle lebenden Löcher: Kennung, Ort, Masse, 1 = Schutz, 2 = Jet"""
        return [[q.id, round(q.x, 2), round(q.y, 2), round(q.m, 1), (1 if q.schutz > 0 else 0) + (2 if q.jet and q.m > 14 else 0)]
                for q in self.loecher.values() if q.tot <= 0]

    def alle_sterne(self) -> list[list]:
        return [[i, round(x, 2), round(y, 2), a] for i, (x, y, a) in self.sterne.items()]
