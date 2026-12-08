"""Pixel-Studio: Projektbibliothek für Konten und Gäste."""
from api.auth import create_access_token, hash_password
from api.models import Student
from .conftest import auth

PNG = "data:image/png;base64,AAAA"


def _daten(b=4, h=4, n=1) -> dict:
    return {"breite": b, "hoehe": h, "bilder": [[0] * (b * h) for _ in range(n)]}


def _schueler(db, name="Ada") -> str:
    s = Student(vorname=name, nachname="Lovelace", klasse="9b", active=True, username=f"{name.lower()}.l",
                password_hash=hash_password("x"))
    db.add(s)
    db.flush()
    return create_access_token({"sub": str(s.id), "type": "student"})


def _sitzung(client, token, tool="pixel") -> str:
    return client.post("/api/tool-sessions", json={"tool_slug": tool}, headers=auth(token)).json()["code"]


def _gast(client, token, code, name="Mia") -> str:
    client.patch("/api/guest/allow", json={"code": code, "tool": "simulation", "allow": True}, headers=auth(token))
    gast = client.post("/api/guest/join", json={"code": code, "tool": "simulation", "name": name}).json()["token"]
    client.cookies.clear()
    return gast


def _neu(client, tok, name="Bild", **kw):
    return client.post("/api/pixel/projekte", json={"name": name, "daten": _daten(), **kw}, headers=auth(tok))


def test_schueler_crud(client, db, teacher_token):
    tok = _schueler(db)
    client.cookies.clear()
    r = _neu(client, tok, "  Katze ", vorschau=PNG)
    assert r.status_code == 200, r.text
    p = r.json()
    assert p["name"] == "Katze" and (p["breite"], p["hoehe"], p["bilder"]) == (4, 4, 1)
    pid = p["id"]
    assert [x["id"] for x in client.get("/api/pixel/projekte", headers=auth(tok)).json()] == [pid]
    assert client.get(f"/api/pixel/projekte/{pid}", headers=auth(tok)).json()["daten"] == _daten()
    r = client.put(f"/api/pixel/projekte/{pid}", json={"name": "Hund", "daten": _daten(8, 8, 3)}, headers=auth(tok))
    assert r.status_code == 200 and r.json()["name"] == "Hund"
    assert (r.json()["breite"], r.json()["bilder"]) == (8, 3)
    assert client.delete(f"/api/pixel/projekte/{pid}", headers=auth(tok)).status_code == 200
    assert client.get(f"/api/pixel/projekte/{pid}", headers=auth(tok)).status_code == 404


def test_fremder_schueler_hat_keinen_zugriff(client, db, teacher_token):
    a, b = _schueler(db, "Ada"), _schueler(db, "Bea")
    client.cookies.clear()
    pid = _neu(client, a).json()["id"]
    assert client.get(f"/api/pixel/projekte/{pid}", headers=auth(b)).status_code == 404
    assert client.put(f"/api/pixel/projekte/{pid}", json={"name": "x"}, headers=auth(b)).status_code == 404
    assert client.delete(f"/api/pixel/projekte/{pid}", headers=auth(b)).status_code == 404
    assert client.get("/api/pixel/projekte", headers=auth(b)).json() == []


def test_validierung(client, db, teacher_token):
    tok = _schueler(db)
    client.cookies.clear()
    url = "/api/pixel/projekte"
    assert client.post(url, json={"name": "x", "daten": _daten(513, 4)}, headers=auth(tok)).status_code == 400
    # Szenen bis 512 je Seite sind erlaubt
    assert client.post(url, json={"name": "x", "daten": _daten(480, 270)}, headers=auth(tok)).status_code < 300
    assert client.post(url, json={"name": "x", "daten": _daten(4, 4, 65)}, headers=auth(tok)).status_code == 400
    assert client.post(url, json={"name": "x", "daten": {"breite": 4}}, headers=auth(tok)).status_code == 400
    assert client.post(url, json={"name": " ", "daten": _daten()}, headers=auth(tok)).status_code == 400
    assert client.post(url, json={"name": "x" * 81, "daten": _daten()}, headers=auth(tok)).status_code == 400
    assert _neu(client, tok, vorschau="http://x/y.png").status_code == 400
    assert _neu(client, tok, vorschau=PNG + "A" * 150_000).status_code == 400
    gross = _daten()
    gross["extra"] = "a" * 1_600_000
    assert client.post(url, json={"name": "x", "daten": gross}, headers=auth(tok)).status_code in (400, 413)


def test_vorlage_der_lehrkraft(client, db, teacher_token):
    pid = _neu(client, teacher_token, "Vorlage").json()["id"]
    r = client.put(f"/api/pixel/projekte/{pid}", json={"geteilt": True}, headers=auth(teacher_token))
    assert r.status_code == 200 and r.json()["geteilt"] is True
    tok = _schueler(db)
    client.cookies.clear()
    vor = client.get("/api/pixel/vorlagen", headers=auth(tok)).json()
    assert [v["id"] for v in vor] == [pid] and vor[0]["besitzer"]
    assert client.get(f"/api/pixel/projekte/{pid}", headers=auth(tok)).status_code == 200
    assert client.put(f"/api/pixel/projekte/{pid}", json={"name": "x"}, headers=auth(tok)).status_code == 404
    assert client.get("/api/pixel/projekte", headers=auth(tok)).json() == []


def test_schueler_darf_nicht_teilen(client, db, teacher_token):
    tok = _schueler(db)
    client.cookies.clear()
    pid = _neu(client, tok).json()["id"]
    r = client.put(f"/api/pixel/projekte/{pid}", json={"geteilt": True}, headers=auth(tok))
    assert r.status_code == 403


def test_gast_projekte_und_vorlagen(client, teacher_token):
    vorl = _neu(client, teacher_token, "Vorlage").json()["id"]
    client.put(f"/api/pixel/projekte/{vorl}", json={"geteilt": True}, headers=auth(teacher_token))
    code = _sitzung(client, teacher_token)
    g1 = _gast(client, teacher_token, code, "Mia")
    g2 = _gast(client, teacher_token, code, "Noah")
    base = f"/api/pixel/sitzung/{code}"
    r = client.post(f"{base}/projekte", json={"name": "Mias Bild", "daten": _daten()}, headers=auth(g1))
    assert r.status_code == 200, r.text
    pid = r.json()["id"]
    assert [p["id"] for p in client.get(f"{base}/projekte", headers=auth(g1)).json()] == [pid]
    assert client.get(f"{base}/projekte", headers=auth(g2)).json() == []
    assert client.get(f"{base}/projekte/{pid}", headers=auth(g2)).status_code == 404
    assert client.put(f"{base}/projekte/{pid}", json={"name": "x"}, headers=auth(g2)).status_code == 404
    assert client.delete(f"{base}/projekte/{pid}", headers=auth(g2)).status_code == 404
    assert [v["id"] for v in client.get(f"{base}/vorlagen", headers=auth(g1)).json()] == [vorl]
    assert client.get(f"{base}/projekte/{vorl}", headers=auth(g1)).status_code == 200
    assert client.put(f"{base}/projekte/{vorl}", json={"name": "x"}, headers=auth(g1)).status_code == 404
    assert client.put(f"{base}/projekte/{pid}", json={"geteilt": True}, headers=auth(g1)).status_code == 403
    assert client.put(f"{base}/projekte/{pid}", json={"name": "Neu"}, headers=auth(g1)).json()["name"] == "Neu"
    assert client.delete(f"{base}/projekte/{pid}", headers=auth(g1)).status_code == 200


def test_gast_in_geschlossener_sitzung(client, db, teacher_token):
    code = _sitzung(client, teacher_token)
    g = _gast(client, teacher_token, code)
    base = f"/api/pixel/sitzung/{code}"
    pid = client.post(f"{base}/projekte", json={"name": "a", "daten": _daten()}, headers=auth(g)).json()["id"]
    from api.models import ToolSession
    db.query(ToolSession).filter_by(code=code).one().status = "closed"
    db.flush()
    client.cookies.clear()
    assert client.post(f"{base}/projekte", json={"name": "b", "daten": _daten()}, headers=auth(g)).status_code == 403
    assert client.put(f"{base}/projekte/{pid}", json={"name": "c"}, headers=auth(g)).status_code == 403
    assert client.delete(f"{base}/projekte/{pid}", headers=auth(g)).status_code == 403


def test_falsches_werkzeug(client, teacher_token):
    code = _sitzung(client, teacher_token, tool="leben")
    r = client.get(f"/api/pixel/sitzung/{code}/projekte", headers=auth(teacher_token))
    assert r.status_code == 400
    assert client.get("/api/pixel/sitzung/ZZZZZZ/projekte", headers=auth(teacher_token)).status_code == 404


# ── Vorschläge für die Bibliothek ─────────────────────────────────────────────

def _lehrkraft(db, vorname="Bert") -> str:
    from api.models import Teacher
    t = Teacher(first_name=vorname, last_name="Beispiel", active=True, password_hash=hash_password("x"), role="teacher")
    db.add(t)
    db.flush()
    return create_access_token({"sub": str(t.id), "type": "teacher"})


def _vorschlag(client, code, tok, pid):
    client.cookies.clear()
    return client.post(f"/api/pixel/sitzung/{code}/vorschlaege", json={"projekt_id": pid}, headers=auth(tok))


def test_vorschlag_nur_fuer_die_lehrkraft_der_sitzung_bis_zur_freigabe(client, db, teacher_token):
    code = _sitzung(client, teacher_token)
    gast = _gast(client, teacher_token, code, "Mia")
    pid = client.post(f"/api/pixel/sitzung/{code}/projekte", json={"name": "Drache", "daten": _daten(4, 4, 2), "vorschau": PNG},
                      headers=auth(gast)).json()["id"]
    r = _vorschlag(client, code, gast, pid)
    assert r.status_code == 201, r.text
    vid = r.json()["id"]
    assert _vorschlag(client, code, gast, pid).status_code == 409  # wartet schon

    # noch nicht in der Bibliothek, und eine fremde Lehrkraft sieht nichts
    assert client.get(f"/api/pixel/sitzung/{code}/vorlagen", headers=auth(gast)).json() == []
    fremd = _lehrkraft(db)
    client.cookies.clear()
    assert client.get("/api/pixel/vorschlaege", headers=auth(fremd)).json() == []
    assert client.get(f"/api/pixel/vorschlaege/{vid}", headers=auth(fremd)).status_code == 404
    assert client.post(f"/api/pixel/vorschlaege/{vid}/entscheidung", json={"annehmen": True}, headers=auth(fremd)).status_code == 404

    # die Lehrkraft der Sitzung sieht ihn samt allen Bildern
    offen = client.get("/api/pixel/vorschlaege", headers=auth(teacher_token)).json()
    assert [(v["id"], v["autor"], v["code"], v["bilder"]) for v in offen] == [(vid, "Mia", code, 2)]
    assert len(client.get(f"/api/pixel/vorschlaege/{vid}", headers=auth(teacher_token)).json()["daten"]["bilder"]) == 2

    # Änderungen nach dem Vorschlagen zählen nicht (eingefrorene Kopie)
    client.put(f"/api/pixel/sitzung/{code}/projekte/{pid}", json={"daten": _daten(8, 8, 1)}, headers=auth(gast))
    client.cookies.clear()
    r = client.post(f"/api/pixel/vorschlaege/{vid}/entscheidung", json={"annehmen": True}, headers=auth(teacher_token))
    assert r.status_code == 200 and r.json()["status"] == "angenommen"
    vorlagen = client.get(f"/api/pixel/sitzung/{code}/vorlagen", headers=auth(gast)).json()
    assert [(v["name"], v["autor"], v["breite"], v["bilder"]) for v in vorlagen] == [("Drache", "Mia", 4, 2)]
    assert client.post(f"/api/pixel/vorschlaege/{vid}/entscheidung", json={"annehmen": False}, headers=auth(teacher_token)).status_code == 409
    assert [v["status"] for v in client.get(f"/api/pixel/sitzung/{code}/vorschlaege", headers=auth(gast)).json()] == ["angenommen"]


def test_abgelehnt_loescht_die_bilddaten(client, db, teacher_token):
    from api.models import PixelVorschlag
    code = _sitzung(client, teacher_token)
    gast = _gast(client, teacher_token, code)
    pid = client.post(f"/api/pixel/sitzung/{code}/projekte", json={"name": "Quatsch", "daten": _daten(), "vorschau": PNG},
                      headers=auth(gast)).json()["id"]
    vid = _vorschlag(client, code, gast, pid).json()["id"]
    client.cookies.clear()
    r = client.post(f"/api/pixel/vorschlaege/{vid}/entscheidung", json={"annehmen": False}, headers=auth(teacher_token))
    assert r.json()["status"] == "abgelehnt"
    v = db.get(PixelVorschlag, vid)
    db.refresh(v)
    assert v.daten == {} and v.vorschau is None
    assert client.get(f"/api/pixel/vorschlaege/{vid}", headers=auth(teacher_token)).status_code == 404
    assert client.get(f"/api/pixel/sitzung/{code}/vorlagen", headers=auth(gast)).json() == []


def test_vorschlag_nur_eigene_projekte_und_nicht_von_lehrkraeften(client, db, teacher_token):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    pid = client.post(f"/api/pixel/sitzung/{code}/projekte", json={"name": "x", "daten": _daten()}, headers=auth(mia)).json()["id"]
    assert _vorschlag(client, code, ben, pid).status_code == 404
    tpid = _neu(client, teacher_token).json()["id"]
    assert _vorschlag(client, code, teacher_token, tpid).status_code == 400
    # Schüler·innen dürfen keine offenen Vorschläge anderer abrufen oder entscheiden
    vid = _vorschlag(client, code, mia, pid).json()["id"]
    schueler = _schueler(db)
    client.cookies.clear()
    assert client.get("/api/pixel/vorschlaege", headers=auth(schueler)).status_code == 403
    assert client.post(f"/api/pixel/vorschlaege/{vid}/entscheidung", json={"annehmen": True}, headers=auth(schueler)).status_code == 403


def _challenge(client, code, tok, **kw):
    body = {"thema": "Drache", "breite": 4, "hoehe": 4, **kw}
    return client.post(f"/api/pixel/sitzung/{code}/challenges", json=body, headers=auth(tok))


def _bild(client, code, tok, name="Bild", b=4, h=4, palette=None):
    d = _daten(b, h)
    if palette is not None:
        d["palette"] = palette
    return client.post(f"/api/pixel/sitzung/{code}/projekte", json={"name": name, "daten": d, "vorschau": PNG},
                       headers=auth(tok)).json()["id"]


def test_challenge_ablauf(client, db, teacher_token):
    code = _sitzung(client, teacher_token)
    mia, ben = _gast(client, teacher_token, code, "Mia"), _gast(client, teacher_token, code, "Ben")
    assert _challenge(client, code, mia).status_code == 403
    r = _challenge(client, code, teacher_token)
    assert r.status_code == 201, r.text
    cid = r.json()["id"]
    url = f"/api/pixel/sitzung/{code}/challenges/{cid}"

    # Größe muss passen, nur eigene Projekte, Lehrkraft reicht nicht ein
    falsch = _bild(client, code, mia, b=8, h=8)
    assert client.post(f"{url}/einreichen", json={"projekt_id": falsch}, headers=auth(mia)).status_code == 400
    pm, pb = _bild(client, code, mia, "Mias Drache"), _bild(client, code, ben, "Bens Drache")
    assert client.post(f"{url}/einreichen", json={"projekt_id": pb}, headers=auth(mia)).status_code == 404
    assert client.post(f"{url}/einreichen", json={"projekt_id": pm}, headers=auth(teacher_token)).status_code == 400
    r = client.post(f"{url}/einreichen", json={"projekt_id": pm}, headers=auth(mia))
    assert r.status_code == 200 and r.json()["eingereicht"]
    client.post(f"{url}/einreichen", json={"projekt_id": pb}, headers=auth(ben))

    # während »offen« sieht man nur das eigene Bild; abstimmen geht noch nicht
    liste = client.get(f"/api/pixel/sitzung/{code}/challenges", headers=auth(mia)).json()[0]
    assert liste["anzahl"] == 2 and [e["name"] for e in liste["eintraege"]] == ["Mias Drache"]
    eid_b = [e["id"] for e in client.get(f"/api/pixel/sitzung/{code}/challenges", headers=auth(ben)).json()[0]["eintraege"]][0]
    assert client.post(f"{url}/stimme", json={"einreichung_id": eid_b}, headers=auth(mia)).status_code == 409

    # Abstimmung: anonyme Galerie, nicht fürs eigene Bild, nur eine Stimme
    assert client.patch(url, json={"status": "abstimmung"}, headers=auth(mia)).status_code == 403
    assert client.patch(url, json={"status": "abstimmung"}, headers=auth(teacher_token)).status_code == 200
    gal = client.get(f"/api/pixel/sitzung/{code}/challenges", headers=auth(mia)).json()[0]["eintraege"]
    assert len(gal) == 2 and all(e["autor"] is None and e["stimmen"] is None for e in gal)
    eid_m = next(e["id"] for e in gal if e["meins"])
    assert client.post(f"{url}/stimme", json={"einreichung_id": eid_m}, headers=auth(mia)).status_code == 400
    assert client.post(f"{url}/stimme", json={"einreichung_id": eid_b}, headers=auth(mia)).json()["meine_stimme"] == eid_b
    client.post(f"{url}/stimme", json={"einreichung_id": eid_b}, headers=auth(mia))  # nochmal zählt nicht doppelt
    assert client.post(f"{url}/einreichen", json={"projekt_id": pm}, headers=auth(mia)).status_code == 409

    # beendet: Namen und Stimmen, sortiert
    client.patch(url, json={"status": "beendet"}, headers=auth(teacher_token))
    erg = client.get(f"/api/pixel/sitzung/{code}/challenges", headers=auth(ben)).json()[0]["eintraege"]
    assert [(e["autor"], e["stimmen"]) for e in erg] == [("Ben", 1), ("Mia", 0)]
    assert client.delete(url, headers=auth(teacher_token)).status_code == 200
    assert client.get(f"/api/pixel/sitzung/{code}/challenges", headers=auth(mia)).json() == []


def test_challenge_farben(client, teacher_token):
    code = _sitzung(client, teacher_token)
    mia = _gast(client, teacher_token, code, "Mia")
    assert _challenge(client, code, teacher_token, palette=["rot"]).status_code == 400
    cid = _challenge(client, code, teacher_token, max_farben=2, palette=["#000000", "#FFFFFF", "#ff0000"]).json()["id"]
    url = f"/api/pixel/sitzung/{code}/challenges/{cid}/einreichen"
    zu_viele = _bild(client, code, mia, palette=["#000000", "#ffffff", "#ff0000"])
    fremd = _bild(client, code, mia, palette=["#000000", "#00ff00"])
    gut = _bild(client, code, mia, palette=["#000000", "#ffffff"])
    assert client.post(url, json={"projekt_id": zu_viele}, headers=auth(mia)).status_code == 400
    assert client.post(url, json={"projekt_id": fremd}, headers=auth(mia)).status_code == 400
    assert client.post(url, json={"projekt_id": gut}, headers=auth(mia)).status_code == 200
    assert client.delete(url, headers=auth(mia)).json()["eingereicht"] is False


def test_lospec_ueber_den_server(client, teacher_token, monkeypatch):
    import httpx
    from api.routers import pixel

    class Antwort:
        def __init__(self, code, j):
            self.status_code, self._j = code, j

        def json(self):
            return self._j

    def holen(url, timeout):
        if "fehlt" in url:
            return Antwort(404, {})
        return Antwort(200, {"name": "Testpalette", "colors": ["000000", "FFFFFF", "kaputt"]})

    monkeypatch.setattr(httpx, "get", holen)
    pixel._lospec_cache.clear()
    r = client.get("/api/pixel/lospec/test-4", headers=auth(teacher_token))
    assert r.status_code == 200 and r.json() == {"name": "Testpalette", "colors": ["000000", "FFFFFF"]}
    assert client.get("/api/pixel/lospec/fehlt", headers=auth(teacher_token)).status_code == 404
    assert client.get("/api/pixel/lospec/Böse..", headers=auth(teacher_token)).status_code == 400
    client.cookies.clear()
    assert client.get("/api/pixel/lospec/test-4").status_code == 401
