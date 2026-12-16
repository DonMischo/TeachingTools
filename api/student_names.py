"""Wie ein Schülername *gespeichert* wird: Vorname und abgekürzter Nachname.

Gespeichert werden je Kind nur die Abschlussklasse (AK-Code), der Vorname und
der Anfang des Nachnamens (»M.«). Nur wenn zwei Kinder derselben Klasse gleich
heißen und denselben Anfangsbuchstaben haben, werden es bis zu drei Buchstaben
(»Me.« / »Mü.«). Wie ein Name *ausgeliefert* wird, steht in display_names.py.
"""
MAX_BUCHSTABEN = 3


def stamm(nachname: str | None) -> str:
    """»Mü.« -> »Mü«, »Müller« -> »Müller«, leer -> »«."""
    return (nachname or "").strip().rstrip(".").strip()


def abkuerzen(nachname: str | None, andere: list[str] = ()) -> str:
    """Den Nachnamen auf die Speicherform bringen.

    `andere` sind die Nachnamen (voll oder schon abgekürzt) der Kinder mit
    demselben Vornamen in derselben Klasse; gegen sie wird verlängert, bis die
    Abkürzung eindeutig ist. Eine schon abgekürzte Eingabe bleibt, wie sie ist.
    """
    roh = (nachname or "").strip()
    if not roh:
        return ""
    if roh.endswith("."):
        return roh
    eigen = roh.casefold()
    fremde = [s for s in (stamm(a).casefold() for a in andere) if s and s != eigen]
    laenge = 1
    while laenge < min(MAX_BUCHSTABEN, len(roh)) and any(f.startswith(eigen[:laenge]) for f in fremde):
        laenge += 1
    return f"{roh[:laenge].rstrip()}."


def passt(a: str | None, b: str | None) -> bool:
    """Könnten zwei Schreibweisen derselbe Nachname sein? (»M.« und »Müller«)"""
    x, y = stamm(a).casefold(), stamm(b).casefold()
    if not x or not y:
        return x == y
    return x.startswith(y) or y.startswith(x)
