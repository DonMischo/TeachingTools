"""Pixel-Studio: Bibliothek von Pixel-Art-Projekten je Konto, Gäste über Sitzungscode.

Vorschläge: Lernende schlagen in einer Sitzung ein eigenes Bild für die Bibliothek vor.
Der Server friert eine Kopie ein; sehen dürfen sie nur die Einreichenden und die
Lehrkräfte der Sitzung (``darf_sitzung``). Erst nach dem Annehmen wird daraus eine
geteilte Vorlage mit Autorname — nichts landet ungeprüft bei allen.
"""
import json
from datetime import datetime, timezone
from typing import Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import Guest, get_current_user, get_player
from ..availability import is_allowed
from ..database import get_db
from ..freigabe import darf_sitzung
from ..models import PixelProjekt, PixelVorschlag, Student, Teacher, ToolSession
from ..sitzung import anzeigename, sitzung_fuer, teilnehmer

router = APIRouter(prefix="/api/pixel", tags=["pixel"])

MAX_KONTO = 300
MAX_GAST = 40
MAX_OFFENE_VORSCHLAEGE = 5
MAX_JSON = 1_500_000
MAX_VORSCHAU = 150_000
PNG_PREFIX = "data:image/png;base64,"


class ProjektKurz(BaseModel):
    id: int
    name: str
    breite: int
    hoehe: int
    bilder: int
    vorschau: str | None = None
    geteilt: bool
    aktualisiert_am: datetime | None = None
    besitzer: str | None = None
    autor: str | None = None


class Projekt(ProjektKurz):
    daten: dict


class ProjektIn(BaseModel):
    name: str
    daten: dict
    vorschau: str | None = None


class ProjektUpdate(BaseModel):
    name: str | None = None
    daten: dict | None = None
    vorschau: str | None = None
    geteilt: bool | None = None


def _pruefe(daten) -> tuple[int, int, int]:
    if not isinstance(daten, dict):
        raise HTTPException(400, "Ungültiges Projekt")
    b, h, bilder = daten.get("breite"), daten.get("hoehe"), daten.get("bilder")
    ok = all(isinstance(x, int) and not isinstance(x, bool) and 1 <= x <= 256 for x in (b, h))
    if not ok or not isinstance(bilder, list) or not 1 <= len(bilder) <= 64:
        raise HTTPException(400, "Ungültige Größe oder Bilderzahl")
    if len(json.dumps(daten)) > MAX_JSON:
        raise HTTPException(413, "Projekt zu groß")
    return b, h, len(bilder)


def _name(name: str) -> str:
    name = (name or "").strip()
    if not 1 <= len(name) <= 80:
        raise HTTPException(400, "Name muss 1 bis 80 Zeichen lang sein")
    return name


def _vorschau(v: str | None) -> str | None:
    if v is not None and (not v.startswith(PNG_PREFIX) or len(v) > MAX_VORSCHAU):
        raise HTTPException(400, "Ungültige Vorschau")
    return v


def _admin(spieler) -> bool:
    return isinstance(spieler, Teacher) and spieler.role == "admin"


def _pruefe_recht(db: Session, spieler):
    if not isinstance(spieler, Guest) and not _admin(spieler) and not is_allowed(db, spieler, "pixel", "use"):
        raise HTTPException(403, "Dieses Werkzeug ist für dich nicht freigeschaltet (pixel/use).")


def _sitzung(code: str, db: Session) -> ToolSession:
    return sitzung_fuer(db, code, "pixel", "Diese Sitzung gehört nicht zum Pixel-Studio.")


def _eigene(db: Session, spieler, session: ToolSession | None):
    q = db.query(PixelProjekt).filter_by(**teilnehmer(spieler))
    if isinstance(spieler, Guest):
        q = q.filter(PixelProjekt.session_id == session.id)
    return q


def _kurz(db: Session, p: PixelProjekt, voll: bool = False):
    besitzer = None
    if p.teacher_id:
        t = db.get(Teacher, p.teacher_id)
        if t:
            besitzer = anzeigename(t)[0]
    felder = dict(id=p.id, name=p.name, breite=p.breite, hoehe=p.hoehe, bilder=p.bilder,
                  vorschau=p.vorschau, geteilt=p.geteilt, aktualisiert_am=p.aktualisiert_am, besitzer=besitzer,
                  autor=p.autor)
    return Projekt(daten=p.daten, **felder) if voll else ProjektKurz(**felder)


def _schreib_check(session, spieler):
    # nur Gäste hängen an der Sitzung; Konten speichern auch nach dem Schließen am Konto weiter
    if isinstance(spieler, Guest) and session is not None and session.status == "closed":
        raise HTTPException(403, "Diese Sitzung ist geschlossen")


def _liste(db, spieler, session):
    _pruefe_recht(db, spieler)
    rows = _eigene(db, spieler, session).order_by(PixelProjekt.aktualisiert_am.desc(), PixelProjekt.id.desc()).all()
    return [_kurz(db, p) for p in rows]


def _vorlagen(db, spieler):
    _pruefe_recht(db, spieler)
    rows = db.query(PixelProjekt).filter_by(geteilt=True).order_by(PixelProjekt.aktualisiert_am.desc()).all()
    return [_kurz(db, p) for p in rows]


def _anlegen(db, spieler, session, body: ProjektIn):
    _pruefe_recht(db, spieler)
    _schreib_check(session, spieler)
    b, h, n = _pruefe(body.daten)
    name, vorschau = _name(body.name), _vorschau(body.vorschau)
    grenze = MAX_GAST if isinstance(spieler, Guest) else MAX_KONTO
    if _eigene(db, spieler, session).count() >= grenze:
        raise HTTPException(400, "Zu viele Projekte")
    p = PixelProjekt(name=name, breite=b, hoehe=h, bilder=n, daten=body.daten, vorschau=vorschau,
                     session_id=session.id if isinstance(spieler, Guest) else None, **teilnehmer(spieler))
    db.add(p)
    db.commit()
    db.refresh(p)
    return _kurz(db, p, True)


def _holen(db, spieler, session, pid: int):
    _pruefe_recht(db, spieler)
    p = _eigene(db, spieler, session).filter(PixelProjekt.id == pid).first()
    if p is None:
        p = db.get(PixelProjekt, pid)
        if p is None or not (p.geteilt or (_admin(spieler) and not p.guest_id)):
            raise HTTPException(404, "Projekt nicht gefunden")
    return _kurz(db, p, True)


def _aendern(db, spieler, session, pid: int, body: ProjektUpdate):
    _pruefe_recht(db, spieler)
    _schreib_check(session, spieler)
    if body.geteilt and not isinstance(spieler, Teacher):
        raise HTTPException(403, "Nur Lehrkräfte dürfen Vorlagen teilen")
    p = _eigene(db, spieler, session).filter(PixelProjekt.id == pid).first()
    if p is None:
        raise HTTPException(404, "Projekt nicht gefunden")
    if body.name is not None:
        p.name = _name(body.name)
    if body.daten is not None:
        p.breite, p.hoehe, p.bilder = _pruefe(body.daten)
        p.daten = body.daten
    if "vorschau" in body.model_fields_set:
        p.vorschau = _vorschau(body.vorschau)
    if body.geteilt is not None:
        p.geteilt = body.geteilt
    db.commit()
    db.refresh(p)
    return _kurz(db, p, True)


def _loeschen(db, spieler, session, pid: int):
    _pruefe_recht(db, spieler)
    _schreib_check(session, spieler)
    p = _eigene(db, spieler, session).filter(PixelProjekt.id == pid).first()
    if p is None:
        raise HTTPException(404, "Projekt nicht gefunden")
    db.delete(p)
    db.commit()
    return {"ok": True}


Konto = Union[Teacher, Student]
Spieler = Union[Teacher, Student, Guest]


@router.get("/projekte", response_model=list[ProjektKurz])
def konto_liste(db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    return _liste(db, u, None)


@router.post("/projekte", response_model=Projekt)
def konto_neu(body: ProjektIn, db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    return _anlegen(db, u, None, body)


@router.get("/vorlagen", response_model=list[ProjektKurz])
def konto_vorlagen(db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    return _vorlagen(db, u)


@router.get("/projekte/{pid}", response_model=Projekt)
def konto_holen(pid: int, db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    return _holen(db, u, None, pid)


@router.put("/projekte/{pid}", response_model=Projekt)
def konto_aendern(pid: int, body: ProjektUpdate, db: Session = Depends(get_db),
                  u: Konto = Depends(get_current_user)):
    return _aendern(db, u, None, pid, body)


@router.delete("/projekte/{pid}")
def konto_loeschen(pid: int, db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    return _loeschen(db, u, None, pid)


@router.get("/sitzung/{code}/projekte", response_model=list[ProjektKurz])
def sitz_liste(code: str, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    return _liste(db, s, _sitzung(code, db))


@router.post("/sitzung/{code}/projekte", response_model=Projekt)
def sitz_neu(code: str, body: ProjektIn, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    return _anlegen(db, s, _sitzung(code, db), body)


@router.get("/sitzung/{code}/vorlagen", response_model=list[ProjektKurz])
def sitz_vorlagen(code: str, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    _sitzung(code, db)
    return _vorlagen(db, s)


@router.get("/sitzung/{code}/projekte/{pid}", response_model=Projekt)
def sitz_holen(code: str, pid: int, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    return _holen(db, s, _sitzung(code, db), pid)


@router.put("/sitzung/{code}/projekte/{pid}", response_model=Projekt)
def sitz_aendern(code: str, pid: int, body: ProjektUpdate, db: Session = Depends(get_db),
                 s: Spieler = Depends(get_player)):
    return _aendern(db, s, _sitzung(code, db), pid, body)


@router.delete("/sitzung/{code}/projekte/{pid}")
def sitz_loeschen(code: str, pid: int, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    return _loeschen(db, s, _sitzung(code, db), pid)


# ── Vorschläge für die Bibliothek ─────────────────────────────────────────────

class VorschlagIn(BaseModel):
    projekt_id: int


class VorschlagKurz(BaseModel):
    id: int
    projekt_id: int | None
    name: str
    status: str
    erstellt_am: datetime | None = None


class VorschlagLehrkraft(VorschlagKurz):
    autor: str
    klasse: str | None = None
    code: str
    breite: int
    hoehe: int
    bilder: int
    vorschau: str | None = None


class VorschlagVoll(VorschlagLehrkraft):
    daten: dict


class EntscheidungIn(BaseModel):
    annehmen: bool
    name: str | None = None
    # neu aus den Daten gerechnet: die Vorschau der Einreichenden kann von den Daten abweichen
    vorschau: str | None = None


def _vorschlag_kurz(v: PixelVorschlag) -> VorschlagKurz:
    return VorschlagKurz(id=v.id, projekt_id=v.projekt_id, name=v.name, status=v.status, erstellt_am=v.erstellt_am)


def _vorschlag_lehrkraft(v: PixelVorschlag, code: str, voll: bool = False):
    felder = dict(id=v.id, projekt_id=v.projekt_id, name=v.name, status=v.status, erstellt_am=v.erstellt_am,
                  autor=v.autor, klasse=v.klasse, code=code, breite=v.breite, hoehe=v.hoehe, bilder=v.bilder,
                  vorschau=v.vorschau)
    return VorschlagVoll(daten=v.daten, **felder) if voll else VorschlagLehrkraft(**felder)


def _nur_lehrkraft(u) -> Teacher:
    if not isinstance(u, Teacher):
        raise HTTPException(403, "Nur Lehrkräfte entscheiden über Vorschläge")
    return u


def _vorschlag_fuer(db: Session, u: Teacher, vid: int) -> tuple[PixelVorschlag, ToolSession]:
    v = db.get(PixelVorschlag, vid)
    s = db.get(ToolSession, v.session_id) if v else None
    if v is None or s is None or not darf_sitzung(db, u, s):
        raise HTTPException(404, "Vorschlag nicht gefunden")
    return v, s


@router.post("/sitzung/{code}/vorschlaege", response_model=VorschlagKurz, status_code=201)
def vorschlagen(code: str, body: VorschlagIn, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    _pruefe_recht(db, s)
    if isinstance(s, Teacher):
        raise HTTPException(400, "Lehrkräfte teilen ihre Bilder direkt als Vorlage.")
    if session.status == "closed":
        raise HTTPException(403, "Diese Sitzung ist geschlossen")
    p = _eigene(db, s, session).filter(PixelProjekt.id == body.projekt_id).first()
    if p is None:
        raise HTTPException(404, "Projekt nicht gefunden")
    meine = db.query(PixelVorschlag).filter_by(session_id=session.id, status="offen", **teilnehmer(s))
    if meine.filter(PixelVorschlag.projekt_id == p.id).first():
        raise HTTPException(409, "Dieses Bild wartet schon auf die Lehrkraft.")
    if meine.count() >= MAX_OFFENE_VORSCHLAEGE:
        raise HTTPException(429, f"Höchstens {MAX_OFFENE_VORSCHLAEGE} Vorschläge warten gleichzeitig.")
    autor, klasse, _ = anzeigename(s)
    v = PixelVorschlag(session_id=session.id, projekt_id=p.id, autor=autor[:100], klasse=klasse,
                       name=p.name, breite=p.breite, hoehe=p.hoehe, bilder=p.bilder,
                       daten=p.daten, vorschau=p.vorschau, status="offen", **teilnehmer(s))
    db.add(v)
    db.commit()
    db.refresh(v)
    return _vorschlag_kurz(v)


@router.get("/sitzung/{code}/vorschlaege", response_model=list[VorschlagKurz])
def meine_vorschlaege(code: str, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    """Die eigenen Vorschläge in dieser Sitzung, ohne Bilddaten — für »⏳ wartet« am Projekt."""
    session = _sitzung(code, db)
    rows = (db.query(PixelVorschlag).filter_by(session_id=session.id, **teilnehmer(s))
            .order_by(PixelVorschlag.id.desc()).limit(50).all())
    return [_vorschlag_kurz(v) for v in rows]


@router.get("/vorschlaege", response_model=list[VorschlagLehrkraft])
def offene_vorschlaege(db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    """Offene Vorschläge aus allen Sitzungen, die diese Lehrkraft leiten darf."""
    t = _nur_lehrkraft(u)
    zeilen = (db.query(PixelVorschlag, ToolSession).join(ToolSession, ToolSession.id == PixelVorschlag.session_id)
              .filter(PixelVorschlag.status == "offen").order_by(PixelVorschlag.id).all())
    return [_vorschlag_lehrkraft(v, s.code) for v, s in zeilen if darf_sitzung(db, t, s)]


@router.get("/vorschlaege/{vid}", response_model=VorschlagVoll)
def vorschlag_ansehen(vid: int, db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    """Alle Bilder des Vorschlags — damit die Lehrkraft jedes Bild einer Animation prüfen kann."""
    v, s = _vorschlag_fuer(db, _nur_lehrkraft(u), vid)
    if v.status == "abgelehnt":
        raise HTTPException(404, "Vorschlag nicht gefunden")
    return _vorschlag_lehrkraft(v, s.code, True)


@router.post("/vorschlaege/{vid}/entscheidung", response_model=VorschlagLehrkraft)
def entscheiden(vid: int, body: EntscheidungIn, db: Session = Depends(get_db), u: Konto = Depends(get_current_user)):
    t = _nur_lehrkraft(u)
    v, s = _vorschlag_fuer(db, t, vid)
    if v.status != "offen":
        raise HTTPException(409, "Darüber wurde schon entschieden.")
    if body.annehmen:
        vorlage = PixelProjekt(teacher_id=t.id, geteilt=True, autor=v.autor,
                               name=_name(body.name) if body.name is not None else v.name,
                               breite=v.breite, hoehe=v.hoehe, bilder=v.bilder, daten=v.daten,
                               vorschau=_vorschau(body.vorschau) if body.vorschau is not None else v.vorschau)
        db.add(vorlage)
        db.flush()
        v.vorlage_id, v.status = vorlage.id, "angenommen"
    else:
        # abgelehnt: die Bilddaten verschwinden, nur der Vermerk bleibt
        v.status, v.daten, v.vorschau = "abgelehnt", {}, None
    v.entschieden_von, v.entschieden_am = t.id, datetime.now(timezone.utc)
    db.commit()
    db.refresh(v)
    return _vorschlag_lehrkraft(v, s.code)
