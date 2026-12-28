"""Live-Raum von »SATT«: Der Raum ist ein Wald, jedes Handy ein Bestand einer Art.

Der Server rechnet den Wald (api/satt_wald.py), die Handys schicken nur ihre Wahl. Kein Handy erfährt, von wem es
gefressen wird, und der Beamer zeigt nie, wer was gewählt hat. Der Raum nimmt keinen Freitext an, lebt im Speicher und
ist mit der letzten Verbindung weg. Regeln und Ablauf: docs/plan-satt.md.
"""
import asyncio
import copy
import logging
import math
import random
import time
from collections import Counter
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Verbindungen, beitreten, schicke_neues, zu_schnell
from ..satt_wald import ARTEN, PFLANZEN, PILZ, Wald, aufstellen, computer_wahl, dazu
from ..ws_manager import receive_json

router = APIRouter(prefix="/api/satt", tags=["satt"])
log = logging.getLogger(__name__)

TOOL_SLUG = "satt"
JAHRE = 16
ZEIT = {"wahl": 20.0, "druck": 5.0, "wette": 25.0}
MINDESTENS = 4.0            # so lange läuft eine Wahl oder Wette auch, wenn alle fertig sind
TAKT = 0.2
RUNDEN = ("wald", "fehlt", "duerre")
WENDE = 4                   # nach diesem Jahr fehlt die Art, oder die Dürre beginnt
DUERRE_BIS = 10
FOLGE_JAHRE = 6             # so lange danach wird mit dem Zwilling verglichen, welche Art am stärksten verlor


@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    lehrkraft: dict = field(default_factory=dict)
    phase: str = "lobby"  # lobby | wahl | druck | wette | ende
    pause: bool = False
    t: float = 0.0        # Zeit in dieser Phase
    runde: str = "wald"
    raus: str = "maus"
    wald: Wald | None = None
    zwilling: Wald | None = None                  # derselbe Wald ab der Wende, ohne den Eingriff
    gewaehlt: set = field(default_factory=set)
    aktiv: dict = field(default_factory=dict)     # key -> Jahr der letzten eigenen Wahl
    wetten: dict = field(default_factory=dict)    # key -> Art
    takte: dict = field(default_factory=dict)
    zuletzt: dict = field(default_factory=dict)
    unterwegs: dict = field(default_factory=dict)
    lauf: object = None

    def da(self) -> list[str]:
        return [k for k in self.verb.keys() if not self.lehrkraft.get(k)]

    def wesen(self, key: str):
        return next((w for w in self.wald.wesen if w.key == key), None) if self.wald else None

    def warten_auf(self) -> list[str]:
        """Auf wen die Runde wartet: alle, die da sind und in den letzten zwei Jahren selbst gewählt haben."""
        return [k for k in self.da() if self.wald.jahr_nr - self.aktiv.get(k, -9) <= 2]


_raeume: dict[str, Raum] = {}


# ── Ablauf ─────────────────────────────────────────────────────────────

def _phase(raum: Raum, phase: str) -> None:
    raum.phase, raum.t = phase, 0.0
    if phase == "wahl":
        raum.gewaehlt.clear()


def start(raum: Raum, runde: str, raus: str) -> None:
    raum.runde, raum.raus, raum.pause = runde, raus, False
    raum.wald, raum.zwilling = aufstellen(raum.da(), random.Random()), None
    raum.aktiv = {k: 0 for k in raum.da()}
    raum.wetten = {}
    _phase(raum, "wahl")


def _zwilling_waehlt(raum: Raum) -> None:
    """Im Zwilling gelten dieselben Entscheidungen, solange ein Bestand dort noch zur selben Art gehört."""
    for hier, dort in zip(raum.wald.wesen, raum.zwilling.wesen):
        gleich = hier.art == dort.art
        dort.wahl = hier.wahl if gleich else computer_wahl(dort, raum.zwilling, raum.zwilling.rng)
        dort.lieber = hier.lieber if gleich else 0


def _jahr(raum: Raum) -> None:
    wald = raum.wald
    for w in wald.wesen:
        if w.key is None or w.key not in raum.gewaehlt:
            w.wahl = computer_wahl(w, wald)
            w.lieber = 0
    if raum.zwilling:
        _zwilling_waehlt(raum)
        raum.zwilling.jahr()
    wald.jahr()
    if raum.runde != "wald" and wald.jahr_nr == WENDE:
        raum.zwilling = copy.deepcopy(wald)
    if raum.runde == "duerre":
        wald.duerre = WENDE <= wald.jahr_nr < DUERRE_BIS
    if raum.runde == "fehlt" and wald.jahr_nr == WENDE:
        wald.verschwinden(raum.raus)
    _phase(raum, "druck")


def weiter(raum: Raum) -> None:
    """Die nächste Phase, von der Uhr oder von der Lehrkraft."""
    if raum.phase == "wahl":
        _jahr(raum)
    elif raum.phase == "druck":
        if raum.wald.jahr_nr >= JAHRE:
            _phase(raum, "ende")
        elif raum.runde != "wald" and raum.wald.jahr_nr == WENDE:
            _phase(raum, "wette")
        else:
            _phase(raum, "wahl")
    elif raum.phase == "wette":
        _phase(raum, "wahl")


def schritt(raum: Raum, dt: float) -> None:
    if raum.pause or raum.phase not in ZEIT:
        return
    raum.t += dt
    fertig = raum.gewaehlt if raum.phase == "wahl" else set(raum.wetten) if raum.phase == "wette" else set()
    leute = raum.warten_auf()
    alle = bool(leute) and raum.phase != "druck" and set(leute) <= fertig
    if raum.t >= ZEIT[raum.phase] or (alle and raum.t >= MINDESTENS):
        weiter(raum)


def einbruch(raum: Raum) -> str | None:
    """Die Art, die der Eingriff am meisten kostete: verglichen mit dem Zwilling, nicht mit dem Stand davor.

    Der Vergleich mit dem Stand davor gäbe der Dürre die Schuld an Schwankungen, die ohnehin gekommen wären.
    None, solange die Folgejahre nicht gelaufen sind.
    """
    if not raum.zwilling or raum.wald.jahr_nr < WENDE + FOLGE_JAHRE:
        return None

    def summe(wald: Wald, art: str) -> int:
        return sum(s[art] for s in wald.verlauf[WENDE + 1:WENDE + FOLGE_JAHRE + 1])

    arten = [a for a in ARTEN if not (raum.runde == "fehlt" and a == raum.raus) and summe(raum.zwilling, a) >= 10 * FOLGE_JAHRE]
    return min(arten, key=lambda a: summe(raum.wald, a) / summe(raum.zwilling, a), default=None)


# ── Nachrichten ────────────────────────────────────────────────────────

def _drei(x) -> bool:
    return isinstance(x, int) and not isinstance(x, bool) and 0 <= x <= 2


def handeln(raum: Raum, key: str, n: dict) -> None:
    typ = n.get("typ")
    if raum.lehrkraft.get(key):
        if typ == "start" and raum.phase in ("lobby", "ende") and raum.da():
            runde, raus = n.get("runde"), n.get("raus", "maus")
            if isinstance(runde, str) and runde in RUNDEN and isinstance(raus, str) and raus in ARTEN:
                start(raum, runde, raus)
        elif typ == "pause" and raum.phase in ZEIT:
            raum.pause = n.get("an") is True
        elif typ == "weiter" and not raum.pause and raum.phase in ZEIT:
            weiter(raum)
        elif typ == "ende" and raum.phase in ZEIT:
            raum.pause = False
            _phase(raum, "ende")
        elif typ == "lobby" and raum.phase == "ende":
            raum.wald = raum.zwilling = None
            _phase(raum, "lobby")
        return
    w = raum.wesen(key)
    if w is None or raum.pause:
        return
    if raum.phase == "wahl" and typ == "wahl" and _drei(n.get("wahl")):
        w.wahl = n["wahl"]
        raum.gewaehlt.add(key)
        raum.aktiv[key] = raum.wald.jahr_nr
    elif raum.phase == "wahl" and typ == "lieber" and _drei(n.get("lieber")) and w.art != PILZ and w.art not in PFLANZEN:
        w.lieber = n["lieber"]
    elif raum.phase == "wette" and typ == "wette":
        art = n.get("art")
        if isinstance(art, str) and art in ARTEN and not (raum.runde == "fehlt" and art == raum.raus):
            raum.wetten[key] = art
            raum.aktiv[key] = raum.wald.jahr_nr


def _rest(raum: Raum) -> int:
    return math.ceil(max(0.0, ZEIT.get(raum.phase, 0.0) - raum.t))


def _kopf(raum: Raum) -> dict:
    return {"phase": raum.phase, "pause": raum.pause, "rest": _rest(raum), "spieler": len(raum.da()), "jahre": JAHRE,
            "jahr": raum.wald.jahr_nr if raum.wald else 0, "runde": raum.runde,
            "raus": raum.raus if raum.runde == "fehlt" and raum.wald and raum.wald.jahr_nr >= WENDE else None}


def sicht_wesen(raum: Raum, key: str) -> dict:
    """Was ein Handy weiß: der eigene Bestand, die eigene Nahrung, und wie viel verschwand. Nie, an wen."""
    w, n = raum.wesen(key), {"typ": "ich", **_kopf(raum), "ich": None}
    if w is None:
        return n
    frueher = [x[0] for x in w.verlauf]
    n["ich"] = {
        "art": w.art, "wert": w.wert,
        "vorher": w.verlauf[-2][1] if len(w.verlauf) > 1 else 100,
        "wahl": w.wahl if key in raum.gewaehlt else None, "lieber": w.lieber,
        "geholt": round(w.geholt, 2), "satt": round(w.satt, 2),
        "wurzel": round(100 * w.wurzel / w.start) if w.wurzel else 0,
        "nahrung": [{"art": a, "wert": round(100 * raum.wald.masse(a) / ARTEN[a]["start"])}
                    for a in ARTEN.get(w.art, {}).get("frisst", ())],
        "war": frueher[-2] if len(frueher) > 1 and frueher[-2] != w.art else None,
        "wette": raum.wetten.get(key),
    }
    if raum.phase == "ende":
        n["ich"] |= {"verlauf": w.verlauf, "antwort": einbruch(raum)}
    return n


def sicht_buehne(raum: Raum) -> dict:
    """Der Beamer: der Wald. Keine Namen und keine einzelne Wahl, nur wie viele schon fertig sind."""
    n = {"typ": "buehne", **_kopf(raum), "wald": None, "fertig": 0, "von": 0}
    if not raum.wald:
        return n
    leute = raum.warten_auf()
    fertig = raum.gewaehlt if raum.phase == "wahl" else raum.wetten
    n |= {"fertig": sum(k in fertig for k in leute), "von": len(leute),
          "wald": {"stand": raum.wald.stand(), "pilze": len(raum.wald.von(PILZ)), "duerre": raum.wald.duerre}}
    if raum.phase == "ende":
        n["rueckblick"] = {
            "verlauf": raum.wald.verlauf,
            "ohne": raum.zwilling.verlauf[WENDE:] if raum.zwilling else None,  # ab der Wende, ohne den Eingriff
            "fluss": [{"von": f, "nach": a, "menge": round(m)} for (f, a), m in raum.wald.fluss.items()],
            "zuwachs": [round(raum.wald.zuwachs[s]) for s in (1, 2, 3)],
            "wetten": dict(Counter(raum.wetten.values())), "antwort": einbruch(raum),
            "wende": WENDE if raum.runde != "wald" else None,
            "duerre": [WENDE, DUERRE_BIS] if raum.runde == "duerre" else None,
        }
    return n


def _verteile(raum: Raum) -> None:
    buehne = sicht_buehne(raum)
    for key in raum.verb.keys():
        schicke_neues(raum, key, buehne if raum.lehrkraft.get(key) else sicht_wesen(raum, key))


async def _lauf(code: str, raum: Raum) -> None:
    vorher = time.monotonic()
    while _raeume.get(code) is raum:
        await asyncio.sleep(TAKT)
        jetzt = time.monotonic()
        try:
            schritt(raum, min(1.0, jetzt - vorher))
            _verteile(raum)
        except Exception:
            log.exception("SATT-Raum %s", code)
        vorher = jetzt


@router.websocket("/{code}/ws")
async def satt_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code, key = code.upper(), person.key

    raum = _raeume.setdefault(code, Raum())
    raum.lehrkraft[key] = person.lehrkraft
    raum.verb.dazu(key, websocket)
    for slot in [s for s in raum.zuletzt if s[0] == key]:  # ein neues Fenster braucht den ganzen Stand
        raum.zuletzt.pop(slot)
    if not person.lehrkraft and raum.phase in ZEIT and raum.wesen(key) is None:
        dazu(raum.wald, key)
        raum.aktiv[key] = raum.wald.jahr_nr
    if raum.lauf is None:
        raum.lauf = asyncio.create_task(_lauf(code, raum))

    try:
        while True:
            n = await receive_json(websocket, db)
            if isinstance(n, dict) and not zu_schnell(raum.takte, key):
                handeln(raum, key, n)
    except WebSocketDisconnect:
        pass
    finally:
        if raum.verb.weg(key, websocket) and raum.verb.leer() and _raeume.get(code) is raum:
            _raeume.pop(code, None)
