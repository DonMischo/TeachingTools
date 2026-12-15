"""
Wissenswand: Caputh als Wand aus Kategorien × Werten (api/wissenswand.py).

Geprüft werden das Format (Upload, verschachtelte Form, Export, Fehler), die
Wand im Live-Spiel (Start → Wand → Feld → Frage → Auflösung → Wand → Ende)
und die Punkte (Feldwert, Joker doppelt, Minuspunkte, Klassenpunkte nach Wert).
"""
import asyncio
import json

import pytest

import api.routers.capuths as quiz_router
from api import wissenswand
from api.database import get_db
from api.main import app
from api.models import Quiz, QuizQuestion, QuizAnswer, QuizSession, QuizParticipant
from api.tests.conftest import auth
from api.tests.ws_test_helper import bearer_headers, connect_ws


def _frage(kat, wert, richtig="ja", **extra):
    return {"kategorie": kat, "wert": wert, "type": "single", "question": f"{kat} {wert}?",
            "answers": [{"text": richtig, "correct": True}, {"text": "nein", "correct": False}], **extra}


WAND = {
    "title": "Testwand",
    "type": "wissenswand",
    "max_points": 8,
    "settings": {"minuspunkte": True},
    "questions": [_frage("Planeten", 100), _frage("Planeten", 200, joker=True), _frage("Länder", 100)],
}


def _upload(client, token, data):
    return client.post("/api/capuths/upload", headers=auth(token),
                       files={"file": ("wand.json", json.dumps(data).encode(), "application/json")})


# ---------------------------------------------------------------------------
# Reine Regeln
# ---------------------------------------------------------------------------

class TestRegeln:
    def test_flach_macht_aus_kategorien_fragen(self):
        data = {"title": "x", "kategorien": [
            {"name": "A", "fragen": [{"wert": 100, "question": "a?"}]},
            {"name": "B", "fragen": [{"wert": 200, "question": "b?"}]},
        ]}
        out = wissenswand.flach(data)
        assert out["type"] == "wissenswand"
        assert [(q["kategorie"], q["wert"]) for q in out["questions"]] == [("A", 100), ("B", 200)]
        assert "kategorien" not in out

    def test_flach_laesst_flache_form_in_ruhe(self):
        data = {"title": "x", "questions": []}
        assert wissenswand.flach(data) is data

    @pytest.mark.parametrize("frage, teil", [
        ({"wert": 100}, "'kategorie' fehlt"),
        ({"kategorie": "A"}, "'wert'"),
        ({"kategorie": "A", "wert": 0}, "'wert'"),
        ({"kategorie": "A", "wert": True}, "'wert'"),
        ({"kategorie": "A", "wert": 1.5}, "'wert'"),
        ({"kategorie": "A", "wert": 100, "type": "survey"}, "Umfragen"),
        ({"kategorie": "A", "wert": 100, "joker": "ja"}, "'joker'"),
    ])
    def test_feld_fehler(self, frage, teil):
        assert any(teil in f for f in wissenswand.feld_fehler([frage]))

    def test_zu_viele_kategorien_und_felder(self):
        zu_breit = [{"kategorie": f"K{i}", "wert": 100} for i in range(wissenswand.MAX_KATEGORIEN + 1)]
        assert any("Kategorien" in f for f in wissenswand.feld_fehler(zu_breit))
        zu_hoch = [{"kategorie": "K", "wert": 100 * (i + 1)} for i in range(wissenswand.MAX_JE_KATEGORIE + 1)]
        assert any("höchstens" in f for f in wissenswand.feld_fehler(zu_hoch))

    def test_punkte(self):
        q = QuizQuestion(wand={"kategorie": "A", "wert": 200})
        joker = QuizQuestion(wand={"kategorie": "A", "wert": 200, "joker": True})
        assert wissenswand.punkte(1.0, q, minuspunkte=False, geantwortet=True) == 200
        assert wissenswand.punkte(0.5, q, minuspunkte=False, geantwortet=True) == 100
        assert wissenswand.punkte(1.0, joker, minuspunkte=False, geantwortet=True) == 400
        assert wissenswand.punkte(0.0, q, minuspunkte=False, geantwortet=True) == 0
        assert wissenswand.punkte(0.0, q, minuspunkte=True, geantwortet=True) == -200
        assert wissenswand.punkte(0.0, joker, minuspunkte=True, geantwortet=True) == -400
        assert wissenswand.punkte(0.0, q, minuspunkte=True, geantwortet=False) == 0

    def test_brett_ordnet_nach_kategorie_und_wert_und_verbirgt_joker(self):
        fragen = [
            QuizQuestion(id=1, order=0, wand={"kategorie": "B", "wert": 200}),
            QuizQuestion(id=2, order=1, wand={"kategorie": "A", "wert": 300, "joker": True}),
            QuizQuestion(id=3, order=2, wand={"kategorie": "B", "wert": 100}),
        ]
        brett = wissenswand.brett(fragen, gespielt=[3])
        assert [k["name"] for k in brett] == ["B", "A"]
        assert [(f["question_id"], f["wert"], f["gespielt"]) for f in brett[0]["felder"]] == [(3, 100, True), (1, 200, False)]
        assert "joker" not in json.dumps(brett)


# ---------------------------------------------------------------------------
# Upload, Export, Bearbeiten
# ---------------------------------------------------------------------------

class TestFormat:
    def test_upload_und_export(self, client, teacher_token, db):
        r = _upload(client, teacher_token, WAND)
        assert r.status_code == 201, r.text
        assert r.json()["quiz_type"] == "wissenswand"
        quiz = db.get(Quiz, r.json()["id"])
        assert quiz.wand == {"minuspunkte": True}
        assert quiz.questions[1].wand == {"kategorie": "Planeten", "wert": 200, "joker": True}

        exp = client.get(f"/api/capuths/{quiz.id}/export", headers=auth(teacher_token)).json()
        assert exp["type"] == "wissenswand"
        assert exp["settings"]["minuspunkte"] is True
        assert [(q["kategorie"], q["wert"], q.get("joker", False)) for q in exp["questions"]] == [
            ("Planeten", 100, False), ("Planeten", 200, True), ("Länder", 100, False)]

        # Export geht unverändert wieder hoch (Bearbeiten-Modus, JSON-Import)
        r2 = client.put(f"/api/capuths/{quiz.id}", headers=auth(teacher_token), json=exp)
        assert r2.status_code == 200, r2.text
        r3 = _upload(client, teacher_token, exp)
        assert r3.status_code == 201, r3.text

    def test_upload_verschachtelt(self, client, teacher_token, db):
        data = {"title": "Verschachtelt", "kategorien": [
            {"name": "Zahlen", "fragen": [{k: v for k, v in _frage("x", 100).items() if k != "kategorie"}]},
        ]}
        r = _upload(client, teacher_token, data)
        assert r.status_code == 201, r.text
        quiz = db.get(Quiz, r.json()["id"])
        assert quiz.quiz_type == "wissenswand"
        assert quiz.questions[0].wand["kategorie"] == "Zahlen"

    def test_upload_ohne_wert_wird_abgelehnt(self, client, teacher_token):
        data = {**WAND, "questions": [{k: v for k, v in _frage("A", 100).items() if k != "wert"}]}
        r = _upload(client, teacher_token, data)
        assert r.status_code == 422
        assert "'wert'" in r.text

    def test_bearbeiten_zu_classic_entfernt_die_wand(self, client, teacher_token, db):
        quiz_id = _upload(client, teacher_token, WAND).json()["id"]
        exp = client.get(f"/api/capuths/{quiz_id}/export", headers=auth(teacher_token)).json()
        exp["type"] = "classic"
        assert client.put(f"/api/capuths/{quiz_id}", headers=auth(teacher_token), json=exp).status_code == 200
        db.expire_all()
        quiz = db.get(Quiz, quiz_id)
        assert quiz.wand is None and all(q.wand is None for q in quiz.questions)

    def test_vorlage_fuer_die_ki(self, client, teacher_token):
        r = client.get("/api/capuths/template?art=wissenswand", headers=auth(teacher_token))
        assert r.status_code == 200
        v = r.json()
        assert v["type"] == "wissenswand"
        assert "wand" in v["_ai_instructions"]
        # Das Beispiel selbst muss sich hochladen lassen
        beispiel = {k: x for k, x in v.items() if k != "_ai_instructions"}
        assert _upload(client, teacher_token, beispiel).status_code == 201


# ---------------------------------------------------------------------------
# Live-Spiel
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def clear_ws_state():
    quiz_router._phases.clear()
    quiz_router.mgr.clear()
    quiz_router._empty_since.clear()
    yield
    quiz_router._phases.clear()
    quiz_router.mgr.clear()
    quiz_router._empty_since.clear()


@pytest.fixture()
def wand(db, klass, teacher):
    """Zwei Felder: Planeten 100 und Planeten 200 (Joker), mit Minuspunkten."""
    quiz = Quiz(title="Wand", max_points=100, time_limit_default=20, quiz_type="wissenswand",
                wand={"minuspunkte": True})
    db.add(quiz)
    db.flush()
    felder = []
    for i, (wert, joker) in enumerate([(100, False), (200, True)]):
        q = QuizQuestion(quiz_id=quiz.id, order=i, type="single", question_text=f"Frage {wert}",
                         wand={"kategorie": "Planeten", "wert": wert, **({"joker": True} if joker else {})})
        db.add(q)
        db.flush()
        falsch = QuizAnswer(question_id=q.id, order=0, text="falsch", correct=False)
        richtig = QuizAnswer(question_id=q.id, order=1, text="richtig", correct=True)
        db.add_all([falsch, richtig])
        db.flush()
        felder.append({"q": q, "richtig": richtig.id, "falsch": falsch.id})
    s = QuizSession(quiz_id=quiz.id, class_id=klass.id, teacher_id=teacher.id, join_code="WAND01")
    db.add(s)
    db.flush()
    p = QuizParticipant(session_id=s.id, name="Lena", avatar="cat", class_id=klass.id)
    db.add(p)
    db.flush()
    return {"quiz": quiz, "session": s, "felder": felder, "p": p}


def _scope(code, teacher_id=None, participant_id=0):
    if teacher_id is not None:
        qs, headers = b"role=teacher", bearer_headers(teacher_id)
    else:
        from api.auth import create_guest_token
        qs = f"role=student&participant_id={participant_id}&guest_token={create_guest_token(code, 'Gast')}".encode()
        headers = []
    return {"type": "websocket", "path": f"/api/sessions/{code}/ws", "raw_path": f"/api/sessions/{code}/ws".encode(),
            "root_path": "", "scheme": "ws", "query_string": qs, "headers": headers,
            "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": []}


async def _bis(ws, event, n=20):
    for _ in range(n):
        msg = await ws.receive_json()
        if msg.get("event") == event:
            return msg
    raise AssertionError(f"'{event}' kam nicht")


def _run(db, fn):
    app.dependency_overrides[get_db] = lambda: db
    try:
        asyncio.run(fn())
    finally:
        app.dependency_overrides.clear()


async def _feld_spielen(lehrkraft, schueler, feld, antwort_id):
    await lehrkraft.send_json({"action": "feld", "question_id": feld["q"].id})
    vorschau = await _bis(schueler, "question_preview")
    await lehrkraft.send_json({"action": "show_answers"})
    await _bis(schueler, "question_answering")
    await schueler.send_json({"action": "answer", "answer_ids": [antwort_id]})
    return vorschau, await _bis(lehrkraft, "reveal")


def test_ganze_runde(db, wand, teacher):
    f100, f200 = wand["felder"]
    pid = wand["p"].id

    async def run():
        async with connect_ws(app, _scope("WAND01", teacher_id=teacher.id)) as lehrkraft:
            state = await lehrkraft.receive_json()
            assert state["event"] == "state" and state["wand"] is True
            async with connect_ws(app, _scope("WAND01", participant_id=pid)) as schueler:
                await schueler.receive_json()  # joined
                await _bis(lehrkraft, "participant_joined")

                await lehrkraft.send_json({"action": "start"})
                start = await _bis(lehrkraft, "wand")
                assert start["gespielt"] == 0 and start["gesamt"] == 2
                assert [f["wert"] for f in start["kategorien"][0]["felder"]] == [100, 200]
                await _bis(schueler, "wand")

                # Feld 100 richtig
                vorschau, reveal = await _feld_spielen(lehrkraft, schueler, f100, f100["richtig"])
                assert vorschau["wand"] == {"kategorie": "Planeten", "wert": 100}
                assert reveal["punkte"] == {str(pid): 100}
                assert reveal["is_last"] is False

                # Ein gespieltes Feld laesst sich nicht nochmal waehlen
                await lehrkraft.send_json({"action": "next", "von": "revealed"})
                zurueck = await _bis(lehrkraft, "wand")
                assert zurueck["gespielt"] == 1
                assert zurueck["kategorien"][0]["felder"][0]["gespielt"] is True
                assert zurueck["ranking"][0]["score"] == 100
                await _bis(schueler, "wand")

                # Joker-Feld 200 falsch, mit Minuspunkten: −400
                vorschau, reveal = await _feld_spielen(lehrkraft, schueler, f200, f200["falsch"])
                assert vorschau["wand"]["joker"] is True
                assert reveal["punkte"] == {str(pid): -400}
                assert reveal["is_last"] is True

                await lehrkraft.send_json({"action": "next", "von": "revealed"})
                ende = await _bis(lehrkraft, "finished")
                assert ende["final_ranking"][0]["score"] == -300
                # Klassenpunkte nach Feldwert: 100 von 300 richtig → ein Drittel von 100
                assert ende["points_awarded"] == 33
    _run(db, run)


def test_gespieltes_feld_bleibt_zu(db, wand, teacher):
    f100, _ = wand["felder"]
    pid = wand["p"].id

    async def run():
        async with connect_ws(app, _scope("WAND01", teacher_id=teacher.id)) as lehrkraft:
            await lehrkraft.receive_json()
            async with connect_ws(app, _scope("WAND01", participant_id=pid)) as schueler:
                await schueler.receive_json()
                await _bis(lehrkraft, "participant_joined")
                await lehrkraft.send_json({"action": "start"})
                await _bis(lehrkraft, "wand")
                await _feld_spielen(lehrkraft, schueler, f100, f100["richtig"])
                await lehrkraft.send_json({"action": "next", "von": "revealed"})
                await _bis(lehrkraft, "wand")

                await lehrkraft.send_json({"action": "feld", "question_id": f100["q"].id})
                await lehrkraft.send_json({"action": "feld", "question_id": 999999})
                # Eine Aktion mit Antwort danach: dann sind die beiden davor sicher verarbeitet
                await lehrkraft.send_json({"action": "auto", "an": False})
                await _bis(lehrkraft, "auto_mode")
                # Beides ohne Wirkung: die Phase bleibt die Wand
                assert quiz_router._phases["WAND01"]["phase"] == "wand"
    _run(db, run)
    db.expire_all()
    assert db.get(QuizSession, wand["session"].id).wand == {"gespielt": [f100["q"].id]}


def test_wand_nach_neuladen(db, wand, teacher):
    """Wer die Wand neu lädt (Beamer, Handy), bekommt sie wieder."""
    async def run():
        async with connect_ws(app, _scope("WAND01", teacher_id=teacher.id)) as lehrkraft:
            await lehrkraft.receive_json()
            await lehrkraft.send_json({"action": "start"})
            await _bis(lehrkraft, "wand")
        async with connect_ws(app, _scope("WAND01", teacher_id=teacher.id)) as wieder:
            assert (await _bis(wieder, "wand"))["gesamt"] == 2
        async with connect_ws(app, _scope("WAND01", participant_id=wand["p"].id)) as schueler:
            assert (await _bis(schueler, "wand"))["gesamt"] == 2
    _run(db, run)
