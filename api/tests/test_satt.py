"""»SATT«: der Wald (Regeln, Kreislauf, typische Verläufe), der Ablauf und der Live-Raum."""
import asyncio
import random
from statistics import mean

import pytest

from api import satt_wald as s
from api.auth import create_guest_token
from api.main import app
from api.routers import satt as r
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


@pytest.fixture(autouse=True)
def leerer_raum():
    r._raeume.clear()
    yield
    r._raeume.clear()


def _wald(n=24, seed=1) -> s.Wald:
    return s.aufstellen([f"g{i}" for i in range(n)], random.Random(seed))


def _spiele(wald, jahre, wie):
    for _ in range(jahre):
        for w in wald.wesen:
            w.wahl = wie(w)
        wald.jahr()
    return wald


def _stoffe(wald):
    return wald.streu + wald.frei() + sum(w.b + w.wurzel for w in wald.wesen)


def _gierig(w):
    return 0 if w.art in s.PFLANZEN or w.art == s.PILZ else 2


# ── Wald ───────────────────────────────────────────────────────────────

@pytest.mark.parametrize("n", [1, 4, 8, 13, 24, 36, 60])
def test_jede_art_ist_besetzt_und_jeder_hat_genau_einen_platz(n):
    wald = _wald(n)
    assert all(wald.von(a) for a in s.ARTEN)
    assert sorted(w.key for w in wald.wesen if w.key) == sorted(f"g{i}" for i in range(n))
    assert set(wald.stand().values()) == {100}


@pytest.mark.parametrize("seed", range(6))
def test_nichts_geht_verloren_und_nichts_wird_negativ(seed):
    wald, rng = _wald(20, seed), random.Random(seed)
    for j in range(20):
        if j == 6:
            wald.verschwinden("hase")
        _spiele(wald, 1, lambda w: rng.randrange(3))
        assert _stoffe(wald) == pytest.approx(s.STOFFE)
        assert min(w.b for w in wald.wesen) >= 0 and wald.streu >= 0


def test_gier_frisst_den_wald_kahl_augenmass_nicht():
    for seed in range(5):
        gier = _spiele(_wald(24, seed), 8, _gierig).verlauf
        assert min(mean([v["gras"], v["brombeere"], v["buche"]]) for v in gier) < 40
        assert any(v[a] == 0 for v in gier for a in ("maus", "hase", "reh"))
        wald = _wald(24, seed)
        mass = _spiele(wald, 16, lambda w: s.computer_wahl(w, wald, wald.rng)).verlauf
        assert all(x > 0 for v in mass for x in v.values())


def test_raeuber_folgen_ihrer_beute_mit_verzug():
    v = _spiele(_wald(24), 12, _gierig).verlauf[:10]
    gipfel = lambda arten: max(range(len(v)), key=lambda i: sum(v[i][a] for a in arten))
    assert gipfel(("fuchs", "luchs")) > gipfel(("maus", "hase", "reh"))


def test_verstecken_und_wehren_schuetzen():
    for art, schutz, offen in (("gras", 1, 0), ("hase", 0, 2)):
        geholt = {}
        for wahl in (schutz, offen):
            wald = _wald(8)
            _spiele(wald, 1, lambda w: wahl if w.art == art else 1)
            geholt[wahl] = wald.von(art)[0].geholt
        assert geholt[schutz] < 0.5 * geholt[offen]


def test_wurzeln_sind_vor_fressern_sicher():
    wald = _wald(8)
    _spiele(wald, 1, lambda w: 2)
    vorrat = wald.von("gras")[0].wurzel
    assert vorrat > 0
    wald._fressen(2, 0.25)
    assert wald.von("gras")[0].wurzel == vorrat


def test_ohne_maus_bricht_der_fuchs_ein_und_die_art_bleibt_weg():
    rest = {"fuchs": [], "luchs": []}
    for seed in range(6):
        wald = _wald(24, seed)
        wald.verschwinden("maus")
        _spiele(wald, 7, lambda w: s.computer_wahl(w, wald, wald.rng))
        assert not wald.von("maus")
        for a in rest:
            rest[a].append(wald.stand()[a])
    assert mean(rest["fuchs"]) < 0.7 * mean(rest["luchs"])


def test_duerre_trifft_die_buche_am_staerksten():
    ende = {}
    for trocken in (False, True):
        wald = _wald(24)
        wald.duerre = trocken
        ende[trocken] = _spiele(wald, 5, lambda w: s.computer_wahl(w, wald, wald.rng)).stand()
    anteil = {a: ende[True][a] / ende[False][a] for a in s.PFLANZEN}
    assert min(anteil, key=anteil.get) == "buche"


def test_wer_stirbt_wird_pilz_und_kehrt_zurueck():
    wald = _wald(16)
    w = wald.von("hase")[0]
    wald._zum_pilz(w)
    assert w.art == s.PILZ and w.wert == 0
    _spiele(wald, 8, lambda x: s.computer_wahl(x, wald, wald.rng))
    assert w.art != s.PILZ


# ── Ablauf ─────────────────────────────────────────────────────────────

def _raum(n=8, runde="wald", raus="maus") -> r.Raum:
    raum = r.Raum(lehrkraft={"l1": True} | {f"g{i}": False for i in range(n)})
    for k in raum.lehrkraft:
        raum.verb.dazu(k, object())
    r.handeln(raum, "l1", {"typ": "start", "runde": runde, "raus": raus})
    return raum


def _bis_ende(raum):
    phasen = []
    for _ in range(100):
        if raum.phase == "ende":
            return phasen
        phasen.append((raum.phase, raum.wald.jahr_nr))
        r.weiter(raum)
    raise AssertionError("kein Ende")


def test_jahr_endet_frueher_wenn_alle_gewaehlt_haben_aber_nicht_sofort():
    raum = _raum(4)
    for i in range(4):
        r.handeln(raum, f"g{i}", {"typ": "wahl", "wahl": 1})
    r.schritt(raum, 1.0)
    assert raum.phase == "wahl"
    r.schritt(raum, r.MINDESTENS)
    assert raum.phase == "druck" and raum.wald.jahr_nr == 1


def test_auf_untaetige_wartet_die_runde_nach_zwei_jahren_nicht_mehr():
    raum = _raum(3)
    for _ in range(3):
        r.handeln(raum, "g0", {"typ": "wahl", "wahl": 1})
        r.schritt(raum, r.ZEIT["wahl"])
        r.schritt(raum, r.ZEIT["druck"])
    assert raum.warten_auf() == ["g0"]


def test_pause_haelt_die_uhr_und_die_wahl_an():
    raum = _raum()
    r.handeln(raum, "l1", {"typ": "pause", "an": True})
    r.schritt(raum, 99)
    r.handeln(raum, "g0", {"typ": "wahl", "wahl": 2})
    assert raum.phase == "wahl" and raum.t == 0 and not raum.gewaehlt


def test_runde_mit_fehlender_art_wettet_genau_einmal_und_loest_auf():
    raum = _raum(24, "fehlt", "reh")
    while raum.phase != "wette":
        r.weiter(raum)
    assert raum.wald.jahr_nr == r.WENDE and not raum.wald.von("reh")
    r.handeln(raum, "g0", {"typ": "wette", "art": "reh"})
    assert not raum.wetten
    r.handeln(raum, "g0", {"typ": "wette", "art": "luchs"})
    assert "wette" not in [p for p, _ in _bis_ende(raum)[1:]]
    rueck = r.sicht_buehne(raum)["rueckblick"]
    assert rueck["wetten"] == {"luchs": 1} and rueck["antwort"] in set(s.ARTEN) - {"reh"}
    assert len(rueck["verlauf"]) == r.JAHRE + 1


def test_frueh_beendet_gibt_es_keine_aufloesung():
    raum = _raum(8, "duerre")
    r.handeln(raum, "l1", {"typ": "ende"})
    assert raum.phase == "ende" and r.sicht_buehne(raum)["rueckblick"]["antwort"] is None


def _runde_mit(seed, runde, raus="maus"):
    random.seed(seed)
    raum = _raum(24, runde, raus)
    _bis_ende(raum)
    return raum


def test_zwilling_ohne_eingriff_waere_derselbe_wald():
    raum = _raum(24, "duerre")
    while raum.wald.jahr_nr < r.WENDE:
        r.weiter(raum)
    raum.wald.duerre = False
    r.weiter(raum); r.weiter(raum); r.weiter(raum)
    assert raum.wald.jahr_nr == r.WENDE + 1
    assert raum.wald.verlauf == raum.zwilling.verlauf


@pytest.mark.parametrize("runde,raus,opfer", [("duerre", "maus", "buche"), ("fehlt", "maus", "fuchs"), ("fehlt", "reh", "luchs"), ("fehlt", "gras", "maus")])
def test_aufloesung_nennt_die_betroffene_art_nicht_die_zufaellig_fallende(runde, raus, opfer):
    antworten = [r.einbruch(_runde_mit(seed, runde, raus)) for seed in range(6)]
    assert antworten.count(opfer) >= 4, antworten


def test_handy_erfaehrt_nicht_wer_es_frisst_und_beamer_keine_wahl():
    raum = _raum(8)
    hase = raum.wald.von("hase")[0].key
    r.weiter(raum)
    sicht = r.sicht_wesen(raum, hase)
    assert sicht["ich"]["geholt"] > 0
    assert "fuchs" not in str(sicht) and "luchs" not in str(sicht)
    assert not any(f"'g{i}'" in str(r.sicht_buehne(raum)) for i in range(8))


def test_beenden_und_starten_darf_nur_die_leitung():
    raum = _raum()
    for typ in ("ende", "weiter", "lobby", "start"):
        r.handeln(raum, "g0", {"typ": typ, "runde": "duerre"})
    r.handeln(raum, "g0", {"typ": "pause", "an": True})
    assert raum.phase == "wahl" and raum.runde == "wald" and not raum.pause


@pytest.mark.parametrize("n", [{"typ": "wahl"}, {"typ": "wahl", "wahl": True}, {"typ": "wahl", "wahl": 3}, {"typ": "wahl", "wahl": [1]},
                               {"typ": "lieber", "lieber": -1}, {"typ": ["x"]}, {}])
def test_unsinn_wird_uebergangen(n):
    raum = _raum()
    r.handeln(raum, "g0", n)
    assert not raum.gewaehlt


@pytest.mark.parametrize("n", [{"runde": ["wald"]}, {"runde": "x"}, {"runde": "fehlt", "raus": {"a": 1}}, {"runde": "fehlt", "raus": "pilz"}, {}])
def test_start_mit_unbrauchbarer_runde(n):
    raum = _raum()
    r.handeln(raum, "l1", {"typ": "ende"})
    r.handeln(raum, "l1", {"typ": "start", **n})
    assert raum.phase == "ende"


def test_wette_mit_unbrauchbarer_art():
    raum = _raum(8, "duerre")
    while raum.phase != "wette":
        r.weiter(raum)
    for art in (["hase"], None, "pilz", 3):
        r.handeln(raum, "g0", {"typ": "wette", "art": art})
    assert not raum.wetten


# ── Live-Raum ──────────────────────────────────────────────────────────

def _scope(code, headers, query=b""):
    return {
        "type": "websocket", "path": f"/api/satt/{code}/ws", "raw_path": f"/api/satt/{code}/ws".encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


async def _bis(ws, wo):
    for _ in range(100):
        n = await ws.receive_json()
        if wo(n):
            return n
    raise AssertionError("kam nicht")


def test_runde_mit_gast(client, teacher_token, teacher):
    antwort = client.post("/api/tool-sessions", json={"tool_slug": "satt"}, headers=auth(teacher_token))
    assert antwort.status_code in (200, 201), antwort.text
    code = antwort.json()["code"]

    async def lauf():
        gast = _scope(code, [], f"guest_token={create_guest_token(code, 'Anna')}".encode())
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lehr, connect_ws(app, gast) as anna:
            await _bis(lehr, lambda n: n["spieler"] == 1 and n["phase"] == "lobby")
            await lehr.send_json({"typ": "start", "runde": "wald"})
            ich = await _bis(anna, lambda n: n["phase"] == "wahl")
            assert ich["ich"]["wert"] == 100 and ich["ich"]["wahl"] is None
            await anna.send_json({"typ": "wahl", "wahl": 2})
            await _bis(anna, lambda n: n["ich"]["wahl"] == 2)
            await _bis(lehr, lambda n: n["fertig"] == 1 and n["von"] == 1)
            await lehr.send_json({"typ": "weiter"})
            b = await _bis(lehr, lambda n: n["phase"] == "druck")
            assert b["jahr"] == 1 and "Anna" not in str(b)
            await lehr.send_json({"typ": "ende"})
            assert (await _bis(lehr, lambda n: n["phase"] == "ende"))["rueckblick"]["verlauf"]

    asyncio.run(lauf())
    assert r._raeume == {}
