"""Live-Raum von »Nobody«, erster Schritt: der Wurm-Test.

Je acht Zellen bilden einen Wurm, jede Person ist eine oder zwei davon. Der Server führt Würmer, Verbindungen und
Lernen (api/nobody_wurm.py); die Handys schicken nur Tippen und Halten. Niemand erfährt während des Spiels, welche
Zelle er ist. Wer stummgeschaltet, eingeschlafen oder weg ist, wird von einer schwachen Automatik ersetzt; das sieht
nur die Leitung. Der Raum nimmt keinen Freitext an, lebt im Speicher und ist mit der letzten Verbindung weg.
Regeln und Zahlen: docs/plan-nobody.md.
"""
import asyncio
import logging
import math
import random
import time
from collections import deque
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Verbindungen, beitreten
from ..nobody_wurm import ZELLEN, Wurm
from ..ws_manager import SENDE_FRIST, receive_json

router = APIRouter(prefix="/api/nobody", tags=["nobody"])
log = logging.getLogger(__name__)

TOOL_SLUG = "nobody"
DAUER = 300.0
ZIEL = 2                # so viele Lichter braucht ein Wurm
MAX_WUERMER = 6
TAKT = 0.1
WEG_FRIST = 20.0        # so lange bleibt eine Zelle nach einem Abriss einfach still
FRAGE_NACH, PILOT_NACH = 40.0, 50.0
RATE_MAX, RATE_FENSTER = 15, 1.0

# Wer zwei Zellen hat, bekommt eines dieser Paare: nie zwei Enden einer Verbindung, nie links und rechts zusammen.
PAARE = (("licht", "links"), ("dunkel", "rechts"), ("m2", "m3"), ("m1", "still"))


@dataclass
class Gruppe:
    wurm: Wurm
    platz: dict = field(default_factory=lambda: {z: [] for z in ZELLEN})  # Zelle -> keys (mehrere = Zwillinge)

    def leute(self) -> set:
        return {k for ks in self.platz.values() for k in ks}


@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    namen: dict = field(default_factory=dict)
    lehrkraft: dict = field(default_factory=dict)
    phase: str = "lobby"  # lobby | laeuft | pause | ende
    t: float = 0.0
    gruppen: list = field(default_factory=list)
    stumm: set = field(default_factory=set)
    beruehrt: dict = field(default_factory=dict)  # key -> Spielzeit der letzten Berührung
    weg: dict = field(default_factory=dict)       # key -> Spielzeit des Abrisses
    takte: dict = field(default_factory=dict)
    zuletzt: dict = field(default_factory=dict)   # (key, Art) -> letzte Nachricht
    unterwegs: dict = field(default_factory=dict)  # (key, Art) -> laufendes Senden
    lauf: object = None

    def da(self) -> list[str]:
        return [k for k in self.verb.keys() if not self.lehrkraft.get(k)]

    def zellen_von(self, key: str) -> list[tuple[int, str]]:
        return [(i, z) for i, g in enumerate(self.gruppen) for z in ZELLEN if key in g.platz[z]]


_raeume: dict[str, Raum] = {}


# ── Plätze ─────────────────────────────────────────────────────────────

def verteilen(keys: list[str], rng=random) -> list[Gruppe]:
    """Höchstens acht Leute je Wurm. Sind es weniger, bekommen einige zwei Zellen; unter vier bleiben Zellen frei."""
    keys = list(keys)
    rng.shuffle(keys)
    n = min(MAX_WUERMER, max(1, math.ceil(len(keys) / len(ZELLEN))))
    gruppen = []
    for i in range(n):
        leute, g = keys[i::n], Gruppe(Wurm())
        doppelt = min(len(leute), max(0, len(ZELLEN) - len(leute)))
        paare = list(PAARE)
        rng.shuffle(paare)
        plaetze = [list(p) for p in paare[:doppelt]]
        plaetze += [[z] for p in paare[doppelt:] for z in p]
        for j, key in enumerate(leute):
            for z in plaetze[j % len(plaetze)]:
                g.platz[z].append(key)
        gruppen.append(g)
    return gruppen


def dazusetzen(raum: Raum, key: str) -> None:
    """Wer später kommt: erst eine freie Zelle, dann eine von jemandem mit zweien, sonst Zwilling im kleinsten Wurm."""
    if raum.zellen_von(key) or not raum.gruppen:
        return
    for g in raum.gruppen:
        frei = [z for z in ZELLEN if not g.platz[z]]
        if frei:
            g.platz[random.choice(frei)].append(key)
            return
    for g in raum.gruppen:
        for z in ZELLEN:
            if len(g.platz[z]) == 1 and sum(g.platz[z][0] in ks for ks in g.platz.values()) > 1:
                g.platz[z] = [key]
                return
    g = min(raum.gruppen, key=lambda g: len(g.leute()))
    min(g.platz.values(), key=len).append(key)


def _aktiv(raum: Raum, key: str) -> bool:
    if key in raum.stumm or raum.t - raum.beruehrt.get(key, 0.0) > PILOT_NACH:
        return False
    return key not in raum.weg or raum.t - raum.weg[key] <= WEG_FRIST


def start(raum: Raum) -> None:
    raum.gruppen = verteilen(raum.da())
    raum.phase, raum.t = "laeuft", 0.0
    raum.beruehrt = {k: 0.0 for k in raum.da()}
    raum.weg.clear()


def schritt(raum: Raum, dt: float) -> None:
    if raum.phase != "laeuft":
        return
    raum.t += dt
    for g in raum.gruppen:
        for z in ZELLEN:
            g.wurm.zellen[z].pilot = not any(_aktiv(raum, k) for k in g.platz[z])
        g.wurm.tick(dt)
    if raum.t >= DAUER:
        raum.phase = "ende"


# ── Nachrichten ────────────────────────────────────────────────────────

def handeln(raum: Raum, key: str, n: dict) -> None:
    typ = n.get("typ")
    if raum.lehrkraft.get(key):
        if typ == "start" and raum.phase in ("lobby", "ende") and raum.da():
            start(raum)
        elif typ == "pause" and raum.phase == "laeuft":
            raum.phase = "pause"
        elif typ == "weiter" and raum.phase == "pause":
            raum.phase = "laeuft"
        elif typ == "ende" and raum.phase in ("laeuft", "pause"):
            raum.phase = "ende"
        elif typ == "lobby" and raum.phase == "ende":
            raum.phase, raum.gruppen = "lobby", []
        elif typ == "stumm" and isinstance(n.get("key"), str) and n["key"] in raum.namen and not raum.lehrkraft.get(n["key"]):
            (raum.stumm.add if n.get("an") is True else raum.stumm.discard)(n["key"])
        return
    if raum.phase != "laeuft" or typ not in ("tippen", "halten", "da"):
        return
    raum.beruehrt[key] = raum.t
    if typ == "da" or key in raum.stumm:
        return
    meine, i = raum.zellen_von(key), n.get("i")
    if isinstance(i, bool) or not isinstance(i, int) or not 0 <= i < len(meine):
        return
    nr, zelle = meine[i]
    if typ == "tippen":
        raum.gruppen[nr].wurm.tippen(zelle)
    else:
        raum.gruppen[nr].wurm.halten(zelle, n.get("an") is True)


def _rest(raum: Raum) -> int:
    return math.ceil(max(0.0, DAUER - raum.t))


def sicht_zelle(raum: Raum, key: str) -> dict:
    """Was ein Handy weiß. Während des Spiels steht nirgends, welche Zelle es ist."""
    meine = raum.zellen_von(key)
    n = {"typ": "ich", "phase": raum.phase, "rest": _rest(raum), "spieler": len(raum.da()), "wurm": None, "zellen": []}
    if not meine:
        return n
    w = raum.gruppen[meine[0][0]].wurm
    n |= {"wurm": meine[0][0], "gold": w.gold, "schmerz": w.schmerz, "ueberlast": w.t < w.ueberlast_bis,
          "frage": raum.phase == "laeuft" and raum.t - raum.beruehrt.get(key, 0.0) > FRAGE_NACH, "lichter": len(w.zeiten)}
    for _, zid in meine:
        z = w.zellen[zid]
        n["zellen"].append({
            "faeden": [{"an": w.leuchtet(v), "still": v.still, "hell": 1 if v.staerke < 25 else 2 if v.staerke < 70 else 3}
                       for v in w.faeden[zid]],
            "pause": w.t < z.erschoepft_bis, "gesperrt": w.t < z.gesperrt_bis,
            "funken": int(z.funken), "haelt": z.haelt, "n": z.gefeuert,
            **({"war": zid, "spiegel": w.spiegel} if raum.phase == "ende" else {}),
        })
    return n


def sicht_buehne(raum: Raum) -> dict:
    """Der Beamer: nur die Würmer. Keine Namen, niemand, der tippt, stumm ist oder ersetzt wird."""
    return {
        "typ": "buehne", "phase": raum.phase, "rest": _rest(raum), "spieler": len(raum.da()), "ziel": ZIEL,
        "wuermer": [{
            "x": round(g.wurm.x, 2), "y": round(g.wurm.y, 2), "k": round(g.wurm.kurs, 1),
            "lx": round(g.wurm.licht[0], 2), "ly": round(g.wurm.licht[1], 2),
            "zeiten": [round(z) for z in g.wurm.zeiten], "schmerz": g.wurm.schmerz,
            "ueberlast": g.wurm.t < g.wurm.ueberlast_bis,
        } for g in raum.gruppen],
    }


def sicht_leitung(raum: Raum) -> dict:
    """Nur für das eigene Gerät der Lehrkraft: wer welche Zelle ist, und die Stärke der Verbindungen."""
    da = set(raum.da())
    return {
        "typ": "leitung",
        "leute": [{
            "key": k, "name": raum.namen[k], "da": k in da, "stumm": k in raum.stumm,
            "ersetzt": raum.phase == "laeuft" and not _aktiv(raum, k),
            "zellen": [{"wurm": i, "zelle": z} for i, z in raum.zellen_von(k)],
        } for k in sorted((k for k in raum.namen if not raum.lehrkraft.get(k) and (k in da or raum.zellen_von(k))),
                          key=lambda k: raum.namen[k].lower())],
        "netze": [{"spiegel": g.wurm.spiegel, "verbindungen": [
            {"von": v.von, "nach": v.nach, "still": v.still, "staerke": round(v.staerke)} for v in g.wurm.verb
        ]} for g in raum.gruppen],
    }


def _schicke(raum: Raum, key: str, msg: dict) -> None:
    """Nur Neues, und je Person höchstens eine Nachricht unterwegs: Ein hängendes Handy hält den Takt nicht auf."""
    slot = (key, msg["typ"])
    if slot in raum.unterwegs or raum.zuletzt.get(slot) == msg:
        return
    raum.zuletzt[slot] = msg

    async def senden():
        try:
            await asyncio.wait_for(raum.verb.an(key, msg), SENDE_FRIST)
        except asyncio.TimeoutError:
            raum.zuletzt.pop(slot, None)
        finally:
            raum.unterwegs.pop(slot, None)

    raum.unterwegs[slot] = asyncio.create_task(senden())


def _verteile(raum: Raum, takt: int) -> None:
    buehne = sicht_buehne(raum) if takt % 2 == 0 else None
    leitung = sicht_leitung(raum) if takt % 5 == 0 else None
    for key in raum.verb.keys():
        if raum.lehrkraft.get(key):
            for msg in (buehne, leitung):
                if msg:
                    _schicke(raum, key, msg)
        else:
            _schicke(raum, key, sicht_zelle(raum, key))


async def _lauf(code: str, raum: Raum) -> None:
    takt, vorher = 0, time.monotonic()
    while _raeume.get(code) is raum:
        await asyncio.sleep(TAKT)
        jetzt = time.monotonic()
        try:
            schritt(raum, min(0.5, jetzt - vorher))
            _verteile(raum, takt)
        except Exception:
            log.exception("Nobody-Raum %s", code)
        takt, vorher = takt + 1, jetzt


def _zu_schnell(raum: Raum, key: str) -> bool:
    jetzt, t = time.monotonic(), raum.takte.setdefault(key, deque())
    while t and jetzt - t[0] >= RATE_FENSTER:
        t.popleft()
    if len(t) >= RATE_MAX:
        return True
    t.append(jetzt)
    return False


@router.websocket("/{code}/ws")
async def nobody_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code, key = code.upper(), person.key

    raum = _raeume.setdefault(code, Raum())
    raum.namen[key], raum.lehrkraft[key] = person.name, person.lehrkraft
    raum.verb.dazu(key, websocket)
    raum.weg.pop(key, None)
    for slot in [s for s in raum.zuletzt if s[0] == key]:  # ein neues Fenster braucht den ganzen Stand
        raum.zuletzt.pop(slot)
    if not person.lehrkraft and raum.phase in ("laeuft", "pause"):
        raum.beruehrt[key] = raum.t
        dazusetzen(raum, key)
    if raum.lauf is None:
        raum.lauf = asyncio.create_task(_lauf(code, raum))

    try:
        while True:
            n = await receive_json(websocket, db)
            if isinstance(n, dict) and not _zu_schnell(raum, key):
                handeln(raum, key, n)
    except WebSocketDisconnect:
        pass
    finally:
        if raum.verb.weg(key, websocket):
            raum.weg[key] = raum.t
            for nr, zelle in raum.zellen_von(key):
                raum.gruppen[nr].wurm.halten(zelle, False)
            if raum.verb.leer() and _raeume.get(code) is raum:
                _raeume.pop(code, None)
