"""Auth security tests: jti revocation, algorithm pinning, cookie handling."""
import pytest
import jwt

from api.config import settings
from api.auth import create_access_token, hash_password
from api.models import RevokedToken, Teacher


def test_login_sets_cookie(client, teacher):
    r = client.post("/api/auth/login", json={"username": "Anna Müller", "password": "secret"})
    assert r.status_code == 200
    assert "hp_session" in r.cookies


def test_logout_revokes_token(client, teacher, teacher_token, db):
    # Verify token works before logout
    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {teacher_token}"})
    assert r.status_code == 200

    # Logout (revokes the cookie / token)
    client.post("/api/auth/login", json={"username": "Anna Müller", "password": "secret"})
    client.post("/api/auth/logout")  # uses cookie set by login above

    # Token in DB revoked_tokens now (verified via DB directly)
    revoked_count = db.query(RevokedToken).count()
    assert revoked_count >= 1


def test_me_returns_user_type(client, teacher, teacher_token):
    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {teacher_token}"})
    assert r.status_code == 200
    body = r.json()
    assert body["user_type"] == "teacher"
    assert body["teacher"]["role"] in ("teacher", "admin")


def test_me_unauthenticated(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401


def test_algorithm_only_hs256_accepted(client, teacher):
    # Craft token with alg=none (classic attack)
    import base64, json

    def base64url_encode(b: bytes) -> bytes:
        return base64.urlsafe_b64encode(b).rstrip(b"=")

    header = base64url_encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).decode()
    payload_data = base64url_encode(
        json.dumps({"sub": str(teacher.id), "type": "teacher"}).encode()
    ).decode()
    forged_token = f"{header}.{payload_data}."

    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {forged_token}"})
    assert r.status_code == 401


def test_wrong_secret_rejected(client, teacher):
    token = jwt.encode(
        {"sub": str(teacher.id), "type": "teacher"},
        "wrong-secret",
        algorithm="HS256",
    )
    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401


def test_revoked_token_rejected(client, teacher, teacher_token, db):
    # Manually revoke the token's jti
    payload = jwt.decode(teacher_token, settings.secret_key, algorithms=["HS256"])
    jti = payload["jti"]
    from datetime import datetime, timezone, timedelta
    db.add(RevokedToken(jti=jti, expires_at=datetime.now(timezone.utc) + timedelta(hours=8)))
    db.flush()

    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {teacher_token}"})
    assert r.status_code == 401


def test_token_contains_jti(teacher_token):
    payload = jwt.decode(teacher_token, settings.secret_key, algorithms=["HS256"])
    assert "jti" in payload
    assert len(payload["jti"]) == 36  # UUID4


def test_class_name_requires_auth(client, klass):
    r = client.patch(f"/api/classes/{klass.id}/name", json={"class_name": "Otter"})
    assert r.status_code == 401


def test_class_name_update(client, db, teacher, teacher_token, klass):
    teacher.klasse_id = klass.id  # class edits require Klassenlehrer (or admin)
    db.flush()
    r = client.patch(
        f"/api/classes/{klass.id}/name",
        json={"class_name": "Otter"},
        headers={"Authorization": f"Bearer {teacher_token}"},
    )
    assert r.status_code == 200
    assert r.json()["class_name"] == "Otter"


def test_class_name_clear(client, db, teacher, teacher_token, klass):
    teacher.klasse_id = klass.id  # class edits require Klassenlehrer (or admin)
    db.flush()
    client.patch(
        f"/api/classes/{klass.id}/name",
        json={"class_name": "Otter"},
        headers={"Authorization": f"Bearer {teacher_token}"},
    )
    r = client.patch(
        f"/api/classes/{klass.id}/name",
        json={"class_name": None},
        headers={"Authorization": f"Bearer {teacher_token}"},
    )
    assert r.status_code == 200
    assert r.json()["class_name"] is None


def _lebensdauer_min(token: str) -> float:
    from datetime import datetime, timezone
    exp = jwt.decode(token, settings.secret_key, algorithms=["HS256"])["exp"]
    return (exp - datetime.now(timezone.utc).timestamp()) / 60


def test_student_login_uses_default_lifetime(client, db):
    from api.models import Student
    db.add(Student(vorname="Ada", nachname="Lovelace", klasse="9b", active=True,
                   username="ada.l", password_hash=hash_password("x")))
    db.flush()
    r = client.post("/api/auth/login", json={"username": "ada.l", "password": "x"})
    assert r.status_code == 200
    assert 479 < _lebensdauer_min(r.json()["access_token"]) <= 480
    # Sitzungs-Cookie: ohne Max-Age/Expires faellt es beim Schliessen des Browsers weg.
    cookie = r.headers["set-cookie"].lower()
    assert "max-age" not in cookie and "expires" not in cookie


def test_teacher_login_keeps_long_lifetime(client, teacher):
    r = client.post("/api/auth/login", json={"username": "Anna Müller", "password": "secret"})
    assert _lebensdauer_min(r.json()["access_token"]) > 400


def test_expired_student_token_rejected(client, db):
    from api.models import Student
    s = Student(vorname="Ada", nachname="Lovelace", klasse="9b", active=True,
                username="ada.l", password_hash=hash_password("x"))
    db.add(s)
    db.flush()
    alt = create_access_token({"sub": str(s.id), "type": "student"}, minutes=-1)
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {alt}"}).status_code == 401


def test_student_login_follows_admin_setting(client, db, admin_token):
    from api.models import Student
    db.add(Student(vorname="Ada", nachname="Lovelace", klasse="9b", active=True,
                   username="ada.l", password_hash=hash_password("x")))
    db.flush()
    h = {"Authorization": f"Bearer {admin_token}"}
    r = client.put("/api/school/guest-settings", json={"guest_minutes": 90, "student_minutes": 80}, headers=h)
    assert r.status_code == 200 and r.json()["student_minutes"] == 80
    # Ohne student_minutes bleibt der Wert stehen.
    assert client.put("/api/school/guest-settings", json={"guest_minutes": 90}, headers=h).json()["student_minutes"] == 80
    # Ausserhalb der Grenzen abgelehnt.
    for m in (0, 14, 1441):
        assert client.put("/api/school/guest-settings",
                          json={"guest_minutes": 90, "student_minutes": m}, headers=h).status_code == 422
    r = client.post("/api/auth/login", json={"username": "ada.l", "password": "x"})
    assert 79 < _lebensdauer_min(r.json()["access_token"]) <= 80
