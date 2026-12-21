"""
Beamer-Modus (TT_BEAMER=1): eine persönliche Installation, die nur auf diesem
Rechner läuft. /api/auth/me meldet ohne Anmeldung die lokale Lehrkraft »beamer«
an — aber nur für Anfragen an localhost, damit eine fremde Seite per
DNS-Rebinding nicht an das Konto kommt.
"""
import pytest

from api.auth import hash_password
from api.config import settings
from api.models import Teacher

LOKAL = {"host": "localhost:1339"}


@pytest.fixture()
def beamer(monkeypatch):
    monkeypatch.setattr(settings, "tt_beamer", True)


def test_without_beamer_mode_me_needs_a_login(client):
    r = client.get("/api/auth/me", headers=LOKAL)

    assert r.status_code == 401


def test_beamer_mode_logs_the_local_admin_in(client, beamer):
    r = client.get("/api/auth/me", headers=LOKAL)

    assert r.status_code == 200
    assert r.json()["user_type"] == "teacher"
    assert r.json()["teacher"]["role"] == "admin"
    assert "hp_session=" in r.headers.get("set-cookie", "")


def test_beamer_cookie_grants_access_to_protected_endpoints(client, beamer):
    client.get("/api/auth/me", headers=LOKAL)

    r = client.get("/api/classes", headers=LOKAL)

    assert r.status_code == 200


def test_beamer_mode_reuses_one_local_account(client, db, beamer):
    client.get("/api/auth/me", headers=LOKAL)
    client.cookies.clear()
    client.get("/api/auth/me", headers=LOKAL)

    assert db.query(Teacher).filter(Teacher.username == "beamer").count() == 1


def test_beamer_account_has_no_password(client, db, beamer):
    client.get("/api/auth/me", headers=LOKAL)

    t = db.query(Teacher).filter(Teacher.username == "beamer").one()
    assert t.password_hash is None


@pytest.mark.parametrize("host", ["127.0.0.1:1339", "[::1]:1339", "localhost"])
def test_beamer_mode_accepts_loopback_hosts(client, beamer, host):
    r = client.get("/api/auth/me", headers={"host": host})

    assert r.status_code == 200


def test_beamer_mode_refuses_requests_from_the_network(client, beamer):
    r = client.get("/api/auth/me", headers={"host": "192.168.1.20:1339"})

    assert r.status_code == 401


def test_beamer_mode_refuses_a_foreign_forwarded_host(client, beamer):
    # DNS-Rebinding: der Name einer fremden Seite zeigt auf 127.0.0.1
    r = client.get("/api/auth/me", headers={**LOKAL, "x-forwarded-host": "evil.example:1339"})

    assert r.status_code == 401


def test_beamer_mode_replaces_an_invalid_cookie(client, beamer):
    client.cookies.set("hp_session", "kaputt")

    r = client.get("/api/auth/me", headers=LOKAL)

    assert r.status_code == 200


def test_beamer_mode_keeps_a_valid_other_login(client, teacher, beamer):
    client.post("/api/auth/login", json={"username": "Anna Müller", "password": "secret"})

    r = client.get("/api/auth/me", headers=LOKAL)

    assert r.json()["teacher"]["id"] == teacher.id


def test_beamer_mode_skips_first_run_setup(client, beamer):
    r = client.get("/api/setup/status")

    assert r.json()["needs_setup"] is False


def test_beamer_mode_blocks_create_admin(client, beamer):
    r = client.post("/api/setup/create-admin", json={"username": "x", "password": "secure123"})

    assert r.status_code == 403


def test_setup_needed_again_after_leaving_beamer_mode(client, db):
    # Beamer-Modus aus: das passwortlose Konto kann sich nicht anmelden,
    # also braucht es wieder einen ersten Admin.
    db.add(Teacher(first_name="", last_name="Beamer", username="beamer", active=True, role="admin"))
    db.flush()

    r = client.get("/api/setup/status")

    assert r.json()["needs_setup"] is True


def test_setup_not_needed_with_an_admin_that_has_a_password(client, db):
    db.add(Teacher(first_name="", last_name="Beamer", username="beamer", active=True, role="admin"))
    db.add(Teacher(first_name="A", last_name="B", active=True, role="admin",
                   password_hash=hash_password("pw")))
    db.flush()

    r = client.get("/api/setup/status")

    assert r.json()["needs_setup"] is False
