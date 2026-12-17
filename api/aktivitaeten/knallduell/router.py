"""Knall-Duell: Fragensätze speichern und Duelle zu zweit im Live-Raum.

Zwei Teile:

1. **Fragensätze** (``/api/knallduell/fragen``) — Lehrkräfte speichern eigene
   Fragen (Mehrfachauswahl, 2–4 Antworten); ``geteilt`` macht sie für
   Kolleg·innen sichtbar (lesen, kopieren). Hochladen nimmt auch eine
   Caputh-Datei an (api/knallduell_fragen.py), Herunterladen macht das
   Frontend aus ``daten``.

2. **Live-Raum** (``/api/knallduell/{code}/ws``) — die Lehrkraft wählt einen
   Fragensatz und startet. Der Server teilt alle Wartenden in Paare ein
   (wer übrig bleibt, spielt nach kurzer Wartezeit gegen den Bot) und führt
   jedes Duell selbst (api/knallduell_spiel.py), etwa 20-mal je Sekunde.
   Jedes Gerät rechnet die eigene Figur vorweg (flüssig wie im Vorbild) und
   meldet ihre Lage; der Server prüft sie, entscheidet Knaller, Treffer und wer
   schneller geantwortet hat — niemand kann sich ein Power-up herbeischummeln.

Nichts aus dem Live-Raum landet in der Datenbank; er lebt im Speicher und ist
mit dem letzten Gerät weg (wie playalong.py). Den Stand fürs Dashboard melden
die Geräte selbst (``stats`` → PUT /api/sitzungen/{code}/stand).
"""
import asyncio
import random
import secrets
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ...auth import get_current_teacher
from ...database import get_db
from ...display_names import short_name
from ...freigabe import darf_sitzung
from ...knallduell_fragen import FragenFehler, pruefe_fragensatz
from ...knallduell_spiel import POWERUPS, Duell, einstellungen
from .modelle import KnallduellFragensatz
from ...models import Student, Teacher, ToolSession
from ... import vorlage_ki
from ...ws_auth import ws_guest, ws_identity
from ...ws_manager import receive_json, reject

router = APIRouter(prefix="/api/knallduell", tags=["knallduell"])

TAKT = 0.05            # s zwischen zwei Spielschritten
UEBERSICHT_TAKT = 0.3  # s zwischen zwei Übersichten für die Lehrkraft
WEG_GRENZE = 20        # s weg, dann gilt das Duell als aufgegeben
BOT_WARTEN = 6         # s allein gewartet, dann kommt der Bot
PAUSE_NACH_ENDE = 6    # s Ergebnis ansehen, bevor es weitergeht
LOG_MAX = 50


# ── Fragensätze ─────────────────────────────────────────────────────────────

class SatzKurz(BaseModel):
    id: int
    titel: str
    geteilt: bool
    mein: bool
    von: str | None
    fragen: int
    daten: dict


class SatzIn(BaseModel):
    daten: dict
    geteilt: bool = False


def _von(t: Teacher | None) -> str | None:
    if not t:
        return None
    return " ".join(x for x in [f"{t.first_name[:1]}." if t.first_name else "", t.last_name] if x) or None


def _kurz(s: KnallduellFragensatz, lk: Teacher) -> SatzKurz:
    return SatzKurz(id=s.id, titel=s.titel, geteilt=s.geteilt, mein=s.created_by == lk.id, von=_von(s.creator),
                    fragen=len(s.daten.get("fragen", [])), daten=s.daten)


def _hole(db: Session, sid: int, lk: Teacher, schreiben: bool = False) -> KnallduellFragensatz:
    s = db.get(KnallduellFragensatz, sid)
    if not s or not (s.created_by == lk.id or s.geteilt or lk.role == "admin"):
        raise HTTPException(404, "Fragensatz nicht gefunden")
    if schreiben and s.created_by != lk.id and lk.role != "admin":
        raise HTTPException(403, "Nur der eigene Fragensatz lässt sich ändern — kopieren geht.")
    return s


def _pruefe(daten: dict) -> dict:
    try:
        return pruefe_fragensatz(daten)
    except FragenFehler as e:
        raise HTTPException(422, str(e))


@router.get("/template")
def vorlage(_: Teacher = Depends(get_current_teacher)):
    """Beispiel-Fragensatz mit Anleitung zum Ausfüllen durch eine KI."""
    anleitung = vorlage_ki.anleitung(
        "Erstelle einen Fragensatz für das Knall-Duell: Zwei Lernende spielen gegeneinander auf einem "
        "Spielfeld, alle 20 Sekunden erscheint bei beiden eine Frage, wer zuerst richtig antwortet, "
        "bekommt ein Power-up. Die Fragen müssen deshalb in wenigen Sekunden lesbar und beantwortbar sein.",
        {
            "felder": {
                "titel": "Pflicht, höchstens 120 Zeichen",
                "info": "optional: ein Satz für die Lehrkraft (Klassenstufe, Thema)",
                "fragen": "Pflicht, 10–60 Fragen, siehe 'fragen'",
            },
            "fragen": {
                "frage": "kurz, höchstens 300 Zeichen; Formeln als LaTeX zwischen $…$ möglich",
                "antworten": "2 bis 4 kurze Antworten (höchstens 120 Zeichen), die falschen plausibel",
                "richtig": "Index der richtigen Antwort, ab 0 (0 = erste). Mehrere richtige als Liste [0, 2]",
            },
            "didaktik": [
                "In 5–10 Sekunden lösbar: Wissen abrufen, Kopfrechnen, Begriffe zuordnen — keine langen Rechnungen.",
                "Die richtige Antwort steht nicht immer an derselben Stelle; das Spiel mischt zusätzlich.",
                "Lieber viele kurze Fragen als wenige lange: ein Duell dauert etwa 4 Minuten, also rund 10 Fragen.",
            ],
            "upload": "Die fertige .json im Knall-Duell unter »❓ Fragen« → »⬆ Hochladen«. Caputh-Dateien gehen auch.",
        },
        [
            "Jede Frage hat 2–4 Antworten und mindestens einen gültigen Index in 'richtig'.",
            "Keine leeren Antworten, keine doppelten Antworten innerhalb einer Frage.",
        ],
    )
    return {
        "_ai_instructions": anleitung,
        "titel": "Beispiel: Hauptstädte Europas",
        "info": "Klasse 5–7, Geografie",
        "fragen": [
            {"frage": "Hauptstadt von Frankreich?", "antworten": ["Paris", "Lyon", "Marseille", "Nizza"], "richtig": 0},
            {"frage": "Welche Stadt liegt an der Donau?", "antworten": ["Prag", "Wien", "Warschau"], "richtig": 1},
            {"frage": "Berlin ist die Hauptstadt von Deutschland.", "antworten": ["wahr", "falsch"], "richtig": 0},
        ],
    }


@router.get("/fragen", response_model=list[SatzKurz])
def liste(db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    zeilen = (db.query(KnallduellFragensatz)
              .filter(or_(KnallduellFragensatz.created_by == lk.id, KnallduellFragensatz.geteilt.is_(True)))
              .order_by(KnallduellFragensatz.titel).all())
    return [_kurz(s, lk) for s in zeilen]


@router.post("/fragen", response_model=SatzKurz, status_code=201)
def anlegen(body: SatzIn, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    daten = _pruefe(body.daten)
    s = KnallduellFragensatz(titel=daten["titel"], daten=daten, geteilt=body.geteilt, created_by=lk.id)
    db.add(s)
    db.commit()
    db.refresh(s)
    return _kurz(s, lk)


@router.put("/fragen/{sid}", response_model=SatzKurz)
def aendern(sid: int, body: SatzIn, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    s = _hole(db, sid, lk, schreiben=True)
    daten = _pruefe(body.daten)
    s.titel, s.daten, s.geteilt = daten["titel"], daten, body.geteilt
    db.commit()
    return _kurz(s, lk)


@router.delete("/fragen/{sid}", status_code=204)
def loeschen(sid: int, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    s = _hole(db, sid, lk, schreiben=True)
    db.delete(s)
    db.commit()


# ── Live-Raum ───────────────────────────────────────────────────────────────

def _leere_stats() -> dict:
    return {"duelle": 0, "siege": 0, "niederlagen": 0, "unentschieden": 0,
            "richtig": 0, "falsch": 0, "schneller": 0, "treffer": 0, "schnellste": None}


@dataclass
class Person:
    key: str
    name: str
    leiter: bool
    ws: WebSocket | None = None
    weg_seit: float | None = None
    duell: str | None = None
    frei_ab: float = 0.0
    runde: int = -1                 # in welcher Runde zuletzt eingeteilt
    letzter_gegner: str | None = None
    stats: dict = field(default_factory=_leere_stats)
    log: list = field(default_factory=list)
    gemeldet: str = ""              # zuletzt geschickte stats (als Text)


@dataclass
class Raum:
    leute: dict[str, Person] = field(default_factory=dict)
    fragensatz: dict | None = None
    einst: dict = field(default_factory=lambda: einstellungen(None))
    laeuft: bool = False
    runde: int = 0
    duelle: dict[str, Duell] = field(default_factory=dict)
    ende_zeit: dict[str, float] = field(default_factory=dict)
    zaehler: int = 0
    takt: asyncio.Task | None = None
    rng: random.Random = field(default_factory=random.Random)


_raeume: dict[str, Raum] = {}


def paare(keys: list[str], letzte: dict[str, str | None], rng: random.Random) -> tuple[list[tuple[str, str]], list[str]]:
    """Zufällige Paare; wenn es geht, nicht wieder gegen die letzte Gegner·in.
    Gibt die Paare und die Übriggebliebene (höchstens eine) zurück."""
    rest = list(keys)
    rng.shuffle(rest)
    paare_: list[tuple[str, str]] = []
    while len(rest) >= 2:
        a = rest.pop(0)
        j = next((i for i, b in enumerate(rest) if letzte.get(a) != b and letzte.get(b) != a), 0)
        paare_.append((a, rest.pop(j)))
    return paare_, rest


async def _sende(p: Person, msg: dict):
    if p.ws is None:
        return
    try:
        await p.ws.send_json(msg)
    except Exception:
        pass


def _zeit() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _log(p: Person, text: str, ok: bool | None = None):
    p.log.append({"zeit": _zeit(), "text": text[:200], **({} if ok is None else {"ok": ok})})
    del p.log[:-LOG_MAX]


def _im_spiel(raum: Raum, p: Person) -> Duell | None:
    d = raum.duelle.get(p.duell) if p.duell else None
    return d if d and d.phase != "ende" else None


def _satz_kurz(raum: Raum) -> dict | None:
    s = raum.fragensatz
    return {"titel": s["titel"], "anzahl": len(s["fragen"])} if s else None


def _neues_duell(raum: Raum, a: Person, b: Person | None, jetzt: float) -> Duell:
    raum.zaehler += 1
    did = f"d{raum.zaehler}"
    gegner = (b.key, b.name, False) if b else (f"bot{raum.zaehler}", "🤖 Robo", True)
    d = Duell(did, (a.key, a.name, False), gegner, (raum.fragensatz or {}).get("fragen", []), raum.einst, jetzt,
              random.Random(raum.rng.random()))
    raum.duelle[did] = d
    for p in (a, b):
        if p:
            p.duell = did
            p.runde = raum.runde
            p.letzter_gegner = gegner[0] if p is a else a.key
            _log(p, f"⚔️ Duell gegen {gegner[1] if p is a else a.name}")
    return d


def _einteilen(raum: Raum, jetzt: float):
    if not raum.laeuft or not raum.fragensatz:
        return
    frei = [p for p in raum.leute.values()
            if not p.leiter and p.ws is not None and p.weg_seit is None and not _im_spiel(raum, p)
            and jetzt >= p.frei_ab and (raum.einst["auto"] or p.runde != raum.runde)]
    if not frei:
        return
    paare_, rest = paare([p.key for p in frei], {p.key: p.letzter_gegner for p in frei}, raum.rng)
    for a, b in paare_:
        _neues_duell(raum, raum.leute[a], raum.leute[b], jetzt)
    for k in rest:
        p = raum.leute[k]
        if raum.einst["bot"] and jetzt - p.frei_ab >= BOT_WARTEN:
            _neues_duell(raum, p, None, jetzt)


def _abschluss(raum: Raum, d: Duell, jetzt: float):
    """Duell vorbei: Zähler in die Stats der Personen übernehmen."""
    raum.ende_zeit[d.id] = jetzt
    for f in d.figuren:
        p = raum.leute.get(f.key)
        if not p or f.bot:
            continue
        g = d.gegner(f.key)
        s = p.stats
        if d.grund == "abgebrochen":
            _log(p, f"⏹ Duell gegen {g.name} abgebrochen")
        else:
            s["duelle"] += 1
            if d.sieger is None:
                s["unentschieden"] += 1
                _log(p, f"🤝 Unentschieden gegen {g.name}")
            elif d.sieger == f.key:
                s["siege"] += 1
                _log(p, f"🏆 Sieg gegen {g.name}" + (" (aufgegeben)" if d.grund == "aufgegeben" else ""), True)
            else:
                s["niederlagen"] += 1
                _log(p, f"💀 Niederlage gegen {g.name}", False)
        for k in ("richtig", "falsch", "schneller", "treffer"):
            s[k] += getattr(f, k)
        if f.antwortzeiten:
            best = min(f.antwortzeiten)
            s["schnellste"] = best if s["schnellste"] is None else min(s["schnellste"], best)
        p.frei_ab = jetzt + (1.5 if d.grund == "abgebrochen" else PAUSE_NACH_ENDE)


def _live_stats(raum: Raum, p: Person) -> dict:
    """Stats samt dem laufenden Duell — das Dashboard sieht Antworten sofort."""
    s = dict(p.stats)
    d = _im_spiel(raum, p)
    f = d.figur(p.key) if d else None
    if f:
        for k in ("richtig", "falsch", "schneller", "treffer"):
            s[k] += getattr(f, k)
        if f.antwortzeiten:
            best = min(f.antwortzeiten)
            s["schnellste"] = best if s["schnellste"] is None else min(s["schnellste"], best)
    return s


def _status(raum: Raum, p: Person) -> str:
    if p.weg_seit is not None:
        return "weg"
    if _im_spiel(raum, p):
        return "spielt"
    return "wartet"


def _uebersicht(raum: Raum, jetzt: float) -> dict:
    sichtbar = [d for d in raum.duelle.values() if d.phase != "ende" or jetzt - raum.ende_zeit.get(d.id, jetzt) < PAUSE_NACH_ENDE]
    return {
        "typ": "uebersicht", "laeuft": raum.laeuft, "runde": raum.runde, "einst": raum.einst,
        "fragensatz": _satz_kurz(raum),
        "leute": [{"key": p.key, "name": p.name, "status": _status(raum, p), "duell": p.duell,
                   "stats": _live_stats(raum, p)} for p in raum.leute.values() if not p.leiter],
        "duelle": [d.fuer(None, jetzt) for d in sichtbar],
    }


async def _melde_person(raum: Raum, p: Person, jetzt: float, d_versionen: dict[str, int] | None = None):
    """Was eine Person sehen muss: ihr Duell oder die Lobby, dazu die Stats."""
    d = raum.duelle.get(p.duell) if p.duell else None
    if d is None:
        await _sende(p, {"typ": "lobby", "laeuft": raum.laeuft, "fragensatz": _satz_kurz(raum),
                         "wartende": sum(1 for x in raum.leute.values() if not x.leiter and _status(raum, x) == "wartet"),
                         "bot": raum.einst["bot"], "auto": raum.einst["auto"]})
    elif d_versionen is None or d_versionen.get(d.id) != d.version:
        await _sende(p, d.fuer(p.key, jetzt))
    stats = _live_stats(raum, p)
    text = repr((stats, len(p.log), p.log[-1] if p.log else None))
    if text != p.gemeldet:
        p.gemeldet = text
        await _sende(p, {"typ": "stats", "stats": stats, "log": p.log})


async def _takt(code: str):
    """Spielschleife des Raums: einteilen, alle Duelle weiterrechnen, verschicken."""
    gesendet: dict[str, int] = {}
    naechste_uebersicht = 0.0
    naechste_lobby = 0.0
    while _raeume.get(code) is not None:
        raum = _raeume[code]
        jetzt = time.monotonic()
        try:
            _einteilen(raum, jetzt)
            for d in list(raum.duelle.values()):
                d.schritt(jetzt)
                for f in d.figuren:
                    p = raum.leute.get(f.key)
                    if not f.bot and d.phase != "ende" and (p is None or (p.weg_seit and jetzt - p.weg_seit > WEG_GRENZE)):
                        d.aufgeben(f.key)
                for e in d.ereignisse:
                    p = raum.leute.get(e["key"])
                    if p:
                        _log(p, e["text"], e.get("ok"))
                d.ereignisse.clear()
                # auch Duelle, die die Lehrkraft beendet hat (stopp, neue Runde)
                if d.phase == "ende" and d.id not in raum.ende_zeit:
                    _abschluss(raum, d, jetzt)
            # Alte Duelle aufräumen, sobald niemand mehr hinsieht
            for did, d in list(raum.duelle.items()):
                if d.phase == "ende" and did in raum.ende_zeit and jetzt - raum.ende_zeit[did] > PAUSE_NACH_ENDE \
                        and not any(p.duell == did and jetzt < p.frei_ab for p in raum.leute.values()):
                    for p in raum.leute.values():
                        if p.duell == did:
                            p.duell = None
                    del raum.duelle[did]
                    raum.ende_zeit.pop(did, None)
                    gesendet.pop(did, None)
            lobby = jetzt >= naechste_lobby
            if lobby:
                naechste_lobby = jetzt + 1.0
            for p in list(raum.leute.values()):
                if p.duell or lobby:
                    await _melde_person(raum, p, jetzt, None if lobby else gesendet)
            gesendet = {did: d.version for did, d in raum.duelle.items()}
            if jetzt >= naechste_uebersicht and any(p.leiter for p in raum.leute.values()):
                naechste_uebersicht = jetzt + UEBERSICHT_TAKT
                u = _uebersicht(raum, jetzt)
                for p in list(raum.leute.values()):
                    if p.leiter:
                        await _sende(p, u)
        except Exception:  # ein Fehler darf nicht den ganzen Raum anhalten
            import logging
            logging.getLogger(__name__).exception("knallduell takt")
        await asyncio.sleep(TAKT)


@router.websocket("/{code}/ws")
async def knallduell_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    code = code.upper()
    sitzung = db.query(ToolSession).filter_by(code=code, tool_slug="knallduell").first()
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
        name = _von(teacher) or "Lehrkraft"
    elif identity:
        student = db.get(Student, identity[1])
        key, name = f"s{identity[1]}", short_name(student) if student else "?"
    else:
        key, name = f"g{guest.id}", guest.name

    await websocket.accept()
    raum = _raeume.setdefault(code, Raum())
    jetzt = time.monotonic()
    p = raum.leute.get(key)
    if p is None:
        p = raum.leute[key] = Person(key=key, name=name, leiter=leiter, frei_ab=jetzt)
    else:
        alt = p.ws
        if alt is not None and alt is not websocket:
            try:
                await alt.close(code=4000)
            except Exception:
                pass
    p.ws, p.weg_seit = websocket, None
    if raum.takt is None or raum.takt.done():
        raum.takt = asyncio.create_task(_takt(code))

    await websocket.send_json({"typ": "willkommen", "du": key, "leiter": leiter, "laeuft": raum.laeuft,
                               "fragensatz": _satz_kurz(raum), "einst": raum.einst,
                               "powerups": {k: {"name": n, "icon": i} for k, (n, i) in POWERUPS.items()}})
    await _melde_person(raum, p, jetzt)
    if leiter:
        await websocket.send_json(_uebersicht(raum, jetzt))

    try:
        while True:
            n = await receive_json(websocket, db)
            typ = n.get("typ")
            jetzt = time.monotonic()
            d = _im_spiel(raum, p)

            # Die eigene Figur rechnet das Gerät vorweg; der Server prüft die Lage.
            if typ == "pos":
                if d:
                    d.position(key, n.get("x"), n.get("y"))
            elif typ == "knall":
                if d:
                    # Lage mitschicken: der Knaller gehört auf das Feld unter der Figurmitte, jetzt
                    if "x" in n:
                        d.position(key, n.get("x"), n.get("y"))
                    d.knall(key)
            elif typ == "antwort":
                if d:
                    d.antwort(key, n.get("i"), jetzt)
            elif typ == "ping":
                await websocket.send_json({"typ": "pong", "t0": n.get("t0")})

            elif not leiter:
                continue

            elif typ == "fragensatz":
                try:
                    raum.fragensatz = pruefe_fragensatz(n.get("daten"))
                except FragenFehler as e:
                    await websocket.send_json({"typ": "fehler", "text": str(e)})
                    continue
                await _alle_willkommen(raum)
            elif typ == "einstellungen":
                raum.einst = einstellungen(n.get("einst"), raum.einst)
                await _alle_willkommen(raum)
            elif typ == "start":
                if not raum.fragensatz:
                    await websocket.send_json({"typ": "fehler", "text": "Erst einen Fragensatz wählen."})
                    continue
                raum.laeuft = True
                await _alle_willkommen(raum)
            elif typ == "stopp":
                raum.laeuft = False
                for x in raum.duelle.values():
                    x.abbrechen()
                await _alle_willkommen(raum)
            elif typ == "neueRunde":
                raum.runde += 1
                for x in raum.duelle.values():
                    x.abbrechen()
                await _alle_willkommen(raum)
            elif typ == "selbst":
                # Die Lehrkraft probiert selbst gegen den Bot (auch ohne laufende Runde).
                if not raum.fragensatz:
                    await websocket.send_json({"typ": "fehler", "text": "Erst einen Fragensatz wählen."})
                elif not d:
                    _neues_duell(raum, p, None, jetzt)
    except WebSocketDisconnect:
        pass
    finally:
        if p.ws is websocket:
            p.ws = None
            p.weg_seit = time.monotonic()
            if leiter:
                d = _im_spiel(raum, p)
                if d:
                    d.abbrechen()   # die Schleife schließt es ab
                raum.leute.pop(key, None)
        if not any(x.ws is not None for x in raum.leute.values()):
            if raum.takt:
                raum.takt.cancel()
            _raeume.pop(code, None)


async def _alle_willkommen(raum: Raum):
    """Nach einer Änderung der Lehrkraft: allen den neuen Rahmen schicken."""
    jetzt = time.monotonic()
    for p in list(raum.leute.values()):
        await _sende(p, {"typ": "willkommen", "du": p.key, "leiter": p.leiter, "laeuft": raum.laeuft,
                         "fragensatz": _satz_kurz(raum), "einst": raum.einst})
        await _melde_person(raum, p, jetzt)
        if p.leiter:
            await _sende(p, _uebersicht(raum, jetzt))
