"""Erfolge je Konto (api/routers/erfolge.py)."""
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from api.database import Base
from api.models import KontoErfolg, Student, Transaction
from api.tests.test_speicher import als, schueler


def melde(client, person, *erfolge):
    return client.put("/api/erfolge", json={"person": person, "erfolge": list(erfolge)})


def e(erfolg="erster", wert=1, slug="pse", **mehr):
    return {"slug": slug, "erfolg": erfolg, "wert": wert, **mehr}


def test_nur_hinzufuegen_hoechster_wert_fruehestes_datum(client, db):
    kind = schueler(db, "Kim")
    als(client, kind)
    p = f"s{kind.id}"
    assert client.get("/api/erfolge").json() == {"person": p, "erfolge": []}
    melde(client, p, e(wert=5, am="2026-03-01T10:00:00Z"))
    melde(client, p, e(wert=3, am="2026-05-01T10:00:00Z"), e("zweiter"))
    melde(client, p, e(wert=9, am="2026-02-01T10:00:00Z"))
    stand = {z["erfolg"]: z for z in client.get("/api/erfolge").json()["erfolge"]}
    assert set(stand) == {"erster", "zweiter"}
    assert stand["erster"]["wert"] == 9
    assert stand["erster"]["am"].startswith("2026-02-01")
    melde(client, p)  # nichts melden löscht nichts
    assert len(client.get("/api/erfolge").json()["erfolge"]) == 2


def test_zukunft_wird_auf_jetzt_gestutzt(client, db):
    kind = schueler(db, "Kim")
    als(client, kind)
    melde(client, f"s{kind.id}", e(am="2099-01-01T00:00:00Z"))
    assert client.get("/api/erfolge").json()["erfolge"][0]["am"] < "2099"


def test_konten_bleiben_getrennt_und_es_gibt_keine_punkte(client, db, teacher):
    kim, alex = schueler(db, "Kim"), schueler(db, "Alex")
    als(client, kim)
    melde(client, f"s{kim.id}", e())
    als(client, alex)
    assert client.get("/api/erfolge").json()["erfolge"] == []
    # der Browser meint noch das vorige Kind
    assert melde(client, f"s{kim.id}", e("fremd")).status_code == 403
    als(client, teacher)
    assert melde(client, f"l{teacher.id}", e()).status_code == 200
    assert db.query(KontoErfolg).count() == 2
    assert db.query(Transaction).count() == 0


def test_grenzen(client, db):
    assert client.get("/api/erfolge").status_code == 401
    kind = schueler(db, "Kim")
    als(client, kind)
    p = f"s{kind.id}"
    for schlecht in (e(wert=-1), e(slug="Nicht gut"), e("x" * 81), e(wert="viel")):
        assert melde(client, p, schlecht).status_code == 422
    assert melde(client, p, *[e(f"nr{i}") for i in range(2001)]).status_code == 422


def test_mit_dem_konto_gehen_auch_die_erfolge(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'fk.db'}")
    event.listen(engine, "connect", lambda con, _: con.execute("PRAGMA foreign_keys=ON"))
    Base.metadata.create_all(bind=engine)
    with sessionmaker(bind=engine)() as db:
        kim = Student(vorname="Kim", nachname="Probe", klasse="7a")
        db.add(kim)
        db.flush()
        db.add(KontoErfolg(slug="pse", erfolg="erster", student_id=kim.id))
        db.commit()
        db.delete(kim)
        db.commit()
        assert db.query(KontoErfolg).count() == 0
    engine.dispose()
