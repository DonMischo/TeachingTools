"""Das zerstreute Bestiarium in der Sitzung: eine geteilte Welt für alle, die denselben Code benutzen.

Der Spielstand liegt sonst im Browser jeder Person. Gemeinsam sind nur drei Dinge, und die brauchen den Server:
- Sperren: Wer ein Wesen trifft, sperrt es für alle kurz (nicht abgrasen); der Server rechnet die Zeit.
- Mimiken: Ihr Hort wächst mit den Talern der Verlierer, die erste Meldung eines Sieges bekommt alles.
- Tauschbörse: Doppelte Karten lassen sich anbieten und gegen andere tauschen (ohne dass der andere gerade da sein muss).
- Tauschen (live, bestiarium_tauschen.py): Liste, Anfrage und ein Tauschfenster für zwei, die gleichzeitig da sind.
- Duelle: Eine Liste für Duelle gegeneinander. Der Server paart ähnliche Stufen, beide haben DUELL_FRIST_S Sekunden zum Beitreten;
  danach rechnen beide Browser dasselbe Duell aus Saat und Zügen, der Server reicht die Züge nur weiter.
Die Karten selbst bleiben im Browser (siehe docs/sim-integration.md); der Server vertraut der Klasse, nicht dem Gegenteil.

Wo das alles läuft: Wer mit Konto spielt, ist im gemeinsamen Raum »ALLE« (bestiarium_raum.py), gleich in welcher Klassensitzung er sonst
arbeitet; Gäste einer Bestiarium-Sitzung sind mit ihrem Token ebenfalls darin (bestiarium_raum.get_spieler). Der Socket ``/{code}/ws`` klopft nur an (»es gibt Neues«), die Daten holt der Browser per ``/welt``.
"""
import random
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..bestiarium_raum import ALLE_CODE, TOOL_SLUG, alle_sitzung, aufgeben, gast_fuer_alle, get_spieler, klopfe, verbunden, vormerken
from ..database import get_db
from ..live_raum import beitreten
from ..models import BestiariumDuellPartie, BestiariumDuellWunsch, BestiariumMimik, BestiariumSperre, BestiariumTausch, ToolSession
from ..sitzung import anzeigename, sitzung_fuer, teilnehmer
from ..ws_auth import ws_identity
from ..ws_manager import receive_json

router = APIRouter(prefix="/api/bestiarium", tags=["bestiarium"])

# Sekunden, die ein getroffenes Wesen für alle in der Sitzung weg ist
SPERRE_S = 120
# Sekunden, bis eine besiegte Mimik wieder in einer Truhe lauert
MIMIK_NEU_S = 20 * 60
# Hort: so viel kann eine Verliererin höchstens einzahlen, so viel liegt höchstens darin
EINZAHLUNG_MAX, HORT_MAX = 50, 500
OFFEN_MAX = 3
# Duelle: so lange haben beide nach der Paarung Zeit beizutreten (sie stecken vielleicht gerade in einem Kampf)
DUELL_FRIST_S = 120
# so lange dürfen beide nach dem Beitreten ihre Aufstellung melden (geschieht im Browser von selbst)
AUFSTELLUNG_S = 60
# Eine Stufe Abstand passt sofort; je so viele Sekunden Wartezeit darf es eine Stufe mehr sein (höchstens STUFEN_SPANNE)
WARTEN_JE_STUFE_S, STUFEN_SPANNE = 30, 4
# Wer so lange nichts mehr abgefragt hat, gilt im laufenden Duell als weg: Die andere Seite darf den Sieg nehmen
WEG_S = 60
# Ein laufendes Duell, das beide so lange nicht mehr abgefragt haben, wird abgeräumt
VERGESSEN_S = 10 * 60
AKTIV = ("angefragt", "aufstellung", "laeuft")


def _jetzt() -> datetime:
    return datetime.now(timezone.utc)


def _aware(d: datetime | None) -> datetime | None:
    return d if d is None or d.tzinfo else d.replace(tzinfo=timezone.utc)


def _rest(bis: datetime | None, jetzt: datetime) -> int:
    b = _aware(bis)
    return max(0, int((b - jetzt).total_seconds())) if b else 0


def _key(spieler) -> str:
    (spalte, wert), = teilnehmer(spieler).items()
    return f"{spalte[0]}{wert}"


def _sitzung(db: Session, code: str):
    return sitzung_fuer(db, code, "bestiarium", "Das ist keine Bestiarium-Sitzung.")


def _fertig(db: Session, code: str) -> None:
    """Commit, danach den Vorgemerkten Bescheid sagen (bestiarium_raum.klopfe): erst jetzt sehen sie die Änderung."""
    db.commit()
    klopfe(db, code)


def _raum_sperren(db: Session, s_id: int) -> None:
    """Eine Anfrage nach der anderen je Raum, wo mehrere gleichzeitig paaren oder anfragen könnten (jede Abfrage der Welt paart mit):
    Sonst entstünden zwei Partien für dasselbe Paar, und beide sähen eine andere. Hält bis zum Commit."""
    db.query(ToolSession.id).filter_by(id=s_id).with_for_update().first()


class GefundenIn(BaseModel):
    wesen: str = Field(min_length=1, max_length=60)


class BeuteIn(BaseModel):
    taler: int = Field(ge=0, le=10_000)


class TauschIn(BaseModel):
    gibt: str = Field(min_length=1, max_length=60)
    will: str | None = Field(default=None, max_length=60)


class AnnehmenIn(BaseModel):
    gib: str = Field(min_length=1, max_length=60)


def _tausch_out(t: BestiariumTausch, ich: str) -> dict:
    return {"id": t.id, "von": t.von_name, "gibt": t.gibt, "will": t.will, "status": t.status, "mit": t.mit_name,
            "bekommt": t.bekommt, "meins": t.von_key == ich}


@router.get("/{code}/welt")
def welt(code: str, kurz: bool = False, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Alles, was die Welt gerade teilt: gesperrte Wesen, Mimiken, Tauschangebote, Duelle, Tauschen. Die Zeiten sind Restsekunden.
    ``kurz``: nur Sperren, Mimiken und Tauschbörse (die Klassensitzung, in der die Wesen gesperrt werden; Duelle und Tauschen laufen im gemeinsamen Raum)."""
    s = _sitzung(db, code)
    jetzt, ich = _jetzt(), _key(spieler)
    sperren = [{"wesen": x.wesen_id, "rest": _rest(x.bis, jetzt), "von": x.von}
               for x in db.query(BestiariumSperre).filter_by(session_id=s.id).all() if _rest(x.bis, jetzt) > 0]
    mimiken = []
    for m in db.query(BestiariumMimik).filter_by(session_id=s.id).all():
        neu = _rest(_aware(m.besiegt_am) + timedelta(seconds=MIMIK_NEU_S), jetzt) if m.besiegt_am else 0
        mimiken.append({"truhe": m.truhe, "schatz": m.schatz, "besiegt_von": m.besiegt_von if neu else None, "rest": neu})
    tausch = db.query(BestiariumTausch).filter_by(session_id=s.id).order_by(BestiariumTausch.id).all()
    duell = tauschen = None
    if not kurz:
        duell = _duell_stand(db, s.id, ich, jetzt)
        from .bestiarium_tauschen import tauschen_stand   # erst hier: das Modul holt sich seine Helfer aus diesem
        tauschen = tauschen_stand(db, s.id, ich, jetzt)
    _fertig(db, code)
    # offen: alles Angebotene (auch eigenes, zum Zurückziehen); erledigt: eigene, angenommene, noch nicht abgeholte
    return {
        "sperren": sperren, "mimiken": mimiken,
        "tausch": [_tausch_out(t, ich) for t in tausch if t.status == "offen" or (t.von_key == ich and t.status == "getauscht" and not t.abgeholt)],
        **({} if kurz else {"duell": duell, "tauschen": tauschen}),
    }


@router.post("/{code}/gefunden")
def gefunden(code: str, body: GefundenIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Ein Wesen wurde getroffen: für alle in der Sitzung SPERRE_S Sekunden gesperrt."""
    s = _sitzung(db, code)
    name = anzeigename(spieler)[0]
    bis = _jetzt() + timedelta(seconds=SPERRE_S)
    zeile = db.query(BestiariumSperre).filter_by(session_id=s.id, wesen_id=body.wesen).with_for_update().first()
    if zeile is None:
        db.add(BestiariumSperre(session_id=s.id, wesen_id=body.wesen, bis=bis, von=name))
    else:
        zeile.bis, zeile.von = bis, name
    _fertig(db, code)
    return {"wesen": body.wesen, "rest": SPERRE_S}


def _mimik(db: Session, s_id: int, truhe: str) -> BestiariumMimik:
    m = db.query(BestiariumMimik).filter_by(session_id=s_id, truhe=truhe).with_for_update().first()
    if m is None:
        m = BestiariumMimik(session_id=s_id, truhe=truhe, schatz=0)
        db.add(m)
        db.flush()
    return m


@router.post("/{code}/mimik/{truhe}/beute")
def mimik_beute(code: str, truhe: str, body: BeuteIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Gegen die Mimik verloren: Die Taler, die sie abgenommen hat, liegen jetzt in ihrem Hort."""
    s = _sitzung(db, code)
    m = _mimik(db, s.id, truhe[:80])
    m.schatz = min(HORT_MAX, m.schatz + min(body.taler, EINZAHLUNG_MAX))
    _fertig(db, code)
    return {"schatz": m.schatz}


@router.post("/{code}/mimik/{truhe}/besiegt")
def mimik_besiegt(code: str, truhe: str, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Die Mimik besiegt: Wer zuerst meldet, bekommt den ganzen Hort. Wer danach meldet, geht leer aus, bis sie sich neu versteckt hat."""
    s = _sitzung(db, code)
    m = _mimik(db, s.id, truhe[:80])
    jetzt = _jetzt()
    if m.besiegt_am and _rest(_aware(m.besiegt_am) + timedelta(seconds=MIMIK_NEU_S), jetzt) > 0:
        _fertig(db, code)
        return {"hort": 0, "schon": True, "von": m.besiegt_von}
    hort = m.schatz
    m.schatz, m.besiegt_am, m.besiegt_von = 0, jetzt, anzeigename(spieler)[0]
    _fertig(db, code)
    return {"hort": hort, "schon": False, "von": m.besiegt_von}


@router.post("/{code}/tausch", status_code=201)
def tausch_anbieten(code: str, body: TauschIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    s = _sitzung(db, code)
    ich = _key(spieler)
    offen = db.query(BestiariumTausch).filter_by(session_id=s.id, von_key=ich, status="offen").count()
    if offen >= OFFEN_MAX:
        raise HTTPException(409, f"Du hast schon {OFFEN_MAX} offene Angebote.")
    if body.will == body.gibt:
        raise HTTPException(422, "Gleiche Karte gegen gleiche Karte tauscht nichts.")
    t = BestiariumTausch(session_id=s.id, von_key=ich, von_name=anzeigename(spieler)[0], gibt=body.gibt, will=body.will)
    db.add(t)
    _fertig(db, code)
    db.refresh(t)
    return _tausch_out(t, ich)


def _angebot(db: Session, s_id: int, tid: int) -> BestiariumTausch:
    t = db.query(BestiariumTausch).filter_by(id=tid, session_id=s_id).with_for_update().first()
    if t is None:
        raise HTTPException(404, "Angebot nicht gefunden")
    return t


@router.post("/{code}/tausch/{tid}/annehmen")
def tausch_annehmen(code: str, tid: int, body: AnnehmenIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Ein Angebot annehmen und dafür die Karte ``gib`` abgeben. Wer zuerst kommt, bekommt es."""
    s = _sitzung(db, code)
    ich = _key(spieler)
    t = _angebot(db, s.id, tid)
    if t.status != "offen":
        raise HTTPException(409, "Das Angebot ist nicht mehr da.")
    if t.von_key == ich:
        raise HTTPException(400, "Das ist dein eigenes Angebot.")
    if t.will and body.gib != t.will:
        raise HTTPException(400, "Gewünscht ist eine bestimmte Karte.")
    if body.gib == t.gibt:
        raise HTTPException(422, "Gleiche Karte gegen gleiche Karte tauscht nichts.")
    t.status, t.mit_key, t.mit_name, t.bekommt = "getauscht", ich, anzeigename(spieler)[0], body.gib
    vormerken(db, t.von_key)
    _fertig(db, code)
    return {"erhaelt": t.gibt, "gibt": body.gib}


@router.post("/{code}/tausch/{tid}/abholen")
def tausch_abholen(code: str, tid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Der Anbietende holt die Karte ab, die er bekommen hat."""
    s = _sitzung(db, code)
    t = _angebot(db, s.id, tid)
    if t.von_key != _key(spieler) or t.status != "getauscht":
        raise HTTPException(404, "Nichts abzuholen.")
    if t.abgeholt:
        raise HTTPException(409, "Schon abgeholt.")
    t.abgeholt = True
    _fertig(db, code)
    return {"erhaelt": t.bekommt, "gibt": t.gibt}


@router.delete("/{code}/tausch/{tid}", status_code=204)
def tausch_zurueckziehen(code: str, tid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    s = _sitzung(db, code)
    t = _angebot(db, s.id, tid)
    if t.von_key != _key(spieler):
        raise HTTPException(403, "Nur das eigene Angebot lässt sich zurückziehen.")
    if t.status == "offen":
        t.status = "zurueck"
        _fertig(db, code)


# ---------------------------------------------------------------------------
# Duelle gegeneinander: Liste, Paarung, Beitreten, Züge


class AnmeldenIn(BaseModel):
    stufe: int = Field(ge=1, le=5)


class BeitretenIn(BaseModel):
    # so viele Karten bringt die Person höchstens mit (ihr Deck); gespielt wird mit der kleineren Zahl beider
    groesse: int = Field(ge=1, le=60)


class DeckIn(BaseModel):
    karten: list[str] = Field(min_length=1, max_length=60)
    studiert: list[str] = Field(default_factory=list, max_length=600)


class KniffIn(BaseModel):
    von: int = Field(ge=0, le=2)
    i: int = Field(ge=0, le=20)
    nach: int = Field(ge=0, le=2)


class ZugIn(BaseModel):
    nr: int = Field(ge=0, le=500)
    art: Literal["legen", "passen", "aufgeben"]
    karte: str | None = Field(default=None, max_length=60)
    ort: int | None = Field(default=None, ge=0, le=2)
    kniff: KniffIn | None = None


class EndeIn(BaseModel):
    ergebnis: Literal["sieg0", "sieg1", "remis"]


def _seite(p: BestiariumDuellPartie, ich: str) -> int | None:
    return 0 if p.a_key == ich else 1 if p.b_key == ich else None


def _partie_out(p: BestiariumDuellPartie, ich: str, jetzt: datetime, voll: bool = False) -> dict:
    seite = _seite(p, ich)
    a = seite == 0
    gesehen = _aware(p.b_gesehen if a else p.a_gesehen)
    out = {
        "id": p.id, "status": p.status, "seite": seite,
        "ich_da": p.a_da if a else p.b_da,
        "gegner": {"name": p.b_name if a else p.a_name, "stufe": p.b_stufe if a else p.a_stufe, "da": p.b_da if a else p.a_da},
        "rest": _rest(p.frist, jetzt) if p.status in ("angefragt", "aufstellung") else 0,
        "groesse": min(p.a_groesse, p.b_groesse) if p.a_groesse and p.b_groesse else None,
        "ergebnis": p.ergebnis,
        "gegner_weg": p.status == "laeuft" and (gesehen is None or (jetzt - gesehen).total_seconds() > WEG_S),
    }
    if voll:
        out.update({
            "saat": p.saat if p.status in ("aufstellung", "laeuft", "beendet") else None,
            "stufen": [p.a_stufe, p.b_stufe], "namen": [p.a_name, p.b_name],
            "ich_deck": bool(p.a_deck if a else p.b_deck),
            "decks": [p.a_deck, p.b_deck] if p.status in ("laeuft", "beendet") else None,
            "zuege": p.zuege or [],
        })
    return out


def _aktive(db: Session, s_id: int) -> list[BestiariumDuellPartie]:
    return db.query(BestiariumDuellPartie).filter(BestiariumDuellPartie.session_id == s_id, BestiariumDuellPartie.status.in_(AKTIV)).all()


def _auf_liste(db: Session, s_id: int, key: str, name: str, stufe: int, seit: datetime) -> None:
    if db.query(BestiariumDuellWunsch).filter_by(session_id=s_id, key=key).first() is None:
        db.add(BestiariumDuellWunsch(session_id=s_id, key=key, name=name, stufe=stufe, seit=seit))


def _aufraeumen(db: Session, s_id: int, jetzt: datetime) -> None:
    """Abgelaufene Fristen: Wer beigetreten war, kommt zurück auf die Liste; wer nicht kam, bleibt draußen."""
    for p in _aktive(db, s_id):
        if p.status in ("angefragt", "aufstellung") and _rest(p.frist, jetzt) <= 0:
            p.status = "verfallen"
            for key, name, stufe, da in ((p.a_key, p.a_name, p.a_stufe, p.a_da), (p.b_key, p.b_name, p.b_stufe, p.b_da)):
                if da:
                    _auf_liste(db, s_id, key, name, stufe, jetzt)
        elif p.status == "laeuft":
            zuletzt = max((_aware(x) for x in (p.a_gesehen, p.b_gesehen) if x), default=_aware(p.frist))
            if (jetzt - zuletzt).total_seconds() > VERGESSEN_S:
                p.status = "verfallen"
    db.flush()


def _spanne(seit: datetime, jetzt: datetime) -> int:
    return min(STUFEN_SPANNE, 1 + int((jetzt - _aware(seit)).total_seconds()) // WARTEN_JE_STUFE_S)


def _neue_partie(db: Session, s_id: int, a: tuple[str, str, int], b: tuple[str, str, int], jetzt: datetime) -> BestiariumDuellPartie:
    p = BestiariumDuellPartie(session_id=s_id, a_key=a[0], a_name=a[1], a_stufe=a[2], b_key=b[0], b_name=b[1], b_stufe=b[2],
                              status="angefragt", frist=jetzt + timedelta(seconds=DUELL_FRIST_S), saat=random.randrange(1, 2**31 - 1), zuege=[])
    db.add(p)
    for key in (a[0], b[0]):
        db.query(BestiariumDuellWunsch).filter_by(session_id=s_id, key=key).delete()
    db.flush()
    vormerken(db, a[0], b[0])
    return p


def _paaren(db: Session, s_id: int, jetzt: datetime) -> None:
    """Paart wartende Einträge: zuerst wer am längsten wartet, mit dem Nächsten in der Stufe, der in der Spanne liegt."""
    wartend = db.query(BestiariumDuellWunsch).filter_by(session_id=s_id).order_by(BestiariumDuellWunsch.seit, BestiariumDuellWunsch.id).all()
    if len(wartend) < 2:
        return
    _raum_sperren(db, s_id)   # danach neu lesen: Wer vor uns dran war, hat vielleicht schon gepaart
    wartend = db.query(BestiariumDuellWunsch).filter_by(session_id=s_id).order_by(BestiariumDuellWunsch.seit, BestiariumDuellWunsch.id).all()
    vergeben: set[str] = set()
    for x in wartend:
        if x.key in vergeben:
            continue
        passend = [y for y in wartend if y.key != x.key and y.key not in vergeben
                   and abs(y.stufe - x.stufe) <= max(_spanne(x.seit, jetzt), _spanne(y.seit, jetzt))]
        if not passend:
            continue
        y = min(passend, key=lambda y: (abs(y.stufe - x.stufe), _aware(y.seit), y.id))
        vergeben |= {x.key, y.key}
        _neue_partie(db, s_id, (x.key, x.name, x.stufe), (y.key, y.name, y.stufe), jetzt)


def _duell_stand(db: Session, s_id: int, ich: str, jetzt: datetime) -> dict:
    _aufraeumen(db, s_id, jetzt)
    _paaren(db, s_id, jetzt)
    liste = db.query(BestiariumDuellWunsch).filter_by(session_id=s_id).order_by(BestiariumDuellWunsch.seit, BestiariumDuellWunsch.id).all()
    meine = [p for p in _aktive(db, s_id) if ich in (p.a_key, p.b_key)]
    return {
        "liste": [{"id": w.id, "name": w.name, "stufe": w.stufe, "meins": w.key == ich, "wartet": int((jetzt - _aware(w.seit)).total_seconds())} for w in liste],
        "partie": _partie_out(max(meine, key=lambda p: p.id), ich, jetzt) if meine else None,
    }


def _hat_partie(db: Session, s_id: int, key: str) -> bool:
    return any(key in (p.a_key, p.b_key) for p in _aktive(db, s_id))


@router.post("/{code}/duell/liste")
def duell_anmelden(code: str, body: AnmeldenIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Auf die Duell-Liste. Steht schon jemand Passendes darauf, entsteht sofort eine Paarung."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _raum_sperren(db, s.id)
    _aufraeumen(db, s.id, jetzt)
    if _hat_partie(db, s.id, ich):
        raise HTTPException(409, "Du hast schon ein Duell offen.")
    w = db.query(BestiariumDuellWunsch).filter_by(session_id=s.id, key=ich).first()
    if w is None:
        db.add(BestiariumDuellWunsch(session_id=s.id, key=ich, name=anzeigename(spieler)[0], stufe=body.stufe, seit=jetzt))
    else:
        w.stufe = body.stufe
    db.flush()
    out = _duell_stand(db, s.id, ich, jetzt)
    _fertig(db, code)
    return out


@router.delete("/{code}/duell/liste", status_code=204)
def duell_abmelden(code: str, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    s = _sitzung(db, code)
    db.query(BestiariumDuellWunsch).filter_by(session_id=s.id, key=_key(spieler)).delete()
    _fertig(db, code)


@router.post("/{code}/duell/fordern/{wid}")
def duell_fordern(code: str, wid: int, body: AnmeldenIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Jemanden auf der Liste direkt fordern, ganz gleich, welche Stufe. Auch wer selbst nicht auf der Liste steht, darf fordern."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _raum_sperren(db, s.id)
    _aufraeumen(db, s.id, jetzt)
    w = db.query(BestiariumDuellWunsch).filter_by(id=wid, session_id=s.id).first()
    if w is None:
        raise HTTPException(404, "Der Eintrag ist nicht mehr auf der Liste.")
    if w.key == ich:
        raise HTTPException(400, "Gegen dich selbst geht es nicht.")
    if _hat_partie(db, s.id, ich) or _hat_partie(db, s.id, w.key):
        raise HTTPException(409, "Einer von euch hat schon ein Duell offen.")
    p = _neue_partie(db, s.id, (ich, anzeigename(spieler)[0], body.stufe), (w.key, w.name, w.stufe), jetzt)
    out = _partie_out(p, ich, jetzt)
    _fertig(db, code)
    return out


def _partie(db: Session, s_id: int, pid: int, ich: str) -> BestiariumDuellPartie:
    p = db.query(BestiariumDuellPartie).filter_by(id=pid, session_id=s_id).with_for_update().first()
    if p is None or _seite(p, ich) is None:
        raise HTTPException(404, "Duell nicht gefunden")
    return p


@router.post("/{code}/duell/{pid}/beitreten")
def duell_beitreten(code: str, pid: int, body: BeitretenIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Beitreten. Sind beide da, beginnt die Aufstellung: Gespielt wird mit der kleineren Deckgröße der beiden."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _aufraeumen(db, s.id, jetzt)
    p = _partie(db, s.id, pid, ich)
    if p.status != "angefragt":
        raise HTTPException(409, "Dieses Duell wartet nicht mehr auf dich.")
    if _seite(p, ich) == 0:
        p.a_da, p.a_groesse, p.a_gesehen = True, body.groesse, jetzt
    else:
        p.b_da, p.b_groesse, p.b_gesehen = True, body.groesse, jetzt
    if p.a_da and p.b_da:
        p.status, p.frist = "aufstellung", jetzt + timedelta(seconds=AUFSTELLUNG_S)
    vormerken(db, p.a_key, p.b_key)
    _fertig(db, code)
    return _partie_out(p, ich, jetzt, voll=True)


@router.post("/{code}/duell/{pid}/ablehnen")
def duell_ablehnen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Ablehnen: Die andere Seite kommt zurück auf die Liste, man selbst nicht."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    p = _partie(db, s.id, pid, ich)
    if p.status not in ("angefragt", "aufstellung"):
        raise HTTPException(409, "Das Duell läuft schon oder ist vorbei.")
    p.status = "abgelehnt"
    if _seite(p, ich) == 0:
        _auf_liste(db, s.id, p.b_key, p.b_name, p.b_stufe, jetzt)
    else:
        _auf_liste(db, s.id, p.a_key, p.a_name, p.a_stufe, jetzt)
    vormerken(db, p.a_key, p.b_key)
    _fertig(db, code)
    return {"status": p.status}


@router.post("/{code}/duell/{pid}/deck")
def duell_deck(code: str, pid: int, body: DeckIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Die eigene Aufstellung melden (so viele Karten wie ``groesse``). Sind beide Decks da, läuft das Duell."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _aufraeumen(db, s.id, jetzt)
    p = _partie(db, s.id, pid, ich)
    if p.status != "aufstellung":
        raise HTTPException(409, "Gerade wird keine Aufstellung erwartet.")
    groesse = min(p.a_groesse or 0, p.b_groesse or 0)
    if len(body.karten) != groesse or len(set(body.karten)) != groesse:
        raise HTTPException(422, f"Die Aufstellung braucht {groesse} verschiedene Karten.")
    deck = {"karten": body.karten, "studiert": [k for k in body.studiert if k in body.karten]}
    if _seite(p, ich) == 0:
        p.a_deck, p.a_gesehen = deck, jetzt
    else:
        p.b_deck, p.b_gesehen = deck, jetzt
    if p.a_deck and p.b_deck:
        p.status = "laeuft"
    vormerken(db, p.a_key, p.b_key)
    _fertig(db, code)
    return _partie_out(p, ich, jetzt, voll=True)


@router.get("/{code}/duell/{pid}")
def duell_lesen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Der ganze Stand eines Duells für die beiden, die es spielen. Jede Abfrage zählt als »noch da«."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _aufraeumen(db, s.id, jetzt)
    p = _partie(db, s.id, pid, ich)
    if _seite(p, ich) == 0:
        p.a_gesehen = jetzt
    else:
        p.b_gesehen = jetzt
    _fertig(db, code)
    return _partie_out(p, ich, jetzt, voll=True)


@router.post("/{code}/duell/{pid}/zug")
def duell_zug(code: str, pid: int, body: ZugIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Einen Zug anhängen. ``nr`` muss die Zahl der bisherigen Züge sein: So kommt keiner doppelt und keiner durcheinander.
    Ob der Zug nach den Regeln geht, prüfen die beiden Browser (sie rechnen dasselbe Duell)."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    p = _partie(db, s.id, pid, ich)
    if p.status != "laeuft":
        raise HTTPException(409, "Das Duell läuft nicht.")
    zuege = list(p.zuege or [])
    if body.nr != len(zuege):
        raise HTTPException(409, "Der Zug passt nicht mehr zum Stand: Lade das Duell neu.")
    if body.art == "legen" and (body.karte is None or body.ort is None):
        raise HTTPException(422, "Zum Legen braucht es Karte und Ort.")
    seite = _seite(p, ich)
    zug = {"von": seite, "art": body.art}
    if body.art == "legen":
        zug.update({"karte": body.karte, "ort": body.ort})
        if body.kniff:
            zug["kniff"] = body.kniff.model_dump()
    zuege.append(zug)
    p.zuege = zuege
    if seite == 0:
        p.a_gesehen = jetzt
    else:
        p.b_gesehen = jetzt
    if body.art == "aufgeben":
        p.status, p.ergebnis = "beendet", "sieg1" if seite == 0 else "sieg0"
    vormerken(db, p.a_key, p.b_key)
    vormerken(db, p.a_key, p.b_key)
    _fertig(db, code)
    return {"nr": len(zuege)}


@router.post("/{code}/duell/{pid}/ende")
def duell_ende(code: str, pid: int, body: EndeIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Das Duell ist nach den Regeln zu Ende (beide Browser wissen es; wer zuerst meldet, trägt es ein)."""
    s = _sitzung(db, code)
    ich = _key(spieler)
    p = _partie(db, s.id, pid, ich)
    if p.status == "laeuft":
        p.status, p.ergebnis = "beendet", body.ergebnis
        vormerken(db, p.a_key, p.b_key)
        _fertig(db, code)
    return {"status": p.status, "ergebnis": p.ergebnis}


@router.post("/{code}/duell/{pid}/weg")
def duell_weg(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Die andere Seite ist seit WEG_S Sekunden weg: Wer geblieben ist, nimmt den Sieg."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    p = _partie(db, s.id, pid, ich)
    if p.status != "laeuft" or not _partie_out(p, ich, jetzt)["gegner_weg"]:
        raise HTTPException(409, "Dein Gegenüber ist noch da.")
    p.status, p.ergebnis = "beendet", "sieg0" if _seite(p, ich) == 0 else "sieg1"
    vormerken(db, p.a_key, p.b_key)
    _fertig(db, code)
    return {"status": p.status, "ergebnis": p.ergebnis}


# ---------------------------------------------------------------------------
# Der gemeinsame Raum und das Anklopfen (bestiarium_raum.py)


@router.get("/raum")
def raum(db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Die Sitzung des gemeinsamen Raums für alle mit Konto: Spielstand und Welt hängen nicht mehr an der Klassensitzung."""
    return {"code": alle_sitzung(db).code}


@router.websocket("/{code}/ws")
async def anklopfen_ws(code: str, websocket: WebSocket, db: Session = Depends(get_db)):
    """Nur zum Anklopfen: Der Server schickt ``{"t": "neu"}``, wenn für diese Person etwas Neues bereitliegt (Duell gefunden,
    Tauschanfrage, Gegenüber hat gesetzt). Der Browser holt es dann gleich per ``/welt``. Vom Browser kommt nichts außer »ping«."""
    gast = None
    if code.upper() == ALLE_CODE and not ws_identity(websocket, db):
        # Im Raum »ALLE« zählen auch Gäste aus einer Bestiarium-Sitzung (beitreten kennt nur Gäste dieser einen Sitzung)
        gast = gast_fuer_alle(websocket.query_params.get("guest_token"), db)
    if gast is not None:
        await websocket.accept()
        key = f"g{gast.id}"
    else:
        ergebnis = await beitreten(websocket, code, TOOL_SLUG, db)
        if not ergebnis:
            return
        _s, person = ergebnis
        # Die Live-Räume nennen Lehrkräfte »l<id>«, die Tabellen dieser Welt »t<id>« (_key): hier gilt der Schlüssel der Tabellen
        key = "t" + person.key[1:] if person.key.startswith("l") else person.key
    v = verbunden(code)
    v.dazu(key, websocket)
    try:
        while True:
            n = await receive_json(websocket, db)
            if isinstance(n, dict) and n.get("t") == "ping":
                await websocket.send_json({"t": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        v.weg(key, websocket)
        aufgeben(code, v)
