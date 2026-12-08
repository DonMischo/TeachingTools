"""Pixel-Studio: Bibliothek von Pixel-Art-Projekten je Konto, Gäste über Sitzungscode.

Vorschläge: Lernende schlagen in einer Sitzung ein eigenes Bild für die Bibliothek vor.
Der Server friert eine Kopie ein; sehen dürfen sie nur die Einreichenden und die
Lehrkräfte der Sitzung (``darf_sitzung``). Erst nach dem Annehmen wird daraus eine
geteilte Vorlage mit Autorname — nichts landet ungeprüft bei allen.

Challenges: die Lehrkraft stellt in einer Sitzung ein Thema mit Größe und Farben; Lernende
reichen je ein Bild ein (eingefrorene Vorschau), stimmen dann anonym ab, am Ende werden
Namen und Stimmen gezeigt.
"""
import re
import json
import httpx
from datetime import datetime, timezone
from typing import Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import Guest, get_current_user, get_player
from ..availability import is_allowed
from ..database import get_db
from ..freigabe import darf_sitzung
from ..models import PixelChallenge, PixelEinreichung, PixelProjekt, PixelStimme, PixelVorschlag, Student, Teacher, ToolSession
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
    ok = all(isinstance(x, int) and not isinstance(x, bool) and 1 <= x <= 512 for x in (b, h))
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


# ---- Challenges

MAX_CHALLENGES = 20
STATUS_FOLGE = ("offen", "abstimmung", "beendet")
HEX = re.compile(r"^#[0-9a-f]{6}$")


class ChallengeIn(BaseModel):
    thema: str
    breite: int
    hoehe: int
    max_farben: int = 0
    palette: list[str] | None = None


class StatusIn(BaseModel):
    status: str


class EinreichenIn(BaseModel):
    projekt_id: int


class StimmeIn(BaseModel):
    einreichung_id: int


class EintragOut(BaseModel):
    id: int
    name: str
    vorschau: str
    autor: str | None = None
    klasse: str | None = None
    stimmen: int | None = None
    meins: bool = False


class ChallengeOut(BaseModel):
    id: int
    thema: str
    breite: int
    hoehe: int
    max_farben: int
    palette: list[str] | None = None
    status: str
    erstellt_am: datetime | None = None
    anzahl: int
    eingereicht: bool
    meine_stimme: int | None = None
    eintraege: list[EintragOut] = []


def _leitet(db: Session, s, session: ToolSession) -> bool:
    return isinstance(s, Teacher) and darf_sitzung(db, s, session)


def _challenge(db: Session, session: ToolSession, cid: int) -> PixelChallenge:
    c = db.get(PixelChallenge, cid)
    if c is None or c.session_id != session.id:
        raise HTTPException(404, "Challenge nicht gefunden")
    return c


def _challenge_out(db: Session, c: PixelChallenge, s, leitet: bool) -> ChallengeOut:
    wer = teilnehmer(s)
    eintraege = db.query(PixelEinreichung).filter_by(challenge_id=c.id).order_by(PixelEinreichung.id).all()
    stimmen: dict[int, int] = {}
    for st in db.query(PixelStimme).filter_by(challenge_id=c.id).all():
        stimmen[st.einreichung_id] = stimmen.get(st.einreichung_id, 0) + 1
    meine = db.query(PixelStimme).filter_by(challenge_id=c.id, **wer).first()
    ist_meins = lambda e: all(getattr(e, k) == v for k, v in wer.items())  # noqa: E731
    sichtbar = leitet or c.status != "offen"
    namen = leitet or c.status == "beendet"
    zahlen = leitet or c.status == "beendet"
    liste = [EintragOut(id=e.id, name=e.name, vorschau=e.vorschau, meins=ist_meins(e),
                        autor=e.autor if namen else None, klasse=e.klasse if namen else None,
                        stimmen=stimmen.get(e.id, 0) if zahlen else None)
             for e in eintraege if sichtbar or ist_meins(e)]
    if zahlen:
        liste.sort(key=lambda e: -(e.stimmen or 0))
    return ChallengeOut(id=c.id, thema=c.thema, breite=c.breite, hoehe=c.hoehe, max_farben=c.max_farben,
                        palette=c.palette, status=c.status, erstellt_am=c.erstellt_am, anzahl=len(eintraege),
                        eingereicht=any(ist_meins(e) for e in eintraege),
                        meine_stimme=meine.einreichung_id if meine else None, eintraege=liste)


@router.get("/sitzung/{code}/challenges", response_model=list[ChallengeOut])
def challenges(code: str, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    _pruefe_recht(db, s)
    leitet = _leitet(db, s, session)
    rows = db.query(PixelChallenge).filter_by(session_id=session.id).order_by(PixelChallenge.id.desc()).all()
    return [_challenge_out(db, c, s, leitet) for c in rows]


@router.post("/sitzung/{code}/challenges", response_model=ChallengeOut, status_code=201)
def challenge_neu(code: str, body: ChallengeIn, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    if not _leitet(db, s, session):
        raise HTTPException(403, "Nur die Lehrkraft der Sitzung stellt Challenges.")
    thema = (body.thema or "").strip()
    if not 1 <= len(thema) <= 120:
        raise HTTPException(400, "Das Thema muss 1 bis 120 Zeichen lang sein.")
    if not (1 <= body.breite <= 512 and 1 <= body.hoehe <= 512) or not 0 <= body.max_farben <= 255:
        raise HTTPException(400, "Ungültige Größe oder Farbanzahl")
    palette = None
    if body.palette is not None:
        palette = [c.lower() for c in body.palette]
        if not 1 <= len(palette) <= 255 or not all(HEX.match(c) for c in palette):
            raise HTTPException(400, "Ungültige Palette")
    if db.query(PixelChallenge).filter_by(session_id=session.id).count() >= MAX_CHALLENGES:
        raise HTTPException(429, f"Höchstens {MAX_CHALLENGES} Challenges je Sitzung.")
    c = PixelChallenge(session_id=session.id, teacher_id=s.id, thema=thema, breite=body.breite, hoehe=body.hoehe,
                       max_farben=body.max_farben, palette=palette, status="offen")
    db.add(c)
    db.commit()
    db.refresh(c)
    return _challenge_out(db, c, s, True)


@router.patch("/sitzung/{code}/challenges/{cid}", response_model=ChallengeOut)
def challenge_status(code: str, cid: int, body: StatusIn, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    if not _leitet(db, s, session):
        raise HTTPException(403, "Nur die Lehrkraft der Sitzung steuert die Challenge.")
    c = _challenge(db, session, cid)
    if body.status not in STATUS_FOLGE:
        raise HTTPException(400, "Unbekannter Status")
    c.status = body.status
    db.commit()
    return _challenge_out(db, c, s, True)


@router.delete("/sitzung/{code}/challenges/{cid}")
def challenge_loeschen(code: str, cid: int, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    if not _leitet(db, s, session):
        raise HTTPException(403, "Nur die Lehrkraft der Sitzung löscht Challenges.")
    db.delete(_challenge(db, session, cid))
    db.commit()
    return {"ok": True}


@router.post("/sitzung/{code}/challenges/{cid}/einreichen", response_model=ChallengeOut)
def einreichen(code: str, cid: int, body: EinreichenIn, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    _pruefe_recht(db, s)
    if isinstance(s, Teacher):
        raise HTTPException(400, "Lehrkräfte reichen nicht ein.")
    c = _challenge(db, session, cid)
    if c.status != "offen":
        raise HTTPException(409, "Einreichen ist vorbei.")
    p = _eigene(db, s, session).filter(PixelProjekt.id == body.projekt_id).first()
    if p is None:
        raise HTTPException(404, "Projekt nicht gefunden")
    if (p.breite, p.hoehe) != (c.breite, c.hoehe):
        raise HTTPException(400, f"Das Bild muss {c.breite}×{c.hoehe} Pixel groß sein.")
    farben = [str(x).lower() for x in (p.daten or {}).get("palette", [])]
    if c.max_farben and len(farben) > c.max_farben:
        raise HTTPException(400, f"Höchstens {c.max_farben} Farben in der Palette.")
    if c.palette and not set(farben) <= set(c.palette):
        raise HTTPException(400, "Nur Farben aus der Palette der Challenge.")
    if not p.vorschau:
        raise HTTPException(400, "Das Bild hat noch keine Vorschau — einmal öffnen und speichern.")
    autor, klasse, _ = anzeigename(s)
    wer = teilnehmer(s)
    alt = db.query(PixelEinreichung).filter_by(challenge_id=c.id, **wer).first()
    if alt:
        alt.name, alt.vorschau = p.name, p.vorschau
    else:
        db.add(PixelEinreichung(challenge_id=c.id, autor=autor[:100], klasse=klasse, name=p.name, vorschau=p.vorschau, **wer))
    db.commit()
    return _challenge_out(db, c, s, False)


@router.delete("/sitzung/{code}/challenges/{cid}/einreichen", response_model=ChallengeOut)
def zurueckziehen(code: str, cid: int, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    c = _challenge(db, session, cid)
    if c.status != "offen":
        raise HTTPException(409, "Einreichen ist vorbei.")
    db.query(PixelEinreichung).filter_by(challenge_id=c.id, **teilnehmer(s)).delete()
    db.commit()
    return _challenge_out(db, c, s, _leitet(db, s, session))


@router.post("/sitzung/{code}/challenges/{cid}/stimme", response_model=ChallengeOut)
def abstimmen(code: str, cid: int, body: StimmeIn, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    session = _sitzung(code, db)
    _pruefe_recht(db, s)
    if isinstance(s, Teacher):
        raise HTTPException(400, "Lehrkräfte stimmen nicht ab.")
    c = _challenge(db, session, cid)
    if c.status != "abstimmung":
        raise HTTPException(409, "Gerade wird nicht abgestimmt.")
    e = db.get(PixelEinreichung, body.einreichung_id)
    if e is None or e.challenge_id != c.id:
        raise HTTPException(404, "Bild nicht gefunden")
    wer = teilnehmer(s)
    if all(getattr(e, k) == v for k, v in wer.items()):
        raise HTTPException(400, "Für das eigene Bild kann man nicht stimmen.")
    st = db.query(PixelStimme).filter_by(challenge_id=c.id, **wer).first()
    if st:
        st.einreichung_id = e.id
    else:
        db.add(PixelStimme(challenge_id=c.id, einreichung_id=e.id, **wer))
    db.commit()
    return _challenge_out(db, c, s, False)


# ---- Paletten von Lospec über den Server (Schulfilter sperren lospec.com im Browser manchmal)

LOSPEC_NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,79}$")
_lospec_cache: dict[str, dict] = {}


@router.get("/lospec/{kennung}")
def lospec_konto(kennung: str, u=Depends(get_current_user)):
    return _lospec(kennung)


@router.get("/sitzung/{code}/lospec/{kennung}")
def lospec_sitzung(code: str, kennung: str, db: Session = Depends(get_db), s: Spieler = Depends(get_player)):
    _sitzung(code, db)
    return _lospec(kennung)


def _lospec(kennung: str) -> dict:
    """Farben einer Lospec-Palette: nur Name und Hex-Farben, im Speicher gemerkt."""
    if not LOSPEC_NAME.match(kennung):
        raise HTTPException(400, "Ungültiger Name")
    if kennung not in _lospec_cache:
        try:
            r = httpx.get(f"https://lospec.com/palette-list/{kennung}.json", timeout=8)
        except httpx.HTTPError:
            raise HTTPException(502, "Lospec ist gerade nicht erreichbar.")
        if r.status_code == 404:
            raise HTTPException(404, "Diese Palette gibt es bei Lospec nicht.")
        try:
            j = r.json()
            farben = [c for c in j.get("colors", []) if isinstance(c, str) and re.fullmatch(r"[0-9a-fA-F]{6}", c)][:255]
        except (ValueError, AttributeError):
            farben = []
        if r.status_code != 200 or not farben:
            raise HTTPException(502, "Lospec hat keine Palette geliefert.")
        if len(_lospec_cache) > 500:
            _lospec_cache.clear()
        _lospec_cache[kennung] = {"name": str(j.get("name") or kennung)[:60], "colors": farben}
    return _lospec_cache[kennung]
