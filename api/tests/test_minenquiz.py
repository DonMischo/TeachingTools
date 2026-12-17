"""Minen-Quiz: Fragensätze der Bibliothek, Prüfung, Sitzung mit Satz und Zugang für Gäste."""
import pytest

from api.aktivitaeten.minenquiz.satz import SatzFehler, pruefe_inhalt
from api.tests.conftest import auth


def _inhalt(n: int = 2) -> dict:
    return {"fragen": [
        {"id": f"f{i}", "text": f"Wie viel ist {i} + {i}?", "richtig": [str(2 * i)], "falsch": ["0", "99"], "stufe": 1}
        for i in range(1, n + 1)
    ]}


def _body(**extra) -> dict:
    return {"titel": "Kopfrechnen", "fach": "Mathematik", "inhalt": _inhalt(), "geteilt": False, **extra}


def _ohne_cookie(client):
    client.cookies.clear()
    return client


# ── Prüfung ──────────────────────────────────────────────────────────────────

def test_fragen_werden_gestutzt_und_ids_vergeben():
    r = pruefe_inhalt({"fragen": [{"text": "  Wer   ist da? ", "richtig": [" Ich ", ""], "falsch": None, "stufe": 3, "extra": 1}]})
    assert r == {"fragen": [{"id": "f1", "text": "Wer ist da?", "richtig": ["Ich"], "falsch": [], "stufe": 3}]}


def test_fehlerliste_ist_vollstaendig():
    with pytest.raises(SatzFehler) as e:
        pruefe_inhalt({"fragen": [{"text": "", "richtig": ["x"]}, {"text": "A", "richtig": []},
                                  {"id": "b", "text": "B", "richtig": ["x"], "stufe": 7}, "kaputt"]})
    text = "; ".join(e.value.fehler)
    for teil in ("Frage 1: »text« fehlt", "Frage 2: mindestens eine richtige", "Frage 3: »stufe«", "Frage 4"):
        assert teil in text


@pytest.mark.parametrize("roh", [None, [], {}, {"fragen": []}, {"fragen": "x"}])
def test_leerer_inhalt_wird_abgelehnt(roh):
    with pytest.raises(SatzFehler):
        pruefe_inhalt(roh)


# ── Bibliothek ───────────────────────────────────────────────────────────────

def test_anlegen_lesen_aendern_loeschen(client, teacher_token):
    r = client.post("/api/minenquiz", json=_body(), headers=auth(teacher_token))
    assert r.status_code == 201, r.text
    satz = r.json()
    assert satz["eigen"] is True and satz["fragen"] == 2
    neu = client.put(f"/api/minenquiz/{satz['id']}", json=_body(titel="Plus", geteilt=True), headers=auth(teacher_token))
    assert neu.status_code == 200 and neu.json()["titel"] == "Plus" and neu.json()["geteilt"] is True
    assert client.delete(f"/api/minenquiz/{satz['id']}", headers=auth(teacher_token)).status_code == 204
    assert client.get(f"/api/minenquiz/{satz['id']}", headers=auth(teacher_token)).status_code == 404


def test_ungueltiger_satz_wird_abgelehnt(client, teacher_token):
    r = client.post("/api/minenquiz", json=_body(inhalt={"fragen": [{"text": "", "richtig": []}]}), headers=auth(teacher_token))
    assert r.status_code == 422 and len(r.json()["detail"]["fehler"]) == 2


# ── Sitzung und Spielansicht ─────────────────────────────────────────────────

def _sitzung(client, token, satz_id=None):
    body = {"tool_slug": "minenquiz", **({"ref_id": satz_id} if satz_id else {})}
    return client.post("/api/tool-sessions", json=body, headers=auth(token))


def test_sitzung_traegt_den_satz_und_geht_auch_ohne(client, teacher_token):
    satz = client.post("/api/minenquiz", json=_body(), headers=auth(teacher_token)).json()
    r = _sitzung(client, teacher_token, satz["id"])
    assert r.status_code == 201, r.text
    assert r.json()["ref_id"] == satz["id"] and r.json()["ref_title"] == "Kopfrechnen"
    assert _sitzung(client, teacher_token, 999999).status_code == 404
    # ältere Sitzungen tragen die Fragen in den Einstellungen und haben keinen Satz
    assert _sitzung(client, teacher_token).status_code == 201


def test_gast_bekommt_den_satz_erst_nach_freigabe(client, teacher_token):
    satz = client.post("/api/minenquiz", json=_body(), headers=auth(teacher_token)).json()
    code = _sitzung(client, teacher_token, satz["id"]).json()["code"]
    assert _ohne_cookie(client).get(f"/api/minenquiz/{code}/satz").status_code == 401
    assert client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": "Mia"}).status_code == 403
    client.patch("/api/guest/allow", json={"code": code, "tool": "simulation", "allow": True}, headers=auth(teacher_token))
    token = client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": "Mia"}).json()["token"]
    r = _ohne_cookie(client).get(f"/api/minenquiz/{code}/satz", headers=auth(token))
    assert r.status_code == 200 and len(r.json()["fragen"]) == 2 and r.json()["fragen"][0]["richtig"] == ["2"]


def test_geschlossen_fremd_und_geloescht(client, teacher_token):
    satz = client.post("/api/minenquiz", json=_body(), headers=auth(teacher_token)).json()
    code = _sitzung(client, teacher_token, satz["id"]).json()["code"]
    assert client.post(f"/api/play/sessions/{code}/close?tool=simulation", headers=auth(teacher_token)).status_code == 200
    assert client.get(f"/api/minenquiz/{code}/satz", headers=auth(teacher_token)).status_code == 403
    assert client.post(f"/api/play/sessions/{code}/reopen?tool=simulation", headers=auth(teacher_token)).status_code == 200
    assert client.get(f"/api/minenquiz/{code}/satz", headers=auth(teacher_token)).status_code == 200

    fremd = client.post("/api/tool-sessions", json={"tool_slug": "gleichungswaage"}, headers=auth(teacher_token)).json()["code"]
    assert client.get(f"/api/minenquiz/{fremd}/satz", headers=auth(teacher_token)).status_code == 400

    client.delete(f"/api/minenquiz/{satz['id']}", headers=auth(teacher_token))
    assert client.get(f"/api/minenquiz/{code}/satz", headers=auth(teacher_token)).status_code == 404
