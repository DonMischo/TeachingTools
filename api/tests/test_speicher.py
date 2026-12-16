"""Spielstände je Konto (api/routers/speicher.py)."""
from datetime import date, datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from api.auth import create_access_token
from api.database import Base
from api.models import ModulStand, Student, Teacher
from api.module import MODULE
from api.retention import purge_old_modulstaende

SLUG = "probe-speicher"


@pytest.fixture(autouse=True)
def modul_mit_speicher(monkeypatch):
    monkeypatch.setitem(MODULE, SLUG, {"slug": SLUG, "speicher": {"maxKB": 1}})


def schueler(db, name: str) -> Student:
    s = Student(vorname=name, nachname="Probe", klasse="7a")
    db.add(s)
    db.flush()
    return s


def als(client, user) -> None:
    art = "teacher" if isinstance(user, Teacher) else "student"
    client.headers["Authorization"] = f"Bearer {create_access_token({'sub': str(user.id), 'type': art})}"


def speichere(client, daten, version, person, slug=SLUG):
    return client.put(f"/api/speicher/{slug}", json={"daten": daten, "version": version, "person": person})


def test_speichern_holen_und_veraltete_version(client, db):
    kind = schueler(db, "Kim")
    als(client, kind)
    p = f"s{kind.id}"
    leer = client.get(f"/api/speicher/{SLUG}").json()
    assert (leer["daten"], leer["version"], leer["person"]) == (None, 0, p)

    assert speichere(client, {"taler": 3}, 0, p).json() == {"version": 1}
    assert speichere(client, {"taler": 4}, 1, p).json() == {"version": 2}
    assert speichere(client, {"taler": 9}, 1, p).status_code == 409
    assert speichere(client, {"taler": 9}, 0, p).status_code == 409
    stand = client.get(f"/api/speicher/{SLUG}").json()
    assert (stand["daten"], stand["version"]) == ({"taler": 4}, 2)
    assert stand["aktualisiert_am"]


def test_jedes_konto_hat_seinen_stand(client, db, teacher):
    kim, alex = schueler(db, "Kim"), schueler(db, "Alex")
    als(client, kim)
    speichere(client, [1], 0, f"s{kim.id}")
    als(client, alex)
    assert client.get(f"/api/speicher/{SLUG}").json()["version"] == 0
    speichere(client, [2], 0, f"s{alex.id}")
    als(client, teacher)
    assert speichere(client, [3], 0, f"l{teacher.id}").status_code == 200
    als(client, kim)
    assert client.get(f"/api/speicher/{SLUG}").json()["daten"] == [1]


def test_stand_eines_anderen_kontos_wird_abgelehnt(client, db):
    kim, alex = schueler(db, "Kim"), schueler(db, "Alex")
    als(client, alex)
    assert speichere(client, {"taler": 1}, 0, f"s{kim.id}").status_code == 403
    assert db.query(ModulStand).count() == 0


def test_groessengrenze(client, db):
    kind = schueler(db, "Kim")
    als(client, kind)
    assert speichere(client, {"x": "a" * 1010}, 0, f"s{kind.id}").status_code == 200
    assert speichere(client, {"x": "ä" * 600}, 1, f"s{kind.id}").status_code == 413


def test_nur_module_mit_speicher_und_nur_mit_konto(client, db):
    assert client.get(f"/api/speicher/{SLUG}").status_code == 401
    kind = schueler(db, "Kim")
    als(client, kind)
    for slug in ("gibtsnicht", "abacus"):
        assert client.get(f"/api/speicher/{slug}").status_code == 404
        assert speichere(client, {}, 0, f"s{kind.id}", slug).status_code == 404


def test_mit_dem_konto_geht_auch_der_stand(tmp_path):
    """Die Datenbank räumt auf (ON DELETE CASCADE) — SQLite tut das nur mit eingeschalteten Fremdschlüsseln."""
    engine = create_engine(f"sqlite:///{tmp_path / 'fk.db'}")
    event.listen(engine, "connect", lambda con, _: con.execute("PRAGMA foreign_keys=ON"))
    Base.metadata.create_all(bind=engine)
    with sessionmaker(bind=engine)() as db:
        kim = Student(vorname="Kim", nachname="Probe", klasse="7a")
        lehrkraft = Teacher(first_name="Lou", last_name="Probe", active=True, password_hash="x", role="teacher")
        db.add_all([kim, lehrkraft])
        db.flush()
        db.add_all([ModulStand(slug="a", student_id=kim.id, daten={}),
                    ModulStand(slug="a", teacher_id=lehrkraft.id, daten={})])
        db.commit()
        db.delete(kim)
        db.commit()
        assert [z.teacher_id for z in db.query(ModulStand)] == [lehrkraft.id]
        db.delete(lehrkraft)
        db.commit()
        assert db.query(ModulStand).count() == 0
    engine.dispose()


def test_nach_zwoelf_monaten_ohne_aenderung_weg(db):
    kim, alex = schueler(db, "Kim"), schueler(db, "Alex")
    heute = date(2026, 9, 1)
    jetzt = datetime(2026, 9, 1, tzinfo=timezone.utc)
    db.add_all([
        ModulStand(slug="a", student_id=kim.id, daten={}, aktualisiert_am=jetzt - timedelta(days=366)),
        ModulStand(slug="a", student_id=alex.id, daten={}, aktualisiert_am=jetzt - timedelta(days=360)),
    ])
    db.flush()
    assert purge_old_modulstaende(db, today=heute) == 1
    assert [z.student_id for z in db.query(ModulStand)] == [alex.id]
