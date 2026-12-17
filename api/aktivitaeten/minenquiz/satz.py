"""Prüfung eines Minen-Quiz-Fragensatzes (Spiegel von frontend/src/lib/minenquiz/fragen.ts).

Eine Frage hat eine oder mehrere richtige Antworten; mit falschen Antworten wird
sie zur Auswahlfrage, ohne zur Freitextfrage. ``stufe`` 1–3 ist die Schwierigkeit.
Geprüft wird alles auf einmal, damit die Fehlerliste vollständig ist. Ids dürfen
fehlen (dann ``f1``, ``f2`` …), vorhandene müssen eindeutig sein.
"""
import json

from ..karteikarten.satz import SatzFehler, pruefe_fach, pruefe_titel  # dieselben Grenzen für Titel und Fach

MAX_BYTES = 200_000
MAX_FRAGEN = 200
MAX_TEXT = 400
MAX_ANTWORT = 200
MAX_ANTWORTEN = 8

__all__ = ["SatzFehler", "pruefe_fach", "pruefe_inhalt", "pruefe_titel"]


def _text(roh, n: int) -> str:
    return " ".join(str(roh).split())[:n] if roh is not None else ""


def _liste(roh, was: str, fehler: list[str], nr: int) -> list[str]:
    if roh is None:
        return []
    if not isinstance(roh, list):
        fehler.append(f"Frage {nr}: »{was}« ist eine Liste")
        return []
    out = [_text(x, MAX_ANTWORT) for x in roh if isinstance(x, str)]
    out = [x for x in out if x]
    if len(out) > MAX_ANTWORTEN:
        fehler.append(f"Frage {nr}: höchstens {MAX_ANTWORTEN} Antworten in »{was}«")
    return out[:MAX_ANTWORTEN]


def pruefe_inhalt(roh) -> dict:
    if not isinstance(roh, dict):
        raise SatzFehler(["Der Inhalt ist ein JSON-Objekt"])
    if len(json.dumps(roh, ensure_ascii=False)) > MAX_BYTES:
        raise SatzFehler(["Der Satz ist zu groß"])
    fragen_roh = roh.get("fragen")
    if not isinstance(fragen_roh, list) or not fragen_roh:
        raise SatzFehler(["Mindestens eine Frage ist nötig"])
    if len(fragen_roh) > MAX_FRAGEN:
        raise SatzFehler([f"Höchstens {MAX_FRAGEN} Fragen"])
    fehler: list[str] = []
    fragen: list[dict] = []
    ids: set[str] = set()
    for i, f in enumerate(fragen_roh, 1):
        if not isinstance(f, dict):
            fehler.append(f"Frage {i}: kein Objekt")
            continue
        text = _text(f.get("text"), MAX_TEXT)
        richtig = _liste(f.get("richtig"), "richtig", fehler, i)
        falsch = _liste(f.get("falsch"), "falsch", fehler, i)
        if not text:
            fehler.append(f"Frage {i}: »text« fehlt")
        if not richtig:
            fehler.append(f"Frage {i}: mindestens eine richtige Antwort fehlt")
        stufe = f.get("stufe", 2)
        if isinstance(stufe, bool) or stufe not in (1, 2, 3):
            fehler.append(f"Frage {i}: »stufe« ist 1, 2 oder 3")
            stufe = 2
        fid = _text(f.get("id"), 40) or f"f{i}"
        if fid in ids:
            fehler.append(f"Frage {i}: die Id »{fid}« gibt es schon")
        ids.add(fid)
        fragen.append({"id": fid, "text": text, "richtig": richtig, "falsch": falsch, "stufe": int(stufe)})
    if fehler:
        raise SatzFehler(fehler)
    return {"fragen": fragen}
