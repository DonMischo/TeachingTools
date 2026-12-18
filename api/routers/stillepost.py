"""Live-Raum der Simulation »Stille Post 3000«.

Stille Post über begrenzte Kanäle: Jede Person startet eine Kette mit einem
vorbereiteten Satz. In jeder Runde wandert jede Kette zur nächsten Person, die
weitergibt, was sie bekommen hat, aber nur durch den Kanal dieser Runde
(Blitzblick, Telegramm, Emojis, Zeichnung, Rauschen). Am Ende werden die Ketten
Schritt für Schritt aufgedeckt.

Sicherheit: kein Ton, jede Eingabe ist in der Länge begrenzt, die Lehrkraft sieht
zu jedem Eintrag den Namen und kann ihn entfernen, Schüler·innen sehen nie, wer
was geschrieben hat. Der Raum lebt im Speicher und ist mit der letzten
Verbindung weg.
"""
import random
import re
import time
import unicodedata
from dataclasses import dataclass, field

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..database import get_db
from ..live_raum import Person, Verbindungen, beitreten
from ..ws_manager import receive_json

router = APIRouter(prefix="/api/stillepost", tags=["stillepost"])

TOOL_SLUG = "stillepost"

# Kanal -> (Art der Eingabe, größte Länge). Die Zeichnung zählt in Zeichen der Data-URL.
KANAELE = {
    "blitz": ("text", 120),
    "telegramm": ("text", 20),
    "emoji": ("emoji", 8),
    "bild": ("bild", 200_000),
    "rauschen": ("text", 120),
}
# Muss zum Spiegel in frontend/src/lib/stillepost/kanaele.ts passen (ein Test prüft es).
EMOJIS = "😀😂😍😢😡😱😴🤔😎🥳🐶🐱🐭🐸🐵🐔🐟🐢🦆🐝🍎🍌🍕🍔🍦🍰🥕🧀🍩🥪⚽🏀🎈🎁🎵📚🎲🔔🔑💡🌞🌈🔥💧🌙⭐⛄🌳🌸🍄🏠🏫🏰🚗🚲🚌🚂🚀⏰💙👍👋👀🎒"
EMOJI_SET = frozenset(EMOJIS)
BILD_PRAEFIX = ("data:image/png;base64,", "data:image/webp;base64,")
_BASE64 = re.compile(r"[A-Za-z0-9+/=]+")
SATZ_MIN, SATZ_MAX = 5, 120
ABGABE_ABSTAND = 1.0
ENTFERNT_TEXT = "(Nachricht entfernt)"


# ── reine Funktionen ───────────────────────────────────────────────────

def inhaber(kette: int, runde: int, n: int) -> int:
    """Wer in Runde `runde` (ab 1) an Kette `kette` arbeitet; Runde 0 ist der Startsatz von Spieler `kette`."""
    return (kette + runde) % n


def runden_zahl(n: int, kanaele: list[str]) -> int:
    """So viele Runden, wie es Kanäle gibt, aber höchstens n − 1: Niemand bekommt die eigene Kette zurück."""
    return max(0, min(len(kanaele), n - 1))


def _bereinigt(text: str) -> str:
    return "".join(c for c in text if unicodedata.category(c)[0] != "C" or c in " ").strip()


def pruefe(kanal: str, art: str, inhalt) -> str | None:
    """Prüft eine Abgabe für den Kanal; gibt den bereinigten Inhalt zurück oder None."""
    if kanal not in KANAELE:
        return None
    erlaubt_art, grenze = KANAELE[kanal]
    if art != erlaubt_art:
        return None
    if art == "text":
        if not isinstance(inhalt, str):
            return None
        text = _bereinigt(inhalt)
        return text if 1 <= len(text) <= grenze else None
    if art == "emoji":
        if not isinstance(inhalt, list) or not 1 <= len(inhalt) <= grenze:
            return None
        if not all(isinstance(e, str) and e in EMOJI_SET for e in inhalt):
            return None
        return "".join(inhalt)
    if art == "bild":
        if not isinstance(inhalt, str) or len(inhalt) > grenze:
            return None
        for praefix in BILD_PRAEFIX:
            if inhalt.startswith(praefix):
                rest = inhalt[len(praefix):]
                return inhalt if rest and _BASE64.fullmatch(rest) else None
    return None


def rauschen(text: str, seed: int) -> str:
    """Ersetzt etwa jeden dritten Buchstaben durch »▒«; gleiche Eingabe und gleicher Seed, gleiches Ergebnis."""
    zufall = random.Random(seed)
    return "".join("▒" if not c.isspace() and zufall.random() < 1 / 3 else c for c in text)


@dataclass
class Eintrag:
    kanal: str  # Kanal, durch den der Eintrag entstand; "start" für den Startsatz
    art: str  # text | emoji | bild
    inhalt: str
    von: str  # key
    durchgereicht: bool = False
    entfernt: bool = False


def sicht(e: Eintrag, kanal: str | None = None, seed: int = 0, name: str | None = None) -> dict:
    """Ein Eintrag, wie ihn jemand sehen darf.

    `kanal` gesetzt: Die Person bekommt den Eintrag durch diesen Kanal und muss ihn weitergeben
    (Rauschen und Blitz gelten nur für Text). `kanal` None: Ansicht in der Auflösung, Inhalt unverändert.
    `name` nur für die Lehrkraft; für alle anderen bleibt der Urheber unsichtbar.
    """
    d = {"kanal": e.kanal, "art": e.art, "inhalt": e.inhalt, "durchgereicht": e.durchgereicht,
         "entfernt": e.entfernt, "blitz": False}
    if e.entfernt:
        if kanal is None:
            d["inhalt"] = None
        else:
            d["art"], d["inhalt"] = "text", ENTFERNT_TEXT
    elif kanal == "rauschen" and e.art == "text":
        d["inhalt"] = rauschen(e.inhalt, seed)
    elif kanal == "blitz" and e.art == "text":
        d["blitz"] = True
    if name is not None:
        d["von"] = name
    return d


# ── Raum ───────────────────────────────────────────────────────────────

@dataclass
class Raum:
    verb: Verbindungen = field(default_factory=Verbindungen)
    namen: dict = field(default_factory=dict)  # key -> Name
    lehrkraft: dict = field(default_factory=dict)  # key -> bool
    reihenfolge: list = field(default_factory=list)  # keys in Beitrittsreihenfolge
    phase: str = "lobby"  # lobby | runde | aufloesung
    mitspieler: list = field(default_factory=list)  # keys der laufenden Partie
    kanaele: list = field(default_factory=list)
    runde: int = 0
    ketten: list = field(default_factory=list)  # je Kette eine Liste von Eintrag
    abgaben: dict = field(default_factory=dict)  # key -> (art, inhalt)
    kette: int = 0
    schritt: int = 0
    zuletzt: dict = field(default_factory=dict)


_raeume: dict[str, Raum] = {}


def _ist_spieler(key: str) -> bool:
    return not key.startswith("l")


def _lobby_spieler(raum: Raum) -> list[str]:
    da = set(raum.verb.keys())
    return [k for k in raum.reihenfolge if _ist_spieler(k) and k in da]


def _runden(raum: Raum) -> int:
    return runden_zahl(len(raum.mitspieler), raum.kanaele)


def _kanal(raum: Raum) -> str | None:
    return raum.kanaele[raum.runde - 1] if raum.phase == "runde" and 1 <= raum.runde <= len(raum.kanaele) else None


def _zustand(raum: Raum, key: str) -> dict:
    lehrer = raum.lehrkraft.get(key, False)
    n = len(raum.mitspieler)
    z: dict = {
        "typ": "zustand", "du": key, "phase": raum.phase, "runde": raum.runde,
        "runden": _runden(raum) if raum.phase != "lobby" else 0,
        "kanal": _kanal(raum), "kanaele": list(raum.kanaele),
        "rolle": "lehrkraft" if lehrer else ("spieler" if (raum.phase == "lobby" and _ist_spieler(key)) or key in raum.mitspieler else "zuschauer"),
    }
    spieler = _lobby_spieler(raum) if raum.phase == "lobby" else raum.mitspieler
    z["anzahl"] = len(spieler)
    if lehrer:
        z["namen"] = [
            {"key": k, "name": raum.namen.get(k, "?"), "abgegeben": k in raum.abgaben,
             "da": k in raum.verb.keys()}
            for k in spieler
        ]
    if raum.phase == "runde":
        z["abgegeben"] = len(raum.abgaben)
        if lehrer:
            # Alles, was gerade im Umlauf ist: roh, mit Urheber und aktuellem Halter.
            z["umlauf"] = [
                {**sicht(raum.ketten[k][raum.runde - 1], name=raum.namen.get(raum.ketten[k][raum.runde - 1].von, "?")),
                 "kette": k, "schritt": raum.runde - 1,
                 "bei": raum.namen.get(raum.mitspieler[inhaber(k, raum.runde, n)], "?")}
                for k in range(n)
            ]
        if key in raum.mitspieler:
            i = raum.mitspieler.index(key)
            k = (i - raum.runde) % n
            vorher = raum.ketten[k][raum.runde - 1]
            z["eintrag"] = sicht(vorher, _kanal(raum), seed=k * 100 + raum.runde)
            z["hatAbgegeben"] = key in raum.abgaben
            if key in raum.abgaben:
                art, inhalt = raum.abgaben[key]
                z["meine"] = {"art": art, "inhalt": inhalt}
    elif raum.phase == "aufloesung":
        kette = raum.ketten[raum.kette]
        z["kette"], z["schritt"], z["ketten"] = raum.kette, raum.schritt, len(raum.ketten)
        z["laenge"] = len(kette)
        z["eintraege"] = [
            sicht(e, name=(raum.namen.get(e.von, "?") if lehrer else None))
            for e in (kette if lehrer else kette[: raum.schritt + 1])
        ]
    return z


async def _senden_alle(raum: Raum) -> None:
    for key in raum.verb.keys():
        await raum.verb.an(key, _zustand(raum, key))


def _runde_beenden(raum: Raum) -> None:
    n = len(raum.mitspieler)
    for i, key in enumerate(raum.mitspieler):
        k = (i - raum.runde) % n
        vorher = raum.ketten[k][raum.runde - 1]
        kanal = raum.kanaele[raum.runde - 1]
        if key in raum.abgaben:
            art, inhalt = raum.abgaben[key]
            raum.ketten[k].append(Eintrag(kanal, art, inhalt, key))
        else:
            raum.ketten[k].append(Eintrag(kanal, vorher.art, vorher.inhalt, key, durchgereicht=True, entfernt=vorher.entfernt))
    raum.abgaben = {}
    if raum.runde >= _runden(raum):
        raum.phase, raum.kette, raum.schritt = "aufloesung", 0, 0
    else:
        raum.runde += 1


def _alle_abgegeben(raum: Raum) -> bool:
    da = [k for k in raum.mitspieler if k in raum.verb.keys()]
    return raum.phase == "runde" and bool(da) and all(k in raum.abgaben for k in da)


def _starten(raum: Raum, saetze, kanaele) -> str | None:
    """Startet die Partie; gibt einen Fehlergrund zurück oder None."""
    spieler = _lobby_spieler(raum)
    n = len(spieler)
    if n < 2:
        return "zu_wenig"
    if not isinstance(kanaele, list) or not isinstance(saetze, list):
        return "ungueltig"
    ids = []
    for k in kanaele:
        if isinstance(k, str) and k in KANAELE and k not in ids:
            ids.append(k)
    if not 1 <= len(ids) <= 5:
        return "kanaele"
    sauber = []
    for s in saetze:
        if isinstance(s, str):
            t = _bereinigt(s)
            if SATZ_MIN <= len(t) <= SATZ_MAX and t not in sauber:
                sauber.append(t)
    if len(sauber) < n:
        return "saetze"
    random.shuffle(sauber)
    raum.mitspieler = spieler
    raum.kanaele = ids
    raum.ketten = [[Eintrag("start", "text", sauber[i], spieler[i])] for i in range(n)]
    raum.abgaben = {}
    raum.phase, raum.runde, raum.kette, raum.schritt = "runde", 1, 0, 0
    return None


@router.websocket("/{code}/ws")
async def stillepost_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
    if not ergebnis:
        return
    _sitzung, person = ergebnis
    code = code.upper()
    key, lehrer = person.key, person.lehrkraft

    raum = _raeume.setdefault(code, Raum())
    raum.namen[key] = person.name
    raum.lehrkraft[key] = lehrer
    if key not in raum.reihenfolge:
        raum.reihenfolge.append(key)
    raum.verb.dazu(key, websocket)
    await _senden_alle(raum)

    try:
        while True:
            n = await receive_json(websocket, db)
            if not isinstance(n, dict):
                continue
            typ = n.get("typ")
            jetzt = time.time()
            aenderung = False
            if typ == "ping":
                await websocket.send_json({"typ": "pong", "c": n.get("c")})
            elif typ == "start" and lehrer and raum.phase == "lobby":
                grund = _starten(raum, n.get("saetze"), n.get("kanaele"))
                if grund:
                    await raum.verb.an(key, {"typ": "fehler", "grund": grund})
                else:
                    aenderung = True
            elif typ == "abgabe" and raum.phase == "runde" and key in raum.mitspieler:
                inhalt = pruefe(raum.kanaele[raum.runde - 1], n.get("art"), n.get("inhalt"))
                if inhalt is None:
                    continue
                if jetzt - raum.zuletzt.get(key, 0) < ABGABE_ABSTAND:
                    await raum.verb.an(key, {"typ": "fehler", "grund": "zu_schnell"})
                    continue
                raum.zuletzt[key] = jetzt
                raum.abgaben[key] = (n["art"], inhalt)
                if _alle_abgegeben(raum):
                    _runde_beenden(raum)
                aenderung = True
            elif typ == "weiter" and lehrer and raum.phase == "runde":
                _runde_beenden(raum)
                aenderung = True
            elif typ == "zeige" and lehrer and raum.phase == "aufloesung":
                k, s = n.get("kette"), n.get("schritt")
                if isinstance(k, int) and isinstance(s, int) and not isinstance(k, bool) and not isinstance(s, bool):
                    k = max(0, min(k, len(raum.ketten) - 1))
                    raum.kette, raum.schritt = k, max(0, min(s, len(raum.ketten[k]) - 1))
                    aenderung = True
            elif typ == "entfernen" and lehrer and raum.phase in ("runde", "aufloesung"):
                k, s = n.get("kette"), n.get("schritt")
                if isinstance(k, int) and isinstance(s, int) and 0 <= k < len(raum.ketten) and 0 <= s < len(raum.ketten[k]):
                    raum.ketten[k][s].entfernt = True
                    # Durchgereichte Kopien dahinter tragen denselben Inhalt: mit entfernen.
                    for e in raum.ketten[k][s + 1:]:
                        if not e.durchgereicht:
                            break
                        e.entfernt = True
                    aenderung = True
            elif typ == "neu" and lehrer:
                raum.phase, raum.runde, raum.kette, raum.schritt = "lobby", 0, 0, 0
                raum.mitspieler, raum.kanaele, raum.ketten, raum.abgaben = [], [], [], {}
                aenderung = True
            if aenderung:
                await _senden_alle(raum)
    except WebSocketDisconnect:
        pass
    finally:
        if raum.verb.weg(key, websocket):
            if raum.verb.leer():
                if _raeume.get(code) is raum:
                    _raeume.pop(code, None)
            else:
                if _alle_abgegeben(raum):
                    _runde_beenden(raum)
                await _senden_alle(raum)
