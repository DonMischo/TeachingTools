"""
Wissenswand: ein Caputh als Wand aus Kategorien × Punktwerten.

Die Lehrkraft wählt am Beamer ein Feld, alle beantworten die Frage dahinter auf
dem eigenen Gerät, gezählt wird der Wert des Feldes (bei einem Joker doppelt).
Danach geht es zurück zur Wand, bis alle Felder gespielt sind.

Inhalt, Fragetypen, Werkzeuge (`sim`), Szenen, Teams und Sitzungen kommen
unverändert aus Caputh (api/routers/capuths.py); hier steht nur, was die Wand
ausmacht: Prüfung der Felder, der Aufbau der Wand und die Punkte je Antwort.

Format (Upload, Export, Bearbeiten): ein Caputh mit `"type": "wissenswand"`,
jede Frage trägt zusätzlich `kategorie`, `wert` und optional `joker`.
Beim Hochladen geht auch die verschachtelte Form
`"kategorien": [{"name": …, "fragen": [{"wert": …, …}]}]`.

Name und Begriffe sind bewusst eigene: das Format (Kategorien × Werte) ist frei,
Name, Aussehen und Rundenbegriffe bekannter Fernsehshows sind es nicht.
"""
from __future__ import annotations

ART = "wissenswand"
MAX_KATEGORIEN = 6
MAX_JE_KATEGORIE = 6
MAX_WERT = 10000
MAX_NAME = 80


def ist_wand(quiz) -> bool:
    return getattr(quiz, "quiz_type", None) == ART


def flach(data: dict) -> dict:
    """Verschachtelte Form (`kategorien` mit `fragen`) in die flache Caputh-Form
    bringen. Ohne `kategorien` oder mit `questions` bleibt alles, wie es ist."""
    if not isinstance(data, dict) or "questions" in data or not isinstance(data.get("kategorien"), list):
        return data
    fragen: list[dict] = []
    for i, k in enumerate(data["kategorien"]):
        if not isinstance(k, dict) or not isinstance(k.get("fragen", []), list):
            raise ValueError(f"kategorien[{i}]: erwartet {{name, fragen: [...]}}")
        for f in k.get("fragen") or []:
            if not isinstance(f, dict):
                raise ValueError(f"kategorien[{i}].fragen: jede Frage ist ein Objekt")
            fragen.append({**f, "kategorie": k.get("name")})
    rest = {x: y for x, y in data.items() if x != "kategorien"}
    return {**rest, "type": ART, "questions": fragen}


def _wert(v) -> int | None:
    # bool ist in Python ein int — True als Punktwert waere ein Tippfehler
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != int(v):
        return None
    return int(v)


def feld_fehler(fragen: list[dict]) -> list[str]:
    """Alles, was eine Wand unspielbar macht, als lesbare Liste."""
    fehler: list[str] = []
    je_kategorie: dict[str, int] = {}
    if not fragen:
        fehler.append("Die Wand braucht mindestens ein Feld.")
    for i, q in enumerate(fragen):
        wo = f"Frage {i}"
        kat = str(q.get("kategorie") or "").strip()
        if not kat:
            fehler.append(f"{wo}: 'kategorie' fehlt")
        elif len(kat) > MAX_NAME:
            fehler.append(f"{wo}: Kategorie ist länger als {MAX_NAME} Zeichen")
        else:
            je_kategorie[kat] = je_kategorie.get(kat, 0) + 1
        wert = _wert(q.get("wert"))
        if wert is None or not 1 <= wert <= MAX_WERT:
            fehler.append(f"{wo}: 'wert' muss eine ganze Zahl von 1 bis {MAX_WERT} sein")
        if q.get("type", "single") == "survey":
            fehler.append(f"{wo}: Umfragen geben keine Punkte und passen nicht auf die Wand")
        if "joker" in q and not isinstance(q["joker"], bool):
            fehler.append(f"{wo}: 'joker' ist true oder false")
    if len(je_kategorie) > MAX_KATEGORIEN:
        fehler.append(f"Höchstens {MAX_KATEGORIEN} Kategorien (es sind {len(je_kategorie)}).")
    for kat, n in je_kategorie.items():
        if n > MAX_JE_KATEGORIE:
            fehler.append(f"Kategorie »{kat}«: höchstens {MAX_JE_KATEGORIE} Felder (es sind {n}).")
    return fehler


def feld(q: dict) -> dict:
    """Was an einer geprüften Frage für die Wand gespeichert wird."""
    return {
        "kategorie": str(q["kategorie"]).strip(),
        "wert": _wert(q["wert"]),
        **({"joker": True} if q.get("joker") else {}),
    }


def einstellungen(settings: dict | None) -> dict:
    settings = settings if isinstance(settings, dict) else {}
    return {"minuspunkte": bool(settings.get("minuspunkte", False))}


def kategorien(fragen) -> list[str]:
    """Kategorien in der Reihenfolge, in der sie zuerst vorkommen."""
    namen: list[str] = []
    for q in fragen:
        k = (q.wand or {}).get("kategorie")
        if k and k not in namen:
            namen.append(k)
    return namen


def brett(fragen, gespielt) -> list[dict]:
    """Die Wand für Beamer und Geräte. Joker bleiben verborgen, bis man sie zieht."""
    gespielt = set(gespielt or ())
    spalten = []
    for name in kategorien(fragen):
        felder = [q for q in fragen if (q.wand or {}).get("kategorie") == name]
        felder.sort(key=lambda q: (q.wand.get("wert") or 0, q.order))
        spalten.append({
            "name": name,
            "felder": [{"question_id": q.id, "wert": q.wand.get("wert"), "gespielt": q.id in gespielt} for q in felder],
        })
    return spalten


def faktor(q) -> int:
    return 2 if (q.wand or {}).get("joker") else 1


def punkte(ratio: float, q, minuspunkte: bool, geantwortet: bool) -> float:
    """Punkte einer Antwort: Anteil richtig × Feldwert (Joker doppelt).
    Mit Minuspunkten kostet eine ganz falsche Antwort den Feldwert; wer nicht
    antwortet, verliert nichts."""
    wert = (q.wand or {}).get("wert") or 0
    if ratio > 0:
        return round(ratio * wert * faktor(q), 2)
    if minuspunkte and geantwortet:
        return float(-wert * faktor(q))
    return 0.0


def gewicht(q) -> int:
    """Gewicht einer Frage in den Klassenpunkten: ihr Feldwert (ohne Joker)."""
    return (q.wand or {}).get("wert") or 0
