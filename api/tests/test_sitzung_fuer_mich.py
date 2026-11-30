"""GET /api/tool-sessions/fuer-mich: offene Sitzungen eines Werkzeugs für die
eigene Klasse oder einen eigenen Kurs — damit Lernende ohne Code in der Sitzung
landen, wenn sie eine Sim direkt öffnen."""
from api.models import Class, StudentGroup, StudentGroupMember, ToolSession
from api.tests.conftest import auth
from api.tests.test_maus import als
from api.tests.test_maus_ausbau import _schueler_mit_klasse


def _sitzung(client, token, **scope) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "schriftlich", **scope}, headers=auth(token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def test_schueler_sieht_sitzung_seiner_klasse(client, db, teacher_token, klass):
    andere = Class(code="6b", display_name="Klasse 6b")
    db.add(andere)
    db.flush()
    code = _sitzung(client, teacher_token, class_id=klass.id)
    _sitzung(client, teacher_token, class_id=andere.id)
    client.cookies.clear()
    ada = _schueler_mit_klasse(db, klass)
    r = client.get("/api/tool-sessions/fuer-mich?tool=schriftlich", headers=als(ada))
    assert r.status_code == 200
    assert [z["code"] for z in r.json()] == [code]
    assert r.json()[0]["scope_label"] and r.json()[0]["lehrkraft"]
    # anderes Werkzeug: nichts
    assert client.get("/api/tool-sessions/fuer-mich?tool=abacus", headers=als(ada)).json() == []


def test_geschlossene_sitzung_zaehlt_nicht(client, db, teacher_token, klass):
    code = _sitzung(client, teacher_token, class_id=klass.id)
    db.query(ToolSession).filter_by(code=code).update({"status": "closed"})
    client.cookies.clear()
    ada = _schueler_mit_klasse(db, klass)
    assert client.get("/api/tool-sessions/fuer-mich?tool=schriftlich", headers=als(ada)).json() == []


def test_kurs_mitglied_sieht_kurssitzung(client, db, teacher_token, klass):
    kurs = StudentGroup(name="9 NaT", group_type="kurs")
    db.add(kurs)
    db.flush()
    ada = _schueler_mit_klasse(db, klass)
    db.add(StudentGroupMember(group_id=kurs.id, student_id=ada.id))
    db.flush()
    code = _sitzung(client, teacher_token, group_id=kurs.id)
    client.cookies.clear()
    assert [z["code"] for z in client.get("/api/tool-sessions/fuer-mich?tool=schriftlich", headers=als(ada)).json()] == [code]


def test_lehrkraft_bekommt_leere_liste(client, teacher_token):
    assert client.get("/api/tool-sessions/fuer-mich?tool=schriftlich", headers=auth(teacher_token)).json() == []
