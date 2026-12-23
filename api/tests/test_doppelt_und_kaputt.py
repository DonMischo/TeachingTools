"""Doppelte Klicks und kaputte Eingaben: Punkte werden einmal gebucht, und eine
unsinnige Nachricht trifft nur die Person, die sie geschickt hat."""
import asyncio

import pytest

import api.routers.capuths as cap
from api import models as M
from api.tests.test_fremde_sitzungen import als


def _kind(db, klass, vorname, nachname):
    s = M.Student(vorname=vorname, nachname=nachname, klasse=klass.code, class_id=klass.id, active=True)
    db.add(s)
    db.flush()
    return s


def test_bingo_books_points_once(client, db, teacher, klass):
    satz = M.BingoSet(title="B", pairs=[{"caller": str(i), "answer": str(i)} for i in range(9)],
                      grid_size=3, max_points=10, created_by=teacher.id)
    db.add(satz)
    db.flush()
    s = M.BingoSession(set_id=satz.id, code="BINGO001", status="active", called_indices=[0],
                       class_id=klass.id, created_by=teacher.id)
    db.add(s)
    db.flush()
    db.add(M.BingoCard(session_id=s.id, student_name="K", anon_token="g", class_id=klass.id,
                       grid_indices=list(range(9)), marked_positions=[0]))
    db.flush()
    with client.websocket_connect("/api/bingo/BINGO001/ws?role=teacher", headers=als(teacher)) as w:
        w.send_json({"action": "close"})
        w.send_json({"action": "close"})
        w.send_json({"action": "reset"})  # Antwort hierauf heisst: beides ist verarbeitet
        while w.receive_json()["event"] != "awarded":
            pass
        w.receive_json()
    assert [t.points for t in db.query(M.Transaction).all()] == [10]


def test_sports_day_points_are_not_booked_twice(client, db, teacher, klass):
    db.add(M.SportfestDiscipline(id="x", name="X", enabled=True))
    s = _kind(db, klass, "Bo", "Beispiel")
    db.add(M.SportfestResult(student_id=s.id, discipline_id="x", value=1.0, points=100))
    db.flush()
    buchen = lambda: client.post("/api/sportfest/auswertung/klassen-punkte/commit", json={}, headers=als(teacher))
    assert buchen().status_code == 200
    assert buchen().status_code == 409
    assert db.query(M.Transaction).count() == 1
    # Neue Ergebnisse ergeben andere Punkte und lassen sich buchen.
    db.query(M.SportfestResult).one().points = 200
    db.flush()
    assert buchen().status_code == 200


def test_group_evaluation_is_not_booked_twice(client, db, teacher, klass, monkeypatch):
    monkeypatch.setattr(cap, "_compute_gruppenauswertung",
                        lambda *a: {"entries": [{"rank": 1, "class_id": klass.id}]})
    buchen = lambda: client.post("/api/capuths/gruppenauswertung/commit", json={}, headers=als(teacher))
    assert buchen().status_code == 201
    assert buchen().status_code == 409
    assert db.query(M.Transaction).count() == 1


@pytest.fixture()
def quiz(db, teacher, klass):
    q = M.Quiz(title="Q")
    db.add(q)
    db.flush()
    frage = M.QuizQuestion(quiz_id=q.id, order=0, type="sort", question_text="?")
    db.add(frage)
    db.flush()
    db.add_all([M.QuizAnswer(question_id=frage.id, order=i, text=str(i)) for i in range(3)])
    s = M.QuizSession(quiz_id=q.id, class_id=klass.id, teacher_id=teacher.id, join_code="QUIZ01")
    db.add(s)
    db.flush()
    return s


def test_same_short_name_gets_two_seats(client, db, quiz, klass):
    beitreten = lambda s: client.post("/api/sessions/QUIZ01/join", json={"name": "", "avatar": "cat"},
                                      headers=als(s)).json()
    a, b = _kind(db, klass, "Anna", "Bauer"), _kind(db, klass, "Anna", "Berger")
    platz_a, platz_b = beitreten(a), beitreten(b)
    assert platz_a["participant_id"] != platz_b["participant_id"]
    assert beitreten(a)["participant_id"] == platz_a["participant_id"]


@pytest.mark.parametrize("unsinn", [5, None, "abc", [[1], {}], {"a": 1}])
def test_malformed_answer_does_not_break_the_reveal(db, quiz, unsinn):
    p, q = M.QuizParticipant(session_id=quiz.id, name="A"), M.QuizParticipant(session_id=quiz.id, name="B")
    db.add_all([p, q])
    db.flush()
    quiz.status = "active"
    cap._phases["QUIZ01"] = {"phase": "answering", "answered_pids": set(), "answer_start_time": 1.0}
    try:
        asyncio.run(cap._handle_student_action("answer", {"answer_ids": unsinn}, quiz, db, "QUIZ01", p.id))
        assert db.query(M.QuizResponse).one().is_correct is False
        asyncio.run(cap._do_reveal(quiz, db, "QUIZ01"))
    finally:
        cap._phases.clear()


@pytest.mark.parametrize("zahl", ["NaN", "Infinity", "1e999"])
def test_invalid_numbers_do_not_reach_the_room(client, db, teacher, klass, zahl):
    db.add(M.ToolSession(code="VERKEHR1", tool_slug="verkehr", created_by=teacher.id, status="open"))
    db.flush()
    with client.websocket_connect("/api/verkehr/VERKEHR1/ws",
                                  headers=als(_kind(db, klass, "Bo", "Beispiel"))) as w:
        w.send_text('{"typ":"ich","x":%s,"y":1}' % zahl)
        w.send_text('{"typ":"ping","c":%s}' % zahl)
        texte = [w.receive_text() for _ in range(8)]
    assert any('"pong"' in t for t in texte)
    assert not any("NaN" in t or "Infinity" in t for t in texte)


def test_teacher_import_leaves_missing_columns_alone(client, db, admin, teacher, klass):
    rolle = M.TeacherRole(name="Sonderrolle")
    db.add(rolle)
    db.flush()
    teacher.klasse_id, teacher.teacher_role_id = klass.id, rolle.id
    db.flush()
    wer = {"nachname": teacher.last_name, "vorname": teacher.first_name}
    for zusatz in ({}, {"klasse": "", "role": ""}, {"klasse": "99x", "role": "Unbekannt"}):
        r = client.post("/api/teachers/apply", headers=als(admin),
                        json={"selected_keys": ["k"], "csv_data": {"k": {**wer, **zusatz}}})
        assert r.status_code == 200, r.text
        db.refresh(teacher)
        assert (teacher.klasse_id, teacher.teacher_role_id) == (klass.id, rolle.id)


# ── Kalenderimport ───────────────────────────────────────────────────────

@pytest.mark.parametrize("start,ende,erwartet", [
    ("DTSTART;TZID=Europe/Berlin:20260701T080000", "DTEND;TZID=Europe/Berlin:20260701T093000",
     ("2026-07-01", "2026-07-01", False, "08:00", "09:30")),
    ("DTSTART:20260701T080000Z", "DTEND:20260701T093000Z",  # UTC, im Sommer zwei Stunden spaeter
     ("2026-07-01", "2026-07-01", False, "10:00", "11:30")),
    ("DTSTART:20260701T200000", "DTEND:20260702T010000",  # ueber Mitternacht
     ("2026-07-01", "2026-07-02", False, "20:00", "01:00")),
    ("DTSTART;VALUE=DATE:20260701", "DTEND;VALUE=DATE:20260703",
     ("2026-07-01", "2026-07-02", True, None, None)),
    ("DTSTART:20260701T080000", None, ("2026-07-01", "2026-07-01", True, None, None)),
])
def test_calendar_import_keeps_times(client, teacher, start, ende, erwartet):
    ics = "\r\n".join(z for z in ["BEGIN:VCALENDAR", "BEGIN:VEVENT", start, ende, "SUMMARY:X",
                                  "END:VEVENT", "END:VCALENDAR"] if z)
    r = client.post("/api/calendar/import.ics", headers=als(teacher),
                    files={"file": ("k.ics", ics.encode(), "text/calendar")})
    assert r.json() == {"created": 1, "errors": []}
    e = client.get("/api/calendar", headers=als(teacher)).json()[0]
    assert (e["start_date"], e["end_date"], e["all_day"], e["start_time"], e["end_time"]) == erwartet


# ── PDF-Export ───────────────────────────────────────────────────────────

def test_pdf_export_leaves_no_files_behind(client, db, teacher, tmp_path, monkeypatch):
    import tempfile
    from api import lueckentext_export
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    text = M.LueckentextSet(title="L", text="Die {{g1}} scheint", distractors=[], created_by=teacher.id,
                            gaps=[{"id": "g1", "type": "free_type", "answer": "Sonne"}])
    db.add(text)
    db.flush()
    adresse = f"/api/lueckentexte/{text.id}/export.pdf"

    def wandeln(quelle, ordner):
        (ordner / "export.pdf").write_bytes(b"%PDF-1")
        return ordner / "export.pdf"

    monkeypatch.setattr(lueckentext_export, "convert_to_pdf", wandeln)
    assert client.get(adresse, headers=als(teacher)).content == b"%PDF-1"
    assert list(tmp_path.iterdir()) == []
    monkeypatch.setattr(lueckentext_export, "convert_to_pdf", lambda *a: None)
    assert client.get(adresse, headers=als(teacher)).status_code == 503
    assert list(tmp_path.iterdir()) == []
