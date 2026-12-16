"""Ausgeschaltete Simulationen: was Gäste davon erfahren und was der Server ablehnt."""
from api import availability
from api.models import Student, StudentGroup, ToolAvailability, ToolSession
from api.tests.conftest import auth

SIM = "nachbarzahlen"


def _regel(db, allowed, class_id=None, group_id=None, slug=SIM, audience="student"):
    db.add(ToolAvailability(tool_slug=slug, capability="use", audience=audience,
                            class_id=class_id, group_id=group_id, allowed=allowed))
    db.flush()


def _sitzung(db, teacher, **scope):
    s = ToolSession(code="SIMAUS", tool_slug=SIM, created_by=teacher.id, **scope)
    db.add(s)
    db.flush()
    return s


def _gaeste_an(client, token):
    r = client.patch("/api/guest/allow", headers=auth(token),
                     json={"tool": "simulation", "code": "SIMAUS", "allow": True})
    assert r.status_code == 200, r.text


def _beitritt(client):
    return client.post("/api/guest/join", json={"tool": "simulation", "code": "SIMAUS", "name": "Testkind"})


def _aus(client, code=None):
    r = client.get("/api/availability/gast", params={"code": code} if code else {})
    assert r.status_code == 200, r.text
    return r.json()


def test_ohne_regel_ist_nichts_aus(client):
    # Katalog-Vorgaben zählen nicht: aus ist nur, was jemand ausgeschaltet hat.
    assert _aus(client) == []


def test_lernende_global_aus(client, db):
    _regel(db, False)
    assert _aus(client) == [SIM]


def test_nur_fuer_lehrkraefte_aus_betrifft_gaeste_nicht(client, db):
    _regel(db, False, audience="teacher")
    assert _aus(client) == []


def test_klasse_der_sitzung_geht_vor(client, db, teacher, klass):
    _regel(db, False)
    _regel(db, True, class_id=klass.id)
    _sitzung(db, teacher, class_id=klass.id)
    assert _aus(client) == [SIM]
    assert _aus(client, "SIMAUS") == []


def test_ab_gruppe_erbt_die_regel_ihrer_klasse(client, db, teacher, klass):
    gruppe = StudentGroup(name="A", group_type="ab_gruppe", class_id=klass.id)
    db.add(gruppe)
    db.flush()
    _regel(db, False, class_id=klass.id)
    _sitzung(db, teacher, group_id=gruppe.id)
    assert _aus(client, "SIMAUS") == [SIM]


def test_gast_kommt_in_eine_ausgeschaltete_sim_nicht_hinein(client, db, teacher, teacher_token):
    _sitzung(db, teacher)
    _gaeste_an(client, teacher_token)
    assert _beitritt(client).status_code == 200
    _regel(db, False)
    r = _beitritt(client)
    assert r.status_code == 403
    assert "ausgeschaltet" in r.json()["detail"]


def test_gast_mit_token_meldet_nach_dem_ausschalten_keinen_stand(client, db, teacher, teacher_token):
    _sitzung(db, teacher)
    _gaeste_an(client, teacher_token)
    token = _beitritt(client).json()["token"]
    client.cookies.clear()  # sonst gilt das Anmelde-Cookie der Lehrkraft, nicht der Gast
    stand = {"daten": {"geloest": 1}}
    assert client.put("/api/sitzungen/SIMAUS/stand", headers=auth(token), json=stand).status_code < 300
    _regel(db, False)
    assert client.put("/api/sitzungen/SIMAUS/stand", headers=auth(token), json=stand).status_code == 403


# ── Schulweit abgeschaltet (Admin → Module): steht über allen Regeln ────────

def _schalten(client, token, an, slug=SIM):
    return client.put(f"/api/availability/module/{slug}", headers=auth(token), json={"an": an})


def _schueler(db, klass):
    s = Student(nachname="Kind", vorname="Test", klasse=klass.code, class_id=klass.id,
                geschlecht="m", active=True)
    db.add(s)
    db.flush()
    return s


def test_abgeschaltet_schlaegt_die_regel_der_klasse(client, db, teacher, klass, admin_token):
    schueler = _schueler(db, klass)
    _regel(db, True, class_id=klass.id)
    _sitzung(db, teacher, class_id=klass.id)
    assert _schalten(client, admin_token, False).status_code == 204
    assert availability.is_allowed(db, schueler, SIM, "use") is False
    assert availability.is_allowed(db, teacher, SIM, "use") is False
    assert availability.resolve_user(db, schueler)[SIM] == {"use": False}
    assert _aus(client, "SIMAUS") == [SIM]


def test_einschalten_laesst_die_regeln_wie_sie_waren(client, db, klass, admin_token):
    schueler = _schueler(db, klass)
    _regel(db, False, class_id=klass.id)
    _schalten(client, admin_token, False)
    assert _schalten(client, admin_token, False).status_code == 204  # zweimal aus ist kein Fehler
    assert _schalten(client, admin_token, True).status_code == 204
    assert availability.abgeschaltet(db) == set()
    assert availability.is_allowed(db, schueler, SIM, "use") is False


def test_nur_admins_schalten_module(client, db, teacher_token):
    assert _schalten(client, teacher_token, False).status_code == 403
    assert availability.abgeschaltet(db) == set()


def test_unbekanntes_modul(client, admin_token):
    assert _schalten(client, admin_token, False, slug="gibtsnicht").status_code == 404


def test_katalog_nennt_abgeschaltete_und_das_gitter_sieht_keine_eigene_zeile(client, admin_token):
    _schalten(client, admin_token, False)
    katalog = client.get("/api/availability/catalog", headers=auth(admin_token)).json()
    assert {t["slug"] for t in katalog if t["abgeschaltet"]} == {SIM}
    assert client.get("/api/availability/overrides", headers=auth(admin_token)).json() == []
