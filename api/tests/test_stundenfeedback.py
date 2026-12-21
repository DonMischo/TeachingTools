"""
Tests for Stundenfeedback (Bogen zur Unterrichtsbeobachtung) on a Stundenplanung.

Covers: prefill from the plan, Fremd-Bogen takes the owner's Schwerpunkte,
one Bogen per person, visibility (author + plan owner only), write access
(author only), validation, export HTML.
"""
import pytest

from api.auth import hash_password
from api.models import LessonObservation, LessonPlan, LessonPlanShare, Teacher


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _login(client, name: str, pw: str) -> str:
    r = client.post("/api/auth/login", json={"username": name, "password": pw})
    assert r.status_code == 200, r.text
    client.cookies.clear()
    return r.json()["access_token"]


def _teacher(db, first: str, last: str, pw: str) -> Teacher:
    t = Teacher(first_name=first, last_name=last, active=True, password_hash=hash_password(pw), role="teacher")
    db.add(t)
    db.flush()
    return t


@pytest.fixture()
def teacher_token(client, teacher) -> str:
    return _login(client, "Anna Müller", "secret")


@pytest.fixture()
def beob(db) -> Teacher:
    return _teacher(db, "Bernd", "Koch", "secret2")


@pytest.fixture()
def beob_token(client, beob) -> str:
    return _login(client, "Bernd Koch", "secret2")


@pytest.fixture()
def dritte(db) -> Teacher:
    return _teacher(db, "Clara", "Sommer", "secret3")


@pytest.fixture()
def dritte_token(client, dritte) -> str:
    return _login(client, "Clara Sommer", "secret3")


@pytest.fixture()
def plan(db, teacher, beob, dritte) -> LessonPlan:
    p = LessonPlan(teacher_id=teacher.id, title="Fabeln an Stationen", fach="Deutsch", klasse="5b",
                   datum="2026-12-01", dauer_min=45, lernziele=["SuS erkennen die Lehre einer Fabel"],
                   phasen=[], hausaufgaben="", notizen="")
    db.add(p)
    db.flush()
    db.add_all([LessonPlanShare(plan_id=p.id, teacher_id=beob.id), LessonPlanShare(plan_id=p.id, teacher_id=dritte.id)])
    db.flush()
    return p


def _url(plan_id: int, rest: str = "") -> str:
    return f"/api/stundenplaner/{plan_id}/feedback{rest}"


def _body(**extra) -> dict:
    return {"lehrperson": "Anna Müller", "beobachter": "", "klasse": "5b", "datum": "2026-12-01", "fach": "Deutsch",
            "thema": "Fabeln", "ziele_liegen_vor": True, "bereich": "", "kompetenz": None, "schwerpunkte": [],
            "weitere": "", "schlussfolgerungen": "", **extra}


def test_selbst_bogen_ist_aus_planung_vorausgefuellt(client, plan, teacher_token):
    r = client.post(_url(plan.id), headers=_auth(teacher_token))
    assert r.status_code == 201, r.text
    b = r.json()
    assert b["art"] == "selbst" and b["is_mine"]
    assert (b["lehrperson"], b["beobachter"]) == ("Anna Müller", "")
    assert (b["klasse"], b["fach"], b["datum"], b["thema"]) == ("5b", "Deutsch", "2026-12-01", "Fabeln an Stationen")
    assert b["ziele_liegen_vor"] is True


def test_fremd_bogen_uebernimmt_schwerpunkte_der_besitzerin(client, plan, teacher_token, beob_token):
    eigen = client.post(_url(plan.id), headers=_auth(teacher_token)).json()
    schwerpunkte = [{"text": "Helfersysteme", "notiz": "privat vorab"}, {"text": "Fehlerkultur", "notiz": ""}]
    r = client.put(_url(plan.id, f"/{eigen['id']}"), headers=_auth(teacher_token),
                   json=_body(kompetenz=3, schwerpunkte=schwerpunkte))
    assert r.status_code == 200, r.text
    assert r.json()["bereich"] == "unterrichten"  # follows the Kompetenz

    fremd = client.post(_url(plan.id), headers=_auth(beob_token)).json()
    assert fremd["art"] == "fremd"
    assert (fremd["lehrperson"], fremd["beobachter"]) == ("Anna Müller", "Bernd Koch")
    assert (fremd["bereich"], fremd["kompetenz"]) == ("unterrichten", 3)
    assert fremd["schwerpunkte"] == [{"text": "Helfersysteme", "notiz": ""}, {"text": "Fehlerkultur", "notiz": ""}]


def test_ein_bogen_je_person(client, plan, beob_token):
    assert client.post(_url(plan.id), headers=_auth(beob_token)).status_code == 201
    assert client.post(_url(plan.id), headers=_auth(beob_token)).status_code == 409


def test_sichtbarkeit_nur_verfasser_und_besitzerin(client, plan, teacher_token, beob_token, dritte_token):
    client.post(_url(plan.id), headers=_auth(teacher_token))
    fremd = client.post(_url(plan.id), headers=_auth(beob_token)).json()
    client.post(_url(plan.id), headers=_auth(dritte_token))

    besitzerin = client.get(_url(plan.id), headers=_auth(teacher_token)).json()
    assert sorted(b["art"] for b in besitzerin) == ["fremd", "fremd", "selbst"]

    eigene = client.get(_url(plan.id), headers=_auth(dritte_token)).json()
    assert [b["author_name"] for b in eigene] == ["Clara Sommer"]

    # Clara cannot read, change, delete or export Bernd's Bogen
    assert client.put(_url(plan.id, f"/{fremd['id']}"), headers=_auth(dritte_token), json=_body()).status_code == 403
    assert client.delete(_url(plan.id, f"/{fremd['id']}"), headers=_auth(dritte_token)).status_code == 403
    assert client.get(_url(plan.id, f"/{fremd['id']}/export/pdf"), headers=_auth(dritte_token)).status_code == 404


def test_besitzerin_liest_fremd_bogen_aber_aendert_ihn_nicht(client, plan, teacher_token, beob_token):
    fremd = client.post(_url(plan.id), headers=_auth(beob_token)).json()
    assert client.put(_url(plan.id, f"/{fremd['id']}"), headers=_auth(teacher_token), json=_body()).status_code == 403
    assert client.delete(_url(plan.id, f"/{fremd['id']}"), headers=_auth(teacher_token)).status_code == 403


def test_ohne_freigabe_kein_zugang(client, db, plan, teacher, beob_token):
    fremder_plan = LessonPlan(teacher_id=teacher.id, title="Privat", fach="", klasse="", dauer_min=45,
                              lernziele=[], phasen=[], hausaufgaben="", notizen="")
    db.add(fremder_plan)
    db.flush()
    assert client.get(_url(fremder_plan.id), headers=_auth(beob_token)).status_code == 403
    assert client.post(_url(fremder_plan.id), headers=_auth(beob_token)).status_code == 403


def test_verfasser_speichert_und_loescht(client, db, plan, beob_token):
    b = client.post(_url(plan.id), headers=_auth(beob_token)).json()
    r = client.put(_url(plan.id, f"/{b['id']}"), headers=_auth(beob_token), json=_body(
        beobachter="Bernd Koch", schwerpunkte=[{"text": "Lernzeit", "notiz": "lange Übergänge"}],
        schlussfolgerungen="Rituale für Übergänge"))
    assert r.status_code == 200, r.text
    assert r.json()["schwerpunkte"][0]["notiz"] == "lange Übergänge"
    assert client.delete(_url(plan.id, f"/{b['id']}"), headers=_auth(beob_token)).status_code == 204
    assert db.query(LessonObservation).count() == 0


@pytest.mark.parametrize("extra", [
    {"kompetenz": 12}, {"bereich": "chillen"}, {"datum": "1.12.2026"},
    {"schwerpunkte": [{"text": "x", "notiz": ""}] * 9},
])
def test_validierung(client, plan, beob_token, extra):
    b = client.post(_url(plan.id), headers=_auth(beob_token)).json()
    assert client.put(_url(plan.id, f"/{b['id']}"), headers=_auth(beob_token), json=_body(**extra)).status_code == 422


def test_export_html_hat_formularfelder():
    from api.stundenfeedback_export import build_html
    b = LessonObservation(art="fremd", lehrperson="Anna Müller", beobachter="Bernd <b>Koch</b>", klasse="5b",
                          datum="2026-12-01", fach="Deutsch", thema="Fabeln", ziele_liegen_vor=True,
                          bereich="unterrichten", kompetenz=3,
                          schwerpunkte=[{"text": "Helfersysteme", "notiz": "Partnerkontrolle"}],
                          weitere="", schlussfolgerungen="Helfersysteme etablieren")
    h = build_html(b)
    assert "☒ Fremdeinschätzung" in h and "☐ Selbsteinschätzung" in h
    assert "☒ Unterrichten" in h and "KMK-Kompetenz 3" in h
    assert "01.12.2026" in h and "Partnerkontrolle" in h and "Helfersysteme etablieren" in h
    assert "&lt;b&gt;Koch" in h  # escaped


def test_schueler_kein_zugang(client, plan, db):
    from api.models import Student
    db.add(Student(nachname="Schüler", vorname="Max", klasse="7a", geschlecht="m", username="max_s",
                   password_hash=hash_password("pass")))
    db.flush()
    token = _login(client, "max_s", "pass")
    assert client.get(_url(plan.id), headers=_auth(token)).status_code in (401, 403)
