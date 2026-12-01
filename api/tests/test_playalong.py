"""Play-Along: Prüfung der Stücke, Speichern/Teilen und der Live-Raum."""
import asyncio

import pytest

from api.main import app
from api.auth import create_access_token, create_guest_token, hash_password
from api.models import Student, Teacher
from api.playalong_stueck import StueckFehler, pruefe_stueck
from api.routers import playalong
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


def _stueck(**extra) -> dict:
    s = {
        "titel": "Klatsch-Groove", "tempo": 96, "zaehler": 4, "raster": 2, "takte": 2,
        "teile": [{"name": "A", "ab": 0}],
        "stimmen": [
            {"id": "a", "name": "Klatschen", "art": "koerper", "stufe": 1, "farbe": "#F59E0B",
             "noten": [[2, "kl", 1], [0, "st"]]},
            {"id": "b", "name": "Boomwhacker", "art": "boomwhacker", "noten": [[0, "C4", 4]]},
        ],
    }
    s.update(extra)
    return s


# ── Prüfung ─────────────────────────────────────────────────────────────────

def test_pruefung_sortiert_ergaenzt_und_stutzt():
    s = pruefe_stueck({**_stueck(), "unbekannt": 1})
    assert "unbekannt" not in s
    a = s["stimmen"][0]
    assert a["noten"] == [[0, "st", 1], [2, "kl", 1]]
    assert a["farbe"] == "#f59e0b"
    assert s["stimmen"][1]["stufe"] == 1


def test_noten_ausserhalb_fallen_weg_und_laenge_wird_gekappt():
    s = pruefe_stueck(_stueck(stimmen=[{"id": "a", "name": "x", "art": "akkord",
                                        "noten": [[15, "C", 8], [16, "G", 1], [-1, "F", 1]]}]))
    # 2 Takte × 4 Schläge × 2 = 16 Schritte
    assert s["stimmen"][0]["noten"] == [[15, "C", 1]]


@pytest.mark.parametrize("kaputt", [
    {"titel": ""},
    {"tempo": 10},
    {"raster": 5},
    {"stimmen": []},
    {"stimmen": [{"id": "a", "name": "x", "art": "geige", "noten": []}]},
    {"stimmen": [{"id": "a", "name": "x", "art": "koerper", "noten": [[0, "", 1]]}]},
    {"stimmen": [{"id": "a", "name": "x", "art": "koerper", "noten": []},
                 {"id": "a", "name": "y", "art": "koerper", "noten": []}]},
])
def test_kaputte_stuecke_werden_abgelehnt(kaputt):
    with pytest.raises(StueckFehler):
        pruefe_stueck(_stueck(**kaputt))


def test_zu_grosses_stueck_wird_abgelehnt():
    with pytest.raises(StueckFehler):
        pruefe_stueck(_stueck(info="x" * 70_000))


def _kollegin(db) -> str:
    t = Teacher(first_name="Kim", last_name="Kollegin", active=True, password_hash=hash_password("x"), role="teacher")
    db.add(t)
    db.flush()
    return create_access_token({"sub": str(t.id), "type": "teacher"})


def _schueler(db) -> str:
    s = Student(vorname="Ada", nachname="Beispiel", klasse="7a", active=True, username="ada.b",
                password_hash=hash_password("x"))
    db.add(s)
    db.flush()
    return create_access_token({"sub": str(s.id), "type": "student"})


# ── Speichern und Teilen ────────────────────────────────────────────────────

def test_stueck_anlegen_aendern_loeschen(client, teacher_token):
    r = client.post("/api/playalong/stuecke", json={"daten": _stueck()}, headers=auth(teacher_token))
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    assert r.json()["daten"]["stimmen"][0]["noten"][0] == [0, "st", 1]

    r = client.put(f"/api/playalong/stuecke/{sid}", json={"daten": _stueck(titel="Neu"), "geteilt": True},
                   headers=auth(teacher_token))
    assert r.status_code == 200 and r.json()["titel"] == "Neu" and r.json()["geteilt"]

    liste = client.get("/api/playalong/stuecke", headers=auth(teacher_token)).json()
    assert [(s["titel"], s["mein"], s["stimmen"]) for s in liste] == [("Neu", True, 2)]

    assert client.delete(f"/api/playalong/stuecke/{sid}", headers=auth(teacher_token)).status_code == 204
    assert client.get(f"/api/playalong/stuecke/{sid}", headers=auth(teacher_token)).status_code == 404


def test_kaputtes_stueck_gibt_422(client, teacher_token):
    r = client.post("/api/playalong/stuecke", json={"daten": _stueck(tempo=999)}, headers=auth(teacher_token))
    assert r.status_code == 422


def test_fremde_stuecke_nur_geteilt_sichtbar_und_nie_aenderbar(client, db, teacher_token):
    eigen = client.post("/api/playalong/stuecke", json={"daten": _stueck(titel="Privat")},
                        headers=auth(teacher_token)).json()["id"]
    geteilt = client.post("/api/playalong/stuecke", json={"daten": _stueck(titel="Für alle"), "geteilt": True},
                          headers=auth(teacher_token)).json()["id"]
    anderer = _kollegin(db)
    client.cookies.clear()
    titel = [s["titel"] for s in client.get("/api/playalong/stuecke", headers=auth(anderer)).json()]
    assert titel == ["Für alle"]
    assert client.get(f"/api/playalong/stuecke/{eigen}", headers=auth(anderer)).status_code == 404
    assert client.get(f"/api/playalong/stuecke/{geteilt}", headers=auth(anderer)).status_code == 200
    r = client.put(f"/api/playalong/stuecke/{geteilt}", json={"daten": _stueck()}, headers=auth(anderer))
    assert r.status_code == 403
    assert client.delete(f"/api/playalong/stuecke/{geteilt}", headers=auth(anderer)).status_code == 403


def test_lernende_duerfen_keine_stuecke_speichern(client, db):
    r = client.post("/api/playalong/stuecke", json={"daten": _stueck()}, headers=auth(_schueler(db)))
    assert r.status_code in (401, 403)


# ── Live-Raum ───────────────────────────────────────────────────────────────

@pytest.fixture(autouse=True)
def leerer_raum():
    playalong._raeume.clear()
    playalong.mgr.clear()
    yield
    playalong._raeume.clear()
    playalong.mgr.clear()


def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "playalong"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    pfad = f"/api/playalong/{code}/ws"
    return {
        "type": "websocket", "path": pfad, "raw_path": pfad.encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


async def bis(ws, typ: str, wo=lambda n: True, max_n: int = 40) -> dict:
    for _ in range(max_n):
        n = await ws.receive_json()
        if n.get("typ") == typ and wo(n):
            return n
    raise AssertionError(f"kein {typ}")


def test_ping_liefert_serverzeit(client, teacher, teacher_token):
    code = _code(client, teacher_token)

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            w = await bis(lk, "willkommen")
            assert w["leiter"] is True
            await lk.send_json({"typ": "ping", "t0": 123.5})
            p = await bis(lk, "pong")
            assert p["t0"] == 123.5
            assert abs(p["s"] - playalong.jetzt_ms()) < 5000

    asyncio.run(lauf())


def test_lehrkraft_startet_und_teilt_zu_gast_sieht_es(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    token = create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            await lk.send_json({"typ": "stueck", "stueck": _stueck()})
            await bis(lk, "stueck")
            async with connect_ws(app, _scope(code, [], f"guest_token={token}".encode())) as gast:
                w = await bis(gast, "willkommen")
                assert w["leiter"] is False
                assert w["stueck"]["titel"] == "Klatsch-Groove"

                start = playalong.jetzt_ms() + 3000
                await lk.send_json({"typ": "transport", "laeuft": True, "start": start, "tempo": 100,
                                    "ab": 0, "schleife": [0, 4], "vor": 4})
                t = (await bis(gast, "transport"))["transport"]
                assert t == {"laeuft": True, "start": start, "tempo": 100, "ab": 0, "schleife": [0, 4], "vor": 4}

                await lk.send_json({"typ": "zuteilen", "zuteilung": {w["du"]: "b"}})
                leute = await bis(gast, "leute", lambda n: any(p["stimme"] == "b" for p in n["leute"]))
                bo = next(p for p in leute["leute"] if p["key"] == w["du"])
                assert bo["name"] == "Bo"

    asyncio.run(lauf())


def test_gast_darf_nicht_steuern_aber_frei_waehlen(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    token = create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            await lk.send_json({"typ": "stueck", "stueck": _stueck()})
            await bis(lk, "stueck")
            async with connect_ws(app, _scope(code, [], f"guest_token={token}".encode())) as gast:
                w = await bis(gast, "willkommen")
                await gast.send_json({"typ": "transport", "laeuft": True, "start": playalong.jetzt_ms(),
                                      "tempo": 100, "ab": 0})
                await gast.send_json({"typ": "stueck", "stueck": _stueck(titel="Gekapert")})
                await gast.send_json({"typ": "waehle", "stimme": "gibtsnicht"})
                await gast.send_json({"typ": "waehle", "stimme": "a"})
                await bis(lk, "leute", lambda n: any(p["key"] == w["du"] and p["stimme"] == "a" for p in n["leute"]))
                raum = playalong._raeume[code]
                assert raum.transport == {"laeuft": False}
                assert raum.stueck["titel"] == "Klatsch-Groove"

                await lk.send_json({"typ": "freieWahl", "an": False})
                await bis(gast, "leute", lambda n: n["freieWahl"] is False)
                await gast.send_json({"typ": "waehle", "stimme": "b"})
                await gast.send_json({"typ": "ping", "t0": 1})
                await bis(gast, "pong")
                assert raum.leute[w["du"]].stimme == "a"

    asyncio.run(lauf())


def test_unsinniger_transport_wird_verworfen(client, teacher, teacher_token):
    code = _code(client, teacher_token)

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            # ohne Stück kein Start
            await lk.send_json({"typ": "transport", "laeuft": True, "start": playalong.jetzt_ms(), "tempo": 90})
            await lk.send_json({"typ": "stueck", "stueck": _stueck()})
            await bis(lk, "stueck")
            for kaputt in (
                {"start": playalong.jetzt_ms() + 10_000_000, "tempo": 90},
                {"start": playalong.jetzt_ms(), "tempo": 5000},
                {"start": "jetzt", "tempo": 90},
                {"start": playalong.jetzt_ms(), "tempo": 90, "ab": 999},
            ):
                await lk.send_json({"typ": "transport", "laeuft": True, **kaputt})
            await lk.send_json({"typ": "ping", "t0": 1})
            await bis(lk, "pong")
            assert playalong._raeume[code].transport == {"laeuft": False}

    asyncio.run(lauf())


def test_zuteilung_ueberlebt_kurzen_abriss(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    token = create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            await lk.send_json({"typ": "stueck", "stueck": _stueck()})
            await bis(lk, "stueck")
            async with connect_ws(app, _scope(code, [], f"guest_token={token}".encode())) as gast:
                w = await bis(gast, "willkommen")
                await lk.send_json({"typ": "zuteilen", "zuteilung": {w["du"]: "b"}})
                await bis(gast, "leute", lambda n: any(p["stimme"] == "b" for p in n["leute"]))
            await bis(lk, "leute", lambda n: all(p["key"] != w["du"] for p in n["leute"]))
            async with connect_ws(app, _scope(code, [], f"guest_token={token}".encode())) as gast:
                await bis(gast, "willkommen")
                await bis(gast, "leute", lambda n: any(p["key"] == w["du"] and p["stimme"] == "b" for p in n["leute"]))

    asyncio.run(lauf())


def test_zwei_geraete_der_lehrkraft_bekommen_beide_alles(client, teacher, teacher_token):
    """Beamer und eigenes Handy derselben Lehrkraft: keine Verbindung verdrängt die andere."""
    code = _code(client, teacher_token)

    async def lauf():
        kopf = bearer_headers(teacher.id, "teacher")
        async with connect_ws(app, _scope(code, kopf)) as beamer:
            await bis(beamer, "willkommen")
            async with connect_ws(app, _scope(code, kopf)) as handy:
                await bis(handy, "willkommen")
                await handy.send_json({"typ": "stueck", "stueck": _stueck(titel="Vom Handy")})
                assert (await bis(beamer, "stueck"))["stueck"]["titel"] == "Vom Handy"
            # Handy geht, der Beamer bleibt im Raum und hört weiter
            await beamer.send_json({"typ": "stueck", "stueck": _stueck(titel="Vom Beamer")})
            assert (await bis(beamer, "stueck"))["stueck"]["titel"] == "Vom Beamer"
            assert playalong._raeume[code].stueck["titel"] == "Vom Beamer"

    asyncio.run(lauf())


# ── Vorlage und Kurzschrift ─────────────────────────────────────────────────

def test_muster_wird_zu_noten():
    s = pruefe_stueck(_stueck(takte=4, teile=[{"name": "B", "takt": 3}], stimmen=[
        {"id": "a", "name": "A", "art": "koerper",
         "muster": [{"takt": 2, "folge": "st . kl:2 | . . . .", "mal": 2}]},
        {"id": "b", "name": "B", "art": "akkord", "muster": [{"takt": 1, "folge": "C:8 G:4"}]},
    ]))
    # 8 Schritte je Takt: Takt 2 beginnt bei 8, der zweite Durchgang bei 16
    assert s["stimmen"][0]["noten"] == [[8, "st", 1], [10, "kl", 2], [16, "st", 1], [18, "kl", 2]]
    # 12 Schritte belegen zwei ganze Takte; ohne 'mal' nur einmal
    assert s["stimmen"][1]["noten"] == [[0, "C", 8], [8, "G", 4]]
    assert s["teile"] == [{"name": "B", "ab": 2}]
    assert "muster" not in s["stimmen"][0]


@pytest.mark.parametrize("art,zeichen,teil", [
    ("koerper", "clap", "unbekanntes Zeichen »clap«"),
    ("boomwhacker", "C", "kein Ton"),
    ("akkord", "Cxy", "kein Akkord"),
])
def test_falsche_zeichen_mit_ort(art, zeichen, teil):
    with pytest.raises(StueckFehler) as e:
        pruefe_stueck(_stueck(stimmen=[{"id": "a", "name": "Gruppe", "art": art,
                                        "muster": [{"takt": 2, "folge": f". . {zeichen}"}]}]))
    assert "Stimme »Gruppe«, Takt 2 Schlag 2" in str(e.value)
    assert teil in str(e.value)


def test_muster_ueber_das_ende_wird_abgelehnt():
    with pytest.raises(StueckFehler, match="takt"):
        pruefe_stueck(_stueck(takte=2, stimmen=[{"id": "a", "name": "A", "art": "koerper",
                                                 "muster": [{"takt": 3, "folge": "st"}]}]))


def test_vorlage_laesst_sich_unveraendert_hochladen(client, teacher_token):
    opt = client.get("/api/playalong/template/optionen", headers=auth(teacher_token)).json()
    assert [m["id"] for m in opt["module"] if m["standard"]] == ["koerper", "perkussion"]

    alles = client.get("/api/playalong/template", headers=auth(teacher_token)).json()
    ki = alles["_ai_instructions"]
    assert {"auftrag", "ausgabe", "felder", "muster", "bausteine", "pruefliste"} <= set(ki)
    assert set(ki["bausteine"]) == {"koerper", "perkussion", "boomwhacker", "akkord", "becher", "frei"}
    # Das Beispiel samt Anleitung geht durch die Prüfung (Unterstrich-Schlüssel fallen weg)
    r = client.post("/api/playalong/stuecke", json={"daten": alles}, headers=auth(teacher_token))
    assert r.status_code == 201, r.text
    assert "_ai_instructions" not in r.json()["daten"]
    assert all(st["noten"] for st in r.json()["daten"]["stimmen"])

    nur = client.get("/api/playalong/template?module=becher,akkord", headers=auth(teacher_token)).json()
    assert set(nur["_ai_instructions"]["bausteine"]) == {"becher", "akkord"}
    assert {st["art"] for st in nur["stimmen"]} == {"becher", "akkord"}
