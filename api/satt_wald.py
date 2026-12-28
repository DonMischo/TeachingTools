"""Der Wald von »SATT«: reine Rechnung, ohne Netz und ohne Uhr. Regeln und Zahlen: docs/plan-satt.md.

Jedes Handy ist ein Bestand einer Art. Alle wählen für ein Jahr eine von drei Möglichkeiten, dann rechnet `jahr()`.
Stoffe gehen nie verloren: Was nicht lebt, ist Streu oder steckt als Nährstoff im Boden.
"""
import random
from dataclasses import dataclass, field

# Start: Masse der ganzen Art. Frisst: was, und wie gern.
ARTEN = {
    "gras":      {"stufe": 1, "start": 300.0},
    "brombeere": {"stufe": 1, "start": 300.0},
    "buche":     {"stufe": 1, "start": 300.0},
    "maus":      {"stufe": 2, "start": 60.0, "frisst": ("gras", "buche")},
    "hase":      {"stufe": 2, "start": 60.0, "frisst": ("gras", "brombeere")},
    "reh":       {"stufe": 2, "start": 60.0, "frisst": ("brombeere", "buche")},
    "fuchs":     {"stufe": 3, "start": 5.0, "frisst": ("maus", "hase")},
    "luchs":     {"stufe": 3, "start": 5.0, "frisst": ("reh", "hase")},
}
PFLANZEN = tuple(a for a, d in ARTEN.items() if d["stufe"] == 1)
PILZ = "pilz"
# So viel Wuchs bleibt in der Dürre.
DUERRE = {"gras": 0.7, "brombeere": 0.5, "buche": 0.15}

STOFFE = 2280.0         # alle Stoffe im Wald zusammen
SCHRITTE = 4            # Rechenschritte je Jahr
WUCHS = (1.75, 1.05, 1.05)       # Wachsen, Wehren, Wurzeln
WEHR = 0.25                     # so gut schmeckt, wer sich wehrt
HALB_NAHRUNG = {2: 580.0, 3: 200.0}
APPETIT = {2: (0.8, 5.5, 9.6), 3: (0.8, 4.5, 7.9)}      # Verstecken/Ruhen, Knabbern/Jagen, Vollfressen
ZEHRUNG = {2: (0.35, 0.5, 0.6), 3: (0.28, 0.4, 0.5)}
NUTZEN = {2: 0.22, 3: 0.24}     # so viel vom Gefressenen wird Körper, der Rest ist Bewegung, Wärme, Kot
SICHTBAR = (0.2, 1.0, 1.8)
VORLIEBE = 3.0
TOT_UNTER = 0.12                # Anteil am eigenen Startbestand
ZERSETZUNG, PILZHILFE = 0.5, 0.12
PILZ_JAHRE = 2
ZURUECK = 0.5


@dataclass
class Wesen:
    art: str
    b: float                    # Masse; bei Pflanzen über der Erde
    start: float                # damit ist »100« gemeint
    key: str | None = None      # None: spielt der Computer
    wurzel: float = 0.0
    wahl: int = 1
    lieber: int = 0             # 0 egal, 1 oder 2: diese Nahrung zuerst; beim Pilz die Pflanze 0..2
    geholt: float = 0.0         # Anteil, den andere im letzten Jahr gefressen haben
    satt: float = 1.0           # wie gut die Nahrung im letzten Jahr reichte
    pilz_seit: int = -1
    verlauf: list = field(default_factory=list)

    @property
    def wert(self) -> int:
        return 0 if self.art == PILZ else round(100 * (self.b + self.wurzel) / self.start)


class Wald:
    def __init__(self, wesen: list[Wesen], rng=random):
        self.wesen, self.rng = wesen, rng
        self.jahr_nr = 0
        self.streu = 60.0
        self.fehlt: set[str] = set()            # Arten, die nicht wiederkommen dürfen
        self.duerre = False
        self.verlauf = [self.stand()]
        self.fluss = {(f, a): 0.0 for a, d in ARTEN.items() for f in d.get("frisst", ())}
        self.zuwachs = {1: 0.0, 2: 0.0, 3: 0.0}
        self.ereignisse: list[dict] = []        # was im letzten Jahr verschwand oder zurückkam

    # ── Ansichten ──
    def von(self, art: str) -> list[Wesen]:
        return [w for w in self.wesen if w.art == art]

    def masse(self, art: str) -> float:
        return sum(w.b + w.wurzel for w in self.von(art))

    def stand(self) -> dict:
        """Bestand je Art, 100 = Anfang."""
        return {a: round(100 * self.masse(a) / d["start"]) for a, d in ARTEN.items()}

    def frei(self) -> float:
        return max(0.0, STOFFE - self.streu - sum(w.b + w.wurzel for w in self.wesen))

    def nahrung(self, art: str) -> float:
        """Wie gut eine Art gerade satt würde (0 bis 1)."""
        f = sum(self.masse(x) for x in ARTEN[art]["frisst"])
        return f / (f + HALB_NAHRUNG[ARTEN[art]["stufe"]])

    # ── Rechnung ──
    def _fressen(self, stufe: int, dt: float) -> None:
        jaeger = [w for w in self.wesen if w.art != PILZ and ARTEN[w.art]["stufe"] == stufe]
        opfer = {a: self.von(a) for a, d in ARTEN.items() if d["stufe"] == stufe - 1}

        def offen(o: Wesen) -> float:
            return o.b * ((WEHR if o.wahl == 1 else 1.0) if stufe == 2 else SICHTBAR[o.wahl])

        will: list[tuple[Wesen, Wesen, float]] = []
        last: dict[int, float] = {}
        for w in jaeger:
            arten = ARTEN[w.art]["frisst"]
            ziele = [(o, offen(o) * (VORLIEBE if w.lieber == i + 1 else 1.0)) for i, a in enumerate(arten) for o in opfer[a]]
            summe, da = sum(g for _, g in ziele), sum(offen(o) for o, _ in ziele)
            w.satt = da / (da + HALB_NAHRUNG[stufe])
            menge = APPETIT[stufe][w.wahl] * w.b * w.satt * dt
            for o, g in ziele:
                if summe > 0:
                    will.append((w, o, menge * g / summe))
                    last[id(o)] = last.get(id(o), 0.0) + menge * g / summe
        kuerzen = {id(o): min(1.0, 0.45 * o.b / last[id(o)]) for os in opfer.values() for o in os if last.get(id(o))}
        for w, o, m in will:
            m *= kuerzen.get(id(o), 1.0)
            o.b -= m
            o.geholt += m
            w.b += m * NUTZEN[stufe]
            self.streu += m * (1 - NUTZEN[stufe])
            self.fluss[(o.art, w.art)] += m
            self.zuwachs[stufe] += m * NUTZEN[stufe]

    def _schritt(self, dt: float) -> None:
        pilze = self.von(PILZ)
        frei = self.frei()
        for w in self.wesen:
            if w.art not in PFLANZEN:
                continue
            hilfe = sum(PFLANZEN[p.wahl] == w.art for p in pilze) / max(1, len(self.wesen)) * 4
            zu = WUCHS[w.wahl] * (w.b + 0.4 * w.wurzel) * frei / (frei + 300) * (1 + min(0.8, hilfe)) * dt
            zu *= DUERRE[w.art] if self.duerre else 1.0
            ab = 0.12 * w.b * dt
            w.b += zu - ab
            self.streu += ab
            self.zuwachs[1] += zu
            if w.wahl == 2:
                m = 0.5 * w.b * dt
                w.b, w.wurzel = w.b - m, w.wurzel + m
            else:
                m = 0.5 * w.wurzel * dt
                w.b, w.wurzel = w.b + m, w.wurzel - m
        self._fressen(2, dt)
        self._fressen(3, dt)
        for w in self.wesen:
            if w.art != PILZ and w.art not in PFLANZEN:
                ab = min(w.b, ZEHRUNG[ARTEN[w.art]["stufe"]][w.wahl] * w.b * dt)
                w.b -= ab
                self.streu += ab
        self.streu -= self.streu * min(0.9, ZERSETZUNG * (1 + PILZHILFE * len(pilze) * 24 / max(8, len(self.wesen))) * dt)

    def _zum_pilz(self, w: Wesen) -> None:
        self.streu += w.b + w.wurzel
        self.ereignisse.append({"art": w.art, "was": "weg" if len(self.von(w.art)) == 1 else "weniger"})
        w.art, w.b, w.wurzel, w.pilz_seit, w.wahl, w.lieber = PILZ, 0.0, 0.0, self.jahr_nr, self.rng.randrange(3), 0

    def _platz_fuer(self) -> str | None:
        """Wohin ein Pilz zurückkehrt: zur Art mit den wenigsten Handys, die dort satt würde und nicht schon üppig lebt."""
        gut = []
        for a, d in ARTEN.items():
            if a in self.fehlt or self.masse(a) > d["start"]:
                continue
            if d["stufe"] == 1 or self.nahrung(a) * APPETIT[d["stufe"]][1] * NUTZEN[d["stufe"]] > 1.15 * ZEHRUNG[d["stufe"]][1]:
                gut.append((len(self.von(a)), d["stufe"], self.rng.random(), a))
        return min(gut)[3] if gut else None

    def verschwinden(self, art: str) -> None:
        self.fehlt.add(art)
        for w in self.von(art):
            self._zum_pilz(w)

    def jahr(self) -> None:
        self.jahr_nr += 1
        self.ereignisse = []
        vorher = {id(w): w.b for w in self.wesen}
        for w in self.wesen:
            w.geholt = 0.0
        for _ in range(SCHRITTE):
            self._schritt(1 / SCHRITTE)
        for w in self.wesen:
            w.geholt = min(1.0, w.geholt / vorher[id(w)]) if vorher[id(w)] else 0.0
            if w.art != PILZ and w.b + w.wurzel < TOT_UNTER * w.start:
                self._zum_pilz(w)
        zurueck = 0
        for w in self.von(PILZ):
            if self.jahr_nr - w.pilz_seit < PILZ_JAHRE or zurueck >= max(1, len(self.wesen) // 10):
                continue
            art = self._platz_fuer()
            if art is None:
                break
            neu = not self.von(art)
            w.start = ARTEN[art]["start"] / max(1, len(self.von(art)) + 1)
            w.art, w.wahl, w.lieber, w.pilz_seit, w.geholt = art, 1, 0, -1, 0.0
            w.b = min(ZURUECK * w.start, self.frei() * 0.5)
            zurueck += 1
            self.ereignisse.append({"art": art, "was": "neu" if neu else "mehr"})
        for w in self.wesen:
            w.verlauf.append([w.art, w.wert])
        self.verlauf.append(self.stand())


# ── Plätze ─────────────────────────────────────────────────────────────
# Unter acht Leuten: die Rollen mit dem meisten Einfluss zuerst, den Rest spielt der Computer.
WENIGE = ("hase", "luchs", "gras", "fuchs", "brombeere", "reh", "buche", "maus")
WEITERE = ("gras", "maus", "brombeere", "hase", "buche", "reh", "fuchs")


def aufstellen(keys: list[str], rng=random) -> Wald:
    keys = list(keys)
    rng.shuffle(keys)
    plaetze = [WENIGE[i] if i < 8 else WEITERE[(i - 8) % 7] if (i - 8) < 21 else "luchs" if i == 29 else WEITERE[i % 7]
               for i in range(max(8, len(keys)))]
    wesen = []
    for i, art in enumerate(plaetze):
        teil = ARTEN[art]["start"] / plaetze.count(art)
        wesen.append(Wesen(art, teil, teil, keys[i] if i < len(keys) else None))
    return Wald(wesen, rng)


def dazu(wald: Wald, key: str) -> Wesen:
    """Wer später kommt, übernimmt ein Wesen vom Computer oder beginnt als Pilz."""
    for w in wald.wesen:
        if w.key is None:
            w.key = key
            return w
    w = Wesen(PILZ, 0.0, 1.0, key, wahl=wald.rng.randrange(3), pilz_seit=wald.jahr_nr)
    wald.wesen.append(w)
    return w


def computer_wahl(w: Wesen, wald: Wald, rng=random) -> int:
    """Spielt mit Augenmaß: für leere Plätze und für alle, die nichts wählen."""
    if w.art == PILZ:
        return min(range(3), key=lambda i: wald.masse(PFLANZEN[i]))
    if w.art in PFLANZEN:
        return 1 if w.geholt > 0.8 else 0
    return 0 if w.geholt > 0.7 and rng.random() < 0.6 else 1
