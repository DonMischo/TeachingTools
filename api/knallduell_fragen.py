"""Prüfung eines Fragensatzes für das Knall-Duell (gespeichert und live verteilt).

Dasselbe JSON geht in die Datenbank (KnallduellFragensatz.daten) und über den
Live-Raum an den Server-Spielleiter. Was unbekannt ist, fällt weg, Texte
werden gekürzt, ein zu großer Satz wird abgelehnt.

Eigene Form (Spiegel von frontend/src/lib/knallduell/fragen.ts):

    {"titel": "Bruchrechnen", "info": "…",
     "fragen": [{"frage": "1/2 + 1/4 = ?", "antworten": ["3/4", "2/6", "1/6"],
                 "richtig": 0}]}

``richtig`` ist der Index der richtigen Antwort (ab 0) oder eine Liste davon —
dann zählt jede der genannten. 2 bis 4 Antworten, damit die Tasten 1–4 und die
vier Antwortfarben reichen.

Auch eine Caputh-Datei (``title`` + ``questions``, Export aus
/api/capuths/{id}/export) wird angenommen: Fragen vom Typ single, multi und
true_false werden übernommen, alle anderen (Umfrage, Sortieren, Zeitstrahl,
Karte …) übersprungen.
"""
import json

MAX_BYTES = 200_000
MAX_FRAGEN = 300
MAX_FRAGE = 300
MAX_ANTWORT = 120
MAX_TITEL = 120
MAX_INFO = 500


class FragenFehler(ValueError):
    pass


def _text(roh, max_len: int) -> str:
    return " ".join(str(roh).split())[:max_len] if roh is not None else ""


def _richtig_liste(roh, n: int, wo: str) -> list[int]:
    werte = roh if isinstance(roh, list) else [roh]
    out: list[int] = []
    for w in werte:
        if isinstance(w, bool) or not isinstance(w, int):
            raise FragenFehler(f"{wo}: 'richtig' muss eine Zahl (Index ab 0) oder eine Liste davon sein")
        if not 0 <= w < n:
            raise FragenFehler(f"{wo}: 'richtig' = {w} gibt es nicht (Antworten 0 bis {n - 1})")
        if w not in out:
            out.append(w)
    if not out:
        raise FragenFehler(f"{wo}: keine richtige Antwort angegeben")
    return sorted(out)


def _frage(roh, i: int) -> dict:
    wo = f"Frage {i + 1}"
    if not isinstance(roh, dict):
        raise FragenFehler(f"{wo}: muss ein Objekt sein")
    text = _text(roh.get("frage"), MAX_FRAGE)
    if not text:
        raise FragenFehler(f"{wo}: 'frage' fehlt")
    antworten = roh.get("antworten")
    if not isinstance(antworten, list) or not 2 <= len(antworten) <= 4:
        raise FragenFehler(f"{wo}: 2 bis 4 'antworten' nötig")
    antworten = [_text(a, MAX_ANTWORT) for a in antworten]
    if any(not a for a in antworten):
        raise FragenFehler(f"{wo}: leere Antwort")
    richtig = _richtig_liste(roh.get("richtig"), len(antworten), wo)
    return {"frage": text, "antworten": antworten, "richtig": richtig[0] if len(richtig) == 1 else richtig}


def aus_caputh(daten: dict) -> dict:
    """Caputh-Upload-Format → eigene Form. Unpassende Fragetypen fallen weg."""
    fragen = []
    for q in daten.get("questions") or []:
        if not isinstance(q, dict):
            continue
        typ = q.get("type", "single")
        text = q.get("question") or q.get("question_text")
        if typ not in ("single", "multi", "true_false") or not text:
            continue
        roh = [a for a in (q.get("answers") or []) if isinstance(a, dict)]
        if typ == "true_false" and not roh:
            continue
        antworten = [str(a.get("text", "")) for a in roh]
        richtig = [j for j, a in enumerate(roh) if a.get("correct")]
        # Mehr als vier Antworten: die richtigen behalten, mit falschen auffüllen.
        if len(antworten) > 4:
            behalten = (richtig + [j for j in range(len(antworten)) if j not in richtig])[:4]
            behalten.sort()
            richtig = [behalten.index(j) for j in richtig if j in behalten]
            antworten = [antworten[j] for j in behalten]
        if len(antworten) < 2 or not richtig or not all(a.strip() for a in antworten):
            continue
        fragen.append({"frage": text, "antworten": antworten, "richtig": richtig})
    return {"titel": daten.get("title") or "Aus Caputh", "info": daten.get("description") or "", "fragen": fragen}


def pruefe_fragensatz(daten) -> dict:
    if not isinstance(daten, dict):
        raise FragenFehler("Ein Fragensatz ist ein JSON-Objekt")
    if len(json.dumps(daten, ensure_ascii=False)) > MAX_BYTES:
        raise FragenFehler("Der Fragensatz ist zu groß")
    if "fragen" not in daten and isinstance(daten.get("questions"), list):
        daten = aus_caputh(daten)
    titel = _text(daten.get("titel"), MAX_TITEL)
    if not titel:
        raise FragenFehler("'titel' fehlt")
    fragen = daten.get("fragen")
    if not isinstance(fragen, list) or not fragen:
        raise FragenFehler("Mindestens eine Frage nötig ('fragen')")
    if len(fragen) > MAX_FRAGEN:
        raise FragenFehler(f"Höchstens {MAX_FRAGEN} Fragen")
    out = {"titel": titel, "fragen": [_frage(f, i) for i, f in enumerate(fragen)]}
    info = _text(daten.get("info"), MAX_INFO)
    if info:
        out["info"] = info
    return out


def richtige(frage: dict) -> set[int]:
    r = frage["richtig"]
    return set(r) if isinstance(r, list) else {r}
