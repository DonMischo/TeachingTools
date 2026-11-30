"""Sitzungen mit Kolleg·innen teilen (Vertretung).

Wer eine Sitzung leiten darf: die Lehrkraft, der sie gehört, Admins — und
jede Lehrkraft, mit der die Besitzerin sie geteilt hat (``SitzungFreigabe``).
Geteilt ist nicht eigen: Weiterteilen darf nur die Besitzerin, und die
Sitzungslisten führen geteilte Sitzungen getrennt (``mine`` bleibt False).
"""
from sqlalchemy.orm import Session

from .join_codes import BY_KEY
from .models import SitzungFreigabe, Teacher


def ist_freigegeben(db: Session, tool: str, code: str, teacher_id: int) -> bool:
    return db.query(SitzungFreigabe.id).filter_by(tool=tool, code=code, teacher_id=teacher_id).first() is not None


def ist_besitzer(tool: str, session, teacher: Teacher | None) -> bool:
    return teacher is not None and getattr(session, BY_KEY[tool].owner_column, None) == teacher.id


def darf_leiten(db: Session, teacher: Teacher | None, tool: str, session) -> bool:
    """Besitzerin, Admin oder per Freigabe geteilt."""
    if teacher is None:
        return False
    if teacher.role == "admin" or ist_besitzer(tool, session, teacher):
        return True
    return ist_freigegeben(db, tool, getattr(session, BY_KEY[tool].column), teacher.id)


def darf_vertreten(db: Session, teacher: Teacher | None, tool: str, session) -> bool:
    """Besitzerin oder per Freigabe geteilt — ohne Admin-Sonderrecht (dort, wo
    es um Punkte oder die Einstellungen der Lehrkraft geht)."""
    return ist_besitzer(tool, session, teacher) or (
        teacher is not None and ist_freigegeben(db, tool, getattr(session, BY_KEY[tool].column), teacher.id))


def darf_sitzung(db: Session, teacher: Teacher | None, session) -> bool:
    """Kurzform für Werkzeugsitzungen (ToolSession: alle Sims und Werkzeuge)."""
    return darf_leiten(db, teacher, "simulation", session)
