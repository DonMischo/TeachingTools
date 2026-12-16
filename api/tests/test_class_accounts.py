"""Klasse mit anonymen Zugängen anlegen, alle Schülerdaten löschen und den
eigenen Sitzungsstand zurückholen (Benutzerverwaltung, QR-Beitritt mit Konto).
"""
import re

from api.auth import hash_password
from api.models import Class, SitzungStand, Student, Teacher
from api.routers.students import _KUERZEL_BUCHSTABEN
from api.schoolyear import klasse_to_ak_code
from .conftest import auth
from .test_markieren import _gast, _sitzung, als, schueler


def _anlegen(client, token, klasse="5b", anzahl=3):
    # Das Cookie hat Vorrang vor dem Header — sonst zählt die zuletzt angemeldete Person.
    client.cookies.clear()
    return client.post("/api/students/class-accounts", json={"klasse": klasse, "anzahl": anzahl},
                       headers=auth(token))


def test_klasse_mit_konten_anlegen(client, db, admin_token):
    r = _anlegen(client, admin_token, "5b", 25)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["klasse"] == "5b" and body["class_created"] is True
    rows = body["rows"]
    assert len(rows) == 25
    ak = klasse_to_ak_code("5b")
    muster = re.compile(rf"^{ak}[{_KUERZEL_BUCHSTABEN}]{{2}}$")
    assert all(muster.match(row["username"]) for row in rows)
    assert len({row["username"] for row in rows}) == 25
    assert [row["username"] for row in rows] == sorted(row["username"] for row in rows)
    assert all(row["password"] for row in rows)

    cls = db.query(Class).filter_by(code="5b").one()
    assert body["class_id"] == cls.id
    schueler_5b = db.query(Student).filter_by(klasse="5b").all()
    assert len(schueler_5b) == 25
    s = schueler_5b[0]
    # Kein Klarname: das Kürzel ist der Anzeigename, der Nachname bleibt leer.
    assert s.vorname == s.username and s.nachname == ""
    assert s.class_id == cls.id and s.jahrgang == 5 and s.password_hash and s.password_enc


def test_konto_kann_sich_anmelden(client, admin_token):
    row = _anlegen(client, admin_token, "6c", 1).json()["rows"][0]
    client.cookies.clear()
    r = client.post("/api/auth/login", json={"username": row["username"], "password": row["password"]})
    assert r.status_code == 200, r.text
    me = client.get("/api/auth/me", headers=auth(r.json()["access_token"])).json()
    assert me["user_type"] == "student"


def test_bestehende_klasse_bekommt_weitere_konten(client, db, admin_token, klass):
    alt = Student(vorname="Ada", nachname="Lovelace", klasse="5a", class_id=klass.id, username="5aab")
    db.add(alt)
    db.flush()
    body = _anlegen(client, admin_token, "5a", 4).json()
    assert body["class_created"] is False and body["class_id"] == klass.id
    assert "5aab" not in {row["username"] for row in body["rows"]}
    assert db.query(Class).filter_by(code="5a").count() == 1
    assert db.query(Student).filter_by(class_id=klass.id).count() == 5


def test_kuerzel_kollidiert_nicht_mit_lehrkraft(client, db, admin_token, monkeypatch):
    from api.routers import students
    monkeypatch.setattr(students, "_KUERZEL_BUCHSTABEN", "ab")
    ak = klasse_to_ak_code("7a")
    db.add(Teacher(first_name="X", last_name="Y", username=f"{ak}aa", role="teacher", active=True))
    db.flush()
    rows = _anlegen(client, admin_token, "7a", 3).json()["rows"]
    assert sorted(row["username"] for row in rows) == [f"{ak}ab", f"{ak}ba", f"{ak}bb"]
    # Alle vier Kürzel vergeben: ein weiteres geht nicht mehr.
    assert _anlegen(client, admin_token, "7a", 1).status_code == 409


def test_ungueltige_eingaben_422(client, admin_token):
    assert _anlegen(client, admin_token, "5 b", 3).status_code == 422
    assert _anlegen(client, admin_token, "", 3).status_code == 422
    assert _anlegen(client, admin_token, "5b", 0).status_code == 422
    assert _anlegen(client, admin_token, "5b", 61).status_code == 422


def test_konten_anlegen_nur_mit_schuelerdaten_recht(client, db, teacher_token):
    assert _anlegen(client, teacher_token).status_code == 403
    assert db.query(Student).count() == 0


def test_alle_schueler_loeschen(client, db, admin_token, klass):
    _anlegen(client, admin_token, "5a", 3)
    schueler(db)
    assert db.query(Student).count() == 4
    r = client.post("/api/students/delete-all", json={"confirm": "LÖSCHEN"}, headers=auth(admin_token))
    assert r.status_code == 200 and r.json() == {"deleted": 4}
    assert db.query(Student).count() == 0
    # Klassen bleiben stehen
    assert db.query(Class).filter_by(code="5a").count() == 1


def test_alle_loeschen_braucht_bestaetigung(client, db, admin_token):
    schueler(db)
    r = client.post("/api/students/delete-all", json={"confirm": "ja"}, headers=auth(admin_token))
    assert r.status_code == 422
    assert db.query(Student).count() == 1


def test_alle_loeschen_nur_admin(client, db, teacher_token):
    schueler(db)
    r = client.post("/api/students/delete-all", json={"confirm": "LÖSCHEN"}, headers=auth(teacher_token))
    assert r.status_code == 403
    assert db.query(Student).count() == 1


def test_anonymes_konto_ohne_punkt_im_kurznamen(client, db, admin_token, teacher_token, klass):
    _anlegen(client, admin_token, "5a", 1)
    client.cookies.clear()
    [s] = client.get("/api/students?klasse=5a", headers=auth(teacher_token)).json()
    assert s["nachname"] == "" and s["display_name"] == s["vorname"]


# ---------------------------------------------------------------------------
# Eigenen Stand zurückholen (GET /api/sitzungen/{code}/stand)
# ---------------------------------------------------------------------------

def test_konto_holt_eigenen_stand_zurueck(client, db, teacher_token):
    code = _sitzung(client, teacher_token, slug="maus")
    ada, bob = schueler(db), schueler(db, "Bob", "Builder", "7b")
    client.cookies.clear()
    url = f"/api/sitzungen/{code}/stand"
    assert client.get(url, headers=als(ada)).json()["daten"] is None
    client.put(url, json={"daten": {"stufe": 3}}, headers=als(ada))
    client.put(url, json={"daten": {"stufe": 1}}, headers=als(bob))
    r = client.get(url, headers=als(ada)).json()
    assert r["daten"] == {"stufe": 3} and r["aktualisiert_am"]
    assert client.get(url, headers=als(bob)).json()["daten"] == {"stufe": 1}


def test_gast_sieht_nur_den_eigenen_stand(client, db, teacher_token):
    code = _sitzung(client, teacher_token, slug="maus")
    ada = schueler(db)
    client.cookies.clear()
    client.put(f"/api/sitzungen/{code}/stand", json={"daten": {"stufe": 3}}, headers=als(ada))
    gast = _gast(client, teacher_token, code)
    assert client.get(f"/api/sitzungen/{code}/stand", headers=auth(gast)).json()["daten"] is None
    assert db.query(SitzungStand).count() == 1


def test_stand_unbekannte_sitzung_404_und_ohne_anmeldung_401(client, db):
    ada = schueler(db)
    assert client.get("/api/sitzungen/NOPE99/stand", headers=als(ada)).status_code == 404
    client.cookies.clear()
    assert client.get("/api/sitzungen/NOPE99/stand").status_code in (401, 403)


# ---------------------------------------------------------------------------
# Drossel gegen Passwort-Raten
# ---------------------------------------------------------------------------

def test_login_drossel_sperrt_nach_zehn_fehlversuchen(client, admin_token):
    from api.routers.auth import LOGIN_MAX_FEHLER
    row = _anlegen(client, admin_token, "8d", 1).json()["rows"][0]
    client.cookies.clear()
    for _ in range(LOGIN_MAX_FEHLER):
        r = client.post("/api/auth/login", json={"username": row["username"], "password": "Falsch000"})
        assert r.status_code == 401
    # Jetzt hilft auch das richtige Passwort nicht mehr, bis das Fenster abläuft.
    r = client.post("/api/auth/login", json={"username": row["username"], "password": row["password"]})
    assert r.status_code == 429 and "Zu viele" in r.json()["detail"]
    # Groß/klein und Leerzeichen umgehen die Sperre nicht.
    r = client.post("/api/auth/login", json={"username": f" {row['username'].upper()} ", "password": "x"})
    assert r.status_code == 429


def test_login_drossel_ist_je_benutzername(client, admin_token):
    from api.routers.auth import LOGIN_MAX_FEHLER
    a, b = _anlegen(client, admin_token, "8e", 2).json()["rows"]
    client.cookies.clear()
    for _ in range(LOGIN_MAX_FEHLER):
        client.post("/api/auth/login", json={"username": a["username"], "password": "Falsch000"})
    r = client.post("/api/auth/login", json={"username": b["username"], "password": b["password"]})
    assert r.status_code == 200


def test_erfolg_setzt_zaehler_zurueck(client, admin_token):
    from api.routers.auth import LOGIN_MAX_FEHLER
    row = _anlegen(client, admin_token, "8f", 1).json()["rows"][0]
    client.cookies.clear()
    for _ in range(LOGIN_MAX_FEHLER - 1):
        client.post("/api/auth/login", json={"username": row["username"], "password": "Falsch000"})
    assert client.post("/api/auth/login", json={"username": row["username"], "password": row["password"]}).status_code == 200
    client.cookies.clear()
    for _ in range(LOGIN_MAX_FEHLER - 1):
        assert client.post("/api/auth/login", json={"username": row["username"], "password": "Falsch000"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": row["username"], "password": row["password"]}).status_code == 200


def test_anmelden_ohne_gross_klein(client, admin_token):
    """Vom Kärtchen abgelesen oder vom Tablet großgeschrieben: »5Bxy« findet »5bxy«."""
    row = _anlegen(client, admin_token, "5b", 1).json()["rows"][0]
    client.cookies.clear()
    r = client.post("/api/auth/login", json={"username": row["username"].upper(), "password": row["password"]})
    assert r.status_code == 200, r.text
    client.cookies.clear()
    falsch = client.post("/api/auth/login", json={"username": row["username"].upper(), "password": "Falsch000"})
    assert falsch.status_code == 401


def test_gross_klein_nur_bei_eindeutigem_treffer(client, db):
    """Zwei Konten, die sich nur in der Schreibweise unterscheiden: der genaue Name
    zählt, eine dritte Schreibweise meldet niemanden an."""
    for name, pw in (("Mia7", "EinsZwei111"), ("mia7", "DreiVier222")):
        s = Student(vorname=name, nachname="", klasse="5b", username=name)
        s.password_hash = hash_password(pw)
        db.add(s)
    db.flush()
    client.cookies.clear()
    assert client.post("/api/auth/login", json={"username": "mia7", "password": "DreiVier222"}).status_code == 200
    client.cookies.clear()
    assert client.post("/api/auth/login", json={"username": "MIA7", "password": "DreiVier222"}).status_code == 401
