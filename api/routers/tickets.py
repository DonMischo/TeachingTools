"""Tickets: Fehler, Wünsche, Verbesserungen und Fragen zu TT.

- Jedes Konto (Lehrkraft oder Schüler·in) sieht alle Tickets, legt welche an
  und gibt je Ticket eine Stimme (Upvote, umschaltbar).
- Ändern darf, wer das Ticket angelegt hat, oder ein Admin. Status und
  Antwort setzt nur ein Admin.
- Löschen: Autor·in oder Admin.
"""
from datetime import datetime
from typing import Literal, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..display_names import short_name
from ..models import Student, Teacher, Ticket, TicketStimme

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

Art = Literal["fehler", "wunsch", "verbesserung", "frage"]
Prio = Literal["dringend", "hoch", "normal", "nice"]
Status = Literal["offen", "in_arbeit", "erledigt", "abgelehnt"]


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


class TicketAdminIn(BaseModel):
    """Admin-Pflege im Board: jedes Feld einzeln, fehlende bleiben."""
    art: Art | None = None
    prio: Prio | None = None
    status: Status | None = None
    titel: str | None = Field(default=None, min_length=1, max_length=200)
    text: str | None = Field(default=None, max_length=20000)
    bereich: str | None = Field(default=None, max_length=80)
    antwort: str | None = Field(default=None, max_length=20000)
    notizen: list[Notiz] | None = Field(default=None, max_length=100)


class TicketOut(BaseModel):
    id: int
    art: str
    prio: str
    status: str
    titel: str
    text: str
    bereich: str
    autor: str
    antwort: str
    notizen: list[Notiz]
    stimmen: int
    gestimmt: bool
    eigen: bool
    erstellt_am: datetime
    geaendert_am: datetime


def _out(db: Session, t: Ticket, user: Union[Teacher, Student]) -> TicketOut:
    key = _key(user)
    anzahl = db.scalar(select(func.count()).select_from(TicketStimme).where(TicketStimme.ticket_id == t.id)) or 0
    gestimmt = db.scalar(select(TicketStimme.id).where(TicketStimme.ticket_id == t.id, TicketStimme.waehler == key)) is not None
    return TicketOut(
        id=t.id, art=t.art, prio=t.prio, status=t.status, titel=t.titel, text=t.text, bereich=t.bereich,
        autor=t.autor, antwort=t.antwort, notizen=t.notizen or [], stimmen=anzahl, gestimmt=gestimmt, eigen=t.autor_key == key,
        erstellt_am=t.erstellt_am, geaendert_am=t.geaendert_am,
    )


def _ticket(db: Session, ticket_id: int) -> Ticket:
    t = db.get(Ticket, ticket_id)
    if t is None:
        raise HTTPException(404, "Ticket nicht gefunden")
    return t


def _darf_aendern(t: Ticket, user: Union[Teacher, Student]) -> None:
    if t.autor_key != _key(user) and not _ist_admin(user):
        raise HTTPException(403, "Nur wer das Ticket angelegt hat, darf es ändern.")


@router.get("", response_model=list[TicketOut])
def liste(db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    tickets = db.scalars(select(Ticket).order_by(Ticket.erstellt_am.desc())).all()
    return [_out(db, t, user) for t in tickets]


@router.post("", response_model=TicketOut, status_code=201)
def anlegen(body: TicketIn, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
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
    for k, v in body.model_dump().items():
        setattr(t, k, v)
    db.commit()
    db.refresh(t)
    return _out(db, t, user)


@router.patch("/{ticket_id}", response_model=TicketOut)
def verwalten(ticket_id: int, body: TicketAdminIn, db: Session = Depends(get_db),
              user: Union[Teacher, Student] = Depends(get_current_user)):
    if not _ist_admin(user):
        raise HTTPException(403, "Status und Antwort setzt nur ein Admin.")
    t = _ticket(db, ticket_id)
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(t, k, v)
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
    db.delete(t)
    db.commit()
