"""
Tests for teacher management and CSV import.
"""
import io
import pytest
from api.models import Teacher
from api.auth import hash_password
from api.tests.conftest import auth


def test_teacher_generate_encrypts_password(client, db, admin, admin_token):
    """Erzeugte Lehrerpasswoerter liegen verschluesselt in der DB und lassen
    sich daraus wieder herstellen.

    Frueher pruefte das hier gegen den Sammelexport aller Lehrerzugaenge — den
    gibt es nicht mehr (siehe test_2fa.py). Der Weg zum Klartext fuehrt jetzt
    ueber den Einzelabruf mit zweitem Faktor; hier reicht die Entschluesselung.
    """
    from api.pw_crypto import decrypt
    t = Teacher(first_name="Neu", last_name="Lehrer", active=True)
    db.add(t); db.flush()

    r = client.post("/api/teachers/generate-credentials", headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 200
    row = next(x for x in r.json() if x["id"] == t.id)
    assert row["password"]

    db.refresh(t)
    assert decrypt(t.password_enc) == row["password"]


def test_teacher_seed_password_migration(client, db, admin, admin_token):
    from api.routers.teachers import encrypt_seed_passwords_teachers
    from api.pw_crypto import decrypt
    from api.password_gen import generate_password
    from api.auth import hash_password

    good = Teacher(first_name="Alt", last_name="Gut", active=True,
                   password_seed=4711, password_hash=hash_password(generate_password(4711)))
    drift = Teacher(first_name="Drift", last_name="Weg", active=True,
                    password_seed=1234, password_hash=hash_password("anders"))
    db.add_all([good, drift]); db.flush()

    assert encrypt_seed_passwords_teachers(db) == 1
    db.flush(); db.refresh(good); db.refresh(drift)
    assert good.password_seed is None
    assert decrypt(good.password_enc) == generate_password(4711)
    assert drift.password_seed == 1234 and drift.password_enc is None


def test_teacher_self_set_password_stays_private(client, db, admin, admin_token):
    """Setting a password clears the seed/enc, so it is NOT reprintable in the
    admin export."""
    t = Teacher(first_name="Selbst", last_name="Setzer", active=True)
    db.add(t); db.flush()
    client.post("/api/teachers/generate-credentials", headers={"Authorization": f"Bearer {admin_token}"})
    db.refresh(t)
    assert t.password_enc  # generated → displayable

    r = client.post(f"/api/teachers/{t.id}/set-password",
                    json={"password": "MeinGeheim1"}, headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 204
    db.refresh(t)
    assert t.password_enc is None and t.password_seed is None


def test_only_active_teachers_are_listed(client, db, teacher_token):
    db.add(Teacher(first_name="Active", last_name="One", active=True,
                   password_hash=hash_password("pw")))
    db.add(Teacher(first_name="Inactive", last_name="Two", active=False,
                   password_hash=hash_password("pw")))
    db.flush()

    r = client.get("/api/teachers", headers={"Authorization": f"Bearer {teacher_token}"})

    names = [t["last_name"] for t in r.json()]
    assert "One" in names
    assert "Two" not in names


def test_teachers_are_sorted_alphabetically(client, db, teacher_token):
    db.add_all([
        Teacher(first_name="Z", last_name="Zett", active=True),
        Teacher(first_name="A", last_name="Amann", active=True),
        Teacher(first_name="M", last_name="Meyer", active=True),
    ])
    db.flush()

    r = client.get("/api/teachers", headers={"Authorization": f"Bearer {teacher_token}"})

    last_names = [t["last_name"] for t in r.json()]
    assert last_names == sorted(last_names)


def test_csv_import_creates_new_teachers(client, db, admin, admin_token):
    csv = b"first_name,last_name,active\nBerta,Schmidt,1\nCarl,Jung,1\n"

    r = client.post(
        "/api/teachers/import",
        files={"file": ("teachers.csv", io.BytesIO(csv), "text/csv")},
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert r.status_code == 200
    last_names = [t["last_name"] for t in r.json()]
    assert "Schmidt" in last_names
    assert "Jung" in last_names


def test_csv_import_updates_existing_teacher_active_flag(client, db, admin, admin_token):
    db.add(Teacher(first_name="Old", last_name="Teacher", active=True))
    db.flush()
    csv = b"first_name,last_name,active\nOld,Teacher,0\n"

    client.post(
        "/api/teachers/import",
        files={"file": ("teachers.csv", io.BytesIO(csv), "text/csv")},
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    updated = db.query(Teacher).filter(Teacher.last_name == "Teacher").first()
    assert updated.active is False


def test_csv_import_requires_admin_role(client, teacher_token):
    csv = b"first_name,last_name,active\nEva,Test,1\n"

    r = client.post(
        "/api/teachers/import",
        files={"file": ("teachers.csv", io.BytesIO(csv), "text/csv")},
        headers={"Authorization": f"Bearer {teacher_token}"},
    )

    assert r.status_code == 403


def test_csv_import_rejects_file_with_missing_columns(client, admin, admin_token):
    csv = b"vorname,nachname\nEva,Test\n"

    r = client.post(
        "/api/teachers/import",
        files={"file": ("teachers.csv", io.BytesIO(csv), "text/csv")},
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert r.status_code == 422


def test_own_password_needs_the_self_service_endpoint(client, teacher, teacher_token):
    """set-password verlangt kein altes Passwort und ist deshalb Admins vorbehalten."""
    r = client.post(
        f"/api/teachers/{teacher.id}/set-password",
        json={"password": "newpassword"},
        headers={"Authorization": f"Bearer {teacher_token}"},
    )

    assert r.status_code == 403


def test_teacher_cannot_change_another_teachers_password(client, db, teacher_token):
    other = Teacher(first_name="Other", last_name="Person", active=True,
                    password_hash=hash_password("theirpw"))
    db.add(other)
    db.flush()

    r = client.post(
        f"/api/teachers/{other.id}/set-password",
        json={"password": "hacked"},
        headers={"Authorization": f"Bearer {teacher_token}"},
    )

    assert r.status_code == 403


def test_password_shorter_than_6_chars_is_rejected(client, teacher, admin_token):
    r = client.post(
        f"/api/teachers/{teacher.id}/set-password",
        json={"password": "abc"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert r.status_code == 422


def test_schueler_bekommen_keine_internen_kennungen(client, db, teacher, klass):
    """Name, Klasse und Mail stehen auf der Schulhomepage; Personalnummer,
    Anmeldename und Zwei-Faktor-Stand nicht."""
    from api.auth import create_access_token
    from api.models import Student

    teacher.nummer = 4711
    teacher.username = "a.mueller42"
    teacher.email = "anna.mueller@schule.de"
    teacher.klasse_id = klass.id
    teacher.totp_secret, teacher.totp_confirmed = "JBSWY3DPEHPK3PXP", True
    s = Student(nachname="A.", vorname="Anna", klasse=klass.code,
                class_id=klass.id, active=True)
    db.add(s)
    db.flush()

    client.cookies.clear()
    kopf = {"Authorization": f"Bearer {create_access_token({'sub': str(s.id), 'type': 'student'})}"}
    zeile = next(z for z in client.get("/api/teachers", headers=kopf).json() if z["id"] == teacher.id)

    assert zeile["nummer"] is None
    assert zeile["username"] is None
    assert zeile["zwei_faktor"] is False
    # Kontaktdaten bleiben.
    assert (zeile["first_name"], zeile["last_name"]) == ("Anna", "Müller")
    assert zeile["email"] == "anna.mueller@schule.de"
    assert zeile["klasse"] == klass.code


# ── Das delegierte Recht »Lehrkräfte« reicht nicht an Admin-Konten ───────────

@pytest.fixture()
def beauftragt(db, teacher) -> dict:
    """Eine Lehrkraft, die nur das Recht »teachers« bekommen hat."""
    from api.auth import create_access_token
    from api.models import AdminFeatureGrant
    db.add(AdminFeatureGrant(feature_slug="teachers", teacher_id=teacher.id))
    db.flush()
    return auth(create_access_token({"sub": str(teacher.id), "type": "teacher"}))


def test_delegate_cannot_touch_admin_accounts(client, db, admin, beauftragt):
    vorher = (admin.username, admin.password_hash)
    neu = {"first_name": "Neu", "last_name": "Admin", "role": "admin"}
    assert client.post("/api/teachers", json=neu, headers=beauftragt).status_code == 403
    assert client.post(f"/api/teachers/{admin.id}/reset-password", headers=beauftragt).status_code == 403
    assert client.patch(f"/api/teachers/{admin.id}/username", json={"username": "weg"},
                        headers=beauftragt).status_code == 403
    assert client.delete(f"/api/teachers/{admin.id}", headers=beauftragt).status_code == 403
    # Auch nicht ueber den CSV-Import stilllegen.
    csv = f"first_name,last_name,active\n{admin.first_name},{admin.last_name},0\n".encode()
    client.post("/api/teachers/import", files={"file": ("t.csv", csv, "text/csv")}, headers=beauftragt)
    db.refresh(admin)
    assert admin.active is True and (admin.username, admin.password_hash) == vorher
    assert client.get("/api/setup/status").json() == {"needs_setup": False}


def test_delegate_still_manages_ordinary_teachers(client, beauftragt):
    r = client.post("/api/teachers", json={"first_name": "Nele", "last_name": "Neu"}, headers=beauftragt)
    assert r.status_code == 201 and r.json()["password"]
    tid = r.json()["id"]
    assert client.post(f"/api/teachers/{tid}/reset-password", headers=beauftragt).status_code == 200
    assert client.patch(f"/api/teachers/{tid}/username", json={"username": "n.neu"},
                        headers=beauftragt).status_code == 200
    assert client.delete(f"/api/teachers/{tid}", headers=beauftragt).status_code == 204


def test_generate_returns_only_new_credentials(client, db, admin, admin_token, beauftragt):
    """Vorhandene Passwoerter gibt es nur einzeln und mit zweitem Faktor
    (/{id}/password) — nicht nebenbei beim Erzeugen fehlender Zugaenge."""
    from api.pw_crypto import encrypt
    alt = Teacher(first_name="Alma", last_name="Alt", active=True, username="a.alt",
                  password_hash=hash_password("BestandsWort1"), password_enc=encrypt("BestandsWort1"))
    neu = Teacher(first_name="Nora", last_name="Neu", active=True)
    ohne_zugang = Teacher(first_name="Ada", last_name="Leer", active=True, role="admin")
    db.add_all([alt, neu, ohne_zugang])
    db.flush()
    client.cookies.clear()  # das Cookie der Admin-Anmeldung schluege den Header
    r = client.post("/api/teachers/generate-credentials", headers=beauftragt)
    assert r.status_code == 200 and "BestandsWort1" not in r.text
    zeilen = {z["id"]: z for z in r.json()}
    assert zeilen[neu.id]["password"] and alt.id not in zeilen
    assert ohne_zugang.id not in zeilen and admin.id not in zeilen
    r = client.post("/api/teachers/generate-credentials", headers=auth(admin_token))
    assert ohne_zugang.id in {z["id"] for z in r.json()} and "BestandsWort1" not in r.text
