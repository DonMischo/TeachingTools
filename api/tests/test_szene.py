"""Szene statt Bild (api/szene.py) in Caputh und TaskCrawler, mit Antworten per Klick."""
import json

from api import szene
from api.routers.capuths import _parse_caputh_json, _question_answering_msg, _question_preview_msg
from api.routers.exitgame import _task_errors

PARALLELE = {"art": "skizze", "skizze": {"strecken": [
    {"a": {"x": 0, "y": 0}, "b": {"x": 8, "y": 0}, "ende": "gerade", "text": "g"},
    {"a": {"x": 0, "y": 2}, "b": {"x": 8, "y": 2}, "ende": "gerade", "id": "h"},
    {"a": {"x": 0, "y": 4}, "b": {"x": 8, "y": 2.5}, "ende": "gerade", "id": "k"},
]}}

KLICK_FRAGE = {
    "type": "single", "question": "Welche Gerade ist parallel zu g?", "szene": PARALLELE,
    "answers": [{"text": "h", "correct": True, "ziel": "h"}, {"text": "k", "correct": False, "ziel": "k"}],
}


def test_skizze_ist_gueltig_und_kennt_ihre_ziele():
    assert szene.szene_fehler(PARALLELE, "q") == []
    assert szene.ziel_ids(PARALLELE) == {"h", "k"}


def test_graph_braucht_terme():
    assert szene.szene_fehler({"art": "graph", "terme": [{"term": "x^2", "id": "f"}], "x": [-3, 3]}, "q") == []
    assert szene.szene_fehler({"art": "graph", "terme": []}, "q")
    assert szene.szene_fehler({"art": "graph", "terme": [{"term": "x"}], "x": [3, -3]}, "q")


def test_unbekannte_art_und_kaputte_teile():
    assert "gibt es nicht" in szene.szene_fehler({"art": "foto"}, "q")[0]
    assert szene.szene_fehler({"art": "skizze", "skizze": {"strecken": [{"a": {"x": 0}}]}}, "q")
    assert szene.szene_fehler({"art": "skizze", "skizze": {"strecken": [
        {"a": {"x": 0, "y": 0}, "b": {"x": 1, "y": 0}, "ende": "pfeil"}]}}, "q")


def test_klickziele_muessen_es_geben():
    assert szene.klick_fehler(PARALLELE, KLICK_FRAGE["answers"], "q") == []
    fehler = szene.klick_fehler(PARALLELE, [{"text": "x", "ziel": "z"}], "q")
    assert "gibt es in der Szene nicht" in fehler[0]
    assert "alle Antworten" in szene.klick_fehler(PARALLELE, [{"text": "h", "ziel": "h"}, {"text": "k"}], "q")[0]
    assert szene.klick_fehler(None, [{"text": "h", "ziel": "h"}], "q")


def test_caputh_nimmt_szene_und_ziele_an_und_schickt_sie_mit(db):
    from api.models import Quiz, QuizQuestion, QuizAnswer
    _, fragen = _parse_caputh_json({"title": "Geo", "questions": [KLICK_FRAGE]})
    assert fragen[0]["szene"] == PARALLELE
    assert [a["ziel"] for a in fragen[0]["answers"]] == ["h", "k"]

    quiz = Quiz(title="Geo", max_points=2, time_limit_default=20)
    db.add(quiz)
    db.flush()
    qd = dict(fragen[0])
    antworten = qd.pop("answers")
    q = QuizQuestion(quiz_id=quiz.id, **qd)
    db.add(q)
    db.flush()
    for a in antworten:
        db.add(QuizAnswer(question_id=q.id, **a))
    db.flush()
    db.refresh(q)
    assert _question_preview_msg(q, 0, 1, 20)["szene"] == PARALLELE
    msg = _question_answering_msg(q, 20)
    assert msg["szene"] == PARALLELE
    assert sorted(a["ziel"] for a in msg["answers"]) == ["h", "k"]
    # die Lösung reist nicht mit
    assert all("correct" not in a for a in msg["answers"])


def test_caputh_lehnt_falsches_ziel_ab():
    import pytest
    kaputt = json.loads(json.dumps(KLICK_FRAGE))
    kaputt["answers"][1]["ziel"] = "nirgends"
    with pytest.raises(ValueError, match="nirgends"):
        _parse_caputh_json({"title": "Geo", "questions": [kaputt]})


def test_caputh_export_behaelt_szene_und_ziele(client, teacher_token):
    h = {"Authorization": f"Bearer {teacher_token}"}
    r = client.post("/api/capuths/upload", headers=h, files={"file": (
        "q.json", json.dumps({"title": "Geo", "max_points": 2, "questions": [KLICK_FRAGE]}).encode(), "application/json")})
    assert r.status_code == 201, r.text
    export = client.get(f"/api/capuths/{r.json()['id']}/export", headers=h).json()
    frage = export["questions"][0]
    assert frage["szene"] == PARALLELE
    assert [a.get("ziel") for a in frage["answers"]] == ["h", "k"]


def test_taskcrawler_aufgabe_mit_szene():
    task = {"kind": "single", "question": "Parallel zu g?", "szene": PARALLELE,
            "answers": KLICK_FRAGE["answers"]}
    assert _task_errors(task, "t") == []
    task["answers"] = [{"text": "h", "correct": True, "ziel": "x"}]
    assert any("gibt es in der Szene nicht" in f for f in _task_errors(task, "t"))


def test_kueste_als_szene_mit_klickzielen():
    k = {"art": "kueste", "kueste": "kreide", "ziele": ["kliff", "kehle"]}
    assert szene.szene_fehler(k, "q") == []
    assert szene.ziel_ids(k) == {"kliff", "kehle"}
    assert szene.klick_fehler(k, [{"text": "Hohlkehle", "ziel": "kehle"}, {"text": "Kliff", "ziel": "kliff"}], "q") == []
    assert szene.szene_fehler({"art": "kueste", "kueste": "fjord"}, "q")
    assert szene.szene_fehler({"art": "kueste", "kueste": "flach", "ziele": ["Düne!"]}, "q")


def test_neue_szenen_arten_und_ihre_ziele():
    pse = {"art": "pse", "ausschnitt": "haupt", "ziele": ["Cl", "Na"]}
    dia = {"art": "diagramm", "typ": "saeulen", "werte": [{"name": "Mathe", "wert": 7, "id": "mathe"}, {"name": "Sport", "wert": 9}]}
    pc = {"art": "pc", "geraet": "pc", "ziele": ["cpu", "ram"]}
    vul = {"art": "vulkan", "typ": "schicht", "ziele": ["schlot"]}
    bild = {"art": "bild", "src": "/uploads/quizzes/zelle.png", "flaechen": [
        {"id": "kern", "form": "rechteck", "x": 40, "y": 40, "w": 20, "h": 20},
        {"id": "wand", "form": "vieleck", "pts": [[0, 0], [100, 0], [100, 5]]}]}
    for s in (pse, dia, pc, vul, bild):
        assert szene.szene_fehler(s, "q") == [], s["art"]
    assert szene.ziel_ids(pse) == {"Cl", "Na"}
    assert szene.ziel_ids(dia) == {"mathe"}
    assert szene.ziel_ids(bild) == {"kern", "wand"}


def test_neue_szenen_lehnen_falsches_ab():
    assert szene.szene_fehler({"art": "pc", "geraet": "toaster"}, "q")
    assert szene.szene_fehler({"art": "vulkan", "typ": "schlamm"}, "q")
    assert szene.szene_fehler({"art": "diagramm", "typ": "saeulen", "werte": []}, "q")
    assert szene.szene_fehler({"art": "diagramm", "typ": "torte", "werte": [{"name": "a", "wert": 1}]}, "q")
    # nur hochgeladene Bilder oder https — kein javascript: oder fremdes http
    assert szene.szene_fehler({"art": "bild", "src": "javascript:alert(1)", "flaechen": []}, "q")
    assert szene.szene_fehler({"art": "bild", "src": "/uploads/x.png", "flaechen": [{"id": "a", "form": "kreis"}]}, "q")
