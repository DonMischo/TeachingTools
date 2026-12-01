"""Prüfung eines Play-Along-Arrangements (gespeichert und live verteilt).

Dasselbe JSON geht in die Datenbank (PlayalongStueck.daten) und über den
Live-Raum an alle Geräte. Deshalb wird es an beiden Stellen hier geprüft und
auf bekannte Felder zurechtgestutzt: was unbekannt ist, fällt weg, Zahlen
werden begrenzt, und ein zu großes Stück wird abgelehnt — sonst schickte der
Server jedem Handy einer Klasse ein paar Megabyte.

Form (Spiegel von frontend/src/lib/playalong/typen.ts):

    {"titel": "...", "info": "...", "tempo": 96, "zaehler": 4, "raster": 2,
     "takte": 16, "groove": "rock", "audio": {"versatz": 1.25},
     "teile": [{"name": "Intro", "ab": 0}],
     "stimmen": [{"id": "a", "name": "Klatschen", "art": "koerper",
                  "stufe": 1, "farbe": "#f59e0b",
                  "noten": [[0, "kl", 1], [2, "st", 1]]}]}

``schritt`` zählt im Raster (raster=2: Achtel), ab 0 für den ersten Schlag
von Takt 1. ``laenge`` in Schritten (für Akkorde und lange Töne).

Statt (oder zusätzlich zu) ``noten`` darf eine Stimme ``muster`` tragen —
die Kurzschrift, die auch die eingebauten Stücke nutzen und die eine KI viel
verlässlicher schreibt als Schrittnummern:

    "muster": [{"takt": 5, "folge": "st . kl . st . kl .", "mal": 4}]

Leerzeichen trennen Schritte, ``.`` ist Pause, ``|`` nur Lesehilfe, ``X:n``
belegt n Schritte. Ein Durchgang belegt so viele ganze Takte, wie die Folge
braucht; ``mal`` wiederholt ihn direkt dahinter. Beim Prüfen wird daraus
``noten`` — gespeichert wird nur die ausgerechnete Form.
"""
import json
import re

ARTEN = ("koerper", "perkussion", "boomwhacker", "akkord", "becher", "frei")
RASTER = (1, 2, 3, 4)
MAX_BYTES = 64_000
MAX_STIMMEN = 16
MAX_NOTEN = 4096
MAX_TEILE = 32
ID = re.compile(r"^[a-z0-9-]{1,24}$")
FARBE = re.compile(r"^#[0-9a-fA-F]{6}$")

# Zeichen je Art — Spiegel von ZEICHEN in frontend/src/lib/playalong/typen.ts
FESTE_ZEICHEN = {
    "koerper": {"kl": "Klatschen", "st": "Stampfen", "pa": "Patschen (Oberschenkel)", "sn": "Schnipsen",
                "br": "Brust klopfen", "ru": "Rufen »Hey!«"},
    "perkussion": {"tr": "Trommel", "ri": "Trommelrand", "sh": "Shaker / Rassel", "cl": "Klanghölzer",
                   "gl": "Glocke / Cowbell", "tb": "Tamburin", "be": "Becken"},
    "becher": {"ti": "Tisch (beide Hände)", "kl": "Klatschen", "hb": "Becher hoch", "ab": "Becher absetzen",
               "bo": "Becherboden in die Hand"},
}
TON = re.compile(r"^([A-H])(#|b|is|es)?([2-6])$")
AKKORD = re.compile(r"^([A-H])(#|b|is|es)?(m(?!aj)|moll)?(maj7|7|sus4|sus2|dim|aug)?$")
# Spiegel von GROOVES in frontend/src/lib/playalong/klang.ts
GROOVES = ("aus", "klick", "rock", "pop", "marsch", "walzer", "reggae", "latin", "hiphop")


class StueckFehler(ValueError):
    pass


def _text(roh, n: int, pflicht: bool = False, feld: str = "") -> str:
    if roh is None or roh == "":
        if pflicht:
            raise StueckFehler(f"{feld} fehlt")
        return ""
    if not isinstance(roh, str):
        raise StueckFehler(f"{feld} muss Text sein")
    return roh.strip()[:n]


def _ganz(roh, lo: int, hi: int, feld: str) -> int:
    if isinstance(roh, bool) or not isinstance(roh, (int, float)):
        raise StueckFehler(f"{feld} muss eine Zahl sein")
    wert = int(roh)
    if wert < lo or wert > hi:
        raise StueckFehler(f"{feld} muss zwischen {lo} und {hi} liegen")
    return wert


def zeichen_fehler(art: str, zeichen: str) -> str | None:
    """Warum `zeichen` für `art` nicht geht — oder None."""
    if art in FESTE_ZEICHEN:
        if zeichen not in FESTE_ZEICHEN[art]:
            return f"unbekanntes Zeichen »{zeichen}« (erlaubt: {', '.join(FESTE_ZEICHEN[art])})"
    elif art == "boomwhacker":
        if not TON.match(zeichen):
            return f"»{zeichen}« ist kein Ton (Form: Buchstabe + Oktave, z.B. C4, F#4, H3)"
    elif art == "akkord":
        if not AKKORD.match(zeichen):
            return f"»{zeichen}« ist kein Akkord (z.B. C, Am, G7, F#m, Hm, Dsus4)"
    return None


def muster_zu_noten(muster, sjt: int, takte: int) -> list[list]:
    """Kurzschrift-Abschnitte → Einsätze [schritt, zeichen, länge]."""
    if not isinstance(muster, list):
        raise StueckFehler("'muster' ist eine Liste von {takt, folge, mal}")
    noten: list[list] = []
    for nr, m in enumerate(muster, 1):
        if not isinstance(m, dict) or not isinstance(m.get("folge"), str):
            raise StueckFehler(f"Muster {nr}: braucht 'folge' (Text)")
        takt = _ganz(m.get("takt", 1), 1, takte, f"Muster {nr}: takt")
        mal = _ganz(m.get("mal", 1), 1, 256, f"Muster {nr}: mal")
        folge: list[list] = []
        pos = 0
        for tok in m["folge"].split():
            if tok == "|":
                continue
            z, _, n = tok.partition(":")
            laenge = 1
            if n:
                if not n.isdigit() or int(n) < 1:
                    raise StueckFehler(f"Muster {nr}: »{tok}« — nach ':' kommt eine Länge in Schritten")
                laenge = int(n)
            if z not in (".", "-"):
                folge.append([pos, z, laenge])
            pos += laenge
        if pos == 0:
            raise StueckFehler(f"Muster {nr}: 'folge' ist leer")
        breite = -(-pos // sjt) * sjt  # ganze Takte
        for i in range(mal):
            ab = (takt - 1) * sjt + i * breite
            noten.extend([ab + p, z, l] for p, z, l in folge)
    return noten


def pruefe_stueck(roh) -> dict:
    """Gibt das bereinigte Stück zurück oder wirft StueckFehler."""
    if not isinstance(roh, dict):
        raise StueckFehler("Ein Stück ist ein Objekt")
    if len(json.dumps(roh, ensure_ascii=False)) > MAX_BYTES:
        raise StueckFehler("Das Stück ist zu groß")

    zaehler = _ganz(roh.get("zaehler", 4), 2, 12, "Schläge je Takt")
    raster = _ganz(roh.get("raster", 2), 1, 4, "Raster")
    if raster not in RASTER:
        raise StueckFehler("Raster muss 1, 2, 3 oder 4 sein")
    takte = _ganz(roh.get("takte", 8), 1, 256, "Takte")
    schritte = takte * zaehler * raster

    stueck: dict = {
        "titel": _text(roh.get("titel"), 120, True, "Titel"),
        "info": _text(roh.get("info"), 500),
        "tempo": _ganz(roh.get("tempo", 96), 30, 260, "Tempo"),
        "zaehler": zaehler,
        "raster": raster,
        "takte": takte,
    }

    groove = roh.get("groove")
    if isinstance(groove, str) and groove in GROOVES:
        stueck["groove"] = groove

    audio = roh.get("audio")
    if isinstance(audio, dict):
        v = audio.get("versatz", 0)
        if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 600:
            stueck["audio"] = {"versatz": round(float(v), 3)}

    teile = []
    for t in (roh.get("teile") or [])[:MAX_TEILE]:
        if not isinstance(t, dict):
            continue
        name = _text(t.get("name"), 40)
        ab = t.get("ab")
        # Vorlage/KI: 'takt' zählt wie in 'muster' ab 1
        if ab is None and isinstance(t.get("takt"), int) and not isinstance(t.get("takt"), bool):
            ab = t["takt"] - 1
        if name and isinstance(ab, int) and not isinstance(ab, bool) and 0 <= ab < takte:
            teile.append({"name": name, "ab": ab})
    stueck["teile"] = sorted(teile, key=lambda t: t["ab"])

    stimmen_roh = roh.get("stimmen")
    if not isinstance(stimmen_roh, list) or not stimmen_roh:
        raise StueckFehler("Ein Stück braucht mindestens eine Stimme")
    if len(stimmen_roh) > MAX_STIMMEN:
        raise StueckFehler(f"Höchstens {MAX_STIMMEN} Stimmen")
    stimmen, ids = [], set()
    for i, s in enumerate(stimmen_roh):
        if not isinstance(s, dict):
            raise StueckFehler("Eine Stimme ist ein Objekt")
        sid = s.get("id") if isinstance(s.get("id"), str) and ID.match(s.get("id")) else f"s{i + 1}"
        if sid in ids:
            raise StueckFehler(f"Stimmen-Id »{sid}« doppelt")
        ids.add(sid)
        art = s.get("art")
        if art not in ARTEN:
            raise StueckFehler(f"Unbekannte Art »{art}«")
        name = _text(s.get("name"), 40, True, "Name der Stimme")
        noten_roh = s.get("noten") or []
        if not isinstance(noten_roh, list):
            raise StueckFehler(f"Stimme »{name}«: 'noten' ist eine Liste")
        if s.get("muster") is not None:
            try:
                noten_roh = [*noten_roh, *muster_zu_noten(s["muster"], zaehler * raster, takte)]
            except StueckFehler as e:
                raise StueckFehler(f"Stimme »{name}«: {e}")
        if len(noten_roh) > MAX_NOTEN:
            raise StueckFehler(f"Stimme »{name}«: zu viele Einsätze")
        noten: dict[int, list] = {}
        for n in noten_roh:
            if not (isinstance(n, list) and len(n) in (2, 3)):
                raise StueckFehler(f"Stimme »{name}«: ein Einsatz ist [schritt, zeichen, länge]")
            schritt, zeichen = n[0], n[1]
            laenge = n[2] if len(n) == 3 else 1
            if (isinstance(schritt, bool) or not isinstance(schritt, int)
                    or not 0 <= schritt < schritte):
                continue  # außerhalb des Stücks: nach Kürzen der Takte normal
            if not isinstance(zeichen, str) or not 0 < len(zeichen) <= 8:
                raise StueckFehler(f"Stimme »{name}«: Zeichen eines Einsatzes fehlt oder ist zu lang")
            fehler = zeichen_fehler(art, zeichen)
            if fehler:
                takt, rest = divmod(schritt, zaehler * raster)
                raise StueckFehler(f"Stimme »{name}«, Takt {takt + 1} Schlag {rest // raster + 1}: {fehler}")
            if isinstance(laenge, bool) or not isinstance(laenge, int) or laenge < 1:
                laenge = 1
            # derselbe Schritt zweimal: der letzte gilt
            noten[schritt] = [schritt, zeichen, min(laenge, schritte - schritt)]
        stimme = {
            "id": sid,
            "name": name,
            "art": art,
            "stufe": _ganz(s.get("stufe", 1), 1, 3, "Stufe"),
            "noten": sorted(noten.values(), key=lambda n: n[0]),
        }
        farbe = s.get("farbe")
        if isinstance(farbe, str) and FARBE.match(farbe):
            stimme["farbe"] = farbe.lower()
        stimmen.append(stimme)
    stueck["stimmen"] = stimmen
    return stueck
