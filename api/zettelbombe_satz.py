"""Prüfung einer Zettelbomben-Vorlage (Import, Export, Live-Raum).

Eine Vorlage ist ein Satz aus Frage-Antwort-Paaren. Dasselbe JSON geht aus dem
Editor in eine Datei und vom Gerät der Lehrkraft in den Live-Raum
(api/aktivitaeten/zettelbombe/live.py); gespeichert wird die Vorlage in der Bibliothek (api/aktivitaeten/zettelbombe/router.py).

Form (Spiegel von frontend/src/lib/zettelbombe/satz.ts):

    {"version": 1, "titel": "Zellbiologie", "fach": "Biologie",
     "paare": [{"id": "p1", "frage": "Wo liegt die Erbsubstanz?", "antwort": "Im Zellkern"}]}

Geprüft wird alles auf einmal, damit die Fehlerliste vollständig ist: wer
importiert, soll nicht Fehler für Fehler suchen müssen. ``id`` darf fehlen
(dann zählt die Stelle: p1, p2 …), vorhandene ``id``s müssen eindeutig sein.
"""
import json

VERSION = 1
MAX_BYTES = 200_000
MAX_PAARE = 200
MAX_FRAGE = 300
MAX_ANTWORT = 200
MAX_TITEL = 120
MAX_FACH = 60


class SatzFehler(ValueError):
    """Fehlerliste (``fehler``) statt nur dem ersten Fehler."""

    def __init__(self, fehler: list[str]):
        super().__init__("; ".join(fehler))
        self.fehler = fehler


def _text(roh, max_len: int) -> str:
    return " ".join(str(roh).split())[:max_len] if roh is not None else ""


def normal(text: str) -> str:
    """Vergleichsform einer Antwort: ohne Groß-/Kleinschreibung und Leerraum."""
    return " ".join(text.split()).casefold()


def pruefe_satz(daten) -> dict:
    if not isinstance(daten, dict):
        raise SatzFehler(["Eine Vorlage ist ein JSON-Objekt"])
    if len(json.dumps(daten, ensure_ascii=False)) > MAX_BYTES:
        raise SatzFehler(["Die Vorlage ist zu groß"])
    fehler: list[str] = []

    version = daten.get("version", VERSION)
    if isinstance(version, bool) or version != VERSION:
        fehler.append(f"'version' {version!r} ist unbekannt (erwartet: {VERSION})")

    titel = _text(daten.get("titel"), MAX_TITEL)
    if not titel:
        fehler.append("'titel' fehlt")

    roh_paare = daten.get("paare")
    paare: list[dict] = []
    if not isinstance(roh_paare, list) or not roh_paare:
        fehler.append("Mindestens ein Paar nötig ('paare')")
    elif len(roh_paare) > MAX_PAARE:
        fehler.append(f"Höchstens {MAX_PAARE} Paare")
    else:
        gesehen: set[str] = set()
        for i, p in enumerate(roh_paare):
            wo = f"Paar {i + 1}"
            if not isinstance(p, dict):
                fehler.append(f"{wo}: muss ein Objekt sein")
                continue
            frage, antwort = _text(p.get("frage"), MAX_FRAGE), _text(p.get("antwort"), MAX_ANTWORT)
            if not frage:
                fehler.append(f"{wo}: 'frage' fehlt")
            if not antwort:
                fehler.append(f"{wo}: 'antwort' fehlt")
            pid = _text(p.get("id"), 40) if p.get("id") is not None else f"p{i + 1}"
            if not pid:
                fehler.append(f"{wo}: 'id' ist leer")
            elif pid in gesehen:
                fehler.append(f"{wo}: 'id' {pid!r} kommt doppelt vor")
            gesehen.add(pid)
            paare.append({"id": pid, "frage": frage, "antwort": antwort})

    if fehler:
        raise SatzFehler(fehler)
    out = {"version": VERSION, "titel": titel, "paare": paare}
    fach = _text(daten.get("fach"), MAX_FACH)
    if fach:
        out["fach"] = fach
    return out
