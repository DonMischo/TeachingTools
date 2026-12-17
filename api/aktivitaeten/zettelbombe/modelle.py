"""Tabelle der Zettelbomben-Vorlagen (gehört der Aktivität, nicht dem Kern)."""
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import expression as sql_expr

from ...database import Base


class ZettelbombeSatz(Base):
    """Eine Vorlage (Frage-Antwort-Paare) der Zettelbombe, Bibliothek der Lehrkräfte.

    ``inhalt``: {paare: [{id, frage, antwort}]}, geprüft von ``api/zettelbombe_satz.py``.
    """
    __tablename__ = "zettelbombe_saetze"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titel: Mapped[str] = mapped_column(String(120), nullable=False)
    fach: Mapped[str] = mapped_column(String(60), nullable=False, default="", server_default="")
    inhalt: Mapped[dict] = mapped_column(JSON, nullable=False)
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    autor: Mapped["Teacher"] = relationship("Teacher")
