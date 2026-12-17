"""Aktivitäten als Pakete: Lader, Admin → Entfernen / Einrichten."""
import pytest
from sqlalchemy import inspect

from api import aktivitaeten as akt
from api.database import Base
from api.models import ModulEntfernt, ToolAvailability, ToolSession
from api.tests.conftest import auth

SLUG = "karteikarten"


def _ohne_cookie(client):
    client.cookies.clear()
    return client


def test_paket_ist_geladen_mit_seinen_tabellen():
    a = akt.AKTIVITAETEN[SLUG]
    assert a.tabellen == ["karteikarten_saetze"]
    assert a.router is not None and a.ref_modell is not None
    assert akt.REF_MODELLE[SLUG] is a.ref_modell


def test_jedes_paket_hat_ein_manifest():
    from api.module import MODULE
    for ordner in akt.ORDNER.iterdir():
        if (ordner / "__init__.py").exists():
            assert akt.slug_von(ordner.name) in MODULE


def test_tool_sessions_kennen_den_inhalt_des_pakets():
    from api.routers.tool_sessions import REF_TOOLS
    assert REF_TOOLS[SLUG] is akt.REF_MODELLE[SLUG]


def test_entfernte_slugs_liest_die_tabelle(db, engine):
    # der Lader liest über die Engine; die Testtabelle ist leer
    assert SLUG not in akt.entfernte_slugs()


def test_nur_admins_sehen_und_aendern(client, teacher_token):
    assert client.get("/api/admin/aktivitaeten", headers=auth(teacher_token)).status_code == 403
    r = client.post(f"/api/admin/aktivitaeten/{SLUG}/entfernen", json={"bestaetigung": SLUG}, headers=auth(teacher_token))
    assert r.status_code == 403


def test_liste_zeigt_tabellen_mit_zeilen(client, admin_token, teacher):
    from api.aktivitaeten.karteikarten.modelle import KarteikartenSatz
    liste = _ohne_cookie(client).get("/api/admin/aktivitaeten", headers=auth(admin_token)).json()
    eintrag = next(e for e in liste if e["slug"] == SLUG)
    assert eintrag["entfernt"] is False
    assert eintrag["tabellen"] == [{"name": "karteikarten_saetze", "zeilen": 0}]
    assert KarteikartenSatz.__tablename__ == "karteikarten_saetze"


@pytest.fixture()
def tabelle_danach_wieder(engine):
    """Entfernen löscht die Tabelle wirklich (DDL gilt über den Test hinaus): danach neu anlegen."""
    yield
    import api.aktivitaeten.karteikarten as paket
    akt.AKTIVITAETEN.setdefault(SLUG, akt.Aktivitaet(slug=SLUG, paket=akt.__name__ + ".karteikarten", router=paket.router,
                                                     ref_modell=paket.REF_MODELL, tabellen=["karteikarten_saetze"]))
    akt.REF_MODELLE.setdefault(SLUG, paket.REF_MODELL)
    Base.metadata.create_all(bind=engine, tables=[Base.metadata.tables["karteikarten_saetze"]])


def test_entfernen_verlangt_den_namen(client, admin_token):
    r = _ohne_cookie(client).post(f"/api/admin/aktivitaeten/{SLUG}/entfernen", json={"bestaetigung": "ja"}, headers=auth(admin_token))
    assert r.status_code == 422
    assert "karteikarten" in akt.AKTIVITAETEN


def test_entfernen_loescht_tabelle_sitzungen_und_merkt_den_slug(client, admin_token, teacher_token, db, engine, tabelle_danach_wieder):
    satz = _ohne_cookie(client).post("/api/karteikarten", headers=auth(teacher_token), json={
        "titel": "T", "fach": "", "geteilt": False, "inhalt": {"karten": [{"thema": "A", "fakten": ["x"]}]}}).json()
    _ohne_cookie(client).post("/api/tool-sessions", json={"tool_slug": SLUG, "ref_id": satz["id"]}, headers=auth(teacher_token))
    assert db.query(ToolSession).filter_by(tool_slug=SLUG).count() == 1

    r = _ohne_cookie(client).post(f"/api/admin/aktivitaeten/{SLUG}/entfernen", json={"bestaetigung": SLUG}, headers=auth(admin_token))
    assert r.status_code == 200, r.text
    assert r.json()["geloescht"] == {"karteikarten_saetze": 1} and r.json()["sitzungen"] == 1 and r.json()["neustart"] is True

    # erst die Zeilen prüfen: inspect(engine) holt die geteilte In-Memory-Verbindung und rollt sie zurück
    assert db.query(ToolSession).filter_by(tool_slug=SLUG).count() == 0
    assert db.get(ModulEntfernt, SLUG) is not None
    assert db.query(ToolAvailability).filter_by(tool_slug=SLUG, audience="alle", allowed=False).count() == 1
    assert SLUG not in akt.AKTIVITAETEN and SLUG not in akt.REF_MODELLE
    assert not inspect(engine).has_table("karteikarten_saetze")


def test_einrichten_nimmt_merker_und_sperre_zurueck(client, admin_token, db):
    db.add(ModulEntfernt(slug=SLUG))
    db.add(ToolAvailability(tool_slug=SLUG, capability="use", audience="alle", class_id=None, group_id=None, allowed=False))
    db.flush()
    r = _ohne_cookie(client).post(f"/api/admin/aktivitaeten/{SLUG}/einrichten", headers=auth(admin_token))
    assert r.status_code == 200 and r.json()["neustart"] is True
    assert db.get(ModulEntfernt, SLUG) is None
    assert db.query(ToolAvailability).filter_by(tool_slug=SLUG, audience="alle").count() == 0
    assert _ohne_cookie(client).post("/api/admin/aktivitaeten/gibtsnicht/einrichten", headers=auth(admin_token)).status_code == 404
