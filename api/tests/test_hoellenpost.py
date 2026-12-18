"""Höllenpost live (Teufel gegen Engel): reine Funktionen und der Live-Raum."""
import asyncio

import pytest

from api.main import app
from api.auth import create_guest_token
from api.routers import hoellenpost as hp
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws

TRICKS = ["gesicht", "kuerzen", "zeit"]
RETTUNGEN = ["nachfragen", "tonzeigen", "warten", "privat"]
REGELN = ["nachfragen", "tonzeigen", "anrufen", "warten", "privat", "entschuldigen", "fragenvorweiter"]


@pytest.fixture(autouse=True)
def leerer_raum(monkeypatch):
    hp._raeume.clear()
    monkeypatch.setattr(hp, "RATE_MAX", 1000)
    yield
    hp._raeume.clear()


# ── reine Funktionen ───────────────────────────────────────────────────

def test_ids_pruefen():
    assert hp.gueltige_id("kommst-du") and hp.gueltige_id("a1")
    for schlecht in ["", "Gross", "a b", "a_b", "x" * 33, None, 5, ["a"], "ä"]:
        assert not hp.gueltige_id(schlecht), schlecht
    assert hp.gueltige_id("x" * 32)


def test_optionen_zwei_bis_acht_eindeutig():
    assert hp.gueltige_optionen(["a", "b"]) == ["a", "b"]
    assert hp.gueltige_optionen(list("abcdefgh")) is not None
    assert hp.gueltige_optionen(["a"]) is None
    assert hp.gueltige_optionen(list("abcdefghi")) is None
    assert hp.gueltige_optionen(["a", "a"]) is None
    assert hp.gueltige_optionen(["a", "B"]) is None
    assert hp.gueltige_optionen("ab") is None
    assert hp.gueltige_optionen(None) is None


def test_neues_team_kleineres_bei_gleichstand_teufel():
    assert hp.neues_team({}) == "teufel"
    assert hp.neues_team({"a": "teufel"}) == "engel"
    assert hp.neues_team({"a": "teufel", "b": "engel"}) == "teufel"
    assert hp.neues_team({"a": "engel", "b": "engel", "c": "teufel"}) == "teufel"
    assert hp.neues_team({"a": "teufel", "b": "teufel", "c": "engel"}) == "engel"


def test_auszaehlen_meiste_stimmen_gleichstand_frueher_keine_erste():
    opt = ["a", "b", "c"]
    assert hp.auszaehlen(opt, {"x": "b", "y": "b", "z": "c"}) == ("b", {"a": 0, "b": 2, "c": 1})
    # Gleichstand: die frühere Option gewinnt, egal in welcher Reihenfolge die Stimmen kamen.
    assert hp.auszaehlen(opt, {"x": "c", "y": "b"})[0] == "b"
    assert hp.auszaehlen(opt, {"x": "c", "y": "a", "z": "b"})[0] == "a"
    # Keine Stimmen: die erste.
    assert hp.auszaehlen(opt, {}) == ("a", {"a": 0, "b": 0, "c": 0})
    # Fremde Kennungen zählen nicht.
    assert hp.auszaehlen(opt, {"x": "zzz", "y": "zzz", "z": "c"})[0] == "c"


def test_regelwahl_hoechstens_drei_verschiedene():
    opt = ["a", "b", "c", "d"]
    assert hp.regelwahl_pruefen(opt, ["a", "b", "c"]) == ["a", "b", "c"]
    assert hp.regelwahl_pruefen(opt, ["a", "a", "b"]) == ["a", "b"]
    assert hp.regelwahl_pruefen(opt, ["a", "a", "a", "a"]) == ["a"]
    assert hp.regelwahl_pruefen(opt, []) == []
    assert hp.regelwahl_pruefen(opt, ["a", "b", "c", "d"]) is None
    assert hp.regelwahl_pruefen(opt, ["a", "zzz"]) is None
    assert hp.regelwahl_pruefen(opt, "a") is None
    assert hp.regelwahl_pruefen(opt, [1]) is None


def test_regel_ergebnis_top_fuenf_gleichstand_in_optionsreihenfolge():
    opt = ["a", "b", "c", "d", "e", "f", "g"]
    stimmen = {"1": ["g", "f"], "2": ["g", "c"], "3": ["f", "a"], "4": ["zzz"]}
    r = hp.regel_ergebnis(opt, stimmen)
    assert [(x["id"], x["n"]) for x in r] == [("f", 2), ("g", 2), ("a", 1), ("c", 1), ("b", 0)]
    assert hp.regel_ergebnis(["a", "b"], {}) == [{"id": "a", "n": 0}, {"id": "b", "n": 0}]


# ── Live-Raum ──────────────────────────────────────────────────────────

def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "hoellenpost"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    return {
        "type": "websocket", "path": f"/api/hoellenpost/{code}/ws", "raw_path": f"/api/hoellenpost/{code}/ws".encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


def _gast(code: str, name: str) -> dict:
    return _scope(code, [], f"guest_token={create_guest_token(code, name)}".encode())


async def bis(ws, wo=lambda n: True, typ: str = "zustand", max_n: int = 40) -> dict:
    for _ in range(max_n):
        n = await ws.receive_json()
        if n.get("typ") == typ and wo(n):
            return n
    raise AssertionError(f"kein {typ}")


async def bis_pong(ws) -> list[dict]:
    await ws.send_json({"typ": "ping", "c": 1})
    gesehen = []
    for _ in range(40):
        n = await ws.receive_json()
        if n["typ"] == "pong":
            return gesehen
        gesehen.append(n)
    raise AssertionError("kein pong")


START = {"typ": "start", "fall": "kommst-du", "stoerungen": TRICKS, "rettungen": RETTUNGEN}


def test_unbekannter_code_und_ohne_anmeldung(client, teacher_token):
    async def lauf():
        with pytest.raises(ConnectionError, match="4004"):
            async with connect_ws(app, _scope("ZZZZZZ", [])) as ws:
                await ws.receive_json()

    asyncio.run(lauf())
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf2():
        with pytest.raises(ConnectionError, match="4001"):
            async with connect_ws(app, _scope(code, [])) as ws:
                await ws.receive_json()

    asyncio.run(lauf2())


def test_teams_start_braucht_beide_und_nicht_leitung_kann_nicht_starten(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            z = await bis(lk)
            assert z["rolle"] == "leitung" and z["phase"] == "lobby"
            async with connect_ws(app, _gast(code, "Bo")) as a:
                za = await bis(a)
                assert za["rolle"] == "teufel"
                # Nur ein Team besetzt: kein Start.
                await lk.send_json(START)
                f = await bis(lk, typ="fehler")
                assert f["grund"] == "zu_wenig"
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    zb = await bis(b)
                    assert zb["rolle"] == "engel"
                    # Ein Spieler kann nicht starten.
                    await a.send_json(START)
                    assert not [n for n in await bis_pong(a) if n["typ"] == "zustand" and n["phase"] != "lobby"]
                    zl = await bis(lk, lambda n: n["teams"] == {"teufel": 1, "engel": 1})
                    assert {(s["name"], s["team"]) for s in zl["spieler"]} == {("Bo", "teufel"), ("Ida", "engel")}
                    # Ungültige Kennungen: kein Start.
                    await lk.send_json({**START, "stoerungen": ["nur-einer"]})
                    assert (await bis(lk, typ="fehler"))["grund"] == "ungueltig"
                    await lk.send_json(START)
                    za = await bis(a, lambda n: n["phase"] == "stoeren")
                    assert za["fall"] == "kommst-du" and za["optionen"] == TRICKS

    asyncio.run(lauf())


def test_ganzer_fall_abstimmung_ergebnis_ohne_namen_und_laufende_zaehlung(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as t, connect_ws(app, _gast(code, "Ida")) as e:
                await bis(t)
                await bis(e)
                await lk.send_json(START)
                await bis(t, lambda n: n["phase"] == "stoeren")
                await bis(e, lambda n: n["phase"] == "stoeren")

                # Engel darf in »stoeren« nicht wählen; eine Kennung außerhalb der Optionen wird ignoriert.
                await e.send_json({"typ": "stimme", "wahl": "gesicht"})
                await t.send_json({"typ": "stimme", "wahl": "nicht-im-angebot"})
                assert not [n for n in await bis_pong(e) if n["typ"] == "zustand" and n.get("meineStimme")]
                assert not [n for n in await bis_pong(t) if n["typ"] == "zustand" and n.get("meineStimme")]

                await t.send_json({"typ": "stimme", "wahl": "kuerzen"})
                await t.send_json({"typ": "stimme", "wahl": "zeit"})  # wechseln
                zt = await bis(t, lambda n: n.get("meineStimme") == "zeit")
                assert zt["abgestimmt"] == {"n": 1, "von": 1}
                assert "spieler" not in zt and "zaehlung" not in zt
                ze = await bis(e, lambda n: n.get("abgestimmt", {}).get("n") == 1)
                assert "spieler" not in ze and "zaehlung" not in ze and ze["meineStimme"] is None
                zl = await bis(lk, lambda n: n.get("zaehlung", {}).get("zeit") == 1)
                assert zl["zaehlung"] == {"gesicht": 0, "kuerzen": 0, "zeit": 1}
                assert [(s["name"], s["gestimmt"]) for s in zl["spieler"]] == [("Bo", True), ("Ida", False)]
                assert "stimme" not in str(zl["spieler"])

                await lk.send_json({"typ": "weiter"})
                zt = await bis(t, lambda n: n["phase"] == "retten")
                assert zt["trick"] == "zeit" and zt["optionen"] == RETTUNGEN and zt["meineStimme"] is None
                # Jetzt darf nur der Engel wählen.
                await t.send_json({"typ": "stimme", "wahl": "warten"})
                assert not [n for n in await bis_pong(t) if n["typ"] == "zustand" and n.get("meineStimme")]
                await e.send_json({"typ": "stimme", "wahl": "warten"})
                await bis(e, lambda n: n.get("meineStimme") == "warten")
                await lk.send_json({"typ": "weiter"})
                ze = await bis(e, lambda n: n["phase"] == "ergebnis")
                assert ze["rettung"] == "warten" and ze["trick"] == "zeit"
                assert ze["verlauf"] == [{
                    "fall": "kommst-du", "trick": "zeit", "rettung": "warten",
                    "stimmenTrick": {"gesicht": 0, "kuerzen": 0, "zeit": 1},
                    "stimmenRettung": {"nachfragen": 0, "tonzeigen": 0, "warten": 1, "privat": 0},
                }]
                assert "spieler" not in ze

                # Neuer Fall von »ergebnis« aus; Verlauf wächst.
                await lk.send_json({**START, "fall": "referat"})
                await bis(t, lambda n: n["phase"] == "stoeren" and n["fall"] == "referat" and len(n["verlauf"]) == 1)

    asyncio.run(lauf())


def test_weiter_ohne_stimmen_nimmt_die_ersten(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as t, connect_ws(app, _gast(code, "Ida")) as e:
                await bis(t)
                await bis(e)
                await lk.send_json(START)
                await bis(t, lambda n: n["phase"] == "stoeren")
                await lk.send_json({"typ": "weiter"})
                await bis(t, lambda n: n["phase"] == "retten")
                await lk.send_json({"typ": "weiter"})
                z = await bis(t, lambda n: n["phase"] == "ergebnis")
                assert (z["trick"], z["rettung"]) == ("gesicht", "nachfragen")
                # Spieler·innen können nicht weiterschalten.
                await t.send_json({"typ": "weiter"})
                assert not [n for n in await bis_pong(t) if n["typ"] == "zustand" and n["phase"] != "ergebnis"]

    asyncio.run(lauf())


def test_tauschen_und_reconnect_behaelt_das_team(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    bo = _gast(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Ida")) as b:
                async with connect_ws(app, bo) as a:
                    assert (await bis(a))["rolle"] == "engel"  # Ida war zuerst da, also Teufel
                    assert (await bis(b))["rolle"] == "teufel"
                    await lk.send_json({"typ": "tauschen"})
                    assert (await bis(a, lambda n: n["rolle"] == "teufel"))["rolle"] == "teufel"
                    assert (await bis(b, lambda n: n["rolle"] == "engel"))["rolle"] == "engel"
                    await a.send_json({"typ": "tauschen"})  # Spieler dürfen nicht
                    assert not [n for n in await bis_pong(a) if n["typ"] == "zustand" and n["rolle"] != "teufel"]
                # Bo ist weg und kommt mit demselben Zugang zurück: gleiches Team, kein neuer Platz.
                async with connect_ws(app, bo) as a2:
                    z = await bis(a2)
                    assert z["rolle"] == "teufel"
                    assert z["teams"] == {"teufel": 1, "engel": 1}

    asyncio.run(lauf())


def test_regelabstimmung_bis_zum_plakat(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as t, connect_ws(app, _gast(code, "Ida")) as e:
                await bis(t)
                await bis(e)
                await lk.send_json({"typ": "regeln", "optionen": ["x"]})  # zu wenige: ignoriert
                await lk.send_json({"typ": "regeln", "optionen": REGELN})
                z = await bis(t, lambda n: n["phase"] == "regeln")
                assert z["regeln"]["optionen"] == REGELN and z["regeln"]["meine"] == []
                await t.send_json({"typ": "regelstimme", "wahl": ["warten", "privat", "anrufen", "tonzeigen"]})  # zu viele
                assert not [n for n in await bis_pong(t) if n["typ"] == "zustand" and n.get("regeln", {}).get("meine")]
                await t.send_json({"typ": "regelstimme", "wahl": ["warten", "privat", "anrufen"]})
                await e.send_json({"typ": "regelstimme", "wahl": ["warten", "nachfragen"]})
                zl = await bis(lk, lambda n: n.get("regeln", {}).get("gestimmt") == 2)
                assert zl["regeln"]["von"] == 2 and "ergebnis" not in zl["regeln"]
                await lk.send_json({"typ": "weiter"})
                zt = await bis(t, lambda n: n["phase"] == "plakat")
                erg = zt["regeln"]["ergebnis"]
                assert erg[0] == {"id": "warten", "n": 2}
                assert [x["id"] for x in erg][1:] == ["nachfragen", "anrufen", "privat", "tonzeigen"]
                assert len(erg) == 5

                # Neues Spiel: Lobby, Verlauf und Stimmen weg, Teams bleiben.
                await lk.send_json({"typ": "neu"})
                z = await bis(t, lambda n: n["phase"] == "lobby")
                assert z["verlauf"] == [] and "regeln" not in z and z["rolle"] == "teufel"

    asyncio.run(lauf())


def test_ratenbegrenzung(client, teacher, teacher_token, monkeypatch):
    monkeypatch.setattr(hp, "RATE_MAX", 5)
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _gast(code, "Bo")) as a:
            await bis(a)
            for _ in range(5):
                await a.send_json({"typ": "ping", "c": 0})
            for _ in range(5):
                assert (await a.receive_json())["typ"] == "pong"
            await a.send_json({"typ": "ping", "c": 1})  # sechste innerhalb einer Sekunde: ignoriert
            await asyncio.sleep(1.1)
            await a.send_json({"typ": "ping", "c": 2})
            n = await a.receive_json()
            assert n["typ"] == "pong" and n["c"] == 2

    asyncio.run(lauf())
