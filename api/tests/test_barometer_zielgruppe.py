"""Umfrage-Zielgruppe: audience legt fest, ob Schüler·innen und/oder
Lehrkräfte mit eigenem Konto abstimmen. Gäste regelt weiter allow_guests."""
import asyncio

import pytest

from api.auth import create_access_token, hash_password
from api.main import app
from api.models import BarometerQuestion, BarometerResponse, BarometerSession, Student
import api.routers.barometer as baro
from api.tests.conftest import auth
from api.tests.ws_test_helper import bearer_headers, connect_ws

PREFIX = "/api/barometer"


@pytest.fixture(autouse=True)
def clear_ws_state():
    baro.mgr.clear()
    yield
    baro.mgr.clear()


def _scope(code: str, headers) -> dict:
    path = f"{PREFIX}/{code}/ws"
    return {
        "type": "websocket", "path": path, "raw_path": path.encode(), "root_path": "",
        "scheme": "ws", "query_string": b"role=student", "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


def _session(db, teacher, code: str, audience: list[str]) -> BarometerSession:
    s = BarometerSession(code=code, title="Umfrage", created_by=teacher.id, mode="self", audience=audience)
    db.add(s)
    db.flush()
    db.add(BarometerQuestion(session_id=s.id, order=0, text="Frage", kind="scale", scale_min=1, scale_max=5))
    db.flush()
    db.refresh(s)
    return s


def _schueler(db) -> Student:
    s = Student(vorname="Ada", nachname="Muster", klasse="9b", active=True, username="ada.m",
                password_hash=hash_password("x"))
    db.add(s)
    db.flush()
    return s


def test_standard_zielgruppe_sind_schueler(client, teacher):
    r = client.post(PREFIX, headers=auth(create_access_token({"sub": str(teacher.id), "type": "teacher"})),
                    json={"title": "U", "questions": [{"text": "F"}]})
    assert r.status_code == 201, r.text
    assert r.json()["audience"] == ["students"]


def test_zielgruppe_wird_gespeichert_und_geprueft(client, teacher):
    h = auth(create_access_token({"sub": str(teacher.id), "type": "teacher"}))
    r = client.post(PREFIX, headers=h, json={"title": "U", "questions": [{"text": "F"}],
                                             "audience": ["students", "teachers"]})
    assert r.status_code == 201, r.text
    assert r.json()["audience"] == ["students", "teachers"]
    bad = client.post(PREFIX, headers=h, json={"title": "U", "questions": [{"text": "F"}], "audience": ["eltern"]})
    assert bad.status_code == 422


def test_lehrkraft_wird_abgewiesen_wenn_nur_schueler(client, db, teacher):
    _session(db, teacher, "ZGA1", ["students"])

    async def run():
        async with connect_ws(app, _scope("ZGA1", bearer_headers(teacher.id))) as ws:
            with pytest.raises(ConnectionError, match="4003"):
                await ws.receive_json()
    asyncio.run(run())


def test_lehrkraft_stimmt_ab_wenn_lehrkraefte_dabei(client, db, teacher):
    s = _session(db, teacher, "ZGA2", ["teachers"])
    qid = s.questions[0].id

    async def run():
        async with connect_ws(app, _scope("ZGA2", bearer_headers(teacher.id))) as ws:
            await ws.receive_json()  # state
            await ws.send_json({"action": "submit", "answers": [{"question_id": qid, "value": 4}]})
            msg = await ws.receive_json()
            assert msg["event"] == "submitted"
        async with connect_ws(app, _scope("ZGA2", bearer_headers(teacher.id))) as ws2:
            state = await ws2.receive_json()
            assert state["my_answers"] == {str(qid): 4}
    asyncio.run(run())

    db.expire_all()
    rows = db.query(BarometerResponse).filter_by(session_id=s.id).all()
    assert [(r.teacher_id, r.student_id, r.value) for r in rows] == [(teacher.id, None, 4)]


def test_schueler_wird_abgewiesen_wenn_nur_lehrkraefte(client, db, teacher):
    _session(db, teacher, "ZGA3", ["teachers"])
    st = _schueler(db)

    async def run():
        async with connect_ws(app, _scope("ZGA3", bearer_headers(st.id, "student"))) as ws:
            with pytest.raises(ConnectionError, match="4003"):
                await ws.receive_json()
    asyncio.run(run())
