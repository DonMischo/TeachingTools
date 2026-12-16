"""Erreichte Erfolge je Konto, damit sie auf jedem Gerät in /erfolge stehen.

Die Werkzeuge zählen weiter im Browser; hierher kommt nur, *dass* etwas
erreicht wurde. Speichern fügt ausschließlich hinzu: je Erfolg bleiben der
höchste Wert und das früheste Datum. Nur Konten, die Person kommt aus dem
Token — das Feld ``person`` im Aufruf sichert bloß ab, dass der Browser noch
dasselbe Konto meint (geteilter Rechner).

**Die Werte kommen vom Client und sind nicht prüfbar. Daraus werden nie
Hauspunkte.**
"""
from datetime import datetime, timezone
from typing import Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import KontoErfolg, Student, Teacher
from .speicher import _person

router = APIRouter(prefix="/api/erfolge", tags=["erfolge"])

MAX_JE_AUFRUF = 2000
MAX_JE_KONTO = 5000


class Erfolg(BaseModel):
    slug: str = Field(min_length=1, max_length=64, pattern=r"^[a-z0-9-]+$")
    erfolg: str = Field(min_length=1, max_length=80)
    wert: int = Field(ge=0, le=1_000_000_000)
    am: datetime | None = None


class ErfolgeIn(BaseModel):
    person: str
    erfolge: list[Erfolg] = Field(max_length=MAX_JE_AUFRUF)


def _utc(t: datetime) -> datetime:
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def _liste(db: Session, person: str, wer: dict[str, int]) -> dict:
    zeilen = db.query(KontoErfolg).filter_by(**wer).order_by(KontoErfolg.slug, KontoErfolg.erfolg).all()
    return {"person": person, "erfolge": [
        {"slug": z.slug, "erfolg": z.erfolg, "wert": z.wert, "am": _utc(z.erreicht_am)} for z in zeilen]}


@router.get("")
def meine(db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    return _liste(db, *_person(user))


@router.put("")
def hinzufuegen(body: ErfolgeIn, db: Session = Depends(get_db),
                user: Union[Teacher, Student] = Depends(get_current_user)):
    person, wer = _person(user)
    if body.person != person:
        raise HTTPException(403, "Diese Erfolge gehören zu einem anderen Konto.")
    da = {(z.slug, z.erfolg): z for z in db.query(KontoErfolg).filter_by(**wer)}
    jetzt = datetime.now(timezone.utc)
    for e in body.erfolge:
        am = min(_utc(e.am), jetzt) if e.am else jetzt
        zeile = da.get((e.slug, e.erfolg))
        if zeile is None:
            if len(da) >= MAX_JE_KONTO:
                raise HTTPException(413, "Zu viele Erfolge.")
            zeile = KontoErfolg(slug=e.slug, erfolg=e.erfolg, wert=e.wert, erreicht_am=am, **wer)
            try:
                with db.begin_nested():
                    db.add(zeile)
            except IntegrityError:  # ein zweites Gerät war im selben Augenblick da
                zeile = db.query(KontoErfolg).filter_by(slug=e.slug, erfolg=e.erfolg, **wer).one()
            da[(e.slug, e.erfolg)] = zeile
        zeile.wert = max(zeile.wert, e.wert)
        zeile.erreicht_am = min(_utc(zeile.erreicht_am), am)
    db.commit()
    return _liste(db, person, wer)
