import hashlib
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from math import ceil
from typing import Optional, Union
import bcrypt as _bcrypt
import jwt
from jwt import PyJWTError as JWTError
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import get_db
from .models import Teacher, Student, RevokedToken, SchoolSettings
from .config import settings

bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class Guest:
    """An unauthenticated QR/join-link participant. Scoped to a single session
    code and short-lived (see create_guest_token). Never a Teacher or Student,
    so teacher/admin/management dependencies reject it automatically."""
    id: str
    name: str
    scope: str  # the session join code this guest may access


def hash_password(password: str) -> str:
    return _bcrypt.hashpw(password.encode(), _bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return _bcrypt.checkpw(plain.encode(), hashed.encode())


def create_access_token(data: dict, minutes: int | None = None) -> str:
    jti = str(uuid.uuid4())
    if minutes is None:
        minutes = settings.access_token_expire_minutes
    expire = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    payload = {**data, "exp": expire, "jti": jti}
    # Enforce HS256 — never accept algorithm substitution
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def _passwort_stand(user: Union[Teacher, Student]) -> str:
    return hashlib.sha256(f"{settings.secret_key}|{user.password_hash}".encode()).hexdigest()[:16]


def anmelde_token(user: Union[Teacher, Student], minutes: int | None = None) -> str:
    """Das Token einer Anmeldung. Es haengt am Passwort: ein neues beendet alle
    frueheren Anmeldungen dieses Kontos (siehe :func:`anmeldung_gilt`)."""
    typ = "student" if isinstance(user, Student) else "teacher"
    return create_access_token({"sub": str(user.id), "type": typ, "pw": _passwort_stand(user)}, minutes)


def anmeldung_gilt(payload: dict, user: Union[Teacher, Student]) -> bool:
    """Token ohne `pw` stammen aus der Zeit vor diesem Feld und laufen von selbst ab."""
    return "pw" not in payload or payload["pw"] == _passwort_stand(user)


# ── Gemerkter Rechner (Zwei-Faktor) ─────────────────────────────────────────
# Eigener Schluessel: so kann dieses Token nie als Anmeldung durchgehen
# (get_current_user haelt jeden unbekannten "type" fuer eine Lehrkraft).

DEVICE_TRUST_DAYS = 28


def _device_key() -> str:
    return settings.secret_key + "|trusted-device"


def _device_fingerprint(teacher: Teacher) -> str:
    """Neues Passwort oder neu eingerichteter Faktor entwerten gemerkte Rechner."""
    raw = f"{teacher.totp_secret}|{teacher.password_hash}"
    return hashlib.sha256(raw.encode()).hexdigest()


def create_device_token(teacher: Teacher) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=DEVICE_TRUST_DAYS)
    payload = {"sub": str(teacher.id), "fp": _device_fingerprint(teacher), "exp": expire}
    return jwt.encode(payload, _device_key(), algorithm="HS256")


def device_is_trusted(token: str | None, teacher: Teacher) -> bool:
    if not token:
        return False
    try:
        payload = jwt.decode(token, _device_key(), algorithms=["HS256"])
    except JWTError:
        return False
    return payload.get("sub") == str(teacher.id) and payload.get("fp") == _device_fingerprint(teacher)


# Grenzen fuer die einstellbare Fensterlaenge: kuerzer als eine Viertelstunde
# haelt keine Stunde durch, laenger als ein Schultag ist kein Gastzugang mehr.
GUEST_MINUTES_MIN = 15
GUEST_MINUTES_MAX = 480


def guest_token_minutes(db: Session | None = None) -> int:
    """Eingestellte Laenge des Gastfensters in Minuten.

    Quelle ist die Schuleinstellung (Admin › Gastzugang); ohne DB-Sitzung oder
    solange die Zeile fehlt, gilt der Wert aus der Konfiguration."""
    if db is None:
        return settings.guest_token_expire_minutes
    row = db.get(SchoolSettings, 1)
    minutes = getattr(row, "guest_token_minutes", None)
    return minutes or settings.guest_token_expire_minutes


# Grenzen fuer die Schueler-Anmeldung: wer sich nicht abmeldet, muss nach dieser
# Zeit neu rein. Unter einer Viertelstunde waere es mitten im Unterricht.
STUDENT_MINUTES_MIN = 15
STUDENT_MINUTES_MAX = 1440


def student_token_minutes(db: Session | None = None) -> int:
    """Eingestellte Laenge einer Schueler-Anmeldung in Minuten (Admin › Gastzugang);
    ohne DB-Sitzung oder Zeile gilt der Wert aus der Konfiguration."""
    if db is None:
        return settings.student_token_expire_minutes
    row = db.get(SchoolSettings, 1)
    minutes = getattr(row, "student_token_minutes", None)
    return minutes or settings.student_token_expire_minutes


def guest_minutes_left(session, minutes: int) -> int:
    """Wie viele Minuten das Gastfenster dieser Sitzung noch laeuft; 0 heisst zu.

    Das Fenster beginnt, wenn die Lehrkraft »Gaeste erlauben« einschaltet oder
    den Gastzugang neu startet (``guests_opened_at``), und ist so lang wie die
    Schuleinstellung. Vorher blieb das Opt-in stehen, bis jemand es abschaltete
    — an einer Sitzung, die seit Tagen offen war, kam damit noch jeder hinein,
    der den Code kannte.

    ``guests_opened_at`` leer heisst Altbestand von vor dieser Spalte: zu, die
    Lehrkraft schaltet bewusst neu frei. Werkzeuge ohne die Spalte behalten ihr
    unbefristetes Opt-in — Pinnwaende tragen absichtlich einen dauerhaften
    Gastcode und haben eigene Endpunkte.
    """
    if not hasattr(type(session), "guests_opened_at"):
        return minutes
    opened = session.guests_opened_at
    if opened is None:
        return 0
    # SQLite (Tests) gibt naive Zeitstempel zurueck, Postgres bewusste.
    if opened.tzinfo is None:
        opened = opened.replace(tzinfo=timezone.utc)
    left = minutes - (datetime.now(timezone.utc) - opened).total_seconds() / 60
    return max(ceil(left), 0)


def create_guest_token(code: str, name: str, epoch: int = 0, minutes: int | None = None, sub: str | None = None,
                       tool: str | None = None) -> str:
    """Signed, session-scoped, short-lived token for a QR/join-link guest. `sub`
    is a throwaway guest id (no DB row); `scope` binds the token to one session
    code.

    `minutes` ist die Fensterlaenge; ohne Angabe die Voreinstellung aus der
    Konfiguration. Aufrufer mit DB-Sitzung reichen :func:`guest_token_minutes`
    herein, damit die schulweite Einstellung greift.

    `gen` haelt den Stand des Sitzungszaehlers fest: startet die Lehrkraft den
    Gastzugang neu, sind alle Token mit kleinerem `gen` verbraucht (siehe
    :func:`guest_access_restarted`).

    `sub` setzt eine fruehere Gast-Id fort (Spielstand nach Namen, siehe
    :func:`guest_id_to_resume`). `tool` erspart die Suche nach dem Code in den
    Tabellen aller Werkzeuge bei jeder Anfrage."""
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=minutes or settings.guest_token_expire_minutes
    )
    payload = {
        "sub": sub or str(uuid.uuid4()),
        "type": "guest",
        "name": name,
        "scope": code,
        "gen": epoch,
        "tool": tool,
        "exp": expire,
    }
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def guest_access_restarted(db: Session, code: str, token_epoch: int | None, tool: str | None = None) -> bool:
    """True, wenn der Gastzugang dieser Sitzung seit Ausgabe des Tokens neu
    gestartet wurde — dann ist das Token verbraucht.

    Nachgesehen wird ueber die Join-Code-Registry, weil ein Gast-Token nur
    seinen Code kennt, nicht das Werkzeug. Codes sind global eindeutig
    (``utils.gen_code`` prueft gegen alle Werkzeuge), also trifft die Suche
    genau eine Sitzung.

    Findet sich keine Sitzung, wird **nicht** abgelehnt: Fragment-Sammlungen
    haben eigene ``guest_code``-Werte ausserhalb dieser Registry, und die
    sollen weiter funktionieren.
    """
    from .join_codes import find_sessions  # lokal: vermeidet einen Import-Zyklus

    for _tool, session in find_sessions(db, code, tool):
        current = getattr(session, "guest_epoch", 0) or 0
        # Token ohne `gen` stammen aus der Zeit vor diesem Feld — ein Neustart
        # soll gerade sie abraeumen, also zaehlen sie als Stand 0.
        if (token_epoch or 0) < current:
            return True
    return False


def guest_id_to_resume(old_token: str | None, code: str, name: str) -> str | None:
    """Gast-Id aus einem frueheren Token desselben Browsers — auch abgelaufen —,
    wenn es zu diesem Code und (ohne Gross/Klein, Leerraum) zu diesem Namen
    gehoert. So setzt ein Gast, der mit seinem Namen wieder beitritt, seinen
    Spielstand fort (TaskCrawler-Versuch, Challenge-Stand). Die Signatur muss
    stimmen; die Freigabe prueft ``guest/join`` wie bei jedem Beitritt."""
    if not old_token:
        return None
    try:
        payload = jwt.decode(old_token, settings.secret_key, algorithms=["HS256"], options={"verify_exp": False})
    except JWTError:
        return None
    norm = lambda n: " ".join(str(n or "").split()).lower()
    if payload.get("type") != "guest" or payload.get("scope") != code or norm(payload.get("name")) != norm(name):
        return None
    return payload.get("sub") or None


def decode_guest_token(token: str, code: str, db: Session | None = None) -> Guest | None:
    """Return the Guest for a valid, unexpired token scoped to `code`, else None.
    Expiry is enforced by jwt.decode (JWTError → None → access denied).

    Mit `db` wird zusaetzlich geprueft, ob die Lehrkraft den Gastzugang dieser
    Sitzung inzwischen neu gestartet hat. Ohne `db` bleibt es bei der reinen
    Token-Pruefung (Aufrufer ohne DB-Sitzung)."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
    except JWTError:
        return None
    if payload.get("type") != "guest" or payload.get("scope") != code:
        return None
    sub = payload.get("sub")
    if not sub:
        return None
    if db is not None and guest_access_restarted(db, code, payload.get("gen"), payload.get("tool")):
        return None
    return Guest(id=sub, name=payload.get("name") or "Gast", scope=code)


# ── Beamer-Modus ────────────────────────────────────────────────────────────
# Persönliche Installation (TT_BEAMER=1): wer diesen Rechner bedient, ist die
# Lehrkraft. Das Konto hat kein Passwort; angemeldet wird es nur über
# /api/auth/me (routers/auth.py), und nur für Anfragen an localhost.

BEAMER_USERNAME = "beamer"
BEAMER_TOKEN_MINUTES = 60 * 24 * 365

_LOOPBACK = {"localhost", "127.0.0.1", "[::1]"}


def _hostname(value: str) -> str:
    host = value.split(",")[0].strip().lower()
    if host.startswith("["):
        return host.split("]")[0] + "]"
    return host.split(":")[0]


def request_is_local(request: Request) -> bool:
    """True, wenn die Anfrage an localhost ging. Auch der weitergereichte Host
    zählt: zeigt der Name einer fremden Seite per DNS-Rebinding auf 127.0.0.1,
    steht er im Host-Kopf, und die Seite bekäme sonst das Konto."""
    hosts = [h for h in (request.headers.get("host"), request.headers.get("x-forwarded-host")) if h]
    return bool(hosts) and all(_hostname(h) in _LOOPBACK for h in hosts)


def beamer_teacher(db: Session) -> Teacher:
    """Die lokale Lehrkraft des Beamer-Modus; beim ersten Aufruf angelegt."""
    t = db.query(Teacher).filter(Teacher.username == BEAMER_USERNAME).first()
    if t is None:
        t = Teacher(first_name="", last_name="Beamer", username=BEAMER_USERNAME,
                    active=True, role="admin")
        db.add(t)
        try:
            db.commit()
        except IntegrityError:  # zwei Tabs gleichzeitig beim ersten Start
            db.rollback()
            return db.query(Teacher).filter(Teacher.username == BEAMER_USERNAME).one()
        db.refresh(t)
    return t


def _resolve_token(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> str | None:
    """Return raw JWT string from cookie (preferred) or Authorization header."""
    token = request.cookies.get("hp_session")
    if not token and credentials:
        token = credentials.credentials
    return token


def _decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    if payload.get("sub") is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    return payload


def _check_revocation(jti: str | None, db: Session) -> None:
    if not jti:
        return
    if db.get(RevokedToken, jti):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token revoked")


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> Union[Teacher, Student]:
    token = _resolve_token(request, credentials)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    payload = _decode_token(token)
    _check_revocation(payload.get("jti"), db)

    user_type = payload.get("type", "teacher")  # default "teacher" for legacy tokens
    # Guest tokens are only valid via player_identity(code); never as a real user.
    if user_type == "guest":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    sub = int(payload["sub"])

    if user_type == "student":
        user = db.get(Student, sub)
        if not user or not user.active or not anmeldung_gilt(payload, user):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Student not found")
        return user
    else:
        user = db.get(Teacher, sub)
        if not user or not user.active or not anmeldung_gilt(payload, user):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Teacher not found")
        return user


def get_current_user_optional(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> Union[Teacher, Student, None]:
    try:
        return get_current_user(request, credentials, db)
    except HTTPException:
        return None


def guest_from_credentials(
    credentials: Optional[HTTPAuthorizationCredentials], code: str,
    db: Session | None = None,
) -> Guest | None:
    """Resolve a valid Guest for `code` from an Authorization: Bearer token, else
    None. Used where the session code isn't the request's path param (e.g. the
    exitgame attempt endpoints keyed by attempt_id).

    `db` mitgeben, wo eine DB-Sitzung zur Hand ist: dann wird auch ein
    neugestarteter Gastzugang erkannt."""
    if not credentials:
        return None
    return decode_guest_token(credentials.credentials, code, db)


def get_player(
    code: str,
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> Union[Teacher, Student, Guest]:
    """Dependency for player-facing endpoints that carry a `{code}` path param.

    Returns the logged-in Teacher/Student (cookie/bearer) if present, otherwise a
    valid Guest whose token is scoped to this code, otherwise 401. Guest tokens are
    accepted ONLY through this path — never by get_current_user — so a guest can
    never reach management or content endpoints."""
    user = get_current_user_optional(request, credentials, db)
    if user is not None:
        return user
    guest = guest_from_credentials(credentials, code, db)
    if guest is not None:
        return guest
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")


def get_current_teacher(
    user: Union[Teacher, Student] = Depends(get_current_user),
) -> Teacher:
    if not isinstance(user, Teacher):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Teacher access required")
    return user


def require_admin(
    user: Union[Teacher, Student] = Depends(get_current_user),
) -> Teacher:
    if not isinstance(user, Teacher) or user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin required")
    return user


def is_class_teacher(user: Union[Teacher, Student], class_id: int | None) -> bool:
    """True for admins and the Klassenlehrer of ``class_id`` (a two-person
    Klassenleitungsteam shares one ``klasse_id``). Students are never class
    teachers. Used to lock Klassenverwaltung edits to a class's own leadership."""
    if not isinstance(user, Teacher):
        return False
    if user.role == "admin":
        return True
    return class_id is not None and user.klasse_id == class_id


def require_class_teacher(user: Union[Teacher, Student], class_id: int | None) -> None:
    if not is_class_teacher(user, class_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Nur die Klassenleitung dieser Klasse oder Admins dürfen das bearbeiten.",
        )


def is_session_owner(session, user, *, owner_attr: str = "teacher_id") -> bool:
    """Gehoert diese Sitzung dem Aufrufer (oder ist er Admin)?

    Eine Sitzung ist die Stunde einer bestimmten Lehrkraft: ihre Auswertung,
    ihr Spielstand, ihr Exit-Ticket-Feedback. Dass jemand *eine* Lehrkraft ist,
    reicht dafuer nicht — sonst laesst sich mit einem Beitrittscode die Stunde
    der Kollegin nachlesen oder fernsteuern.

    `owner_attr`, weil die Werkzeuge ihre Besitzerspalte verschieden nennen:
    ``teacher_id`` bei Caputh/TaskCrawler/Lueckentext, ``created_by`` beim
    Exit-Ticket und beim Barometer.
    """
    if not isinstance(user, Teacher):
        return False
    if user.role == "admin":
        return True
    return getattr(session, owner_attr, None) == user.id


def require_session_owner(session, user, *, owner_attr: str = "teacher_id") -> None:
    """403, wenn die Sitzung jemand anderem gehoert. Siehe is_session_owner."""
    if not is_session_owner(session, user, owner_attr=owner_attr):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Diese Sitzung gehört einer anderen Lehrkraft.",
        )


def is_granted_klassensprecher(db: Session, user: Union[Teacher, Student], class_id: int | None) -> bool:
    """True if ``user`` is a Klassensprecher of ``class_id`` AND that class has
    enabled the Klassensprecher edit-grant (``Class.ksprecher_can_edit``)."""
    if not isinstance(user, Student) or class_id is None:
        return False
    from .models import StudentRole, Class
    cls = db.get(Class, class_id)
    if not cls or not cls.ksprecher_can_edit:
        return False
    role = (
        db.query(StudentRole)
        .filter(
            StudentRole.student_id == user.id,
            StudentRole.role_type.ilike("klassensprecher"),
            StudentRole.scope_id == class_id,
        )
        .first()
    )
    return role is not None


def require_class_manager(db: Session, user: Union[Teacher, Student], class_id: int | None) -> None:
    """Guard for the limited Klassenverwaltung subset (Klassendienste, zusätzliche
    Sitzpläne): the class's Klassenlehrer, an admin, or a granted Klassensprecher."""
    if is_class_teacher(user, class_id) or is_granted_klassensprecher(db, user, class_id):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Keine Berechtigung, diese Klasse zu bearbeiten.",
    )


def revoke_token_from_request(request: Request, db: Session) -> None:
    """Extract token from request (cookie or header), add jti to blocklist."""
    token = request.cookies.get("hp_session")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        return
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        jti = payload.get("jti")
        exp = payload.get("exp")
        if jti and exp:
            expires_at = datetime.fromtimestamp(exp, tz=timezone.utc)
            if not db.get(RevokedToken, jti):
                db.add(RevokedToken(jti=jti, expires_at=expires_at))
                db.commit()
    except JWTError:
        pass
