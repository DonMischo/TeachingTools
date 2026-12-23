"""Schreibraum-Sockets: ein session_token gilt nur fuer den Raum, fuer den es
ausgestellt wurde. Frueher nahm der Server den Raum aus der Adresse und die
Person aus dem Token, ohne beides zu vergleichen."""
import pytest
from pycrdt import Doc, Text

import api.routers.schreibraum.collab as collab
from api.models import SchreibraumDocument, SchreibraumParticipant, SchreibraumRoom


class _AsyncDb:
    """Die Test-Sitzung hinter der asynchronen Schnittstelle, die collab.py erwartet."""
    def __init__(self, db):
        self.db = db

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    async def execute(self, q):
        return self.db.execute(q)

    def add(self, o):
        self.db.add(o)

    async def commit(self):
        self.db.flush()

    async def delete(self, o):
        self.db.delete(o)


@pytest.fixture(autouse=True)
def _sockets(db, monkeypatch):
    monkeypatch.setattr(collab, "AsyncSessionLocal", lambda: _AsyncDb(db))
    monkeypatch.setattr(collab, "_purge_done", True)
    speicher = (collab._docs, collab._clients, collab._participant_ws, collab._turn_clients,
                collab._turn_order, collab._turn_teacher, collab._turn_state)
    for s in speicher:
        s.clear()
    yield
    for s in speicher:
        s.clear()


def _raum(db, teacher, code: str, text: str) -> SchreibraumParticipant:
    raum = SchreibraumRoom(code=code, title=code, created_by=teacher.id)
    db.add(raum)
    db.flush()
    doc = Doc()
    doc["t"] = Text(text)
    person = SchreibraumParticipant(room_id=raum.id, name="P", color="#111111", is_teacher=True)
    db.add_all([SchreibraumDocument(room_id=raum.id, ydoc_state=doc.get_update()), person])
    db.flush()
    return person


def test_token_opens_its_own_room(client, db, teacher):
    a = _raum(db, teacher, "RAUMAA", "Text aus A")
    with client.websocket_connect(f"/api/schreibraum/ws/RAUMAA?token={a.session_token}") as ws:
        ws.receive_bytes()
        ws.send_bytes(collab._sync1(Doc().get_state()))
        assert b"Text aus A" in ws.receive_bytes()
    with client.websocket_connect(f"/api/schreibraum/ws/RAUMAA/turns?token={a.session_token}") as ws:
        assert ws.receive_json()["event"] == "state"


@pytest.mark.parametrize("pfad", ["", "/turns"])
def test_token_of_another_room_is_rejected(client, db, teacher, pfad):
    a = _raum(db, teacher, "RAUMAA", "Text aus A")
    _raum(db, teacher, "RAUMBB", "Text aus B")
    with client.websocket_connect(f"/api/schreibraum/ws/RAUMBB{pfad}?token={a.session_token}") as ws:
        antwort = ws.receive()
    assert (antwort["type"], antwort.get("code")) == ("websocket.close", 4001)
    assert "RAUMBB" not in collab._docs and collab._turn_teacher.get("RAUMBB") is None
