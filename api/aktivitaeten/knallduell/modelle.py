"""Tabelle der Knall-Duell-Fragensätze (gehört der Aktivität, nicht dem Kern)."""
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import expression as sql_expr

from ...database import Base


class KnallduellFragensatz(Base):
    """Fragen für das Knall-Duell (Mehrfachauswahl, 2–4 Antworten).

    JSON-Blob-Muster wie PlayalongStueck: geprüft wird beim Speichern in
    api/knallduell_fragen.py. ``geteilt`` macht den Satz für alle Lehrkräfte
    der Schule sichtbar (nur lesen und kopieren).
    """
    __tablename__ = "knallduell_fragensaetze"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    daten: Mapped[dict] = mapped_column(JSON, nullable=False, server_default="{}")
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    creator: Mapped["Teacher"] = relationship()
