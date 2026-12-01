"""Play-Along: Arrangements speichern und gemeinsam im selben Takt spielen.

Zwei Teile:

1. **Stücke** (``/api/playalong/stuecke``) — Lehrkräfte speichern eigene
   Arrangements; ``geteilt`` macht sie für Kolleg·innen sichtbar (lesen,
   kopieren). Eingebaute Stücke liegen im Frontend.

2. **Live-Raum** (``/api/playalong/{code}/ws``) — die Lehrkraft schickt das
   Stück und den Transport (läuft, Startzeit in Server-Millisekunden, Tempo,
   Startschlag, Schleife), alle Geräte zeichnen danach ihre Stimme. Der Server
   ist die gemeinsame Uhr: jedes Gerät misst mit ``ping``/``pong`` seinen
   Versatz zur Serverzeit (die schnellste Antwort zählt, wie bei NTP) und
   rechnet ab dann selbst. Deshalb muss der Server während des Spielens gar
   nichts tun — er verteilt nur Änderungen.

Nur der Beamer der Lehrkraft macht Ton. Handys zeigen an: Zeichnen verzeiht
ein paar Millisekunden, Klang aus 25 Lautsprechern nicht.

Nichts aus dem Live-Raum landet in der Datenbank; er lebt im Speicher und ist
mit dem letzten Gerät weg (wie verkehr.py / sonnensystem.py).
"""
import math
import secrets
import time
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import get_current_teacher
from ..database import get_db
from ..display_names import short_name
from ..freigabe import darf_sitzung
from ..models import PlayalongStueck, Student, Teacher, ToolSession
from .. import vorlage_ki
from ..playalong_stueck import FESTE_ZEICHEN, StueckFehler, pruefe_stueck
from ..ws_auth import ws_guest, ws_identity
from ..ws_manager import RoomManager, receive_json, reject

router = APIRouter(prefix="/api/playalong", tags=["playalong"])
mgr = RoomManager()

# Ein Start darf höchstens so weit in Vergangenheit/Zukunft liegen (ms).
START_SPANNE = 120_000


# ── Stücke ──────────────────────────────────────────────────────────────────

class StueckKurz(BaseModel):
    id: int
    titel: str
    geteilt: bool
    mein: bool
    von: str | None
    stimmen: int
    tempo: int
    daten: dict


class StueckOut(BaseModel):
    id: int
    titel: str
    geteilt: bool
    mein: bool
    daten: dict


class StueckIn(BaseModel):
    daten: dict
    geteilt: bool = False


def _von(t: Teacher | None) -> str | None:
    if not t:
        return None
    return " ".join(x for x in [f"{t.first_name[:1]}." if t.first_name else "", t.last_name] if x) or None


def _darf_lesen(s: PlayalongStueck, lk: Teacher) -> bool:
    return s.created_by == lk.id or s.geteilt or lk.role == "admin"


def _hole(db: Session, sid: int, lk: Teacher, schreiben: bool = False) -> PlayalongStueck:
    s = db.get(PlayalongStueck, sid)
    if not s or not _darf_lesen(s, lk):
        raise HTTPException(404, "Stück nicht gefunden")
    if schreiben and s.created_by != lk.id and lk.role != "admin":
        raise HTTPException(403, "Nur das eigene Stück lässt sich ändern — kopieren geht.")
    return s


def _pruefe(daten: dict) -> dict:
    try:
        return pruefe_stueck(daten)
    except StueckFehler as e:
        raise HTTPException(422, str(e))


# ── Vorlage für die KI ──────────────────────────────────────────────────────

# Bausteine im Download-Dialog = Instrumentenarten: id → (Name, wozu, vorgewählt)
VORLAGE_MODULE = {
    "koerper": ("Bodypercussion", "Klatschen, Stampfen, Patschen, Schnipsen, Rufen — ohne Instrumente.", True),
    "perkussion": ("Rhythmusinstrumente", "Trommel, Shaker, Klanghölzer, Glocke, Tamburin, Becken.", True),
    "boomwhacker": ("Boomwhacker / Glockenspiel", "Töne mit Oktave (C4, F#4) — je Kind ein Rohr oder die ganze Melodie.", False),
    "akkord": ("Akkorde", "Ukulele, Gitarre, Orff-Bass: Akkordsymbole mit Länge.", False),
    "becher": ("Becher", "Becherspiel auf dem Tisch.", False),
    "frei": ("Freier Text", "Rufen oder Singen kurzer Silben (»Hey!«, »La«).", False),
}

GROOVE_INFO = {
    "aus": "kein Begleitrhythmus", "klick": "nur Metronom", "rock": "Rock (gerade Achtel)",
    "pop": "Pop/Disco (Bassdrum auf jedem Schlag)", "marsch": "Marsch", "walzer": "Walzer (für 3/4)",
    "reggae": "Reggae", "latin": "Latin", "hiphop": "Hip-Hop",
}

_BEISPIEL_STIMMEN = {
    "koerper": [
        {"id": "stampfen", "name": "Stampfen & Klatschen", "art": "koerper", "stufe": 1,
         "muster": [{"takt": 1, "folge": "st . kl . st . kl .", "mal": 8}]},
        {"id": "schnipsen", "name": "Schnipsen & Hey", "art": "koerper", "stufe": 3,
         "muster": [{"takt": 5, "folge": ". sn . sn sn . . sn", "mal": 3}, {"takt": 8, "folge": "sn . sn sn . . ru ."}]},
    ],
    "perkussion": [
        {"id": "trommel", "name": "Trommel", "art": "perkussion", "stufe": 1,
         "muster": [{"takt": 1, "folge": "tr . . . tr . tr .", "mal": 8}]},
        {"id": "shaker", "name": "Shaker", "art": "perkussion", "stufe": 2,
         "muster": [{"takt": 5, "folge": "sh sh sh sh sh sh sh sh", "mal": 4}]},
    ],
    "becher": [
        {"id": "becher", "name": "Becher", "art": "becher", "stufe": 2,
         "muster": [{"takt": 1, "folge": "ti . ti . kl . ab .", "mal": 8}]},
    ],
    "boomwhacker": [
        {"id": "melodie", "name": "Melodie (Glockenspiel)", "art": "boomwhacker", "stufe": 2,
         "muster": [{"takt": 1, "folge": "C4:2 D4:2 E4:2 C4:2", "mal": 2},
                    {"takt": 3, "folge": "E4:2 F4:2 G4:4", "mal": 2},
                    {"takt": 5, "folge": "G4 A4 G4 F4 E4:2 C4:2", "mal": 2},
                    {"takt": 7, "folge": "C4:2 G3:2 C4:4", "mal": 2}]},
    ],
    "akkord": [
        {"id": "akkorde", "name": "Ukulele", "art": "akkord", "stufe": 2,
         "muster": [{"takt": 1, "folge": "C:8 | G:8 | Am:8 | F:8", "mal": 2}]},
    ],
    "frei": [
        {"id": "rufen", "name": "Rufen", "art": "frei", "stufe": 1,
         "muster": [{"takt": 4, "folge": ". . . . . . Hey!:2"}, {"takt": 8, "folge": ". . . . . . Hey!:2"}]},
    ],
}

_BAUSTEINE = {
    "koerper": {"art": "koerper", "zeichen": FESTE_ZEICHEN["koerper"],
                "tipps": ["Stampfen und Patschen tragen den Grundschlag, Klatschen auf 2 und 4, Schnipsen für Offbeats.",
                          "'ru' (Hey!) sparsam als Höhepunkt am Ende eines Teils."]},
    "perkussion": {"art": "perkussion", "zeichen": FESTE_ZEICHEN["perkussion"],
                   "tipps": ["Trommel trägt den Grundschlag, Shaker spielt Achtel, Becken nur auf Schlusspunkte (lang: 'be:8')."]},
    "becher": {"art": "becher", "zeichen": FESTE_ZEICHEN["becher"],
               "tipps": ["Ein Becher-Muster dauert meist zwei Takte; 'hb' und 'ab' kommen immer paarweise."]},
    "boomwhacker": {
        "art": "boomwhacker",
        "zeichen": "Ton mit Oktave: C D E F G A H, Kreuz mit '#' (F#4, C#4), Oktave 3–5. "
                   "Der übliche Schul-Satz reicht von G3 bis E5; C4 ist das mittlere C.",
        "tipps": [
            "Für Boomwhacker in der Klasse: je Ton eine eigene Stimme (id z.B. 'c4', Name 'Rohr C') — "
            "jedes Kind hat ein Rohr und spielt nur seinen Ton.",
            "Für Glockenspiel/Xylofon: eine Stimme mit der ganzen Melodie.",
            "Nur gemeinfreie Melodien (Volkslieder, Klassik vor 1900) oder eigene — keine geschützten Songs.",
        ],
    },
    "akkord": {
        "art": "akkord",
        "zeichen": "Akkordsymbol: Grundton (C D E F G A H, B = B-Dur) + optional '#'/'b' + 'm' für Moll + optional "
                   "'7', 'maj7', 'sus4', 'sus2', 'dim', 'aug'. Beispiele: C, Am, G7, F#m, Hm, Dsus4.",
        "tipps": ["Akkorde fast immer mit Länge schreiben: ganzer 4/4-Takt bei raster 2 = 'C:8', halber Takt = 'C:4'."],
    },
    "frei": {"art": "frei", "zeichen": "beliebiger kurzer Text, höchstens 8 Zeichen, ohne Leerzeichen ('Hey!', 'La', 'Bum')",
             "tipps": ["Für Rufe und gesungene Silben, nicht für ganze Liedtexte."]},
}


def _vorlage_anleitung(an: list[str]) -> dict:
    abschnitte = {
        "felder": {
            "titel": "Pflicht, höchstens 120 Zeichen",
            "info": "optional: 1–2 Sätze für die Lehrkraft (Ablauf, worauf achten)",
            "tempo": "Schläge pro Minute, 30–260; Einstieg meist 80–110",
            "zaehler": "Schläge je Takt: 4 = 4/4, 3 = 3/4 (Walzer), 2–12",
            "raster": "Schritte je Schlag: 1 = Viertel, 2 = Achtel (Standard), 3 = Triolen, 4 = Sechzehntel",
            "takte": "Länge des Stücks in Takten, 1–256; typisch 16–32",
            "groove": GROOVE_INFO,
            "teile": "[{name, takt}] — Abschnitte wie Intro, Teil A, Refrain, Finale; 'takt' = erster Takt (ab 1). "
                     "Die Lehrkraft kann einzelne Teile in der Schleife üben.",
            "stimmen": "Pflicht, 1–16 Stimmen, siehe 'stimmen'",
        },
        "stimmen": {
            "id": "kurz, nur a-z, 0-9, '-' (z.B. 'trommel'), eindeutig",
            "name": "was auf dem Gerät der Lernenden steht, höchstens 40 Zeichen",
            "art": f"eine von: {', '.join(an)} (siehe 'bausteine')",
            "stufe": "1 leicht · 2 mittel · 3 knifflig — so teilt die Lehrkraft Gruppen nach Können ein",
            "farbe": "optional, '#rrggbb'",
            "muster": "die Einsätze in Kurzschrift, siehe 'muster'",
        },
        "muster": {
            "form": {"takt": "erster Takt, ab 1", "folge": "die Schritte als Text", "mal": "optional: so oft direkt hintereinander"},
            "regeln": [
                "In 'folge' trennen Leerzeichen die Schritte; '.' = Pause; '|' = Taktstrich, nur zum Lesen.",
                "Ein Takt hat zaehler × raster Schritte: bei 4/4 und raster 2 also 8 Zeichen je Takt (Achtel).",
                "'X:n' = Zeichen X hält n Schritte (lange Töne, Akkorde); die gehaltenen Schritte nicht als Pause dazuschreiben.",
                "Ein Durchgang belegt immer ganze Takte; 'mal' wiederholt ihn lückenlos dahinter.",
                "Mehrere Muster in einer Stimme für verschiedene Teile; Takte ohne Muster sind Pause für diese Stimme.",
                "Kein Muster darf über 'takte' hinausreichen.",
            ],
            "beispiel": {"takt": 5, "folge": "st . kl . st . kl .", "mal": 4,
                         "bedeutet": "Takte 5–8: Stampfen auf 1 und 3, Klatschen auf 2 und 4"},
        },
        "bausteine": {k: _BAUSTEINE[k] for k in an},
        "didaktik": [
            "3–8 Stimmen; Stufen mischen, damit jede Gruppe etwas Passendes findet.",
            "Leichte Stimmen auf den Zählzeiten, knifflige mit Offbeats und Sechzehnteln.",
            "Aufbauen: im Intro wenige Stimmen, später kommen Gruppen dazu, im Finale alle.",
            "Jede Stimme hat Einsätze, aber nicht jede spielt durchgehend — Pausen machen Einsätze spannend.",
            "Nur eigene Muster oder gemeinfreie Melodien; keine Liedtexte geschützter Songs.",
        ],
        "upload": "Die fertige .json im Play-Along unter »🎼 Stücke« → »⬆ Hochladen«. Danach lässt sich alles im Editor anpassen.",
    }
    return vorlage_ki.anleitung(
        "Erstelle ein Play-Along-Arrangement für Klassenmusizieren: Die Lehrkraft startet es am Beamer, jede Gruppe "
        "sieht ihre Stimme auf dem eigenen Gerät und spielt im Takt mit. Das Beispiel zeigt jede gewählte "
        "Instrumentenart — ersetze die Inhalte, behalte das Format.",
        abschnitte,
        [
            "Jede 'folge' hat je Takt genau zaehler × raster Schritte (lange Zeichen 'X:n' zählen n).",
            "Nur Zeichen aus 'bausteine' für die jeweilige 'art'.",
            "Kein Muster reicht über 'takte' hinaus; 'teile' stehen in aufsteigender Reihenfolge.",
            "Jede Stimme hat eine eindeutige 'id' und mindestens einen Einsatz.",
        ],
    )


def _vorlage_beispiel(an: list[str]) -> dict:
    return {
        "titel": "Beispiel-Groove",
        "info": "Erst spielen die Grundschlag-Gruppen, ab Takt 5 kommen die kniffligen dazu.",
        "tempo": 96, "zaehler": 4, "raster": 2, "takte": 8, "groove": "rock",
        "teile": [{"name": "Intro", "takt": 1}, {"name": "Teil A", "takt": 5}],
        "stimmen": [st for k in an for st in _BEISPIEL_STIMMEN[k]],
    }


@router.get("/template/optionen")
def vorlage_optionen(_: Teacher = Depends(get_current_teacher)):
    """Was der Download-Dialog anbietet: die Instrumentenarten."""
    return {"module": [{"id": k, "name": n, "beschreibung": b, "standard": st}
                       for k, (n, b, st) in VORLAGE_MODULE.items()]}


@router.get("/template")
def vorlage(module: str | None = None, _: Teacher = Depends(get_current_teacher)):
    """Vorlage zum Ausfüllen durch eine KI. `module` = Instrumentenarten
    (kommagetrennt) aus dem Download-Dialog; ohne Parameter: alle."""
    an = vorlage_ki.auswahl(module, VORLAGE_MODULE)
    if an is None:
        an = list(VORLAGE_MODULE)
    if not an:
        an = ["koerper"]
    return {"_ai_instructions": _vorlage_anleitung(an), **_vorlage_beispiel(an)}


@router.get("/stuecke", response_model=list[StueckKurz])
def liste(db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    zeilen = (db.query(PlayalongStueck)
              .filter(or_(PlayalongStueck.created_by == lk.id, PlayalongStueck.geteilt.is_(True)))
              .order_by(PlayalongStueck.titel).all())
    return [StueckKurz(id=s.id, titel=s.titel, geteilt=s.geteilt, mein=s.created_by == lk.id,
                       von=_von(s.creator), stimmen=len(s.daten.get("stimmen", [])),
                       tempo=int(s.daten.get("tempo", 0)), daten=s.daten) for s in zeilen]


@router.get("/stuecke/{sid}", response_model=StueckOut)
def eins(sid: int, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    s = _hole(db, sid, lk)
    return StueckOut(id=s.id, titel=s.titel, geteilt=s.geteilt, mein=s.created_by == lk.id, daten=s.daten)


@router.post("/stuecke", response_model=StueckOut, status_code=201)
def anlegen(body: StueckIn, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    daten = _pruefe(body.daten)
    s = PlayalongStueck(titel=daten["titel"], daten=daten, geteilt=body.geteilt, created_by=lk.id)
    db.add(s)
    db.commit()
    db.refresh(s)
    return StueckOut(id=s.id, titel=s.titel, geteilt=s.geteilt, mein=True, daten=s.daten)


@router.put("/stuecke/{sid}", response_model=StueckOut)
def aendern(sid: int, body: StueckIn, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    s = _hole(db, sid, lk, schreiben=True)
    daten = _pruefe(body.daten)
    s.titel, s.daten, s.geteilt = daten["titel"], daten, body.geteilt
    db.commit()
    return StueckOut(id=s.id, titel=s.titel, geteilt=s.geteilt, mein=s.created_by == lk.id, daten=s.daten)


@router.delete("/stuecke/{sid}", status_code=204)
def loeschen(sid: int, db: Session = Depends(get_db), lk: Teacher = Depends(get_current_teacher)):
    s = _hole(db, sid, lk, schreiben=True)
    db.delete(s)
    db.commit()


# ── Live-Raum ───────────────────────────────────────────────────────────────

@dataclass
class Person:
    name: str
    leiter: bool
    stimme: str | None = None


@dataclass
class Raum:
    leute: dict[str, Person] = field(default_factory=dict)
    stueck: dict | None = None
    transport: dict = field(default_factory=lambda: {"laeuft": False})
    freie_wahl: bool = True
    # Zuteilungen derer, die gerade weg sind (Handy gesperrt, WLAN-Abriss) —
    # wer zurückkommt, hat seine Stimme wieder.
    gemerkt: dict[str, str | None] = field(default_factory=dict)


_raeume: dict[str, Raum] = {}


def jetzt_ms() -> float:
    return time.time() * 1000


def _leute(raum: Raum) -> dict:
    return {
        "typ": "leute",
        "freieWahl": raum.freie_wahl,
        "leute": [{"key": k, "name": p.name, "leiter": p.leiter, "stimme": p.stimme}
                  for k, p in raum.leute.items()],
    }


def _zahl(roh, lo: float, hi: float) -> float | None:
    if isinstance(roh, bool) or not isinstance(roh, (int, float)) or not math.isfinite(roh):
        return None
    return roh if lo <= roh <= hi else None


def _transport(roh: dict, stueck: dict | None) -> dict | None:
    """Prüft einen Transport der Lehrkraft. ``None`` = verwerfen."""
    if not roh.get("laeuft"):
        return {"laeuft": False}
    if not stueck:
        return None
    start = _zahl(roh.get("start"), jetzt_ms() - START_SPANNE, jetzt_ms() + START_SPANNE)
    tempo = _zahl(roh.get("tempo"), 20, 320)
    schlaege = stueck["takte"] * stueck["zaehler"]
    ab = _zahl(roh.get("ab", 0), 0, schlaege)
    if start is None or tempo is None or ab is None:
        return None
    vor = _zahl(roh.get("vor", 0), 0, 16) or 0
    t = {"laeuft": True, "start": start, "tempo": tempo, "ab": ab, "schleife": None, "vor": int(vor)}
    sch = roh.get("schleife")
    if isinstance(sch, list) and len(sch) == 2:
        von, bis = _zahl(sch[0], 0, schlaege), _zahl(sch[1], 0, schlaege)
        if von is not None and bis is not None and bis > von:
            t["schleife"] = [von, bis]
    return t


def _stimmen_ids(raum: Raum) -> set[str]:
    return {s["id"] for s in (raum.stueck or {}).get("stimmen", [])}


@router.websocket("/{code}/ws")
async def playalong_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    code = code.upper()
    sitzung = db.query(ToolSession).filter_by(code=code, tool_slug="playalong").first()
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
        # Je Verbindung ein eigener Schlüssel: Beamer und eigenes Handy der
        # Lehrkraft dürfen gleichzeitig im Raum sein (ein Schülerschlüssel hält
        # nur einen Socket — die zweite Verbindung würde die erste verdrängen).
        key = f"l{identity[1]}-{secrets.token_hex(3)}" if leiter else f"t{identity[1]}"
        name = _von(teacher) or "Lehrkraft"
    elif identity:
        student = db.get(Student, identity[1])
        key, name = f"s{identity[1]}", short_name(student) if student else "?"
    else:
        key, name = f"g{guest.id}", guest.name

    await websocket.accept()
    raum = _raeume.setdefault(code, Raum())
    alt = raum.leute.get(key)
    stimme = alt.stimme if alt else raum.gemerkt.pop(key, None)
    if stimme not in _stimmen_ids(raum):
        stimme = None
    raum.leute[key] = Person(name=name, leiter=leiter, stimme=stimme)
    if leiter:
        mgr.add_teacher(code, websocket)
    else:
        mgr.add_student(code, key, websocket)
    await websocket.send_json({
        "typ": "willkommen", "du": key, "leiter": leiter, "s": jetzt_ms(),
        "stueck": raum.stueck, "transport": raum.transport,
    })
    await mgr.broadcast(code, _leute(raum))

    try:
        while True:
            n = await receive_json(websocket, db)
            typ = n.get("typ")
            ich = raum.leute.get(key)
            if ich is None:
                ich = raum.leute[key] = Person(name=name, leiter=leiter)

            if typ == "ping":
                t0 = _zahl(n.get("t0"), -1e15, 1e15)
                if t0 is not None:
                    await websocket.send_json({"typ": "pong", "t0": t0, "s": jetzt_ms()})

            # Auch die Lehrkraft darf sich auf der Spielerseite eine Stimme nehmen
            # (zum Ausprobieren); gezählt und zugeteilt werden nur Lernende.
            elif typ == "waehle":
                stimme = n.get("stimme")
                if raum.freie_wahl and (stimme is None or stimme in _stimmen_ids(raum)):
                    ich.stimme = stimme
                    await mgr.broadcast(code, _leute(raum))

            elif not leiter:
                continue

            elif typ == "stueck":
                try:
                    stueck = pruefe_stueck(n.get("stueck"))
                except StueckFehler as e:
                    await websocket.send_json({"typ": "fehler", "text": str(e)})
                    continue
                raum.stueck = stueck
                raum.transport = {"laeuft": False}
                ids = _stimmen_ids(raum)
                for p in raum.leute.values():
                    if p.stimme not in ids:
                        p.stimme = None
                raum.gemerkt = {k: v for k, v in raum.gemerkt.items() if v in ids}
                await mgr.broadcast(code, {"typ": "stueck", "stueck": stueck, "transport": raum.transport})
                await mgr.broadcast(code, _leute(raum))

            elif typ == "transport":
                t = _transport(n, raum.stueck)
                if t is not None:
                    raum.transport = t
                    await mgr.broadcast(code, {"typ": "transport", "transport": t})

            elif typ == "zuteilen":
                zuteilung = n.get("zuteilung")
                if isinstance(zuteilung, dict):
                    ids = _stimmen_ids(raum)
                    for k, stimme in zuteilung.items():
                        p = raum.leute.get(k)
                        if p and not p.leiter and (stimme is None or stimme in ids):
                            p.stimme = stimme
                    await mgr.broadcast(code, _leute(raum))

            elif typ == "freieWahl":
                raum.freie_wahl = bool(n.get("an"))
                await mgr.broadcast(code, _leute(raum))
    except WebSocketDisconnect:
        pass
    finally:
        if leiter:
            mgr.remove_teacher(code, websocket)
        else:
            mgr.remove_student(code, key, websocket)
        if leiter or key not in mgr.student_keys(code):
            weg = raum.leute.pop(key, None)
            if weg and weg.stimme:
                raum.gemerkt[key] = weg.stimme
            if not raum.leute:
                _raeume.pop(code, None)
            else:
                await mgr.broadcast(code, _leute(raum))
