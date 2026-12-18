"""Live-Raum des Physiklabors: Ketten in der Klasse teilen.

Wer eine Kette gebaut hat, stellt sie in die Kettenbörse der Sitzung; die anderen sehen, von wem sie
ist und was darin steckt, und laden sich eine eigene Kopie.

Sicherheit: Es gibt keinen Freitext. Eine geteilte Kette darf nur aus kurzen Kennungen
(`^[A-Za-z0-9_.:-]{1,48}$`), Zahlen, Wahrheitswerten, Listen und Objekten bestehen — kein Titel, keine
Beschriftung. Was darüber hinausgeht, wird abgelehnt, nicht bereinigt. Der Server kennt die Teile nicht;
die Oberfläche liest jede Kette beim Laden nachsichtig (`aufbauAusJSON`). Eine Person hat höchstens eine
Kette im Raum, eine neue ersetzt die alte. Die Leitung kann Ketten entfernen. Der Raum lebt im Speicher
und ist mit der letzten Verbindung weg.
"""
import json
import re
import time
from collections import deque
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Verbindungen, beitreten
from ..ws_manager import receive_json

router = APIRouter(prefix="/api/physik", tags=["physik"])

TOOL_SLUG = "physik"
KENNUNG = re.compile(r"^[A-Za-z0-9_.:-]{1,48}$")
MAX_BYTES = 40_000
MAX_TIEFE = 8
MAX_TEILE, MAX_VERBINDER = 60, 120
MAX_KETTEN = 40
TEILEN_PAUSE = 2.0  # Sekunden zwischen zwei Teilen derselben Person
RATE_MAX, RATE_FENSTER = 8, 1.0


# ── reine Funktionen ───────────────────────────────────────────────────

def _frei_von_text(x, tiefe: int = 0) -> bool:
    """Nur Kennungen, Zahlen, Wahrheitswerte, Listen und Objekte mit Kennungen als Schlüssel."""
    if tiefe > MAX_TIEFE:
        return False
    if x is None or isinstance(x, bool):
        return True
    if isinstance(x, (int, float)):
        return x == x and abs(x) < 1e9  # kein NaN, nichts Absurdes
    if isinstance(x, str):
        return KENNUNG.fullmatch(x) is not None
    if isinstance(x, list):
        return len(x) <= 400 and all(_frei_von_text(v, tiefe + 1) for v in x)
    if isinstance(x, dict):
        return len(x) <= 60 and all(
            isinstance(k, str) and KENNUNG.fullmatch(k) is not None and _frei_von_text(v, tiefe + 1)
            for k, v in x.items()
        )
    return False


def kette_pruefen(roh) -> dict | None:
    """Die Kette ohne Titel, wenn sie gültig und klein genug ist; sonst None."""
    if not isinstance(roh, dict) or roh.get("version") != 2:
        return None
    teile, verbinder = roh.get("teile"), roh.get("verbinder")
    if not isinstance(teile, list) or not isinstance(verbinder, list):
        return None
    if not 1 <= len(teile) <= MAX_TEILE or len(verbinder) > MAX_VERBINDER:
        return None
    kette = {k: v for k, v in roh.items() if k != "titel"}
    if not _frei_von_text(kette):
        return None
    if len(json.dumps(kette, separators=(",", ":"))) > MAX_BYTES:
        return None
    if not all(isinstance(t, dict) and isinstance(t.get("art"), str) for t in teile):
        return None
    return kette


def zusammensetzung(kette: dict) -> dict:
    """Die Arten der Teile mit ihrer Zahl, etwa {"kugel": 1, "brett": 2} — was die Börse anzeigt."""
    z: dict = {}
    for t in kette["teile"]:
        z[t["art"]] = z.get(t["art"], 0) + 1
    return z


# ── Raum ───────────────────────────────────────────────────────────────

@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    namen: dict = field(default_factory=dict)  # key -> Name
    lehrkraft: dict = field(default_factory=dict)  # key -> bool
    ketten: dict = field(default_factory=dict)  # key -> {"kette", "t", "nr"}
    nr: int = 0
    takte: dict = field(default_factory=dict)  # key -> deque der Zeiten
    zuletzt_geteilt: dict = field(default_factory=dict)  # key -> Zeit


_raeume: dict[str, Raum] = {}


def _liste(raum: Raum) -> list[dict]:
    """Die Börse ohne die Ketten selbst: wer, wie viele Teile, woraus."""
    return [
        {"id": e["nr"], "von": raum.namen.get(k, "?"), "meine": False, "key": k,
         "teile": len(e["kette"]["teile"]), "arten": zusammensetzung(e["kette"]), "t": e["t"]}
        for k, e in sorted(raum.ketten.items(), key=lambda kv: -kv[1]["nr"])
    ]


def _zustand(raum: Raum, key: str) -> dict:
    ketten = _liste(raum)
    for k in ketten:
        k["meine"] = k["key"] == key
        del k["key"]  # Schlüssel der anderen sieht niemand
    return {"typ": "zustand", "du": key, "leitung": raum.lehrkraft.get(key, False), "ketten": ketten}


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


def _kette_von_id(raum: Raum, nr) -> tuple[str, dict] | None:
    for k, e in raum.ketten.items():
        if e["nr"] == nr:
            return k, e
    return None


@router.websocket("/{code}/ws")
async def physik_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code = code.upper()
    key, leitung = person.key, person.lehrkraft

    raum = _raeume.setdefault(code, Raum())
    raum.namen[key] = person.name
    raum.lehrkraft[key] = leitung
    raum.verb.dazu(key, websocket)
    await _senden_alle(raum)

    try:
        while True:
            n = await receive_json(websocket, db)
            if not isinstance(n, dict):
                continue
            jetzt = time.monotonic()
            if _zu_schnell(raum, key, jetzt):
                continue
            typ = n.get("typ")
            aenderung = False
            if typ == "ping":
                await websocket.send_json({"typ": "pong", "c": n.get("c")})
            elif typ == "teilen":
                kette = kette_pruefen(n.get("kette"))
                if kette is None:
                    await raum.verb.an(key, {"typ": "fehler", "grund": "ungueltig"})
                elif jetzt - raum.zuletzt_geteilt.get(key, -TEILEN_PAUSE) < TEILEN_PAUSE:
                    await raum.verb.an(key, {"typ": "fehler", "grund": "zu_schnell"})
                elif key not in raum.ketten and len(raum.ketten) >= MAX_KETTEN:
                    await raum.verb.an(key, {"typ": "fehler", "grund": "voll"})
                else:
                    raum.nr += 1
                    raum.ketten[key] = {"kette": kette, "t": int(time.time()), "nr": raum.nr}
                    raum.zuletzt_geteilt[key] = jetzt
                    aenderung = True
            elif typ == "zurueck":
                aenderung = raum.ketten.pop(key, None) is not None
            elif typ == "holen":
                treffer = _kette_von_id(raum, n.get("id"))
                if treffer:
                    await websocket.send_json({"typ": "kette", "id": n["id"], "von": raum.namen.get(treffer[0], "?"),
                                               "kette": treffer[1]["kette"]})
            elif typ == "entfernen" and leitung:
                treffer = _kette_von_id(raum, n.get("id"))
                if treffer:
                    del raum.ketten[treffer[0]]
                    aenderung = True
            elif typ == "leeren" and leitung:
                aenderung = bool(raum.ketten)
                raum.ketten.clear()
            if aenderung:
                await _senden_alle(raum)
    except WebSocketDisconnect:
        pass
    finally:
        if raum.verb.weg(key, websocket):
            if raum.verb.leer():
                if _raeume.get(code) is raum:
                    _raeume.pop(code, None)
            else:
                await _senden_alle(raum)
