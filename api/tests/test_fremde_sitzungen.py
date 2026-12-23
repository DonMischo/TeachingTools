"""Was anderen gehoert, bleibt bei ihnen: fremde Antworten, Loesungen, verdeckte
Gebote, Sitzungen und Termine."""
import asyncio
import http.server
import threading
from datetime import date, datetime, timedelta, timezone

import pytest

from api import models as M
from api.auth import create_access_token
from api.tests.conftest import auth


def als(person) -> dict:
    typ = "teacher" if isinstance(person, M.Teacher) else "student"
    return auth(create_access_token({"sub": str(person.id), "type": typ}))


@pytest.fixture()
def kind(db, klass):
    s = M.Student(vorname="Bo", nachname="Beispiel", klasse=klass.code, class_id=klass.id, active=True)
    db.add(s)
    db.flush()
    return s


@pytest.fixture()
def kollegin(db):
    t = M.Teacher(first_name="Berta", last_name="Kollegin", active=True, role="teacher")
    db.add(t)
    db.flush()
    return t


@pytest.fixture()
def runde(db, teacher):
    text = M.LueckentextSet(title="L", text="Die {{g1}} scheint", distractors=[], created_by=teacher.id,
                            gaps=[{"id": "g1", "type": "free_type", "answer": "Sonne"}])
    db.add(text)
    db.flush()
    s = M.LueckentextSession(lueckentext_id=text.id, teacher_id=teacher.id, join_code="LUECKE01",
                             status="active", started_at=datetime.now(timezone.utc))
    db.add(s)
    db.flush()
    p = M.LueckentextParticipant(session_id=s.id, name="Mitspieler")
    db.add(p)
    db.flush()
    return s, p


# ── Lueckentext ──────────────────────────────────────────────────────────

VERSUCH = "/api/lueckentexte/sessions/LUECKE01/gaps/g1/attempt"


def test_gap_answer_needs_the_participants_own_token(client, runde):
    _, p = runde
    fremd = {"participant_id": p.id, "text": "Sonne"}
    assert client.post(VERSUCH, json=fremd).status_code == 422
    assert client.post(VERSUCH, json={**fremd, "token": "geraten"}).status_code == 403
    assert client.post(VERSUCH, json={**fremd, "token": p.export_token}).json()["match"] == "exact"


def test_solved_gap_stays_solved(client, db, runde):
    from api.routers.lueckentexte import _build_ranking
    s, p = runde
    ich = {"participant_id": p.id, "token": p.export_token}
    client.post(VERSUCH, json={**ich, "text": "Sonne"})
    punkte = _build_ranking(s, db)[0]["score"]
    r = client.post(VERSUCH, json={**ich, "text": "falsch"})
    assert r.json()["match"] == "wrong"   # die Seite zeigt nichts Falsches als richtig an
    assert client.post(VERSUCH, json={**ich, "text": "Sonne"}).json()["solved"] is True
    assert _build_ranking(s, db)[0]["score"] == punkte > 0


def test_students_cannot_open_the_solution_during_a_round(client, db, runde, kind, teacher):
    s, _ = runde
    seite, blatt = f"/api/lueckentexte/{s.lueckentext_id}", f"/api/lueckentexte/{s.lueckentext_id}/export.pdf?filled=1"
    assert client.get(seite, headers=als(kind)).status_code == 403
    assert client.get(blatt, headers=als(kind)).status_code == 403
    assert client.get(seite, headers=als(teacher)).status_code == 200
    # Eine vergessene Runde sperrt das Ueben nicht auf Dauer.
    s.started_at = datetime.now(timezone.utc) - timedelta(days=1)
    db.flush()
    assert client.get(seite, headers=als(kind)).status_code == 200


# ── Auktion ──────────────────────────────────────────────────────────────

def test_spectators_see_bids_only_after_closing(client, db, teacher, kind):
    haus, satz = M.Haus(name="Nord"), M.AuctionSet(title="A", created_by=teacher.id)
    db.add_all([haus, satz])
    db.flush()
    s = M.AuctionSession(set_id=satz.id, code="AUKT0001", status="bidding", created_by=teacher.id)
    db.add(s)
    db.flush()
    db.add(M.AuctionBid(session_id=s.id, house_id=haus.id, amount=77))
    db.flush()
    with client.websocket_connect("/api/auction/AUKT0001/ws", headers=als(teacher)) as leitung:
        assert leitung.receive_json()["bids"][0]["amount"] == 77
        with client.websocket_connect("/api/auction/AUKT0001/ws?token=x", headers=als(kind)) as gast:
            assert gast.receive_json()["bids"] == []
            assert gast.receive_json()["event"] == "players"
            leitung.send_json({"action": "close_bidding"})
            zu = gast.receive_json()
            assert zu["event"] == "bidding_closed" and zu["bids"][0]["amount"] == 77


# ── Gastzugang und Kalender ──────────────────────────────────────────────

def test_guest_switch_belongs_to_the_host(client, db, teacher, kollegin):
    db.add(M.ExitTicketSession(code="EXIT0001", title="t", question="q", created_by=teacher.id))
    db.flush()
    an = {"tool": "exit-ticket", "code": "EXIT0001", "allow": True}
    assert client.patch("/api/guest/allow", json=an, headers=als(kollegin)).status_code == 403
    assert client.patch("/api/guest/allow", json=an, headers=als(teacher)).status_code == 200


def test_calendar_entry_is_edited_only_by_its_creator_or_admin(client, db, teacher, kollegin, admin):
    e = M.CalendarEntry(title="Alt", category="Kollegium", start_date=date(2026, 1, 1),
                        end_date=date(2026, 1, 1), tags=[], created_by=teacher.id)
    db.add(e)
    db.flush()
    neu = {"title": "Neu", "category": "Kollegium", "start_date": "2026-01-01",
           "end_date": "2026-01-01", "all_day": True, "tags": []}
    assert client.put(f"/api/calendar/{e.id}", json=neu, headers=als(kollegin)).status_code == 403
    assert e.title == "Alt"
    assert client.put(f"/api/calendar/{e.id}", json=neu, headers=als(teacher)).status_code == 200
    assert client.put(f"/api/calendar/{e.id}", json=neu, headers=als(admin)).status_code == 200


# ── Schreibraum, Snap, Linkvorschau ──────────────────────────────────────

def test_participant_list_has_no_session_tokens(client, db, teacher, kollegin):
    raum = M.SchreibraumRoom(code="RAUM01", title="R", created_by=teacher.id)
    db.add(raum)
    db.flush()
    p = M.SchreibraumParticipant(room_id=raum.id, name="P", color="#111111")
    db.add(p)
    db.flush()
    r = client.get(f"/api/schreibraum/rooms/{raum.id}/participants", headers=als(teacher))
    assert r.json()[0]["name"] == "P" and p.session_token not in r.text


def test_snap_xml_cannot_run_as_a_page(client, teacher):
    pid = client.post("/api/snap", json={"title": "t", "xml": "<project name=\"x\"></project>"},
                      headers=als(teacher)).json()["id"]
    r = client.get(f"/api/snap/{pid}/xml", headers=als(teacher))
    assert r.text.startswith("<project") and "sandbox" in r.headers["content-security-policy"]
    assert r.headers["x-content-type-options"] == "nosniff"


def test_link_preview_checks_every_redirect(monkeypatch):
    import api.routers.fragments_cards as fc
    besucht = []

    class Seite(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            besucht.append(self.path)
            if self.path == "/offen":
                self.send_response(302)
                self.send_header("Location", "/intern")
                self.end_headers()
            else:
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b"<title>Titel</title>")

        def log_message(self, *a):
            pass

    server = http.server.HTTPServer(("127.0.0.1", 0), Seite)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        basis = f"http://127.0.0.1:{server.server_port}"
        monkeypatch.setattr(fc, "_is_safe_public_url", lambda u: not str(u).endswith("/intern"))
        assert asyncio.run(fc._fetch_url_meta(f"{basis}/offen")) == {}
        assert besucht == ["/offen"]
        assert asyncio.run(fc._fetch_url_meta(f"{basis}/direkt"))["url_title"] == "Titel"
    finally:
        server.shutdown()
        server.server_close()
