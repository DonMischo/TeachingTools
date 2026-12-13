"""Bestiarium, Duelle gegeneinander: Liste, Paarung nach Stufe, Frist zum Beitreten, Aufstellung, Züge, Ende."""
from datetime import datetime, timedelta, timezone

import pytest

from api.routers import bestiarium as B

from .conftest import auth
from .test_bestiarium_welt import _gast, _sitzung, _url


@pytest.fixture
def uhr(monkeypatch):
    """Die Serverzeit von Hand: uhr(30) stellt sie 30 Sekunden vor."""
    jetzt = [datetime(2026, 12, 13, 10, 0, tzinfo=timezone.utc)]
    monkeypatch.setattr(B, "_jetzt", lambda: jetzt[0])

    def vor(s: float):
        jetzt[0] += timedelta(seconds=s)
    return vor


def _duell(client, code, wer):
    return client.get(_url(code, "welt"), headers=wer).json()["duell"]


def _paar(client, teacher_token, uhr):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    client.post(_url(code, "duell/liste"), json={"stufe": 2}, headers=mia)
    client.post(_url(code, "duell/liste"), json={"stufe": 2}, headers=ben)
    return code, mia, ben, _duell(client, code, mia)["partie"]["id"]


def test_gleiche_stufe_wird_sofort_gepaart(client, teacher_token, uhr):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    erst = client.post(_url(code, "duell/liste"), json={"stufe": 2}, headers=mia).json()
    assert [x["name"] for x in erst["liste"]] == ["Mia"] and erst["liste"][0]["meins"] and erst["partie"] is None
    zweit = client.post(_url(code, "duell/liste"), json={"stufe": 3}, headers=ben).json()
    assert zweit["liste"] == []
    p = zweit["partie"]
    assert p["status"] == "angefragt" and p["gegner"]["name"] == "Mia" and p["seite"] == 1 and p["rest"] == B.DUELL_FRIST_S
    # beide sehen dieselbe Paarung, von ihrer Seite aus
    pm = _duell(client, code, mia)["partie"]
    assert pm["id"] == p["id"] and pm["seite"] == 0 and pm["gegner"] == {"name": "Ben", "stufe": 3, "da": False}
    # mit offenem Duell nicht noch einmal auf die Liste
    assert client.post(_url(code, "duell/liste"), json={"stufe": 2}, headers=mia).status_code == 409


def test_ferne_stufen_warten_bis_die_spanne_reicht(client, teacher_token, uhr):
    code = _sitzung(client, teacher_token)
    mia, ben, ali = (_gast(client, teacher_token, code, n) for n in ("Mia", "Ben", "Ali"))
    client.post(_url(code, "duell/liste"), json={"stufe": 1}, headers=mia)
    client.post(_url(code, "duell/liste"), json={"stufe": 4}, headers=ben)
    assert _duell(client, code, mia)["partie"] is None
    uhr(B.WARTEN_JE_STUFE_S)                # Spanne 2: noch zu weit
    assert _duell(client, code, mia)["partie"] is None
    client.post(_url(code, "duell/liste"), json={"stufe": 4}, headers=ali)
    # Ali (4) passt zu Ben (4); Mia (1) wartet weiter
    assert _duell(client, code, ali)["partie"]["gegner"]["name"] == "Ben"
    assert [x["name"] for x in _duell(client, code, mia)["liste"]] == ["Mia"]
    uhr(B.WARTEN_JE_STUFE_S)                # Spanne 3: Mia (1) und Udo (4) passen jetzt
    udo = _gast(client, teacher_token, code, "Udo")
    client.post(_url(code, "duell/liste"), json={"stufe": 4}, headers=udo)
    assert _duell(client, code, mia)["partie"]["gegner"]["name"] == "Udo"
    return
    assert _duell(client, code, ali)["partie"]["gegner"]["name"] == "Ben"
    assert [x["name"] for x in _duell(client, code, mia)["liste"]] == ["Mia"]


def test_direkt_fordern(client, teacher_token, uhr):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    wid = client.post(_url(code, "duell/liste"), json={"stufe": 5}, headers=mia).json()["liste"][0]["id"]
    assert client.post(_url(code, f"duell/fordern/{wid}"), json={"stufe": 5}, headers=mia).status_code == 400
    p = client.post(_url(code, f"duell/fordern/{wid}"), json={"stufe": 1}, headers=ben).json()
    assert p["gegner"]["name"] == "Mia" and p["seite"] == 0
    assert _duell(client, code, mia)["liste"] == []
    assert client.post(_url(code, f"duell/fordern/{wid}"), json={"stufe": 1}, headers=ben).status_code == 404


def test_frist_verpasst_wer_da_war_kommt_zurueck(client, teacher_token, uhr):
    code, mia, ben, pid = _paar(client, teacher_token, uhr)
    assert client.post(_url(code, f"duell/{pid}/beitreten"), json={"groesse": 12}, headers=mia).json()["status"] == "angefragt"
    uhr(B.DUELL_FRIST_S + 1)
    d = _duell(client, code, ben)
    assert d["partie"] is None and [x["name"] for x in d["liste"]] == ["Mia"]
    assert client.post(_url(code, f"duell/{pid}/beitreten"), json={"groesse": 12}, headers=ben).status_code == 409


def test_ablehnen(client, teacher_token, uhr):
    code, mia, ben, pid = _paar(client, teacher_token, uhr)
    assert client.post(_url(code, f"duell/{pid}/ablehnen"), headers=ben).json()["status"] == "abgelehnt"
    assert [x["name"] for x in _duell(client, code, ben)["liste"]] == ["Mia"]


def test_beitreten_aufstellung_zuege_und_aufgeben(client, teacher_token, uhr):
    code, mia, ben, pid = _paar(client, teacher_token, uhr)
    client.post(_url(code, f"duell/{pid}/beitreten"), json={"groesse": 18}, headers=mia)
    uhr(100)                                # Ben kommt spät, aber in der Frist
    p = client.post(_url(code, f"duell/{pid}/beitreten"), json={"groesse": 12}, headers=ben).json()
    assert p["status"] == "aufstellung" and p["groesse"] == 12 and p["saat"] and p["decks"] is None
    karten = [f"k{i}" for i in range(12)]
    assert client.post(_url(code, f"duell/{pid}/deck"), json={"karten": karten[:11]}, headers=mia).status_code == 422
    assert client.post(_url(code, f"duell/{pid}/deck"), json={"karten": karten, "studiert": ["k1", "fremd"]}, headers=mia).json()["status"] == "aufstellung"
    p = client.post(_url(code, f"duell/{pid}/deck"), json={"karten": [f"b{i}" for i in range(12)]}, headers=ben).json()
    assert p["status"] == "laeuft" and p["decks"][0] == {"karten": karten, "studiert": ["k1"]} and p["decks"][1]["karten"][0] == "b0"
    # Züge: nur in der richtigen Reihenfolge
    assert client.post(_url(code, f"duell/{pid}/zug"), json={"nr": 0, "art": "legen", "karte": "k1", "ort": 2}, headers=mia).json() == {"nr": 1}
    assert client.post(_url(code, f"duell/{pid}/zug"), json={"nr": 0, "art": "passen"}, headers=ben).status_code == 409
    assert client.post(_url(code, f"duell/{pid}/zug"), json={"nr": 1, "art": "legen", "ort": 1}, headers=ben).status_code == 422
    client.post(_url(code, f"duell/{pid}/zug"), json={"nr": 1, "art": "legen", "karte": "b3", "ort": 0, "kniff": {"von": 1, "i": 0, "nach": 2}}, headers=ben)
    voll = client.get(_url(code, f"duell/{pid}"), headers=mia).json()
    assert voll["zuege"] == [{"von": 0, "art": "legen", "karte": "k1", "ort": 2},
                             {"von": 1, "art": "legen", "karte": "b3", "ort": 0, "kniff": {"von": 1, "i": 0, "nach": 2}}]
    client.post(_url(code, f"duell/{pid}/zug"), json={"nr": 2, "art": "aufgeben"}, headers=mia)
    ende = client.get(_url(code, f"duell/{pid}"), headers=ben).json()
    assert ende["status"] == "beendet" and ende["ergebnis"] == "sieg1"
    # danach dürfen beide wieder auf die Liste
    assert client.post(_url(code, "duell/liste"), json={"stufe": 2}, headers=mia).status_code == 200


def test_ende_und_gegner_weg(client, teacher_token, uhr):
    code, mia, ben, pid = _paar(client, teacher_token, uhr)
    for wer in (mia, ben):
        client.post(_url(code, f"duell/{pid}/beitreten"), json={"groesse": 12}, headers=wer)
    for i, wer in enumerate((mia, ben)):
        client.post(_url(code, f"duell/{pid}/deck"), json={"karten": [f"{i}k{j}" for j in range(12)]}, headers=wer)
    assert client.post(_url(code, f"duell/{pid}/weg"), headers=mia).status_code == 409
    uhr(B.WEG_S - 5)
    client.get(_url(code, f"duell/{pid}"), headers=mia)
    uhr(10)                                 # Ben hat seit über WEG_S Sekunden nichts mehr abgefragt
    assert client.get(_url(code, f"duell/{pid}"), headers=mia).json()["gegner_weg"] is True
    assert client.get(_url(code, f"duell/{pid}"), headers=ben).json()["gegner_weg"] is False
    assert client.post(_url(code, f"duell/{pid}/weg"), headers=ben).status_code == 409
    # Ben fragte eben ab: jetzt ist er wieder da. Mia schließt das Duell regulär ab
    r = client.post(_url(code, f"duell/{pid}/ende"), json={"ergebnis": "remis"}, headers=mia).json()
    assert r == {"status": "beendet", "ergebnis": "remis"}
    assert client.post(_url(code, f"duell/{pid}/ende"), json={"ergebnis": "sieg0"}, headers=ben).json()["ergebnis"] == "remis"


def test_fremde_sehen_das_duell_nicht(client, teacher_token, uhr):
    code, mia, ben, pid = _paar(client, teacher_token, uhr)
    ali = _gast(client, teacher_token, code, "Ali")
    assert client.get(_url(code, f"duell/{pid}"), headers=ali).status_code == 404
    assert _duell(client, code, ali)["partie"] is None
