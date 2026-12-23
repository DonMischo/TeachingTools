"""Bremse gegen das Durchprobieren von Beitrittscodes.

Beitrittscodes werden an vielen Stellen ohne Anmeldung nachgeschlagen
(/play/resolve und die Spielerseite jedes Werkzeugs). Diese Abhängigkeit hängt
deshalb an der ganzen App (main.py) und zählt falsche Codes aus Anfragen (404)
und Sockets (4004, siehe ws_manager.reject).

Gezählt werden *verschiedene* falsche Codes je Minute: dreißig Tablets, die nach
derselben gelöschten Sitzung fragen, sind ein Versuch. Wer angemeldet ist, hat
seinen eigenen Zähler. Alle anderen teilen sich einen, weil die API hinter dem
Proxy keine Absender unterscheiden kann; ist er voll, kommen Angemeldete und
Gäste in ihrer eigenen Sitzung trotzdem weiter.

Im Speicher des Prozesses reicht, wie bei der Login-Drossel in routers/auth.py.
"""
import time

import jwt
from fastapi import HTTPException, WebSocketException
from starlette.requests import HTTPConnection

from .config import settings

FENSTER = 60
MAX_OHNE_ANMELDUNG = 120
MAX_JE_KONTO = 30
_OHNE = "ohne Anmeldung"
_falsch: dict[str, dict[str, float]] = {}  # wer → {falscher Code: Zeitpunkt}


def _code(conn: HTTPConnection) -> str | None:
    code = conn.path_params.get("code") or conn.path_params.get("room_code") or conn.query_params.get("code")
    if code:
        return str(code).upper()
    if conn.url.path.endswith("/guest/join"):
        return f"join {time.monotonic_ns()}"  # der Code steht im Body: jeder Fehlversuch zählt einzeln
    return None


def _wer(conn: HTTPConnection) -> tuple[str, str | None]:
    """Zähler dieser Verbindung und bei Gästen der Code ihrer Sitzung."""
    kopf = conn.headers.get("authorization", "")
    for token in (conn.cookies.get("hp_session"), kopf.removeprefix("Bearer "), conn.query_params.get("guest_token")):
        try:
            p = jwt.decode(token or "", settings.secret_key, algorithms=["HS256"])
        except jwt.PyJWTError:
            continue
        if p.get("type") == "guest":
            return _OHNE, str(p.get("scope")).upper()
        return f"{p.get('type')} {p.get('sub')}", None
    return _OHNE, None


def _frische(wer: str) -> dict[str, float]:
    grenze = time.monotonic() - FENSTER
    return {c: t for c, t in _falsch.get(wer, {}).items() if t > grenze}


def merke_falschen_code(conn: HTTPConnection) -> None:
    code = _code(conn)
    if code is None:
        return
    wer, _ = _wer(conn)
    _falsch[wer] = {**_frische(wer), code: time.monotonic()}
    if len(_falsch) > 1000:
        for k in [k for k in _falsch if not _frische(k)]:
            del _falsch[k]


async def code_bremse(conn: HTTPConnection):
    code = _code(conn)
    if code is None:
        yield
        return
    wer, eigene_sitzung = _wer(conn)
    if code != eigene_sitzung and len(_frische(wer)) >= (MAX_OHNE_ANMELDUNG if wer == _OHNE else MAX_JE_KONTO):
        if conn.scope["type"] == "websocket":
            raise WebSocketException(1013)
        raise HTTPException(429, "Zu viele falsche Codes. Bitte in einer Minute noch einmal.")
    try:
        yield
    except HTTPException as e:
        if e.status_code == 404:
            merke_falschen_code(conn)
        raise
