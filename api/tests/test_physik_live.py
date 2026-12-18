"""Physiklabor live: Ketten in der Klasse teilen — reine Funktionen und der Live-Raum."""
import asyncio
import copy

import pytest

from api.main import app
from api.auth import create_guest_token
from api.routers import physik_live as pl
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws

KETTE = {
    "version": 2,
    "titel": "Meine geheime Kette!",
    "teile": [
        {"id": "t1", "art": "kugel", "pos": {"x": 0.1, "y": 0.5}, "winkel": 0, "werte": {"durchmesser": 0.05}},
        {"id": "t2", "art": "brett", "pos": {"x": 0.3, "y": 0.4}, "winkel": 0.2, "werte": {}},
        {"id": "t3", "art": "kugel", "pos": {"x": 0.5, "y": 0.4}, "winkel": 0, "werte": {}},
    ],
    "verbinder": [{"id": "v1", "art": "schraube", "a": {"teil": "t2", "punkt": {"x": 0, "y": 0}}, "b": {"teil": None, "punkt": {"x": 0.3, "y": 0.4}}, "werte": {}}],
}


@pytest.fixture(autouse=True)
def leerer_raum(monkeypatch):
    pl._raeume.clear()
    monkeypatch.setattr(pl, "RATE_MAX", 1000)
    monkeypatch.setattr(pl, "TEILEN_PAUSE", 0.0)
    yield
    pl._raeume.clear()


# ── reine Funktionen ───────────────────────────────────────────────────

def test_kette_ohne_titel_und_zusammensetzung():
    k = pl.kette_pruefen(KETTE)
    assert k is not None and "titel" not in k
    assert pl.zusammensetzung(k) == {"kugel": 2, "brett": 1}


def test_kette_ablehnen_was_text_oder_zu_gross_ist():
    schlecht = []
    for pfad, wert in [("freitext", "Das ist ein ganzer Satz mit Leerzeichen"), ("lang", "x" * 49), ("leer", ""), ("umlaut", "Käse")]:
        k = copy.deepcopy(KETTE)
        k["teile"][0]["werte"][pfad] = wert
        schlecht.append(k)
    k = copy.deepcopy(KETTE); k["teile"][0]["a b"] = 1; schlecht.append(k)  # Schlüssel mit Leerzeichen
    k = copy.deepcopy(KETTE); k["teile"] = []; schlecht.append(k)
    k = copy.deepcopy(KETTE); k["teile"] = k["teile"] * 30; schlecht.append(k)  # > 60 Teile
    k = copy.deepcopy(KETTE); k["version"] = 1; schlecht.append(k)
    k = copy.deepcopy(KETTE); k["teile"][0]["pos"]["x"] = float("nan"); schlecht.append(k)
    k = copy.deepcopy(KETTE); k["teile"][0]["pos"]["x"] = 1e12; schlecht.append(k)
    k = copy.deepcopy(KETTE); k["teile"][0]["werte"]["tief"] = [[[[[[[[[1]]]]]]]]]; schlecht.append(k)
    k = copy.deepcopy(KETTE); k["teile"][0] = "kugel"; schlecht.append(k)
    schlecht += [None, [], "x", 5, {}, {"version": 2}]
    for s in schlecht:
        assert pl.kette_pruefen(s) is None, s


# ── Live-Raum ──────────────────────────────────────────────────────────

def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "physik"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    return {
        "type": "websocket", "path": f"/api/physik/{code}/ws", "raw_path": f"/api/physik/{code}/ws".encode(),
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


def test_unbekannter_code_und_ohne_anmeldung(client, teacher_token):
    async def lauf():
        with pytest.raises(ConnectionError, match="4004"):
            async with connect_ws(app, _scope("ZZZZZZ", [])) as ws:
                await ws.receive_json()

    asyncio.run(lauf())


def test_teilen_holen_ersetzen_und_zurueck(client, teacher_token):
    code = _code(client, teacher_token)

    async def lauf():
        async with connect_ws(app, _gast(code, "Anna")) as anna, connect_ws(app, _gast(code, "Ben")) as ben:
            z = await bis(anna)
            assert z["ketten"] == [] and z["leitung"] is False

            await anna.send_json({"typ": "teilen", "kette": KETTE})
            za = await bis(anna, lambda n: n["ketten"])
            zb = await bis(ben, lambda n: n["ketten"])
            assert len(za["ketten"]) == 1 and za["ketten"][0]["meine"] is True
            e = zb["ketten"][0]
            assert e["meine"] is False and e["von"] == "Anna" and e["teile"] == 3 and e["arten"] == {"kugel": 2, "brett": 1}
            assert "key" not in e  # Schlüssel der anderen sieht niemand
            assert "kette" not in e  # die Kette selbst kommt erst auf Anfrage

            await ben.send_json({"typ": "holen", "id": e["id"]})
            k = await bis(ben, typ="kette")
            assert k["von"] == "Anna" and "titel" not in k["kette"] and len(k["kette"]["teile"]) == 3

            # Eine neue Kette ersetzt die alte derselben Person.
            kleiner = copy.deepcopy(KETTE); kleiner["teile"] = kleiner["teile"][:1]; kleiner["verbinder"] = []
            await anna.send_json({"typ": "teilen", "kette": kleiner})
            zb = await bis(ben, lambda n: n["ketten"] and n["ketten"][0]["teile"] == 1)
            assert len(zb["ketten"]) == 1

            await anna.send_json({"typ": "zurueck"})
            await bis(ben, lambda n: not n["ketten"])

    asyncio.run(lauf())


def test_ungueltige_kette_wird_abgelehnt_und_nichts_gespeichert(client, teacher_token):
    code = _code(client, teacher_token)

    async def lauf():
        async with connect_ws(app, _gast(code, "Anna")) as anna:
            await bis(anna)
            schlecht = copy.deepcopy(KETTE)
            schlecht["teile"][0]["werte"]["satz"] = "hallo welt, dies ist ein text"
            await anna.send_json({"typ": "teilen", "kette": schlecht})
            f = await bis(anna, typ="fehler")
            assert f["grund"] == "ungueltig"
            assert pl._raeume[code.upper()].ketten == {}

    asyncio.run(lauf())


def test_nur_die_leitung_entfernt_fremde_ketten(client, teacher_token, teacher):
    code = _code(client, teacher_token)

    async def lauf():
        kopf = bearer_headers(teacher.id, "teacher")
        async with connect_ws(app, _gast(code, "Anna")) as anna, connect_ws(app, _scope(code, kopf)) as lehr:
            await bis(anna)
            z = await bis(lehr)
            assert z["leitung"] is True
            await anna.send_json({"typ": "teilen", "kette": KETTE})
            za = await bis(anna, lambda n: n["ketten"])
            nr = za["ketten"][0]["id"]

            # Eine Mitschülerin darf nicht entfernen.
            async with connect_ws(app, _gast(code, "Ben")) as ben:
                await bis(ben)
                await ben.send_json({"typ": "entfernen", "id": nr})
                await ben.send_json({"typ": "ping", "c": 1})
                await bis(ben, typ="pong")
                assert len(pl._raeume[code.upper()].ketten) == 1

            await lehr.send_json({"typ": "entfernen", "id": nr})
            await bis(anna, lambda n: not n["ketten"])

    asyncio.run(lauf())


def test_teilen_hat_eine_pause(client, teacher_token, monkeypatch):
    monkeypatch.setattr(pl, "TEILEN_PAUSE", 60.0)
    code = _code(client, teacher_token)

    async def lauf():
        async with connect_ws(app, _gast(code, "Anna")) as anna:
            await bis(anna)
            await anna.send_json({"typ": "teilen", "kette": KETTE})
            await bis(anna, lambda n: n["ketten"])
            await anna.send_json({"typ": "teilen", "kette": KETTE})
            f = await bis(anna, typ="fehler")
            assert f["grund"] == "zu_schnell"

    asyncio.run(lauf())
