import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Teacher, Student
from ..schemas import LoginRequest, PasswordChange, TokenOut, TeacherOut, StudentOut, MeOut
from ..auth import (
    verify_password, hash_password, anmelde_token, get_current_user,
    get_current_user_optional, beamer_teacher, request_is_local, BEAMER_TOKEN_MINUTES,
    revoke_token_from_request, create_device_token, device_is_trusted, DEVICE_TRUST_DAYS,
    student_token_minutes,
)
from ..audit import audit
from ..config import settings
from ..display_names import NameScope, student_out
# _teacher_out flattens the ORM relationships (teacher_role -> name, klasse ->
# code) that TeacherOut expects as strings. Serializing a Teacher with
# TeacherOut.model_validate() directly raises a ValidationError whenever
# teacher_role/klasse is set, so reuse the canonical serializer here.
from .teachers import _teacher_out
from .twofa import has_totp, check_login_code

router = APIRouter(prefix="/api/auth", tags=["auth"])

_COOKIE_NAME = "hp_session"
_DEVICE_COOKIE = "hp_device"

# ---------------------------------------------------------------------------
# Drossel gegen Passwort-Raten
# ---------------------------------------------------------------------------
# Klassenkonten heissen vorhersagbar (»5b« + zwei Buchstaben) und ihre
# Passwoerter sind kindgerecht kurz (Eigenschaft + Tier + Zahl; vor 12/2026 nur
# ~900 000 Moeglichkeiten). Ohne Grenze liesse sich so ein Konto per Skript erraten.
# Deshalb: hoechstens LOGIN_MAX_FEHLER falsche Versuche je Benutzername in
# LOGIN_FENSTER Sekunden, danach 429 bis das Fenster abgelaufen ist.
#
# Bewusst *nicht* je IP: eine ganze Schule sitzt hinter einer Adresse, und
# hinter dem Next-Proxy sieht die API ohnehin nur dessen Adresse — eine
# IP-Sperre wuerde alle Kinder auf einmal aussperren. Im Speicher des Prozesses
# reicht: die API laeuft als ein uvicorn-Prozess, ein Neustart leert nur die Zaehler.
LOGIN_FENSTER = 600
LOGIN_MAX_FEHLER = 10
_fehlversuche: dict[str, deque] = defaultdict(deque)
_fehlversuche_lock = threading.Lock()


def _drossel_schluessel(username: str) -> str:
    return username.strip().lower()


def _frische_fehler(schluessel: str, jetzt: float) -> deque:
    liste = _fehlversuche[schluessel]
    while liste and jetzt - liste[0] > LOGIN_FENSTER:
        liste.popleft()
    return liste


def _pruefe_drossel(username: str) -> None:
    schluessel = _drossel_schluessel(username)
    with _fehlversuche_lock:
        if schluessel not in _fehlversuche:
            return
        liste = _frische_fehler(schluessel, time.monotonic())
        if len(liste) >= LOGIN_MAX_FEHLER:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Zu viele falsche Versuche. Bitte in ein paar Minuten noch einmal.",
            )


def _merke_fehler(username: str) -> None:
    schluessel = _drossel_schluessel(username)
    with _fehlversuche_lock:
        jetzt = time.monotonic()
        _frische_fehler(schluessel, jetzt).append(jetzt)
        # Geratene Fantasienamen sollen den Speicher nicht fuellen: abgelaufene Eintraege raeumen.
        if len(_fehlversuche) > 5000:
            for k in [k for k in _fehlversuche if not _frische_fehler(k, jetzt)]:
                del _fehlversuche[k]


def _vergiss_fehler(username: str) -> None:
    with _fehlversuche_lock:
        _fehlversuche.pop(_drossel_schluessel(username), None)


def reset_login_drossel() -> None:
    """Fuer Tests: alle Zaehler leeren."""
    with _fehlversuche_lock:
        _fehlversuche.clear()

def _set_auth_cookie(response: Response, token: str, session_only: bool = False) -> None:
    # session_only: kein Max-Age, der Browser wirft das Cookie beim Schliessen weg.
    response.set_cookie(
        key=_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        max_age=None if session_only else settings.access_token_expire_minutes * 60,
        # secure=True  # enable behind HTTPS in production
    )


@router.post("/login", response_model=TokenOut)
def login(body: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    _pruefe_drossel(body.username)
    teacher = _find_teacher(body.username, db)
    if teacher:
        if not teacher.password_hash or not verify_password(body.password, teacher.password_hash):
            _merke_fehler(body.username)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
        _vergiss_fehler(body.username)
        if has_totp(teacher):
            _zweiter_faktor(db, teacher, body, request, response)
        token = anmelde_token(teacher)
        _set_auth_cookie(response, token)
        return TokenOut(access_token=token, teacher=_teacher_out(teacher))

    # Try student login
    ident = body.username.strip()
    student = db.query(Student).filter(
        Student.username == ident,
        Student.active == True,
    ).first()
    if student is None and ident:
        # Kinder tippen »5Bgt« (Tablet-Großschreibung) oder lesen den Namen vom
        # Kärtchen ab: ohne genauen Treffer gilt Groß-/Kleinschreibung nicht —
        # aber nur, wenn das eindeutig genau ein Konto trifft.
        treffer = db.query(Student).filter(
            func.lower(Student.username) == ident.lower(),
            Student.active == True,
        ).limit(2).all()
        if len(treffer) == 1:
            student = treffer[0]
    if student and student.password_hash and verify_password(body.password, student.password_hash):
        _vergiss_fehler(body.username)
        token = anmelde_token(student, minutes=student_token_minutes(db))
        _set_auth_cookie(response, token, session_only=True)
        # Return a TokenOut with a synthetic TeacherOut so legacy clients keep working
        fake_teacher = TeacherOut(
            id=student.id,
            first_name=student.vorname,
            last_name=student.nachname,
            active=student.active,
            role="student",
        )
        return TokenOut(access_token=token, teacher=fake_teacher)

    _merke_fehler(body.username)
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")


def _zweiter_faktor(db: Session, teacher: Teacher, body: LoginRequest,
                    request: Request, response: Response) -> None:
    """Code verlangen, ausser dieser Rechner ist noch gemerkt."""
    cookie = f"{_DEVICE_COOKIE}_{teacher.id}"
    if device_is_trusted(request.cookies.get(cookie), teacher):
        return
    if not body.code:
        # Feste Zeichenkette: daran erkennt das Anmeldeformular, dass es fragen muss.
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="totp_required")
    check_login_code(db, teacher, body.code, request)
    # Nach einem Wiederherstellungscode ist der Faktor aus — nichts zu merken.
    if body.remember and has_totp(teacher):
        response.set_cookie(
            key=cookie, value=create_device_token(teacher), httponly=True,
            samesite="lax", max_age=DEVICE_TRUST_DAYS * 24 * 3600,
        )


MIN_PASSWORT = 6


@router.post("/password", status_code=204)
def change_password(body: PasswordChange, request: Request, response: Response, db: Session = Depends(get_db),
                    user=Depends(get_current_user)):
    """Das eigene Passwort aendern — fuer Lehrkraefte wie fuer Schueler.

    Ein selbst gewaehltes Passwort wird nur als Hash gespeichert: es steht
    danach weder auf Kaertchen noch im Export. Alle anderen Anmeldungen des
    Kontos enden damit; dieser Browser bekommt gleich eine neue."""
    schluessel = f"pw:{type(user).__name__}:{user.id}"
    _pruefe_drossel(schluessel)
    # 403 statt 401: die Sitzung ist gueltig, nur das alte Passwort nicht.
    if not user.password_hash or not verify_password(body.current, user.password_hash):
        _merke_fehler(schluessel)
        raise HTTPException(status_code=403, detail="Das bisherige Passwort stimmt nicht.")
    if len(body.new) < MIN_PASSWORT:
        raise HTTPException(status_code=422, detail=f"Mindestens {MIN_PASSWORT} Zeichen.")
    if len(body.new.encode()) > 72:   # Grenze von bcrypt
        raise HTTPException(status_code=422, detail="Das Passwort ist zu lang (höchstens 72 Zeichen).")
    _vergiss_fehler(schluessel)
    user.password_hash = hash_password(body.new)
    user.password_seed = None
    user.password_enc = None
    db.commit()
    ziel = user.username or str(user.id)
    audit("auth.password.change", user, target=ziel, request=request, db=db)
    schueler = isinstance(user, Student)
    _set_auth_cookie(response, anmelde_token(user, minutes=student_token_minutes(db) if schueler else None),
                     session_only=schueler)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    revoke_token_from_request(request, db)
    response.delete_cookie(_COOKIE_NAME)


@router.get("/me", response_model=MeOut)
def me(request: Request, response: Response, user=Depends(get_current_user_optional),
       db: Session = Depends(get_db)):
    if user is None:
        user = _beamer_login(request, response, db)
    if isinstance(user, Teacher):
        return MeOut(user_type="teacher", teacher=_teacher_out(user))
    # Sich selbst sieht man ausgeschrieben — den eigenen Namen kennt man. Was
    # die Spielerseiten davon weiterreichen duerfen, steht in `display_name`;
    # das Geburtsdatum braucht keine dieser Seiten und faellt hier weg.
    return MeOut(user_type="student", student=_student_self(db, user))


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _beamer_login(request: Request, response: Response, db: Session) -> Teacher:
    """Beamer-Modus: ohne (gültige) Anmeldung die lokale Lehrkraft anmelden.
    Ein echtes Cookie statt einer Ausnahme in get_current_user: so gilt die
    Anmeldung nur für diesen Browser, nicht für jede Seite, die localhost anfragt."""
    if not settings.tt_beamer or not request_is_local(request):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    teacher = beamer_teacher(db)
    token = anmelde_token(teacher, minutes=BEAMER_TOKEN_MINUTES)
    response.set_cookie(key=_COOKIE_NAME, value=token, httponly=True, samesite="lax",
                        max_age=BEAMER_TOKEN_MINUTES * 60)
    return teacher


def _student_self(db: Session, student: Student) -> StudentOut:
    """Der eigene Datensatz: voller Name, kein Geburtsdatum."""
    out = student_out(student, NameScope(db, student))
    out.vorname, out.nachname = student.vorname, student.nachname
    return out


def _find_teacher(username: str, db: Session) -> Teacher | None:
    ident = username.strip()
    # Generated username (e.g. "m.mueller42") takes precedence over name login.
    by_username = db.query(Teacher).filter(
        Teacher.username == ident,
        Teacher.active == True,
    ).first()
    if by_username:
        return by_username
    parts = ident.split(" ", 1)
    if len(parts) == 2:
        return db.query(Teacher).filter(
            Teacher.first_name == parts[0],
            Teacher.last_name == parts[1],
            Teacher.active == True,
        ).first()
    return db.query(Teacher).filter(
        Teacher.last_name == parts[0],
        Teacher.active == True,
    ).first()
