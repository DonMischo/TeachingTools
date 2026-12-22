"""»Meine Sitzungen«: alle eigenen und geteilten Sitzungen über alle Werkzeuge,
schließen und löschen (nur die Besitzerin)."""
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from api.auth import hash_password
from api.database import Base
from api.models import ExitTicketSession, SitzungFreigabe, SitzungStand, Teacher, ToolSession
from api.routers.play import delete_session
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
    client.cookies.clear()
    r = client.post("/api/auth/login", json={"username": "Vera Vertretung", "password": "vertretung"})
    return r.json()["access_token"]


def _sim(client, token, slug="schriftlich") -> str:
    client.cookies.clear()
    r = client.post("/api/tool-sessions", json={"tool_slug": slug}, headers=auth(token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _meine(client, token) -> list[dict]:
    client.cookies.clear()
    r = client.get("/api/play/meine", headers=auth(token))
    assert r.status_code == 200, r.text
    return r.json()


def test_listet_eigene_ueber_alle_werkzeuge(client, db, teacher, teacher_token, kollegin):
    code = _sim(client, teacher_token)
    db.add(ExitTicketSession(code="ET1234", title="t", question="q", created_by=teacher.id))
    db.add(ExitTicketSession(code="ET9999", title="t", question="q", created_by=kollegin.id))
    db.flush()
    zeilen = {(z["tool"], z["code"]): z for z in _meine(client, teacher_token)}
    assert set(zeilen) == {("simulation", code), ("exit-ticket", "ET1234")}
    sim = zeilen[("simulation", code)]
    assert sim["mine"] and sim["schliessbar"] and not sim["beendet"]
    assert sim["werkzeug"] and sim["bereich"]


def test_admin_sieht_nur_eigene(client, db, teacher, admin_token):
    db.add(ExitTicketSession(code="ET1234", title="t", question="q", created_by=teacher.id))
    db.flush()
    assert _meine(client, admin_token) == []


def test_beendet_nach_schliessen(client, teacher_token):
    code = _sim(client, teacher_token)
    assert client.post(f"/api/play/sessions/{code}/close?tool=simulation", headers=auth(teacher_token)).status_code == 200
    [z] = _meine(client, teacher_token)
    assert z["beendet"] and z["closed"]


def test_geteilte_schliessen_aber_nicht_loeschen(client, teacher_token, kollegin, kollegin_token):
    code = _sim(client, teacher_token)
    client.cookies.clear()
    client.post(f"/api/play/sessions/{code}/freigaben?tool=simulation",
                json={"teacher_id": kollegin.id}, headers=auth(teacher_token))
    [z] = _meine(client, kollegin_token)
    assert (z["code"], z["mine"], z["geteilt"]) == (code, False, True)
    h = auth(kollegin_token)
    assert client.post(f"/api/play/sessions/{code}/close?tool=simulation", headers=h).status_code == 200
    assert client.delete(f"/api/play/sessions/{code}?tool=simulation", headers=h).status_code == 403


def test_fremde_nicht_loeschen(client, teacher_token, kollegin_token):
    code = _sim(client, teacher_token)
    client.cookies.clear()
    assert client.delete(f"/api/play/sessions/{code}?tool=simulation", headers=auth(kollegin_token)).status_code == 403


def test_loeschen_nimmt_freigaben_mit(client, db, teacher_token, kollegin):
    code = _sim(client, teacher_token)
    client.cookies.clear()
    client.post(f"/api/play/sessions/{code}/freigaben?tool=simulation",
                json={"teacher_id": kollegin.id}, headers=auth(teacher_token))
    r = client.delete(f"/api/play/sessions/{code}?tool=simulation", headers=auth(teacher_token))
    assert r.status_code == 204, r.text
    db.expire_all()
    assert db.query(ToolSession).filter_by(code=code).first() is None
    assert db.query(SitzungFreigabe).filter_by(code=code).count() == 0
    assert _meine(client, teacher_token) == []


@pytest.mark.parametrize("tool", ["fragmente", "curriculum", "schreibraum", "gibtsnicht"])
def test_nur_sitzungen_loeschbar(client, teacher_token, tool):
    r = client.delete(f"/api/play/sessions/ABC123?tool={tool}", headers=auth(teacher_token))
    assert r.status_code == 400


def test_loeschen_nimmt_staende_mit(tmp_path):
    """ON DELETE CASCADE — SQLite prüft Fremdschlüssel nur mit eingeschaltetem PRAGMA."""
    engine = create_engine(f"sqlite:///{tmp_path / 'fk.db'}")
    event.listen(engine, "connect", lambda con, _: con.execute("PRAGMA foreign_keys=ON"))
    Base.metadata.create_all(bind=engine)
    with sessionmaker(bind=engine)() as db:
        lehrkraft = Teacher(first_name="Lou", last_name="Probe", active=True, password_hash="x", role="teacher")
        db.add(lehrkraft)
        db.flush()
        s = ToolSession(code="SIM123", tool_slug="schriftlich", created_by=lehrkraft.id)
        db.add(s)
        db.flush()
        db.add(SitzungStand(session_id=s.id, teacher_id=lehrkraft.id, name="Lou", daten={}))
        db.commit()
        delete_session("SIM123", "simulation", db=db, current=lehrkraft)
        assert db.query(ToolSession).count() == 0
        assert db.query(SitzungStand).count() == 0
