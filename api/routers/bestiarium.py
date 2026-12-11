"""Das zerstreute Bestiarium in der Sitzung: eine geteilte Welt für alle, die denselben Code benutzen.

Der Spielstand liegt sonst im Browser jeder Person. Gemeinsam sind nur drei Dinge, und die brauchen den Server:
- Sperren: Wer ein Wesen trifft, sperrt es für alle kurz (nicht abgrasen); der Server rechnet die Zeit.
- Mimiken: Ihr Hort wächst mit den Talern der Verlierer, die erste Meldung eines Sieges bekommt alles.
- Tausch: Doppelte Karten lassen sich anbieten und gegen andere tauschen.
Die Karten selbst bleiben im Browser (siehe docs/sim-integration.md); der Server vertraut der Klasse, nicht dem Gegenteil.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..auth import get_player
from ..database import get_db
from ..models import BestiariumMimik, BestiariumSperre, BestiariumTausch
from ..sitzung import anzeigename, sitzung_fuer, teilnehmer

router = APIRouter(prefix="/api/bestiarium", tags=["bestiarium"])

# Sekunden, die ein getroffenes Wesen für alle in der Sitzung weg ist
SPERRE_S = 120
# Sekunden, bis eine besiegte Mimik wieder in einer Truhe lauert
MIMIK_NEU_S = 20 * 60
# Hort: so viel kann eine Verliererin höchstens einzahlen, so viel liegt höchstens darin
EINZAHLUNG_MAX, HORT_MAX = 50, 500
OFFEN_MAX = 3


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
def welt(code: str, db: Session = Depends(get_db), spieler=Depends(get_player)):
    """Alles, was die Welt gerade teilt: gesperrte Wesen, Mimiken, Tauschangebote. Die Zeiten sind Restsekunden."""
    s = _sitzung(db, code)
    jetzt, ich = _jetzt(), _key(spieler)
    sperren = [{"wesen": x.wesen_id, "rest": _rest(x.bis, jetzt), "von": x.von}
               for x in db.query(BestiariumSperre).filter_by(session_id=s.id).all() if _rest(x.bis, jetzt) > 0]
    mimiken = []
    for m in db.query(BestiariumMimik).filter_by(session_id=s.id).all():
        neu = _rest(_aware(m.besiegt_am) + timedelta(seconds=MIMIK_NEU_S), jetzt) if m.besiegt_am else 0
        mimiken.append({"truhe": m.truhe, "schatz": m.schatz, "besiegt_von": m.besiegt_von if neu else None, "rest": neu})
    tausch = db.query(BestiariumTausch).filter_by(session_id=s.id).order_by(BestiariumTausch.id).all()
    # offen: alles Angebotene (auch eigenes, zum Zurückziehen); erledigt: eigene, angenommene, noch nicht abgeholte
    return {
        "sperren": sperren, "mimiken": mimiken,
        "tausch": [_tausch_out(t, ich) for t in tausch if t.status == "offen" or (t.von_key == ich and t.status == "getauscht" and not t.abgeholt)],
    }


@router.post("/{code}/gefunden")
def gefunden(code: str, body: GefundenIn, db: Session = Depends(get_db), spieler=Depends(get_player)):
    """Ein Wesen wurde getroffen: für alle in der Sitzung SPERRE_S Sekunden gesperrt."""
    s = _sitzung(db, code)
    name = anzeigename(spieler)[0]
    bis = _jetzt() + timedelta(seconds=SPERRE_S)
    zeile = db.query(BestiariumSperre).filter_by(session_id=s.id, wesen_id=body.wesen).with_for_update().first()
    if zeile is None:
        db.add(BestiariumSperre(session_id=s.id, wesen_id=body.wesen, bis=bis, von=name))
    else:
        zeile.bis, zeile.von = bis, name
    db.commit()
    return {"wesen": body.wesen, "rest": SPERRE_S}


def _mimik(db: Session, s_id: int, truhe: str) -> BestiariumMimik:
    m = db.query(BestiariumMimik).filter_by(session_id=s_id, truhe=truhe).with_for_update().first()
    if m is None:
        m = BestiariumMimik(session_id=s_id, truhe=truhe, schatz=0)
        db.add(m)
        db.flush()
    return m


@router.post("/{code}/mimik/{truhe}/beute")
def mimik_beute(code: str, truhe: str, body: BeuteIn, db: Session = Depends(get_db), spieler=Depends(get_player)):
    """Gegen die Mimik verloren: Die Taler, die sie abgenommen hat, liegen jetzt in ihrem Hort."""
    s = _sitzung(db, code)
    m = _mimik(db, s.id, truhe[:80])
    m.schatz = min(HORT_MAX, m.schatz + min(body.taler, EINZAHLUNG_MAX))
    db.commit()
    return {"schatz": m.schatz}


@router.post("/{code}/mimik/{truhe}/besiegt")
def mimik_besiegt(code: str, truhe: str, db: Session = Depends(get_db), spieler=Depends(get_player)):
    """Die Mimik besiegt: Wer zuerst meldet, bekommt den ganzen Hort. Wer danach meldet, geht leer aus, bis sie sich neu versteckt hat."""
    s = _sitzung(db, code)
    m = _mimik(db, s.id, truhe[:80])
    jetzt = _jetzt()
    if m.besiegt_am and _rest(_aware(m.besiegt_am) + timedelta(seconds=MIMIK_NEU_S), jetzt) > 0:
        db.commit()
        return {"hort": 0, "schon": True, "von": m.besiegt_von}
    hort = m.schatz
    m.schatz, m.besiegt_am, m.besiegt_von = 0, jetzt, anzeigename(spieler)[0]
    db.commit()
    return {"hort": hort, "schon": False, "von": m.besiegt_von}


@router.post("/{code}/tausch", status_code=201)
def tausch_anbieten(code: str, body: TauschIn, db: Session = Depends(get_db), spieler=Depends(get_player)):
    s = _sitzung(db, code)
    ich = _key(spieler)
    offen = db.query(BestiariumTausch).filter_by(session_id=s.id, von_key=ich, status="offen").count()
    if offen >= OFFEN_MAX:
        raise HTTPException(409, f"Du hast schon {OFFEN_MAX} offene Angebote.")
    if body.will == body.gibt:
        raise HTTPException(422, "Gleiche Karte gegen gleiche Karte tauscht nichts.")
    t = BestiariumTausch(session_id=s.id, von_key=ich, von_name=anzeigename(spieler)[0], gibt=body.gibt, will=body.will)
    db.add(t)
    db.commit()
    db.refresh(t)
    return _tausch_out(t, ich)


def _angebot(db: Session, s_id: int, tid: int) -> BestiariumTausch:
    t = db.query(BestiariumTausch).filter_by(id=tid, session_id=s_id).with_for_update().first()
    if t is None:
        raise HTTPException(404, "Angebot nicht gefunden")
    return t


@router.post("/{code}/tausch/{tid}/annehmen")
def tausch_annehmen(code: str, tid: int, body: AnnehmenIn, db: Session = Depends(get_db), spieler=Depends(get_player)):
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
    db.commit()
    return {"erhaelt": t.gibt, "gibt": body.gib}


@router.post("/{code}/tausch/{tid}/abholen")
def tausch_abholen(code: str, tid: int, db: Session = Depends(get_db), spieler=Depends(get_player)):
    """Der Anbietende holt die Karte ab, die er bekommen hat."""
    s = _sitzung(db, code)
    t = _angebot(db, s.id, tid)
    if t.von_key != _key(spieler) or t.status != "getauscht":
        raise HTTPException(404, "Nichts abzuholen.")
    if t.abgeholt:
        raise HTTPException(409, "Schon abgeholt.")
    t.abgeholt = True
    db.commit()
    return {"erhaelt": t.bekommt, "gibt": t.gibt}


@router.delete("/{code}/tausch/{tid}", status_code=204)
def tausch_zurueckziehen(code: str, tid: int, db: Session = Depends(get_db), spieler=Depends(get_player)):
    s = _sitzung(db, code)
    t = _angebot(db, s.id, tid)
    if t.von_key != _key(spieler):
        raise HTTPException(403, "Nur das eigene Angebot lässt sich zurückziehen.")
    if t.status == "offen":
        t.status = "zurueck"
        db.commit()
