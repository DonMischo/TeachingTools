"""Knall-Duell: Fragensätze prüfen und speichern, Spielregeln, Paare, Live-Raum."""
import asyncio
import random

import pytest

from api.main import app
from api.auth import create_guest_token
from api.knallduell_fragen import FragenFehler, pruefe_fragensatz
from api.knallduell_spiel import BREITE, HOEHE, ZUENDZEIT, Duell, Knaller, bewege, einstellungen
import importlib

knallduell = importlib.import_module("api.aktivitaeten.knallduell.router")
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


def _satz(**extra) -> dict:
    s = {"titel": "Hauptstädte", "fragen": [
        {"frage": "Hauptstadt von Frankreich?", "antworten": ["Paris", "Lyon", "Nizza"], "richtig": 0},
        {"frage": "2 + 2", "antworten": ["3", "4"], "richtig": 1},
    ]}
    s.update(extra)
    return s


# ── Fragensätze ─────────────────────────────────────────────────────────────

def test_pruefung_stutzt_und_behaelt_listen():
    s = pruefe_fragensatz({**_satz(), "unbekannt": 1, "fragen": [
        {"frage": "  a   b ", "antworten": ["x", "y", "z"], "richtig": [2, 0, 2], "extra": True}]})
    assert "unbekannt" not in s
    assert s["fragen"] == [{"frage": "a b", "antworten": ["x", "y", "z"], "richtig": [0, 2]}]


@pytest.mark.parametrize("kaputt", [
    {"titel": ""},
    {"fragen": []},
    {"fragen": [{"frage": "?", "antworten": ["nur eine"], "richtig": 0}]},
    {"fragen": [{"frage": "?", "antworten": ["a", "b", "c", "d", "e"], "richtig": 0}]},
    {"fragen": [{"frage": "?", "antworten": ["a", "b"], "richtig": 2}]},
    {"fragen": [{"frage": "?", "antworten": ["a", ""], "richtig": 0}]},
    {"fragen": [{"frage": "", "antworten": ["a", "b"], "richtig": 0}]},
    {"fragen": [{"frage": "?", "antworten": ["a", "b"], "richtig": True}]},
])
def test_kaputte_saetze_werden_abgelehnt(kaputt):
    with pytest.raises(FragenFehler):
        pruefe_fragensatz(_satz(**kaputt))


def test_caputh_datei_wird_uebernommen():
    caputh = {"title": "Quiz", "description": "Klasse 7", "questions": [
        {"type": "single", "question": "A?", "answers": [{"text": "ja", "correct": False}, {"text": "nein", "correct": True}]},
        {"type": "survey", "question": "Wie geht's?", "answers": [{"text": "gut"}, {"text": "schlecht"}]},
        {"type": "multi", "question": "B?", "answers": [{"text": str(i), "correct": i in (1, 5)} for i in range(6)]},
        {"type": "sort", "question": "C?", "answers": []},
    ]}
    s = pruefe_fragensatz(caputh)
    assert s["titel"] == "Quiz" and s["info"] == "Klasse 7"
    assert [f["frage"] for f in s["fragen"]] == ["A?", "B?"]
    assert s["fragen"][0]["richtig"] == 1
    b = s["fragen"][1]
    assert len(b["antworten"]) == 4 and {b["antworten"][i] for i in b["richtig"]} == {"1", "5"}


def test_satz_anlegen_teilen_loeschen(client, teacher_token):
    r = client.post("/api/knallduell/fragen", json={"daten": _satz()}, headers=auth(teacher_token))
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    assert r.json()["fragen"] == 2
    r = client.put(f"/api/knallduell/fragen/{sid}", json={"daten": _satz(titel="Neu"), "geteilt": True},
                   headers=auth(teacher_token))
    assert r.status_code == 200 and r.json()["titel"] == "Neu" and r.json()["geteilt"]
    assert [s["titel"] for s in client.get("/api/knallduell/fragen", headers=auth(teacher_token)).json()] == ["Neu"]
    assert client.post("/api/knallduell/fragen", json={"daten": _satz(fragen=[])}, headers=auth(teacher_token)).status_code == 422
    assert client.delete(f"/api/knallduell/fragen/{sid}", headers=auth(teacher_token)).status_code == 204
    assert client.get("/api/knallduell/fragen", headers=auth(teacher_token)).json() == []


def test_sitzung_haengt_am_fragensatz(client, teacher_token):
    sid = client.post("/api/knallduell/fragen", json={"daten": _satz()}, headers=auth(teacher_token)).json()["id"]
    r = client.post("/api/tool-sessions", json={"tool_slug": "knallduell", "ref_id": sid}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    assert r.json()["ref_id"] == sid
    # ein Satz, den es nicht gibt, wird abgelehnt; ganz ohne Satz bleibt möglich (ältere Sitzungen)
    assert client.post("/api/tool-sessions", json={"tool_slug": "knallduell", "ref_id": sid + 99}, headers=auth(teacher_token)).status_code in (404, 422)
    assert client.post("/api/tool-sessions", json={"tool_slug": "knallduell"}, headers=auth(teacher_token)).status_code in (200, 201)


def test_vorlage_ist_selbst_gueltig(client, teacher_token):
    v = client.get("/api/knallduell/template", headers=auth(teacher_token)).json()
    assert "_ai_instructions" in v
    assert len(pruefe_fragensatz(v)["fragen"]) == 3


# ── Spielregeln ─────────────────────────────────────────────────────────────

def _duell(**einst) -> Duell:
    e = {"kisten": 0.0, "intervall": 20, "antwortzeit": 10, **einst}
    return Duell("d1", ("a", "Ada", False), ("b", "Bo", False), pruefe_fragensatz(_satz())["fragen"],
                 e, jetzt=0.0, rng=random.Random(1))


def _lauf(d: Duell, bis: float, schritt: float = 0.05, ab: float | None = None):
    t = d.zuletzt if ab is None else ab
    while t < bis - 1e-9:
        t = round(t + schritt, 4)
        d.schritt(t)
    return t


def test_feld_hat_rand_saeulen_und_freie_ecken():
    d = _duell(kisten=0.85)
    assert len(d.feld) == HOEHE and all(len(z) == BREITE for z in d.feld)
    assert all(c == "#" for c in d.feld[0]) and d.feld[2][2] == "#"
    for x, y in [(1, 1), (2, 1), (1, 2), (11, 9), (10, 9), (11, 8)]:
        assert d.feld[y][x] == "."


def test_bewege_in_spuren_mit_ecken_hilfe():
    d = _duell()
    a = d.figuren[0]
    blockiert = lambda cx, cy, fx, fy: d.blockiert(cx, cy, fx, fy)
    assert bewege(1, 1, "l", 0.5, blockiert) == (1, 1)            # Mauer
    assert bewege(1, 1, "r", 0.5, blockiert) == (1.5, 1)
    assert bewege(1, 1, "r", 0.7, blockiert) == (1.7, 1)
    # zwischen zwei Spalten nach unten: rutscht erst in die freie Spalte 1 …
    x, y = bewege(1.3, 1, "u", 0.2, blockiert)
    assert (round(x, 3), y) == (1.1, 1)
    x, y = bewege(1.3, 1, "u", 0.5, blockiert)
    assert (x, round(y, 3)) == (1, 1.2)
    # … auch von der näheren Spalte 2 aus, unter der eine Säule steht
    x, y = bewege(1.7, 1, "u", 0.5, blockiert)
    assert (round(x, 3), y) == (1.2, 1)
    x, y = bewege(1.7, 1, "u", 0.9, blockiert)
    assert (x, round(y, 3)) == (1, 1.2)
    # ein Knaller sperrt, nur wer schon darauf steht, kommt herunter
    d.knaller.append(Knaller(3, 1, "b", 2, 9))
    assert bewege(2, 1, "r", 0.5, blockiert) == (2, 1)
    assert bewege(3, 1, "r", 0.5, blockiert) == (3.5, 1)
    assert bewege(3.5, 1, "l", 0.3, blockiert) == (3.2, 1)
    assert a.zelle == (1, 1)


def test_position_vom_geraet_wird_geprueft():
    d = _duell()
    a = d.figuren[0]
    _lauf(d, 0.5)
    assert d.position("a", 1.4, 1)
    assert (a.x, a.y) == (1.4, 1)
    assert not d.position("a", 5, 1)                 # zu weit auf einmal
    assert not d.position("a", 1.4, 1.5)             # quer zwischen zwei Spuren
    assert not d.position("a", 0.6, 1)               # in die Mauer
    assert a.sprung == 3 and (a.x, a.y) == (1.4, 1)
    assert d.position("a", 1.6, 1)
    assert d.knall("a") and (d.knaller[0].x, d.knaller[0].y) == (2, 1)   # Feld unter der Mitte
    assert not d.position("bot", 2, 2) and not d.position("a", "x", 1)


def test_knaller_sprengt_kiste_und_trifft_gegner():
    d = _duell()
    a, b = d.figuren
    assert d.knall("a")
    assert not d.knall("a")          # nur einer auf einmal
    d.knaller.clear()
    # Knaller bei (3, 1) mit Reichweite 1: links (2, 1), rechts die Kiste (4, 1), unten (3, 2)
    d.feld[1][4] = "+"
    d.knaller.append(Knaller(3, 1, "a", 1, ZUENDZEIT))
    b.x, b.y = 3, 2
    _lauf(d, 0.3)
    assert d.feld[1][4] == "+"
    _lauf(d, ZUENDZEIT + 0.1)
    assert d.feld[1][4] == "."       # Kiste weg
    assert b.herzen == 2 and (b.x, b.y) == b.start
    assert a.treffer == 1 and a.herzen == 3
    assert not d.knaller


def test_kettenreaktion_und_schutzzeit():
    d = _duell()
    a, b = d.figuren
    d.knaller.append(Knaller(5, 1, "a", 2, 0.5))
    d.knaller.append(Knaller(7, 1, "a", 2, 9.0))
    b.x, b.y = 9, 1
    _lauf(d, 0.6)
    assert not d.knaller             # der zweite zündet sofort mit
    assert b.herzen == 2
    d.flammen[(b.x, b.y)] = (d.t + 1, "a")
    _lauf(d, 0.7)
    assert b.herzen == 2             # unverwundbar nach dem Treffer


def test_letztes_herz_beendet_das_duell():
    d = _duell(herzen=1)
    b = d.figuren[1]
    d.flammen[(b.x, b.y)] = (1.0, "a")
    _lauf(d, 0.1)
    assert d.phase == "ende" and d.sieger == "a" and d.grund == "besiegt"


def test_frage_friert_ein_und_schnellere_richtige_antwort_gewinnt():
    d = _duell(intervall=8)
    a, b = d.figuren
    t = _lauf(d, 8.05)
    assert d.phase == "frage" and d.frage
    d.knaller.append(Knaller(5, 5, "b", 2, d.t + 2))
    rest = d.knaller[0].zuendet - d.t
    t = _lauf(d, t + 3)              # Pause: Spielzeit steht
    assert d.knaller[0].zuendet - d.t == pytest.approx(rest)
    assert not d.position("a", 1.2, 1)
    assert (a.x, a.y) == (1, 1)      # während der Frage keine Schritte

    falsch = next(i for i in range(len(d.frage.antworten)) if i not in d.frage.richtig)
    richtig = min(d.frage.richtig)
    assert d.antwort("b", falsch, t)
    assert not d.antwort("b", richtig, t)   # gesperrt nach falscher Antwort
    vorher = (a.knaller, a.feuer, a.tempo, a.schild, a.herzen)
    assert d.antwort("a", richtig, t + 1)
    assert d.phase == "ergebnis" and d.frage.sieger == "a" and d.frage.powerup
    assert (a.knaller, a.feuer, a.tempo, a.schild, a.herzen) != vorher
    assert a.schneller == 1 and a.richtig == 1 and b.falsch == 1
    _lauf(d, t + 4)
    assert d.phase == "spiel"
    texte = [e["text"] for e in d.ereignisse]
    assert any("schneller" in x for x in texte) and any("✗" in x for x in texte)


def test_frage_ohne_antwort_laeuft_ab():
    d = _duell(intervall=8, antwortzeit=5)
    t = _lauf(d, 8.05)
    assert d.phase == "frage"
    _lauf(d, t + 5.1)
    assert d.phase == "ergebnis" and d.frage.sieger is None and d.frage.powerup is None


def test_zeit_um_herzen_entscheiden():
    d = _duell(dauer=60, intervall=120)
    d.figuren[1].herzen = 2
    _lauf(d, 60.1, schritt=0.25)
    assert d.phase == "ende" and d.sieger == "a" and d.grund == "zeit"


def test_spieler_sieht_richtige_antwort_erst_im_ergebnis():
    d = _duell(intervall=8)
    t = _lauf(d, 8.05)
    s = d.fuer("a", t)
    assert "richtig" not in s["frage"]
    d.antwort("a", min(d.frage.richtig), t)
    assert d.fuer("b", t)["frage"]["richtig"] == sorted(d.frage.richtig)


def test_bot_flieht_vor_dem_eigenen_knaller_und_antwortet():
    d = Duell("d1", ("a", "Ada", False), ("bot1", "Robo", True), pruefe_fragensatz(_satz())["fragen"],
              {"kisten": 0.6, "intervall": 10, "antwortzeit": 8, "dauer": 300}, jetzt=0.0, rng=random.Random(7))
    bot = d.figuren[1]
    t = _lauf(d, 40, schritt=0.05)
    assert bot.herzen >= 2, "der Bot sprengt sich nicht dauernd selbst"
    assert d.fragen_gestellt >= 1 and (bot.richtig + bot.falsch) >= 1
    assert t >= 40


def test_einstellungen_werden_begrenzt():
    e = einstellungen({"intervall": 1, "herzen": 99, "pause": 0, "quatsch": 5, "kisten": "viel"})
    assert e["intervall"] == 8 and e["herzen"] == 9 and e["pause"] is False and "quatsch" not in e
    assert e["kisten"] == 0.6


def test_paare_meiden_letzte_gegnerin():
    rng = random.Random(3)
    for _ in range(20):
        paare_, rest = knallduell.paare(["a", "b", "c", "d"], {"a": "b", "b": "a", "c": "d", "d": "c"}, rng)
        assert not rest and len(paare_) == 2
        assert all({x, y} not in ({"a", "b"}, {"c", "d"}) for x, y in paare_)
    paare_, rest = knallduell.paare(["a", "b", "c"], {}, rng)
    assert len(paare_) == 1 and len(rest) == 1


# ── Live-Raum ───────────────────────────────────────────────────────────────

@pytest.fixture(autouse=True)
def leerer_raum():
    knallduell._raeume.clear()
    yield
    for r in knallduell._raeume.values():
        if r.takt:
            r.takt.cancel()
    knallduell._raeume.clear()


def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "knallduell"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    pfad = f"/api/knallduell/{code}/ws"
    return {
        "type": "websocket", "path": pfad, "raw_path": pfad.encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


async def bis(ws, typ: str, wo=lambda n: True, max_n: int = 400) -> dict:
    for _ in range(max_n):
        n = await asyncio.wait_for(ws.receive_json(), 5)
        if n.get("typ") == typ and wo(n):
            return n
    raise AssertionError(f"kein {typ}")


def test_zwei_gaeste_werden_gepaart_und_spielen(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    t1, t2 = create_guest_token(code, "Ada"), create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            w = await bis(lk, "willkommen")
            assert w["leiter"] is True
            await lk.send_json({"typ": "start"})
            await bis(lk, "fehler")                      # ohne Fragensatz kein Start
            await lk.send_json({"typ": "fragensatz", "daten": _satz()})
            await lk.send_json({"typ": "einstellungen", "einst": {"intervall": 8}})
            await lk.send_json({"typ": "start"})
            await bis(lk, "willkommen", lambda n: n["laeuft"])
            async with connect_ws(app, _scope(code, [], f"guest_token={t1}".encode())) as a, \
                    connect_ws(app, _scope(code, [], f"guest_token={t2}".encode())) as b:
                wa = await bis(a, "willkommen")
                assert wa["leiter"] is False and wa["fragensatz"]["anzahl"] == 2
                da = await bis(a, "duell")
                db_ = await bis(b, "duell")
                assert da["id"] == db_["id"]
                assert {f["name"] for f in da["figuren"]} == {"Ada", "Bo"}
                ich = next(f for f in da["figuren"] if f["key"] == da["du"])
                await a.send_json({"typ": "knall"})
                await bis(a, "duell", lambda n: any(k[:2] == [ich["x"], ich["y"]] for k in n["knaller"]))
                u = await bis(lk, "uebersicht", lambda n: len(n["duelle"]) == 1)
                assert sorted(p["status"] for p in u["leute"]) == ["spielt", "spielt"]
                await lk.send_json({"typ": "stopp"})
                await bis(a, "duell", lambda n: n["phase"] == "ende" and n["grund"] == "abgebrochen")

    asyncio.run(lauf())


def test_gast_darf_nicht_steuern(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    token = create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            async with connect_ws(app, _scope(code, [], f"guest_token={token}".encode())) as gast:
                await bis(gast, "willkommen")
                await gast.send_json({"typ": "fragensatz", "daten": _satz(titel="Gekapert")})
                await gast.send_json({"typ": "start"})
                await gast.send_json({"typ": "ping", "t0": 1})
                await bis(gast, "pong")
                raum = knallduell._raeume[code]
                assert raum.fragensatz is None and raum.laeuft is False

    asyncio.run(lauf())


def test_lehrkraft_spielt_selbst_gegen_den_bot(client, teacher, teacher_token):
    code = _code(client, teacher_token)

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            await lk.send_json({"typ": "fragensatz", "daten": _satz()})
            await lk.send_json({"typ": "selbst"})
            d = await bis(lk, "duell")
            assert any(f["bot"] for f in d["figuren"])

    asyncio.run(lauf())
