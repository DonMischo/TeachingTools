"""Bestiarium, Tauschen (live): wie bei Pokémon. Wer tauschen möchte, setzt sich auf die Liste; andere fragen ihn an. Sagt er zu,
öffnet sich bei beiden ein Tauschfenster: Jede Seite legt Karten ins Gebot, sperrt es und stimmt zu. Jede Änderung am Gebot löst
alle Sperren und Zusagen, damit niemand etwas annimmt, das sich gerade geändert hat. Stimmen beide zu, ist getauscht.

Die Tauschbörse (Angebot suchen und annehmen, ohne dass der andere da sein muss) bleibt in bestiarium.py; hier geht es um zwei, die gleichzeitig da sind.
Die Karten liegen im Browser (docs/sim-integration.md): Der Server hält nur die Gebote als Kennungen und den Ablauf, jede Seite
prüft bei sich, was sie geben kann und annehmen darf. Wer ein Ergebnis abholt, tut das genau einmal.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..bestiarium_raum import get_spieler, vormerken
from ..database import get_db
from ..models import BestiariumTauschenPartie, BestiariumTauschenWunsch
from ..sitzung import anzeigename
from .bestiarium import _aware, _fertig, _key, _raum_sperren, _rest, _sitzung

router = APIRouter(prefix="/api/bestiarium", tags=["bestiarium"])

# So lange hat die angefragte Person, zuzusagen
ANFRAGE_S = 120
# So viele Karten legt jede Seite höchstens ins Gebot
GEBOT_MAX = 6
# Offenes Fenster: Wer so lange nicht mehr abgefragt hat, ist weg, und das Tauschen wird abgebrochen (es steht nichts auf dem Spiel)
WEG_S = 90
# In der Liste steht nur, wer in dieser Zeit die Welt abgefragt hat; wer länger weg ist, wird aus der Liste genommen
LISTE_S = 60
AKTIV = ("angefragt", "offen")


def _jetzt() -> datetime:
    return datetime.now(timezone.utc)


def _seite(p: BestiariumTauschenPartie, ich: str) -> int | None:
    return 0 if p.a_key == ich else 1 if p.b_key == ich else None


def _out(p: BestiariumTauschenPartie, ich: str, jetzt: datetime) -> dict:
    a = _seite(p, ich) == 0
    gesehen = _aware(p.b_gesehen if a else p.a_gesehen)
    return {
        "id": p.id, "status": p.status, "seite": 0 if a else 1,
        "gegner": p.b_name if a else p.a_name,
        "rest": _rest(p.frist, jetzt) if p.status == "angefragt" else 0,
        "ich": {"gebot": list((p.a_gebot if a else p.b_gebot) or []), "fest": p.a_fest if a else p.b_fest,
                "ok": p.a_ok if a else p.b_ok, "abgeholt": p.a_abgeholt if a else p.b_abgeholt},
        "er": {"gebot": list((p.b_gebot if a else p.a_gebot) or []), "fest": p.b_fest if a else p.a_fest, "ok": p.b_ok if a else p.a_ok},
        "gegner_weg": p.status == "offen" and (gesehen is None or (jetzt - gesehen).total_seconds() > WEG_S // 2),
    }


def _aktive(db: Session, s_id: int) -> list[BestiariumTauschenPartie]:
    return db.query(BestiariumTauschenPartie).filter(BestiariumTauschenPartie.session_id == s_id, BestiariumTauschenPartie.status.in_(AKTIV)).all()


def _hat_partie(db: Session, s_id: int, key: str) -> bool:
    return any(key in (p.a_key, p.b_key) for p in _aktive(db, s_id))


def _aufraeumen(db: Session, s_id: int, jetzt: datetime) -> None:
    """Abgelaufene Anfragen verfallen, verlassene Fenster brechen ab, vergessene Listeneinträge verschwinden."""
    for p in _aktive(db, s_id):
        if p.status == "angefragt" and _rest(p.frist, jetzt) <= 0:
            p.status = "verfallen"
        elif p.status == "offen":
            zuletzt = [_aware(x) for x in (p.a_gesehen, p.b_gesehen)]
            if any(z is None or (jetzt - z).total_seconds() > WEG_S for z in zuletzt):
                p.status = "abgebrochen"
    db.query(BestiariumTauschenWunsch).filter(BestiariumTauschenWunsch.session_id == s_id,
                                              BestiariumTauschenWunsch.gesehen < jetzt - timedelta(seconds=10 * 60)).delete()
    db.flush()


def tauschen_stand(db: Session, s_id: int, ich: str, jetzt: datetime) -> dict:
    """Für ``/welt``: die Liste und die eigene Partie. Das ist, was offen ist, oder ein Tausch, dessen Ergebnis man noch nicht abgeholt hat."""
    _aufraeumen(db, s_id, jetzt)
    mein = db.query(BestiariumTauschenWunsch).filter_by(session_id=s_id, key=ich).first()
    if mein is not None:
        mein.gesehen = jetzt   # jede Abfrage der Welt zählt als »noch da«
    sichtbar = jetzt - timedelta(seconds=LISTE_S)
    liste = [w for w in db.query(BestiariumTauschenWunsch).filter_by(session_id=s_id).order_by(BestiariumTauschenWunsch.seit, BestiariumTauschenWunsch.id).all()
             if w.key == ich or _aware(w.gesehen) >= sichtbar]
    meine = [p for p in _aktive(db, s_id) if ich in (p.a_key, p.b_key)]
    if not meine:
        meine = [p for p in db.query(BestiariumTauschenPartie).filter_by(session_id=s_id, status="getauscht").all()
                 if ich in (p.a_key, p.b_key) and not (p.a_abgeholt if p.a_key == ich else p.b_abgeholt)]
    return {
        "liste": [{"id": w.id, "name": w.name, "meins": w.key == ich, "wartet": int((jetzt - _aware(w.seit)).total_seconds())} for w in liste],
        "partie": _out(max(meine, key=lambda p: p.id), ich, jetzt) if meine else None,
    }


def _partie(db: Session, s_id: int, pid: int, ich: str) -> BestiariumTauschenPartie:
    p = db.query(BestiariumTauschenPartie).filter_by(id=pid, session_id=s_id).with_for_update().first()
    if p is None or _seite(p, ich) is None:
        raise HTTPException(404, "Tauschfenster nicht gefunden")
    return p


def _gesehen(p: BestiariumTauschenPartie, ich: str, jetzt: datetime) -> None:
    if _seite(p, ich) == 0:
        p.a_gesehen = jetzt
    else:
        p.b_gesehen = jetzt


def _offen(p: BestiariumTauschenPartie) -> None:
    if p.status != "offen":
        raise HTTPException(409, "Das Tauschfenster ist nicht offen.")


def _loesen(p: BestiariumTauschenPartie) -> None:
    """Das Gebot hat sich geändert: alle Sperren und Zusagen sind hinfällig."""
    p.a_fest = p.b_fest = p.a_ok = p.b_ok = False


class GebotIn(BaseModel):
    karten: list[str] = Field(max_length=GEBOT_MAX)


class FestIn(BaseModel):
    fest: bool


class OkIn(BaseModel):
    ok: bool


@router.post("/{code}/tauschen/liste")
def tauschen_anmelden(code: str, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Auf die Liste derer, die tauschen möchten."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _raum_sperren(db, s.id)
    _aufraeumen(db, s.id, jetzt)
    if _hat_partie(db, s.id, ich):
        raise HTTPException(409, "Du hast schon ein Tauschfenster offen.")
    w = db.query(BestiariumTauschenWunsch).filter_by(session_id=s.id, key=ich).first()
    if w is None:
        db.add(BestiariumTauschenWunsch(session_id=s.id, key=ich, name=anzeigename(spieler)[0], seit=jetzt, gesehen=jetzt))
    else:
        w.gesehen = jetzt
    db.flush()
    out = tauschen_stand(db, s.id, ich, jetzt)
    _fertig(db, code)
    return out


@router.delete("/{code}/tauschen/liste", status_code=204)
def tauschen_abmelden(code: str, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    s = _sitzung(db, code)
    db.query(BestiariumTauschenWunsch).filter_by(session_id=s.id, key=_key(spieler)).delete()
    _fertig(db, code)


@router.post("/{code}/tauschen/fragen/{wid}")
def tauschen_fragen(code: str, wid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Jemanden auf der Liste zum Tauschen anfragen. Die Person hat ANFRAGE_S Sekunden zum Zusagen."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _raum_sperren(db, s.id)
    _aufraeumen(db, s.id, jetzt)
    w = db.query(BestiariumTauschenWunsch).filter_by(id=wid, session_id=s.id).first()
    if w is None:
        raise HTTPException(404, "Die Person steht nicht mehr auf der Liste.")
    if w.key == ich:
        raise HTTPException(400, "Mit dir selbst tauscht es sich schlecht.")
    if _hat_partie(db, s.id, ich) or _hat_partie(db, s.id, w.key):
        raise HTTPException(409, "Einer von euch hat schon ein Tauschfenster offen.")
    p = BestiariumTauschenPartie(session_id=s.id, a_key=ich, a_name=anzeigename(spieler)[0], b_key=w.key, b_name=w.name,
                                 status="angefragt", frist=jetzt + timedelta(seconds=ANFRAGE_S), a_gebot=[], b_gebot=[], a_gesehen=jetzt)
    db.add(p)
    for key in (ich, w.key):
        db.query(BestiariumTauschenWunsch).filter_by(session_id=s.id, key=key).delete()
    db.flush()
    vormerken(db, w.key)
    out = _out(p, ich, jetzt)
    _fertig(db, code)
    return out


@router.post("/{code}/tauschen/{pid}/zusagen")
def tauschen_zusagen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Die angefragte Person sagt zu: das Fenster öffnet sich für beide."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _aufraeumen(db, s.id, jetzt)
    p = _partie(db, s.id, pid, ich)
    if p.status != "angefragt" or _seite(p, ich) != 1:
        raise HTTPException(409, "Diese Anfrage wartet nicht auf dich.")
    p.status = "offen"
    p.a_gesehen = p.b_gesehen = jetzt
    vormerken(db, p.a_key)
    out = _out(p, ich, jetzt)
    _fertig(db, code)
    return out


@router.post("/{code}/tauschen/{pid}/ablehnen")
def tauschen_ablehnen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Die angefragte Person lehnt ab; der, der angefragt hat, kann es bei jemand anderem versuchen."""
    s = _sitzung(db, code)
    ich = _key(spieler)
    p = _partie(db, s.id, pid, ich)
    if p.status != "angefragt" or _seite(p, ich) != 1:
        raise HTTPException(409, "Diese Anfrage wartet nicht auf dich.")
    p.status = "abgelehnt"
    vormerken(db, p.a_key)
    _fertig(db, code)
    return {"status": p.status}


@router.post("/{code}/tauschen/{pid}/abbrechen")
def tauschen_abbrechen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Jede Seite kann das Fenster jederzeit schließen, solange nicht getauscht ist (die Anfrage zurückziehen eingeschlossen)."""
    s = _sitzung(db, code)
    ich = _key(spieler)
    p = _partie(db, s.id, pid, ich)
    if p.status in AKTIV:
        p.status = "abgebrochen"
        vormerken(db, p.a_key, p.b_key)
        _fertig(db, code)
    return {"status": p.status}


@router.get("/{code}/tauschen/{pid}")
def tauschen_lesen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Der Stand des Tauschfensters für die beiden. Jede Abfrage zählt als »noch da«."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    _aufraeumen(db, s.id, jetzt)
    p = _partie(db, s.id, pid, ich)
    if p.status in AKTIV:
        _gesehen(p, ich, jetzt)
    out = _out(p, ich, jetzt)
    db.commit()
    return out


@router.post("/{code}/tauschen/{pid}/gebot")
def tauschen_gebot(code: str, pid: int, body: GebotIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Das eigene Gebot setzen (ersetzt das bisherige). Löst alle Sperren und Zusagen."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    p = _partie(db, s.id, pid, ich)
    _offen(p)
    if len(set(body.karten)) != len(body.karten) or any(not k or len(k) > 60 for k in body.karten):
        raise HTTPException(422, "Jede Karte nur einmal.")
    if _seite(p, ich) == 0:
        p.a_gebot = list(body.karten)
    else:
        p.b_gebot = list(body.karten)
    _loesen(p)
    _gesehen(p, ich, jetzt)
    vormerken(db, p.a_key, p.b_key)
    out = _out(p, ich, jetzt)
    _fertig(db, code)
    return out


@router.post("/{code}/tauschen/{pid}/fest")
def tauschen_fest(code: str, pid: int, body: FestIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Das eigene Gebot sperren (oder wieder lösen, das nimmt auch die Zusagen zurück). Sperren geht nur mit mindestens einer Karte."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    p = _partie(db, s.id, pid, ich)
    _offen(p)
    a = _seite(p, ich) == 0
    if body.fest and not (p.a_gebot if a else p.b_gebot):
        raise HTTPException(422, "Leg erst mindestens eine Karte ins Gebot.")
    if a:
        p.a_fest = body.fest
    else:
        p.b_fest = body.fest
    if not body.fest:
        p.a_ok = p.b_ok = False
    _gesehen(p, ich, jetzt)
    vormerken(db, p.a_key, p.b_key)
    out = _out(p, ich, jetzt)
    _fertig(db, code)
    return out


@router.post("/{code}/tauschen/{pid}/ok")
def tauschen_ok(code: str, pid: int, body: OkIn, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Zustimmen (oder zurücknehmen). Zustimmen geht erst, wenn beide Gebote gesperrt sind; stimmen beide zu, ist getauscht."""
    s = _sitzung(db, code)
    ich, jetzt = _key(spieler), _jetzt()
    p = _partie(db, s.id, pid, ich)
    _offen(p)
    if body.ok and not (p.a_fest and p.b_fest):
        raise HTTPException(409, "Zustimmen geht erst, wenn beide Gebote gesperrt sind.")
    if _seite(p, ich) == 0:
        p.a_ok = body.ok
    else:
        p.b_ok = body.ok
    if p.a_ok and p.b_ok:
        p.status = "getauscht"
    _gesehen(p, ich, jetzt)
    vormerken(db, p.a_key, p.b_key)
    out = _out(p, ich, jetzt)
    _fertig(db, code)
    return out


@router.post("/{code}/tauschen/{pid}/abholen")
def tauschen_abholen(code: str, pid: int, db: Session = Depends(get_db), spieler=Depends(get_spieler)):
    """Das Ergebnis abholen: was man abgibt und was man bekommt. Geht genau einmal je Seite."""
    s = _sitzung(db, code)
    ich = _key(spieler)
    p = _partie(db, s.id, pid, ich)
    if p.status != "getauscht":
        raise HTTPException(404, "Nichts abzuholen.")
    a = _seite(p, ich) == 0
    if (p.a_abgeholt if a else p.b_abgeholt):
        raise HTTPException(409, "Schon abgeholt.")
    if a:
        p.a_abgeholt = True
    else:
        p.b_abgeholt = True
    out = {"gibt": list((p.a_gebot if a else p.b_gebot) or []), "erhaelt": list((p.b_gebot if a else p.a_gebot) or [])}
    _fertig(db, code)
    return out
