"""»SCHLUND«: Regeln der Arena, Ablauf und Live-Raum."""
import asyncio
import json
import math
from pathlib import Path

import pytest

from api import schlund_welt as s
from api.auth import create_guest_token
from api.main import app
from api.routers import schlund as r
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


@pytest.fixture(autouse=True)
def leerer_raum():
    r._raeume.clear()
    yield
    r._raeume.clear()


def _leer() -> s.Welt:
    return s.Welt(1, 0)


def _loch(w, x, y, m, schutz=0.0):
    q = w.dazu(f"P{len(w.loecher)}")
    q.x, q.y, q.m, q.schutz = x, y, m, schutz
    return q


# ── Regeln ─────────────────────────────────────────────────────────────

def test_stern_wird_verschluckt_und_macht_schwerer():
    w = _leer()
    q = _loch(w, 0, 0, 10)
    w._setze(1, 0, 2)
    w.schritt()
    assert not w.sterne and q.m == 16
    assert any(e[0] == "-" and e[2] == q.id for e in w.neu)


@pytest.mark.parametrize("m,schutz,frisst", [(24, 0, True), (23, 0, False), (60, 3, False)])
def test_verschlucken_braucht_vorsprung_und_kein_schutz(m, schutz, frisst):
    w = _leer()
    a, b = _loch(w, 0, 0, m), _loch(w, 0.5, 0, 19.9, schutz)
    w.schritt()
    assert (b.tot > 0) is frisst
    assert a.m == pytest.approx(m + 19.9 * s.BLEIBT if frisst else m)


def test_wer_verschluckt_wurde_kommt_klein_und_geschuetzt_zurueck():
    w = _leer()
    _loch(w, 0, 0, 100)
    b = _loch(w, 0.5, 0, 50)
    b.hoch = 50
    for _ in range(50):
        w.schritt()
    assert b.tot <= 0 and b.m == s.START and b.schutz > 0 and b.hoch == 50


def test_jet_macht_schneller_kostet_masse_und_laesst_staub():
    weg = []
    for jet in (False, True):
        w = _leer()
        q = _loch(w, -50, 0, 60)
        q.zx, q.jet = 1.0, jet
        for _ in range(30):
            w.schritt()
        weg.append((q.x, q.m, len(w.sterne)))
    (x0, m0, s0), (x1, m1, s1) = weg
    assert x1 > x0 + 5 and m1 < m0 and s1 > 0 and s0 == 0


def test_novae_stossen_weg_und_alle_bleiben_in_der_arena():
    w = s.Welt(5)
    w.bots_auf(8)
    arten = set()
    for _ in range(15 * 60):
        w.schritt()
        arten |= {e[0] for e in w.neu}
        w.neu.clear()
        assert all(q.x ** 2 + q.y ** 2 <= w.weit ** 2 + 1e-6 and q.m > 0 for q in w.loecher.values())
    assert {"w", "n", "f", "r", "+", "-"} <= arten
    assert len(w.sterne) > 100
    assert sum(map(len, w.zellen.values())) == len(w.sterne)


def test_bots_wachsen_aber_keiner_ueberrollt_alles():
    for saat in range(4):
        w = s.Welt(saat)
        w.bots_auf(8)
        for _ in range(15 * 180):
            w.schritt()
            w.neu.clear()
        massen = sorted(q.hoch for q in w.loecher.values())
        assert 200 < massen[-1] < 1200 and massen[len(massen) // 2] > 80, massen


def test_arena_waechst_mit_den_leuten():
    w = _leer()
    for i in range(30):
        w.dazu(f"P{i}")
    vorher = w.weit
    w.schritt()
    assert vorher < w.weit < vorher + 1
    for _ in range(15 * 30):
        w.schritt()
    assert w.weit == pytest.approx(100 * math.sqrt(3), abs=0.5)
    w._setze(150, 0, 1)
    for k in list(w.loecher)[:28]:
        del w.loecher[k]
    for _ in range(15 * 30):
        w.schritt()
    assert w.weit == pytest.approx(100, abs=0.5)
    assert all(x * x + y * y <= (w.weit + 5) ** 2 for x, y, _ in w.sterne.values())


def test_bots_machen_menschen_platz():
    w = s.Welt(1)
    w.bots_auf(8)
    assert len(w.loecher) == 8
    for i in range(3):
        w.dazu(f"M{i}")
    w.bots_auf(8)
    assert len(w.loecher) == 8 and sum(q.bot for q in w.loecher.values()) == 5
    for i in range(9):
        w.dazu(f"N{i}")
    w.bots_auf(8)
    assert not any(q.bot for q in w.loecher.values())


VERGLEICH = Path(__file__).parents[2] / "frontend/src/tests/schlund.vergleich.json"


def vergleich() -> dict:
    """Ein Verlauf, den die TypeScript-Fassung genauso rechnen muss."""
    w, stand = s.Welt(7), []
    w.bots_auf(8)
    for t in range(1, 1351):
        w.schritt()
        w.neu.clear()
        if t % 150 == 0:
            stand.append({"t": t, "h": w.lage(), "sterne": len(w.sterne)})
    return {"saat": 7, "stand": stand}


def test_vergleich_fuer_das_spiel_allein_ist_aktuell():
    """Nach einer Regeländerung: python -c "from api.tests.test_schlund import *; schreibe()" und welt.ts anpassen."""
    if not VERGLEICH.exists():
        pytest.skip("Frontend liegt nicht im Container")
    alt, neu = json.loads(VERGLEICH.read_text(encoding="utf8")), vergleich()
    assert alt == json.loads(json.dumps(neu))


def schreibe():
    VERGLEICH.write_text(json.dumps(vergleich()) + "\n", encoding="utf8", newline="\n")


# ── Raum ───────────────────────────────────────────────────────────────

class _Ws:
    pass


def _raum(n=3) -> r.Raum:
    raum = r.Raum()
    for k in ["l1"] + [f"g{i}" for i in range(n)]:
        raum.verb.dazu(k, _Ws())
        raum.lehrkraft[k], raum.namen[k], raum.rueck[k] = k == "l1", k, None
    r._besetze(raum)
    return raum


def test_lehrkraft_spielt_nicht_mit_und_startet():
    raum = _raum()
    assert "l1" not in raum.loch and len(raum.welt.loecher) == r.MINDESTENS
    r.handeln(raum, "g0", {"typ": "start", "dauer": 120})
    assert raum.phase == "frei"
    r.handeln(raum, "l1", {"typ": "start", "dauer": 120})
    assert raum.phase == "runde" and raum.rest == 120 and len(raum.loch) == 3
    for _ in range(120 * 15 + 2):
        r.takt(raum)
    assert raum.phase == "ende"
    vorher = raum.welt.takt
    r.takt(raum)
    assert raum.welt.takt == vorher
    assert r.nachricht(raum, "l1")["rang"]


@pytest.mark.parametrize("n", [{}, {"typ": ["z"]}, {"typ": "z"}, {"typ": "z", "x": "1", "y": 0}, {"typ": "z", "x": None, "y": 0}, {"typ": "z", "x": True, "y": 0}])
def test_unsinn_wird_uebergangen(n):
    raum = _raum()
    r.handeln(raum, "g0", n)
    q = raum.welt.loecher[raum.loch["g0"]]
    assert (q.zx, q.zy, q.jet) == (0, 0, False)


@pytest.mark.parametrize("n", [{}, {"dauer": [120]}, {"dauer": 9999}])
def test_start_mit_unbrauchbarer_dauer(n):
    raum = _raum()
    r.handeln(raum, "l1", {"typ": "start", **n})
    assert raum.phase == "frei"


def test_niemand_ist_schneller_als_erlaubt():
    raum = _raum()
    r.handeln(raum, "g0", {"typ": "z", "x": 900, "y": 900})
    q = raum.welt.loecher[raum.loch["g0"]]
    assert math.hypot(q.zx, q.zy) == pytest.approx(1)


def test_wer_langsam_empfaengt_verliert_keinen_stern():
    raum = _raum()
    voll = r.nachricht(raum, "g0")
    sterne = {x[0] for x in voll["voll"]}
    for t in range(200):
        r.takt(raum)
        if t % 7 == 0:
            for e in r.nachricht(raum, "g0").get("e", []):
                if e[0] == "+":
                    sterne.add(e[1])
                elif e[0] == "-":
                    sterne.remove(e[1])
    for e in r.nachricht(raum, "g0").get("e", []):
        sterne.add(e[1]) if e[0] == "+" else sterne.remove(e[1]) if e[0] == "-" else None
    assert sterne == set(raum.welt.sterne)


def test_wer_dazukommt_wird_allen_genannt():
    raum = _raum()
    r.takt(raum)
    r.nachricht(raum, "g0")
    raum.verb.dazu("g9", _Ws())
    raum.lehrkraft["g9"], raum.namen["g9"], raum.rueck["g9"] = False, "Neu", None
    r._besetze(raum)
    r.takt(raum)
    wer = [e[1] for e in r.nachricht(raum, "g0")["e"] if e[0] == "wer"]
    assert wer and ["Neu", False] in wer[-1].values()


# ── Verbindung ─────────────────────────────────────────────────────────

def _scope(code, headers, query=b""):
    return {
        "type": "websocket", "path": f"/api/schlund/{code}/ws", "raw_path": f"/api/schlund/{code}/ws".encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


async def _bis(ws, wo):
    for _ in range(100):
        n = await ws.receive_json()
        if wo(n):
            return n
    raise AssertionError("kam nicht")


def test_gast_steuert_sein_loch(client, teacher_token, teacher):
    antwort = client.post("/api/tool-sessions", json={"tool_slug": "schlund"}, headers=auth(teacher_token))
    assert antwort.status_code in (200, 201), antwort.text
    code = antwort.json()["code"]

    async def lauf():
        gast = _scope(code, [], f"guest_token={create_guest_token(code, 'Anna')}".encode())
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lehr, connect_ws(app, gast) as anna:
            n = await _bis(anna, lambda n: "voll" in n)
            ich = n["ich"]
            assert ich and len(n["voll"]) > 300 and n["wer"][str(ich)] == ["Anna", False]
            await lehr.send_json({"typ": "start", "dauer": 120})
            n = await _bis(anna, lambda n: n["ph"] == "runde" and "voll" in n)
            ich = n["ich"]
            ort = lambda n: next(h[1:3] for h in n["h"] if h[0] == ich)
            von = ort(n)
            ziel = [-von[0], -von[1]]
            await anna.send_json({"typ": "z", "x": ziel[0], "y": ziel[1]})
            await _bis(anna, lambda n: math.dist(ort(n), von) > 2)
            await lehr.send_json({"typ": "stopp"})
            n = await _bis(lehr, lambda n: n["ph"] == "ende")
            assert any(z[0] == "Anna" for z in n["rang"])

    asyncio.run(lauf())
    assert r._raeume == {}
