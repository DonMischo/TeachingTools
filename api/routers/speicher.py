"""Spielstände je Konto: was eine Sim auf andere Geräte mitnimmt.

Nur für Module mit "speicher" in ihrer modul.json und nur für Konten (Gäste
behalten ihren Stand im Browser). Der Browser-Stand bleibt die Arbeitskopie
(frontend/src/lib/modulSpeicher.ts); der Server zählt je Speichern die
``version`` hoch und lehnt eine veraltete mit 409 ab.

Jede Antwort und jedes Speichern nennt die Person (»s12«, »l3«): an einem
geteilten Rechner kann das Konto gewechselt haben, während noch eine Änderung
wartet — sie darf dann nicht beim nächsten Kind landen.
"""
import json
from datetime import datetime, timezone
from typing import Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import ModulStand, Student, Teacher
from ..module import MODULE

router = APIRouter(prefix="/api/speicher", tags=["speicher"])


class SpeicherOut(BaseModel):
    daten: dict | list | str | int | float | bool | None
    version: int
    person: str
    aktualisiert_am: datetime | None


class SpeicherIn(BaseModel):
    daten: dict | list | str | int | float | bool
    version: int
    person: str


def _max_bytes(slug: str) -> int:
    speicher = MODULE.get(slug, {}).get("speicher")
    if not speicher:
        raise HTTPException(404, "Dieses Werkzeug speichert nichts auf dem Server.")
    return speicher["maxKB"] * 1024


def _person(user: Union[Teacher, Student]) -> tuple[str, dict[str, int]]:
    """Kennung wie im Frontend (lib/person.ts) und der passende Spaltenfilter."""
    if isinstance(user, Teacher):
        return f"l{user.id}", {"teacher_id": user.id}
    return f"s{user.id}", {"student_id": user.id}


@router.get("/{slug}", response_model=SpeicherOut)
def holen(slug: str, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    _max_bytes(slug)
    person, wer = _person(user)
    zeile = db.query(ModulStand).filter_by(slug=slug, **wer).first()
    if zeile is None:
        return SpeicherOut(daten=None, version=0, person=person, aktualisiert_am=None)
    return SpeicherOut(daten=zeile.daten, version=zeile.version, person=person, aktualisiert_am=zeile.aktualisiert_am)


@router.put("/{slug}")
def speichern(slug: str, body: SpeicherIn, db: Session = Depends(get_db),
              user: Union[Teacher, Student] = Depends(get_current_user)):
    grenze = _max_bytes(slug)
    person, wer = _person(user)
    if body.person != person:
        raise HTTPException(403, "Dieser Stand gehört zu einem anderen Konto.")
    if len(json.dumps(body.daten, ensure_ascii=False, separators=(",", ":")).encode()) > grenze:
        raise HTTPException(413, "Stand zu groß.")

    veraltet = HTTPException(409, "Inzwischen wurde anderswo gespeichert.")
    jetzt = datetime.now(timezone.utc)
    if body.version == 0:
        try:
            with db.begin_nested():
                db.add(ModulStand(slug=slug, daten=body.daten, version=1, aktualisiert_am=jetzt, **wer))
        except IntegrityError:
            raise veraltet
    else:
        # In einem Schritt prüfen und schreiben: zwei Geräte zugleich dürfen nicht beide gewinnen.
        getroffen = db.query(ModulStand).filter_by(slug=slug, version=body.version, **wer).update(
            {"daten": body.daten, "version": body.version + 1, "aktualisiert_am": jetzt},
            synchronize_session=False,
        )
        if not getroffen:
            raise veraltet
    db.commit()
    return {"version": body.version + 1}
