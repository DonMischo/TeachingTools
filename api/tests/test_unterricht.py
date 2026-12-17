"""Unterrichtssperre: eine Klasse an die Werkzeuge der Stunde binden."""
from datetime import timedelta

import pytest

from api import availability, unterricht
from api.auth import create_access_token, hash_password
from api.models import (Class, QuizSession, Student, StudentGroup, StudentGroupMember,
                        Teacher, ToolAvailability, ToolSession)
from api.tests.conftest import auth
from api.unterricht import Unterricht


def _schueler(db, klass, name="Ueler"):
    s = Student(nachname=name, vorname="Sch", klasse=klass.code, class_id=klass.id, active=True)
    db.add(s)
    db.flush()
    return s


def _token(user) -> str:
    art = "student" if isinstance(user, Student) else "teacher"
    return create_access_token({"sub": str(user.id), "type": art})


def _lehrkraft(db, vorname="Bert", role="teacher"):
    t = Teacher(first_name=vorname, last_name="Test", active=True, password_hash=hash_password("x"), role=role)
    db.add(t)
    db.flush()
    return t


def _sitzung(db, lehrkraft, code="SIM123", slug="dla", klass=None):
    s = ToolSession(code=code, tool_slug=slug, created_by=lehrkraft.id, class_id=klass.id if klass else None)
    db.add(s)
    db.flush()
    return s


def _binden(client, lehrkraft, **body):
    return client.post("/api/unterricht", headers=auth(_token(lehrkraft)), json=body)


def _mein(client, schueler):
    r = client.get("/api/unterricht/mein", headers=auth(_token(schueler)))
    assert r.status_code == 200
    return r.json()


def _erlaubt(db, user):
    return {slug for slug, caps in availability.resolve_user(db, user).items() if caps.get("use")}


@pytest.fixture(autouse=True)
def _anwesenheit_leeren():
    unterricht.gesehen.clear()
    yield
    unterricht.gesehen.clear()


# ── Verfügbarkeit ────────────────────────────────────────────────────────────

def test_klasse_sieht_nur_die_werkzeuge_der_stunde(client, db, teacher, klass):
    kind = _schueler(db, klass)
    andere = Class(code="6b", display_name="Klasse 6b")
    db.add(andere)
    db.flush()
    fremd = _schueler(db, andere, "Anders")
    vorher = _erlaubt(db, teacher)

    assert _binden(client, teacher, class_id=klass.id, slug="dla").status_code == 201

    assert _erlaubt(db, kind) == {"dla"}
    assert availability.is_allowed(db, kind, "dla", "use") is True
    assert availability.is_allowed(db, kind, "ki", "use") is False
    assert availability.is_allowed(db, fremd, "ki", "use") is True
    assert _erlaubt(db, teacher) == vorher


def test_die_sperre_erlaubt_nie_mehr_als_vorher(client, db, teacher, klass):
    kind = _schueler(db, klass)
    sitzung = _sitzung(db, teacher, "UMF123", "barometer")
    assert _binden(client, teacher, class_id=klass.id, code=sitzung.code).status_code == 201
    assert availability.is_allowed(db, kind, "barometer", "use") is False
    assert availability.is_allowed(db, kind, "barometer", "host") is False


def test_gesperrter_endpunkt_antwortet_403(client, db, teacher, klass):
    kind = _schueler(db, klass)
    kopf = auth(_token(kind))
    assert client.post("/api/bingo/sets", headers=kopf, json={}).status_code == 422
    _binden(client, teacher, class_id=klass.id, slug="dla")
    assert client.post("/api/bingo/sets", headers=kopf, json={}).status_code == 403


def test_gruppe_und_vereinigung_zweier_sperren(client, db, teacher, klass):
    kind, anderes = _schueler(db, klass), _schueler(db, klass, "Ohne")
    gruppe = StudentGroup(group_type="ab_gruppe", name="A", class_id=klass.id)
    db.add(gruppe)
    db.flush()
    db.add(StudentGroupMember(group_id=gruppe.id, student_id=kind.id))
    db.flush()
    db.refresh(kind)

    _binden(client, teacher, group_id=gruppe.id, slug="ki")
    assert _erlaubt(db, kind) == {"ki"}
    assert "dla" in _erlaubt(db, anderes)

    _binden(client, _lehrkraft(db), class_id=klass.id, slug="dla")
    assert _erlaubt(db, kind) == {"ki", "dla"}
    assert _erlaubt(db, anderes) == {"dla"}
    assert {w["slug"] for w in _mein(client, kind)["werkzeuge"]} == {"ki", "dla"}


# ── Ende ─────────────────────────────────────────────────────────────────────

def test_sperre_laeuft_nach_90_minuten_ab(client, db, teacher, klass):
    kind = _schueler(db, klass)
    _binden(client, teacher, class_id=klass.id, slug="dla")
    jetzt = unterricht.jetzt()
    assert unterricht.erlaubte_werkzeuge(db, kind, jetzt + timedelta(minutes=89)) == {"dla"}
    assert unterricht.erlaubte_werkzeuge(db, kind, jetzt + timedelta(minutes=91)) is None


def test_verlaengern(client, db, teacher, klass):
    kind = _schueler(db, klass)
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    r = client.post(f"/api/unterricht/{uid}/verlaengern", headers=auth(_token(teacher)), json={"minuten": 30})
    assert 119 * 60 <= r.json()["rest_sekunden"] <= 120 * 60
    assert unterricht.erlaubte_werkzeuge(db, kind, unterricht.jetzt() + timedelta(minutes=110)) == {"dla"}


@pytest.mark.parametrize("zumachen", ["closed", "weg"])
def test_sperre_endet_mit_ihrer_sitzung(client, db, teacher, klass, zumachen):
    kind = _schueler(db, klass)
    sitzung = _sitzung(db, teacher, klass=klass)
    _binden(client, teacher, class_id=klass.id, code=sitzung.code)
    if zumachen == "weg":
        db.delete(sitzung)
    else:
        sitzung.status = "closed"
    db.flush()
    assert unterricht.erlaubte_werkzeuge(db, kind) is None
    assert _mein(client, kind) is None
    assert db.query(Unterricht).one().beendet_am is not None


def test_beendetes_caputh_beendet_die_sperre(client, db, teacher, klass):
    kind = _schueler(db, klass)
    from api.models import Quiz
    quiz = Quiz(title="Q")
    db.add(quiz)
    db.flush()
    spiel = QuizSession(quiz_id=quiz.id, teacher_id=teacher.id, class_id=klass.id, join_code="CAP123", status="waiting")
    db.add(spiel)
    db.flush()
    r = _binden(client, teacher, class_id=klass.id, code="CAP123")
    assert r.json()["werkzeuge"][0]["join_url"] == "/play/CAP123"
    spiel.status = "finished"
    db.flush()
    assert unterricht.erlaubte_werkzeuge(db, kind) is None


def test_nur_besitzerin_oder_admin_beendet(client, db, teacher, admin, klass):
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    andere = _lehrkraft(db)
    assert client.delete(f"/api/unterricht/{uid}", headers=auth(_token(andere))).status_code == 403
    assert client.put(f"/api/unterricht/{uid}/schwarz", headers=auth(_token(admin)), json={"an": True}).status_code == 403
    assert client.delete(f"/api/unterricht/{uid}", headers=auth(_token(admin))).status_code == 204
    assert client.get("/api/unterricht", headers=auth(_token(teacher))).json() == []


def test_zweite_lehrkraft_wird_gefragt_und_uebernimmt(client, db, teacher, klass):
    kind = _schueler(db, klass)
    _binden(client, teacher, class_id=klass.id, slug="dla")
    andere = _lehrkraft(db)
    r = _binden(client, andere, class_id=klass.id, slug="ki")
    assert r.status_code == 409
    assert "Anna Müller" in r.json()["detail"]
    assert _binden(client, andere, class_id=klass.id, slug="ki", uebernehmen=True).status_code == 201
    assert _erlaubt(db, kind) == {"ki"}
    assert client.get("/api/unterricht", headers=auth(_token(teacher))).json() == []


def test_eigene_klasse_nochmal_binden_ergaenzt(client, db, teacher, klass):
    erste = _binden(client, teacher, class_id=klass.id, slug="dla").json()
    zweite = _binden(client, teacher, class_id=klass.id, slug="ki").json()
    assert zweite["id"] == erste["id"]
    assert [w["slug"] for w in zweite["werkzeuge"]] == ["dla", "ki"]
    assert zweite["aktiv"] == "ki"


# ── Werkzeuge, Ruf, Schwarzbild ──────────────────────────────────────────────

def test_werkzeuge_dazu_und_weg(client, db, teacher, klass):
    kind = _schueler(db, klass)
    kopf = auth(_token(teacher))
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]

    client.post(f"/api/unterricht/{uid}/werkzeuge", headers=kopf, json={"slug": "ki"})
    db.expire_all()
    assert _erlaubt(db, kind) == {"dla", "ki"}
    assert _mein(client, kind)["aktiv"] == "dla"

    r = client.delete(f"/api/unterricht/{uid}/werkzeuge/dla", headers=kopf)
    db.expire_all()
    assert r.json()["aktiv"] == "ki"
    assert _erlaubt(db, kind) == {"ki"}
    assert client.delete(f"/api/unterricht/{uid}/werkzeuge/ki", headers=kopf).status_code == 422


def test_ohne_code_nur_was_die_klasse_nutzen_darf(client, db, teacher, klass):
    assert _binden(client, teacher, class_id=klass.id, slug="barometer").status_code == 422
    db.add(ToolAvailability(tool_slug="ki", capability="use", audience="student", class_id=klass.id, allowed=False))
    db.flush()
    assert _binden(client, teacher, class_id=klass.id, slug="ki").status_code == 422
    assert _binden(client, teacher, class_id=klass.id, slug="gibtsnicht").status_code == 404
    assert _binden(client, teacher, class_id=klass.id, code="NIXDA9").status_code == 404
    assert _binden(client, teacher, slug="dla").status_code == 422


def test_code_bestimmt_den_slug_und_den_weg(client, db, teacher, klass):
    kind = _schueler(db, klass)
    _sitzung(db, teacher, "PIX123", "pixel")
    _binden(client, teacher, class_id=klass.id, code="pix123")
    w = _mein(client, kind)["werkzeuge"][0]
    assert (w["slug"], w["code"], w["join_url"], w["bereich"]) == ("pixel", "PIX123", "/play/simulation/PIX123", "simulationen")


def test_werkzeug_ohne_code_bekommt_die_sitzung_der_klasse(client, db, teacher, klass):
    kind = _schueler(db, klass)
    vorhanden = _sitzung(db, teacher, "KLA123", "dla", klass)
    stunde = _binden(client, teacher, class_id=klass.id, slug="dla").json()
    w = stunde["werkzeuge"][0]
    assert (w["code"], w["join_url"]) == ("KLA123", "/play/simulation/KLA123")
    assert db.query(ToolSession).count() == 1 and vorhanden.status == "open"
    assert _mein(client, kind)["werkzeuge"][0]["code"] == "KLA123"
    # Die Sperre hängt nicht an dieser Sitzung: sie endet nicht mit ihr
    assert db.query(Unterricht).one().quelle_code is None


def test_werkzeug_ohne_code_legt_die_sitzung_an_und_nutzt_sie_wieder(client, db, teacher, klass):
    kopf = auth(_token(teacher))
    stunde = _binden(client, teacher, class_id=klass.id, slug="dla").json()
    angelegt = db.query(ToolSession).one()
    assert (angelegt.tool_slug, angelegt.class_id, angelegt.created_by, angelegt.status) == ("dla", klass.id, teacher.id, "open")
    assert stunde["werkzeuge"][0]["code"] == angelegt.code

    # Ein zweites Werkzeug bekommt eine eigene, dasselbe noch einmal keine neue
    client.post(f"/api/unterricht/{stunde['id']}/werkzeuge", headers=kopf, json={"slug": "ki"})
    client.put(f"/api/unterricht/{stunde['id']}/aktiv", headers=kopf, json={"slug": "dla"})
    assert sorted(s.tool_slug for s in db.query(ToolSession)) == ["dla", "ki"]


def test_geschlossene_sitzung_wird_nicht_wiederverwendet(client, db, teacher, klass):
    _sitzung(db, teacher, "ALT123", "dla", klass).status = "closed"
    db.flush()
    w = _binden(client, teacher, class_id=klass.id, slug="dla").json()["werkzeuge"][0]
    assert w["code"] != "ALT123"


def test_sitzung_je_gruppe_und_fremde_bleibt_unberuehrt(client, db, teacher, klass):
    gruppe = StudentGroup(group_type="ab_gruppe", name="A", class_id=klass.id)
    db.add(gruppe)
    db.flush()
    fremd = _sitzung(db, _lehrkraft(db), "FRE123", "dla", klass)
    code = _binden(client, teacher, group_id=gruppe.id, slug="dla").json()["werkzeuge"][0]["code"]
    neu = db.query(ToolSession).filter_by(code=code).one()
    assert (neu.group_id, neu.class_id, neu.created_by) == (gruppe.id, None, teacher.id)
    assert code != fremd.code


def test_altes_werkzeug_ohne_code_bekommt_ihn_bei_alle_hierher(client, db, teacher, klass):
    u = _binden(client, teacher, class_id=klass.id, slug="dla").json()
    row = db.get(Unterricht, u["id"])
    row.werkzeuge = [{"slug": "dla"}]
    db.flush()
    r = client.put(f"/api/unterricht/{u['id']}/aktiv", headers=auth(_token(teacher)), json={"slug": "dla"})
    assert r.json()["werkzeuge"][0]["code"]


def test_alle_hierher_setzt_einen_neuen_ruf(client, db, teacher, klass):
    kind = _schueler(db, klass)
    kopf = auth(_token(teacher))
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    erster = _mein(client, kind)["gerufen"]
    r = client.put(f"/api/unterricht/{uid}/aktiv", headers=kopf, json={"slug": "ki"})
    assert [w["slug"] for w in r.json()["werkzeuge"]] == ["dla", "ki"]
    nach = _mein(client, kind)
    assert nach["aktiv"] == "ki"
    assert nach["gerufen"] != erster


def test_schwarzbild_neuestes_gewinnt(client, db, teacher, klass):
    kind = _schueler(db, klass)
    andere = _lehrkraft(db)
    gruppe = StudentGroup(group_type="ab_gruppe", name="A", class_id=klass.id)
    db.add(gruppe)
    db.flush()
    db.add(StudentGroupMember(group_id=gruppe.id, student_id=kind.id))
    db.flush()
    db.refresh(kind)
    eins = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    zwei = _binden(client, andere, group_id=gruppe.id, slug="ki").json()["id"]
    assert _mein(client, kind)["schwarz"] is False

    client.put(f"/api/unterricht/{eins}/schwarz", headers=auth(_token(teacher)), json={"an": True, "text": "Ohren auf"})
    client.put(f"/api/unterricht/{zwei}/schwarz", headers=auth(_token(andere)), json={"an": True, "text": "Stifte weg"})
    mein = _mein(client, kind)
    assert (mein["schwarz"], mein["schwarz_text"]) == (True, "Stifte weg")

    client.put(f"/api/unterricht/{zwei}/schwarz", headers=auth(_token(andere)), json={"an": False})
    assert _mein(client, kind)["schwarz_text"] == "Ohren auf"


# ── Anzeige ──────────────────────────────────────────────────────────────────

def test_mein_nennt_lehrkraft_und_restzeit(client, db, teacher, klass):
    kind = _schueler(db, klass)
    assert _mein(client, kind) is None
    _binden(client, teacher, class_id=klass.id, slug="dla")
    mein = _mein(client, kind)
    assert mein["lehrkraft"] == "Anna Müller"
    assert 89 * 60 <= mein["rest_sekunden"] <= 90 * 60
    assert mein["bis"].endswith("+00:00")
    assert mein["werkzeuge"][0]["label"] and mein["werkzeuge"][0]["icon"]
    assert client.get("/api/unterricht/mein", headers=auth(_token(teacher))).json() is None


def test_verbunden_zaehlt_wer_nachfragt(client, db, teacher, klass):
    kind, _ = _schueler(db, klass), _schueler(db, klass, "Fehlt")
    _binden(client, teacher, class_id=klass.id, slug="dla")
    liste = lambda: client.get("/api/unterricht", headers=auth(_token(teacher))).json()[0]
    assert (liste()["verbunden"], liste()["gesamt"]) == (0, 2)
    _mein(client, kind)
    assert (liste()["verbunden"], liste()["klasse"]) == (1, "5a")
    unterricht.gesehen[kind.id] -= 60
    assert liste()["verbunden"] == 0


def test_lernende_duerfen_nichts_steuern(client, db, teacher, klass):
    kind = _schueler(db, klass)
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    kopf = auth(_token(kind))
    assert client.post("/api/unterricht", headers=kopf, json={"class_id": klass.id, "slug": "ki"}).status_code == 403
    assert client.delete(f"/api/unterricht/{uid}", headers=kopf).status_code == 403
    assert client.get("/api/unterricht", headers=kopf).status_code == 403


def test_admin_sieht_fremde_sperren(client, db, teacher, admin, klass):
    _binden(client, teacher, class_id=klass.id, slug="dla")
    fremd = client.get("/api/unterricht", headers=auth(_token(admin))).json()
    assert [(u["mein"], u["lehrkraft"]) for u in fremd] == [(False, "Anna Müller")]


def test_angebot_zeigt_nur_was_dazupasst(client, db, teacher, klass):
    db.add(ToolAvailability(tool_slug="ki", capability="use", audience="student", class_id=klass.id, allowed=False))
    db.flush()
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    slugs = {w["slug"] for w in client.get(f"/api/unterricht/{uid}/angebot", headers=auth(_token(teacher))).json()}
    assert "pse" in slugs
    assert not slugs & {"dla", "ki", "barometer"}


def test_abgeschaltetes_modul_holt_die_stunde_nicht_zurueck(client, db, teacher, admin, klass):
    kind = _schueler(db, klass)
    uid = _binden(client, teacher, class_id=klass.id, slug="dla").json()["id"]
    for slug in ("dla", "pse"):
        assert client.put(f"/api/availability/module/{slug}", headers=auth(_token(admin)),
                          json={"an": False}).status_code == 204
    assert not _erlaubt(db, kind) & {"dla", "pse"}
    assert not availability.is_allowed(db, kind, "dla", "use")
    angebot = client.get(f"/api/unterricht/{uid}/angebot", headers=auth(_token(teacher))).json()
    assert "pse" not in {w["slug"] for w in angebot}
    dazu = client.post(f"/api/unterricht/{uid}/werkzeuge", headers=auth(_token(teacher)), json={"slug": "pse"})
    assert dazu.status_code >= 400
    # Auch Admins, die an ihren eigenen Regeln vorbeikommen, bieten es nicht an.
    chefin = auth(_token(admin))
    klasse2 = Class(code="5b", display_name="Klasse 5b")
    db.add(klasse2)
    db.flush()
    eigene = _binden(client, admin, class_id=klasse2.id, slug="ki").json()["id"]
    angebot = client.get(f"/api/unterricht/{eigene}/angebot", headers=chefin).json()
    assert "pse" not in {w["slug"] for w in angebot}
    _sitzung(db, admin, code="AUS123", slug="pse", klass=klasse2)
    for wie in ({"slug": "pse"}, {"code": "AUS123"}):
        assert client.post(f"/api/unterricht/{eigene}/werkzeuge", headers=chefin, json=wie).status_code == 422
