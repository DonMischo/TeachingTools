"""Tickets (Anlegen, Stimme, Rechte) und Wiki (Markdown-Seiten, Vorlage, Import)."""
from api.tests.conftest import auth
from api.tests.test_maus import als, schueler
from api.tests.test_maus_ausbau import _zweite_lehrkraft


def _ticket(**rest) -> dict:
    d = {"art": "fehler", "prio": "dringend", "titel": "Knopf fehlt", "text": "Im **Kalender**.", "bereich": "Kalender"}
    d.update(rest)
    return d


def test_ticket_anlegen_und_stimme_umschalten(client, db, teacher_token):
    h = auth(teacher_token)
    t = client.post("/api/tickets", json=_ticket(), headers=h)
    assert t.status_code == 201, t.text
    tid = t.json()["id"]
    assert t.json()["status"] == "offen" and t.json()["eigen"] is True

    client.cookies.clear()
    ada = schueler(db)
    r = client.post(f"/api/tickets/{tid}/stimme", headers=als(ada))
    assert r.json()["stimmen"] == 1 and r.json()["gestimmt"] is True
    client.cookies.clear()
    assert client.post(f"/api/tickets/{tid}/stimme", headers=h).json()["stimmen"] == 2
    client.cookies.clear()
    r = client.post(f"/api/tickets/{tid}/stimme", headers=als(ada))
    assert r.json()["stimmen"] == 1 and r.json()["gestimmt"] is False


def test_ticket_ungueltig_und_anonym(client, teacher_token):
    h = auth(teacher_token)
    assert client.post("/api/tickets", json=_ticket(prio="egal"), headers=h).status_code == 422
    assert client.post("/api/tickets", json=_ticket(art="x"), headers=h).status_code == 422
    assert client.post("/api/tickets", json=_ticket(titel="  "), headers=h).status_code == 422
    client.cookies.clear()
    assert client.get("/api/tickets").status_code == 401


def test_ticket_nur_eigenes_aendern_status_nur_admin(client, db, teacher_token, admin_token):
    tid = client.post("/api/tickets", json=_ticket(), headers=auth(teacher_token)).json()["id"]
    client.cookies.clear()
    bert = _zweite_lehrkraft(db)
    assert client.put(f"/api/tickets/{tid}", json=_ticket(titel="Fremd"), headers=als(bert, "teacher")).status_code == 403
    assert client.delete(f"/api/tickets/{tid}", headers=als(bert, "teacher")).status_code == 403
    client.cookies.clear()
    assert client.patch(f"/api/tickets/{tid}", json={"status": "erledigt"}, headers=auth(teacher_token)).status_code == 403
    client.cookies.clear()
    r = client.patch(f"/api/tickets/{tid}", json={"status": "in_arbeit", "prio": "nice", "antwort": "Schaue ich mir an."},
                     headers=auth(admin_token))
    assert r.status_code == 200
    assert (r.json()["status"], r.json()["prio"], r.json()["antwort"]) == ("in_arbeit", "nice", "Schaue ich mir an.")
    assert client.delete(f"/api/tickets/{tid}", headers=auth(admin_token)).status_code == 204


def test_ticket_mit_stimmen_loeschen(client, teacher_token):
    h = auth(teacher_token)
    tid = client.post("/api/tickets", json=_ticket(), headers=h).json()["id"]
    client.post(f"/api/tickets/{tid}/stimme", headers=h)
    assert client.delete(f"/api/tickets/{tid}", headers=h).status_code == 204
    assert client.get("/api/tickets", headers=h).json() == []


def test_wiki_anlegen_lesen_aendern(client, db, teacher_token):
    h = auth(teacher_token)
    r = client.post("/api/wiki", json={"titel": "Über Größen", "kategorie": "Mathe", "inhalt": "# Hallo"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["slug"] == "ueber-groessen"
    assert client.post("/api/wiki", json={"titel": "Über Größen"}, headers=h).json()["slug"] == "ueber-groessen-2"

    client.cookies.clear()
    ada = schueler(db)
    assert client.get("/api/wiki/ueber-groessen", headers=als(ada)).json()["inhalt"] == "# Hallo"
    assert client.post("/api/wiki", json={"titel": "Schüler"}, headers=als(ada)).status_code == 403
    assert client.put("/api/wiki/ueber-groessen", json={"titel": "x"}, headers=als(ada)).status_code == 403

    client.cookies.clear()
    bert = _zweite_lehrkraft(db)
    r = client.put("/api/wiki/ueber-groessen", json={"titel": "Über Größen", "inhalt": "neu"}, headers=als(bert, "teacher"))
    assert r.json()["inhalt"] == "neu" and r.json()["darf_loeschen"] is False
    assert client.delete("/api/wiki/ueber-groessen", headers=als(bert, "teacher")).status_code == 403
    client.cookies.clear()
    assert client.delete("/api/wiki/ueber-groessen", headers=h).status_code == 204


def test_wiki_vorlage_import_und_export(client, teacher_token):
    h = auth(teacher_token)
    vorlage = client.get("/api/wiki/vorlage", headers=h).json()
    assert "**fett**" in vorlage["seiten"][0]["inhalt"]
    r = client.post("/api/wiki/import", json=vorlage, headers=h)
    assert r.status_code == 200 and r.json()[0]["slug"] == "beispielseite"
    # gleicher Titel überschreibt statt zu verdoppeln
    vorlage["seiten"][0]["inhalt"] = "anders"
    client.post("/api/wiki/import", json=vorlage, headers=h)
    assert len(client.get("/api/wiki", headers=h).json()) == 1
    export = client.get("/api/wiki/beispielseite/export", headers=h).json()
    assert export == {"seiten": [{"titel": "Beispielseite", "kategorie": "Anleitungen", "inhalt": "anders", "feature": ""}]}
    assert client.post("/api/wiki/import", json={"seiten": []}, headers=h).status_code == 422


def test_admin_board_pflegt_notizen_und_felder(client, teacher_token, admin_token):
    client.cookies.clear()
    tid = client.post("/api/tickets", json=_ticket(), headers=auth(teacher_token)).json()["id"]
    assert client.patch(f"/api/tickets/{tid}", json={"notizen": []}, headers=auth(teacher_token)).status_code == 403
    client.cookies.clear()
    r = client.patch(f"/api/tickets/{tid}", headers=auth(admin_token), json={
        "bereich": "Simulationen", "art": "verbesserung",
        "notizen": [{"t": "nachstellen", "done": True}, {"t": "beheben"}]})
    assert r.status_code == 200, r.text
    j = r.json()
    assert (j["bereich"], j["art"], j["titel"]) == ("Simulationen", "verbesserung", "Knopf fehlt")
    assert j["notizen"] == [{"t": "nachstellen", "done": True}, {"t": "beheben", "done": False}]


def test_zeiterfassung_nur_admin(client, db, teacher_token, admin_token):
    client.cookies.clear()
    tid = client.post("/api/tickets", json=_ticket(), headers=auth(teacher_token)).json()["id"]
    assert client.post(f"/api/tickets/{tid}/uhr/start", headers=auth(teacher_token)).status_code == 403
    client.cookies.clear()
    h = auth(admin_token)
    r = client.post(f"/api/tickets/{tid}/uhr/start", headers=h).json()
    assert r["uhr_seit"] is not None and len(r["zeiten"]) == 1
    # zweiter Start legt keine zweite laufende Uhr an
    assert len(client.post(f"/api/tickets/{tid}/uhr/start", headers=h).json()["zeiten"]) == 1
    r = client.post(f"/api/tickets/{tid}/uhr/stopp", headers=h).json()
    assert r["uhr_seit"] is None and r["zeit_minuten"] == 1
    # von Hand nachtragen
    zeiten = r["zeiten"] + [{"start": "2026-11-29T10:00:00Z", "minuten": 45, "notiz": "Recherche"}]
    r = client.patch(f"/api/tickets/{tid}", json={"zeiten": zeiten}, headers=h).json()
    assert r["zeit_minuten"] == 46
    # Lehrkraft sieht keine Zeiten
    client.cookies.clear()
    t = client.get("/api/tickets", headers=auth(teacher_token)).json()[0]
    assert t["zeiten"] == [] and t["zeit_minuten"] == 0


def test_export_import_gleicht_ab(client, db, teacher_token, admin_token):
    client.cookies.clear()
    h = auth(admin_token)
    a = client.post("/api/tickets", json=_ticket(titel="Alpha"), headers=h).json()
    client.post("/api/tickets", json=_ticket(titel="Beta"), headers=h)
    datei = client.get("/api/tickets/export", headers=h).json()
    assert datei["format"] == "tt-tickets" and len(datei["tickets"]) == 2
    assert client.get("/api/tickets/export", headers=auth(teacher_token)).status_code in (401, 403)
    client.cookies.clear()

    # unverändert zurück: nichts doppelt
    r = client.post("/api/tickets/import", json=datei, headers=h).json()
    assert r == {"neu": [], "aktualisiert": [], "lokal_neuer": [], "gleich": 2}

    # zu Hause bearbeitet (neuer), plus ein neues Ticket und Zeit; Titel-Treffer ohne uid
    alpha = next(t for t in datei["tickets"] if t["titel"] == "Alpha")
    alpha.update(status="erledigt", geaendert_am="2099-01-01T00:00:00Z",
                 zeiten=[{"start": "2026-11-29T10:00:00Z", "minuten": 30, "notiz": ""}])
    datei["tickets"].append({**alpha, "uid": "andere-uid", "titel": "  beta ", "status": "offen",
                             "geaendert_am": "2000-01-01T00:00:00Z", "zeiten": []})
    datei["tickets"].append({**alpha, "uid": "neu-1", "titel": "Gamma", "zeiten": []})
    probe = client.post("/api/tickets/import?probe=true", json=datei, headers=h).json()
    assert probe["neu"] == ["Gamma"] and probe["aktualisiert"] == ["Alpha"]
    assert probe["lokal_neuer"] == ["  beta "]
    assert len(client.get("/api/tickets", headers=h).json()) == 2  # Probe schreibt nichts

    client.post("/api/tickets/import", json=datei, headers=h)
    liste = {t["titel"]: t for t in client.get("/api/tickets", headers=h).json()}
    assert set(liste) == {"Alpha", "Beta", "Gamma"}
    assert liste["Alpha"]["status"] == "erledigt" and liste["Alpha"]["zeit_minuten"] == 30
    assert liste["Beta"]["status"] == "offen" and liste["Gamma"]["autor"]
    # Zeiten nicht doppelt beim zweiten Import
    client.post("/api/tickets/import", json=datei, headers=h)
    assert next(t for t in client.get("/api/tickets", headers=h).json() if t["id"] == a["id"])["zeit_minuten"] == 30


def test_feature_auswahl_und_feld(client, db, teacher_token):
    client.cookies.clear()
    ada = schueler(db)
    liste = client.get("/api/tickets/features", headers=als(ada)).json()
    ids = {f["id"] for f in liste}
    assert {"tickets", "wiki", "schriftlich"} <= ids
    assert all(f["gruppe"] for f in liste)
    client.cookies.clear()
    h = auth(teacher_token)
    t = client.post("/api/tickets", json=_ticket(feature="schriftlich"), headers=h).json()
    assert t["feature"] == "schriftlich"
    datei = client.get("/api/tickets/export", headers=h)  # Lehrkraft darf nicht exportieren
    assert datei.status_code == 403
    assert client.put(f"/api/tickets/{t['id']}", json=_ticket(feature=""), headers=h).json()["feature"] == ""


def test_wiki_seite_zum_feature(client, db, teacher_token):
    h = auth(teacher_token)
    assert client.get("/api/wiki/feature/caputh", headers=h).status_code == 404
    client.post("/api/wiki/import", headers=h, json={"seiten": [{"titel": "Caputh", "inhalt": "Quiz", "feature": "caputh"}]})
    client.cookies.clear()
    ada = schueler(db)
    r = client.get("/api/wiki/feature/caputh", headers=als(ada))
    assert r.status_code == 200 and r.json()["slug"] == "caputh" and r.json()["feature"] == "caputh"


def test_bereiche_zum_wiederverwenden(client, db, teacher_token):
    h = auth(teacher_token)
    for b in ("Neue Spiele", "Kalender", "", "Neue Spiele", "bilder"):
        assert client.post("/api/tickets", json=_ticket(bereich=b), headers=h).status_code == 201
    assert client.get("/api/tickets/bereiche", headers=h).json() == ["bilder", "Kalender", "Neue Spiele"]
    client.cookies.clear()
    assert client.get("/api/tickets/bereiche", headers=als(schueler(db))).status_code == 200


def test_wiki_startinhalt_nur_bei_leerem_wiki(client, db, teacher_token, tmp_path):
    import json
    from api.seed import WIKI_JSON, wiki_startinhalt

    datei = tmp_path / "wiki.json"
    datei.write_text(json.dumps({"seiten": [
        {"titel": "Überblick", "kategorie": "Grundlagen", "inhalt": "# Hallo", "feature": ""},
        {"titel": "Karten", "kategorie": "Werkzeuge", "inhalt": "Text", "feature": "karten"},
    ]}), encoding="utf-8")
    assert wiki_startinhalt(db, datei) == 2
    r = client.get("/api/wiki/feature/karten", headers=auth(teacher_token))
    assert r.status_code == 200 and r.json()["autor"] == "TT"
    assert wiki_startinhalt(db, datei) == 0  # schon gefüllt: nichts überschreiben
    assert wiki_startinhalt(db, tmp_path / "fehlt.json") == 0
    assert WIKI_JSON.exists()  # die echte Datei liegt im Repo


PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 20


def test_screenshots_anhaengen_zeigen_aufraeumen(client, db, teacher_token, tmp_path, monkeypatch):
    from api.routers import tickets
    monkeypatch.setattr(tickets, "ORDNER", tmp_path)
    h = auth(teacher_token)
    hoch = lambda daten, name="image.png": client.post("/api/tickets/bilder", files={"file": (name, daten)}, headers=h)
    assert hoch(b"<html>").status_code == 400
    a, b = hoch(PNG).json()["datei"], hoch(PNG, "x.txt").json()["datei"]
    assert a.endswith(".png") and b.endswith(".png") and a != b

    assert client.post("/api/tickets", json=_ticket(bilder=["../geheim.png"]), headers=h).status_code == 422
    assert client.post("/api/tickets", json=_ticket(bilder=["0" * 32 + ".png"]), headers=h).status_code == 422
    t = client.post("/api/tickets", json=_ticket(bilder=[a, b]), headers=h).json()
    assert t["bilder"] == [a, b]

    r = client.get(f"/api/tickets/bilder/{a}", headers=h)
    assert r.status_code == 200 and r.content == PNG and r.headers["content-type"] == "image/png"
    client.cookies.clear()
    assert client.get(f"/api/tickets/bilder/{a}").status_code == 401

    # Entfernt → Datei weg; Löschen des Tickets räumt den Rest auf
    r = client.put(f"/api/tickets/{t['id']}", json=_ticket(bilder=[b]), headers=h)
    assert r.json()["bilder"] == [b] and not (tmp_path / a).exists()
    client.cookies.clear()
    assert client.delete(f"/api/tickets/{t['id']}", headers=h).status_code == 204
    assert not (tmp_path / b).exists()


def test_screenshot_eines_anderen_tickets_bleibt(client, db, teacher_token, tmp_path, monkeypatch):
    """Wer einen fremden Bildnamen in sein Ticket schreibt und es löscht, löscht das Bild nicht mit."""
    from api.routers import tickets
    monkeypatch.setattr(tickets, "ORDNER", tmp_path)
    h = auth(teacher_token)
    a = client.post("/api/tickets/bilder", files={"file": ("a.png", PNG)}, headers=h).json()["datei"]
    client.post("/api/tickets", json=_ticket(bilder=[a]), headers=h)
    zwei = client.post("/api/tickets", json=_ticket(titel="Kopie", bilder=[a]), headers=h).json()
    client.cookies.clear()
    client.delete(f"/api/tickets/{zwei['id']}", headers=h)
    assert (tmp_path / a).exists()
