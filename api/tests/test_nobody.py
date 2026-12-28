"""»Nobody«, Wurm-Test: Regeln des Wurms, Plätze, Schutz gegen Störer und der Live-Raum."""
import asyncio
import random

import pytest

from api import nobody_wurm as w
from api.auth import create_guest_token
from api.main import app
from api.routers import nobody as nb
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


@pytest.fixture(autouse=True)
def leerer_raum():
    nb._raeume.clear()
    yield
    nb._raeume.clear()


def _faden(wurm, von, nach):
    return next(v for v in wurm.verb if (v.von, v.nach) == (von, nach))


def _laufen(wurm, sekunden):
    for _ in range(round(sekunden * 10)):
        wurm.tick(0.1)


def _ruhig(seed=1) -> w.Wurm:
    """Ein Wurm, dessen Sinne schweigen: So zählt nur, was der Test auslöst."""
    wurm = w.Wurm(random.Random(seed))
    wurm.puls_um = 1e9
    _laufen(wurm, 1)
    return wurm


# ── Wurm ───────────────────────────────────────────────────────────────

def test_antwort_staerkt_uebergehen_schwaecht_halten_schwaecht_stark():
    wurm = _ruhig()
    wurm.tippen("licht")
    _laufen(wurm, 0.6)
    assert wurm.tippen("m1")
    assert _faden(wurm, "licht", "m1").staerke == w.START + w.ANTWORT
    wurm.halten("m2", True)
    _laufen(wurm, 1)
    wurm.halten("m2", False)
    _laufen(wurm, 2)
    assert _faden(wurm, "licht", "still").staerke == w.START + w.UEBERGANGEN
    assert _faden(wurm, "licht", "m2").staerke == w.START + w.GEHALTEN


def test_stille_zelle_sperrt_den_muskel():
    wurm = _ruhig()
    wurm.tippen("still")
    assert not wurm.tippen("rechts")
    _laufen(wurm, w.SPERRE + 0.1)
    assert wurm.tippen("rechts")


def test_gewohnheit_feuert_von_selbst_und_halten_verhindert_es():
    for haelt in (False, True):
        wurm = _ruhig()
        _faden(wurm, "licht", "m1").staerke = 80
        wurm.halten("m1", haelt)
        wurm.tippen("licht")
        _laufen(wurm, 1.3)
        assert wurm.zellen["m1"].gewohnheit == (0 if haelt else 1)


def test_eine_zelle_hat_hoechstens_zwei_gewohnheiten():
    wurm = _ruhig()
    for _ in range(100):
        for v in wurm.faeden["links"]:
            wurm._lernen(v, 3)
    staerken = [v.staerke for v in wurm.faeden["links"]]
    assert sum(staerken) <= w.BUDGET + 0.01
    assert sum(s >= w.GEWOHNHEIT for s in staerken) <= 2


def test_haemmern_kostet_ermuedet_und_lehrt_nichts():
    wurm = _ruhig()
    getroffen = sum(wurm.tippen("m1") or bool(wurm.tick(0.1)) for _ in range(100))
    assert getroffen <= 5
    # eine müde Zelle lernt auch aus einer richtigen Antwort nichts
    wurm = _ruhig()
    z = wurm.zellen["m1"]
    z.wild = [wurm.t] * 4
    wurm.tippen("licht")
    _laufen(wurm, 0.5)
    assert wurm.tippen("m1") and _faden(wurm, "licht", "m1").staerke == w.START


def test_ueberlast_braucht_drei_zellen_und_muede_zaehlen_nicht():
    wurm = _ruhig()
    wurm.tippen("licht"), wurm.tippen("dunkel")
    assert wurm.ueberlast == 0
    wurm.tippen("rechts")
    assert wurm.ueberlast == 1 and not wurm.tippen("links")
    wurm = _ruhig()
    wurm.zellen["rechts"].wild = [wurm.t] * 5
    wurm.tippen("licht"), wurm.tippen("dunkel"), wurm.tippen("rechts")
    assert wurm.ueberlast == 0


def _spiel(seed: int, regel: str, sekunden=300) -> int:
    """Lichter in fünf Minuten, gespielt von acht Leuten mit 0,4 bis 1,1 Sekunden Verzögerung."""
    rng, wurm = random.Random(seed), w.Wurm(random.Random(seed + 1000))
    plan, gesehen = [], {}
    while wurm.t < sekunden:
        wurm.tick(0.1)
        for z in w.ZELLEN:
            for v in wurm.faeden[z]:
                if v.still or not v.offen or gesehen.get(id(v)) == v.an:
                    continue
                gesehen[id(v)] = v.an
                if regel == "alles" or not (z == "still" and v.von == "licht"):
                    plan.append((wurm.t + rng.uniform(0.4, 1.1), z))
        for p in [p for p in plan if p[0] <= wurm.t]:
            plan.remove(p)
            wurm.tippen(p[1])
    return len(wurm.zeiten)


def test_loesbar_aber_nicht_wenn_alle_immer_tippen():
    assert all(_spiel(s, "richtig") >= nb.ZIEL for s in range(5))
    assert all(_spiel(s, "alles") == 0 for s in range(5))


# ── Plätze ─────────────────────────────────────────────────────────────

@pytest.mark.parametrize("n", range(4, 37))
def test_plaetze(n):
    gruppen = nb.verteilen([f"g{i}" for i in range(n)])
    assert len(gruppen) == -(-n // 8)
    alle = []
    for g in gruppen:
        assert 4 <= len(g.leute()) <= 8
        assert all(len(ks) == 1 for ks in g.platz.values())
        for k in g.leute():
            meine = [z for z in w.ZELLEN if k in g.platz[z]]
            assert len(meine) <= 2 and set(meine) != {"links", "rechts"}
            assert not any(v.von in meine and v.nach in meine for v in g.wurm.verb)
        alle += g.leute()
    assert len(alle) == len(set(alle)) == n


def _raum(n: int) -> nb.Raum:
    raum = nb.Raum()
    for k in ["l1"] + [f"g{i}" for i in range(n)]:
        raum.namen[k], raum.lehrkraft[k] = k.upper(), k == "l1"
        raum.verb.dazu(k, object())
    nb.handeln(raum, "l1", {"typ": "start"})
    return raum


def test_wer_spaeter_kommt():
    raum = _raum(7)
    raum.verb.dazu("neu", object())
    nb.dazusetzen(raum, "neu")
    assert [len(raum.zellen_von(k)) for k in raum.da()] == [1] * 8  # nimmt die zweite Zelle ab
    raum.verb.dazu("neu2", object())
    nb.dazusetzen(raum, "neu2")
    (nr, zelle), = raum.zellen_von("neu2")
    assert len(raum.gruppen[nr].platz[zelle]) == 2  # Zwilling


# ── Schutz ─────────────────────────────────────────────────────────────

def test_stumm_nur_durch_die_leitung_und_der_beamer_verraet_nichts():
    raum = _raum(8)
    nb.handeln(raum, "g0", {"typ": "stumm", "key": "g1", "an": True})
    assert not raum.stumm
    vorher = nb.sicht_buehne(raum)
    nb.handeln(raum, "l1", {"typ": "stumm", "key": "g1", "an": True})
    nb.handeln(raum, "l1", {"typ": "stumm", "key": "l1", "an": True})
    nb.handeln(raum, "l1", {"typ": "stumm", "key": "fremd", "an": True})
    assert raum.stumm == {"g1"} and nb.sicht_buehne(raum) == vorher
    (nr, zelle), = raum.zellen_von("g1")
    nb.schritt(raum, 0.1)
    nb.handeln(raum, "g1", {"typ": "tippen", "i": 0})
    z = raum.gruppen[nr].wurm.zellen[zelle]
    assert z.gefeuert == 0 and z.pilot
    assert "G1" not in str(nb.sicht_buehne(raum)) and "stumm" not in str(nb.sicht_zelle(raum, "g1"))


def test_wer_nichts_anfasst_wird_gefragt_dann_ersetzt_und_halten_zaehlt_als_da():
    raum = _raum(8)
    for _ in range(410):
        nb.schritt(raum, 0.1)
    assert nb.sicht_zelle(raum, "g0")["frage"]
    nb.handeln(raum, "g1", {"typ": "da"})
    for _ in range(100):
        nb.schritt(raum, 0.1)
    pilot = {k: raum.gruppen[i].wurm.zellen[z].pilot for k in ("g0", "g1") for i, z in raum.zellen_von(k)}
    assert pilot == {"g0": True, "g1": False}


def test_im_spiel_verraet_das_handy_die_zelle_nicht_am_ende_schon():
    raum = _raum(4)
    assert len(nb.sicht_zelle(raum, "g0")["zellen"]) == 2
    assert "war" not in nb.sicht_zelle(raum, "g0")["zellen"][0]
    nb.handeln(raum, "l1", {"typ": "ende"})
    assert nb.sicht_zelle(raum, "g0")["zellen"][0]["war"] in w.ZELLEN


@pytest.mark.parametrize("n", [{"typ": "tippen"}, {"typ": "tippen", "i": True}, {"typ": "tippen", "i": 7}, {"typ": "tippen", "i": "0"},
                               {"typ": "halten", "i": -1, "an": True}, {"typ": ["x"]}, {}])
def test_unsinn_wird_uebergangen(n):
    raum = _raum(8)
    nb.handeln(raum, "g0", n)
    assert sum(z.gefeuert for z in raum.gruppen[0].wurm.zellen.values()) == 0


def test_stumm_mit_unbrauchbarem_schluessel():
    raum = _raum(4)
    for key in (["g1"], {"a": 1}, None, 5):
        nb.handeln(raum, "l1", {"typ": "stumm", "key": key, "an": True})
    assert not raum.stumm


# ── Live-Raum ──────────────────────────────────────────────────────────

def _scope(code, headers, query=b""):
    return {
        "type": "websocket", "path": f"/api/nobody/{code}/ws", "raw_path": f"/api/nobody/{code}/ws".encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


async def _bis(ws, typ, wo=lambda n: True):
    for _ in range(100):
        n = await ws.receive_json()
        if n["typ"] == typ and wo(n):
            return n
    raise AssertionError(f"kein {typ}")


def test_runde_mit_gast(client, teacher_token, teacher):
    r = client.post("/api/tool-sessions", json={"tool_slug": "nobody"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    code = r.json()["code"]

    async def lauf():
        gast = _scope(code, [], f"guest_token={create_guest_token(code, 'Anna')}".encode())
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lehr, connect_ws(app, gast) as anna:
            await _bis(lehr, "buehne", lambda n: n["spieler"] == 1 and n["phase"] == "lobby")
            await anna.send_json({"typ": "start"})  # darf nur die Leitung
            await lehr.send_json({"typ": "start"})
            z = await _bis(anna, "ich", lambda n: n["phase"] == "laeuft")
            assert len(z["zellen"]) == 2
            await anna.send_json({"typ": "tippen", "i": 0})
            await _bis(anna, "ich", lambda n: n["zellen"][0]["n"] >= 1)
            leute = await _bis(lehr, "leitung", lambda n: n["leute"] and n["leute"][0]["zellen"])
            assert leute["leute"][0]["name"] == "Anna"
            await lehr.send_json({"typ": "ende"})
            assert (await _bis(lehr, "buehne", lambda n: n["phase"] == "ende"))["wuermer"]

    asyncio.run(lauf())
    assert nb._raeume == {}
