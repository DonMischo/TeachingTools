"""Zettelbombe: Vorlage prüfen, Spielregeln (Melden, Flaggen, Eingriffe), Live-Raum."""
import asyncio
import random

import pytest

from api.main import app
from api.auth import create_guest_token
import importlib

zettelbombe = importlib.import_module("api.aktivitaeten.zettelbombe.live")
from api.zettelbombe_satz import SatzFehler, pruefe_satz
from api.zettelbombe_spiel import Spiel
from .conftest import auth
from .ws_test_helper import bearer_headers, connect_ws


def _satz(**extra) -> dict:
    s = {"version": 1, "titel": "Zellbiologie", "paare": [
        {"id": "p1", "frage": "Wo liegt die Erbsubstanz?", "antwort": "Im Zellkern"},
        {"id": "p2", "frage": "Was umgibt die Zelle?", "antwort": "Die Zellmembran"},
        {"id": "p3", "frage": "Wo läuft die Fotosynthese ab?", "antwort": "In den Chloroplasten"},
    ]}
    s.update(extra)
    return s


# ── Vorlage ─────────────────────────────────────────────────────────────────

def test_vorlage_wird_gestutzt_und_behaelt_ids():
    s = pruefe_satz({**_satz(), "unbekannt": 1, "fach": "  Bio  ", "paare": [
        {"id": "a", "frage": "  x   y ", "antwort": " z ", "extra": 1}]})
    assert "unbekannt" not in s and s["fach"] == "Bio"
    assert s["paare"] == [{"id": "a", "frage": "x y", "antwort": "z"}]


def test_fehlende_ids_werden_nach_der_stelle_vergeben():
    s = pruefe_satz({"titel": "T", "paare": [{"frage": "a", "antwort": "b"}, {"frage": "c", "antwort": "d"}]})
    assert [p["id"] for p in s["paare"]] == ["p1", "p2"]
    assert s["version"] == 1


def test_fehlerliste_ist_vollstaendig():
    with pytest.raises(SatzFehler) as e:
        pruefe_satz({"version": 2, "paare": [
            {"id": "a", "frage": "", "antwort": "x"},
            {"id": "a", "frage": "y", "antwort": ""},
            "kaputt"]})
    text = "; ".join(e.value.fehler)
    for teil in ("version", "titel", "Paar 1: 'frage' fehlt", "Paar 2: 'antwort' fehlt", "doppelt", "Paar 3"):
        assert teil in text


@pytest.mark.parametrize("daten", [None, [], {"titel": "T"}, {"titel": "T", "paare": []}])
def test_leere_vorlage_wird_abgelehnt(daten):
    with pytest.raises(SatzFehler):
        pruefe_satz(daten)


def test_export_und_import_ergeben_dasselbe():
    s = pruefe_satz(_satz(fach="Biologie"))
    assert pruefe_satz(s) == s


# ── Spielregeln ─────────────────────────────────────────────────────────────

def _spiel(n_personen=3, **kw) -> Spiel:
    sp = Spiel(pruefe_satz(_satz())["paare"], random.Random(kw.get("seed", 1)))
    assert sp.start([f"s{i}" for i in range(n_personen)]) is None
    return sp


def _halter(sp: Spiel, pid: str) -> str:
    return next(k for k, c in sp.karten.items() if c == pid)


def _falscher(sp: Spiel) -> str:
    return next(k for k in sp.karten if not sp.passt(k))


def test_start_verteilt_jede_antwort_einmal():
    sp = _spiel()
    assert sorted(sp.karten.values()) == ["p1", "p2", "p3"]
    assert sp.phase == "wickeln" and sp.zahlen() == {"gesamt": 3, "geloest": 0, "uebersprungen": 0}


def test_start_ohne_personen_geht_nicht():
    assert Spiel(pruefe_satz(_satz())["paare"]).start([]) is not None


def test_mehr_paare_als_personen_fragt_nur_so_viele_wie_antworten_da_sind():
    sp = _spiel(2)
    assert sp.zahlen()["gesamt"] == 2 and len(sp.karten) == 2


def test_mehr_personen_als_paare_lassen_ueberzaehlige_ohne_antwort():
    sp = _spiel(5)
    assert len(sp.karten) == 3
    ohne = next(k for k in (f"s{i}" for i in range(5)) if k not in sp.karten)
    assert sp.ansicht(ohne, False, {})["ich"]["karte"] is None


def test_nur_lehrkraft_oder_wickler_wickelt_aus():
    sp = _spiel()
    assert sp.auswickeln("s0", leiter=False) is not None
    assert sp.auswickeln("L", leiter=True) is None
    assert sp.phase == "frage" and sp.aktuell == sp.dabei[0]
    assert sp.ansicht("s0", False, {})["frage"]


def test_richtiger_ablauf_bis_zum_ende():
    sp = _spiel()
    sp.auswickeln("L", True)
    for _ in range(3):
        wer = _halter(sp, sp.aktuell)
        sp.melden(wer)
        assert sp.phase == "vorlesen" and sp.sprecher == wer
        assert sp.richtig() is None
        if sp.phase == "wickeln":
            assert sp.wickler == wer                  # wer vorgelesen hat, wickelt aus
            assert sp.auswickeln(wer, False) is None
    assert sp.phase == "ende" and sp.zahlen()["geloest"] == 3


def test_falsch_gemeldet_muss_trotzdem_vorlesen_und_wird_geflaggt():
    sp = _spiel()
    sp.auswickeln("L", True)
    falsch = _falscher(sp)
    sp.melden(falsch)
    assert sp.phase == "vorlesen" and sp.antwort_von(falsch)            # liest trotzdem vor
    assert sp.ansicht("L", True, {})["leiter"]["passt"] is False
    beobachter = next(k for k in sp.karten if k != falsch)
    assert sp.flaggen(falsch) is not None                               # sich selbst flaggen geht nicht
    assert sp.flaggen(beobachter) is None
    assert sp.phase == "frage" and sp.sprecher is None and sp.meldungen == []
    assert sp.melden(falsch) is not None                                # dieselbe Antwort nicht noch einmal
    assert sp.zaehler[falsch]["falsch"] == 1 and sp.zaehler[beobachter]["flags"] == 1


def test_nach_dem_flag_darf_sich_jede_andere_person_wieder_melden():
    sp = _spiel()
    sp.auswickeln("L", True)
    falsch = _falscher(sp)
    sp.melden(falsch)
    flaggerin = next(k for k in sp.karten if k != falsch)
    sp.flaggen(flaggerin)
    assert sp.melden(flaggerin) is None                                 # auch wer geflaggt hat
    assert sp.sprecher == flaggerin


def test_lehrkraft_kann_falsches_nicht_als_richtig_bestaetigen():
    sp = _spiel()
    sp.auswickeln("L", True)
    sp.melden(_falscher(sp))
    assert "anderen Frage" in sp.richtig()
    assert sp.phase == "vorlesen"


def test_lehrkraft_markiert_falsch_und_hebt_ein_flag_wieder_auf():
    sp = _spiel()
    sp.auswickeln("L", True)
    richtig = _halter(sp, sp.aktuell)
    flaggerin = next(k for k in sp.karten if k != richtig)
    sp.melden(richtig)
    sp.flaggen(flaggerin)                                               # zu Unrecht
    assert sp.ansicht("L", True, {})["leiter"]["flagAufheben"] is True
    assert sp.aufheben() is None
    assert sp.status[sp.dabei[0]] == "geloest" and sp.zaehler[richtig]["richtig"] == 1
    assert sp.zaehler[richtig]["falsch"] == 0 and sp.zaehler[flaggerin]["fehlflags"] == 1
    assert sp.phase == "wickeln" and sp.wickler == richtig


def test_flag_auf_falsche_antwort_laesst_sich_nicht_aufheben():
    sp = _spiel()
    sp.auswickeln("L", True)
    falsch = _falscher(sp)
    sp.melden(falsch)
    sp.falsch()
    assert sp.aufheben() is not None


def test_lehrkraft_ruft_eine_andere_person_auf_und_ueberspringt():
    sp = _spiel()
    sp.auswickeln("L", True)
    a, b = list(sp.karten)[:2]
    sp.melden(a)
    sp.melden(b)
    assert sp.sprecher == a and sp.meldungen == [b]                     # erste Meldung bekommt das Wort
    sp.aufrufen(b)
    assert sp.sprecher == b and sp.meldungen == [a]
    assert sp.ueberspringen() is None
    assert sp.zahlen()["uebersprungen"] == 1 and sp.phase == "wickeln" and sp.wickler is None


def test_ende_wenn_alle_fragen_erledigt_oder_beendet():
    sp = _spiel()
    for _ in range(3):
        sp.auswickeln("L", True)
        sp.ueberspringen()
    assert sp.phase == "ende"
    sp2 = _spiel()
    sp2.beenden()
    assert sp2.phase == "ende" and sp2.melden("s0") is not None


def test_spaet_dazu_bekommt_eine_freie_antwort():
    sp = Spiel(pruefe_satz(_satz())["paare"], random.Random(3))
    sp.start(["a", "b"])
    sp.dazu("c")
    assert len(sp.karten) == 3 and sorted(sp.dabei) == ["p1", "p2", "p3"]
    sp.dazu("d")                                                        # nichts mehr frei
    assert "d" not in sp.karten


def test_log_bekommt_meldung_richtig_und_flag():
    sp = _spiel()
    sp.auswickeln("L", True)
    wer = _halter(sp, sp.aktuell)
    sp.melden(wer)
    sp.richtig()
    texte = [e["text"] for e in sp.ereignisse if e["key"] == wer]
    assert any("Richtig" in t for t in texte)


# ── Live-Raum ───────────────────────────────────────────────────────────────

@pytest.fixture(autouse=True)
def leerer_raum():
    zettelbombe._raeume.clear()
    yield
    zettelbombe._raeume.clear()


def _code(client, teacher_token) -> str:
    r = client.post("/api/tool-sessions", json={"tool_slug": "zettelbombe"}, headers=auth(teacher_token))
    assert r.status_code in (200, 201), r.text
    return r.json()["code"]


def _scope(code: str, headers, query: bytes = b"") -> dict:
    pfad = f"/api/zettelbombe/{code}/ws"
    return {
        "type": "websocket", "path": pfad, "raw_path": pfad.encode(),
        "root_path": "", "scheme": "ws", "query_string": query, "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000), "subprotocols": [],
    }


async def bis(ws, typ: str, wo=lambda n: True, max_n: int = 100) -> dict:
    for _ in range(max_n):
        n = await asyncio.wait_for(ws.receive_json(), 5)
        if n.get("typ") == typ and wo(n):
            return n
    raise AssertionError(f"kein {typ}")


def test_ganze_runde_mit_flag_und_lehrkraft(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    t1, t2 = create_guest_token(code, "Ada"), create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            w = await bis(lk, "willkommen")
            assert w["leiter"] is True
            await lk.send_json({"typ": "start"})
            await bis(lk, "fehler")                                      # ohne Vorlage kein Start
            await lk.send_json({"typ": "satz", "daten": {"titel": "kaputt"}})
            await bis(lk, "fehler")
            await lk.send_json({"typ": "satz", "daten": _satz()})
            async with connect_ws(app, _scope(code, [], f"guest_token={t1}".encode())) as a, \
                    connect_ws(app, _scope(code, [], f"guest_token={t2}".encode())) as b:
                wa = await bis(a, "willkommen")
                wb = await bis(b, "willkommen")
                await lk.send_json({"typ": "start"})
                sa = await bis(a, "stand", lambda n: n["phase"] == "wickeln")
                sb = await bis(b, "stand", lambda n: n["phase"] == "wickeln")
                assert sa["gesamt"] == 2 and sa["ich"]["karte"] and sb["ich"]["karte"]
                await lk.send_json({"typ": "auswickeln"})
                sa = await bis(a, "stand", lambda n: n["phase"] == "frage")
                assert sa["frage"] and "leiter" not in sa and sa["ich"]["darfMelden"]

                # die Person ohne passende Antwort meldet sich zuerst – und muss vorlesen
                raum = zettelbombe._raeume[code]
                falsch = next(k for k in raum.spiel.karten if not raum.spiel.passt(k))
                richtig = next(k for k in raum.spiel.karten if raum.spiel.passt(k))
                gast = {wa["du"]: a, wb["du"]: b}
                await gast[falsch].send_json({"typ": "melden"})
                v = await bis(lk, "stand", lambda n: n["phase"] == "vorlesen")
                assert v["sprecher"]["key"] == falsch and v["leiter"]["passt"] is False and v["antwort"]
                await gast[richtig].send_json({"typ": "flag"})
                await bis(lk, "stand", lambda n: n["phase"] == "frage" and n["sprecher"] is None)
                await gast[falsch].send_json({"typ": "melden"})
                f = await bis(gast[falsch], "fehler")
                assert "falsch" in f["text"]
                await gast[richtig].send_json({"typ": "melden"})
                await bis(lk, "stand", lambda n: n["sprecher"] and n["sprecher"]["key"] == richtig)
                await lk.send_json({"typ": "richtig"})
                w2 = await bis(gast[richtig], "stand", lambda n: n["phase"] == "wickeln")
                assert w2["ich"]["darfWickeln"] is True and w2["geloest"] == 1
                assert raum.spiel.zaehler[falsch]["falsch"] == 1 and raum.leute[falsch].log
                await gast[richtig].send_json({"typ": "auswickeln"})
                await bis(lk, "stand", lambda n: n["phase"] == "frage" and n["nr"] == 2)
                await lk.send_json({"typ": "ueberspringen"})
                await bis(lk, "stand", lambda n: n["phase"] == "ende")

    asyncio.run(lauf())


def test_gast_darf_nicht_leiten(client, teacher, teacher_token):
    code = _code(client, teacher_token)
    client.cookies.clear()
    token = create_guest_token(code, "Bo")

    async def lauf():
        async with connect_ws(app, _scope(code, bearer_headers(teacher.id, "teacher"))) as lk:
            await bis(lk, "willkommen")
            async with connect_ws(app, _scope(code, [], f"guest_token={token}".encode())) as gast:
                await bis(gast, "willkommen")
                await gast.send_json({"typ": "satz", "daten": _satz(titel="Gekapert")})
                await gast.send_json({"typ": "start"})
                await gast.send_json({"typ": "ping", "t0": 1})
                await bis(gast, "pong")
                raum = zettelbombe._raeume[code]
                assert raum.satz is None and raum.spiel is None

    asyncio.run(lauf())


def test_vorlage_endpunkt_liefert_gueltiges_beispiel(client, teacher_token):
    r = client.get("/api/zettelbombe/template", headers=auth(teacher_token))
    assert r.status_code == 200
    d = r.json()
    assert "_ai_instructions" in d
    assert pruefe_satz({k: v for k, v in d.items() if not k.startswith("_")})["titel"]
