"""Bestiarium: der gemeinsame Raum »ALLE« und das Tauschen (live) mit Liste, Anfrage, Gebot, Sperre und Zustimmung."""
from datetime import datetime, timedelta, timezone

import pytest

from api.routers import bestiarium as B
from api.routers import bestiarium_tauschen as T

from .conftest import auth

RAUM = "/api/bestiarium/raum"


def _url(rest: str, code: str = "ALLE") -> str:
    return f"/api/bestiarium/{code}/{rest}"


@pytest.fixture
def uhr(monkeypatch):
    jetzt = [datetime(2026, 12, 18, 10, 0, tzinfo=timezone.utc)]
    monkeypatch.setattr(B, "_jetzt", lambda: jetzt[0])
    monkeypatch.setattr(T, "_jetzt", lambda: jetzt[0])

    def vor(s: float):
        jetzt[0] += timedelta(seconds=s)
    return vor


@pytest.fixture
def paar(client, teacher_token, admin_token):
    """Zwei Konten im gemeinsamen Raum: Lehrkraft (ich) und Admin (du)."""
    client.cookies.clear()
    return auth(teacher_token), auth(admin_token)


def test_alle_mit_konto_im_selben_raum(client, paar):
    ich, du = paar
    a, b = client.get(RAUM, headers=ich).json(), client.get(RAUM, headers=du).json()
    assert a == b == {"code": "ALLE"}
    # ohne Anmeldung kein Raum
    assert client.get(RAUM).status_code == 401


def test_raum_ist_nicht_die_sitzung_der_lehrkraft(client, paar):
    ich, _ = paar
    eigene = client.post("/api/tool-sessions", json={"tool_slug": "bestiarium"}, headers=ich).json()["code"]
    assert eigene != client.get(RAUM, headers=ich).json()["code"]


def test_duell_liste_gilt_ueber_klassen_hinweg(client, paar, uhr):
    ich, du = paar
    client.get(RAUM, headers=ich)
    client.post(_url("duell/liste"), json={"stufe": 2}, headers=ich)
    gesehen = client.get(_url("welt"), headers=du).json()["duell"]["liste"]
    assert [x["name"] for x in gesehen] and not gesehen[0]["meins"]


def _offen(client, ich, du):
    """Beide im Raum, du steht auf der Liste, ich frage an, du sagst zu: das Fenster ist offen."""
    client.get(RAUM, headers=ich)
    client.post(_url("tauschen/liste"), headers=du)
    wid = client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"][0]["id"]
    p = client.post(_url(f"tauschen/fragen/{wid}"), headers=ich).json()
    client.post(_url(f"tauschen/{p['id']}/zusagen"), headers=du)
    return p["id"]


def test_anfrage_kommt_in_der_welt_des_anderen_an(client, paar, uhr):
    ich, du = paar
    client.get(RAUM, headers=ich)
    client.post(_url("tauschen/liste"), headers=du)
    liste = client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"]
    assert len(liste) == 1 and not liste[0]["meins"]
    p = client.post(_url(f"tauschen/fragen/{liste[0]['id']}"), headers=ich).json()
    assert p["status"] == "angefragt" and p["seite"] == 0 and p["rest"] > 0
    meine = client.get(_url("welt"), headers=du).json()["tauschen"]
    assert meine["partie"]["status"] == "angefragt" and meine["partie"]["seite"] == 1 and meine["liste"] == []


def test_voller_ablauf_bis_zum_tausch(client, paar, uhr):
    ich, du = paar
    pid = _offen(client, ich, du)
    assert client.get(_url(f"tauschen/{pid}"), headers=ich).json()["status"] == "offen"
    client.post(_url(f"tauschen/{pid}/gebot"), json={"karten": ["kobold", "elf"]}, headers=ich)
    client.post(_url(f"tauschen/{pid}/gebot"), json={"karten": ["drache"]}, headers=du)
    # zustimmen geht erst, wenn beide gesperrt haben
    assert client.post(_url(f"tauschen/{pid}/ok"), json={"ok": True}, headers=ich).status_code == 409
    client.post(_url(f"tauschen/{pid}/fest"), json={"fest": True}, headers=ich)
    assert client.post(_url(f"tauschen/{pid}/ok"), json={"ok": True}, headers=ich).status_code == 409
    client.post(_url(f"tauschen/{pid}/fest"), json={"fest": True}, headers=du)
    client.post(_url(f"tauschen/{pid}/ok"), json={"ok": True}, headers=ich)
    s = client.get(_url(f"tauschen/{pid}"), headers=du).json()
    assert s["status"] == "offen" and s["er"]["ok"] and not s["ich"]["ok"] and s["er"]["gebot"] == ["kobold", "elf"]
    client.post(_url(f"tauschen/{pid}/ok"), json={"ok": True}, headers=du)
    assert client.get(_url(f"tauschen/{pid}"), headers=ich).json()["status"] == "getauscht"
    # abholen: genau einmal, mit dem, was man gibt und bekommt
    assert client.post(_url(f"tauschen/{pid}/abholen"), headers=ich).json() == {"gibt": ["kobold", "elf"], "erhaelt": ["drache"]}
    assert client.post(_url(f"tauschen/{pid}/abholen"), headers=ich).status_code == 409
    # wer noch nicht abgeholt hat, sieht es in der Welt (falls er das Fenster zu hatte)
    offen = client.get(_url("welt"), headers=du).json()["tauschen"]["partie"]
    assert offen["status"] == "getauscht" and not offen["ich"]["abgeholt"]
    assert client.post(_url(f"tauschen/{pid}/abholen"), headers=du).json() == {"gibt": ["drache"], "erhaelt": ["kobold", "elf"]}
    assert client.get(_url("welt"), headers=du).json()["tauschen"]["partie"] is None


def test_aenderung_loest_sperren_und_zusagen(client, paar, uhr):
    ich, du = paar
    pid = _offen(client, ich, du)
    for wer, karte in ((ich, "kobold"), (du, "drache")):
        client.post(_url(f"tauschen/{pid}/gebot"), json={"karten": [karte]}, headers=wer)
        client.post(_url(f"tauschen/{pid}/fest"), json={"fest": True}, headers=wer)
    client.post(_url(f"tauschen/{pid}/ok"), json={"ok": True}, headers=ich)
    # du änderst dein Gebot: alles ist wieder offen, auch meine Zusage
    client.post(_url(f"tauschen/{pid}/gebot"), json={"karten": ["drache", "elf"]}, headers=du)
    s = client.get(_url(f"tauschen/{pid}"), headers=ich).json()
    assert s["status"] == "offen" and not s["ich"]["fest"] and not s["er"]["fest"] and not s["ich"]["ok"] and not s["er"]["ok"]
    # Sperre lösen nimmt die Zusage der anderen Seite zurück
    client.post(_url(f"tauschen/{pid}/fest"), json={"fest": True}, headers=ich)
    client.post(_url(f"tauschen/{pid}/fest"), json={"fest": True}, headers=du)
    client.post(_url(f"tauschen/{pid}/ok"), json={"ok": True}, headers=du)
    client.post(_url(f"tauschen/{pid}/fest"), json={"fest": False}, headers=ich)
    assert not client.get(_url(f"tauschen/{pid}"), headers=ich).json()["er"]["ok"]


def test_gebot_regeln(client, paar, uhr):
    ich, du = paar
    pid = _offen(client, ich, du)
    assert client.post(_url(f"tauschen/{pid}/fest"), json={"fest": True}, headers=ich).status_code == 422   # leeres Gebot
    assert client.post(_url(f"tauschen/{pid}/gebot"), json={"karten": ["a", "a"]}, headers=ich).status_code == 422
    assert client.post(_url(f"tauschen/{pid}/gebot"), json={"karten": list("abcdefg")}, headers=ich).status_code == 422


def test_ablehnen_abbrechen_und_doppelt(client, paar, uhr):
    ich, du = paar
    client.get(RAUM, headers=ich)
    client.post(_url("tauschen/liste"), headers=du)
    wid = client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"][0]["id"]
    pid = client.post(_url(f"tauschen/fragen/{wid}"), headers=ich).json()["id"]
    # nur die angefragte Seite lehnt ab; die fragende zieht zurück
    assert client.post(_url(f"tauschen/{pid}/ablehnen"), headers=ich).status_code == 409
    assert client.post(_url(f"tauschen/{pid}/ablehnen"), headers=du).json()["status"] == "abgelehnt"
    assert client.get(_url("welt"), headers=ich).json()["tauschen"]["partie"] is None
    # neu: du setzt dich wieder auf die Liste, ich frage an und ziehe zurück
    client.post(_url("tauschen/liste"), headers=du)
    wid = client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"][0]["id"]
    pid = client.post(_url(f"tauschen/fragen/{wid}"), headers=ich).json()["id"]
    assert client.post(_url(f"tauschen/{pid}/abbrechen"), headers=ich).json()["status"] == "abgebrochen"
    assert client.post(_url(f"tauschen/{pid}/zusagen"), headers=du).status_code == 409


def test_nur_ein_fenster_zugleich_und_nicht_mit_sich_selbst(client, paar, uhr):
    ich, du = paar
    pid = _offen(client, ich, du)
    assert client.post(_url("tauschen/liste"), headers=ich).status_code == 409
    client.post(_url(f"tauschen/{pid}/abbrechen"), headers=ich)
    client.post(_url("tauschen/liste"), headers=ich)
    mein = client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"][0]["id"]
    assert client.post(_url(f"tauschen/fragen/{mein}"), headers=ich).status_code == 400


def test_fremde_sehen_das_fenster_nicht(client, paar, uhr, db):
    from api.tests.test_maus import als
    from api.tests.test_maus_ausbau import _schueler_mit_klasse
    from api.models import Class
    ich, du = paar
    pid = _offen(client, ich, du)
    k = Class(code="9z", display_name="Klasse 9z")
    db.add(k)
    db.flush()
    dritte = als(_schueler_mit_klasse(db, k))
    assert client.get(_url(f"tauschen/{pid}"), headers=dritte).status_code == 404


def test_frist_verpasst_und_fenster_verlassen(client, paar, uhr):
    ich, du = paar
    client.get(RAUM, headers=ich)
    client.post(_url("tauschen/liste"), headers=du)
    wid = client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"][0]["id"]
    pid = client.post(_url(f"tauschen/fragen/{wid}"), headers=ich).json()["id"]
    uhr(T.ANFRAGE_S + 1)
    assert client.get(_url(f"tauschen/{pid}"), headers=ich).json()["status"] == "verfallen"
    # offenes Fenster: Wer nicht mehr abfragt, ist nach WEG_S weg; das Fenster bricht ab
    pid = _offen(client, ich, du)
    uhr(T.WEG_S - 10)
    client.get(_url(f"tauschen/{pid}"), headers=ich)        # ich bin da
    uhr(20)
    s = client.get(_url(f"tauschen/{pid}"), headers=ich).json()
    assert s["status"] == "abgebrochen"


def test_wer_lange_weg_ist_steht_nicht_mehr_in_der_liste(client, paar, uhr):
    ich, du = paar
    client.get(RAUM, headers=ich)
    client.post(_url("tauschen/liste"), headers=du)
    assert len(client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"]) == 1
    uhr(T.LISTE_S + 5)
    assert client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"] == []
    # kommt du zurück (fragt die Welt ab), steht er wieder drin
    client.get(_url("welt"), headers=du)
    assert len(client.get(_url("welt"), headers=ich).json()["tauschen"]["liste"]) == 1


def test_socket_antwortet_auf_ping(client, paar):
    ich, _ = paar
    client.get(RAUM, headers=ich)
    with client.websocket_connect(_url("ws"), headers=ich) as ws:
        ws.send_json({"t": "ping"})
        assert ws.receive_json() == {"t": "pong"}


def test_socket_nur_mit_anmeldung(client, paar):
    from starlette.websockets import WebSocketDisconnect
    ich, _ = paar
    client.get(RAUM, headers=ich)
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(_url("ws")) as ws:
            ws.receive_json()   # der Server hat mit 4001 geschlossen


def test_anklopfen_erreicht_nur_die_genannten(client):
    """Das Anklopfen selbst (der Testclient hat je Socket eine eigene Ereignisschleife, darum mit Attrappen)."""
    import asyncio
    from api import bestiarium_raum as R

    class Attrappe:
        def __init__(self):
            self.gesendet = []

        async def send_json(self, m):
            self.gesendet.append(m)

    a, b = Attrappe(), Attrappe()
    v = R.verbunden("ALLE")
    v.dazu("t1", a)
    v.dazu("s2", b)
    try:
        asyncio.run(R.anklopfen("alle", {"t1"}))
        assert a.gesendet == [{"t": "neu"}] and b.gesendet == []
    finally:
        v.weg("t1", a)
        v.weg("s2", b)
        R.aufgeben("ALLE", v)


def test_socket_meldet_sich_unter_dem_schluessel_der_tabellen_an(client, paar, teacher):
    """Lehrkräfte heißen in den Live-Räumen »l<id>«, in den Tabellen der Welt »t<id>«: Das Anklopfen muss unter dem zweiten ankommen."""
    from api import bestiarium_raum as R
    ich, _ = paar
    client.get(RAUM, headers=ich)
    with client.websocket_connect(_url("ws"), headers=ich) as ws:
        ws.send_json({"t": "ping"})
        ws.receive_json()
        assert R.verbunden("ALLE").keys() == [f"t{teacher.id}"]


def test_welt_kurz_laesst_duelle_und_tauschen_weg(client, paar, uhr):
    ich, _ = paar
    client.get(RAUM, headers=ich)
    voll = client.get(_url("welt"), headers=ich).json()
    kurz = client.get(_url("welt") + "?kurz=1", headers=ich).json()
    assert "duell" in voll and "tauschen" in voll
    assert "duell" not in kurz and "tauschen" not in kurz and {"sperren", "mimiken", "tausch"} <= set(kurz)


@pytest.fixture
def gast(client, db, teacher, paar):
    """Ein Gast aus einer Bestiarium-Sitzung mit geöffnetem Gastzugang (Token nur für den Code dieser Sitzung)."""
    from api.auth import create_guest_token
    from api.models import ToolSession
    s = ToolSession(code="GAST01", tool_slug="bestiarium", ref_id=0, created_by=teacher.id, status="open",
                    allow_guests=True, guests_opened_at=datetime.now(timezone.utc))
    db.add(s)
    db.commit()
    client.cookies.clear()
    return auth(create_guest_token("GAST01", "Gerda Gast"))


def test_gast_ist_im_raum_alle_und_duelliert_mit_einem_konto(client, paar, gast, uhr):
    ich, _ = paar
    client.get(RAUM, headers=ich)
    client.post(_url("duell/liste"), json={"stufe": 1}, headers=ich)
    r = client.get(_url("welt"), headers=gast)
    assert r.status_code == 200, r.text
    liste = r.json()["duell"]["liste"]
    assert len(liste) == 1 and not liste[0]["meins"]
    assert client.post(_url(f"duell/fordern/{liste[0]['id']}"), json={"stufe": 1}, headers=gast).status_code == 200
    # beide Seiten sehen dieselbe Partie
    assert client.get(_url("welt"), headers=ich).json()["duell"]["partie"]["status"] == "angefragt"
    assert client.get(_url("welt"), headers=gast).json()["duell"]["partie"]["gegner"]["name"]


def test_gast_darf_nicht_in_fremde_sitzungen_und_nicht_ohne_bestiarium(client, db, teacher, paar, gast):
    from api.auth import create_guest_token
    from api.models import ToolSession
    # das Token gilt nur für den Raum »ALLE« und die eigene Sitzung, nicht für andere Sitzungen
    db.add(ToolSession(code="ANDER1", tool_slug="bestiarium", ref_id=0, created_by=teacher.id, status="open"))
    db.add(ToolSession(code="ANDER2", tool_slug="maus", ref_id=0, created_by=teacher.id, status="open", allow_guests=True))
    db.commit()
    assert client.get(_url("welt", "ANDER1"), headers=gast).status_code == 401
    # ein Gast einer anderen Sitzung (kein Bestiarium) kommt nicht in den Raum
    assert client.get(_url("welt"), headers=auth(create_guest_token("ANDER2", "Fremd"))).status_code == 401
    assert client.get(_url("welt"), headers=auth(create_guest_token("GIBTSNICHT", "Fremd"))).status_code == 401


def test_gast_socket_im_raum_alle(client, paar, gast):
    from api import bestiarium_raum as R
    token = gast["Authorization"].split()[1]
    with client.websocket_connect(_url("ws") + f"?guest_token={token}") as ws:
        ws.send_json({"t": "ping"})
        assert ws.receive_json() == {"t": "pong"}
        assert [k for k in R.verbunden("ALLE").keys() if k.startswith("g")]
