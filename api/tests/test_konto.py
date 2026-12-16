"""Mein Konto: eigenes Passwort und Zwei-Faktor bei der Anmeldung."""
import pyotp
import pytest

from api import totp as totp_lib
from api.auth import hash_password, create_device_token
from api.models import Student, Teacher
from api.routers.auth import reset_login_drossel
from api.tests.conftest import auth

SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"


@pytest.fixture(autouse=True)
def _zaehler_leer():
    from api.routers import twofa
    reset_login_drossel()
    twofa._FEHLVERSUCHE.clear()


@pytest.fixture()
def mit_2fa(db) -> Teacher:
    t = Teacher(first_name="Toni", last_name="Zwei", username="t.zwei", role="teacher", active=True,
                password_hash=hash_password("geheim123"), totp_secret=SECRET, totp_confirmed=True,
                recovery_codes=totp_lib.hash_recovery_codes(["abcde-fghkm"]))
    db.add(t)
    db.flush()
    return t


def _login(client, **extra):
    return client.post("/api/auth/login", json={"username": "t.zwei", "password": "geheim123", **extra})


def _code() -> str:
    return pyotp.TOTP(SECRET).now()


def test_login_asks_for_the_code(client, mit_2fa):
    r = _login(client)
    assert r.status_code == 401 and r.json()["detail"] == "totp_required"
    assert "hp_session" not in r.cookies


def test_wrong_code_is_refused(client, mit_2fa):
    gut = {pyotp.TOTP(SECRET).at((totp_lib.current_counter() + d) * totp_lib.STEP_SECONDS) for d in (-1, 0, 1)}
    falsch = next(c for c in ("000000", "111111", "222222", "333333") if c not in gut)
    assert _login(client, code=falsch).status_code == 401


def test_wrong_password_never_reveals_that_2fa_is_on(client, mit_2fa):
    r = client.post("/api/auth/login", json={"username": "t.zwei", "password": "falsch"})
    assert r.status_code == 401 and r.json()["detail"] != "totp_required"


def test_remembered_device_skips_the_code(client, mit_2fa):
    assert _login(client, code=_code()).status_code == 200
    assert client.cookies.get(f"hp_device_{mit_2fa.id}")
    client.post("/api/auth/logout")
    assert _login(client).status_code == 200


def test_not_remembering_asks_again(client, mit_2fa):
    assert _login(client, code=_code(), remember=False).status_code == 200
    client.post("/api/auth/logout")
    assert _login(client).status_code == 401


def test_new_password_forgets_remembered_devices(client, db, mit_2fa):
    token = create_device_token(mit_2fa)
    mit_2fa.password_hash = hash_password("anders123")
    db.flush()
    client.cookies.set(f"hp_device_{mit_2fa.id}", token)
    r = client.post("/api/auth/login", json={"username": "t.zwei", "password": "anders123"})
    assert r.status_code == 401


def test_device_token_is_no_login(client, mit_2fa):
    assert client.get("/api/auth/me", headers=auth(create_device_token(mit_2fa))).status_code == 401


def test_recovery_code_lets_in_and_switches_2fa_off(client, db, mit_2fa):
    assert _login(client, code="abcde-fghkm").status_code == 200
    db.refresh(mit_2fa)
    assert mit_2fa.totp_confirmed is False and mit_2fa.totp_secret is None


def test_admin_can_reset_2fa(client, db, mit_2fa, admin_token):
    r = client.post(f"/api/teachers/{mit_2fa.id}/reset-2fa", headers=auth(admin_token))
    assert r.status_code == 204
    db.refresh(mit_2fa)
    assert mit_2fa.totp_confirmed is False


def test_teacher_cannot_reset_2fa(client, mit_2fa, teacher_token):
    r = client.post(f"/api/teachers/{mit_2fa.id}/reset-2fa", headers=auth(teacher_token))
    assert r.status_code == 403


def test_teacher_changes_own_password(client, teacher, teacher_token):
    teacher_login = {"username": "Anna Müller"}
    r = client.post("/api/auth/password", json={"current": "falsch", "new": "neuesPasswort1"},
                    headers=auth(teacher_token))
    assert r.status_code == 403
    teacher.password_hash = hash_password("altesPasswort")
    r = client.post("/api/auth/password", json={"current": "altesPasswort", "new": "neuesPasswort1"},
                    headers=auth(teacher_token))
    assert r.status_code == 204
    client.cookies.clear()
    assert client.post("/api/auth/login",
                       json={**teacher_login, "password": "neuesPasswort1"}).status_code == 200


def test_student_changes_own_password_and_it_is_not_stored_readably(client, db, klass):
    from api.auth import create_access_token
    s = Student(nachname="", vorname="AK2032abc", username="AK2032abc", klasse=klass.code,
                class_id=klass.id, password_hash=hash_password("KlugeOtter042"),
                password_enc="irgendwas", password_seed=7)
    db.add(s)
    db.flush()
    kopf = auth(create_access_token({"sub": str(s.id), "type": "student"}))
    assert client.post("/api/auth/password", json={"current": "KlugeOtter042", "new": "kurz"},
                       headers=kopf).status_code == 422
    assert client.post("/api/auth/password", json={"current": "KlugeOtter042", "new": "meinEigenes9"},
                       headers=kopf).status_code == 204
    db.refresh(s)
    assert s.password_enc is None and s.password_seed is None
    assert client.post("/api/auth/login",
                       json={"username": "AK2032abc", "password": "meinEigenes9"}).status_code == 200
