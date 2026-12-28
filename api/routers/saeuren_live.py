"""Live-Raum »Das blinde Becken« der Simulation »Säuren und Basen«.

Die Klasse neutralisiert gemeinsam ein abgedecktes Becken. Jede Person hat einen festen Platz in der Reihe;
daraus leitet ihr Gerät ab, durch welchen Indikator sie schaut. Reihum steht jemand an der Pumpe und gibt
Säure oder Lauge zu, und die Mehrheit entscheidet, wann der Schieber aufgeht.

Der Server rechnet keine Chemie und kennt keinen pH-Wert: Er führt nur die Liste der Ereignisse, jedes Gerät
rechnet daraus dasselbe Becken aus. Er nimmt keinen Freitext an, nur die Kennung des Falls, eine der festen
Mengen und Ja-Stimmen. Der Raum lebt im Speicher und ist mit der letzten Verbindung weg.
"""
import random
import re
import time
from collections import deque
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Verbindungen, beitreten
from ..ws_manager import receive_json

router = APIRouter(prefix="/api/saeuren", tags=["saeuren"])

TOOL_SLUG = "saeuren"
FALL = re.compile(r"^[a-z]{2,12}(-\d{1,6})?$")
STOFFE = ("hcl", "naoh")
MENGEN = (5, 1, 0.1, 0.02)
MAX_EREIGNISSE = 200
DOSIS_PAUSE = 1.0  # Sekunden zwischen zwei Zugaben, damit alle die Farbe sehen
RATE_MAX, RATE_FENSTER = 8, 1.0


@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    namen: dict = field(default_factory=dict)  # key -> Name
    lehrkraft: dict = field(default_factory=dict)  # key -> bool
    fall: str | None = None
    runde: int = 0
    reihe: list = field(default_factory=list)  # keys in der Reihenfolge der Plätze, bleibt bei kurzem Abriss stehen
    pumpe: str | None = None  # key der Person, die gerade dosiert
    ereignisse: list = field(default_factory=list)
    stimmen: set = field(default_factory=set)
    letzte_dosis: float = 0.0
    takte: dict = field(default_factory=dict)  # key -> deque der Zeiten

    def da(self) -> list[str]:
        """Verbundene Mitspielende ohne Leitung, in der Reihenfolge ihres Beitritts."""
        return [k for k in self.verb.keys() if not self.lehrkraft.get(k)]


_raeume: dict[str, Raum] = {}


def naechste(raum: Raum) -> str | None:
    """Wer nach der jetzigen Person an die Pumpe kommt: die nächste verbundene Person der Reihe."""
    da = set(raum.da())
    if not raum.reihe:
        return None
    ab = raum.reihe.index(raum.pumpe) + 1 if raum.pumpe in raum.reihe else 0
    return next((k for k in raum.reihe[ab:] + raum.reihe[:ab] if k in da), None)


def verteilen(raum: Raum) -> None:
    raum.reihe = raum.da()
    random.shuffle(raum.reihe)
    raum.pumpe = raum.reihe[0] if raum.reihe else None
    raum.stimmen.clear()


def _mehrheit(raum: Raum) -> bool:
    da = set(raum.da())
    raum.stimmen &= da
    return len(raum.stimmen) * 2 > len(da)


def _zustand(raum: Raum, key: str) -> dict:
    da = raum.da()
    return {
        "typ": "zustand", "leitung": raum.lehrkraft.get(key, False),
        "fall": raum.fall, "runde": raum.runde, "spieler": len(da),
        "platz": raum.reihe.index(key) if key in raum.reihe else None, "plaetze": len(raum.reihe),
        "pumpe": raum.namen.get(raum.pumpe) if raum.pumpe else None, "ichPumpe": key == raum.pumpe,
        "ereignisse": raum.ereignisse,
        "stimmen": len(raum.stimmen), "meineStimme": key in raum.stimmen,
    }


async def _senden_alle(raum: Raum) -> None:
    for key in raum.verb.keys():
        await raum.verb.an(key, _zustand(raum, key))


def _zu_schnell(raum: Raum, key: str, jetzt: float) -> bool:
    t = raum.takte.setdefault(key, deque())
    while t and jetzt - t[0] >= RATE_FENSTER:
        t.popleft()
    if len(t) >= RATE_MAX:
        return True
    t.append(jetzt)
    return False


def handeln(raum: Raum, key: str, n: dict, jetzt: float) -> bool:
    """Eine Nachricht anwenden; True, wenn sich der Zustand geändert hat."""
    typ, leitung = n.get("typ"), raum.lehrkraft.get(key, False)
    if leitung and typ == "start":
        fall = n.get("fall")
        if not isinstance(fall, str) or not FALL.fullmatch(fall):
            return False
        raum.fall, raum.ereignisse, raum.letzte_dosis = fall, [], 0.0
        raum.runde += 1
        verteilen(raum)
        return True
    if leitung and typ == "ende":
        raum.fall, raum.ereignisse, raum.pumpe = None, [], None
        raum.stimmen.clear()
        return True
    if raum.fall is None or len(raum.ereignisse) >= MAX_EREIGNISSE:
        return False
    if leitung and typ == "verteilen":
        verteilen(raum)
        return True
    if typ == "weiter" and (leitung or key == raum.pumpe):
        raum.pumpe = naechste(raum)
        return True
    if typ == "dosis" and key == raum.pumpe:
        liter = n.get("liter")
        if n.get("stoff") not in STOFFE or isinstance(liter, bool) or liter not in MENGEN:
            return False
        if jetzt - raum.letzte_dosis < DOSIS_PAUSE:
            return False
        raum.letzte_dosis = jetzt
        raum.ereignisse.append({"art": "dosis", "stoff": n["stoff"], "liter": liter, "von": raum.namen.get(key, "?")})
        raum.stimmen.clear()  # nach einer Zugabe gilt keine alte Stimme mehr
        raum.pumpe = naechste(raum)
        return True
    if typ == "stimme" and not leitung:
        if n.get("ja") is True:
            raum.stimmen.add(key)
        else:
            raum.stimmen.discard(key)
        if raum.stimmen and _mehrheit(raum):
            raum.ereignisse.append({"art": "schieber"})
            raum.stimmen.clear()
        return True
    return False


@router.websocket("/{code}/ws")
async def saeuren_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code, key = code.upper(), person.key

    raum = _raeume.setdefault(code, Raum())
    raum.namen[key] = person.name
    raum.lehrkraft[key] = person.lehrkraft
    raum.verb.dazu(key, websocket)
    if raum.fall and not person.lehrkraft:
        if key not in raum.reihe:
            raum.reihe.append(key)
        raum.pumpe = raum.pumpe or key
    await _senden_alle(raum)

    try:
        while True:
            n = await receive_json(websocket, db)
            if not isinstance(n, dict):
                continue
            jetzt = time.monotonic()
            if _zu_schnell(raum, key, jetzt):
                continue
            if n.get("typ") == "ping":
                await websocket.send_json({"typ": "pong", "c": n.get("c")})
            elif handeln(raum, key, n, jetzt):
                await _senden_alle(raum)
    except WebSocketDisconnect:
        pass
    finally:
        if raum.verb.weg(key, websocket):
            if raum.verb.leer():
                if _raeume.get(code) is raum:
                    _raeume.pop(code, None)
            else:
                raum.stimmen.discard(key)
                if raum.pumpe == key:
                    raum.pumpe = naechste(raum)
                await _senden_alle(raum)
