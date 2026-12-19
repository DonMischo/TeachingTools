"""KI direkt (OpenRouter): Ausweichkette, Sperre für eine Stunde, Hinweis-Bestätigung, Admin-Schalter."""
import asyncio

import httpx
import pytest

from api import ki_openrouter as ki
from api.models import KiEinwilligung, SchoolSettings
from api.routers import ki as ki_router
from api.tests.conftest import auth

BILD = "data:image/png;base64,iVBORw0KGgo="


@pytest.fixture(autouse=True)
def _sperren_leeren():
    ki.sperre_aufheben()
    ki_router._verlauf.clear()
    yield
    ki.sperre_aufheben()


def _client(antworten: dict):
    """Ein httpx-Client, der je Modell eine Antwort liefert: (status, body) oder eine Exception."""
    aufrufe: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        import json as _j
        modell = _j.loads(request.content)["model"]
        aufrufe.append(modell)
        a = antworten[modell]
        if isinstance(a, Exception):
            raise a
        status, body = a
        return httpx.Response(status, json=body)

    return httpx.AsyncClient(transport=httpx.MockTransport(handler)), aufrufe


def _ok(text):
    return 200, {"choices": [{"message": {"content": text}}]}


def _lauf(kette, antworten, **kw):
    client, aufrufe = _client(antworten)
    kw.setdefault("mit_bild", False)
    kw.setdefault("mit_pdf", False)
    kw.setdefault("json_erwartet", False)
    res = asyncio.run(ki.aufrufen("k", kette, [{"role": "user", "content": "x"}], client=client, **kw))
    return res, aufrufe


K = [{"model": "a:free", "bild": True}, {"model": "b:free", "bild": True}, {"model": "c", "bild": False, "bezahlt": True}]


def test_erstes_modell_antwortet():
    res, aufrufe = _lauf(K, {"a:free": _ok("hallo")})
    assert res["modell"] == "a:free" and res["text"] == "hallo" and aufrufe == ["a:free"]


def test_gedrosselt_geht_zum_naechsten_und_bleibt_eine_stunde_gesperrt():
    antw = {"a:free": (429, {"error": {"message": "rate"}}), "b:free": _ok("zweites")}
    res, aufrufe = _lauf(K, antw)
    assert res["modell"] == "b:free" and aufrufe == ["a:free", "b:free"]
    assert ki.sperre_von("a:free") is not None
    # zweiter Aufruf: a wird gar nicht mehr gefragt
    res, aufrufe = _lauf(K, antw)
    assert aufrufe == ["b:free"]
    assert res["versuche"][0]["ergebnis"].startswith("übersprungen")


def test_sperre_laeuft_nach_einer_stunde_ab():
    ki.sperren("a:free", "HTTP 429", jetzt=1000.0)
    assert ki.sperre_von("a:free", jetzt=1000.0 + ki.SPERRE_SEKUNDEN - 1) is not None
    assert ki.sperre_von("a:free", jetzt=1000.0 + ki.SPERRE_SEKUNDEN + 1) is None


def test_fehler_im_koerper_bei_status_200_zaehlt_als_fehler():
    antw = {"a:free": (200, {"error": {"code": 429, "message": "upstream"}}), "b:free": _ok("ok")}
    res, aufrufe = _lauf(K, antw)
    assert res["modell"] == "b:free" and ki.sperre_von("a:free")


def test_netzwerkfehler_sperrt_und_geht_weiter():
    res, _ = _lauf(K, {"a:free": httpx.ConnectError("weg"), "b:free": _ok("ok")})
    assert res["modell"] == "b:free" and ki.sperre_von("a:free")


def test_falscher_schluessel_bricht_ab_ohne_alle_zu_sperren():
    with pytest.raises(ki.KiFehler) as e:
        _lauf(K, {"a:free": (401, {"error": {"message": "no"}})})
    assert e.value.status == 502 and ki.sperre_von("b:free") is None


def test_alle_ausgefallen_gibt_503_mit_versuchen():
    antw = {m["model"]: (503, {}) for m in K}
    with pytest.raises(ki.KiFehler) as e:
        _lauf(K, antw)
    assert e.value.status == 503 and len(e.value.versuche) == 3


def test_bild_ueberspringt_modelle_ohne_bild():
    # c (ohne Bild) steht in der Kette, wird mit Bild aber nie gefragt (fehlte es im Mock, gäbe es KeyError)
    with pytest.raises(ki.KiFehler):
        _lauf(K, {"a:free": (429, {}), "b:free": (429, {})}, mit_bild=True)
    # ohne Bild käme c dran, sobald a und b gesperrt sind
    res, aufrufe = _lauf(K, {"c": _ok("ok")}, mit_bild=False)
    assert aufrufe == ["c"]


def test_kein_bildmodell_in_der_kette():
    with pytest.raises(ki.KiFehler) as e:
        _lauf([{"model": "c", "bild": False}], {}, mit_bild=True)
    assert e.value.status == 422


def test_json_aus_text_mit_zaun_und_geschwaetz():
    assert ki.json_aus_text('```json\n{"a": 1}\n```') == {"a": 1}
    assert ki.json_aus_text('Hier: {"a": [1, 2]} Viel Spaß') == {"a": [1, 2]}
    assert ki.json_aus_text("nur Text") is None


def _abgebrochen(text="{\"a\":"):
    return 200, {"choices": [{"message": {"content": text}, "finish_reason": "length"}]}


def test_abgebrochene_antwort_geht_weiter_ohne_sperre():
    res, _ = _lauf(K, {"a:free": _abgebrochen(), "b:free": _ok("fertig")})
    assert res["modell"] == "b:free" and ki.sperre_von("a:free") is None


def test_ueberall_abgebrochen_meldet_zu_lang_statt_gedrosselt():
    with pytest.raises(ki.KiFehler) as e:
        _lauf(K[:2], {"a:free": _abgebrochen(), "b:free": _abgebrochen()})
    assert e.value.status == 422 and "zu lang" in e.value.detail


def test_meldung_von_openrouter_steht_bei_den_versuchen():
    antw = {"a:free": (404, {"error": {"message": "No endpoints found matching your data policy"}}), "b:free": _ok("ok")}
    res, _ = _lauf(K, antw)
    assert "data policy" in res["versuche"][0]["ergebnis"]


def test_gesamtfrist_bricht_ab(monkeypatch):
    monkeypatch.setattr(ki, "GESAMT_SEKUNDEN", -1)
    with pytest.raises(ki.KiFehler) as e:
        _lauf(K, {})
    assert e.value.status == 504


def test_ungueltiges_json_geht_zum_naechsten_ohne_sperre():
    antw = {"a:free": _ok("{abgebrochen"), "b:free": _ok('{"ok": true}')}
    res, _ = _lauf(K, antw, json_erwartet=True)
    assert res["json"] == {"ok": True} and ki.sperre_von("a:free") is None


# ── Router ──────────────────────────────────────────────────────────────────

def _an(db, kette=None):
    row = db.get(SchoolSettings, 1) or SchoolSettings(id=1)
    row.ki_enabled = True
    row.ki_api_key_enc = "x"
    row.ki_kette = kette if kette is not None else [{"model": "a:free", "bezahlt": False, "bild": True}]
    db.add(row)
    db.commit()


@pytest.fixture()
def stub(monkeypatch):
    gesehen = {}

    async def fake(key, kette, messages, **kw):
        gesehen.update(messages=messages, **kw)
        return {"text": "{}", "json": {}, "modell": "a:free", "versuche": []}

    monkeypatch.setattr(ki_router.ki, "aufrufen", fake)
    monkeypatch.setattr(ki_router, "decrypt", lambda v: "k")
    return gesehen


def _frage(client, token, **extra):
    return client.post("/api/ki/anfrage", json={"anweisung": "Format", "text": "Thema", **extra}, headers=auth(token))


def test_ausgeschaltet_geht_nichts_raus(client, db, teacher_token, stub):
    r = _frage(client, teacher_token)
    assert r.status_code == 403 and "nicht eingeschaltet" in r.json()["detail"]


def test_ohne_bestaetigung_geht_nichts_raus(client, db, teacher_token, stub):
    _an(db)
    r = _frage(client, teacher_token)
    assert r.status_code == 403 and "bestätigen" in r.json()["detail"]
    assert "messages" not in stub


def test_bestaetigen_dann_geht_es_und_einmal_reicht(client, db, teacher, teacher_token, stub):
    _an(db)
    s = client.get("/api/ki/status", headers=auth(teacher_token)).json()
    assert s["aktiv"] and not s["bestaetigt"] and s["bilder"]
    assert len(s["hinweis"]["punkte"]) == 4

    assert client.post("/api/ki/einwilligung", json={"version": "alt"}, headers=auth(teacher_token)).status_code == 409
    assert client.post("/api/ki/einwilligung", json={"version": ki_router.KI_HINWEIS_VERSION},
                       headers=auth(teacher_token)).status_code == 200
    assert _frage(client, teacher_token).status_code == 200
    assert _frage(client, teacher_token).status_code == 200  # zweites Mal ohne neue Bestätigung


def test_neue_hinweisversion_verlangt_neue_bestaetigung(client, db, teacher, teacher_token, stub):
    _an(db)
    db.add(KiEinwilligung(teacher_id=teacher.id, version="2020-01-1"))
    db.commit()
    assert _frage(client, teacher_token).status_code == 403


def test_bilder_werden_geprueft_und_weitergereicht(client, db, teacher, teacher_token, stub):
    _an(db)
    db.add(KiEinwilligung(teacher_id=teacher.id, version=ki_router.KI_HINWEIS_VERSION))
    db.commit()
    assert _frage(client, teacher_token, bilder=["http://boese.example/x.png"]).status_code == 422
    assert _frage(client, teacher_token, bilder=[BILD] * (ki_router.MAX_BILDER + 1)).status_code == 422
    r = _frage(client, teacher_token, bilder=[BILD])
    assert r.status_code == 200 and stub["mit_bild"] is True
    assert stub["messages"][1]["content"][1]["image_url"]["url"] == BILD


def test_schueler_und_gaeste_haben_keinen_zugang(client, db):
    assert client.get("/api/ki/status").status_code == 401


def test_lehrkraft_darf_admin_nicht(client, db, teacher_token):
    assert client.put("/api/ki/admin", json={"enabled": True}, headers=auth(teacher_token)).status_code == 403
    assert client.get("/api/ki/admin", headers=auth(teacher_token)).status_code == 403


def test_admin_setzt_schalter_schluessel_und_kette(client, db, admin_token):
    kette = [{"model": "google/gemma-4-31b-it:free", "bezahlt": False, "bild": True}]
    r = client.put("/api/ki/admin", json={"enabled": True, "api_key": "sk-or-test", "kette": kette},
                   headers=auth(admin_token))
    assert r.status_code == 200 and r.json()["enabled"] and r.json()["key_gesetzt"]
    row = db.get(SchoolSettings, 1)
    assert row.ki_api_key_enc.startswith("enc:") and "sk-or-test" not in row.ki_api_key_enc
    assert "sk-or-test" not in r.text                       # der Schlüssel kommt nie zurück
    # Schlüssel None lässt ihn stehen, "" löscht
    client.put("/api/ki/admin", json={"enabled": False}, headers=auth(admin_token))
    assert db.get(SchoolSettings, 1).ki_api_key_enc
    client.put("/api/ki/admin", json={"api_key": ""}, headers=auth(admin_token))
    db.expire_all()
    assert db.get(SchoolSettings, 1).ki_api_key_enc == ""


def test_admin_kette_wird_geprueft(client, db, admin_token):
    doppelt = [{"model": "a:free"}, {"model": "a:free"}]
    assert client.put("/api/ki/admin", json={"kette": doppelt}, headers=auth(admin_token)).status_code == 422
    assert client.put("/api/ki/admin", json={"kette": [{"model": "a b"}]}, headers=auth(admin_token)).status_code == 422


def test_admin_sieht_sperren(client, db, admin_token):
    _an(db)
    ki.sperren("a:free", "HTTP 429")
    sp = client.get("/api/ki/admin", headers=auth(admin_token)).json()["sperren"]
    assert sp[0]["modell"] == "a:free" and sp[0]["noch_sekunden"] > 3500
    assert client.delete("/api/ki/admin/sperren", headers=auth(admin_token)).status_code == 200
    assert client.get("/api/ki/admin", headers=auth(admin_token)).json()["sperren"] == []


# ── PDF direkt ──────────────────────────────────────────────────────────────

PDF = "data:application/pdf;base64,JVBERi0xLjQ="
KP = [{"model": "a:free", "bild": True}, {"model": "p", "bild": True, "pdf": True, "bezahlt": True}]


def test_pdf_geht_nur_an_modelle_die_pdfs_lesen():
    res, aufrufe = _lauf(KP, {"p": _ok("ok")}, mit_bild=True, mit_pdf=True)
    assert aufrufe == ["p"] and res["modell"] == "p"


def test_pdf_ohne_faehiges_modell_wird_klar_abgelehnt():
    with pytest.raises(ki.KiFehler) as e:
        _lauf([{"model": "a:free", "bild": True}], {}, mit_bild=True, mit_pdf=True)
    assert e.value.status == 422 and "PDFs" in e.value.detail


def test_status_pdf_direkt_nur_wenn_die_ganze_bildkette_es_kann(client, db, teacher_token):
    _an(db, [{"model": "p", "bild": True, "pdf": True}])
    assert client.get("/api/ki/status", headers=auth(teacher_token)).json()["pdf_direkt"] is True
    _an(db, [{"model": "p", "bild": True, "pdf": True}, {"model": "a:free", "bild": True}])
    assert client.get("/api/ki/status", headers=auth(teacher_token)).json()["pdf_direkt"] is False
    _an(db, [{"model": "t", "bild": False}])   # ohne Bildmodell gibt es nichts direkt zu schicken
    assert client.get("/api/ki/status", headers=auth(teacher_token)).json()["pdf_direkt"] is False


def test_pdf_wird_als_datei_weitergereicht_und_geprueft(client, db, teacher, teacher_token, stub):
    _an(db, [{"model": "p", "bild": True, "pdf": True}])
    db.add(KiEinwilligung(teacher_id=teacher.id, version=ki_router.KI_HINWEIS_VERSION))
    db.commit()
    assert _frage(client, teacher_token, pdfs=["http://x/y.pdf"]).status_code == 422
    assert _frage(client, teacher_token, pdfs=[PDF] * (ki_router.MAX_PDFS + 1)).status_code == 422
    r = _frage(client, teacher_token, pdfs=[PDF])
    assert r.status_code == 200 and stub["mit_pdf"] is True and stub["mit_bild"] is True
    teil = stub["messages"][1]["content"][1]
    assert teil["type"] == "file" and teil["file"]["file_data"] == PDF
