"""Zettelbombe: Live-Raum und Vorlage.

Die Lehrkraft wickelt alle Fragen zu einem Ball zusammen, die Lernenden haben
die Antworten (Spielregeln: api/zettelbombe_spiel.py). Der Raum lebt im
Speicher und ist mit dem letzten Gerät weg (wie knallduell.py). Die
Fragenvorlage wird nicht gespeichert: Das Gerät der Lehrkraft schickt sie mit
``satz`` in den Raum, Import, Export und Editor laufen im Frontend
(api/zettelbombe_satz.py prüft auch hier, was ankommt).

Den Stand fürs Dashboard melden die Geräte selbst (``stats`` →
PUT /api/sitzungen/{code}/stand).

Nachrichten vom Gerät:   melden, zurueck, flag, auswickeln, ping
Nur Lehrkraft:           satz, start, aufrufen, richtig, falsch, aufheben,
                         ueberspringen, beenden, neu
Zum Gerät:               willkommen, stand (je Person eigene Sicht), stats, fehler
"""
import random
import secrets
from dataclasses import dataclass, field
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ...auth import get_current_teacher
from ...database import get_db
from ...display_names import short_name
from ...freigabe import darf_sitzung
from ...models import Student, Teacher, ToolSession
from ... import vorlage_ki
from ...ws_auth import ws_guest, ws_identity
from ...ws_manager import receive_json, reject
from ...zettelbombe_satz import SatzFehler, pruefe_satz
from ...zettelbombe_spiel import Spiel

router = APIRouter(prefix="/api/zettelbombe", tags=["zettelbombe"])

LOG_MAX = 50


@router.get("/template")
def vorlage(_: Teacher = Depends(get_current_teacher)):
    """Beispiel-Vorlage mit Anleitung zum Ausfüllen durch eine KI."""
    anleitung = vorlage_ki.anleitung(
        "Erstelle eine Vorlage für die Zettelbombe: Die Lehrkraft liest eine Frage vor, wer die passende Antwort "
        "auf seinem Zettel hat, meldet sich und liest sie vor. Jede Frage hat genau eine Antwort, und jede "
        "Antwort muss zu genau einer Frage passen.",
        {
            "felder": {
                "version": "Pflicht, immer 1",
                "titel": "Pflicht, höchstens 120 Zeichen",
                "fach": "optional, z.B. Biologie",
                "paare": "Pflicht, 1–200 Paare, siehe 'paare'",
            },
            "paare": {
                "id": "optional, eindeutig (z.B. p1, p2); fehlt sie, zählt die Stelle",
                "frage": "kurz, höchstens 300 Zeichen",
                "antwort": "kurz, höchstens 200 Zeichen; muss eindeutig zu dieser einen Frage passen",
            },
            "didaktik": [
                "Eine Antwort ist ein Zettel, den eine Person vorliest: kurze Sätze oder Begriffe.",
                "Keine zwei Fragen mit derselben Antwort; sonst ist nicht klar, wer sich melden soll.",
                "So viele Paare wie Lernende in der Klasse (oder ein paar mehr): Jede Person bekommt eine Antwort.",
            ],
            "upload": "Die fertige .json in der Zettelbombe unter »📂 Vorlagen« → »⬆ Importieren«.",
        },
        [
            "Jedes Paar hat 'frage' und 'antwort', beide nicht leer.",
            "Die 'id's sind eindeutig.",
        ],
    )
    return {
        "_ai_instructions": anleitung,
        "version": 1,
        "titel": "Beispiel: Zellbiologie",
        "fach": "Biologie",
        "paare": [
            {"id": "p1", "frage": "Wo liegt die Erbsubstanz der Zelle?", "antwort": "Im Zellkern"},
            {"id": "p2", "frage": "Was umgibt die Zelle nach außen?", "antwort": "Die Zellmembran"},
            {"id": "p3", "frage": "Wo läuft die Fotosynthese ab?", "antwort": "In den Chloroplasten"},
        ],
    }


# ── Live-Raum ───────────────────────────────────────────────────────────────

@dataclass
class Person:
    key: str
    name: str
    leiter: bool
    ws: WebSocket | None = None
    log: list = field(default_factory=list)
    gemeldet: str = ""              # zuletzt geschickte stats (als Text)


@dataclass
class Raum:
    leute: dict[str, Person] = field(default_factory=dict)
    satz: dict | None = None
    spiel: Spiel | None = None


_raeume: dict[str, Raum] = {}


def _zeit() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


async def _sende(p: Person, msg: dict):
    if p.ws is None:
        return
    try:
        await p.ws.send_json(msg)
    except Exception:
        pass


def _satz_kurz(raum: Raum) -> dict | None:
    s = raum.satz
    return {"titel": s["titel"], "anzahl": len(s["paare"]), "fach": s.get("fach")} if s else None


def _teilnehmer(raum: Raum) -> list[str]:
    return [p.key for p in raum.leute.values() if not p.leiter and p.ws is not None]


async def _verteile(raum: Raum):
    """Jeder Person ihre eigene Sicht, dazu Log-Einträge und Stats."""
    namen = {p.key: p.name for p in raum.leute.values()}
    sp = raum.spiel
    if sp:
        for e in sp.ereignisse:
            p = raum.leute.get(e["key"])
            if p:
                p.log.append({"zeit": _zeit(), "text": e["text"][:200], **({"ok": e["ok"]} if "ok" in e else {})})
                del p.log[:-LOG_MAX]
        sp.ereignisse.clear()
    for p in list(raum.leute.values()):
        if sp:
            ansicht = sp.ansicht(p.key, p.leiter, namen)
        else:
            ansicht = {"phase": "lobby", "gesamt": 0, "geloest": 0, "uebersprungen": 0, "frage": None, "nr": None,
                       "sprecher": None, "antwort": None, "wickler": None, "meldungen": [],
                       "ich": {"karte": None, "kartenStatus": None, "gemeldet": False, "gesperrt": False,
                               "sprecher": False, "darfWickeln": False, "darfFlaggen": False,
                               "darfMelden": False, "dabei": False}}
        msg = {"typ": "stand", "satz": _satz_kurz(raum), "wartende": len(_teilnehmer(raum)), **ansicht}
        if p.leiter:
            msg["leute"] = [{"key": q.key, "name": q.name, "da": q.ws is not None,
                             "stats": sp.stats(q.key) if sp else None,
                             "karte": sp.antwort_von(q.key) if sp else None}
                            for q in raum.leute.values() if not q.leiter]
        await _sende(p, msg)
        if not p.leiter and sp:
            stats = sp.stats(p.key)
            text = repr((stats, len(p.log), p.log[-1] if p.log else None))
            if text != p.gemeldet:
                p.gemeldet = text
                await _sende(p, {"typ": "stats", "stats": stats, "log": p.log})


@router.websocket("/{code}/ws")
async def zettelbombe_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    code = code.upper()
    sitzung = db.query(ToolSession).filter_by(code=code, tool_slug="zettelbombe").first()
    if not sitzung:
        await reject(websocket, 4004)
        return
    identity = ws_identity(websocket, db)
    guest = ws_guest(websocket, code, db) if not identity else None
    if not identity and not guest:
        await reject(websocket, 4001)
        return
    if sitzung.status == "closed" and not identity:
        await reject(websocket, 4003)
        return

    leiter = False
    if identity and identity[0] == "teacher":
        teacher = db.get(Teacher, identity[1])
        leiter = darf_sitzung(db, teacher, sitzung)
        # Je Verbindung ein eigener Schlüssel: Beamer und Handy der Lehrkraft dürfen beide da sein.
        key = f"l{identity[1]}-{secrets.token_hex(3)}" if leiter else f"t{identity[1]}"
        name = " ".join(x for x in [f"{teacher.first_name[:1]}." if teacher.first_name else "", teacher.last_name] if x) or "Lehrkraft"
    elif identity:
        student = db.get(Student, identity[1])
        key, name = f"s{identity[1]}", short_name(student) if student else "?"
    else:
        key, name = f"g{guest.id}", guest.name

    await websocket.accept()
    raum = _raeume.setdefault(code, Raum())
    p = raum.leute.get(key)
    if p is None:
        p = raum.leute[key] = Person(key=key, name=name, leiter=leiter)
    else:
        alt = p.ws
        if alt is not None and alt is not websocket:
            try:
                await alt.close(code=4000)
            except Exception:
                pass
    p.ws = websocket
    if raum.spiel and not leiter:
        raum.spiel.dazu(key)

    await websocket.send_json({"typ": "willkommen", "du": key, "leiter": leiter, "satz": _satz_kurz(raum)})
    await _verteile(raum)

    try:
        while True:
            n = await receive_json(websocket, db)
            typ = n.get("typ")
            sp = raum.spiel

            if typ == "ping":
                await websocket.send_json({"typ": "pong", "t0": n.get("t0")})
                continue

            fehler: str | None = None
            if typ in ("melden", "zurueck", "flag", "auswickeln"):
                if sp is None:
                    fehler = "Die Zettelbombe ist noch nicht gestartet."
                elif typ == "melden":
                    fehler = sp.melden(key) if not leiter else None
                elif typ == "zurueck":
                    sp.zurueckziehen(key)
                elif typ == "flag":
                    fehler = sp.flaggen(key) if not leiter else None
                else:
                    fehler = sp.auswickeln(key, leiter)
            elif not leiter:
                continue
            elif typ == "satz":
                if sp is not None and sp.laeuft():
                    fehler = "Während die Runde läuft, lässt sich die Vorlage nicht tauschen."
                else:
                    try:
                        raum.satz = pruefe_satz(n.get("daten"))
                        raum.spiel = None
                    except SatzFehler as e:
                        await websocket.send_json({"typ": "fehler", "text": "; ".join(e.fehler[:5])})
                        continue
            elif typ in ("start", "neu"):
                if not raum.satz:
                    fehler = "Erst eine Vorlage wählen."
                elif typ == "start" and sp is not None and sp.laeuft():
                    fehler = "Die Runde läuft schon."
                else:
                    for q in raum.leute.values():
                        q.log.clear()
                        q.gemeldet = ""
                    raum.spiel = Spiel(raum.satz["paare"], random.Random())
                    fehler = raum.spiel.start(_teilnehmer(raum))
                    if fehler:
                        raum.spiel = None
            elif sp is None:
                fehler = "Die Zettelbombe ist noch nicht gestartet."
            elif typ == "aufrufen":
                if str(n.get("key")) in raum.leute and not raum.leute[str(n.get("key"))].leiter:
                    sp.aufrufen(str(n.get("key")))
            elif typ == "richtig":
                fehler = sp.richtig()
            elif typ == "falsch":
                fehler = sp.falsch()
            elif typ == "aufheben":
                fehler = sp.aufheben()
            elif typ == "ueberspringen":
                fehler = sp.ueberspringen()
            elif typ == "beenden":
                sp.beenden()

            if fehler:
                await websocket.send_json({"typ": "fehler", "text": fehler})
            await _verteile(raum)
    except WebSocketDisconnect:
        pass
    finally:
        if p.ws is websocket:
            p.ws = None
            if leiter:
                raum.leute.pop(key, None)
            await _verteile(raum)
        if not any(x.ws is not None for x in raum.leute.values()):
            _raeume.pop(code, None)
