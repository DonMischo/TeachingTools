"""Anmeldung und Uploads: neues Passwort beendet alte Sitzungen, Raten wird
gebremst, zu grosse Dateien werden abgewiesen."""
from types import SimpleNamespace

import pytest

from api import models as M
from api import upload_utils
from api.auth import hash_password
from api.tests.conftest import auth
from api.tests.test_fremde_sitzungen import als
from api.ws_auth import ws_identity


@pytest.fixture()
def konto(db):
    t = M.Teacher(first_name="Konto", last_name="Probe", username="konto.probe", active=True, role="teacher",
                  password_hash=hash_password("altesPasswort"))
    db.add(t)
    db.flush()
    return t


@pytest.fixture()
def kind_konto(db, klass):
    s = M.Student(vorname="Bo", nachname="Beispiel", username="bo.beispiel", klasse=klass.code, class_id=klass.id,
                  active=True, password_hash=hash_password("altesPasswort"))
    db.add(s)
    db.flush()
    return s


def anmelden(client, name, passwort="altesPasswort") -> str:
    r = client.post("/api/auth/login", json={"username": name, "password": passwort})
    assert r.status_code == 200, r.text
    client.cookies.clear()
    return r.json()["access_token"]


def _socket(token):
    return SimpleNamespace(cookies={"hp_session": token}, headers={})


@pytest.mark.parametrize("name", ["konto.probe", "bo.beispiel"])
def test_neues_passwort_beendet_andere_sitzungen(client, db, konto, kind_konto, name):
    fremd, eigen = anmelden(client, name), anmelden(client, name)
    assert ws_identity(_socket(fremd), db) is not None

    r = client.post("/api/auth/password", json={"current": "altesPasswort", "new": "neuesPasswort1"},
                    headers=auth(eigen))
    assert r.status_code == 204
    neu = r.cookies["hp_session"]
    client.cookies.clear()

    assert client.get("/api/auth/me", headers=auth(fremd)).status_code == 401
    assert ws_identity(_socket(fremd), db) is None
    # Wer das Passwort geaendert hat, bleibt an diesem Rechner angemeldet.
    assert client.get("/api/auth/me", headers=auth(neu)).status_code == 200


def test_zuruecksetzen_durch_admin_beendet_die_sitzung(client, konto, admin):
    alt = anmelden(client, "konto.probe")
    assert client.post(f"/api/teachers/{konto.id}/reset-password", headers=als(admin)).status_code == 200
    assert client.get("/api/auth/me", headers=auth(alt)).status_code == 401


@pytest.mark.parametrize("weg,body", [("disable", {"password": "falsch"}), ("recovery", {"code": "falsch"})])
def test_zwei_faktor_abschalten_laesst_sich_nicht_durchprobieren(client, konto, weg, body):
    antworten = [client.post(f"/api/2fa/{weg}", json=body, headers=als(konto)).status_code for _ in range(6)]
    assert antworten == [403] * 5 + [429]


@pytest.mark.parametrize("pfad", ["/api/lueckentexte/upload", "/api/students/import", "/api/calendar/import.ics",
                                  "/api/capuths/upload"])
def test_zu_grosse_uploads_werden_abgewiesen(client, admin, monkeypatch, pfad):
    monkeypatch.setattr(upload_utils, "MAX_FILE_BYTES", 1000)
    monkeypatch.setattr("api.routers.capuths.MAX_ZIP_BYTES", 1000)
    r = client.post(pfad, files={"file": ("x.json", b"x" * 1001, "application/json")}, headers=als(admin))
    assert r.status_code == 413, r.text
