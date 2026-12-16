"""Unterrichtssperre: eine Klasse (oder Gruppe) an die Werkzeuge der Stunde binden.

Hier liegen Tabelle und Regeln, die Endpunkte stehen in routers/unterricht.py.
availability.py fragt `erlaubte_werkzeuge` — deshalb importiert dieses Modul
availability nicht. Die Sperre nimmt nur weg, sie erlaubt nie etwas.
"""
from datetime import datetime, timedelta, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, false, or_
from sqlalchemy.orm import Mapped, Session, mapped_column, relationship

from .database import Base
from .join_codes import BY_KEY
from .models import Student, Teacher

# Ohne »Verlängern« endet eine Sperre von selbst: eine vergessene darf den
# Kindern nicht bis in den Abend folgen.
DAUER = timedelta(minutes=90)
# Werkzeuge ohne Auf/Zu in join_codes: an diesem Status ist ihre Sitzung vorbei.
ENDSTATUS = {"caputh": "finished", "bingo": "closed", "auction": "closed",
             "lueckentext": "finished", "wettschreiben": "fertig"}
# Schüler-Id → time.monotonic() der letzten Nachfrage. Im Prozess, wie die
# Live-Räume: nach einem Neustart zählt sich die Klasse in Sekunden neu.
gesehen: dict[int, float] = {}


class Unterricht(Base):
    __tablename__ = "unterricht"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    # Genau eines von beiden
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), index=True)
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="CASCADE"), index=True)
    # [{"slug": "dla"} | {"slug": "pixel", "tool": "simulation", "code": "ABC123"}]
    # Immer neu zuweisen, nie in der Liste ändern: JSON merkt das sonst nicht.
    werkzeuge: Mapped[list] = mapped_column(JSON, nullable=False)
    aktiv: Mapped[str] = mapped_column(String(50), nullable=False)
    # Zuletzt »alle hierher«: ändert sich der Wert, wechseln die Lernenden.
    gerufen_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    schwarz: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=false(), default=False)
    schwarz_text: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    schwarz_seit: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Die Sitzung, aus der heraus gebunden wurde; endet sie, endet die Sperre.
    quelle_tool: Mapped[str | None] = mapped_column(String(30))
    quelle_code: Mapped[str | None] = mapped_column(String(12))
    beginn: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    bis: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    beendet_am: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    teacher: Mapped[Teacher] = relationship()


def jetzt() -> datetime:
    return datetime.now(timezone.utc)


def utc(zeit: datetime) -> datetime:
    """SQLite gibt Zeiten ohne Zone zurück, Postgres mit."""
    return zeit if zeit.tzinfo else zeit.replace(tzinfo=timezone.utc)


def code_zu(db: Session, tool: str, code: str) -> bool:
    """Ist die Sitzung hinter diesem Code vorbei (geschlossen, beendet, gelöscht)?"""
    eintrag = BY_KEY[tool]
    sitzung = db.query(eintrag.model).filter(getattr(eintrag.model, eintrag.column) == code).first()
    if sitzung is None:
        return True
    ende = eintrag.closed_status or ENDSTATUS.get(tool)
    return ende is not None and getattr(sitzung, "status", None) == ende


def laeuft(db: Session, u: Unterricht, zeit: datetime | None = None) -> bool:
    if u.beendet_am is not None or utc(u.bis) <= (zeit or jetzt()):
        return False
    return not (u.quelle_code and code_zu(db, u.quelle_tool, u.quelle_code))


def offene_fuer(db: Session, schueler: Student) -> list[Unterricht]:
    """Nicht beendete Sperren der Klasse und Gruppen — abgelaufene sind noch dabei."""
    bedingungen = []
    if schueler.class_id is not None:
        bedingungen.append(Unterricht.class_id == schueler.class_id)
    gruppen = [m.group_id for m in schueler.group_memberships]
    if gruppen:
        bedingungen.append(Unterricht.group_id.in_(gruppen))
    if not bedingungen:
        return []
    return db.query(Unterricht).filter(Unterricht.beendet_am.is_(None), or_(*bedingungen)).all()


def erlaubte_werkzeuge(db: Session, user, zeit: datetime | None = None) -> set[str] | None:
    """Slugs, auf die ein gebundener Lernender beschränkt ist; None = keine Sperre.
    Lehrkräfte und Admins werden nie eingeengt."""
    if not isinstance(user, Student):
        return None
    sperren = [u for u in offene_fuer(db, user) if laeuft(db, u, zeit)]
    if not sperren:
        return None
    return {w["slug"] for u in sperren for w in u.werkzeuge}
