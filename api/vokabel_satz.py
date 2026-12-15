"""Vokabeltrainer: Kapitel prüfen und den Lernstand zusammenführen.

Spiegel von frontend/src/lib/vokabeln/satz.ts (Prüfung) und stand.ts (Zusammenführen).
Der Server rechnet keinen Zeitplan: Antwort prüfen, Note und Planung laufen im Browser
(frontend/src/lib/vokabeln/gedaechtnis.ts). Hier wird nur geprüft, begrenzt und gespeichert.

Ein Kapitel (``inhalt``):

    {"grammatik": [{"id", "name", "beispiel"}],
     "eintraege": [{"id", "fremd", "deutsch": [..], "art", "artikel", "formen": [..], "bsp", "bspDeutsch", "hilfe"}],
     "saetze": [{"id", "satz": "… {{1}} …", "uebersetzung", "luecken": [{"nr", "antwort", "alternativen",
                 "lemma", "typ": "form|wahl|wort", "kategorie", "ablenker"}]}],
     "bekannt": ["Name", …]}

Alle Fehler kommen auf einmal (``SatzFehler.fehler``), damit niemand Fehler für Fehler suchen muss.
"""
import json
import re

MAX_BYTES = 400_000
MAX_EINTRAEGE = 400
MAX_SAETZE = 300
MAX_TEXT = 200
MAX_SATZ = 400
MAX_TITEL = 120
ARTEN = ("nomen", "verb", "adjektiv", "adverb", "phrase", "sonstiges")
LUECKEN_TYPEN = ("form", "wahl", "wort")
MAX_STAND_BYTES = 200_000
MAX_SPUREN = 4000


class SatzFehler(ValueError):
    def __init__(self, fehler: list[str]):
        super().__init__("; ".join(fehler))
        self.fehler = fehler


def _text(roh, max_len: int = MAX_TEXT) -> str:
    return " ".join(str(roh).split())[:max_len] if roh is not None else ""


def _liste(roh, max_len: int = MAX_TEXT) -> list[str]:
    if isinstance(roh, str):
        roh = re.split(r"[;|\n]", roh)
    if not isinstance(roh, list):
        return []
    return [t for t in (_text(x, max_len) for x in roh) if t]


def _eindeutig(bisher: set[str], wunsch: str, vorsatz: str) -> str:
    ident = wunsch or f"{vorsatz}{len(bisher) + 1}"
    if ident in bisher:
        n = 2
        while f"{ident}-{n}" in bisher:
            n += 1
        ident = f"{ident}-{n}"
    bisher.add(ident)
    return ident


def pruefe_inhalt(daten) -> dict:
    """Prüft den Inhalt eines Kapitels und gibt die bereinigte Form zurück."""
    if not isinstance(daten, dict):
        raise SatzFehler(["Der Inhalt eines Kapitels ist ein JSON-Objekt"])
    if len(json.dumps(daten, ensure_ascii=False)) > MAX_BYTES:
        raise SatzFehler(["Das Kapitel ist zu groß"])
    fehler: list[str] = []

    roh_eintraege = daten.get("eintraege", [])
    roh_saetze = daten.get("saetze", [])
    if not isinstance(roh_eintraege, list):
        fehler.append("'eintraege' muss eine Liste sein")
        roh_eintraege = []
    if not isinstance(roh_saetze, list):
        fehler.append("'saetze' muss eine Liste sein")
        roh_saetze = []
    if len(roh_eintraege) > MAX_EINTRAEGE:
        fehler.append(f"Höchstens {MAX_EINTRAEGE} Wörter")
        roh_eintraege = roh_eintraege[:MAX_EINTRAEGE]
    if len(roh_saetze) > MAX_SAETZE:
        fehler.append(f"Höchstens {MAX_SAETZE} Sätze")
        roh_saetze = roh_saetze[:MAX_SAETZE]

    ids: set[str] = set()
    eintraege = []
    for i, e in enumerate(roh_eintraege):
        wo = f"Wort {i + 1}"
        if not isinstance(e, dict):
            fehler.append(f"{wo}: muss ein Objekt sein")
            continue
        fremd, deutsch = _text(e.get("fremd")), _liste(e.get("deutsch"))
        if not fremd:
            fehler.append(f"{wo}: 'fremd' fehlt")
        if not deutsch:
            fehler.append(f"{wo}: 'deutsch' fehlt")
        art = _text(e.get("art", "nomen"), 20).lower()
        if art not in ARTEN:
            fehler.append(f"{wo}: 'art' {art!r} ist unbekannt")
        eintraege.append({
            "id": _eindeutig(ids, _text(e.get("id"), 40), "w"), "fremd": fremd, "deutsch": deutsch,
            "art": art if art in ARTEN else "sonstiges", "artikel": _text(e.get("artikel"), 10),
            "formen": _liste(e.get("formen")), "bsp": _text(e.get("bsp"), MAX_SATZ),
            "bspDeutsch": _text(e.get("bspDeutsch"), MAX_SATZ), "hilfe": _text(e.get("hilfe")),
        })

    satz_ids: set[str] = set()
    saetze = []
    for i, s in enumerate(roh_saetze):
        wo = f"Satz {i + 1}"
        if not isinstance(s, dict):
            fehler.append(f"{wo}: muss ein Objekt sein")
            continue
        text = _text(s.get("satz"), MAX_SATZ)
        if not text:
            fehler.append(f"{wo}: 'satz' fehlt")
        roh_luecken = s.get("luecken")
        if not isinstance(roh_luecken, list) or not roh_luecken:
            fehler.append(f"{wo}: 'luecken' fehlt oder ist leer")
            roh_luecken = []
        nummern: set[int] = set()
        luecken = []
        for j, g in enumerate(roh_luecken):
            gw = f"{wo}, Lücke {j + 1}"
            if not isinstance(g, dict):
                fehler.append(f"{gw}: muss ein Objekt sein")
                continue
            nr = g.get("nr")
            if isinstance(nr, bool) or not isinstance(nr, int) or nr < 1:
                fehler.append(f"{gw}: 'nr' muss eine Zahl ab 1 sein")
                continue
            if nr in nummern:
                fehler.append(f"{wo}: Lücke {nr} kommt doppelt vor")
            nummern.add(nr)
            antwort = _text(g.get("antwort"))
            if not antwort:
                fehler.append(f"{gw}: 'antwort' fehlt")
            typ = _text(g.get("typ", "form"), 10)
            if typ not in LUECKEN_TYPEN:
                fehler.append(f"{gw}: 'typ' {typ!r} ist unbekannt")
            ablenker = _liste(g.get("ablenker"))
            if typ == "wahl" and len(ablenker) < 2:
                fehler.append(f"{gw}: bei 'wahl' mindestens zwei 'ablenker'")
            if text and "{{%d}}" % nr not in text:
                fehler.append(f"{wo}: Platzhalter {{{{{nr}}}}} fehlt im Satz")
            luecken.append({
                "nr": nr, "antwort": antwort, "alternativen": _liste(g.get("alternativen")),
                "lemma": _text(g.get("lemma"), 60), "typ": typ if typ in LUECKEN_TYPEN else "form",
                "kategorie": _text(g.get("kategorie"), 60), "ablenker": ablenker,
            })
        for p in {int(m) for m in re.findall(r"\{\{(\d+)\}\}", text)} - nummern:
            fehler.append(f"{wo}: {{{{{p}}}}} im Satz hat keine Lücke")
        saetze.append({
            "id": _eindeutig(satz_ids, _text(s.get("id"), 40), "s"), "satz": text,
            "uebersetzung": _text(s.get("uebersetzung"), MAX_SATZ), "luecken": luecken,
        })

    gram_ids: set[str] = set()
    grammatik = []
    roh_gram = daten.get("grammatik", [])
    for i, g in enumerate(roh_gram if isinstance(roh_gram, list) else []):
        if isinstance(g, str):
            grammatik.append({"id": _eindeutig(gram_ids, "", "g"), "name": _text(g, 80), "beispiel": ""})
        elif isinstance(g, dict):
            name = _text(g.get("name"), 80)
            if not name:
                fehler.append(f"Grammatik {i + 1}: 'name' fehlt")
            grammatik.append({"id": _eindeutig(gram_ids, _text(g.get("id"), 40), "g"), "name": name,
                              "beispiel": _text(g.get("beispiel"), MAX_SATZ)})
        else:
            fehler.append(f"Grammatik {i + 1}: muss ein Objekt oder Text sein")

    if fehler:
        raise SatzFehler(fehler)
    return {"grammatik": grammatik, "eintraege": eintraege, "saetze": saetze, "bekannt": _liste(daten.get("bekannt"))}


def pruefe_titel(titel, was: str = "Titel") -> str:
    t = _text(titel, MAX_TITEL)
    if not t:
        raise SatzFehler([f"'{was}' fehlt"])
    return t


# ── Lernstand ────────────────────────────────────────────────────────

def _zahl(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def pruefe_stand(stand) -> dict:
    """Ein Lernstand darf nur Zahlen und kurze Texte in der erwarteten Form enthalten."""
    if not isinstance(stand, dict):
        raise SatzFehler(["Der Lernstand ist ein Objekt"])
    if len(json.dumps(stand, ensure_ascii=False)) > MAX_STAND_BYTES:
        raise SatzFehler(["Der Lernstand ist zu groß"])
    spuren = stand.get("spuren", {})
    if not isinstance(spuren, dict) or len(spuren) > MAX_SPUREN:
        raise SatzFehler(["'spuren' ist ungültig"])
    sauber = {}
    for k, v in spuren.items():
        if not isinstance(k, str) or len(k) > 60 or not isinstance(v, dict):
            raise SatzFehler(["Eine Spur ist ungültig"])
        zahlen = {n: v.get(n, 0) for n in ("s", "d", "t", "n", "f", "l", "rt")}
        if not all(_zahl(z) and -1 <= z < 1e15 for z in zahlen.values()):
            raise SatzFehler(["Eine Spur enthält ungültige Zahlen"])
        h = v.get("h", [])
        verw = v.get("v", {})
        if not isinstance(h, list) or len(h) > 8 or any(x not in (0, 1) for x in h):
            raise SatzFehler(["Der Verlauf einer Spur ist ungültig"])
        if not isinstance(verw, dict) or len(verw) > 40 or any(not isinstance(a, str) or not _zahl(b) for a, b in verw.items()):
            raise SatzFehler(["Die Verwechslungen einer Spur sind ungültig"])
        sauber[k] = {**zahlen, "h": h, "v": verw}
    kategorien = {}
    for k, v in (stand.get("kategorien") or {}).items() if isinstance(stand.get("kategorien"), dict) else []:
        if not isinstance(v, dict) or not all(_zahl(v.get(n, 0)) for n in ("n", "r", "ms")):
            raise SatzFehler(["Eine Kategorie ist ungültig"])
        kategorien[str(k)[:60]] = {n: v.get(n, 0) for n in ("n", "r", "ms")}
    tage = [t for t in stand.get("tage", []) if isinstance(t, str) and len(t) == 10][-120:] if isinstance(stand.get("tage"), list) else []
    zeiten = {}
    for k, v in (stand.get("zeiten") or {}).items() if isinstance(stand.get("zeiten"), dict) else []:
        if isinstance(v, dict) and _zahl(v.get("ms")) and _zahl(v.get("n")):
            zeiten[str(k)[:20]] = {"ms": v["ms"], "n": v["n"]}
    log = []
    for e in (stand.get("log") or [])[-50:] if isinstance(stand.get("log"), list) else []:
        if isinstance(e, dict):
            log.append({"zeit": _text(e.get("zeit"), 40), "text": _text(e.get("text"), 200), "ok": bool(e.get("ok"))})
    sekunden = stand.get("sekunden", 0)
    return {"version": 1, "spuren": sauber, "kategorien": kategorien, "tage": tage, "zeiten": zeiten, "log": log,
            "sekunden": sekunden if _zahl(sekunden) else 0}


def fuehre_zusammen(a: dict, b: dict) -> dict:
    """Server- und Browserstand vereinen: je Spur gewinnt die mit mehr Antworten, bei Gleichstand die neuere."""
    spuren = dict(a.get("spuren", {}))
    for k, v in b.get("spuren", {}).items():
        x = spuren.get(k)
        if x is None or v["n"] > x["n"] or (v["n"] == x["n"] and v["t"] > x["t"]):
            spuren[k] = v
    kategorien = dict(a.get("kategorien", {}))
    for k, v in b.get("kategorien", {}).items():
        if k not in kategorien or v["n"] > kategorien[k]["n"]:
            kategorien[k] = v
    log = sorted([*a.get("log", []), *b.get("log", [])], key=lambda e: e["zeit"])[-50:]
    return {
        "version": 1, "spuren": spuren, "kategorien": kategorien,
        "tage": sorted(set(a.get("tage", [])) | set(b.get("tage", [])))[-120:],
        "zeiten": {**b.get("zeiten", {}), **a.get("zeiten", {})}, "log": log,
        "sekunden": max(a.get("sekunden", 0), b.get("sekunden", 0)),
    }
