"""Karteikarten-Builder: Bibliothek (eigene/geteilte Sätze), Prüfung, Sitzung und Satz für Gäste."""
import pytest

from api.aktivitaeten.karteikarten.satz import SatzFehler, pruefe_inhalt
from api.models import Teacher
from api.auth import hash_password
from api.tests.conftest import auth


def _inhalt(n: int = 2) -> dict:
    return {"karten": [
        {"id": f"k{i}", "thema": "Vulkane", "titel": "Schildvulkan", "icon": "🌋", "fakten": ["Flach.", "Dünnflüssige Lava."]}
        for i in range(1, n + 1)
    ]}


def _ohne_cookie(client):
    """Der Testclient merkt sich das Login-Cookie; hier soll nur der Bearer-Token zählen."""
    client.cookies.clear()
    return client


def _body(**extra) -> dict:
    return {"titel": "Vulkane", "fach": "Geografie", "inhalt": _inhalt(), "geteilt": False, **extra}


@pytest.fixture()
def kollegin(db, client) -> str:
    t = Teacher(first_name="Berta", last_name="Beispiel", active=True, password_hash=hash_password("secret2"), role="teacher")
    db.add(t)
    db.flush()
    return client.post("/api/auth/login", json={"username": "Berta Beispiel", "password": "secret2"}).json()["access_token"]


# ── Prüfung ──────────────────────────────────────────────────────────────────

def test_inhalt_wird_gestutzt_und_ids_vergeben():
    r = pruefe_inhalt({"karten": [{"thema": "  A   B ", "fakten": [" x ", "", "y"], "icon": "🌋🌋🌋", "extra": 1}]})
    assert r == {"karten": [{"id": "k1", "thema": "A B", "titel": "", "icon": "🌋🌋", "fakten": ["x", "y"]}]}


def test_fehlerliste_ist_vollstaendig():
    with pytest.raises(SatzFehler) as e:
        pruefe_inhalt({"karten": [{"id": "a", "thema": "", "fakten": ["x"]}, {"id": "a", "thema": "T", "fakten": []}, "kaputt"]})
    text = "; ".join(e.value.fehler)
    for teil in ("Karte 1: 'thema' fehlt", "Karte 2: mindestens ein Fakt", "doppelt", "Karte 3"):
        assert teil in text


@pytest.mark.parametrize("roh", [None, [], {}, {"karten": []}, {"karten": "x"}])
def test_leerer_inhalt_wird_abgelehnt(roh):
    with pytest.raises(SatzFehler):
        pruefe_inhalt(roh)


def test_zu_viele_karten_und_fakten():
    with pytest.raises(SatzFehler) as e:
        pruefe_inhalt({"karten": [{"thema": "T", "fakten": [str(i) for i in range(9)]}] + [{"thema": "T", "fakten": ["x"]}] * 120})
    assert "Höchstens 120 Karten" in "; ".join(e.value.fehler)
    assert "höchstens 8 Fakten" in "; ".join(e.value.fehler)


# ── Bibliothek ───────────────────────────────────────────────────────────────

def test_anlegen_lesen_aendern_loeschen(client, teacher_token):
    r = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token))
    assert r.status_code == 201, r.text
    satz = r.json()
    assert satz["eigen"] is True and satz["karten"] == 2 and satz["geteilt"] is False

    assert client.get(f"/api/karteikarten/{satz['id']}", headers=auth(teacher_token)).json()["inhalt"] == satz["inhalt"]
    neu = client.put(f"/api/karteikarten/{satz['id']}", json=_body(titel="Erdbeben", geteilt=True), headers=auth(teacher_token))
    assert neu.status_code == 200 and neu.json()["titel"] == "Erdbeben" and neu.json()["geteilt"] is True
    assert client.delete(f"/api/karteikarten/{satz['id']}", headers=auth(teacher_token)).status_code == 204
    assert client.get(f"/api/karteikarten/{satz['id']}", headers=auth(teacher_token)).status_code == 404


def test_ungueltiger_satz_wird_mit_allen_fehlern_abgelehnt(client, teacher_token):
    r = client.post("/api/karteikarten", json=_body(inhalt={"karten": [{"thema": "", "fakten": []}]}), headers=auth(teacher_token))
    assert r.status_code == 422
    assert len(r.json()["detail"]["fehler"]) == 2


def test_privat_ist_fuer_andere_unsichtbar_geteilt_nur_lesbar(client, teacher_token, kollegin):
    # kollegin hat sich zuletzt angemeldet: ohne leeres Cookie handelten beide Aufrufe als Berta
    privat = _ohne_cookie(client).post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    geteilt = _ohne_cookie(client).post("/api/karteikarten", json=_body(titel="Offen", geteilt=True), headers=auth(teacher_token)).json()

    liste = _ohne_cookie(client).get("/api/karteikarten", headers=auth(kollegin)).json()
    assert [s["id"] for s in liste] == [geteilt["id"]]
    assert liste[0]["eigen"] is False and liste[0]["autor"] == "Anna Müller"

    assert _ohne_cookie(client).get(f"/api/karteikarten/{privat['id']}", headers=auth(kollegin)).status_code == 404
    assert _ohne_cookie(client).get(f"/api/karteikarten/{geteilt['id']}", headers=auth(kollegin)).status_code == 200
    # lesen ja, ändern oder löschen nein
    assert _ohne_cookie(client).put(f"/api/karteikarten/{geteilt['id']}", json=_body(), headers=auth(kollegin)).status_code == 403
    assert _ohne_cookie(client).delete(f"/api/karteikarten/{geteilt['id']}", headers=auth(kollegin)).status_code == 403


def test_ohne_anmeldung_keine_bibliothek(client):
    assert client.get("/api/karteikarten").status_code in (401, 403)


# ── Sitzung und Spielansicht ─────────────────────────────────────────────────

def _sitzung(client, token, satz_id):
    return client.post("/api/tool-sessions", json={"tool_slug": "karteikarten", "ref_id": satz_id}, headers=auth(token))


def test_sitzung_braucht_einen_satz(client, teacher_token):
    r = client.post("/api/tool-sessions", json={"tool_slug": "karteikarten"}, headers=auth(teacher_token))
    assert r.status_code == 422
    assert _sitzung(client, teacher_token, 999999).status_code == 404


def test_sitzung_traegt_den_titel_des_satzes(client, teacher_token):
    satz = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    r = _sitzung(client, teacher_token, satz["id"])
    assert r.status_code == 201, r.text
    assert r.json()["ref_id"] == satz["id"] and r.json()["ref_title"] == "Vulkane"


def test_satz_zur_sitzung_fuer_angemeldete(client, teacher_token):
    satz = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    code = _sitzung(client, teacher_token, satz["id"]).json()["code"]
    r = client.get(f"/api/karteikarten/{code}/satz", headers=auth(teacher_token))
    assert r.status_code == 200
    assert r.json()["titel"] == "Vulkane" and len(r.json()["karten"]) == 2


def test_gast_bekommt_den_satz_erst_nach_freigabe(client, teacher_token):
    satz = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    code = _sitzung(client, teacher_token, satz["id"]).json()["code"]
    # ohne Token und ohne Freigabe: kein Zugang
    assert _ohne_cookie(client).get(f"/api/karteikarten/{code}/satz").status_code == 401
    assert client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": "Mia"}).status_code == 403

    client.patch("/api/guest/allow", json={"code": code, "tool": "simulation", "allow": True}, headers=auth(teacher_token))
    token = client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": "Mia"}).json()["token"]
    r = _ohne_cookie(client).get(f"/api/karteikarten/{code}/satz", headers=auth(token))
    assert r.status_code == 200 and r.json()["karten"][0]["fakten"] == ["Flach.", "Dünnflüssige Lava."]


def test_gast_token_gilt_nur_fuer_die_eigene_sitzung(client, teacher_token):
    a = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    b = client.post("/api/karteikarten", json=_body(titel="Anderer"), headers=auth(teacher_token)).json()
    code_a = _sitzung(client, teacher_token, a["id"]).json()["code"]
    code_b = _sitzung(client, teacher_token, b["id"]).json()["code"]
    client.patch("/api/guest/allow", json={"code": code_a, "tool": "simulation", "allow": True}, headers=auth(teacher_token))
    token = client.post("/api/guest/join", json={"code": code_a, "tool": "simulation", "name": "Mia"}).json()["token"]
    assert _ohne_cookie(client).get(f"/api/karteikarten/{code_b}/satz", headers=auth(token)).status_code == 401


def test_geschlossene_sitzung_liefert_nichts(client, teacher_token):
    satz = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    code = _sitzung(client, teacher_token, satz["id"]).json()["code"]
    assert client.post(f"/api/play/sessions/{code}/close?tool=simulation", headers=auth(teacher_token)).status_code == 200
    assert client.get(f"/api/karteikarten/{code}/satz", headers=auth(teacher_token)).status_code == 403
    assert client.post(f"/api/play/sessions/{code}/reopen?tool=simulation", headers=auth(teacher_token)).status_code == 200
    assert client.get(f"/api/karteikarten/{code}/satz", headers=auth(teacher_token)).status_code == 200


def test_satz_einer_fremden_sitzung_wird_nicht_ausgeliefert(client, teacher_token):
    """Ein Code eines anderen Werkzeugs liefert keinen Kartensatz."""
    code = client.post("/api/tool-sessions", json={"tool_slug": "gleichungswaage"}, headers=auth(teacher_token)).json()["code"]
    assert client.get(f"/api/karteikarten/{code}/satz", headers=auth(teacher_token)).status_code == 400


def test_geloeschter_satz_laesst_die_sitzung_ohne_karten(client, teacher_token):
    satz = client.post("/api/karteikarten", json=_body(), headers=auth(teacher_token)).json()
    code = _sitzung(client, teacher_token, satz["id"]).json()["code"]
    client.delete(f"/api/karteikarten/{satz['id']}", headers=auth(teacher_token))
    assert client.get(f"/api/karteikarten/{code}/satz", headers=auth(teacher_token)).status_code == 404
