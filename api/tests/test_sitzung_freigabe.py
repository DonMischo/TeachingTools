"""Sitzungen mit Kolleg·innen teilen (Vertretung): die Kollegin darf leiten,
die Sitzung gehört ihr aber nicht — kein Weiterteilen, mine bleibt False."""
import pytest

from api.auth import hash_password
from api.models import Teacher
from api.tests.conftest import auth


@pytest.fixture()
def kollegin(db) -> Teacher:
    t = Teacher(first_name="Vera", last_name="Vertretung", active=True,
                password_hash=hash_password("vertretung"), role="teacher")
    db.add(t)
    db.flush()
    return t


@pytest.fixture()
def kollegin_token(client, kollegin) -> str:
    r = client.post("/api/auth/login", json={"username": "Vera Vertretung", "password": "vertretung"})
    return r.json()["access_token"]


def _sitzung(client, token) -> str:
    # Login-Cookie der zuletzt angemeldeten Person würde den Header überstimmen
    client.cookies.clear()
    r = client.post("/api/tool-sessions", json={"tool_slug": "schriftlich"}, headers=auth(token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _teilen(client, token, code, teacher_id):
    return client.post(f"/api/play/sessions/{code}/freigaben?tool=simulation",
                       json={"teacher_id": teacher_id}, headers=auth(token))


def test_ohne_freigabe_kein_zugriff(client, teacher_token, kollegin_token):
    code = _sitzung(client, teacher_token)
    assert client.get(f"/api/sitzungen/{code}/uebersicht", headers=auth(kollegin_token)).status_code == 403
    assert client.post(f"/api/play/sessions/{code}/close?tool=simulation", headers=auth(kollegin_token)).status_code == 403


def test_geteilte_sitzung_leiten_aber_nicht_eigen(client, teacher_token, kollegin, kollegin_token):
    code = _sitzung(client, teacher_token)
    r = _teilen(client, teacher_token, code, kollegin.id)
    assert r.status_code == 201 and r.json()["name"] == "Vera Vertretung"
    # doppelt teilen bleibt eine Freigabe
    _teilen(client, teacher_token, code, kollegin.id)
    liste = client.get(f"/api/play/sessions/{code}/freigaben?tool=simulation", headers=auth(teacher_token)).json()
    assert [f["teacher_id"] for f in liste] == [kollegin.id]

    h = auth(kollegin_token)
    assert client.get(f"/api/sitzungen/{code}/uebersicht", headers=h).status_code == 200
    assert client.post(f"/api/play/sessions/{code}/close?tool=simulation", headers=h).status_code == 200
    assert client.post("/api/guest/restart", json={"code": code, "tool": "simulation"}, headers=h).status_code == 200

    zeilen = client.get("/api/play/sessions?tool=simulation&slug=schriftlich", headers=h).json()
    assert [(z["code"], z["mine"], z["geteilt"]) for z in zeilen] == [(code, False, True)]
    alle = client.get("/api/play/geteilt", headers=h).json()
    assert [z["code"] for z in alle] == [code]
    # Besitzerin sieht ihre Sitzung als eigene, mit einer Freigabe
    eigen = client.get("/api/play/sessions?tool=simulation&slug=schriftlich", headers=auth(teacher_token)).json()
    assert [(z["mine"], z["geteilt"], z["freigaben"]) for z in eigen] == [(True, False, 1)]


def test_nur_besitzerin_teilt(client, db, teacher, teacher_token, kollegin, kollegin_token):
    code = _sitzung(client, teacher_token)
    _teilen(client, teacher_token, code, kollegin.id)
    dritte = Teacher(first_name="Dora", last_name="Dritte", active=True, password_hash="x", role="teacher")
    db.add(dritte)
    db.flush()
    # weiterteilen geht nicht
    assert _teilen(client, kollegin_token, code, dritte.id).status_code == 403
    assert client.get(f"/api/play/sessions/{code}/freigaben?tool=simulation", headers=auth(kollegin_token)).status_code == 403
    # mit sich selbst teilen auch nicht
    assert _teilen(client, teacher_token, code, teacher.id).status_code == 422


def test_zurueckgeben_und_entziehen(client, teacher_token, kollegin, kollegin_token):
    code = _sitzung(client, teacher_token)
    _teilen(client, teacher_token, code, kollegin.id)
    h = auth(kollegin_token)
    # Kollegin gibt zurück
    assert client.delete(f"/api/play/sessions/{code}/freigaben/{kollegin.id}?tool=simulation", headers=h).status_code == 204
    assert client.get(f"/api/sitzungen/{code}/uebersicht", headers=h).status_code == 403
    # Besitzerin teilt neu und entzieht wieder
    _teilen(client, teacher_token, code, kollegin.id)
    assert client.get(f"/api/sitzungen/{code}/uebersicht", headers=h).status_code == 200
    assert client.delete(f"/api/play/sessions/{code}/freigaben/{kollegin.id}?tool=simulation",
                         headers=auth(teacher_token)).status_code == 204
    assert client.get("/api/play/geteilt", headers=h).json() == []
