"""Unterrichtssperre: Endpunkte. Lehrkräfte binden und steuern, Lernende fragen
`/mein` alle paar Sekunden. Tabelle und Regeln stehen in api/unterricht.py.
"""
import time
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import availability, scoping, tool_catalog
from ..auth import get_current_teacher, get_current_user
from ..database import get_db
from ..join_codes import BY_KEY, find_sessions
from ..models import Class, Student, StudentGroupMember, Teacher, ToolSession
from ..unterricht import DAUER, Unterricht, code_zu, gesehen, jetzt, laeuft, offene_fuer, utc
from ..utils import gen_code
from .play import normalize_code
from .tool_sessions import OHNE_INHALT_MOEGLICH, REF_TOOLS, SESSION_TOOLS

router = APIRouter(prefix="/api/unterricht", tags=["unterricht"])

# Wer so lange nicht nachgefragt hat, gilt als nicht verbunden (Nachfrage alle 3 s).
VERBUNDEN_SEKUNDEN = 15
# Mehr Rest als das gibt auch »Verlängern« nicht.
HOECHSTENS = timedelta(hours=3)


class WerkzeugIn(BaseModel):
    """Ein Werkzeug, entweder per Slug oder per Code einer laufenden Sitzung."""
    slug: str | None = None
    code: str | None = None


class StartIn(WerkzeugIn):
    class_id: int | None = None
    group_id: int | None = None
    # Die Sperre einer anderen Lehrkraft für dieselbe Klasse ablösen
    uebernehmen: bool = False


class SchwarzIn(BaseModel):
    an: bool
    text: str = ""


class VerlaengernIn(BaseModel):
    minuten: int = Field(15, ge=1, le=180)


class WerkzeugOut(BaseModel):
    slug: str
    label: str
    icon: str
    bereich: str
    code: str | None = None
    join_url: str | None = None


class StandOut(BaseModel):
    lehrkraft: str
    bis: str
    rest_sekunden: int
    werkzeuge: list[WerkzeugOut]
    aktiv: str
    schwarz: bool
    schwarz_text: str


class MeinOut(StandOut):
    gerufen: str


class UnterrichtOut(StandOut):
    id: int
    class_id: int | None
    group_id: int | None
    klasse: str
    mein: bool
    verbunden: int
    gesamt: int


def _name(teacher: Teacher) -> str:
    return f"{teacher.first_name} {teacher.last_name}".strip()


def _werkzeug(w: dict) -> WerkzeugOut:
    tool = tool_catalog.BY_SLUG[w["slug"]]
    code = w.get("code")
    return WerkzeugOut(
        slug=tool.slug, icon=tool.icon, bereich=tool.surface,
        label=tool.label.removeprefix(tool.icon).strip(),
        code=code, join_url=BY_KEY[w["tool"]].join_url(code) if code else None,
    )


def _rest(bis) -> int:
    return max(0, int((utc(bis) - jetzt()).total_seconds()))


def _schueler_ids(db: Session, u: Unterricht) -> list[int]:
    q = db.query(Student.id).filter(Student.active.is_(True))
    if u.class_id is not None:
        q = q.filter(Student.class_id == u.class_id)
    else:
        q = q.join(StudentGroupMember, StudentGroupMember.student_id == Student.id).filter(
            StudentGroupMember.group_id == u.group_id)
    return [i for (i,) in q.all()]


def _out(db: Session, u: Unterricht, teacher: Teacher) -> UnterrichtOut:
    ids = _schueler_ids(db, u)
    nun = time.monotonic()
    return UnterrichtOut(
        id=u.id, class_id=u.class_id, group_id=u.group_id,
        klasse=scoping.scope_label(db, u.class_id, u.group_id),
        lehrkraft=_name(u.teacher), mein=u.teacher_id == teacher.id,
        werkzeuge=[_werkzeug(w) for w in u.werkzeuge], aktiv=u.aktiv,
        schwarz=u.schwarz, schwarz_text=u.schwarz_text,
        bis=utc(u.bis).isoformat(), rest_sekunden=_rest(u.bis),
        verbunden=sum(1 for i in ids if nun - gesehen.get(i, float("-inf")) < VERBUNDEN_SEKUNDEN),
        gesamt=len(ids),
    )


def _aufraeumen(db: Session, sperren: list[Unterricht]) -> list[Unterricht]:
    """Abgelaufene und mit ihrer Sitzung beendete Sperren abschließen — sonst
    lebte eine wieder auf, wenn die Sitzung wieder geöffnet wird."""
    offen = [u for u in sperren if laeuft(db, u)]
    if len(offen) != len(sperren):
        for u in sperren:
            if u not in offen:
                u.beendet_am = jetzt()
        db.commit()
    return offen


def sitzungsfaehig(slug: str) -> bool:
    """Gibt es für das Werkzeug eine Beitritts-Sitzung, die sich ohne Inhalt anlegen lässt?"""
    return slug in SESSION_TOOLS and (slug not in REF_TOOLS or slug in OHNE_INHALT_MOEGLICH)


def sitzung_der_klasse(db: Session, teacher: Teacher, slug: str, class_id: int | None, group_id: int | None) -> ToolSession:
    """Die offene Sitzung dieser Lehrkraft für Klasse bzw. Gruppe — oder eine neue.
    Lernende, die die Sim öffnen, landen über /fuer-mich in genau dieser."""
    sitzung = (
        db.query(ToolSession)
        .filter_by(created_by=teacher.id, tool_slug=slug, ref_id=None, class_id=class_id, group_id=group_id)
        .filter(ToolSession.status != "closed")
        .order_by(ToolSession.created_at.desc(), ToolSession.id.desc())
        .first()
    )
    if sitzung is None:
        sitzung = ToolSession(code=gen_code(db, ToolSession), tool_slug=slug, created_by=teacher.id,
                              class_id=class_id, group_id=group_id)
        db.add(sitzung)
        db.flush()
    return sitzung


def _eintrag(db: Session, teacher: Teacher, body: WerkzeugIn, class_id: int | None, group_id: int | None) -> dict:
    """Prüft ein Werkzeug und macht daraus den Eintrag der Sperre."""
    if body.code:
        code = normalize_code(body.code)
        treffer = find_sessions(db, code) if code else []
        if not treffer:
            raise HTTPException(404, "Keine Sitzung mit diesem Code.")
        art, sitzung = treffer[0]
        if code_zu(db, art.key, code):
            raise HTTPException(422, "Diese Sitzung ist schon beendet.")
        slug = sitzung.tool_slug if art.key == "simulation" else {"auction": "auktion", "wettschreiben": "tippen"}.get(art.key, art.key)
        eintrag = {"slug": slug, "tool": art.key, "code": code}
    elif body.slug:
        slug = body.slug
        eintrag = {"slug": slug}
    else:
        raise HTTPException(422, "Welches Werkzeug?")

    tool = tool_catalog.BY_SLUG.get(slug)
    if tool is None:
        raise HTTPException(404, f"Unbekanntes Werkzeug: {slug}")
    if slug in availability.abgeschaltet(db):
        raise HTTPException(422, f"»{tool.label}« ist unter Admin → Module ausgeschaltet.")
    if teacher.role != "admin" and not availability.is_allowed(db, teacher, slug, "use"):
        raise HTTPException(403, "Dieses Werkzeug ist für dich nicht freigegeben.")
    # Mit Code kommen Lernende über die Spielerseite hinein, ohne nur über die Verfügbarkeit.
    if "code" not in eintrag and slug not in availability.pool_erlaubt(db, class_id, group_id):
        raise HTTPException(422, f"»{tool.label}« ist für diese Klasse nicht freigeschaltet.")
    if "code" not in eintrag and sitzungsfaehig(slug):
        # Alle in einer Sitzung: sonst arbeitet jede·r für sich und die Lehrkraft sieht niemanden.
        eintrag = {"slug": slug, "tool": "simulation", "code": sitzung_der_klasse(db, teacher, slug, class_id, group_id).code}
    return eintrag


def _dazu(u: Unterricht, eintrag: dict) -> None:
    liste = list(u.werkzeuge)
    for i, w in enumerate(liste):
        if w["slug"] == eintrag["slug"]:
            if eintrag.get("code"):
                liste[i] = eintrag
            break
    else:
        liste.append(eintrag)
    u.werkzeuge = liste


def _sperre(db: Session, uid: int) -> Unterricht:
    u = db.get(Unterricht, uid)
    if u is None or not _aufraeumen(db, [u] if u.beendet_am is None else []):
        raise HTTPException(404, "Diese Stunde ist schon beendet.")
    return u


def _eigene(db: Session, uid: int, teacher: Teacher) -> Unterricht:
    u = _sperre(db, uid)
    if u.teacher_id != teacher.id:
        raise HTTPException(403, "Das ist nicht deine Stunde.")
    return u


def _speichern(db: Session, u: Unterricht, teacher: Teacher) -> UnterrichtOut:
    db.commit()
    db.refresh(u)
    return _out(db, u, teacher)


@router.get("", response_model=list[UnterrichtOut])
def liste(db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    """Laufende Sperren: die eigenen; Admins sehen alle (um sie beenden zu können)."""
    q = db.query(Unterricht).filter(Unterricht.beendet_am.is_(None))
    if teacher.role != "admin":
        q = q.filter(Unterricht.teacher_id == teacher.id)
    offen = _aufraeumen(db, q.order_by(Unterricht.id).all())
    return sorted((_out(db, u, teacher) for u in offen), key=lambda u: not u.mein)


@router.post("", status_code=201, response_model=UnterrichtOut)
def binden(body: StartIn, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    scoping.validate_scope(body.class_id, body.group_id)
    if body.class_id is not None and db.get(Class, body.class_id) is None:
        raise HTTPException(404, "Klasse nicht gefunden")
    if body.group_id is not None:
        scoping.load_group(db, body.group_id)
    eintrag = _eintrag(db, teacher, body, body.class_id, body.group_id)
    nun = jetzt()

    vorhanden = _aufraeumen(db, db.query(Unterricht).filter_by(
        class_id=body.class_id, group_id=body.group_id, beendet_am=None).all())
    for u in vorhanden:
        if u.teacher_id == teacher.id:
            _dazu(u, eintrag)
            u.aktiv, u.gerufen_am = eintrag["slug"], nun
            return _speichern(db, u, teacher)
    if vorhanden and not body.uebernehmen:
        klasse = scoping.scope_label(db, body.class_id, body.group_id)
        raise HTTPException(409, f"{klasse} ist schon von {_name(vorhanden[0].teacher)} gebunden.")
    for u in vorhanden:
        u.beendet_am = nun

    u = Unterricht(
        teacher_id=teacher.id, class_id=body.class_id, group_id=body.group_id,
        werkzeuge=[eintrag], aktiv=eintrag["slug"], gerufen_am=nun, beginn=nun, bis=nun + DAUER,
        # Nur eine Sitzung, aus der heraus gebunden wurde, beendet die Stunde mit sich
        quelle_tool=eintrag.get("tool") if body.code else None, quelle_code=eintrag.get("code") if body.code else None,
    )
    db.add(u)
    return _speichern(db, u, teacher)


@router.get("/mein", response_model=MeinOut | None)
def mein(db: Session = Depends(get_db), user: Teacher | Student = Depends(get_current_user)):
    """Die Sperre, die für mich gilt — bei zweien die Vereinigung. Lehrkräfte: nichts."""
    if not isinstance(user, Student):
        return None
    gesehen[user.id] = time.monotonic()
    sperren = _aufraeumen(db, offene_fuer(db, user))
    if not sperren:
        return None
    sperren.sort(key=lambda u: utc(u.gerufen_am))
    haupt = sperren[-1]
    werkzeuge: dict[str, dict] = {}
    for u in sperren:
        for w in u.werkzeuge:
            if w.get("code") or w["slug"] not in werkzeuge:
                werkzeuge[w["slug"]] = w
    dunkel = sorted((u for u in sperren if u.schwarz), key=lambda u: utc(u.schwarz_seit))
    bis = max(utc(u.bis) for u in sperren)
    return MeinOut(
        lehrkraft=_name(haupt.teacher), bis=bis.isoformat(), rest_sekunden=_rest(bis),
        werkzeuge=[_werkzeug(w) for w in werkzeuge.values()], aktiv=haupt.aktiv,
        gerufen=utc(haupt.gerufen_am).isoformat(),
        schwarz=bool(dunkel), schwarz_text=dunkel[-1].schwarz_text if dunkel else "",
    )


@router.get("/{uid}/angebot", response_model=list[WerkzeugOut])
def angebot(uid: int, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    """Was sich noch dazunehmen lässt: für die Klasse freigeschaltet und noch nicht dabei."""
    u = _eigene(db, uid, teacher)
    dabei = {w["slug"] for w in u.werkzeuge}
    slugs = availability.pool_erlaubt(db, u.class_id, u.group_id) - dabei
    if teacher.role != "admin":
        slugs = {s for s in slugs if availability.is_allowed(db, teacher, s, "use")}
    return sorted((_werkzeug({"slug": s}) for s in slugs), key=lambda w: w.label.lower())


@router.post("/{uid}/werkzeuge", response_model=UnterrichtOut)
def werkzeug_dazu(uid: int, body: WerkzeugIn, db: Session = Depends(get_db),
                  teacher: Teacher = Depends(get_current_teacher)):
    u = _eigene(db, uid, teacher)
    _dazu(u, _eintrag(db, teacher, body, u.class_id, u.group_id))
    return _speichern(db, u, teacher)


@router.delete("/{uid}/werkzeuge/{slug}", response_model=UnterrichtOut)
def werkzeug_weg(uid: int, slug: str, db: Session = Depends(get_db),
                 teacher: Teacher = Depends(get_current_teacher)):
    u = _eigene(db, uid, teacher)
    rest = [w for w in u.werkzeuge if w["slug"] != slug]
    if not rest:
        raise HTTPException(422, "Das letzte Werkzeug bleibt — beende lieber die Stunde.")
    if any(w["slug"] == slug and w.get("code") == u.quelle_code for w in u.werkzeuge):
        u.quelle_tool = u.quelle_code = None
    u.werkzeuge = rest
    if u.aktiv == slug:
        u.aktiv = rest[0]["slug"]
    return _speichern(db, u, teacher)


@router.put("/{uid}/aktiv", response_model=UnterrichtOut)
def alle_hierher(uid: int, body: WerkzeugIn, db: Session = Depends(get_db),
                 teacher: Teacher = Depends(get_current_teacher)):
    """Alle Lernenden zu diesem Werkzeug holen; fehlt es, kommt es dazu."""
    u = _eigene(db, uid, teacher)
    # Ein Werkzeug ohne Code (noch aus der Zeit davor) bekommt hier seine Sitzung nach
    if not body.code and any(w["slug"] == body.slug and (w.get("code") or not sitzungsfaehig(w["slug"])) for w in u.werkzeuge):
        slug = body.slug
    else:
        eintrag = _eintrag(db, teacher, body, u.class_id, u.group_id)
        _dazu(u, eintrag)
        slug = eintrag["slug"]
    u.aktiv, u.gerufen_am = slug, jetzt()
    return _speichern(db, u, teacher)


@router.put("/{uid}/schwarz", response_model=UnterrichtOut)
def schwarzbild(uid: int, body: SchwarzIn, db: Session = Depends(get_db),
                teacher: Teacher = Depends(get_current_teacher)):
    u = _eigene(db, uid, teacher)
    u.schwarz, u.schwarz_text = body.an, body.text.strip()[:200]
    u.schwarz_seit = jetzt() if body.an else None
    return _speichern(db, u, teacher)


@router.post("/{uid}/verlaengern", response_model=UnterrichtOut)
def verlaengern(uid: int, body: VerlaengernIn, db: Session = Depends(get_db),
                teacher: Teacher = Depends(get_current_teacher)):
    u = _eigene(db, uid, teacher)
    u.bis = min(utc(u.bis) + timedelta(minutes=body.minuten), jetzt() + HOECHSTENS)
    return _speichern(db, u, teacher)


@router.delete("/{uid}", status_code=204)
def beenden(uid: int, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    u = _sperre(db, uid)
    if u.teacher_id != teacher.id and teacher.role != "admin":
        raise HTTPException(403, "Das ist nicht deine Stunde.")
    u.beendet_am = jetzt()
    db.commit()
