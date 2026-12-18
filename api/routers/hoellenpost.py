"""Live-Raum der Simulation »Höllenpost«: Teufel gegen Engel.

Die Klasse spielt die Fälle der Höllenpost gemeinsam in zwei Teams. Das Team Teufel wählt unter
vorbereiteten Tricks den schlimmsten, danach wählt das Team Engel unter vorbereiteten Rettungen die
beste. Am Ende stimmt die ganze Klasse über Regelsätze ab, die Gewinner werden das Klassenplakat.

Sicherheit: Der Server kennt keinen Inhalt, er verarbeitet nur Kennungen (`^[a-z0-9-]{1,32}$`).
Schüler·innen wählen unter Vorgegebenem; kein Text von Schüler·innen wird gespeichert oder weitergegeben.
Namen sieht nur die Leitung, und sie sieht nie, was eine einzelne Person gewählt hat. Der Raum lebt im
Speicher und ist mit der letzten Verbindung weg.
"""
import re
import time
from collections import deque
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Verbindungen, beitreten
from ..ws_manager import receive_json

router = APIRouter(prefix="/api/hoellenpost", tags=["hoellenpost"])

TOOL_SLUG = "hoellenpost"
TEAMS = ("teufel", "engel")
ID_MUSTER = re.compile(r"^[a-z0-9-]{1,32}$")
OPTIONEN_MIN, OPTIONEN_MAX = 2, 8
REGEL_STIMMEN = 3
PLAKAT_REGELN = 5
RATE_MAX, RATE_FENSTER = 5, 1.0  # höchstens 5 Nachrichten je Sekunde und Person


# ── reine Funktionen ───────────────────────────────────────────────────

def gueltige_id(x) -> bool:
    return isinstance(x, str) and ID_MUSTER.fullmatch(x) is not None


def gueltige_optionen(optionen) -> list[str] | None:
    """2 bis 8 verschiedene gültige Kennungen, sonst None."""
    if not isinstance(optionen, list) or not OPTIONEN_MIN <= len(optionen) <= OPTIONEN_MAX:
        return None
    if not all(gueltige_id(o) for o in optionen) or len(set(optionen)) != len(optionen):
        return None
    return list(optionen)


def neues_team(teams: dict) -> str:
    """Das kleinere Team; bei Gleichstand »teufel«."""
    teufel = sum(1 for t in teams.values() if t == "teufel")
    engel = sum(1 for t in teams.values() if t == "engel")
    return "engel" if engel < teufel else "teufel"


def auszaehlen(optionen: list[str], stimmen: dict) -> tuple[str, dict]:
    """(Sieger, Zählung je Option). Die meisten Stimmen gewinnen, bei Gleichstand die frühere Option,
    ohne Stimmen die erste. Stimmen für Kennungen außerhalb der Optionen zählen nicht."""
    zaehlung = {o: 0 for o in optionen}
    for wahl in stimmen.values():
        if wahl in zaehlung:
            zaehlung[wahl] += 1
    sieger = optionen[0]
    for o in optionen:
        if zaehlung[o] > zaehlung[sieger]:
            sieger = o
    return sieger, zaehlung


def regelwahl_pruefen(optionen: list[str], wahl) -> list[str] | None:
    """Die Regelstimme einer Person: höchstens 3 verschiedene Kennungen aus den Optionen, sonst None."""
    if not isinstance(wahl, list):
        return None
    if not all(isinstance(w, str) and w in optionen for w in wahl):
        return None
    ids = list(dict.fromkeys(wahl))
    return ids if len(ids) <= REGEL_STIMMEN else None


def regel_ergebnis(optionen: list[str], stimmen: dict) -> list[dict]:
    """Die Optionen nach Stimmen (Gleichstand in Reihenfolge der Optionen), die besten 5 als [{id, n}]."""
    n = {o: 0 for o in optionen}
    for wahl in stimmen.values():
        for w in wahl:
            if w in n:
                n[w] += 1
    sortiert = sorted(optionen, key=lambda o: (-n[o], optionen.index(o)))
    return [{"id": o, "n": n[o]} for o in sortiert[:PLAKAT_REGELN]]


# ── Raum ───────────────────────────────────────────────────────────────

@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    namen: dict = field(default_factory=dict)  # key -> Name
    lehrkraft: dict = field(default_factory=dict)  # key -> bool
    reihenfolge: list = field(default_factory=list)  # keys in Beitrittsreihenfolge
    team: dict = field(default_factory=dict)  # key -> "teufel" | "engel" (nur Spieler·innen)
    phase: str = "lobby"  # lobby | stoeren | retten | ergebnis | regeln | plakat
    runde: dict | None = None  # {fall, stoerungen, rettungen, stimmen, trick, rettung}
    verlauf: list = field(default_factory=list)
    regeln: dict | None = None  # {optionen, stimmen, ergebnis}
    takte: dict = field(default_factory=dict)  # key -> deque der Zeiten


_raeume: dict[str, Raum] = {}


def _spieler(raum: Raum) -> list[str]:
    return [k for k in raum.reihenfolge if not raum.lehrkraft.get(k) and k in raum.team]


def _da(raum: Raum, key: str) -> bool:
    return key in raum.verb.keys()


def _im_team(raum: Raum, team: str) -> list[str]:
    return [k for k in _spieler(raum) if raum.team[k] == team and _da(raum, k)]


def _abstimmendes_team(raum: Raum) -> str | None:
    return {"stoeren": "teufel", "retten": "engel"}.get(raum.phase)


def _optionen(raum: Raum) -> list[str]:
    if not raum.runde:
        return []
    if raum.phase == "stoeren":
        return raum.runde["stoerungen"]
    if raum.phase == "retten":
        return raum.runde["rettungen"]
    return []


def _zustand(raum: Raum, key: str) -> dict:
    leitung = raum.lehrkraft.get(key, False)
    team = raum.team.get(key)
    z: dict = {
        "typ": "zustand", "du": key, "phase": raum.phase,
        "rolle": "leitung" if leitung else (team or "zuschauer"),
        "teams": {t: len(_im_team(raum, t)) for t in TEAMS},
        "verlauf": raum.verlauf,
    }
    if raum.runde and raum.phase in ("stoeren", "retten", "ergebnis"):
        r = raum.runde
        z["fall"] = r["fall"]
        z["optionen"] = _optionen(raum)
        z["trick"] = r["trick"]
        z["rettung"] = r["rettung"]
        z["meineStimme"] = r["stimmen"].get(key)
        voten = _abstimmendes_team(raum)
        if voten:
            mitglieder = _im_team(raum, voten)
            z["abgestimmt"] = {"n": sum(1 for k in mitglieder if k in r["stimmen"]), "von": len(mitglieder)}
            if leitung:
                z["zaehlung"] = auszaehlen(_optionen(raum), r["stimmen"])[1]
    if raum.regeln and raum.phase in ("regeln", "plakat"):
        g = raum.regeln
        z["regeln"] = {
            "optionen": g["optionen"],
            "meine": g["stimmen"].get(key, []),
            "gestimmt": len(g["stimmen"]),
            "von": len([k for k in _spieler(raum) if _da(raum, k)]),
        }
        if raum.phase == "plakat":
            z["regeln"]["ergebnis"] = g["ergebnis"]
    if leitung:
        r = raum.runde or {}
        hat = set(r.get("stimmen", {})) if raum.phase in ("stoeren", "retten") else (
            set(raum.regeln["stimmen"]) if raum.regeln and raum.phase == "regeln" else set())
        z["spieler"] = [
            {"key": k, "name": raum.namen.get(k, "?"), "team": raum.team[k], "da": _da(raum, k), "gestimmt": k in hat}
            for k in _spieler(raum)
        ]
    return z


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


def _starten(raum: Raum, fall, stoerungen, rettungen) -> str | None:
    """Startet einen Fall; gibt einen Fehlergrund zurück oder None."""
    s, r = gueltige_optionen(stoerungen), gueltige_optionen(rettungen)
    if not gueltige_id(fall) or s is None or r is None:
        return "ungueltig"
    if not _im_team(raum, "teufel") or not _im_team(raum, "engel"):
        return "zu_wenig"
    raum.runde = {"fall": fall, "stoerungen": s, "rettungen": r, "stimmen": {}, "trick": None, "rettung": None}
    raum.regeln = None
    raum.phase = "stoeren"
    return None


def _weiter(raum: Raum) -> None:
    r = raum.runde
    if raum.phase == "stoeren" and r:
        r["trick"], r["zaehlungTrick"] = auszaehlen(r["stoerungen"], r["stimmen"])
        r["stimmen"] = {}
        raum.phase = "retten"
    elif raum.phase == "retten" and r:
        r["rettung"], zaehlung = auszaehlen(r["rettungen"], r["stimmen"])
        raum.verlauf.append({
            "fall": r["fall"], "trick": r["trick"], "rettung": r["rettung"],
            "stimmenTrick": r["zaehlungTrick"], "stimmenRettung": zaehlung,
        })
        raum.phase = "ergebnis"
    elif raum.phase == "regeln" and raum.regeln:
        raum.regeln["ergebnis"] = regel_ergebnis(raum.regeln["optionen"], raum.regeln["stimmen"])
        raum.phase = "plakat"


@router.websocket("/{code}/ws")
async def hoellenpost_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code = code.upper()
    key, leitung = person.key, person.lehrkraft

    raum = _raeume.setdefault(code, Raum())
    raum.namen[key] = person.name
    raum.lehrkraft[key] = leitung
    if key not in raum.reihenfolge:
        raum.reihenfolge.append(key)
    if not leitung and key not in raum.team:
        raum.team[key] = neues_team(raum.team)
    raum.verb.dazu(key, websocket)
    await _senden_alle(raum)

    try:
        while True:
            n = await receive_json(websocket, db)
            if not isinstance(n, dict):
                continue
            if _zu_schnell(raum, key, time.monotonic()):
                continue
            typ = n.get("typ")
            aenderung = False
            if typ == "ping":
                await websocket.send_json({"typ": "pong", "c": n.get("c")})
            elif typ == "start" and leitung and raum.phase in ("lobby", "ergebnis", "plakat"):
                grund = _starten(raum, n.get("fall"), n.get("stoerungen"), n.get("rettungen"))
                if grund:
                    await raum.verb.an(key, {"typ": "fehler", "grund": grund})
                else:
                    aenderung = True
            elif typ == "stimme" and not leitung and key in raum.team and raum.phase in ("stoeren", "retten") and raum.runde:
                wahl = n.get("wahl")
                if raum.team[key] == _abstimmendes_team(raum) and gueltige_id(wahl) and wahl in _optionen(raum):
                    raum.runde["stimmen"][key] = wahl
                    aenderung = True
            elif typ == "regelstimme" and not leitung and key in raum.team and raum.phase == "regeln" and raum.regeln:
                ids = regelwahl_pruefen(raum.regeln["optionen"], n.get("wahl"))
                if ids is not None:
                    if ids:
                        raum.regeln["stimmen"][key] = ids
                    else:
                        raum.regeln["stimmen"].pop(key, None)
                    aenderung = True
            elif typ == "weiter" and leitung and raum.phase in ("stoeren", "retten", "regeln"):
                _weiter(raum)
                aenderung = True
            elif typ == "tauschen" and leitung and raum.phase in ("lobby", "ergebnis"):
                for k, t in list(raum.team.items()):
                    raum.team[k] = "engel" if t == "teufel" else "teufel"
                aenderung = True
            elif typ == "regeln" and leitung and raum.phase in ("lobby", "ergebnis"):
                optionen = gueltige_optionen(n.get("optionen"))
                if optionen is not None:
                    raum.regeln = {"optionen": optionen, "stimmen": {}, "ergebnis": None}
                    raum.phase = "regeln"
                    aenderung = True
            elif typ == "neu" and leitung:
                raum.phase, raum.runde, raum.verlauf, raum.regeln = "lobby", None, [], None
                aenderung = True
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
