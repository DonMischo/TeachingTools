"""Live-Raum von »SCHLUND«: eine Arena für die Klasse, gerechnet auf dem Server (api/schlund_welt.py).

Handys schicken nur Richtung und Jet. Alle bekommen dieselbe Lage, dazu die Ereignisse seit ihrer letzten Nachricht.
Wer langsam empfängt, überspringt Lagen, aber keine Ereignisse. Der Raum nimmt keinen Freitext an, lebt im Speicher
und ist mit der letzten Verbindung weg. Regeln: docs/plan-schlund.md.
"""
import asyncio
import logging
import math
import random
import time
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Verbindungen, beitreten, zu_schnell
from ..schlund_welt import TAKT, Welt
from ..ws_manager import SENDE_FRIST, receive_json

router = APIRouter(prefix="/api/schlund", tags=["schlund"])
log = logging.getLogger(__name__)

TOOL_SLUG = "schlund"
MINDESTENS = 8               # so viele Löcher sind immer da, der Rest sind Bots
DAUERN = (120, 180, 300)
ZU_VIEL = 600                # so viele Ereignisse im Rückstand: dann lieber alles neu schicken
HOECHSTENS = 40              # Mitspielende


@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    lehrkraft: dict = field(default_factory=dict)
    namen: dict = field(default_factory=dict)
    welt: Welt = field(default_factory=lambda: Welt(random.getrandbits(32)))
    loch: dict = field(default_factory=dict)       # key -> Kennung des Lochs
    bekannt: set = field(default_factory=set)      # Kennungen, deren Namen schon verschickt sind
    phase: str = "frei"                            # frei | runde | ende
    rest: float = 0.0
    rueck: dict = field(default_factory=dict)      # key -> Ereignisse, die noch nicht verschickt sind; None = alles neu
    unterwegs: dict = field(default_factory=dict)
    takte: dict = field(default_factory=dict)
    lauf: object = None


_raeume: dict[str, Raum] = {}


def _besetze(raum: Raum) -> None:
    """Jede Person bekommt ein Loch, der Rest sind Bots."""
    for key in raum.verb.keys():
        if not raum.lehrkraft.get(key) and key not in raum.loch and len(raum.loch) < HOECHSTENS:
            raum.loch[key] = raum.welt.dazu(raum.namen[key]).id
    raum.welt.bots_auf(MINDESTENS)


def _neue_welt(raum: Raum) -> None:
    raum.welt, raum.loch = Welt(random.getrandbits(32)), {}
    _besetze(raum)
    raum.rueck = {k: None for k in raum.verb.keys()}


def handeln(raum: Raum, key: str, n: dict) -> None:
    typ = n.get("typ")
    if raum.lehrkraft.get(key):
        if typ == "start" and n.get("dauer") in DAUERN and raum.phase != "runde":
            raum.phase, raum.rest = "runde", float(n["dauer"])
            _neue_welt(raum)
        elif typ == "stopp" and raum.phase == "runde":
            raum.phase, raum.rest = "ende", 0.0
        elif typ == "frei" and raum.phase == "ende":
            raum.phase = "frei"
            _neue_welt(raum)
        return
    q = raum.welt.loecher.get(raum.loch.get(key))
    x, y = n.get("x"), n.get("y")
    if typ != "z" or q is None or raum.phase == "ende" or not all(type(v) in (int, float) and math.isfinite(v) for v in (x, y)):
        return
    x, y = max(-1.0, min(1.0, x)), max(-1.0, min(1.0, y))
    d = math.sqrt(x * x + y * y)
    q.zx, q.zy = (x / d, y / d) if d > 1 else (x, y)
    q.jet = n.get("j") is True


def rangliste(raum: Raum) -> list[list]:
    """Name, größte Masse der Runde, verschluckte Löcher, Bot. Höchstens zehn."""
    reihe = sorted(raum.welt.loecher.values(), key=lambda q: -q.hoch)
    return [[q.name, round(q.hoch), q.beute, q.bot, q.id] for q in reihe[:10]]


def nachricht(raum: Raum, key: str) -> dict:
    """Die nächste Nachricht an diese Person; ihre gesammelten Ereignisse gelten damit als verschickt."""
    ereignisse, w = raum.rueck.get(key), raum.welt
    n = {"typ": "l", "t": w.takt, "h": w.lage(), "w": round(w.weit, 1), "ph": raum.phase, "rest": math.ceil(raum.rest)}
    if ereignisse is None or len(ereignisse) > ZU_VIEL:
        n |= {"voll": w.alle_sterne(), "wer": {q.id: [q.name, q.bot] for q in w.loecher.values()}, "ich": raum.loch.get(key),
              "nova": [round(w.nova[1], 2), round(w.nova[2], 2), round(w.nova[0], 2)] if w.nova else None}
    elif ereignisse:
        n["e"] = ereignisse
    if raum.phase == "ende" or w.takt % 15 == 0 or ereignisse is None:
        n["rang"] = rangliste(raum)
        n["leute"] = len(raum.loch)
    raum.rueck[key] = []
    return n


def takt(raum: Raum, dt: float = TAKT) -> None:
    if raum.phase == "ende":
        return
    _besetze(raum)
    raum.welt.schritt(dt)
    neu, raum.welt.neu = raum.welt.neu, []
    if set(raum.welt.loecher) != raum.bekannt:
        raum.bekannt = set(raum.welt.loecher)
        neu.append(["wer", {q.id: [q.name, q.bot] for q in raum.welt.loecher.values()}])
    for key, alt in raum.rueck.items():
        if alt is not None and len(alt) <= ZU_VIEL:
            alt.extend(neu)
    if raum.phase == "runde":
        raum.rest -= dt
        if raum.rest <= 0:
            raum.phase, raum.rest = "ende", 0.0


def _verteile(raum: Raum) -> None:
    for key in raum.verb.keys():
        if key in raum.unterwegs:
            continue

        async def senden(key=key, msg=nachricht(raum, key)):
            try:
                await asyncio.wait_for(raum.verb.an(key, msg), SENDE_FRIST)
            except asyncio.TimeoutError:
                if key in raum.rueck:
                    raum.rueck[key] = None
            finally:
                raum.unterwegs.pop(key, None)

        raum.unterwegs[key] = asyncio.create_task(senden())


async def _lauf(code: str, raum: Raum) -> None:
    soll, ende_seit = time.monotonic(), 0
    while _raeume.get(code) is raum:
        soll += TAKT
        warten = soll - time.monotonic()
        if warten < -0.5:                       # weit im Rückstand: nicht aufholen, sondern weiter ab jetzt
            soll = time.monotonic()
        await asyncio.sleep(max(0.005, warten))
        try:
            takt(raum)
            ende_seit = ende_seit + 1 if raum.phase == "ende" else 0
            if ende_seit < 2 or ende_seit % 15 == 0:   # am Ende steht alles still, einmal je Sekunde genügt
                _verteile(raum)
        except Exception:
            log.exception("Schlund-Raum %s", code)


@router.websocket("/{code}/ws")
async def schlund_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code, key = code.upper(), person.key

    raum = _raeume.setdefault(code, Raum())
    raum.lehrkraft[key], raum.namen[key] = person.lehrkraft, person.name
    raum.verb.dazu(key, websocket)
    raum.rueck[key] = None                      # ein neues Fenster braucht den ganzen Stand
    if raum.phase != "ende":
        _besetze(raum)
    if raum.lauf is None:
        raum.lauf = asyncio.create_task(_lauf(code, raum))

    try:
        while True:
            n = await receive_json(websocket, db)
            if isinstance(n, dict) and not zu_schnell(raum.takte, key, 25):
                handeln(raum, key, n)
    except WebSocketDisconnect:
        pass
    finally:
        if raum.verb.weg(key, websocket):
            raum.rueck.pop(key, None)
            if raum.phase != "ende":            # die Siegerehrung behält auch, wer schon weg ist
                raum.welt.loecher.pop(raum.loch.pop(key, None), None)
            if raum.verb.leer() and _raeume.get(code) is raum:
                _raeume.pop(code, None)
