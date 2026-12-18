"""Der gemeinsame Raum des Bestiariums und das Anklopfen.

Raum: Wer mit Konto spielt, ist im Raum »ALLE« und trifft dort alle anderen mit Konto, ganz gleich, in welcher Klassen- oder
Kurssitzung er sonst arbeitet. Es ist eine ToolSession wie jede andere (die Tabellen der geteilten Welt hängen an ihrer Kennung),
nur ohne Klasse und mit ``ref_id = ALLE_REF``, damit sie nie die gewöhnliche Sitzung einer Lehrkraft ist.

Anklopfen: Wer gefunden, gefordert oder angefragt wurde, soll das sofort merken, auch wenn sein Browser-Tab im Hintergrund steht
(dort laufen Zeitgeber gedrosselt; ein offener Socket wird nicht gedrosselt). Der Server schickt darum über einen Socket nur
``{"t": "neu"}``; der Browser fragt dann gleich nach. Was passiert ist, steht weiter in der Datenbank, nie im Socket.
"""
import anyio
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from jwt import PyJWTError
from sqlalchemy.orm import Session

from .auth import Guest, bearer, decode_guest_token, get_current_user_optional, get_player
from .config import settings
from .database import get_db
from .live_raum import Verbindungen
from .models import Teacher, ToolSession

ALLE_CODE = "ALLE"
ALLE_REF = -1
TOOL_SLUG = "bestiarium"


def alle_sitzung(db: Session) -> ToolSession:
    """Die Sitzung des gemeinsamen Raums; wird beim ersten Gebrauch angelegt (Besitzerin: die erste Admin-Lehrkraft)."""
    s = db.query(ToolSession).filter_by(code=ALLE_CODE).first()
    if s is not None:
        return s
    besitz = (db.query(Teacher).filter(Teacher.role == "admin").order_by(Teacher.id).first()
              or db.query(Teacher).order_by(Teacher.id).first())
    if besitz is None:
        raise RuntimeError("Ohne Lehrkraft gibt es keinen gemeinsamen Raum.")
    s = ToolSession(code=ALLE_CODE, tool_slug=TOOL_SLUG, ref_id=ALLE_REF, created_by=besitz.id, status="open", allow_guests=False)
    db.add(s)
    db.commit()
    return s


def gast_fuer_alle(token: str | None, db: Session) -> Guest | None:
    """Ein Gast darf in den Raum »ALLE«, wenn sein Token zu einer Bestiarium-Sitzung gehört (dort hat die Lehrkraft den Gastzugang geöffnet).
    Das Token trägt den Code dieser Sitzung; Ablauf und Neustart des Gastzugangs prüft ``decode_guest_token`` wie überall."""
    if not token:
        return None
    try:
        scope = jwt.decode(token, settings.secret_key, algorithms=["HS256"]).get("scope")
    except PyJWTError:
        return None
    if not scope or not db.query(ToolSession.id).filter_by(code=scope, tool_slug=TOOL_SLUG).first():
        return None
    gast = decode_guest_token(token, scope, db)
    if gast is not None:
        alle_sitzung(db)   # der Raum entsteht beim ersten Gebrauch, auch wenn der erste ein Gast ist
    return gast


def get_spieler(code: str, request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
                db: Session = Depends(get_db)):
    """Wie ``get_player``, nur dass im Raum »ALLE« auch Gäste aus einer Bestiarium-Sitzung zugelassen sind (sonst bliebe der Raum den Konten vorbehalten)."""
    if code.upper() != ALLE_CODE:
        return get_player(code, request, credentials, db)
    user = get_current_user_optional(request, credentials, db)
    if user is not None:
        return user
    gast = gast_fuer_alle(credentials.credentials if credentials else None, db)
    if gast is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    return gast


# Offene Sockets je Raum: code → Verbindungen (key → Sockets)
_raeume: dict[str, Verbindungen] = {}


def verbunden(code: str) -> Verbindungen:
    return _raeume.setdefault(code.upper(), Verbindungen())


def aufgeben(code: str, v: Verbindungen) -> None:
    if v.leer() and _raeume.get(code.upper()) is v:
        _raeume.pop(code.upper(), None)


async def anklopfen(code: str, keys: set[str]) -> None:
    v = _raeume.get(code.upper())
    if v is None:
        return
    for key in keys:
        await v.an(key, {"t": "neu"})


def klopfe(db: Session, code: str) -> None:
    """Nach dem Commit: allen vorgemerkten Personen Bescheid sagen (aus einem normalen, in einem Thread laufenden Endpunkt).
    Vormerken: ``db.info.setdefault("klopfen", set()).add(key)``."""
    keys = db.info.pop("klopfen", None)
    if not keys:
        return
    try:
        anyio.from_thread.run(anklopfen, code, keys)
    except Exception:
        pass   # kein Thread einer Ereignisschleife (Skripte, Tests): dann bleibt es beim regelmäßigen Nachfragen


def vormerken(db: Session, *keys: str) -> None:
    db.info.setdefault("klopfen", set()).update(keys)
