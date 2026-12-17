"""Admin → Module: Aktivitäten mit eigenen Tabellen einrichten und entfernen (api/aktivitaeten).

Entfernen löscht die Tabellen samt Daten der Aktivität, ihre Sitzungen und merkt
den Slug in ``modul_entfernt``; nach einem Neustart lädt die API das Paket nicht
mehr. Das ist unumkehrbar, deshalb muss der Slug zur Bestätigung eingetippt werden.
Einrichten nimmt den Merker zurück; mit dem nächsten Neustart entstehen die
Tabellen leer neu.
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from .. import aktivitaeten as akt
from ..auth import require_admin
from ..availability import ALLE
from ..database import Base, get_db
from ..models import ModulEntfernt, SitzungStand, Teacher, ToolAvailability, ToolSession
from ..module import MODULE

router = APIRouter(prefix="/api/admin/aktivitaeten", tags=["admin"])


def _zeilen(db: Session, tabelle: str) -> int:
    # der Name stammt aus den Modellen der Aktivität, nie aus der Anfrage
    return db.execute(text(f'SELECT count(*) FROM "{tabelle}"')).scalar() or 0


def _sitzungen(db: Session, slug: str) -> int:
    return db.query(ToolSession).filter_by(tool_slug=slug).count()


def _pakete() -> list[str]:
    """Slugs aller Pakete im Ordner, geladen oder nicht."""
    return sorted(akt.slug_von(p.name) for p in akt.ORDNER.iterdir() if (p / "__init__.py").exists())


@router.get("")
def liste(db: Session = Depends(get_db), _: Teacher = Depends(require_admin)):
    entfernt = {z.slug for z in db.query(ModulEntfernt)}
    ergebnis = []
    for slug in _pakete():
        a = akt.AKTIVITAETEN.get(slug)
        ergebnis.append({
            "slug": slug, "titel": MODULE[slug]["titel"], "entfernt": slug in entfernt or a is None,
            "tabellen": [{"name": t, "zeilen": _zeilen(db, t)} for t in (a.tabellen if a else [])],
            "sitzungen": _sitzungen(db, slug),
        })
    return ergebnis


class Bestaetigung(BaseModel):
    bestaetigung: str


@router.post("/{slug}/entfernen")
def entfernen(slug: str, body: Bestaetigung, db: Session = Depends(get_db), admin: Teacher = Depends(require_admin)):
    a = akt.AKTIVITAETEN.get(slug)
    if a is None:
        raise HTTPException(404, "Diese Aktivität ist nicht eingerichtet.")
    if body.bestaetigung != slug:
        raise HTTPException(422, f"Zur Bestätigung den Namen »{slug}« eintippen.")
    summe = {t: _zeilen(db, t) for t in a.tabellen}
    # Sitzungen der Aktivität mit ihren Ständen; ref_id zeigt sonst ins Leere
    ids = [i for (i,) in db.query(ToolSession.id).filter_by(tool_slug=slug)]
    if ids:
        db.query(SitzungStand).filter(SitzungStand.session_id.in_(ids)).delete(synchronize_session=False)
        db.query(ToolSession).filter(ToolSession.id.in_(ids)).delete(synchronize_session=False)
    # Bis zum Neustart antworten die Routen mit 404 statt mit Fehlern: schulweit aus
    if not db.query(ToolAvailability).filter_by(tool_slug=slug, audience=ALLE).first():
        db.add(ToolAvailability(tool_slug=slug, capability="use", audience=ALLE, class_id=None, group_id=None,
                                allowed=False, updated_by=admin.id))
    db.merge(ModulEntfernt(slug=slug, entfernt_am=datetime.now(timezone.utc), entfernt_von=admin.id))
    db.commit()
    tabellen = [Base.metadata.tables[t] for t in a.tabellen]
    Base.metadata.drop_all(bind=db.get_bind(), tables=tabellen)
    akt.AKTIVITAETEN.pop(slug, None)
    akt.REF_MODELLE.pop(slug, None)
    return {"slug": slug, "geloescht": summe, "sitzungen": len(ids), "neustart": True}


@router.post("/{slug}/einrichten")
def einrichten(slug: str, db: Session = Depends(get_db), admin: Teacher = Depends(require_admin)):
    if slug not in _pakete():
        raise HTTPException(404, "Dafür gibt es kein Paket.")
    db.query(ModulEntfernt).filter_by(slug=slug).delete()
    db.query(ToolAvailability).filter_by(tool_slug=slug, audience=ALLE).delete()
    db.commit()
    return {"slug": slug, "neustart": True}
