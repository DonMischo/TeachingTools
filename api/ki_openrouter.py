"""OpenRouter-Anbindung mit Ausweichkette.

Die Admin-Seite legt eine Reihenfolge von Modellen fest (kostenlose zuerst, später
bezahlte). Ein Aufruf probiert sie der Reihe nach. Ist ein Modell gedrosselt (429),
ohne Guthaben (402), nicht erreichbar oder liefert Unsinn, wird es für eine Stunde
übersprungen und das nächste genommen — sonst würde jede Anfrage erst wieder
gegen das kaputte Modell laufen.

Die Sperre liegt im Arbeitsspeicher des Prozesses: ein Neustart räumt sie auf,
und das ist gewollt (ein Modell, das nach dem Neustart wieder geht, soll
drankommen). Es werden nie Inhalte protokolliert, nur Modell und Ausgang.
"""
from __future__ import annotations

import json
import logging
import re
import time  # time.time für die Sperre, time.monotonic für die Frist

import httpx

_log = logging.getLogger(__name__)

BASIS = "https://openrouter.ai/api/v1"
SPERRE_SEKUNDEN = 3600
# Alle Versuche zusammen; sonst liefen bis zu zwölf Modelle à 90 s hinter einem Proxy mit Zeitlimit.
GESAMT_SEKUNDEN = 170

# Modell -> (gesperrt bis, Grund). Schlüssel sind OpenRouter-Modell-IDs.
_gesperrt: dict[str, tuple[float, str]] = {}


def sperren(modell: str, grund: str, jetzt: float | None = None) -> None:
    _gesperrt[modell] = ((jetzt if jetzt is not None else time.time()) + SPERRE_SEKUNDEN, grund)


def sperre_von(modell: str, jetzt: float | None = None) -> tuple[float, str] | None:
    """(bis, Grund), solange das Modell gesperrt ist; abgelaufene Sperren fallen weg."""
    eintrag = _gesperrt.get(modell)
    if eintrag is None:
        return None
    if eintrag[0] <= (jetzt if jetzt is not None else time.time()):
        _gesperrt.pop(modell, None)
        return None
    return eintrag


def sperre_aufheben(modell: str | None = None) -> None:
    if modell is None:
        _gesperrt.clear()
    else:
        _gesperrt.pop(modell, None)


class KiFehler(Exception):
    def __init__(self, status: int, detail: str, versuche: list[dict] | None = None):
        super().__init__(detail)
        self.status = status
        self.detail = detail
        self.versuche = versuche or []


def _bewerten(status: int) -> str:
    """Was ein HTTP-Status für die Kette heißt:
    sperren = Modell eine Stunde auslassen, weiter = nur dieses Mal das nächste,
    abbruch = hilft kein anderes Modell (falscher Schlüssel)."""
    if status in (401, 403):
        return "abbruch"
    if status in (402, 404, 408, 429) or status >= 500:
        return "sperren"
    return "weiter"


_ZAUN = re.compile(r"^```[a-zA-Z]*\s*|\s*```$")


def json_aus_text(text: str):
    """Das JSON aus einer Modellantwort holen, auch wenn sie in ``` steht oder Text
    davor und danach hat. None, wenn nichts Lesbares drin ist."""
    t = _ZAUN.sub("", text.strip()).strip()
    try:
        return json.loads(t)
    except ValueError:
        pass
    anfaenge = [i for i in (t.find("{"), t.find("[")) if i >= 0]
    if not anfaenge:
        return None
    a = min(anfaenge)
    e = max(t.rfind("}"), t.rfind("]"))
    if e <= a:
        return None
    try:
        return json.loads(t[a:e + 1])
    except ValueError:
        return None


async def _einmal(client: httpx.AsyncClient, key: str, modell: str, messages: list[dict],
                  max_tokens: int) -> tuple[int, dict | None]:
    antwort = await client.post(
        f"{BASIS}/chat/completions",
        headers={"Authorization": f"Bearer {key}", "X-Title": "TT - Teaching Tools"},
        json={"model": modell, "messages": messages, "max_tokens": max_tokens, "temperature": 0.3},
    )
    try:
        daten = antwort.json()
    except ValueError:
        daten = None
    # OpenRouter meldet Fehler der Anbieter manchmal mit 200 und {"error": {...}} im Körper.
    if antwort.status_code == 200 and isinstance(daten, dict) and isinstance(daten.get("error"), dict):
        code = daten["error"].get("code")
        return (code if isinstance(code, int) else 502), daten
    return antwort.status_code, daten if isinstance(daten, dict) else None


def _grund(daten: dict | None) -> str:
    """OpenRouters eigene Fehlermeldung (kein Inhalt der Anfrage), gekürzt — sonst ist
    »gesperrt (404)« nicht zu deuten, etwa wenn die Datenschutzeinstellung des Kontos
    kostenlose Anbieter ausschließt."""
    err = daten.get("error") if isinstance(daten, dict) else None
    msg = err.get("message") if isinstance(err, dict) else None
    return f": {msg[:160]}" if isinstance(msg, str) and msg else ""


async def aufrufen(key: str, kette: list[dict], messages: list[dict], *, mit_bild: bool,
                   json_erwartet: bool, max_tokens: int = 4000, mit_pdf: bool = False,
                   client: httpx.AsyncClient | None = None) -> dict:
    """Die Kette der Reihe nach probieren. Gibt {text, json, modell, versuche} zurück
    oder wirft KiFehler (mit der Liste der Versuche, ohne Inhalte).
    `mit_pdf`: die Anfrage enthält eine PDF als Datei; nur Modelle mit `pdf` (nehmen
    Dateien selbst an) kommen dran, alle anderen bekommen Seitenbilder (mit_bild)."""
    kandidaten = [m for m in kette if m.get("model") and (m.get("bild") or not mit_bild) and (m.get("pdf") or not mit_pdf)]
    if not kandidaten:
        raise KiFehler(422, "In der Modellkette steht kein Modell, das PDFs direkt liest." if mit_pdf
                       else "In der Modellkette steht kein Modell, das Bilder lesen kann." if mit_bild
                       else "Die Modellkette ist leer.")

    versuche: list[dict] = []
    abgeschnitten = False
    ende = time.monotonic() + GESAMT_SEKUNDEN
    eigener = client is None
    if eigener:
        client = httpx.AsyncClient(timeout=httpx.Timeout(90, connect=10))
    try:
        for m in kandidaten:
            modell = m["model"]
            if time.monotonic() > ende:
                raise KiFehler(504, "Das hat zu lange gedauert. Bitte mit weniger Bildern oder kürzerem Auftrag noch einmal versuchen.", versuche)
            sperre = sperre_von(modell)
            if sperre is not None:
                versuche.append({"modell": modell, "ergebnis": f"übersprungen ({sperre[1]})"})
                continue
            try:
                status, daten = await _einmal(client, key, modell, messages, max_tokens)
            except httpx.HTTPError as e:
                sperren(modell, "nicht erreichbar")
                versuche.append({"modell": modell, "ergebnis": f"gesperrt (nicht erreichbar: {type(e).__name__})"})
                continue

            if status != 200:
                urteil = _bewerten(status)
                if urteil == "abbruch":
                    versuche.append({"modell": modell, "ergebnis": f"abgelehnt ({status})"})
                    raise KiFehler(502, "OpenRouter lehnt den Schlüssel ab. Bitte in der Admin-Seite »KI« prüfen.", versuche)
                if urteil == "sperren":
                    sperren(modell, f"HTTP {status}")
                versuche.append({"modell": modell, "ergebnis": f"{'gesperrt' if urteil == 'sperren' else 'Fehler'} ({status}){_grund(daten)}"})
                continue

            wahl = (daten.get("choices") or [{}])[0] if isinstance(daten, dict) else {}
            if isinstance(wahl, dict) and wahl.get("finish_reason") == "length":
                # Antwort am Token-Limit abgebrochen: kein Modellfehler, also keine Sperre.
                abgeschnitten = True
                versuche.append({"modell": modell, "ergebnis": "Antwort zu lang, abgebrochen"})
                continue

            try:
                text = daten["choices"][0]["message"]["content"]
            except (TypeError, KeyError, IndexError):
                text = None
            if not isinstance(text, str) or not text.strip():
                sperren(modell, "leere Antwort")
                versuche.append({"modell": modell, "ergebnis": "leere Antwort"})
                continue

            gelesen = json_aus_text(text) if json_erwartet else None
            if json_erwartet and gelesen is None:
                # Meist abgebrochene oder verplauderte Antwort: nächstes Modell, aber keine Sperre.
                versuche.append({"modell": modell, "ergebnis": "kein lesbares JSON"})
                continue

            versuche.append({"modell": modell, "ergebnis": "ok"})
            return {"text": text, "json": gelesen, "modell": modell, "versuche": versuche}
    finally:
        if eigener:
            await client.aclose()

    if abgeschnitten:
        raise KiFehler(422, "Die Antwort wurde von jedem Modell vor dem Ende abgebrochen, weil sie zu lang ist. "
                       "Bitte weniger auf einmal verlangen (weniger Einträge, kürzerer Text).", versuche)
    raise KiFehler(503, "Alle Modelle der Kette sind gerade gedrosselt oder ausgefallen. Bitte später noch einmal versuchen.", versuche)


async def modelle_laden(client: httpx.AsyncClient | None = None) -> list[dict]:
    """Die öffentliche Modellliste von OpenRouter, reduziert auf das, was die Admin-Seite
    braucht: id, Name, kostenlos?, Bilder lesbar?, Kontextlänge. Braucht keinen Schlüssel."""
    eigener = client is None
    if eigener:
        client = httpx.AsyncClient(timeout=httpx.Timeout(20, connect=10))
    try:
        antwort = await client.get(f"{BASIS}/models")
        antwort.raise_for_status()
        roh = antwort.json().get("data", [])
    finally:
        if eigener:
            await client.aclose()
    aus = []
    for m in roh:
        arch = m.get("architecture") or {}
        # Nur Modelle, die Text ausgeben (kein Musik-/Bildmodell) und Text annehmen.
        if (arch.get("output_modalities") or ["text"]) != ["text"] or "text" not in (arch.get("input_modalities") or ["text"]):
            continue
        preis = m.get("pricing") or {}
        try:
            gratis = float(preis.get("prompt", 1)) == 0 and float(preis.get("completion", 1)) == 0
        except (TypeError, ValueError):
            gratis = False
        aus.append({
            "id": m["id"], "name": m.get("name", m["id"]), "gratis": gratis,
            "bild": "image" in (arch.get("input_modalities") or []),
            "pdf": "file" in (arch.get("input_modalities") or []),
            "kontext": m.get("context_length") or 0,
        })
    return aus
