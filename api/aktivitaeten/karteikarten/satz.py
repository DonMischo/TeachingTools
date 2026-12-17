"""Prüfung eines Karteikarten-Satzes (Bibliothek und Sitzung).

Spiegel von frontend/src/lib/karteikarten/satz.ts: Eine Karte hat ein Thema,
optional eine Überschrift und ein Symbol sowie eine kurze Liste Fakten. Der
Server prüft das, was ankommt, ebenso streng wie der Editor: ein Satz, der in der
Bibliothek liegt, lässt sich auch im Browser laden und drucken.

Gespeichert wird nur ``{"karten": [...]}``; Titel und Fach stehen als Spalten
am Satz.
"""
import json

MAX_BYTES = 200_000
MAX_KARTEN = 120
MAX_FAKTEN = 8
MAX_THEMA = 40
MAX_UEBERSCHRIFT = 80
MAX_FAKT = 200
MAX_TITEL = 120
MAX_FACH = 60


class SatzFehler(ValueError):
    """Fehlerliste (``fehler``) statt nur dem ersten Fehler."""

    def __init__(self, fehler: list[str]):
        super().__init__("; ".join(fehler))
        self.fehler = fehler


def _text(roh, max_len: int) -> str:
    return " ".join(str(roh).split())[:max_len] if roh is not None else ""


def pruefe_titel(roh) -> str:
    titel = _text(roh, MAX_TITEL)
    if not titel:
        raise SatzFehler(["'titel' fehlt"])
    return titel


def pruefe_fach(roh) -> str:
    return _text(roh, MAX_FACH)


def pruefe_inhalt(roh) -> dict:
    """Karten prüfen und bereinigen. Alle Fehler auf einmal, nichts wird halb übernommen."""
    if not isinstance(roh, dict):
        raise SatzFehler(["'inhalt' ist ein Objekt mit 'karten'"])
    if len(json.dumps(roh, ensure_ascii=False)) > MAX_BYTES:
        raise SatzFehler(["Der Satz ist zu groß"])
    liste = roh.get("karten")
    if not isinstance(liste, list) or not liste:
        raise SatzFehler(["'karten' fehlt oder ist leer"])
    fehler: list[str] = []
    if len(liste) > MAX_KARTEN:
        fehler.append(f"Höchstens {MAX_KARTEN} Karten (hier: {len(liste)})")
    karten: list[dict] = []
    ids: set[str] = set()
    for i, k in enumerate(liste[:MAX_KARTEN]):
        n = f"Karte {i + 1}"
        if not isinstance(k, dict):
            fehler.append(f"{n}: ist kein Objekt")
            continue
        thema = _text(k.get("thema"), MAX_THEMA)
        fakten_roh = k.get("fakten")
        fakten = [_text(f, MAX_FAKT) for f in fakten_roh] if isinstance(fakten_roh, list) else []
        fakten = [f for f in fakten if f]
        if not thema:
            fehler.append(f"{n}: 'thema' fehlt")
        if not fakten:
            fehler.append(f"{n}: mindestens ein Fakt in 'fakten' fehlt")
        if len(fakten) > MAX_FAKTEN:
            fehler.append(f"{n}: höchstens {MAX_FAKTEN} Fakten (hier: {len(fakten)})")
        kid = _text(k.get("id"), 40) or f"k{i + 1}"
        if kid in ids:
            fehler.append(f"{n}: id '{kid}' ist doppelt")
        ids.add(kid)
        icon = "".join(list(str(k.get("icon") or "").strip())[:2])
        karten.append({"id": kid, "thema": thema, "titel": _text(k.get("titel"), MAX_UEBERSCHRIFT),
                       "icon": icon, "fakten": fakten[:MAX_FAKTEN]})
    if fehler:
        raise SatzFehler(fehler)
    return {"karten": karten}
