"""Rechenkern des Wurm-Tests von »Nobody«: acht Zellen, ihre Verbindungen und der Wurm.

Reine Logik ohne Netz und ohne Uhr: Die Zeit läuft nur in `tick()`. Die Regeln und ihre Begründung stehen in
docs/plan-nobody.md (Abschnitt 12). Signale laufen in eine Richtung: Welt → Sinne → Mitte → Muskeln.
"""
import math
import random
from dataclasses import dataclass, field

ZELLEN = ("licht", "dunkel", "m1", "m2", "m3", "still", "links", "rechts")
SINNE = ("licht", "dunkel")
MUSKELN = ("links", "rechts")
VERBINDUNGEN = (
    ("welt", "licht"), ("welt", "dunkel"),
    ("licht", "m1"), ("licht", "m2"), ("licht", "still"),
    ("dunkel", "m2"), ("dunkel", "m3"), ("dunkel", "still"),
    ("m1", "links"), ("m1", "rechts"), ("m2", "links"), ("m3", "links"), ("m3", "rechts"),
    ("still", "rechts"),
)

# Startwerte, im Unterricht nachzustellen
PULS = 3.0              # so oft meldet sich ein Sinn
LEUCHTEN = 2.5          # so lange leuchtet ein Faden und darf beantwortet werden
ZU_FRUEH = 0.2          # schneller als das ist keine Antwort, sondern Zufall
PAUSE = 1.0             # Erschöpfung nach dem Feuern
SPERRE = 1.5            # so lange hält die stille Zelle einen Muskel an
FUNKEN, FUNKE_ZEIT = 5.0, 2.0
START, MIN, MAX, GEWOHNHEIT, BUDGET = 30.0, 5.0, 100.0, 70.0, 160.0
ANTWORT, UEBERGANGEN, GEHALTEN = 3.0, -2.0, -10.0
GOLD, GOLD_ZEIT, SCHMERZ, SCHMERZ_ZEIT = 8.0, 10.0, -10.0, 5.0
VERGESSEN_ZEIT = 15.0
AUTO_NACH, PILOT_NACH = 1.0, 0.8   # eine Gewohnheit lässt Zeit, sie mit »Halten« zu stoppen
WILD_ZEIT, WILD_FREI = 10.0, 3
UEBERLAST_ZELLEN, UEBERLAST_ZEIT, UEBERLAST_RUHE = 3, 2.0, 4.0
DREHUNG, SCHRITT = 30.0, 0.5
SICHT = 60.0            # Grad nach jeder Seite
RADIUS, ABSTAND, NAH = 12.0, 7.0, 1.2


@dataclass
class Verbindung:
    von: str
    nach: str
    still: bool
    staerke: float = START
    an: float = -99.0       # letzte Ankunft
    offen: bool = False     # wartet noch auf eine Antwort
    gehalten: bool = False
    benutzt: float = -99.0
    geprueft: float = 0.0   # letzter Zeitpunkt, zu dem Vergessen gezählt wurde


@dataclass
class Zelle:
    id: str
    funken: float = FUNKEN
    haelt: bool = False
    erschoepft_bis: float = 0.0
    gesperrt_bis: float = 0.0
    auto_um: float | None = None
    pilot: bool = False
    pilot_um: float | None = None
    wild: list = field(default_factory=list)
    gefeuert: int = 0
    gewohnheit: int = 0     # davon von selbst


def abweichung(ziel: float, kurs: float) -> float:
    return (ziel - kurs + 180) % 360 - 180


class Wurm:
    def __init__(self, rng: random.Random | None = None):
        self.rng = rng or random.Random()
        self.t = 0.0
        self.spiegel = self.rng.random() < 0.5   # vertauscht links und rechts: Kein Wurm ist wie der letzte
        self.zellen = {i: Zelle(i) for i in ZELLEN}
        self.verb = [Verbindung(a, b, a == "still") for a, b in VERBINDUNGEN]
        self.faeden = {i: [v for v in self.verb if v.nach == i] for i in ZELLEN}
        for f in self.faeden.values():
            self.rng.shuffle(f)
        self.x = self.y = 0.0
        self.kurs = self.rng.uniform(0, 360)
        self.puls_um = 1.0
        self.ueberlast_bis = 0.0
        self.schmerz_um = -99.0
        self.gold = self.schmerz = self.ueberlast = 0
        self.zeiten: list[float] = []   # Sekunden je erreichtem Licht
        self._licht()

    # ── Welt ───────────────────────────────────────────────────────────
    def _licht(self) -> None:
        """Neues Licht im festen Abstand, wenn möglich außer Sicht: Wer nie abbiegt, kommt nicht an."""
        gut = None
        for _ in range(200):
            w = self.rng.uniform(0, 360)
            x, y = self.x + ABSTAND * math.cos(math.radians(w)), self.y + ABSTAND * math.sin(math.radians(w))
            if math.hypot(x, y) < RADIUS - 1.5:
                gut = (x, y)
                if abs(abweichung(w, self.kurs)) > 90:
                    break
        self.licht = gut or (0.0, 0.0)
        self.licht_t = self.t

    def sieht_licht(self) -> bool:
        w = math.degrees(math.atan2(self.licht[1] - self.y, self.licht[0] - self.x))
        return abs(abweichung(w, self.kurs)) <= SICHT

    def _bewegen(self, muskel: str) -> None:
        d = DREHUNG if (muskel == "links") != self.spiegel else -DREHUNG
        w = math.radians(self.kurs + d / 2)
        self.x += SCHRITT * math.cos(w)
        self.y += SCHRITT * math.sin(w)
        self.kurs = (self.kurs + d) % 360
        r = math.hypot(self.x, self.y)
        if r > RADIUS:
            self.x, self.y = self.x * RADIUS / r, self.y * RADIUS / r
            if self.t - self.schmerz_um > SCHMERZ_ZEIT:
                self.schmerz_um = self.t
                self.schmerz += 1
                self._welle(SCHMERZ, SCHMERZ_ZEIT)
        if math.hypot(self.licht[0] - self.x, self.licht[1] - self.y) <= NAH:
            self.zeiten.append(self.t - self.licht_t)
            self.gold += 1
            self._welle(GOLD, GOLD_ZEIT)
            self._licht()

    def _welle(self, wert: float, seit: float) -> None:
        for v in self.verb:
            if not v.still and self.t - v.benutzt <= seit:
                self._lernen(v, wert)

    # ── Lernen ─────────────────────────────────────────────────────────
    def _lernen(self, v: Verbindung, wert: float) -> None:
        if v.still:
            return
        v.staerke = min(MAX, max(MIN, v.staerke + wert))
        andere = [w for w in self.faeden[v.nach] if w is not v and not w.still]
        zu_viel = v.staerke + sum(w.staerke for w in andere) - BUDGET
        frei = sum(w.staerke - MIN for w in andere)
        if zu_viel > 0 and frei > 0:
            for w in andere:
                w.staerke -= (w.staerke - MIN) * min(1.0, zu_viel / frei)

    # ── Signale ────────────────────────────────────────────────────────
    def _ankunft(self, v: Verbindung) -> None:
        z = self.zellen[v.nach]
        if v.still:
            z.gesperrt_bis = self.t + SPERRE
            z.auto_um = z.pilot_um = None
            v.an = self.t
            return
        v.an, v.gehalten = self.t, z.haelt
        v.offen = self.t >= z.erschoepft_bis
        if not v.offen:
            return
        if v.staerke >= GEWOHNHEIT and not z.haelt and z.auto_um is None:
            z.auto_um = self.t + AUTO_NACH
        if z.pilot and z.pilot_um is None and v is max((w for w in self.faeden[z.id] if not w.still), key=lambda w: w.staerke):
            z.pilot_um = self.t + PILOT_NACH

    def _feuern(self, z: Zelle, art: str) -> bool:
        if self.t < max(z.erschoepft_bis, z.gesperrt_bis, self.ueberlast_bis):
            return False
        offen = [v for v in self.faeden[z.id] if v.offen]
        muede = False
        if art == "hand":
            preis = 1.0 if offen else 2.0
            if z.funken < preis:
                return False
            z.funken -= preis
            z.wild = [t for t in z.wild if self.t - t < WILD_ZEIT]
            if not offen:
                z.wild.append(self.t)
            muede = len(z.wild) > WILD_FREI
        z.erschoepft_bis = self.t + PAUSE * (4 if len(z.wild) > WILD_FREI + 1 else 2 if muede else 1)
        z.auto_um = z.pilot_um = None
        z.gefeuert += 1
        z.gewohnheit += art == "auto"
        for v in offen:
            v.offen = False
            if art != "pilot" and not muede and self.t - v.an >= ZU_FRUEH:
                v.benutzt = v.geprueft = self.t
                self._lernen(v, ANTWORT)
        if z.id in MUSKELN:
            self._bewegen(z.id)
        else:
            for v in self.verb:
                if v.von == z.id:
                    self._ankunft(v)
        if art == "hand" and not offen and not muede:
            self._pruefe_ueberlast()
        return True

    def _pruefe_ueberlast(self) -> None:
        wilde = [z for z in self.zellen.values() if len(z.wild) <= WILD_FREI and z.wild and self.t - z.wild[-1] <= UEBERLAST_ZEIT]
        if len(wilde) < UEBERLAST_ZELLEN:
            return
        self.ueberlast += 1
        self.ueberlast_bis = self.t + UEBERLAST_RUHE
        self.puls_um = max(self.puls_um, self.ueberlast_bis + 0.5)
        for z in self.zellen.values():
            z.auto_um = z.pilot_um = None
        for v in self.verb:
            v.offen, v.an = False, -99.0

    # ── von außen ──────────────────────────────────────────────────────
    def tippen(self, zelle: str) -> bool:
        return self._feuern(self.zellen[zelle], "hand")

    def halten(self, zelle: str, an: bool) -> None:
        z = self.zellen[zelle]
        z.haelt = an and z.funken > 0
        if z.haelt:
            z.auto_um = None
            for v in self.faeden[zelle]:
                v.gehalten = v.gehalten or v.offen

    def tick(self, dt: float) -> None:
        self.t += dt
        t = self.t
        if t >= self.puls_um:
            self.puls_um = t + PULS
            sinn = "licht" if self.sieht_licht() else "dunkel"
            self._ankunft(next(v for v in self.verb if v.von == "welt" and v.nach == sinn))
        for z in self.zellen.values():
            if z.haelt:
                z.funken = max(0.0, z.funken - dt)
                z.haelt = z.funken > 0
            else:
                z.funken = min(FUNKEN, z.funken + dt / FUNKE_ZEIT)
            if z.auto_um is not None and t >= z.auto_um:
                z.auto_um = None
                self._feuern(z, "auto")
            if z.pilot_um is not None and t >= z.pilot_um:
                z.pilot_um = None
                if z.pilot:
                    self._feuern(z, "pilot")
        for v in self.verb:
            if v.offen and t - v.an > LEUCHTEN:
                v.offen = False
                if not self.zellen[v.nach].pilot:
                    self._lernen(v, GEHALTEN if v.gehalten else UEBERGANGEN)
            if t - max(v.benutzt, v.geprueft) >= VERGESSEN_ZEIT:
                v.geprueft = t
                self._lernen(v, -1.0)

    def leuchtet(self, v: Verbindung) -> bool:
        return self.t - v.an <= (SPERRE if v.still else LEUCHTEN) and (v.still or v.offen)
