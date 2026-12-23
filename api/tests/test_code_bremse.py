"""Beitrittscodes lassen sich nicht durchprobieren — und niemand wird dabei
ausgesperrt, der einen richtigen Code hat und sich ausweisen kann."""
import pytest
from starlette.websockets import WebSocketDisconnect

from api import code_bremse
from api import models as M
from api.auth import create_guest_token
from api.tests.conftest import auth
from api.tests.test_fremde_sitzungen import als, kind  # noqa: F401


@pytest.fixture(autouse=True)
def kleine_grenzen(monkeypatch):
    monkeypatch.setattr(code_bremse, "MAX_OHNE_ANMELDUNG", 5)
    monkeypatch.setattr(code_bremse, "MAX_JE_KONTO", 3)


@pytest.fixture()
def sitzung(db, teacher):
    s = M.ToolSession(code="RICHT1", tool_slug="maus", created_by=teacher.id, allow_guests=True)
    db.add(s)
    db.flush()
    return s


def _rate(client, n, start=0, **kw):
    return [client.get(f"/api/play/resolve/FALSCH{i}", **kw).status_code for i in range(start, start + n)]


def test_wrong_codes_are_limited_across_all_tools(client, sitzung):
    assert _rate(client, 3) == [404] * 3
    assert client.get("/api/barometer/WEG001/public-results").status_code == 404
    assert client.get("/api/guest/status?tool=simulation&code=WEG002").status_code == 404
    r = client.get("/api/tool-sessions/WEG003")
    assert r.status_code == 429 and "Zu viele falsche Codes" in r.json()["detail"]
    # auch ein richtiger Code verraet sich jetzt nicht mehr
    assert client.get("/api/play/resolve/RICHT1").status_code == 429


def test_guest_join_counts_every_wrong_code(client):
    versuch = lambda i: client.post("/api/guest/join", json={"code": f"WEG{i}", "tool": "simulation", "name": "Mia"})  # noqa: E731
    assert [versuch(i).status_code for i in range(6)] == [404] * 5 + [429]


def test_sockets_count_too(client):
    for i in range(5):
        with client.websocket_connect(f"/api/auction/WEG{i}/ws") as ws, pytest.raises(WebSocketDisconnect) as e:
            ws.receive_json()
        assert e.value.code == 4004
    with pytest.raises(WebSocketDisconnect) as e, client.websocket_connect("/api/auction/WEG9/ws"):
        pass
    assert e.value.code == 1013


def test_a_class_asking_for_the_same_closed_session_is_one_try(client, sitzung):
    assert {client.get("/api/play/resolve/WEG001").status_code for _ in range(30)} == {404}
    assert client.get("/api/play/resolve/RICHT1").status_code == 200


def test_accounts_and_guests_of_a_session_are_not_locked_out(client, sitzung, teacher, kind):
    _rate(client, 6)
    assert client.get("/api/play/resolve/RICHT1").status_code == 429
    assert client.get("/api/play/resolve/RICHT1", headers=als(kind)).status_code == 200
    gast = auth(create_guest_token("RICHT1", "Mia"))
    assert client.get("/api/tool-sessions/RICHT1", headers=gast).status_code == 200
    assert client.get("/api/play/resolve/ANDER1", headers=gast).status_code == 429
    # ein Konto, das selbst raet, sperrt nur sich
    assert _rate(client, 4, headers=als(kind)) == [404] * 3 + [429]
    assert client.get("/api/play/resolve/RICHT1", headers=als(teacher)).status_code == 200


def test_the_limit_ends_by_itself(client, sitzung, monkeypatch):
    _rate(client, 6)
    monkeypatch.setattr(code_bremse, "FENSTER", 0)
    assert client.get("/api/play/resolve/RICHT1").status_code == 200
