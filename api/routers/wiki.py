"""Wiki: Seiten in Markdown.

- Lesen: jedes Konto. Anlegen und Ändern: jede Lehrkraft. Löschen: wer die
  Seite angelegt hat, oder ein Admin.
- ``POST /api/wiki/import``: eine oder mehrere Seiten aus der JSON-Vorlage
  (``{"titel", "kategorie", "inhalt"}`` oder ``{"seiten": [...]}``). Gibt es den
  Slug schon, wird die Seite überschrieben.
- ``GET /api/wiki/vorlage``: die JSON-Vorlage mit Beispiel-Markdown.
- ``GET /api/wiki/{slug}/export``: eine Seite im Vorlagen-Format.
- ``GET /api/wiki/feature/{id}``: die Seite zu einem Feature (id aus
  features.yml, ``feature`` in der Vorlage); das ☰-Menü der Werkzeuge nutzt das.

Markdown-Dateien liest das Frontend selbst und schickt sie als Vorlage-JSON.
"""
import re
import unicodedata
from datetime import datetime
from typing import Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import get_current_teacher, get_current_user
from ..database import get_db
from ..models import Student, Teacher, WikiSeite

router = APIRouter(prefix="/api/wiki", tags=["wiki"])

VORLAGE = {
    "seiten": [
        {
            "titel": "Beispielseite",
            "kategorie": "Anleitungen",
            "inhalt": (
                "# Beispielseite\n\n"
                "Ein Absatz mit **fett**, *kursiv*, `Code` und einem [Link](https://example.org).\n\n"
                "## Liste\n\n- erster Punkt\n- zweiter Punkt\n\n"
                "## Aufgaben\n\n- [x] erledigt\n- [ ] offen\n\n"
                "> Ein Zitat.\n\n"
                "```\nCodeblock\n```\n"
            ),
        }
    ]
}

_UMLAUTE = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss", "Ä": "ae", "Ö": "oe", "Ü": "ue"})


def slugify(titel: str) -> str:
    s = unicodedata.normalize("NFKD", titel.translate(_UMLAUTE)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:120] or "seite"


class SeiteIn(BaseModel):
    titel: str = Field(min_length=1, max_length=200)
    kategorie: str = Field(default="", max_length=80)
    inhalt: str = Field(default="", max_length=200_000)
    feature: str = Field(default="", max_length=60)

    @field_validator("titel", "kategorie")
    @classmethod
    def _strip(cls, v: str) -> str:
        return v.strip()

    @field_validator("titel")
    @classmethod
    def _titel(cls, v: str) -> str:
        if not v:
            raise ValueError("Titel fehlt")
        return v


class ImportIn(BaseModel):
    seiten: list[SeiteIn] = Field(min_length=1, max_length=200)


class SeiteKurz(BaseModel):
    slug: str
    titel: str
    kategorie: str
    feature: str
    geaendert_am: datetime


class SeiteOut(SeiteKurz):
    inhalt: str
    autor: str
    geaendert_von: str
    darf_loeschen: bool


def _name(t: Teacher) -> str:
    return f"{t.first_name} {t.last_name}".strip()


def _ist_admin(user: Union[Teacher, Student]) -> bool:
    return isinstance(user, Teacher) and user.role == "admin"


def _out(s: WikiSeite, user: Union[Teacher, Student]) -> SeiteOut:
    return SeiteOut(
        slug=s.slug, titel=s.titel, kategorie=s.kategorie, feature=s.feature or "", geaendert_am=s.geaendert_am, inhalt=s.inhalt,
        autor=s.autor, geaendert_von=s.geaendert_von,
        darf_loeschen=_ist_admin(user) or (isinstance(user, Teacher) and s.teacher_id == user.id),
    )


def _seite(db: Session, slug: str) -> WikiSeite:
    s = db.scalar(select(WikiSeite).where(WikiSeite.slug == slug))
    if s is None:
        raise HTTPException(404, "Seite nicht gefunden")
    return s


def _freier_slug(db: Session, titel: str) -> str:
    basis = slugify(titel)
    slug, n = basis, 2
    while db.scalar(select(WikiSeite.id).where(WikiSeite.slug == slug)) is not None:
        slug, n = f"{basis}-{n}", n + 1
    return slug


@router.get("", response_model=list[SeiteKurz])
def liste(db: Session = Depends(get_db), _: Union[Teacher, Student] = Depends(get_current_user)):
    return db.scalars(select(WikiSeite).order_by(WikiSeite.kategorie, WikiSeite.titel)).all()


@router.get("/vorlage")
def vorlage(_: Union[Teacher, Student] = Depends(get_current_user)):
    return VORLAGE


@router.post("", response_model=SeiteOut, status_code=201)
def anlegen(body: SeiteIn, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    s = WikiSeite(**body.model_dump(), slug=_freier_slug(db, body.titel), teacher_id=teacher.id,
                  autor=_name(teacher), geaendert_von=_name(teacher))
    db.add(s)
    db.commit()
    db.refresh(s)
    return _out(s, teacher)


@router.post("/import", response_model=list[SeiteKurz])
def importieren(body: ImportIn, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    """Seiten aus der Vorlage anlegen; gleicher Slug überschreibt."""
    ergebnis: list[WikiSeite] = []
    for seite in body.seiten:
        slug = slugify(seite.titel)
        s = db.scalar(select(WikiSeite).where(WikiSeite.slug == slug))
        if s is None:
            s = WikiSeite(slug=slug, teacher_id=teacher.id, autor=_name(teacher))
            db.add(s)
        s.titel, s.kategorie, s.inhalt, s.geaendert_von = seite.titel, seite.kategorie, seite.inhalt, _name(teacher)
        s.feature = seite.feature
        db.flush()
        ergebnis.append(s)
    db.commit()
    return ergebnis


@router.get("/feature/{feature}", response_model=SeiteOut)
def zum_feature(feature: str, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    s = db.scalar(select(WikiSeite).where(WikiSeite.feature == feature).order_by(WikiSeite.id))
    if s is None:
        raise HTTPException(404, "Zu diesem Feature gibt es noch keine Wiki-Seite.")
    return _out(s, user)


@router.get("/{slug}", response_model=SeiteOut)
def lesen(slug: str, db: Session = Depends(get_db), user: Union[Teacher, Student] = Depends(get_current_user)):
    return _out(_seite(db, slug), user)


@router.get("/{slug}/export")
def exportieren(slug: str, db: Session = Depends(get_db), _: Union[Teacher, Student] = Depends(get_current_user)):
    s = _seite(db, slug)
    return {"seiten": [{"titel": s.titel, "kategorie": s.kategorie, "inhalt": s.inhalt, "feature": s.feature or ""}]}


@router.put("/{slug}", response_model=SeiteOut)
def aendern(slug: str, body: SeiteIn, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    s = _seite(db, slug)
    s.titel, s.kategorie, s.inhalt, s.geaendert_von = body.titel, body.kategorie, body.inhalt, _name(teacher)
    s.feature = body.feature
    db.commit()
    db.refresh(s)
    return _out(s, teacher)


@router.delete("/{slug}", status_code=204)
def loeschen(slug: str, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    s = _seite(db, slug)
    if s.teacher_id != teacher.id and teacher.role != "admin":
        raise HTTPException(403, "Nur wer die Seite angelegt hat, darf sie löschen.")
    db.delete(s)
    db.commit()
