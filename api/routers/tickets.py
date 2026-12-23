"""Tickets: Fehler, Wünsche, Verbesserungen und Fragen zu TT.

- Jedes Konto (Lehrkraft oder Schüler·in) sieht alle Tickets, legt welche an
  und gibt je Ticket eine Stimme (Upvote, umschaltbar).
- Ändern darf, wer das Ticket angelegt hat, oder ein Admin. Status und
  Antwort setzt nur ein Admin.
- Löschen: Autor·in oder Admin.
- Zeiterfassung (nur Admin): Uhr starten/stoppen oder Einträge von Hand;
  andere Konten sehen die Zeiten nicht.
- Export/Import (nur Admin) als JSON, um Tickets zwischen Instanzen zu tragen
  (Schule ↔ zu Hause). Abgeglichen wird über ``uid``, sonst über den Titel;
  ``?probe=true`` zeigt nur, was passieren würde.
- ``feature``: betroffenes Feature als id aus features.yml; die Auswahl liefert
  ``GET /api/tickets/features`` (für jedes Konto, anders als /api/ueberblick).
- ``bereich``: freie Kategorie; ``GET /api/tickets/bereiche`` liefert die
  schon benutzten zum Wiederverwenden.
- ``bilder``: Screenshots. ``POST /api/tickets/bilder`` legt eins in
  data/tickets ab (das Formular lädt beim Einfügen sofort hoch), das Ticket
  merkt sich die Dateinamen. Ausgeliefert wird nur an angemeldete Konten,
  weil Screenshots Namen von Lernenden zeigen können. Export/Import trägt
  die Bilder nicht mit.
"""
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Union

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..display_names import short_name
from ..models import Student, Teacher, Ticket, TicketStimme
from .ueberblick import ueberblick

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

Art = Literal["fehler", "wunsch", "verbesserung", "frage"]
Prio = Literal["dringend", "hoch", "normal", "nice"]
Status = Literal["offen", "in_arbeit", "erledigt", "abgelehnt"]

ORDNER = Path(__file__).parent.parent.parent / "data" / "tickets"
MAX_BILD_BYTES = 8 * 1024 * 1024
MAX_BILDER = 10
# Die Endung kommt aus dem Inhalt, nicht aus dem Dateinamen (eingefügte
# Screenshots heißen ohnehin alle »image.png«).
_SIGNATUREN = ((b"\x89PNG", ".png"), (b"\xff\xd8\xff", ".jpg"), (b"GIF8", ".gif"))
BILD_NAME = r"^[0-9a-f]{32}\.(png|jpg|gif|webp)$"


def _endung(daten: bytes) -> str | None:
    if daten[:4] == b"RIFF" and daten[8:12] == b"WEBP":
        return ".webp"
    return next((e for sig, e in _SIGNATUREN if daten.startswith(sig)), None)


def _key(user: Union[Teacher, Student]) -> str:
    return f"t:{user.id}" if isinstance(user, Teacher) else f"s:{user.id}"


def _name(user: Union[Teacher, Student]) -> str:
    if isinstance(user, Teacher):
        return f"{user.first_name} {user.last_name}".strip()
    return short_name(user)


def _ist_admin(user: Union[Teacher, Student]) -> bool:
    return isinstance(user, Teacher) and user.role == "admin"


class TicketIn(BaseModel):
    art: Art
    prio: Prio = "normal"
    titel: str = Field(min_length=1, max_length=200)
    text: str = Field(default="", max_length=20000)
    bereich: str = Field(default="", max_length=80)
    feature: str = Field(default="", max_length=60)
    bilder: list[str] = Field(default_factory=list, max_length=MAX_BILDER)

    @field_validator("bilder")
    @classmethod
    def _bilder(cls, v: list[str]) -> list[str]:
        if any(not re.match(BILD_NAME, b) for b in v):
            raise ValueError("Unbekanntes Bild")
        return list(dict.fromkeys(v))

    @field_validator("titel")
    @classmethod
    def _titel(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Titel fehlt")
        return v


class Notiz(BaseModel):
    t: str = Field(max_length=500)
    done: bool = False


class Zeit(BaseModel):
    start: datetime
    minuten: int | None = Field(default=None, ge=0, le=24 * 60)
    notiz: str = Field(default="", max_length=300)


class TicketAdminIn(BaseModel):
    """Admin-Pflege im Board: jedes Feld einzeln, fehlende bleiben."""
    art: Art | None = None
    prio: Prio | None = None
    status: Status | None = None
    titel: str | None = Field(default=None, min_length=1, max_length=200)
    text: str | None = Field(default=None, max_length=20000)
    bereich: str | None = Field(default=None, max_length=80)
    feature: str | None = Field(default=None, max_length=60)
    antwort: str | None = Field(default=None, max_length=20000)
    notizen: list[Notiz] | None = Field(default=None, max_length=100)
    zeiten: list[Zeit] | None = Field(default=None, max_length=500)


class TicketOut(BaseModel):
    id: int
    art: str
    prio: str
    status: str
    titel: str
    text: str
    bereich: str
    feature: str
    bilder: list[str]
    autor: str
    antwort: str
    notizen: list[Notiz]
    zeiten: list[Zeit]
    zeit_minuten: int
    uhr_seit: datetime | None
    stimmen: int
    gestimmt: bool
    eigen: bool
    erstellt_am: datetime
    geaendert_am: datetime


def _out(db: Session, t: Ticket, user: Union[Teacher, Student]) -> TicketOut:
    return _alle_out(db, [t], user)[0]


def _alle_out(db: Session, tickets: list[Ticket], user: Union[Teacher, Student]) -> list[TicketOut]:
    hier = TicketStimme.ticket_id.in_([t.id for t in tickets])
    anzahl = dict(db.execute(select(TicketStimme.ticket_id, func.count()).where(hier).group_by(TicketStimme.ticket_id)).all())
    eigene = set(db.scalars(select(TicketStimme.ticket_id).where(hier, TicketStimme.waehler == _key(user))))
    return [_ticket_out(t, user, anzahl.get(t.id, 0), t.id in eigene) for t in tickets]


def _ticket_out(t: Ticket, user: Union[Teacher, Student], anzahl: int, gestimmt: bool) -> TicketOut:
    zeiten = (t.zeiten or []) if _ist_admin(user) else []
    laeuft = next((z for z in zeiten if z.get("minuten") is None), None)
    return TicketOut(
        id=t.id, art=t.art, prio=t.prio, status=t.status, titel=t.titel, text=t.text, bereich=t.bereich,
        feature=t.feature or "", bilder=t.bilder or [], autor=t.autor, antwort=t.antwort, notizen=t.notizen or [], zeiten=zeiten,
        zeit_minuten=sum(z.get("minuten") or 0 for z in zeiten), uhr_seit=laeuft["start"] if laeuft else None,
        stimmen=anzahl, gestimmt=gestimmt, eigen=t.autor_key == _key(user),
        erstellt_am=t.erstellt_am, geaendert_am=t.geaendert_am,
    )


def _nur_admin(user: Union[Teacher, Student]) -> None:
    if not _ist_admin(user):
        raise HTTPException(403, "Nur für Admins.")


def _ticket(db: Session, ticket_id: int) -> Ticket:
    t = db.get(Ticket, ticket_id)
    if t is None:
        raise HTTPException(404, "Ticket nicht gefunden")
    return t


def _darf_aendern(t: Ticket, user: Union[Teacher, Student]) -> None:
    if t.autor_key != _key(user) and not _ist_admin(user):
        raise HTTPException(403, "Nur wer das Ticket angelegt hat, darf es ändern.")


def _bilder_da(bilder: list[str]) -> None:
    if any(not (ORDNER / b).is_file() for b in bilder):
        raise HTTPException(422, "Ein Bild fehlt, bitte neu einfügen.")


def _aufraeumen(db: Session, namen: set[str]) -> None:
    """Bilder löschen, die kein Ticket mehr benutzt."""
    if not namen:
        return
    benutzt = {b for bilder in db.scalars(select(Ticket.bilder)).all() for b in (bilder or [])}
    for b in namen - benutzt:
        (ORDNER / b).unlink(missing_ok=True)


@router.post("/bilder", status_code=201)
async def bild_hochladen(file: UploadFile = File(...), _: Union[Teacher, Student] = Depends(get_current_user)):
    """Ein Bild (PNG, JPEG, GIF, WebP) ablegen; den Namen trägt das Formular ins Ticket ein."""
    daten = await file.read(MAX_BILD_BYTES + 1)
    if len(daten) > MAX_BILD_BYTES:
        raise HTTPException(413, "Bild zu groß (höchstens 8 MB).")
    endung = _endung(daten)
    if endung is None:
        raise HTTPException(400, "Das ist kein Bild (PNG, JPEG, GIF oder WebP).")
    ORDNER.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{endung}"
    (ORDNER / name).write_bytes(daten)
    return {"datei": name}


@router.get("/bilder/{datei}")
def bild(datei: str, _: Union[Teacher, Student] = Depends(get_current_user)):
    if not re.match(BILD_NAME, datei) or not (ORDNER / datei).is_file():
        raise HTTPException(404, "Bild nicht gefunden")
    return FileResponse(ORDNER / datei, headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=86400"})


@router.get("", response_model=list[TicketOut])
def liste(db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    tickets = db.scalars(select(Ticket).order_by(Ticket.erstellt_am.desc())).all()
    return _alle_out(db, tickets, user)


FORMAT = "tt-tickets"
FELDER = ("art", "prio", "status", "titel", "text", "bereich", "feature", "antwort", "notizen")


class TicketExport(BaseModel):
    uid: str = Field(min_length=1, max_length=36)
    art: Art
    prio: Prio
    status: Status
    titel: str = Field(min_length=1, max_length=200)
    text: str = Field(default="", max_length=20000)
    bereich: str = Field(default="", max_length=80)
    feature: str = Field(default="", max_length=60)
    autor: str = Field(default="", max_length=120)
    antwort: str = Field(default="", max_length=20000)
    notizen: list[Notiz] = Field(default_factory=list, max_length=100)
    zeiten: list[Zeit] = Field(default_factory=list, max_length=500)
    stimmen: int = 0  # nur zur Info, Stimmen hängen an Konten der Instanz
    erstellt_am: datetime | None = None
    geaendert_am: datetime | None = None


class ExportDatei(BaseModel):
    format: Literal["tt-tickets"] = FORMAT
    version: int = 1
    exportiert_am: datetime | None = None
    tickets: list[TicketExport] = Field(max_length=5000)


class ImportErgebnis(BaseModel):
    neu: list[str]
    aktualisiert: list[str]
    lokal_neuer: list[str]
    gleich: int


def _titel_key(titel: str) -> str:
    return re.sub(r"\s+", " ", titel).strip().casefold()


def _utc(d: datetime | None) -> datetime | None:
    return d.replace(tzinfo=timezone.utc) if d is not None and d.tzinfo is None else d


class FeatureOut(BaseModel):
    id: str
    name: str
    gruppe: str


@router.get("/features", response_model=list[FeatureOut])
def features(_: Union[Teacher, Student] = Depends(get_current_user)):
    """Alle Features aus features.yml zum Auswählen, nach Bereich."""
    return [FeatureOut(id=e["id"], name=e["name"], gruppe=b["name"])
            for b in ueberblick()["bereiche"] if b["id"] != "datenschutz" for e in b["eintraege"]]


@router.get("/bereiche", response_model=list[str])
def bereiche(db: Session = Depends(get_db), _: Union[Teacher, Student] = Depends(get_current_user)):
    """Schon benutzte Bereiche (Kategorien) zum Wiederverwenden, alphabetisch."""
    werte = db.scalars(select(Ticket.bereich).where(Ticket.bereich != "").distinct()).all()
    return sorted(werte, key=str.casefold)


@router.get("/export", response_model=ExportDatei)
def exportieren(db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    _nur_admin(user)
    tickets = db.scalars(select(Ticket).order_by(Ticket.erstellt_am)).all()
    zeilen = []
    for t in tickets:
        o = _out(db, t, user)
        zeilen.append(TicketExport(uid=t.uid, **{k: getattr(o, k) for k in FELDER}, autor=t.autor, zeiten=o.zeiten,
                                   stimmen=o.stimmen, erstellt_am=t.erstellt_am, geaendert_am=t.geaendert_am))
    return ExportDatei(exportiert_am=_jetzt(), tickets=zeilen)


@router.post("/import", response_model=ImportErgebnis)
def importieren(body: ExportDatei, probe: bool = False, db: Session = Depends(get_db),
                user: Union[Teacher, Student] = Depends(get_current_user)):
    """Gleicht die Datei mit den vorhandenen Tickets ab: neue anlegen, bei
    Unterschieden die neuere Fassung behalten. Zeiten beider Seiten werden
    zusammengeführt (über den Startzeitpunkt), damit keine Arbeitszeit verloren geht."""
    _nur_admin(user)
    vorhanden = db.scalars(select(Ticket)).all()
    nach_uid = {t.uid: t for t in vorhanden}
    nach_titel = {_titel_key(t.titel): t for t in vorhanden}
    erg = ImportErgebnis(neu=[], aktualisiert=[], lokal_neuer=[], gleich=0)
    for e in body.tickets:
        daten = e.model_dump(mode="json")
        t = nach_uid.get(e.uid) or nach_titel.get(_titel_key(e.titel))
        if t is None:
            erg.neu.append(e.titel)
            if not probe:
                t = Ticket(uid=e.uid, autor_key="import", autor=e.autor or "Import",
                           zeiten=daten["zeiten"], **{k: daten[k] for k in FELDER})
                if e.erstellt_am:
                    t.erstellt_am = e.erstellt_am
                db.add(t)
                nach_uid[e.uid] = t
                nach_titel[_titel_key(e.titel)] = t
            continue
        lokal = {k: getattr(t, k) for k in FELDER}
        lokal["notizen"] = [Notiz(**n).model_dump() for n in (t.notizen or [])]
        starts = {_zeit_key(z["start"]) for z in (t.zeiten or [])}
        neue_zeiten = [z for z in daten["zeiten"] if _zeit_key(z["start"]) not in starts]
        felder_gleich = lokal == {k: daten[k] for k in FELDER}
        if felder_gleich and not neue_zeiten:
            erg.gleich += 1
            continue
        datei_neuer = e.geaendert_am is not None and _utc(e.geaendert_am) > _utc(t.geaendert_am)
        if felder_gleich or datei_neuer:
            erg.aktualisiert.append(e.titel)
            if not probe:
                if datei_neuer:
                    for k in FELDER:
                        setattr(t, k, daten[k])
                t.zeiten = [*(t.zeiten or []), *neue_zeiten]
        else:
            erg.lokal_neuer.append(e.titel)
            if not probe and neue_zeiten:
                t.zeiten = [*(t.zeiten or []), *neue_zeiten]
    if not probe:
        db.commit()
    return erg


def _zeit_key(start: str) -> str:
    """Startzeit normalisiert (UTC, Sekunden), damit »+00:00« und »Z« gleich zählen."""
    d = _utc(datetime.fromisoformat(start.replace("Z", "+00:00")))
    return d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")


@router.post("", response_model=TicketOut, status_code=201)
def anlegen(body: TicketIn, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    _bilder_da(body.bilder)
    t = Ticket(**body.model_dump(), autor_key=_key(user), autor=_name(user))
    db.add(t)
    db.commit()
    db.refresh(t)
    return _out(db, t, user)


@router.put("/{ticket_id}", response_model=TicketOut)
def aendern(ticket_id: int, body: TicketIn, db: Session = Depends(get_db),
            user: Union[Teacher, Student] = Depends(get_current_user)):
    t = _ticket(db, ticket_id)
    _darf_aendern(t, user)
    _bilder_da(body.bilder)
    weg = set(t.bilder or []) - set(body.bilder)
    for k, v in body.model_dump().items():
        setattr(t, k, v)
    db.commit()
    _aufraeumen(db, weg)
    db.refresh(t)
    return _out(db, t, user)


@router.patch("/{ticket_id}", response_model=TicketOut)
def verwalten(ticket_id: int, body: TicketAdminIn, db: Session = Depends(get_db),
              user: Union[Teacher, Student] = Depends(get_current_user)):
    if not _ist_admin(user):
        raise HTTPException(403, "Status und Antwort setzt nur ein Admin.")
    t = _ticket(db, ticket_id)
    for k, v in body.model_dump(exclude_none=True, mode="json").items():
        setattr(t, k, v)
    db.commit()
    db.refresh(t)
    return _out(db, t, user)


def _jetzt() -> datetime:
    return datetime.now(timezone.utc)


@router.post("/{ticket_id}/uhr/start", response_model=TicketOut)
def uhr_start(ticket_id: int, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    _nur_admin(user)
    t = _ticket(db, ticket_id)
    zeiten = list(t.zeiten or [])
    if not any(z.get("minuten") is None for z in zeiten):
        zeiten.append({"start": _jetzt().isoformat(), "minuten": None, "notiz": ""})
        t.zeiten = zeiten
        db.commit()
        db.refresh(t)
    return _out(db, t, user)


@router.post("/{ticket_id}/uhr/stopp", response_model=TicketOut)
def uhr_stopp(ticket_id: int, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    _nur_admin(user)
    t = _ticket(db, ticket_id)
    zeiten = []
    for z in t.zeiten or []:
        if z.get("minuten") is None:
            start = datetime.fromisoformat(z["start"])
            if start.tzinfo is None:
                start = start.replace(tzinfo=timezone.utc)
            z = {**z, "minuten": max(1, round((_jetzt() - start).total_seconds() / 60))}
        zeiten.append(z)
    t.zeiten = zeiten
    db.commit()
    db.refresh(t)
    return _out(db, t, user)


@router.post("/{ticket_id}/stimme", response_model=TicketOut)
def stimme(ticket_id: int, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    """Schaltet die eigene Stimme um."""
    t = _ticket(db, ticket_id)
    key = _key(user)
    vorhanden = db.scalar(select(TicketStimme).where(TicketStimme.ticket_id == t.id, TicketStimme.waehler == key))
    if vorhanden:
        db.delete(vorhanden)
    else:
        db.add(TicketStimme(ticket_id=t.id, waehler=key))
    db.commit()
    return _out(db, t, user)


@router.delete("/{ticket_id}", status_code=204)
def loeschen(ticket_id: int, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    t = _ticket(db, ticket_id)
    _darf_aendern(t, user)
    db.query(TicketStimme).filter(TicketStimme.ticket_id == t.id).delete()
    weg = set(t.bilder or [])
    db.delete(t)
    db.commit()
    _aufraeumen(db, weg)
