"""The Mittagsband slide: connection to the Werkstatttool and what /public shows."""
from datetime import date

import httpx
import pytest

from api import mittagsband
from api.models import AdminFeatureGrant, SchoolSettings

from .conftest import auth

URL = "http://werkstatt.test:1337"
KEY = "mb_geheim"
PLAN = {
    "iso_year": 2026, "iso_week": 21,
    "days": [{"day": "Monday", "date": "2026-05-18", "school_free": False, "slots": [
        {"slot": "early", "start": "12:45", "end": "13:25", "angebote": [{
            "subject": "Musik", "name": "Chor", "description": "Singen",
            "teacher": "Lovelace, Ada", "room": "3.13", "closed": False, "cancelled": False,
        }]},
        {"slot": "late", "start": "13:30", "end": "14:10", "angebote": [{
            "subject": "Sport", "name": "Schach", "teacher": "Lovelace, Ada",
        }]},
    ]}],
}


def _status_error(code: int) -> httpx.HTTPStatusError:
    request = httpx.Request("GET", URL)
    return httpx.HTTPStatusError("x", request=request, response=httpx.Response(code, request=request))


@pytest.fixture
def remote(monkeypatch):
    """Stands in for the Werkstatttool: `answer` is returned, or raised if it is
    an exception; `calls` notes what was asked."""
    class Remote:
        answer = PLAN
        calls: list = []

    def load(url, key, year, week):
        Remote.calls.append((url, key, year, week))
        if isinstance(Remote.answer, Exception):
            raise Remote.answer
        return Remote.answer

    def offline(day):
        raise OSError("offline in tests")

    from api.routers import slideshow
    monkeypatch.setattr(mittagsband, "_load", load)
    monkeypatch.setattr(slideshow, "_load_wochenspruch", offline)
    slideshow._WOCHENSPRUCH_CACHE.clear()
    mittagsband.clear_cache()
    Remote.answer, Remote.calls = PLAN, []
    yield Remote
    mittagsband.clear_cache()
    slideshow._WOCHENSPRUCH_CACHE.clear()


def _save(client, token, url=URL, key=KEY):
    client.cookies.clear()
    return client.put("/api/slideshow/mittagsband/connection", headers=auth(token),
                      json={"url": url, "api_key": key})


def _slide(client, kind="mittagsband_frueh"):
    client.cookies.clear()
    return next(i for i in client.get("/api/slideshow/public").json() if i["kind"] == kind)


def test_without_connection_nothing_is_fetched(client, remote):
    assert _slide(client)["mittagsband"] is None
    assert remote.calls == []


def test_save_tests_the_connection_and_hides_the_key(client, db, admin_token, remote):
    r = _save(client, admin_token)
    assert r.json() == {"url": URL, "key_set": True, "ok": True, "message": "Verbindung steht."}
    assert remote.calls == [(URL, KEY, *date.today().isocalendar()[:2])]
    assert KEY not in db.get(SchoolSettings, 1).werkstatt_api_key_enc
    r = client.get("/api/slideshow/mittagsband/connection", headers=auth(admin_token))
    assert KEY not in r.text and r.json()["key_set"] is True


def test_pasted_endpoint_and_kept_key(client, admin_token, remote):
    _save(client, admin_token)
    r = _save(client, admin_token, url=f" {URL}{mittagsband.PLAN_PATH}/ ", key="")
    assert r.json()["url"] == URL and remote.calls[-1][:2] == (URL, KEY)


def test_public_shows_the_plan_and_caches_it(client, admin_token, remote):
    _save(client, admin_token)
    remote.calls.clear()
    assert _slide(client)["mittagsband"]["days"][0]["slots"][0]["angebote"][0]["name"] == "Chor"
    _slide(client)
    assert len(remote.calls) == 1
    assert _slide(client)["duration_seconds"] == 20


def test_each_slide_shows_its_own_sitting(client, admin_token, remote):
    _save(client, admin_token)
    for kind, sitting, name in (("mittagsband_frueh", "early", "Chor"),
                                ("mittagsband_spaet", "late", "Schach"),
                                ("mittagsband_frueh", "early", "Chor")):  # cache stays whole
        slots = _slide(client, kind)["mittagsband"]["days"][0]["slots"]
        assert [(s["slot"], s["angebote"][0]["name"]) for s in slots] == [(sitting, name)]


def test_time_window_is_set_per_slide(client, admin_token, remote):
    _save(client, admin_token)
    early = _slide(client)
    window = {"slot_days": [0, 1, 2, 3, 4], "slot_start": "12:40", "slot_end": "13:25"}
    r = client.patch(f"/api/slideshow/items/{early['id']}", headers=auth(admin_token), json=window)
    assert r.status_code == 200
    assert {k: _slide(client)[k] for k in window} == window
    assert _slide(client, "mittagsband_spaet")["slot_days"] == []


def test_admin_is_told_about_an_empty_sitting(client, admin_token, remote):
    early_only = {**PLAN["days"][0], "slots": PLAN["days"][0]["slots"][:1]}
    remote.answer = {**PLAN, "days": [early_only]}
    _save(client, admin_token)
    items = client.get("/api/slideshow/items", headers=auth(admin_token)).json()
    warnings = {i["kind"]: i["warnings"] for i in items}
    assert warnings["mittagsband_frueh"] == []
    assert warnings["mittagsband_spaet"] == ["Diese Woche keine Angebote"]


def test_closed_groups_stay_off_the_screen(client, admin_token, remote):
    slot = PLAN["days"][0]["slots"][0]
    hidden = {**slot["angebote"][0], "name": "Lerngruppe", "closed": True}
    remote.answer = {**PLAN, "days": [{**PLAN["days"][0], "slots": [
        {**slot, "angebote": [*slot["angebote"], hidden]}]}]}
    _save(client, admin_token)
    angebote = _slide(client)["mittagsband"]["days"][0]["slots"][0]["angebote"]
    assert [a["name"] for a in angebote] == ["Chor"] and "closed" not in angebote[0]


def test_outage_keeps_the_last_plan(client, admin_token, remote, monkeypatch):
    _save(client, admin_token)
    _slide(client)
    monkeypatch.setattr(mittagsband, "TTL_SECONDS", 0)
    remote.answer = httpx.ConnectError("weg")
    assert _slide(client)["mittagsband"]["iso_week"] == 21


@pytest.mark.parametrize("answer,text", [
    (_status_error(401), "abgelehnt"),
    (_status_error(500), "Fehler 500"),
    (httpx.ConnectError("weg"), "nichts erreichbar"),
    (ValueError("kein JSON"), "kein Mittagsband-Plan"),
    ({"detail": "etwas anderes"}, "kein Mittagsband-Plan"),
])
def test_save_says_what_is_wrong(client, admin_token, remote, answer, text):
    remote.answer = answer
    r = _save(client, admin_token)
    assert r.status_code == 200 and r.json()["ok"] is False and text in r.json()["message"]
    assert _slide(client)["mittagsband"] is None
    items = client.get("/api/slideshow/items", headers=auth(admin_token)).json()
    rows = [i for i in items if i["kind"].startswith("mittagsband")]
    assert [r["warnings"] for r in rows] == [["Mittagsband-Plan nicht abrufbar"]] * 2


@pytest.mark.parametrize("url,key", [("ftp://x", KEY), (URL, "")])
def test_save_rejects_incomplete_input(client, admin_token, remote, url, key):
    assert _save(client, admin_token, url=url, key=key).status_code == 400


def test_empty_address_disconnects(client, db, admin_token, remote):
    _save(client, admin_token)
    assert _save(client, admin_token, url="", key="").json()["key_set"] is False
    assert db.get(SchoolSettings, 1).werkstatt_api_key_enc == ""
    assert _slide(client)["mittagsband"] is None


def test_connection_is_for_admins_only(client, db, teacher, teacher_token, remote):
    db.add(AdminFeatureGrant(feature_slug="slideshow", teacher_id=teacher.id))
    db.flush()
    client.cookies.clear()
    assert client.get("/api/slideshow/mittagsband/connection").status_code == 401
    assert _save(client, teacher_token).status_code == 403
    assert client.get("/api/slideshow/mittagsband/connection",
                      headers=auth(teacher_token)).status_code == 403
