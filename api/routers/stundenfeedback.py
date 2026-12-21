"""
Stundenfeedback — »Bogen zur Unterrichtsbeobachtung« zu einer Stundenplanung.

Ablauf nach der Thüringer Handreichung: die unterrichtende Person (Besitzerin
der Planung) legt vorab KMK-Bereich, Kompetenz und Beobachtungsschwerpunkte in
ihrem Selbst-Bogen fest; wer die Planung geteilt bekommen hat, schreibt einen
Fremd-Bogen, der diese Schwerpunkte übernimmt. Kopfdaten kommen beim Anlegen
aus der Planung (Momentaufnahme, danach frei änderbar).

Sichtbarkeit: jede Person bearbeitet nur ihren eigenen Bogen; die Besitzerin
der Planung liest alle Bögen dazu, andere geteilte Lehrkräfte keine fremden.

  GET    /api/stundenplaner/{plan_id}/feedback
  POST   /api/stundenplaner/{plan_id}/feedback
  PUT    /api/stundenplaner/{plan_id}/feedback/{bogen_id}
  DELETE /api/stundenplaner/{plan_id}/feedback/{bogen_id}
  GET    /api/stundenplaner/{plan_id}/feedback/{bogen_id}/export/{fmt}
"""
import logging
import re
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from ..auth import get_current_teacher
from ..database import get_db
from ..models import LessonObservation, LessonPlan, Teacher
from ..stundenfeedback_export import BEREICHE, FORMATE, KOMPETENZEN, export as export_document
from .stundenplaner import _assert_access, _get_plan_or_404

router = APIRouter(prefix="/api/stundenplaner", tags=["stundenfeedback"])

MAX_SCHWERPUNKTE = 8
_DATUM_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class SchwerpunktIn(BaseModel):
    text: str = Field("", max_length=500)
    notiz: str = Field("", max_length=4000)


class BogenIn(BaseModel):
    lehrperson: str = Field("", max_length=200)
    beobachter: str = Field("", max_length=200)
    klasse: str = Field("", max_length=50)
    datum: str | None = None
    fach: str = Field("", max_length=100)
    thema: str = Field("", max_length=200)
    ziele_liegen_vor: bool = False
    bereich: str = ""
    kompetenz: int | None = None
    schwerpunkte: list[SchwerpunktIn] = Field(default_factory=list, max_length=MAX_SCHWERPUNKTE)
    weitere: str = Field("", max_length=8000)
    schlussfolgerungen: str = Field("", max_length=8000)

    @field_validator("datum")
    @classmethod
    def _datum(cls, v: str | None) -> str | None:
        if v in (None, ""):
            return None
        if not _DATUM_RE.match(v):
            raise ValueError("Datum im Format JJJJ-MM-TT")
        return v

    @model_validator(mode="after")
    def _kmk(self):
        if self.bereich and self.bereich not in BEREICHE:
            raise ValueError("Unbekannter KMK-Bereich")
        if self.kompetenz is not None:
            if self.kompetenz not in KOMPETENZEN:
                raise ValueError("Unbekannte KMK-Kompetenz")
            self.bereich = KOMPETENZEN[self.kompetenz][0]
        return self


def _name(t: Teacher | None) -> str:
    return f"{t.first_name} {t.last_name}".strip() if t else ""


def _out(b: LessonObservation, teacher_id: int) -> dict:
    return {
        "id": b.id, "plan_id": b.plan_id, "art": b.art,
        "author_id": b.author_id, "author_name": _name(b.author), "is_mine": b.author_id == teacher_id,
        "lehrperson": b.lehrperson, "beobachter": b.beobachter, "klasse": b.klasse, "datum": b.datum,
        "fach": b.fach, "thema": b.thema, "ziele_liegen_vor": b.ziele_liegen_vor,
        "bereich": b.bereich, "kompetenz": b.kompetenz, "schwerpunkte": b.schwerpunkte or [],
        "weitere": b.weitere, "schlussfolgerungen": b.schlussfolgerungen,
        "updated_at": b.updated_at.isoformat() if b.updated_at else None,
    }


def _plan_mit_zugang(plan_id: int, teacher: Teacher, db: Session) -> LessonPlan:
    plan = _get_plan_or_404(plan_id, db)
    _assert_access(plan, teacher.id)
    return plan


def _bogen_or_404(plan: LessonPlan, bogen_id: int, db: Session) -> LessonObservation:
    b = db.query(LessonObservation).filter_by(id=bogen_id, plan_id=plan.id).first()
    if not b:
        raise HTTPException(404, "Bogen nicht gefunden")
    return b


def _darf_lesen(plan: LessonPlan, b: LessonObservation, teacher_id: int) -> bool:
    return b.author_id == teacher_id or plan.teacher_id == teacher_id


@router.get("/{plan_id}/feedback")
def list_boegen(plan_id: int, teacher: Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    plan = _plan_mit_zugang(plan_id, teacher, db)
    q = db.query(LessonObservation).filter_by(plan_id=plan.id)
    if plan.teacher_id != teacher.id:
        q = q.filter_by(author_id=teacher.id)
    return [_out(b, teacher.id) for b in q.order_by(LessonObservation.created_at, LessonObservation.id)]


@router.post("/{plan_id}/feedback", status_code=201)
def create_bogen(plan_id: int, teacher: Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    """Legt den eigenen Bogen an, vorausgefüllt aus der Planung (und beim Fremd-Bogen
    mit Bereich, Kompetenz und Schwerpunkten aus dem Selbst-Bogen der Besitzerin)."""
    plan = _plan_mit_zugang(plan_id, teacher, db)
    if db.query(LessonObservation).filter_by(plan_id=plan.id, author_id=teacher.id).first():
        raise HTTPException(409, "Zu dieser Planung gibt es schon einen Bogen von dir")
    selbst = plan.teacher_id == teacher.id
    b = LessonObservation(
        plan_id=plan.id, author_id=teacher.id, art="selbst" if selbst else "fremd",
        lehrperson=_name(plan.teacher), beobachter="" if selbst else _name(teacher),
        klasse=plan.klasse or "", datum=plan.datum, fach=plan.fach or "", thema=plan.title or "",
        ziele_liegen_vor=any(str(z).strip() for z in plan.lernziele or []),
        bereich="", kompetenz=None, schwerpunkte=[], weitere="", schlussfolgerungen="",
    )
    if not selbst:
        vorlage = db.query(LessonObservation).filter_by(plan_id=plan.id, author_id=plan.teacher_id).first()
        if vorlage:
            b.bereich, b.kompetenz = vorlage.bereich, vorlage.kompetenz
            b.schwerpunkte = [{"text": s.get("text", ""), "notiz": ""}
                              for s in vorlage.schwerpunkte or [] if isinstance(s, dict) and s.get("text")]
    db.add(b)
    db.commit()
    db.refresh(b)
    return _out(b, teacher.id)


@router.put("/{plan_id}/feedback/{bogen_id}")
def update_bogen(plan_id: int, bogen_id: int, body: BogenIn,
                 teacher: Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    plan = _plan_mit_zugang(plan_id, teacher, db)
    b = _bogen_or_404(plan, bogen_id, db)
    if b.author_id != teacher.id:
        raise HTTPException(403, "Nur die Verfasserin oder der Verfasser kann den Bogen ändern")
    for k, v in body.model_dump().items():
        setattr(b, k, v)
    db.commit()
    db.refresh(b)
    return _out(b, teacher.id)


@router.delete("/{plan_id}/feedback/{bogen_id}", status_code=204)
def delete_bogen(plan_id: int, bogen_id: int,
                 teacher: Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    plan = _plan_mit_zugang(plan_id, teacher, db)
    b = _bogen_or_404(plan, bogen_id, db)
    if b.author_id != teacher.id:
        raise HTTPException(403, "Nur die Verfasserin oder der Verfasser kann den Bogen löschen")
    db.delete(b)
    db.commit()


@router.get("/{plan_id}/feedback/{bogen_id}/export/{fmt}")
def export_bogen(plan_id: int, bogen_id: int, fmt: str,
                 teacher: Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    if fmt not in FORMATE:
        raise HTTPException(400, f"Format nicht unterstützt: {fmt}. Erlaubt: {', '.join(FORMATE)}")
    plan = _plan_mit_zugang(plan_id, teacher, db)
    b = _bogen_or_404(plan, bogen_id, db)
    if not _darf_lesen(plan, b, teacher.id):
        raise HTTPException(404, "Bogen nicht gefunden")
    try:
        data = export_document(b, fmt)
    except Exception:
        logging.getLogger(__name__).exception("Stundenfeedback-Export fehlgeschlagen")
        data = None
    if data is None:
        raise HTTPException(503, "Export fehlgeschlagen (pandoc/LibreOffice)")
    mime, ext = FORMATE[fmt]
    name = re.sub(r"[^\w-]+", "_", f"Unterrichtsbeobachtung_{b.thema}").strip("_")[:70] + ext
    return Response(data, media_type=mime, headers={
        "Content-Disposition": f"attachment; filename=\"stundenfeedback{ext}\"; filename*=UTF-8''{quote(name)}"})
