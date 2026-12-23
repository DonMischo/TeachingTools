"""Hauspunkte aus einer Auswertung buchen, ohne dass ein zweiter Klick sie verdoppelt."""
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import Transaction

SPERRE = timedelta(hours=12)


def buche_einmal(db: Session, buchungen: list[Transaction]) -> None:
    """Bucht alle zusammen; 409, wenn genau diese Buchungen gerade erst entstanden sind.

    Verglichen werden Klasse, Punkte und Grund. Haben sich die Ergebnisse
    seither geaendert, sind es andere Punkte, und die lassen sich buchen."""
    seit = datetime.now(timezone.utc) - SPERRE
    if buchungen and all(
        db.query(Transaction.id).filter(
            Transaction.class_id == b.class_id, Transaction.points == b.points,
            Transaction.reason == b.reason, Transaction.ts >= seit,
        ).first() for b in buchungen
    ):
        raise HTTPException(409, "Genau diese Punkte wurden heute schon vergeben.")
    db.add_all(buchungen)
    db.commit()
