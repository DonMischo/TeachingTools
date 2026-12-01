"""Die KI-Anleitung in herunterladbaren Vorlagen (TaskCrawler, Caputh).

Eine Vorlage ist ein Beispiel-JSON mit einer Anleitung unter
'_ai_instructions'. Mit jeder Simulation wurde die Anleitung länger, und
kostenlose Modelle brachen lange Antworten ab. Darum:

- Die Anleitung ist ein Objekt statt Fließtext: feste Abschnitte mit kurzen
  Regeln, die sich ein Modell gezielt herausgreifen kann.
- Die Lehrkraft wählt im Download-Dialog, welche Bausteine (Zeitstrahl, Karte,
  Boss …) und welche Werkzeuge (Simulationen) hineinkommen. Was fehlt, steht
  weder in der Anleitung noch im Beispiel.

Fehlt ein Query-Parameter, ist alles drin — so bleibt jeder alte Link gültig.
"""
from . import exitgame_katalog as katalog

# Gemeinsame Ausgaberegeln — jede Vorlage beginnt damit. Die Anleitung
# zurückzuschicken kostet ein Drittel der Antwort, und dann bricht sie ab.
AUSGABE = [
    "Antworte nur mit dem fertigen JSON: ein Objekt, kein Text davor oder danach.",
    "Lass alle Schlüssel weg, die mit '_' beginnen (z.B. '_ai_instructions', '_katalog'): "
    "sie sind nur für dich und werden beim Hochladen ignoriert.",
    "Bricht deine Antwort ab, schreib erst einen kurzen Plan und dann das JSON Abschnitt für Abschnitt.",
]

LESEHILFE = "Jeder Abschnitt ist eine Liste kurzer Regeln oder ein Objekt Feld → Erklärung. Nur die Abschnitte gelten, die hier stehen."

# Ein sinnvolles Beispiel je Werkzeug, wo es eins gibt — sonst baut
# _beispiel_config eins aus den Pflichtschlüsseln des Katalogs.
BEISPIELE = {
    "gleichungswaage": {"gleichung": "3x + 4 = 19"},
    "funktionen": {"term": "x^2 - 4", "von": -5, "bis": 5},
    "vierecke": {"form": "trapez", "masse": {"a": 8, "c": 4, "h": 3}},
    "rechenregeln": {"term": "2 + 3 · 4"},
    "sonnensystem": {"reiter": "kepler"},
    "pse": {"element": "Fe"},
    "strukturformeln": {"name": "Ethanol"},
    "binaerrechner": {"zahl": 42},
}


def auswahl(param: str | None, erlaubt) -> list[str] | None:
    """Kommaliste aus der Query → bekannte Werte in Reihenfolge, ohne Doppelte.
    None heißt: Parameter fehlt, also alles."""
    if param is None:
        return None
    return [w for w in dict.fromkeys(x.strip() for x in param.split(",")) if w in erlaubt]


def _beispiel_config(tool: str) -> dict:
    if tool in BEISPIELE:
        return BEISPIELE[tool]
    out: dict = {}
    for schluessel, wert in katalog.WERKZEUGE[tool]["config"].items():
        if schluessel.endswith("?"):
            continue
        out[schluessel] = wert.split("|")[0] if "|" in wert and " " not in wert.split("|")[0] else "…"
    return out


def werkzeuge_abschnitt(namen: list[str], *, feld: str, ablauf: list[str], regeln: list[str]) -> dict:
    """Abschnitt 'werkzeuge': wie eine Simulation eingebunden wird, und die
    Liste der gewählten Werkzeuge mit ihren config-Schlüsseln."""
    beispiel = namen[0] if namen else "gleichungswaage"
    return {
        "zweck": "Simulationen, die Schüler als Hilfsmittel öffnen. Ein Werkzeug prüft nichts, "
                 "die Antwort steht wie immer in der Aufgabe.",
        "einbinden": {
            "feld": feld,
            "form": {"tool": "<Schlüssel aus 'liste'>", "config": {"<config-Schlüssel>": "<Wert>"}},
            "beispiel": {"tool": beispiel, "config": _beispiel_config(beispiel)},
            "config_lesen": [
                "'schluessel?' = optional, ohne '?' = Pflicht",
                "'a|b|c' = genau einer dieser Werte",
                "config {} oder weggelassen = das Werkzeug öffnet frei",
            ],
            "ablauf": [
                "Schüler sieht einen Knopf »<Werkzeug> öffnen«.",
                "Das Werkzeug öffnet im Vollbild, nur mit dieser Vorgabe (kein Reiterwechsel, keine anderen Aufgaben).",
                *ablauf,
            ],
            "regeln": [
                "Nur Werkzeuge aus 'liste' verwenden, nur deren config-Schlüssel.",
                "Die Aufgabe braucht trotzdem eine prüfbare Lösung (Antworten mit 'correct' bzw. 'accept').",
                "Ein Werkzeug lohnt sich, wo Ausprobieren oder Anschauen hilft — nicht an jeder Aufgabe.",
                *regeln,
            ],
        },
        "liste": {w: katalog.WERKZEUGE[w] for w in namen},
    }


def anleitung(auftrag: str, abschnitte: dict, pruefliste: list[str]) -> dict:
    """Das Gerüst jeder Anleitung: Auftrag und Ausgabe zuerst, Prüfliste zuletzt."""
    return {
        "auftrag": auftrag,
        "ausgabe": AUSGABE,
        "lesehilfe": LESEHILFE,
        **abschnitte,
        "pruefliste": pruefliste,
    }
