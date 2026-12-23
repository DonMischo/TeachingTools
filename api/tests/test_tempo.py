"""Listen fragen die Datenbank nicht je Zeile, ein haengender Browser haelt die
Klasse nicht auf, und leere Schreibraeume belegen keinen Speicher."""
import asyncio
import time

import pytest
from pycrdt import Doc, Text
from sqlalchemy import event

import api.routers.schreibraum.collab as collab
from api import models as M
from api import ws_manager
from api.auth import create_guest_token, decode_guest_token
from api.tests.test_fremde_sitzungen import als
from api.tests.test_schreibraum_collab import _raum, _sockets  # noqa: F401  (_sockets: Fixture)


@pytest.fixture()
def abfragen(engine):
    """Fuehrt einen Aufruf aus und zaehlt seine SELECTs."""
    n = [0]

    def _log(conn, cursor, statement, *a):
        n[0] += statement.lstrip().upper().startswith("SELECT")

    event.listen(engine, "before_cursor_execute", _log)

    def zaehle(f):
        n[0] = 0
        r = f()
        return r, n[0]
    yield zaehle
    event.remove(engine, "before_cursor_execute", _log)


def _tickets(db, t, k, i):
    ticket = M.Ticket(art="bug", prio="mittel", status="offen", titel=f"T{i}", text="", autor="A", autor_key="x")
    db.add(ticket)
    db.flush()
    db.add(M.TicketStimme(ticket_id=ticket.id, waehler=f"w{i}"))


def _haeuser(db, t, k, i):
    c = M.Class(code=f"9{i}", display_name=f"Klasse 9{i}")
    h = M.Haus(name=f"H{i}")
    db.add_all([c, h])
    db.flush()
    db.add_all([M.HausMember(haus_id=h.id, class_id=c.id),
                M.Transaction(teacher_id=t.id, class_id=c.id, points=i + 1, reason="r")])


def _sammlungen(db, t, k, i):
    g = M.StudentGroup(group_type="ab", class_id=k.id, name=f"G{i}")
    s = M.FragmentCollection(name=f"S{i}", owner_teacher_id=t.id, guest_code=f"GC{i:04d}")
    db.add_all([g, s])
    db.flush()
    db.add_all([M.FragmentCollectionGrant(collection_id=s.id, grantee_type="group", group_id=g.id, permission="read"),
                M.Fragment(collection_id=s.id, title="F")])


def _raeume(db, t, k, i):
    kind = M.Student(vorname=f"K{i}", nachname="B", klasse=k.code, class_id=k.id, active=True)
    r = M.SchreibraumRoom(code=f"RAUM{i:02d}", title=f"R{i}", created_by=t.id)
    db.add_all([kind, r])
    db.flush()
    db.add_all([M.SchreibraumAccess(room_id=r.id, student_id=kind.id), M.SchreibraumAccess(room_id=r.id, class_id=k.id)])


@pytest.mark.parametrize("anlegen,pfad,pruefe", [
    (_tickets, "/api/tickets", lambda z: z["stimmen"] == 1),
    (_haeuser, "/api/haeuser", lambda z: z["total_points"] == int(z["name"][1:]) + 1),
    (_sammlungen, "/api/fragments/collections", lambda z: z["fragment_count"] == 1 and z["research_count"] == 0
        and "Gruppe G" in z["grants"][0]["group_name"]),
    (_raeume, "/api/schreibraum/rooms", lambda z: sorted(a["label"] for a in z["access"])[0] == "5a"
        and len(z["access"]) == 2 and z["creator_name"] == "Anna Müller"),
])
def test_listen_fragen_nicht_je_zeile(client, db, teacher, klass, abfragen, anlegen, pfad, pruefe):
    def hole():
        db.expire_all()
        return client.get(pfad, headers=als(teacher))

    for i in range(2):
        anlegen(db, teacher, klass, i)
    db.flush()
    _, wenige = abfragen(hole)
    for i in range(2, 9):
        anlegen(db, teacher, klass, i)
    db.flush()
    r, viele = abfragen(hole)
    assert len(r.json()) == 9 and all(pruefe(z) for z in r.json()), r.text
    assert viele == wenige


def test_gast_token_fragt_nur_sein_werkzeug(db, teacher, count_selects):
    s = M.ExitTicketSession(code="GAST77", title="T", question="Q?", created_by=teacher.id, guest_epoch=0)
    db.add(s)
    db.flush()
    token = create_guest_token("GAST77", "Alma", tool="exit-ticket")
    assert decode_guest_token(token, "GAST77", db) is not None
    assert count_selects("bingo_sessions") == 0
    s.guest_epoch = 1
    db.flush()
    assert decode_guest_token(token, "GAST77", db) is None


def test_haengende_verbindung_haelt_die_klasse_nicht_auf(monkeypatch):
    monkeypatch.setattr(ws_manager, "SENDE_FRIST", 0.1)
    bekommen = []

    getrennt = []

    class Haengt:
        async def send_json(self, msg):
            await asyncio.sleep(60)

        async def close(self, code):
            getrennt.append(code)

    class Gut:
        async def send_json(self, msg):
            bekommen.append(time.monotonic())

    async def lauf():
        mgr = ws_manager.RoomManager()
        for i in range(5):
            mgr.add_student("R", f"h{i}", Haengt())
        mgr.add_student("R", "gut", Gut())
        mgr.add_teacher("R", Gut())
        await mgr.broadcast("R", {"a": 1})
        await asyncio.sleep(0.01)

    start = time.monotonic()
    asyncio.run(lauf())
    assert len(bekommen) == 2
    assert time.monotonic() - start < 0.45   # einmal warten, nicht fuenfmal
    assert getrennt == [1013] * 5            # der Browser verbindet sich neu


def test_versand_laesst_nichts_dazwischen():
    """Zwischen zwei gesunden Empfaengern darf keine andere Nachricht bearbeitet
    werden: die Werkzeuge aendern ihren Stand zum Teil erst nach dem Senden."""
    dazwischen = []

    class Gut:
        async def send_json(self, msg):
            pass

    async def lauf():
        mgr = ws_manager.RoomManager()
        for i in range(3):
            mgr.add_student("R", i, Gut())

        async def andere():
            dazwischen.append(1)
        task = asyncio.create_task(andere())
        await mgr.broadcast("R", {"a": 1})
        assert dazwischen == []
        await task

    asyncio.run(lauf())


def _schreibe(ws, text: str) -> None:
    doc = Doc()
    doc["neu"] = Text(text)
    ws.send_bytes(collab._update_msg(doc.get_update()))
    ws.send_bytes(collab._sync1(Doc().get_state()))   # Antwort abwarten: dann ist die Aenderung angekommen
    ws.receive_bytes()


def test_leerer_raum_wird_gespeichert_und_vergessen(client, db, teacher):
    p = _raum(db, teacher, "RAUMAA", "Alter Text")
    db.get(M.SchreibraumRoom, p.room_id).is_permanent = True
    db.flush()
    with client.websocket_connect(f"/api/schreibraum/ws/RAUMAA?token={p.session_token}") as ws:
        ws.receive_bytes()
        _schreibe(ws, "Neuer Text")
    assert "RAUMAA" not in collab._docs
    stand = bytes(db.query(M.SchreibraumDocument).filter_by(room_id=p.room_id).one().ydoc_state)
    assert b"Alter Text" in stand and b"Neuer Text" in stand


def test_tippen_schreibt_nicht_bei_jedem_zeichen_ins_protokoll(client, db, teacher):
    p = _raum(db, teacher, "RAUMAA", "x")
    p.is_teacher = False
    db.get(M.SchreibraumRoom, p.room_id).is_permanent = True
    db.flush()
    with client.websocket_connect(f"/api/schreibraum/ws/RAUMAA?token={p.session_token}") as ws:
        ws.receive_bytes()
        for i in range(10):
            _schreibe(ws, f"Wort {i}")
    zeilen = db.query(M.SchreibraumActionLog).filter_by(room_id=p.room_id, action="edit").all()
    assert len(zeilen) == 2   # die erste Aenderung sofort, der Rest zusammen beim Gehen


def test_feed_schickt_bekannte_bilder_nicht_noch_einmal(client, db, teacher):
    s = M.ToolSession(code="KLIKK7", tool_slug="klikk", created_by=teacher.id, status="open")
    db.add(s)
    db.flush()
    url = "/api/klikk/sitzung/KLIKK7/beitraege"
    ids = [client.post(url, json={"name": "klikk.news", "art": "news", "tag": 1, "schlagzeile": f"S{i}",
                                  "bild_daten": "data:image/png;base64,AAAA"}, headers=als(teacher)).json()["id"]
           for i in range(2)]
    alle = client.get(url, headers=als(teacher)).json()
    assert all(b["inhalt"]["bild_daten"] for b in alle)
    neu = {b["id"]: b["inhalt"] for b in client.get(url, params={"bilder_nach": ids[0]}, headers=als(teacher)).json()}
    assert "bild_daten" not in neu[ids[0]] and neu[ids[0]]["schlagzeile"] == "S0"
    assert neu[ids[1]]["bild_daten"]
