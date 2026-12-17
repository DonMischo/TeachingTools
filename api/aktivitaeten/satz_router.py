"""Gemeinsamer Router für Aktivitäten mit einer Bibliothek von Sätzen.

Ein Satz liegt in der Bibliothek einer Lehrkraft, auf Wunsch geteilt mit allen
Lehrkräften (nur die Besitzer·in ändert). Die Sitzung (ToolSession, ``ref_id`` →
Satz) hängt an genau einem Satz; wer den Code oder QR hat, bekommt über
``/{code}/satz`` den Inhalt zum Spielen, auch ohne Konto. Gebaut wird der
Router mit ``baue_satz_router``; die Aktivität liefert nur das Modell, die
Prüfung und die Form des Spielsatzes.

Das Modell braucht die Spalten ``id, titel, fach, inhalt (JSON), geteilt,
created_by, aktualisiert_am`` und die Beziehung ``autor`` (siehe karteikarten/modelle.py).
Die Fehlerklasse der Prüfung trägt eine Liste ``fehler``.
"""
from typing import Callable

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import get_current_teacher, get_player
from ..database import get_db
from ..models import Teacher
from ..sitzung import sitzung_fuer


class SatzIn(BaseModel):
    titel: str = Field(min_length=1, max_length=400)
    fach: str = Field(default="", max_length=400)
    inhalt: dict
    geteilt: bool = False


def baue_satz_router(
    *,
    slug: str,
    modell: type,
    pruefe: Callable[[SatzIn], tuple[str, str, dict]],
    fehler: type[Exception],
    spielsatz: Callable[[object], dict],
    kurz_extra: Callable[[dict], dict] = lambda inhalt: {},
    sitzung_text: str = "Das ist keine Sitzung dieser Aktivität.",
    fehlt_text: str = "Der Satz zu dieser Sitzung fehlt",
) -> APIRouter:
    """``pruefe`` gibt (titel, fach, inhalt) zurück oder wirft ``fehler``;
    ``spielsatz`` ist die Antwort von ``/{code}/satz``."""
    router = APIRouter(prefix=f"/api/{slug}", tags=[slug])

    def kurz(s, ich: Teacher) -> dict:
        return {
            "id": s.id, "titel": s.titel, "fach": s.fach, "geteilt": s.geteilt, "eigen": s.created_by == ich.id,
            "autor": f"{s.autor.first_name} {s.autor.last_name}".strip() if s.autor else "",
            **kurz_extra(s.inhalt or {}), "aktualisiert_am": s.aktualisiert_am,
        }

    def voll(s, ich: Teacher) -> dict:
        return {**kurz(s, ich), "inhalt": s.inhalt}

    def lade(db: Session, satz_id: int, ich: Teacher, *, schreiben: bool):
        s = db.get(modell, satz_id)
        if s is None or (s.created_by != ich.id and not s.geteilt):
            raise HTTPException(404, "Satz nicht gefunden")
        if schreiben and s.created_by != ich.id:
            raise HTTPException(403, "Nur die Ersteller:in darf den Satz ändern")
        return s

    def geprueft(body: SatzIn) -> tuple[str, str, dict]:
        try:
            return pruefe(body)
        except fehler as e:
            raise HTTPException(422, {"fehler": getattr(e, "fehler", [str(e)])}) from None

    @router.get("")
    def saetze(db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
        alle = (db.query(modell).filter(or_(modell.created_by == ich.id, modell.geteilt.is_(True)))
                .order_by(modell.fach, modell.titel).all())
        return [kurz(s, ich) for s in alle]

    @router.post("", status_code=201)
    def satz_anlegen(body: SatzIn, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
        titel, fach, inhalt = geprueft(body)
        s = modell(titel=titel, fach=fach, inhalt=inhalt, geteilt=body.geteilt, created_by=ich.id)
        db.add(s)
        db.commit()
        db.refresh(s)
        return voll(s, ich)

    # Spielansicht vor den Pfaden mit Satz-Id, damit ein Code nie als Id gelesen wird
    @router.get("/{code}/satz")
    def satz_zur_sitzung(code: str, db: Session = Depends(get_db), _spieler=Depends(get_player)):
        """Der Satz der Sitzung für Lernende, Gäste und die Lehrkraft selbst."""
        s = sitzung_fuer(db, code, slug, sitzung_text)
        if s.status == "closed":
            raise HTTPException(403, "Diese Sitzung ist geschlossen")
        satz = db.get(modell, s.ref_id) if s.ref_id else None
        if satz is None:
            raise HTTPException(404, fehlt_text)
        return spielsatz(satz)

    @router.get("/{satz_id}")
    def satz_lesen(satz_id: int, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
        return voll(lade(db, satz_id, ich, schreiben=False), ich)

    @router.put("/{satz_id}")
    def satz_aendern(satz_id: int, body: SatzIn, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
        s = lade(db, satz_id, ich, schreiben=True)
        s.titel, s.fach, s.inhalt = geprueft(body)
        s.geteilt = body.geteilt
        db.commit()
        db.refresh(s)
        return voll(s, ich)

    @router.delete("/{satz_id}", status_code=204)
    def satz_loeschen(satz_id: int, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
        db.delete(lade(db, satz_id, ich, schreiben=True))
        db.commit()

    return router
