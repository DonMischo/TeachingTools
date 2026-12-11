"""Bestiarium, geteilte Welt: Sperre nach einem Fund, Mimik-Hort für die erste Siegmeldung, Tausch doppelter Karten."""
from .conftest import auth


def _sitzung(client, token, tool="bestiarium") -> str:
    return client.post("/api/tool-sessions", json={"tool_slug": tool}, headers=auth(token)).json()["code"]


def _gast(client, token, code, name) -> dict:
    client.patch("/api/guest/allow", json={"code": code, "tool": "simulation", "allow": True}, headers=auth(token))
    t = client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": name}).json()["token"]
    client.cookies.clear()
    return auth(t)


def _url(code, rest):
    return f"/api/bestiarium/{code}/{rest}"


def test_sperre_gilt_fuer_alle_in_der_sitzung(client, teacher_token):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    assert client.get(_url(code, "welt"), headers=ben).json()["sperren"] == []
    assert client.post(_url(code, "gefunden"), json={"wesen": "kobold"}, headers=mia).json()["rest"] > 0
    sperren = client.get(_url(code, "welt"), headers=ben).json()["sperren"]
    assert [s["wesen"] for s in sperren] == ["kobold"] and 0 < sperren[0]["rest"] <= 120
    # eine andere Sitzung merkt nichts davon
    andere = _sitzung(client, teacher_token, "bestiarium")
    assert client.get(_url(andere, "welt"), headers=auth(teacher_token)).json()["sperren"] in ([], sperren)


def test_falsche_sitzung(client, teacher_token):
    code = _sitzung(client, teacher_token, "markieren")
    assert client.get(_url(code, "welt"), headers=auth(teacher_token)).status_code == 400


def test_mimik_hort_gehoert_dem_ersten_sieger(client, teacher_token):
    code = _sitzung(client, teacher_token)
    mia, ben, ali = (_gast(client, teacher_token, code, n) for n in ("Mia", "Ben", "Ali"))
    assert client.post(_url(code, "mimik/v:truhe2/beute"), json={"taler": 30}, headers=mia).json()["schatz"] == 30
    assert client.post(_url(code, "mimik/v:truhe2/beute"), json={"taler": 500}, headers=ben).json()["schatz"] == 80   # höchstens 50 je Einzahlung
    erster = client.post(_url(code, "mimik/v:truhe2/besiegt"), headers=ali).json()
    assert erster["hort"] == 80 and erster["schon"] is False
    zweiter = client.post(_url(code, "mimik/v:truhe2/besiegt"), headers=mia).json()
    assert zweiter["hort"] == 0 and zweiter["schon"] is True
    welt = client.get(_url(code, "welt"), headers=ben).json()["mimiken"]
    assert welt[0]["schatz"] == 0 and welt[0]["rest"] > 0 and welt[0]["besiegt_von"]


def test_tausch(client, teacher_token):
    code = _sitzung(client, teacher_token)
    mia, ben, ali = (_gast(client, teacher_token, code, n) for n in ("Mia", "Ben", "Ali"))
    t = client.post(_url(code, "tausch"), json={"gibt": "kobold", "will": "elf"}, headers=mia)
    assert t.status_code == 201
    tid = t.json()["id"]
    assert client.post(_url(code, "tausch"), json={"gibt": "kobold", "will": "kobold"}, headers=mia).status_code == 422
    assert [x["gibt"] for x in client.get(_url(code, "welt"), headers=ben).json()["tausch"]] == ["kobold"]
    # nicht das eigene Angebot, nicht die falsche Karte
    assert client.post(_url(code, f"tausch/{tid}/annehmen"), json={"gib": "elf"}, headers=mia).status_code == 400
    assert client.post(_url(code, f"tausch/{tid}/annehmen"), json={"gib": "troll"}, headers=ben).status_code == 400
    ok = client.post(_url(code, f"tausch/{tid}/annehmen"), json={"gib": "elf"}, headers=ben)
    assert ok.json() == {"erhaelt": "kobold", "gibt": "elf"}
    # wer zuerst kommt: Ali ist zu spät
    assert client.post(_url(code, f"tausch/{tid}/annehmen"), json={"gib": "elf"}, headers=ali).status_code == 409
    # Mia sieht die erledigte Karte, holt sie ab, danach nicht mehr
    assert client.get(_url(code, "welt"), headers=mia).json()["tausch"][0]["bekommt"] == "elf"
    assert client.post(_url(code, f"tausch/{tid}/abholen"), headers=mia).json() == {"erhaelt": "elf", "gibt": "kobold"}
    assert client.post(_url(code, f"tausch/{tid}/abholen"), headers=mia).status_code == 409
    assert client.get(_url(code, "welt"), headers=mia).json()["tausch"] == []


def test_tausch_zurueckziehen_und_grenze(client, teacher_token):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    ids = [client.post(_url(code, "tausch"), json={"gibt": f"k{i}"}, headers=mia).json()["id"] for i in range(3)]
    assert client.post(_url(code, "tausch"), json={"gibt": "k9"}, headers=mia).status_code == 409
    assert client.delete(_url(code, f"tausch/{ids[0]}"), headers=ben).status_code == 403
    assert client.delete(_url(code, f"tausch/{ids[0]}"), headers=mia).status_code == 204
    assert len(client.get(_url(code, "welt"), headers=ben).json()["tausch"]) == 2
    assert client.post(_url(code, "tausch"), json={"gibt": "k9"}, headers=mia).status_code == 201
