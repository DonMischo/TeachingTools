"""Zettelbombe: Bibliothek der Vorlagen und Satz der Sitzung (Live-Raum: test_zettelbombe.py)."""
from api.tests.conftest import auth


def _inhalt(n: int = 2) -> dict:
    return {"paare": [{"id": f"p{i}", "frage": f"Frage {i}?", "antwort": f"Antwort {i}"} for i in range(1, n + 1)]}


def _body(**extra) -> dict:
    return {"titel": "Zellbiologie", "fach": "Biologie", "inhalt": _inhalt(), "geteilt": False, **extra}


def _sitzung(client, token, satz_id=None):
    return client.post("/api/tool-sessions", json={"tool_slug": "zettelbombe", **({"ref_id": satz_id} if satz_id else {})},
                       headers=auth(token))


def test_anlegen_lesen_aendern_loeschen(client, teacher_token):
    r = client.post("/api/zettelbombe", json=_body(), headers=auth(teacher_token))
    assert r.status_code == 201, r.text
    satz = r.json()
    assert satz["paare"] == 2 and satz["eigen"] is True and satz["inhalt"]["paare"][0]["frage"] == "Frage 1?"
    neu = client.put(f"/api/zettelbombe/{satz['id']}", json=_body(titel="Neu", geteilt=True), headers=auth(teacher_token))
    assert neu.status_code == 200 and neu.json()["titel"] == "Neu" and neu.json()["geteilt"] is True
    assert client.delete(f"/api/zettelbombe/{satz['id']}", headers=auth(teacher_token)).status_code == 204
    assert client.get(f"/api/zettelbombe/{satz['id']}", headers=auth(teacher_token)).status_code == 404


def test_kaputte_vorlage_wird_mit_allen_fehlern_abgelehnt(client, teacher_token):
    r = client.post("/api/zettelbombe", json=_body(inhalt={"paare": [{"frage": "", "antwort": ""}]}), headers=auth(teacher_token))
    assert r.status_code == 422 and len(r.json()["detail"]["fehler"]) == 2


def test_template_wird_nicht_als_satz_id_gelesen(client, teacher_token):
    assert client.get("/api/zettelbombe/template", headers=auth(teacher_token)).status_code == 200


def test_sitzung_mit_und_ohne_satz_und_zugang_fuer_gaeste(client, teacher_token):
    satz = client.post("/api/zettelbombe", json=_body(), headers=auth(teacher_token)).json()
    r = _sitzung(client, teacher_token, satz["id"])
    assert r.status_code == 201, r.text
    assert r.json()["ref_id"] == satz["id"] and r.json()["ref_title"] == "Zellbiologie"
    assert _sitzung(client, teacher_token, 999999).status_code == 404
    assert _sitzung(client, teacher_token).status_code == 201  # ältere Sitzungen und der Aufruf aus Spielplänen

    code = r.json()["code"]
    client.cookies.clear()
    assert client.get(f"/api/zettelbombe/{code}/satz").status_code == 401
    client.patch("/api/guest/allow", json={"code": code, "tool": "simulation", "allow": True}, headers=auth(teacher_token))
    token = client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": "Mia"}).json()["token"]
    client.cookies.clear()
    g = client.get(f"/api/zettelbombe/{code}/satz", headers=auth(token))
    assert g.status_code == 200 and len(g.json()["paare"]) == 2
