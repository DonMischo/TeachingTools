"""Schulweite Schalter.

Hier liegt, was nicht an einem einzelnen Werkzeug haengt: wie lange ein
unangemeldeter QR-Zugang gilt (eine Sicherheitsentscheidung der Schule, kein
Knopf der einzelnen Lehrkraft — lesen darf sie trotzdem jede, die Hostansicht
schreibt die Zahl an den Schalter »Gäste erlauben«) und die Faecher der
Werkzeuge. Setzen darf nur ein Admin.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..auth import (
    GUEST_MINUTES_MAX, GUEST_MINUTES_MIN, STUDENT_MINUTES_MAX, STUDENT_MINUTES_MIN,
    get_current_user, require_admin,
)
from ..database import get_db
from ..models import SchoolSettings
from ..tool_catalog import CATALOG

router = APIRouter(prefix="/api/school", tags=["school"])


def _settings(db: Session) -> SchoolSettings:
    """Die Singleton-Zeile, notfalls angelegt (wie in seed.ensure_school_settings)."""
    row = db.get(SchoolSettings, 1)
    if row is None:
        row = SchoolSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


class GuestSettingsOut(BaseModel):
    """Wie lange ein QR/Join-Link-Gast drinbleibt, schulweit in Minuten."""
    guest_minutes: int
    min_minutes: int = GUEST_MINUTES_MIN
    max_minutes: int = GUEST_MINUTES_MAX
    # Wie lange eine Schueler-Anmeldung gilt (wer sich nicht abmeldet, muss danach neu rein).
    student_minutes: int
    student_min_minutes: int = STUDENT_MINUTES_MIN
    student_max_minutes: int = STUDENT_MINUTES_MAX


class GuestSettingsIn(BaseModel):
    guest_minutes: int = Field(ge=GUEST_MINUTES_MIN, le=GUEST_MINUTES_MAX)
    # Fehlt der Wert, bleibt die Schueler-Zeit wie sie ist.
    student_minutes: int | None = Field(default=None, ge=STUDENT_MINUTES_MIN, le=STUDENT_MINUTES_MAX)


def _guest_out(row: SchoolSettings) -> GuestSettingsOut:
    return GuestSettingsOut(guest_minutes=row.guest_token_minutes, student_minutes=row.student_token_minutes)


@router.get("/guest-settings", response_model=GuestSettingsOut)
def get_guest_settings(db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Lesen darf jede Lehrkraft — die Hostansicht schreibt die Zahl an den
    Schalter »Gäste erlauben«."""
    return _guest_out(_settings(db))


@router.put("/guest-settings", response_model=GuestSettingsOut)
def set_guest_settings(
    body: GuestSettingsIn,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    """Setzen nur ein Admin: die Zahl entscheidet, wie lange ein unangemeldeter
    Zugang gilt. Bereits ausgegebene Token behalten ihre alte Laufzeit — das
    Ablaufdatum steht im JWT; wer sie sofort loswerden will, startet den
    Gastzugang der Sitzung neu.
    """
    row = _settings(db)
    row.guest_token_minutes = body.guest_minutes
    if body.student_minutes is not None:
        row.student_token_minutes = body.student_minutes
    db.commit()
    return _guest_out(row)


# ── Fächer je Werkzeug ──────────────────────────────────────────────────────
# Die Übersichten (z. B. /simulationen) filtern nach Fach. Voreinstellungen
# stehen im Frontend; hier liegen nur die Abweichungen, die ein Admin von Hand
# gesetzt hat — schulweit, damit alle Lehrkräfte dieselben Fächer sehen.

FAECHER_MAX = 8
FACH_LAENGE_MAX = 30


class ToolFaecherOut(BaseModel):
    faecher: dict[str, list[str]]


class ToolFaecherIn(BaseModel):
    # None heißt: zurück zur Voreinstellung.
    faecher: list[str] | None


@router.get("/tool-faecher", response_model=ToolFaecherOut)
def get_tool_faecher(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return ToolFaecherOut(faecher=_settings(db).tool_faecher or {})


@router.put("/tool-faecher/{slug}", response_model=ToolFaecherOut)
def set_tool_faecher(
    slug: str,
    body: ToolFaecherIn,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    if slug not in {t.slug for t in CATALOG}:
        raise HTTPException(404, "Unbekanntes Werkzeug")
    row = _settings(db)
    neu = dict(row.tool_faecher or {})
    if body.faecher is None:
        neu.pop(slug, None)
    else:
        sauber: list[str] = []
        for f in body.faecher:
            f = " ".join(str(f).split())
            if not f:
                continue
            if len(f) > FACH_LAENGE_MAX:
                raise HTTPException(422, f"Fach zu lang (höchstens {FACH_LAENGE_MAX} Zeichen)")
            if f.casefold() not in {x.casefold() for x in sauber}:
                sauber.append(f)
        if len(sauber) > FAECHER_MAX:
            raise HTTPException(422, f"Höchstens {FAECHER_MAX} Fächer je Werkzeug")
        neu[slug] = sauber
    # Neues Objekt zuweisen — eine geänderte JSON-Spalte merkt SQLAlchemy sonst nicht.
    row.tool_faecher = neu
    db.commit()
    return ToolFaecherOut(faecher=row.tool_faecher)
