"""Tests for student import, credential generation, and auth."""
import io
import re

import pytest
from fastapi.testclient import TestClient

from api.models import Student, Class, SportfestDiscipline, Teacher
from api.tests.conftest import auth
from api.auth import hash_password
from api.password_gen import generate_password

# ---------------------------------------------------------------------------
# Password algorithm
# ---------------------------------------------------------------------------

def test_password_format():
    pw = generate_password(4)
    assert isinstance(pw, str)
    assert len(pw) >= 8


def test_password_deterministic():
    assert generate_password(25) == generate_password(25)
    assert generate_password(1) == generate_password(1)
    assert generate_password(1) != generate_password(2)


def test_new_passwords_are_easy_to_type_and_hard_to_guess():
    from api import password_gen as pg
    for woerter in (pg._EIGENSCHAFTEN, pg._TIERE):
        assert len(woerter) == len(set(woerter))
        assert all(w.isascii() and w.istitle() and len(w) <= 9 for w in woerter)
    assert len(pg._EIGENSCHAFTEN) * len(pg._TIERE) * 10_000 > 100_000_000
    assert re.fullmatch(r"[A-Z][a-z]+[A-Z][a-z]+\d{4}", pg.neues_passwort())
    assert len({pg.neues_passwort() for _ in range(50)}) == 50


# ---------------------------------------------------------------------------
# CSV import
# ---------------------------------------------------------------------------

VALID_CSV = """#,Nachname,Vorname,Klasse,Geschlecht,Geburtsdatum
1,Müller,Max,5a,männlich,15.03.2013
2,Fischer,Emma,5a,weiblich,22.07.2013
3,Bauer,Jonas,6b,m,2012-04-10
"""

MISSING_VORNAME_CSV = """Nachname,Vorname,Klasse
Test,,5a
"""


@pytest.fixture()
def klass_5a(db) -> Class:
    c = Class(code="5a", display_name="Klasse 5a")
    db.add(c)
    db.flush()
    return c


@pytest.fixture()
def klass_6b(db) -> Class:
    c = Class(code="6b", display_name="Klasse 6b")
    db.add(c)
    db.flush()
    return c


def _csv_file(content: str):
    return ("file", ("students.csv", io.BytesIO(content.encode("utf-8")), "text/csv"))


def test_import_students_requires_admin(client, teacher_token, klass_5a):
    r = client.post(
        "/api/students/import",
        files=[_csv_file(VALID_CSV)],
        headers={"Authorization": f"Bearer {teacher_token}"},
    )
    assert r.status_code == 403


def test_import_students_success(client, admin_token, klass_5a, klass_6b, db):
    r = client.post(
        "/api/students/import",
        files=[_csv_file(VALID_CSV)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r.status_code == 201
    body = r.json()
    assert body["imported"] == 3
    assert "errors" not in body

    students = db.query(Student).all()
    assert len(students) == 3
    nachnamen = {s.nachname for s in students}
    assert nachnamen == {"M.", "F.", "B."}      # nur der Anfangsbuchstabe


def test_import_sets_class_id(client, admin_token, klass_5a, db):
    csv = "#,Nachname,Vorname,Klasse,Geschlecht\n1,Test,Person,5a,männlich\n"
    client.post(
        "/api/students/import",
        files=[_csv_file(csv)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    student = db.query(Student).first()
    assert student.class_id == klass_5a.id
    assert student.jahrgang == 5


def test_import_stores_neither_birthday_nor_gender(client, admin_token, klass_5a, db):
    csv = "#,Nachname,Vorname,Klasse,Geschlecht,Geburtsdatum\n7,Test,A,5a,männlich,15.03.2013\n"
    client.post(
        "/api/students/import",
        files=[_csv_file(csv)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    s = db.query(Student).one()
    assert (s.vorname, s.nachname, s.klasse) == ("A", "T.", "5a")
    assert s.ak_code.startswith("AK")
    assert s.geschlecht is None and s.geburtsdatum is None and s.nummer is None


def test_import_replaces_all(client, admin_token, klass_5a, db):
    # First import
    client.post(
        "/api/students/import",
        files=[_csv_file(VALID_CSV)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert db.query(Student).count() == 3

    # Second import (smaller list)
    csv2 = "#,Nachname,Vorname,Klasse,Geschlecht\n1,Neu,Mensch,5a,weiblich\n"
    client.post(
        "/api/students/import",
        files=[_csv_file(csv2)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert db.query(Student).count() == 1


def test_import_partial_errors(client, admin_token, klass_5a, db):
    r = client.post(
        "/api/students/import",
        files=[_csv_file(MISSING_VORNAME_CSV)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r.status_code == 201
    body = r.json()
    assert body["imported"] == 0
    assert len(body["errors"]) > 0


# ---------------------------------------------------------------------------
# Credential generation
# ---------------------------------------------------------------------------

def _seed_student(db, nachname, vorname, klasse, geschlecht="männlich") -> Student:
    s = Student(nachname=nachname, vorname=vorname, klasse=klasse, geschlecht=geschlecht)
    db.add(s)
    db.flush()
    return s


def test_generate_credentials_requires_admin(client, teacher_token):
    r = client.post(
        "/api/students/generate-credentials",
        headers={"Authorization": f"Bearer {teacher_token}"},
    )
    assert r.status_code == 403


def test_generate_credentials_creates_usernames(client, admin_token, db):
    _seed_student(db, "Müller", "Max", "5a")
    _seed_student(db, "Fischer", "Emma", "5a", "weiblich")

    r = client.post(
        "/api/students/generate-credentials",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r.status_code == 200
    rows = r.json()["rows"]
    assert len(rows) == 2

    for row in rows:
        assert row["username"]
        assert row["password"]
        assert len(row["password"]) >= 8

    # Usernames must be unique
    usernames = [row["username"] for row in rows]
    assert len(set(usernames)) == len(usernames)


def test_generate_credentials_heals_drifted_password(client, admin_token, db):
    """If a student's stored hash no longer matches the seed-derived plaintext
    (credentials from an older generator implementation), the endpoint must
    re-issue the password — otherwise it displays a password that can't log in."""
    from api.auth import hash_password, verify_password
    from api.pw_crypto import decrypt

    s = _seed_student(db, "Alt", "Anna", "6a", "weiblich")
    s.username = "a.alt"
    s.password_seed = 4711
    s.password_hash = hash_password("VeraltetesPasswort99")  # ≠ generate_password(4711)
    db.flush()

    r = client.post("/api/students/generate-credentials",
                    headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 200
    row = next(x for x in r.json()["rows"] if x["username"] == "a.alt")
    # The displayed password must actually verify against the stored hash now.
    db.refresh(s)
    assert verify_password(row["password"], s.password_hash)
    assert row["password"] == decrypt(s.password_enc)
    assert s.password_seed is None  # aus dem Seed liesse sich das Passwort errechnen


def test_generate_credentials_returns_only_new_ones(client, admin_token, db):
    """Das Recht »students« ist delegierbar und reicht ausdruecklich nicht fuer
    die Klarpasswoerter der Schule (_assert_credential_scope) — auch nicht
    nebenbei beim Erzeugen fehlender Zugaenge."""
    kind = _seed_student(db, "Test", "Person", "7b")
    r1 = client.post(
        "/api/students/generate-credentials",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    first = r1.json()["rows"][0]

    neu = _seed_student(db, "Neu", "Nele", "7b", "weiblich")
    r2 = client.post(
        "/api/students/generate-credentials",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert [z["id"] for z in r2.json()["rows"]] == [neu.id]

    # Das bestehende Konto bleibt, wie es war.
    login = client.post("/api/auth/login",
                        json={"username": first["username"], "password": first["password"]})
    assert login.status_code == 200 and kind.username == first["username"]


# ---------------------------------------------------------------------------
# Student login
# ---------------------------------------------------------------------------

def test_student_can_login(client, admin_token, db):
    # Create + generate credentials
    _seed_student(db, "Login", "Test", "5a")
    r = client.post(
        "/api/students/generate-credentials",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    cred = r.json()["rows"][0]

    r2 = client.post("/api/auth/login", json={"username": cred["username"], "password": cred["password"]})
    assert r2.status_code == 200
    body = r2.json()
    assert body["access_token"]
    assert body["teacher"]["role"] == "student"


def test_student_cannot_award_points(client, admin_token, db, klass):
    _seed_student(db, "NoPoints", "Student", "5a")
    r = client.post(
        "/api/students/generate-credentials",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    cred = r.json()["rows"][0]
    r2 = client.post("/api/auth/login", json={"username": cred["username"], "password": cred["password"]})
    student_token = r2.json()["access_token"]

    r3 = client.post(
        "/api/transactions",
        json={"teacher_id": 1, "class_id": klass.id, "points": 5, "reason": ""},
        headers={"Authorization": f"Bearer {student_token}"},
    )
    assert r3.status_code in (403, 401)


# ---------------------------------------------------------------------------
# List students
# ---------------------------------------------------------------------------

def test_list_students_requires_teacher(client):
    r = client.get("/api/students")
    assert r.status_code == 401


def test_list_students_filterable(client, teacher_token, db, klass_5a):
    _seed_student(db, "A", "X", "5a")
    _seed_student(db, "B", "Y", "6b")
    r = client.get(
        "/api/students?klasse=5a",
        headers={"Authorization": f"Bearer {teacher_token}"},
    )
    assert r.status_code == 200
    assert len(r.json()) == 1
    # Eine fachfremde Lehrkraft sieht die Kurzform, nicht den vollen Nachnamen.
    row = r.json()[0]
    assert row["nachname"] == "A."
    assert row["vorname"] == "X"
    assert row["display_name"] == "X A."


# ---------------------------------------------------------------------------
# AK-code (Abschlussklasse) grade-bump matching via preview/apply
# ---------------------------------------------------------------------------

def _preview(client, admin_token, csv: str):
    return client.post(
        "/api/students/preview",
        files=[_csv_file(csv)],
        headers={"Authorization": f"Bearer {admin_token}"},
    )


def _apply(client, admin_token, selected_keys, csv_data):
    return client.post(
        "/api/students/apply",
        json={"selected_keys": selected_keys, "csv_data": csv_data},
        headers={"Authorization": f"Bearer {admin_token}"},
    )


def test_apply_sets_ak_code(client, admin_token, klass_5a, db):
    csv = "#,Nachname,Vorname,Klasse,Geschlecht\n1,Test,Person,5a,männlich\n"
    preview = _preview(client, admin_token, csv).json()
    row = preview["diff"][0]
    _apply(client, admin_token, [row["key"]], {row["key"]: row["csv_data"]})

    s = db.query(Student).filter(Student.vorname == "Person").one()
    assert s.ak_code is not None
    assert s.ak_code.startswith("AK")
    cls = db.query(Class).filter(Class.id == s.class_id).one()
    assert cls.ak_code == s.ak_code


def test_apply_recognizes_student_across_grade_bump(client, admin_token, klass_5a, db, monkeypatch):
    """A student promoted from 5a -> 6a in next year's import should be matched
    via AK-code (updated, not duplicated), even though their klasse label and
    grade changed — only the AK-code (graduation year) stays constant."""
    import api.schoolyear as schoolyear_mod
    from datetime import date as real_date

    class _FixedDate(real_date):
        _fixed = real_date(2025, 7, 1)  # school year 2024/2025, before Stichtag

        @classmethod
        def today(cls):
            return cls._fixed

    monkeypatch.setattr(schoolyear_mod, "date", _FixedDate)

    csv_year1 = "#,Nachname,Vorname,Klasse,Geschlecht\n1,Meier,Tom,5a,männlich\n"
    preview1 = _preview(client, admin_token, csv_year1).json()
    row1 = preview1["diff"][0]
    assert row1["action"] == "new"
    _apply(client, admin_token, [row1["key"]], {row1["key"]: row1["csv_data"]})
    assert db.query(Student).count() == 1

    # Next school year — after the 1. August Stichtag. No separate "6a" class is
    # seeded: the same class row (klass_5a) is expected to roll forward in place.
    _FixedDate._fixed = real_date(2025, 9, 1)

    csv_year2 = "#,Nachname,Vorname,Klasse,Geschlecht\n1,Meier,Tom,6a,männlich\n"
    preview2 = _preview(client, admin_token, csv_year2).json()
    row2 = preview2["diff"][0]
    assert row2["action"] == "update"
    assert "klasse" in row2["changed_fields"]
    _apply(client, admin_token, [row2["key"]], {row2["key"]: row2["csv_data"]})

    # Still exactly one student — matched, not duplicated
    assert db.query(Student).count() == 1
    s = db.query(Student).filter(Student.vorname == "Tom").one()
    assert s.klasse == "6a"
    assert s.class_id == klass_5a.id
    assert s.jahrgang == 6

    db.refresh(klass_5a)
    assert klass_5a.code == "6a"


def _apply_all(client, admin_token, preview):
    """Mirror the frontend: select every non-unchanged row, apply with its csv_data."""
    keys = [r["key"] for r in preview["diff"] if r["action"] != "unchanged"]
    csv_data = {r["key"]: r["csv_data"] for r in preview["diff"] if r["key"] in keys}
    return _apply(client, admin_token, keys, csv_data)


def test_apply_persists_realistic_csv(client, admin_token, klass_5a, db):
    """Semicolon-delimited export with extra columns — the full preview→apply
    round-trip creates the students, and nothing but name and class is kept."""
    csv = "#;Nachname;Vorname;Klasse;Geschlecht;Geburtsdatum;Förderschwerpunkt\n" \
          "1;Schäfer;Lea;5a;weiblich;03.09.2013;LRS\n" \
          "2;Wagner;Ben;5a;männlich;11.12.2013;\n"
    preview = _preview(client, admin_token, csv).json()
    assert preview["summary"]["new"] == 2
    resp = _apply_all(client, admin_token, preview)
    assert resp.status_code == 200
    assert resp.json()["applied"] == 2
    assert db.query(Student).count() == 2
    lea = db.query(Student).filter(Student.vorname == "Lea").one()
    assert lea.nachname == "S."
    assert lea.class_id == klass_5a.id
    assert not lea.extra_fields
    assert lea.geschlecht is None and lea.geburtsdatum is None and lea.nummer is None


def test_apply_two_students_sharing_name(client, admin_token, klass_5a, db):
    """Two distinct students with the same Vor+Nachname in one class must BOTH be
    created — the diff key (nachname|vorname|klasse) collides for them."""
    csv = "#,Nachname,Vorname,Klasse,Geschlecht\n" \
          "1,Yilmaz,Ali,5a,männlich\n" \
          "2,Yilmaz,Ali,5a,männlich\n"
    preview = _preview(client, admin_token, csv).json()
    resp = _apply_all(client, admin_token, preview)
    assert resp.status_code == 200
    assert db.query(Student).filter(Student.nachname == "Y.").count() == 2

    # Ein zweiter Import derselben Datei legt nichts doppelt an.
    again = _preview(client, admin_token, csv).json()
    assert [d["action"] for d in again["diff"]] == ["unchanged", "unchanged"]


def test_same_first_name_and_initial_get_longer_abbreviations(client, admin_token, klass_5a, db):
    csv = "Nachname,Vorname,Klasse\nMeier,Anna,5a\nMüller,Anna,5a\n"
    preview = _preview(client, admin_token, csv).json()
    assert [d["csv_data"]["nachname"] for d in preview["diff"]] == ["Me.", "Mü."]
    _apply_all(client, admin_token, preview)
    assert sorted(s.nachname for s in db.query(Student).all()) == ["Me.", "Mü."]
    again = _preview(client, admin_token, csv).json()
    assert [d["action"] for d in again["diff"]] == ["unchanged", "unchanged"]


@pytest.mark.parametrize("zeilen", ["Meier,Anna,5a\nMüller,Anna,5a\n", "Müller,Anna,5a\nMeier,Anna,5a\n"])
def test_second_child_with_same_initial_leaves_the_account_alone(client, admin_token, klass_5a, db, zeilen):
    """Nur »M.« ist gespeichert, naechstes Jahr stehen Meier und Müller in der Datei."""
    alt = Student(nachname="M.", vorname="Anna", klasse="5a", class_id=klass_5a.id, username="AK2033aaa")
    db.add(alt)
    db.flush()
    csv = "Nachname,Vorname,Klasse\n" + zeilen
    preview = _preview(client, admin_token, csv).json()
    assert all(d["hinweis"] for d in preview["diff"])
    _apply_all(client, admin_token, preview)
    db.refresh(alt)
    assert (alt.nachname, alt.username) == ("M.", "AK2033aaa")
    assert sorted(s.nachname for s in db.query(Student).all()) == ["M.", "Mü."]   # Reihenfolge egal
    again = _preview(client, admin_token, csv).json()
    assert [d["action"] for d in again["diff"]] == ["unchanged", "unchanged"]
    assert not any(d["hinweis"] for d in again["diff"])


def test_new_row_never_overwrites_an_existing_namesake(client, admin_token, klass_5a, db):
    db.add(Student(nachname="Y.", vorname="Ali", klasse="5a", class_id=klass_5a.id))
    db.flush()
    csv = "Nachname,Vorname,Klasse\nYilmaz,Ali,5a\nYilmaz,Ali,5a\n"
    preview = _preview(client, admin_token, csv).json()
    assert sorted(d["action"] for d in preview["diff"]) == ["new", "unchanged"]
    _apply_all(client, admin_token, preview)
    assert db.query(Student).count() == 2


def test_legacy_full_name_is_matched_and_shortened(client, admin_token, klass_5a, db):
    s = Student(nachname="Meier", vorname="Anna", klasse="5a", class_id=klass_5a.id)
    db.add(s)
    db.flush()
    preview = _preview(client, admin_token, "Nachname,Vorname,Klasse\nMeier,Anna,5a\n").json()
    row = preview["diff"][0]
    assert row["action"] == "update" and row["changed_fields"] == ["nachname"]
    assert not preview["absent"]
    _apply_all(client, admin_token, preview)
    db.refresh(s)
    assert s.nachname == "M."
    assert db.query(Student).count() == 1


# ---------------------------------------------------------------------------
# Alias / Nachteilsausgleich + username management
# ---------------------------------------------------------------------------

@pytest.fixture()
def student_5a(db, klass_5a) -> Student:
    s = Student(nachname="Meier", vorname="Anna Lena", klasse="5a",
                class_id=klass_5a.id, geschlecht="weiblich")
    db.add(s)
    db.flush()
    return s


def _hdr(token):
    return {"Authorization": f"Bearer {token}"}


def test_update_profile_sets_alias_and_nta(client, admin_token, student_5a, db):
    r = client.patch(f"/api/students/{student_5a.id}/profile",
                     json={"alias": "Lena", "nta": [1, 3, 5, 3, 9]}, headers=_hdr(admin_token))
    assert r.status_code == 200
    db.refresh(student_5a)
    assert student_5a.alias == "Lena"
    assert student_5a.nta == [1, 3, 5]  # deduped, sorted, out-of-range 9 dropped


def test_update_profile_empty_alias_clears(client, admin_token, student_5a, db):
    student_5a.alias = "X"
    db.flush()
    r = client.patch(f"/api/students/{student_5a.id}/profile",
                     json={"alias": "  ", "nta": []}, headers=_hdr(admin_token))
    assert r.status_code == 200
    db.refresh(student_5a)
    assert student_5a.alias is None


def test_update_profile_requires_class_editor(client, teacher_token, student_5a):
    """A teacher who is not this class's Klassenlehrer may not edit the profile."""
    r = client.patch(f"/api/students/{student_5a.id}/profile",
                     json={"alias": "Lena", "nta": []}, headers=_hdr(teacher_token))
    assert r.status_code == 403


def test_set_student_username(client, admin_token, student_5a, db):
    r = client.patch(f"/api/students/{student_5a.id}/username",
                     json={"username": "neu.name"}, headers=_hdr(admin_token))
    assert r.status_code == 200
    db.refresh(student_5a)
    assert student_5a.username == "neu.name"


def test_delete_student(client, admin_token, student_5a, db):
    sid = student_5a.id
    r = client.delete(f"/api/students/{sid}", headers=_hdr(admin_token))
    assert r.status_code == 204
    assert db.get(Student, sid) is None


def test_delete_student_requires_admin(client, teacher_token, student_5a, db):
    r = client.delete(f"/api/students/{student_5a.id}", headers=_hdr(teacher_token))
    assert r.status_code == 403
    assert db.get(Student, student_5a.id) is not None


def test_set_student_username_rejects_duplicate(client, admin_token, klass_5a, db):
    a = Student(nachname="A", vorname="A", klasse="5a", geschlecht="männlich", username="taken")
    b = Student(nachname="B", vorname="B", klasse="5a", geschlecht="männlich")
    db.add_all([a, b])
    db.flush()
    r = client.patch(f"/api/students/{b.id}/username",
                     json={"username": "taken"}, headers=_hdr(admin_token))
    assert r.status_code == 409


# ---------------------------------------------------------------------------
# CSV import: absent detection + scoped delete
# ---------------------------------------------------------------------------

def _apply_body(client, admin_token, body: dict):
    return client.post(
        "/api/students/apply",
        json=body,
        headers={"Authorization": f"Bearer {admin_token}"},
    )



def test_preview_roster_mode_returns_absent(client, admin_token, klass_5a, klass_6b, db):
    """`absent` lists active students in a class present in the file who are not
    themselves in the file. Scope is per-class: a student in a class that never
    appears in the file (6b here) must never show up as absent."""
    kept = _seed_student(db, "A", "X", "5a")
    absent = _seed_student(db, "B", "Y", "5a")
    other_class = _seed_student(db, "C", "Z", "6b")

    csv = "#,Nachname,Vorname,Klasse,Geschlecht\n1,A,X,5a,männlich\n"
    r = _preview(client, admin_token, csv)
    assert r.status_code == 200
    body = r.json()

    absent_ids = {row["id"] for row in body["absent"]}
    assert absent.id in absent_ids
    assert other_class.id not in absent_ids
    assert kept.id not in absent_ids

    row = next(x for x in body["absent"] if x["id"] == absent.id)
    assert row["nachname"] == "B"
    assert row["vorname"] == "Y"
    assert row["klasse"] == "5a"


def test_apply_roster_delete_ids(client, admin_token, klass_5a, klass_6b, db):
    """/apply in roster mode with delete_ids deletes exactly those students —
    everyone else (including other classes) is untouched."""
    kept = _seed_student(db, "A", "X", "5a")
    absent = _seed_student(db, "B", "Y", "5a")
    other_class = _seed_student(db, "C", "Z", "6b")

    r = _apply_body(client, admin_token, {
        "selected_keys": [],
        "csv_data": {},
        "delete_ids": [absent.id],
    })
    assert r.status_code == 200
    body = r.json()
    assert body["deleted"] == 1

    assert db.get(Student, absent.id) is None
    assert db.get(Student, kept.id) is not None
    assert db.get(Student, other_class.id) is not None


def test_preview_requires_admin(client, teacher_token, klass_5a):
    r = _preview(client, teacher_token, "Nachname,Vorname,Klasse\nMeier,Anna,5a\n")
    assert r.status_code == 403


# ---------------------------------------------------------------------------
# Benutzernamen: Abschlussklasse + zwei Buchstaben
# ---------------------------------------------------------------------------

def test_generated_username_is_ak_code_plus_two_letters(client, admin_token, db):
    s = _seed_student(db, "S.", "Kim", "5b")
    s.ak_code = "AK2032b"
    db.flush()
    r = client.post("/api/students/generate-credentials",
                    headers={"Authorization": f"Bearer {admin_token}"})
    name = r.json()["rows"][0]["username"]
    assert name.startswith("AK2032b") and len(name) == len("AK2032b") + 2
    # Kinder tippen klein: die Anmeldung nimmt das an.
    login = client.post("/api/auth/login", json={
        "username": name.lower(), "password": r.json()["rows"][0]["password"]})
    assert login.status_code == 200


def test_encrypt_seed_passwords_migration(client, admin_token, db):
    """The production backfill encrypts seed-based passwords and drops the seed;
    a drifted row (hash != seed) is left intact for later healing."""
    from api.routers.students import encrypt_seed_passwords
    from api.pw_crypto import decrypt
    from api.password_gen import generate_password
    from api.auth import hash_password

    good = _seed_student(db, "Alt", "Anna", "3a", "weiblich")
    good.password_seed = 4711
    good.password_hash = hash_password(generate_password(4711))
    drift = _seed_student(db, "Drift", "Ben", "3a")
    drift.password_seed = 1234
    drift.password_hash = hash_password("etwas-anderes")
    db.flush()

    assert encrypt_seed_passwords(db) == 1
    db.flush()
    db.refresh(good); db.refresh(drift)
    assert good.password_seed is None
    assert decrypt(good.password_enc) == generate_password(4711)
    assert drift.password_seed == 1234 and drift.password_enc is None
    # Idempotent: a second run migrates nothing more.
    assert encrypt_seed_passwords(db) == 0


# ---------------------------------------------------------------------------
# Zugangsdaten: wer Klarpasswoerter ausgeben darf, und dass es protokolliert wird
# ---------------------------------------------------------------------------

class TestZugangsdatenAusgabe:
    """Klarpasswoerter gehen an genau zwei: den Admin und die Klassenleitung
    dieser einen Klasse. Das delegierbare Recht »Schülerdaten« reicht nicht —
    es traegt Import und Verwaltung, nicht den Griff auf die Passwoerter der
    ganzen Schule."""

    @pytest.fixture()
    def klassenlehrer(self, db, klass):
        """Klassenleitung *mit* eingerichtetem zweitem Faktor — ohne ihn ist der
        Export gesperrt, das prueft test_2fa.py eigens."""
        from api.auth import hash_password
        t = Teacher(first_name="Kim", last_name="Klassen", active=True, role="teacher",
                    klasse_id=klass.id, password_hash=hash_password("x"),
                    totp_secret="JBSWY3DPEHPK3PXP", totp_confirmed=True)
        db.add(t)
        db.flush()
        return t

    def _head(self, t):
        from api.auth import create_access_token
        return {"Authorization": f"Bearer {create_access_token({'sub': str(t.id), 'type': 'teacher'})}"}

    @pytest.fixture()
    def klassen(self, db, klass):
        from api.models import Class
        andere = Class(code="6b", display_name="Klasse 6b")
        db.add(andere)
        db.flush()
        # Der Export listet nur Konten mit Benutzernamen.
        a = _seed_student(db, "Aal", "Anna", klass.code)
        b = _seed_student(db, "Bär", "Ben", "6b")
        a.username, b.username = "a.aal10", "b.baer11"
        db.flush()
        return klass, andere

    def test_admin_bekommt_die_ganze_schule(self, client, admin_token, klassen):
        r = client.get("/api/students/credentials/download", headers=auth(admin_token))
        assert r.status_code == 200
        assert "5a" in r.text and "6b" in r.text

    def test_klassenleitung_bekommt_nur_die_eigene_klasse(self, client, db, klassenlehrer, klassen):
        client.cookies.clear()
        r = client.get("/api/students/credentials/download", headers=self._head(klassenlehrer))
        assert r.status_code == 200
        assert "Aal" in r.text
        assert "Bär" not in r.text          # 6b bleibt draussen, auch ohne Filter

    def test_klassenleitung_kommt_nicht_an_eine_fremde_klasse(self, client, db, klassenlehrer, klassen):
        client.cookies.clear()
        r = client.get("/api/students/credentials/download?klasse=6b",
                       headers=self._head(klassenlehrer))
        assert r.status_code == 403

    def test_lehrkraft_ohne_klassenleitung_bekommt_nichts(self, client, teacher_token, klassen):
        r = client.get("/api/students/credentials/download", headers=auth(teacher_token))
        assert r.status_code == 403

    def test_das_recht_schuelerdaten_allein_reicht_nicht(self, client, db, teacher, teacher_token, klassen):
        from api.models import AdminFeatureGrant
        db.add(AdminFeatureGrant(feature_slug="students", teacher_id=teacher.id))
        db.flush()
        # Import darf sie weiterhin …
        csv = "Nachname,Vorname,Klasse\nAal,Anna,5a\n"
        assert _preview(client, teacher_token, csv).status_code == 200
        # … die Klarpasswoerter der Schule nicht.
        assert client.get("/api/students/credentials/download",
                          headers=auth(teacher_token)).status_code == 403

    def test_der_export_steht_hinterher_im_protokoll(self, client, db, admin_token, klassen):
        from api.models import AuditLog
        client.get("/api/students/credentials/download?klasse=5a", headers=auth(admin_token))
        zeile = db.query(AuditLog).order_by(AuditLog.id.desc()).first()
        assert zeile is not None
        assert zeile.action == "students.credentials.download"
        assert zeile.target == "5a"
        # Im Protokoll steht, *dass* und *wie viel* — nie ein Name oder Passwort.
        assert "Aal" not in (zeile.detail + zeile.target)

    def test_passwort_zuruecksetzen_nur_fuer_die_eigene_klasse(self, client, db, klassenlehrer, klassen):
        eigenes = db.query(Student).filter_by(klasse="5a").first()
        fremdes = db.query(Student).filter_by(klasse="6b").first()
        client.cookies.clear()
        kopf = self._head(klassenlehrer)
        assert client.post(f"/api/students/{eigenes.id}/reset-password", headers=kopf).status_code == 200
        assert client.post(f"/api/students/{fremdes.id}/reset-password", headers=kopf).status_code == 403
