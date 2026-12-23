"""Hochgeladene Dateien liegen unter derselben Adresse wie die Anwendung. Sie
duerfen dort nie als eigene Seite laufen — sonst handelt ein Skript aus einem
Schueler-Upload mit der Anmeldung der Lehrkraft, die den Link oeffnet."""
import io
import json
import zipfile

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.routing import Mount

from api.auth import create_access_token
from api.main import app
from api.models import Haus, Student
from api.tests.conftest import auth
from api.tests.test_exitgame import SIMPLE_GAME

HTML = b"<script>1</script>"


def test_class_symbol_is_stored_where_it_is_served():
    from api import main
    from api.routers import classes
    assert classes.UPLOAD_DIR.resolve() == main.GFX_DIR.resolve()


def _zip(**dateien) -> bytes:
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        for name, inhalt in dateien.items():
            z.writestr(name, inhalt)
    return b.getvalue()


CAPUTH = json.dumps({"title": "T", "type": "classic", "questions": [
    {"type": "single", "question": "?", "answers": [{"text": "a", "correct": True}, {"text": "b", "correct": False}]}]})


@pytest.fixture()
def schueler_auth(db, klass) -> dict:
    s = Student(nachname="Beispiel", vorname="Bo", klasse=klass.code, class_id=klass.id, active=True)
    db.add(s)
    db.flush()
    return auth(create_access_token({"sub": str(s.id), "type": "student"}))


@pytest.fixture()
def lehrer_auth(teacher) -> dict:
    return auth(create_access_token({"sub": str(teacher.id), "type": "teacher"}))


def test_caputh_zip_keeps_only_images(client, schueler_auth, tmp_path, monkeypatch):
    import api.routers.capuths as router
    monkeypatch.setattr(router, "QUIZ_DATA_ROOT", tmp_path)
    inhalt = _zip(**{"quiz.json": CAPUTH, "gfx/a.png": b"png", "gfx/B.JPG": b"jpg",
                     "gfx/seite.html": HTML, "gfx/x.js": HTML, "gfx/ohne": HTML})
    r = client.post("/api/capuths/upload", headers=schueler_auth, files={"file": ("q.zip", inhalt)})
    assert r.status_code == 201, r.text
    assert sorted(p.name for p in (tmp_path / str(r.json()["id"]) / "gfx").iterdir()) == ["B.JPG", "a.png"]


def test_exitgame_zip_drops_active_files(client, schueler_auth, tmp_path, monkeypatch):
    import api.routers.exitgame as router
    monkeypatch.setattr(router, "EXITGAME_DATA_ROOT", tmp_path)
    inhalt = _zip(**{"taskcrawler.json": json.dumps(SIMPLE_GAME), "assets/a.png": b"png", "assets/b.pdf": b"pdf", "assets/seite.html": HTML})
    r = client.post("/api/exitgames/upload", headers=schueler_auth, files={"file": ("s.zip", inhalt)})
    assert r.status_code == 201, r.text
    assert sorted(p.name for p in (tmp_path / str(r.json()["id"]) / "assets").iterdir()) == ["a.png", "b.pdf"]


@pytest.mark.parametrize("pfad,json_name", [
    ("/api/capuths/upload", "quiz.json"), ("/api/exitgames/upload", "taskcrawler.json"),
    ("/api/challenge/upload", "challenge.json"),
])
def test_zip_bomb_is_refused(client, lehrer_auth, monkeypatch, pfad, json_name):
    """Entscheidend ist die Groesse nach dem Entpacken, nicht die der ZIP-Datei."""
    import api.upload_utils as u
    monkeypatch.setattr(u, "MAX_ZIP_ENTPACKT", 50_000)
    inhalt = _zip(**{json_name: "{}", "gfx/a.png": b"0" * 60_000})
    assert len(inhalt) < 5_000
    r = client.post(pfad, headers=lehrer_auth, files={"file": ("z.zip", inhalt)})
    assert r.status_code == 413, r.text


def test_logo_and_class_symbol_accept_only_images(client, db, admin, klass, tmp_path, monkeypatch):
    import api.routers.classes as classes
    import api.routers.haeuser as haeuser
    monkeypatch.setattr(haeuser, "LOGO_ROOT", tmp_path)
    monkeypatch.setattr(classes, "UPLOAD_DIR", tmp_path)
    haus = Haus(name="Nord")
    db.add(haus)
    db.flush()
    h = auth(create_access_token({"sub": str(admin.id), "type": "teacher"}))
    for pfad in (f"/api/haeuser/{haus.id}/logo", f"/api/classes/{klass.id}/symbol/image"):
        assert client.post(pfad, headers=h, files={"file": ("x.html", HTML, "text/html")}).status_code == 400
        assert client.post(pfad, headers=h, files={"file": ("x.png", b"png", "image/png")}).status_code == 200


def test_served_uploads_cannot_run_as_a_page(tmp_path):
    from api.upload_utils import UploadFiles
    for name in ("a.html", "a.svg", "a.png", "A.PDF"):
        (tmp_path / name).write_bytes(HTML)
    probe = FastAPI()
    probe.mount("/uploads", UploadFiles(directory=str(tmp_path)))
    c = TestClient(probe)
    for name in ("a.html", "a.svg", "a.png"):
        r = c.get(f"/uploads/{name}")
        assert r.status_code == 200 and r.headers["x-content-type-options"] == "nosniff"
        csp = r.headers["content-security-policy"]
        assert "sandbox" in csp and "allow-scripts" not in csp and "default-src 'none'" in csp
    # Chrome zeigt PDFs mit »sandbox« nicht an; auch die 304-Antwort darf die Regel
    # nicht nachreichen, der Browser uebernimmt sie sonst in seinen Zwischenspeicher.
    pdf = c.get("/uploads/A.PDF")
    assert "content-security-policy" not in pdf.headers and pdf.headers["x-content-type-options"] == "nosniff"
    nochmal = c.get("/uploads/A.PDF", headers={"If-None-Match": pdf.headers["etag"]})
    assert nochmal.status_code == 304 and "content-security-policy" not in nochmal.headers


def test_every_upload_folder_is_protected():
    from api.upload_utils import UploadFiles
    ordner = [r for r in app.routes if isinstance(r, Mount) and r.path.startswith("/uploads")]
    assert len(ordner) >= 10
    assert [r.path for r in ordner if not isinstance(r.app, UploadFiles)] == []
