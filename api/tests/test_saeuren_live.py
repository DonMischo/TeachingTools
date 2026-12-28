"""»Das blinde Becken« live: Plätze, Pumpe, Abstimmung und was der Server ablehnt."""
import asyncio

import pytest

from api.main import app
from api.auth import create_guest_token
from api.routers import saeuren_live as sl
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


@pytest.fixture(autouse=True)
def leerer_raum(monkeypatch):
    sl._raeume.clear()
    monkeypatch.setattr(sl, "RATE_MAX", 1000)
    monkeypatch.setattr(sl, "DOSIS_PAUSE", 0.0)
    yield
    sl._raeume.clear()


def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "saeuren"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    return {
        "type": "websocket", "path": f"/api/saeuren/{code}/ws", "raw_path": f"/api/saeuren/{code}/ws".encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


def _gast(code: str, name: str) -> dict:
    return _scope(code, [], f"guest_token={create_guest_token(code, name)}".encode())


async def bis(ws, wo=lambda n: True, typ: str = "zustand", max_n: int = 60) -> dict:
    for _ in range(max_n):
        n = await ws.receive_json()
        if n.get("typ") == typ and wo(n):
            return n
    raise AssertionError(f"kein {typ}")


# ── Regeln ohne Verbindung ─────────────────────────────────────────────

class _Ws:
    """Steht nur für eine Verbindung in der Liste."""


def _raum(*spieler: str) -> sl.Raum:
    raum = sl.Raum()
    for k in ("l1", *spieler):
        raum.namen[k], raum.lehrkraft[k] = k.upper(), k == "l1"
        raum.verb.dazu(k, _Ws())
    assert sl.handeln(raum, "l1", {"typ": "start", "fall": "metall"}, 0.0)
    return raum


def test_nur_die_leitung_startet_und_nur_mit_kennung():
    raum = _raum("a", "b")
    assert not sl.handeln(raum, "a", {"typ": "start", "fall": "regen"}, 0.0)
    for schlecht in ("Ein ganzer Satz", "", "x" * 20, "zufall-1234567", None, 5, ["metall"]):
        assert not sl.handeln(raum, "l1", {"typ": "start", "fall": schlecht}, 0.0), schlecht
    assert raum.fall == "metall" and sorted(raum.reihe) == ["a", "b"]
    assert sl.handeln(raum, "l1", {"typ": "start", "fall": "zufall-4711"}, 0.0) and raum.runde == 2


def test_nur_wer_an_der_pumpe_steht_dosiert_und_dann_die_naechste_person():
    raum = _raum("a", "b", "c")
    erste, zweite = raum.reihe[0], raum.reihe[1]
    dosis = {"typ": "dosis", "stoff": "naoh", "liter": 5}
    assert not sl.handeln(raum, zweite, dosis, 1.0)
    assert not sl.handeln(raum, "l1", dosis, 1.0)
    for schlecht in ({"stoff": "wasser", "liter": 5}, {"stoff": "naoh", "liter": 500}, {"stoff": "naoh", "liter": True}, {"stoff": "naoh"}):
        assert not sl.handeln(raum, erste, {"typ": "dosis", **schlecht}, 1.0), schlecht
    assert sl.handeln(raum, erste, dosis, 1.0)
    assert raum.ereignisse == [{"art": "dosis", "stoff": "naoh", "liter": 5, "von": erste.upper()}]
    assert raum.pumpe == zweite


def test_zwischen_zwei_zugaben_liegt_eine_pause(monkeypatch):
    monkeypatch.setattr(sl, "DOSIS_PAUSE", 1.0)
    raum = _raum("a")
    dosis = {"typ": "dosis", "stoff": "hcl", "liter": 0.1}
    assert sl.handeln(raum, "a", dosis, 10.0)
    assert not sl.handeln(raum, "a", dosis, 10.5)
    assert sl.handeln(raum, "a", dosis, 11.0)


def test_erst_die_mehrheit_oeffnet_den_schieber_und_eine_zugabe_loescht_stimmen():
    raum = _raum("a", "b", "c", "d")
    ja = {"typ": "stimme", "ja": True}
    assert sl.handeln(raum, "a", ja, 0.0) and sl.handeln(raum, "b", ja, 0.0)
    assert raum.ereignisse == []  # zwei von vier sind keine Mehrheit
    sl.handeln(raum, raum.pumpe, {"typ": "dosis", "stoff": "naoh", "liter": 1}, 1.0)
    assert raum.stimmen == set()
    for k in ("a", "b", "c"):
        sl.handeln(raum, k, ja, 2.0)
    assert raum.ereignisse[-1] == {"art": "schieber"} and raum.stimmen == set()
    assert not sl.handeln(raum, "l1", ja, 2.0)  # die Leitung stimmt nicht mit ab


def test_ende_leert_das_becken():
    raum = _raum("a")
    sl.handeln(raum, "a", {"typ": "dosis", "stoff": "naoh", "liter": 1}, 1.0)
    assert sl.handeln(raum, "l1", {"typ": "ende"}, 2.0)
    assert raum.fall is None and raum.ereignisse == [] and raum.pumpe is None
    assert not sl.handeln(raum, "a", {"typ": "stimme", "ja": True}, 3.0)


# ── Live-Raum ──────────────────────────────────────────────────────────

def test_unbekannter_code(client):
    async def lauf():
        with pytest.raises(ConnectionError, match="4004"):
            async with connect_ws(app, _scope("ZZZZZZ", [])) as ws:
                await ws.receive_json()

    asyncio.run(lauf())


def test_runde_mit_zwei_gaesten(client, teacher_token, teacher):
    code = _code(client, teacher_token)

    async def lauf():
        kopf = bearer_headers(teacher.id, "teacher")
        async with connect_ws(app, _scope(code, kopf)) as lehr, connect_ws(app, _gast(code, "Anna")) as anna:
            z = await bis(lehr, lambda n: n["spieler"] == 1)
            assert z["leitung"] is True and z["fall"] is None
            await lehr.send_json({"typ": "start", "fall": "metall"})
            z = await bis(anna, lambda n: n["fall"] == "metall")
            assert z["platz"] == 0 and z["ichPumpe"] is True and z["leitung"] is False

            async with connect_ws(app, _gast(code, "Ben")) as ben:
                zb = await bis(ben)
                assert zb["platz"] == 1 and zb["ichPumpe"] is False and zb["pumpe"] == "Anna"
                await anna.send_json({"typ": "dosis", "stoff": "naoh", "liter": 5})
                zb = await bis(ben, lambda n: n["ereignisse"])
                assert zb["ichPumpe"] is True and zb["ereignisse"][0]["von"] == "Anna"
                await bis(lehr, lambda n: n["pumpe"] == "Ben")

            # Ben ist weg: Die Pumpe geht an Anna zurück, sein Platz bleibt für ihn frei.
            z = await bis(anna, lambda n: n["spieler"] == 1 and n["ichPumpe"])
            assert z["plaetze"] == 2 and z["platz"] == 0

            await anna.send_json({"typ": "stimme", "ja": True})
            z = await bis(lehr, lambda n: n["ereignisse"] and n["ereignisse"][-1]["art"] == "schieber")
            assert z["stimmen"] == 0

    asyncio.run(lauf())
    assert sl._raeume == {}
