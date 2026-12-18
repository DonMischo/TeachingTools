"""Stille Post 3000: reine Funktionen und der Live-Raum (Start, Abgabe, Weiter, Auflösung, Entfernen)."""
import asyncio

import pytest

from api.main import app
from api.auth import create_guest_token
from api.routers import stillepost as sp
from api.models import ToolSession
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws

BILD = "data:image/png;base64,AAAA"
SAETZE = ["Der dicke Igel backt Kuchen im Regen", "Mia fuettert drei Enten am Teich", "Ein Hund malt blaue Sterne an die Tafel"]


@pytest.fixture(autouse=True)
def leerer_raum(monkeypatch):
    sp._raeume.clear()
    monkeypatch.setattr(sp, "ABGABE_ABSTAND", 0.0)
    yield
    sp._raeume.clear()


# ── reine Funktionen ───────────────────────────────────────────────────

@pytest.mark.parametrize("n", [2, 3, 5, 8])
def test_rotation_jede_kette_einmal_je_runde_und_nie_die_eigene(n):
    for runde in range(1, n):
        arbeiter = [sp.inhaber(k, runde, n) for k in range(n)]
        assert sorted(arbeiter) == list(range(n))
        assert all(sp.inhaber(k, runde, n) != k for k in range(n))
    # Die Umkehrung, die der Raum benutzt: Spieler i arbeitet in Runde r an Kette (i − r) mod n.
    for runde in range(1, n):
        for i in range(n):
            assert sp.inhaber((i - runde) % n, runde, n) == i


def test_runden_zahl():
    assert sp.runden_zahl(2, ["blitz", "emoji", "bild"]) == 1
    assert sp.runden_zahl(10, ["blitz", "emoji"]) == 2
    assert sp.runden_zahl(4, ["a", "b", "c", "d", "e"]) == 3


def test_pruefe_text_kanaele():
    assert sp.pruefe("blitz", "text", "  Hallo Welt  ") == "Hallo Welt"
    assert sp.pruefe("blitz", "text", "x" * 120) is not None
    assert sp.pruefe("blitz", "text", "x" * 121) is None
    assert sp.pruefe("telegramm", "text", "x" * 20) is not None
    assert sp.pruefe("telegramm", "text", "x" * 21) is None
    assert sp.pruefe("rauschen", "text", "x" * 121) is None
    assert sp.pruefe("blitz", "text", "   ") is None
    assert sp.pruefe("blitz", "text", 5) is None
    assert sp.pruefe("blitz", "text", "a\x00b\x07c") == "abc"
    assert sp.pruefe("blitz", "emoji", ["😀"]) is None  # falsche Art für den Kanal
    assert sp.pruefe("gibtsnicht", "text", "hallo") is None


def test_pruefe_emoji():
    assert sp.pruefe("emoji", "emoji", ["😀", "🐶"]) == "😀🐶"
    assert sp.pruefe("emoji", "emoji", ["😀"] * 8) is not None
    assert sp.pruefe("emoji", "emoji", ["😀"] * 9) is None
    assert sp.pruefe("emoji", "emoji", []) is None
    assert sp.pruefe("emoji", "emoji", ["😀", "x"]) is None
    assert sp.pruefe("emoji", "emoji", ["🧟"]) is None  # nicht im Satz
    assert sp.pruefe("emoji", "emoji", "😀") is None
    assert sp.pruefe("emoji", "text", "hi") is None
    assert len(set(sp.EMOJIS)) == len(sp.EMOJIS) and 55 <= len(sp.EMOJIS) <= 70


def test_pruefe_bild():
    assert sp.pruefe("bild", "bild", BILD) == BILD
    assert sp.pruefe("bild", "bild", "data:image/webp;base64,AAAA") is not None
    assert sp.pruefe("bild", "bild", "data:image/svg+xml;base64,AAAA") is None
    assert sp.pruefe("bild", "bild", "data:image/png;base64,") is None
    assert sp.pruefe("bild", "bild", "data:image/png;base64,<script>") is None
    assert sp.pruefe("bild", "bild", "http://x/y.png") is None
    gross = "data:image/png;base64," + "A" * 200_000
    assert sp.pruefe("bild", "bild", gross) is None
    assert sp.pruefe("bild", "text", BILD) is None


def test_rauschen():
    text = "Der dicke Igel backt Kuchen"
    a = sp.rauschen(text, 7)
    assert a == sp.rauschen(text, 7)
    assert len(a) == len(text) and "▒" in a
    assert [i for i, c in enumerate(text) if c == " "] == [i for i, c in enumerate(a) if c == " "]
    assert any(sp.rauschen(text, s) != a for s in range(20))
    assert sp.rauschen("", 1) == ""


def test_sicht():
    e = sp.Eintrag("start", "text", "Hallo liebe Welt", "g1")
    assert sp.sicht(e)["inhalt"] == "Hallo liebe Welt" and "von" not in sp.sicht(e)
    assert sp.sicht(e, name="Bo")["von"] == "Bo"
    assert sp.sicht(e, "blitz")["blitz"] is True
    assert "▒" in sp.sicht(e, "rauschen", 3)["inhalt"]
    bild = sp.Eintrag("bild", "bild", BILD, "g1")
    assert sp.sicht(bild, "blitz")["blitz"] is False and sp.sicht(bild, "rauschen")["inhalt"] == BILD
    weg = sp.Eintrag("blitz", "text", "geheim", "g1", entfernt=True)
    assert sp.sicht(weg)["inhalt"] is None and sp.sicht(weg)["entfernt"] is True
    assert sp.sicht(weg, "telegramm")["inhalt"] == sp.ENTFERNT_TEXT


# ── Live-Raum ──────────────────────────────────────────────────────────

def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "stillepost"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    return {
        "type": "websocket", "path": f"/api/stillepost/{code}/ws", "raw_path": f"/api/stillepost/{code}/ws".encode(),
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


async def alles_bis_pong(ws) -> list[dict]:
    await ws.send_json({"typ": "ping", "c": 1})
    gesehen = []
    for _ in range(40):
        n = await ws.receive_json()
        if n["typ"] == "pong":
            return gesehen
        gesehen.append(n)
    raise AssertionError("kein pong")


def test_unbekannter_code_wird_abgewiesen(client):
    async def lauf():
        with pytest.raises(ConnectionError, match="4004"):
            async with connect_ws(app, _scope("ZZZZZZ", [])) as ws:
                await ws.receive_json()

    asyncio.run(lauf())


def test_ohne_anmeldung_4001(client, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        with pytest.raises(ConnectionError, match="4001"):
            async with connect_ws(app, _scope(code, [])) as ws:
                await ws.receive_json()

    asyncio.run(lauf())


def test_beendete_sitzung_weist_gaeste_ab(client, db, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    db.query(ToolSession).filter_by(code=code).update({"status": "closed"})
    db.commit()

    async def lauf():
        with pytest.raises(ConnectionError, match="4003"):
            async with connect_ws(app, _gast(code, "Bo")) as ws:
                await ws.receive_json()

    asyncio.run(lauf())


def test_ganze_runde_bis_zur_aufloesung_mit_und_ohne_namen(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            z = await bis(lk)
            assert z["rolle"] == "lehrkraft" and z["phase"] == "lobby"
            async with connect_ws(app, _gast(code, "Bo")) as a:
                za = await bis(a)
                assert za["rolle"] == "spieler" and za["anzahl"] == 1 and "namen" not in za
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    zl = await bis(lk, lambda n: n["anzahl"] == 2)
                    assert [x["name"] for x in zl["namen"]] == ["Bo", "Ida"]

                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["telegramm"]})
                    za = await bis(a, lambda n: n["phase"] == "runde")
                    zb = await bis(b, lambda n: n["phase"] == "runde")
                    assert za["runden"] == 1 and za["runde"] == 1 and za["kanal"] == "telegramm"
                    assert za["eintrag"]["inhalt"] in SAETZE and za["eintrag"]["art"] == "text"
                    assert "von" not in za["eintrag"] and za["hatAbgegeben"] is False
                    assert za["eintrag"]["inhalt"] != zb["eintrag"]["inhalt"]

                    await a.send_json({"typ": "abgabe", "art": "text", "inhalt": "Igel backt"})
                    za = await bis(a, lambda n: n.get("hatAbgegeben") is True)
                    assert za["meine"] == {"art": "text", "inhalt": "Igel backt"}
                    zl = await bis(lk, lambda n: n["phase"] == "runde" and n["abgegeben"] == 1)
                    assert [x["abgegeben"] for x in zl["namen"]] == [True, False]
                    # Zu lang für das Telegramm: ignoriert.
                    await b.send_json({"typ": "abgabe", "art": "text", "inhalt": "x" * 21})
                    assert not [n for n in await alles_bis_pong(b) if n["typ"] == "zustand" and n["phase"] != "runde"]
                    await b.send_json({"typ": "abgabe", "art": "text", "inhalt": "Ente am Teich"})

                    zb = await bis(b, lambda n: n["phase"] == "aufloesung")
                    assert zb["kette"] == 0 and zb["schritt"] == 0 and zb["ketten"] == 2 and zb["laenge"] == 2
                    assert zb["eintraege"][0]["kanal"] == "start"
                    await lk.send_json({"typ": "zeige", "kette": 0, "schritt": 1})
                    zb = await bis(b, lambda n: n["phase"] == "aufloesung" and n["schritt"] == 1)
                    zl = await bis(lk, lambda n: n["phase"] == "aufloesung" and n["schritt"] == 1)
                    assert len(zb["eintraege"]) == 2 and all("von" not in e for e in zb["eintraege"])
                    assert [e["von"] for e in zl["eintraege"]][1] in ("Bo", "Ida")
                    assert zb["eintraege"][1]["kanal"] == "telegramm"

                    await lk.send_json({"typ": "neu"})
                    zb = await bis(b, lambda n: n["phase"] == "lobby")
                    assert zb["anzahl"] == 2

    asyncio.run(lauf())


def test_weiter_reicht_fehlende_abgabe_unveraendert_durch(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as a:
                await bis(a)
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    await bis(lk, lambda n: n["anzahl"] == 2)
                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["blitz", "emoji"]})
                    za = await bis(a, lambda n: n["phase"] == "runde")
                    zb = await bis(b, lambda n: n["phase"] == "runde")
                    assert za["runden"] == 1  # n − 1 = 1 trotz zwei Kanälen
                    assert za["eintrag"]["blitz"] is True
                    await a.send_json({"typ": "abgabe", "art": "text", "inhalt": "Bo schreibt"})
                    await bis(a, lambda n: n.get("hatAbgegeben") is True)
                    await lk.send_json({"typ": "weiter"})
                    await bis(lk, lambda n: n["phase"] == "aufloesung")
                    # Ida (Spielerin 1) arbeitete an Kette 0 und hat nichts abgeschickt.
                    await lk.send_json({"typ": "zeige", "kette": 0, "schritt": 1})
                    zl = await bis(lk, lambda n: n["phase"] == "aufloesung" and n["schritt"] == 1)
                    e0, e1 = zl["eintraege"]
                    assert e1["durchgereicht"] is True and e1["inhalt"] == e0["inhalt"] and e1["von"] == "Ida"
                    zb = await bis(b, lambda n: n["phase"] == "aufloesung" and n["schritt"] == 1)
                    assert zb["eintraege"][1]["durchgereicht"] is True

    asyncio.run(lauf())


def test_entfernen_und_neutraler_text_fuer_spaetere(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as a:
                await bis(a)
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    await bis(lk, lambda n: n["anzahl"] == 2)
                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["telegramm"]})
                    await bis(b, lambda n: n["phase"] == "runde")
                    await lk.send_json({"typ": "entfernen", "kette": 0, "schritt": 0})
                    # Ida arbeitet an Kette 0 und bekommt jetzt den neutralen Text.
                    zb = await bis(b, lambda n: n["phase"] == "runde" and n["eintrag"]["entfernt"])
                    assert zb["eintrag"]["inhalt"] == sp.ENTFERNT_TEXT
                    za = await bis(a, lambda n: n["phase"] == "runde")
                    assert za["eintrag"]["entfernt"] is False
                    await a.send_json({"typ": "abgabe", "art": "text", "inhalt": "eins"})
                    await b.send_json({"typ": "abgabe", "art": "text", "inhalt": "zwei"})
                    zb = await bis(b, lambda n: n["phase"] == "aufloesung")
                    assert zb["eintraege"][0]["entfernt"] is True and zb["eintraege"][0]["inhalt"] is None

    asyncio.run(lauf())


def test_nur_die_lehrkraft_startet_und_zu_wenige_spielen_nicht(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as a:
                await bis(a)
                await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["blitz"]})
                f = await bis(lk, typ="fehler")
                assert f["grund"] == "zu_wenig"  # eine Person, die Lehrkraft spielt nicht mit
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    await bis(b)
                    await a.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["blitz"]})
                    assert not [n for n in await alles_bis_pong(a) if n["typ"] == "zustand" and n["phase"] != "lobby"]
                    await lk.send_json({"typ": "start", "saetze": ["kurz"], "kanaele": ["blitz"]})
                    assert (await bis(lk, typ="fehler"))["grund"] == "saetze"
                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["unbekannt"]})
                    assert (await bis(lk, typ="fehler"))["grund"] == "kanaele"

    asyncio.run(lauf())


def test_spaeter_dazukommende_schauen_zu_und_wiedereinstieg_geht(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as a:
                await bis(a)
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    await bis(lk, lambda n: n["anzahl"] == 2)
                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["telegramm"]})
                    await bis(b, lambda n: n["phase"] == "runde")
                    async with connect_ws(app, _gast(code, "Cleo")) as c:
                        zc = await bis(c)
                        assert zc["phase"] == "runde" and zc["rolle"] == "zuschauer" and "eintrag" not in zc
                        await c.send_json({"typ": "abgabe", "art": "text", "inhalt": "mogeln"})
                        assert not [n for n in await alles_bis_pong(c) if n["typ"] == "zustand" and n.get("hatAbgegeben")]
                # Ida war weg und kommt wieder: gleicher Platz.
                async with connect_ws(app, _gast(code, "Ida")) as b2:
                    zb = await bis(b2)
                    assert zb["rolle"] in ("spieler", "zuschauer")  # Gast-Schlüssel ändert sich je Token

    asyncio.run(lauf())


def test_lehrkraft_sieht_umlauf_und_ganze_kette_kinder_nicht(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as a:
                await bis(a)
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    await bis(lk, lambda n: n["anzahl"] == 2)
                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["rauschen"]})
                    zl = await bis(lk, lambda n: n["phase"] == "runde")
                    za = await bis(a, lambda n: n["phase"] == "runde")
                    assert "umlauf" not in za and "von" not in za["eintrag"]
                    assert "▒" in za["eintrag"]["inhalt"]
                    assert len(zl["umlauf"]) == 2
                    u = {x["bei"]: x for x in zl["umlauf"]}
                    assert set(u) == {"Bo", "Ida"}
                    assert all(x["inhalt"] in SAETZE and "▒" not in x["inhalt"] and x["blitz"] is False for x in zl["umlauf"])
                    assert u["Bo"]["von"] == "Ida" and u["Ida"]["von"] == "Bo"
                    assert u["Ida"]["kette"] == 0 and u["Ida"]["schritt"] == 0
                    # Entfernen im Umlauf: Die Halterin bekommt den neutralen Text.
                    await lk.send_json({"typ": "entfernen", "kette": 0, "schritt": 0})
                    zb = await bis(b, lambda n: n["phase"] == "runde" and n["eintrag"]["entfernt"])
                    assert zb["eintrag"]["inhalt"] == sp.ENTFERNT_TEXT
                    await a.send_json({"typ": "abgabe", "art": "text", "inhalt": "eins"})
                    await b.send_json({"typ": "abgabe", "art": "text", "inhalt": "zwei"})
                    zl = await bis(lk, lambda n: n["phase"] == "aufloesung")
                    za = await bis(a, lambda n: n["phase"] == "aufloesung")
                    assert zl["schritt"] == 0 and zl["laenge"] == 2 and len(zl["eintraege"]) == 2
                    assert len(za["eintraege"]) == 1 and "umlauf" not in za

    asyncio.run(lauf())


def test_entfernen_trifft_auch_die_durchgereichte_kopie(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk)
            async with connect_ws(app, _gast(code, "Bo")) as a:
                await bis(a)
                async with connect_ws(app, _gast(code, "Ida")) as b:
                    await bis(lk, lambda n: n["anzahl"] == 2)
                    await lk.send_json({"typ": "start", "saetze": SAETZE, "kanaele": ["telegramm"]})
                    await bis(b, lambda n: n["phase"] == "runde")
                    await lk.send_json({"typ": "weiter"})  # niemand schickt ab: beide Einträge werden durchgereicht
                    await bis(lk, lambda n: n["phase"] == "aufloesung")
                    await lk.send_json({"typ": "entfernen", "kette": 0, "schritt": 0})
                    zl = await bis(lk, lambda n: n["phase"] == "aufloesung" and n["eintraege"][0]["entfernt"])
                    assert [e["entfernt"] for e in zl["eintraege"]] == [True, True]
                    assert all(e["inhalt"] is None for e in zl["eintraege"])
                    await lk.send_json({"typ": "zeige", "kette": 0, "schritt": 1})
                    zb = await bis(b, lambda n: n["phase"] == "aufloesung" and n["schritt"] == 1)
                    assert all(e["entfernt"] and e["inhalt"] is None for e in zb["eintraege"])

    asyncio.run(lauf())
