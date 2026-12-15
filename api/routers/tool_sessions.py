"""Join sessions for tools that keep no state of their own.

Abakus, Gleichungswaage, Bildformate and the Tippen trainer run entirely in the
browser: there is nothing to host, no answers to collect, no live state. A ToolSession exists only so the
teacher can hand out a code/QR — and so the usual per-session guest opt-in
applies to these tools too (see routers/guest.py, which resolves the key
"simulation" to this model).

The code is stable per teacher and tool: creating twice returns the same
session, so a QR printed for the wall keeps working.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_teacher, get_current_user, get_player
from ..models import ChallengeSet, KartenSatz, SimBeitrag, Student, StudentGroupMember, Teacher, TimelineSet, ToolSession, VokabelLehrwerk
from ..sitzung import teilnehmer
from ..utils import gen_code
from .. import availability, scoping, tool_catalog
from ..freigabe import darf_sitzung, darf_vertreten

router = APIRouter(prefix="/api/tool-sessions", tags=["tool-sessions"])

# Tools that can be joined this way — everything that runs purely client-side.
SESSION_TOOLS = ("abacus", "gleichungswaage", "bildformate", "tippen", "zeitstrahl",
                 "vierecke", "geometrie", "funktionen", "rechenregeln", "groessen", "rechenzeichen", "prozent", "dreiecke", "trigonometrie", "quadratisch", "stochastik", "kreis", "koerper", "stellenwert", "zahlenbereiche", "brueche", "lgs", "aehnlichkeit", "strahlensaetze", "schriftlich", "farbmodelle", "uebung",
                 "ki", "maus", "kikompass", "markieren", "pcbau", "klikk", "medien", "elemon", "bestiarium", "sonnensystem", "verkehr", "leben", "kueste",
                 "erdaufbau", "wilson", "regeln", "wfc", "leviathan", "karten", "algo", "dla", "hacking", "schichten", "pse", "atommodelle", "strukturformeln", "challenge", "stadt", "erosion", "vulkan", "baum", "stromkreis", "stroemung", "diagramme", "spielalgo", "pixel", "main-character", "playalong", "knallduell", "zettelbombe", "ruhe-safari", "minenquiz", "vokabeln")

# Werkzeuge, die einen konkreten Inhalt teilen statt nur sich selbst. Der
# Zeitstrahl ist eine Bibliothek: geteilt wird immer *eine* Zeitleiste, also
# gehoert ihre Id zur Sitzung — und je Zeitleiste gibt es einen eigenen Code.
REF_TOOLS = {"zeitstrahl": TimelineSet, "karten": KartenSatz, "challenge": ChallengeSet, "vokabeln": VokabelLehrwerk}
# Werkzeuge, die auch ohne Inhalt einen Code bekommen: Karten ohne Kartensatz
# ist das ganze Kartentool zum Erkunden (routers/karten.py, /sitzung/{code}).
OHNE_INHALT_MOEGLICH = ("karten",)
# Werkzeuge, deren geteilter Satz über /content an Spieler gehen darf (ein Challenge-Satz enthält die Lösungen)
OEFFENTLICHER_INHALT = ("zeitstrahl", "karten")


class ToolSessionOut(BaseModel):
    code: str
    tool_slug: str
    allow_guests: bool
    status: str = "open"
    ref_id: int | None = None
    ref_title: str | None = None
    # Einstellungen der Lehrkraft für das Werkzeug (Leviathan: Krisenstufe …).
    settings: dict = {}
    class_id: int | None = None
    group_id: int | None = None
    # »9a« bzw. »9 NaT«; leer, wenn die Sitzung für alle offen ist
    scope_label: str | None = None


class ToolSessionIn(BaseModel):
    tool_slug: str
    ref_id: int | None = None
    # Je Klasse bzw. Kurs/WPF eine eigene Sitzung: höchstens eines von beiden
    class_id: int | None = None
    group_id: int | None = None


def _check_slug(slug: str) -> None:
    if slug not in SESSION_TOOLS:
        raise HTTPException(400, f"Für »{slug}« gibt es keine Beitritts-Sitzung.")
    if slug not in tool_catalog.BY_SLUG:
        raise HTTPException(404, f"Unbekanntes Werkzeug: {slug}")


def _ref_title(session: ToolSession, db: Session) -> str | None:
    """Titel des geteilten Inhalts, damit die Sitzungsliste nicht nur Ids zeigt."""
    model = REF_TOOLS.get(session.tool_slug)
    if not model or session.ref_id is None:
        return None
    row = db.get(model, session.ref_id)
    # Zeitleisten heißen »title«, Kartensätze »titel«
    return (getattr(row, "title", None) or getattr(row, "titel", None)) if row else None


def _out(session: ToolSession, db: Session) -> ToolSessionOut:
    return ToolSessionOut(
        code=session.code,
        tool_slug=session.tool_slug,
        allow_guests=session.allow_guests,
        status=session.status,
        ref_id=session.ref_id,
        ref_title=_ref_title(session, db),
        settings=session.settings or {},
        class_id=session.class_id,
        group_id=session.group_id,
        scope_label=scoping.scope_label(db, session.class_id, session.group_id)
        if session.class_id is not None or session.group_id is not None else None,
    )


@router.post("", status_code=201, response_model=ToolSessionOut)
def create_or_get(
    body: ToolSessionIn,
    db: Session = Depends(get_db),
    teacher: Teacher = Depends(get_current_teacher),
):
    """The teacher's session for one tool — created on first call, reused after."""
    _check_slug(body.tool_slug)
    if not availability.is_allowed(db, teacher, body.tool_slug, "use"):
        raise HTTPException(403, "Dieses Werkzeug ist für dich nicht freigegeben.")

    ref_model = REF_TOOLS.get(body.tool_slug)
    if ref_model is not None:
        if body.ref_id is None and body.tool_slug not in OHNE_INHALT_MOEGLICH:
            raise HTTPException(422, "Für dieses Werkzeug fehlt der Inhalt.")
    if ref_model is not None and body.ref_id is not None:
        if db.get(ref_model, body.ref_id) is None:
            raise HTTPException(404, "Inhalt nicht gefunden")
    ref_id = body.ref_id if ref_model is not None else None
    # Jedes Werkzeug: je Klasse bzw. Kurs eine eigene Sitzung (wie Caputh, TaskCrawler).
    # Ohne beides bleibt es die alte, für alle offene Sitzung — gedruckte Codes gelten weiter.
    class_id = group_id = None
    if body.class_id is not None or body.group_id is not None:
        scoping.validate_scope(body.class_id, body.group_id)
        if body.group_id is not None:
            scoping.load_group(db, body.group_id)
        class_id, group_id = body.class_id, body.group_id

    session = (
        db.query(ToolSession)
        .filter_by(created_by=teacher.id, tool_slug=body.tool_slug, ref_id=ref_id, class_id=class_id, group_id=group_id)
        .order_by(ToolSession.created_at.desc())
        .first()
    )
    if not session:
        session = ToolSession(
            code=gen_code(db, ToolSession),
            tool_slug=body.tool_slug,
            created_by=teacher.id,
            ref_id=ref_id,
            class_id=class_id,
            group_id=group_id,
        )
        db.add(session)
        db.commit()
        db.refresh(session)
    return _out(session, db)


class FuerMichOut(BaseModel):
    code: str
    scope_label: str | None
    lehrkraft: str


@router.get("/fuer-mich", response_model=list[FuerMichOut])
def fuer_mich(tool: str, db: Session = Depends(get_db), user: Teacher | Student = Depends(get_current_user)):
    """Offene Sitzungen eines Werkzeugs für die eigene Klasse oder einen eigenen
    Kurs/WPF/A-B-Gruppe, neueste zuerst. So landen Lernende, die eine Sim direkt
    öffnen, ohne Code in der Sitzung ihrer Lehrkraft. Lehrkräfte: leer."""
    if not isinstance(user, Student):
        return []
    gruppen = [g for (g,) in db.query(StudentGroupMember.group_id).filter_by(student_id=user.id).all()]
    bedingung = ToolSession.group_id.in_(gruppen) if gruppen else None
    if user.class_id is not None:
        klasse = ToolSession.class_id == user.class_id
        bedingung = klasse if bedingung is None else (klasse | bedingung)
    if bedingung is None:
        return []
    zeilen = (db.query(ToolSession)
              .filter(ToolSession.tool_slug == tool, ToolSession.status != "closed", bedingung)
              .order_by(ToolSession.created_at.desc(), ToolSession.id.desc()).all())
    return [FuerMichOut(
        code=z.code,
        scope_label=scoping.scope_label(db, z.class_id, z.group_id),
        lehrkraft=f"{z.creator.first_name} {z.creator.last_name}" if getattr(z, "creator", None) else "",
    ) for z in zeilen]


@router.get("/{code}", response_model=ToolSessionOut)
def get_session(code: str, db: Session = Depends(get_db)):
    """Public: the join screen has to read this before anyone is logged in. It
    reveals only which tool the code opens and whether guests are let in."""
    session = db.query(ToolSession).filter_by(code=code.upper()).first()
    if not session:
        raise HTTPException(404, "Sitzung nicht gefunden")
    return _out(session, db)


# Obergrenze für die Einstellungen einer Sitzung – sie sind öffentlich lesbar
# und sollen klein bleiben (Krisenstufe, Rundenzahl, ein kurzes Drehbuch).
SETTINGS_MAX_BYTES = 4000
# Ausnahmen mit mehr Platz: das Minen-Quiz trägt seinen ganzen Fragensatz darin.
SETTINGS_MAX_BYTES_JE_WERKZEUG = {"minenquiz": 64000}


@router.put("/{code}/settings", response_model=ToolSessionOut)
def update_settings(
    code: str,
    body: dict,
    db: Session = Depends(get_db),
    teacher: Teacher = Depends(get_current_teacher),
):
    """Die Lehrkraft legt fest, wie ihre Sitzung läuft. Die Schüler:innen lesen
    die Einstellungen beim Beitritt über ``GET /{code}`` mit."""
    import json

    session = db.query(ToolSession).filter_by(code=code.upper()).first()
    if not session:
        raise HTTPException(404, "Sitzung nicht gefunden")
    # Besitzerin oder Vertretung — Admins nicht: es sind die Einstellungen der Lehrkraft
    if not darf_vertreten(db, teacher, "simulation", session):
        raise HTTPException(403, "Das ist nicht deine Sitzung.")
    if len(json.dumps(body)) > SETTINGS_MAX_BYTES_JE_WERKZEUG.get(session.tool_slug, SETTINGS_MAX_BYTES):
        raise HTTPException(413, "Die Einstellungen sind zu groß.")
    session.settings = body
    db.commit()
    db.refresh(session)
    return _out(session, db)


@router.get("/{code}/content")
def session_content(code: str, db: Session = Depends(get_db), _player=Depends(get_player)):
    """Der geteilte Inhalt einer Sitzung — fuer Gaeste der einzige Weg dorthin.

    `/api/timelines/{id}` bleibt angemeldeten Nutzern vorbehalten; wer per QR
    kommt, hat kein Konto und kommt nur ueber diesen Code an genau die eine
    Zeitleiste, die die Lehrkraft geteilt hat.
    """
    from .timelines import _to_detail

    session = db.query(ToolSession).filter_by(code=code.upper()).first()
    if not session:
        raise HTTPException(404, "Sitzung nicht gefunden")
    if session.status == "closed":
        raise HTTPException(403, "Diese Sitzung ist geschlossen")

    model = REF_TOOLS.get(session.tool_slug)
    # Ein Challenge-Satz enthält die Lösungen; Spieler bekommen nur das Brett (api/routers/challenge.py).
    if session.tool_slug not in OEFFENTLICHER_INHALT or model is None or session.ref_id is None:
        raise HTTPException(404, "Diese Sitzung teilt keinen Inhalt")
    row = db.get(model, session.ref_id)
    if row is None:
        raise HTTPException(404, "Inhalt nicht gefunden")
    return _to_detail(row)


# ───────────────────────────────────────────────────────── Beitraege ──
# Die Tafel am Ende der KI-Werkstatt: alle Texte einer Sitzung nebeneinander,
# sortiert nach Erwartbarkeit. Das ist der einzige Punkt, an dem eine
# Simulation etwas speichert — ohne die gemeinsame Tafel gaebe es nichts zu
# vergleichen, und genau der Vergleich ist der Lehrstoff.

# Werkzeuge, die eine Tafel haben. Alle anderen antworten mit 400: eine
# Abakus-Sitzung soll keine Textsammlung werden.
BEITRAG_TOOLS = ("ki",)


# Welche Sorten Beitrag es gibt. "text" ist die Tafel (ein geschriebener Text),
# "korpus" ist der Lesestoff fuers Trainieren (ein Satz je Kind).
BEITRAG_ARTEN = ("text", "korpus")


class BeitragIn(BaseModel):
    name: str
    thema: str = ""
    text: str
    wert: float = 0.0
    mut: int = 0
    signatur: str = ""
    art: str = "text"


class BeitragOut(BaseModel):
    id: int
    name: str
    thema: str
    text: str
    wert: float
    mut: int
    signatur: str
    art: str
    selbst: bool


def _beitrag_session(code: str, db: Session) -> ToolSession:
    session = db.query(ToolSession).filter_by(code=code.upper()).first()
    if not session:
        raise HTTPException(404, "Sitzung nicht gefunden")
    if session.tool_slug not in BEITRAG_TOOLS:
        raise HTTPException(400, "Dieses Werkzeug sammelt keine Beiträge.")
    return session


@router.post("/{code}/beitraege", response_model=BeitragOut, status_code=201)
def beitrag_abgeben(
    code: str,
    body: BeitragIn,
    db: Session = Depends(get_db),
    spieler=Depends(get_player),
):
    """Einen Text abgeben — je Teilnehmer bleibt der letzte stehen."""
    session = _beitrag_session(code, db)
    if session.status == "closed":
        raise HTTPException(403, "Diese Sitzung ist geschlossen")
    text = body.text.strip()
    if not text:
        raise HTTPException(422, "Der Text ist leer.")
    if body.art not in BEITRAG_ARTEN:
        raise HTTPException(422, f"Unbekannte Art: {body.art}")

    wer = teilnehmer(spieler)
    beitrag = (
        db.query(SimBeitrag)
        .filter_by(session_id=session.id, art=body.art, **wer)
        .first()
    )
    if beitrag is None:
        beitrag = SimBeitrag(session_id=session.id, art=body.art, **wer)
        db.add(beitrag)
    beitrag.name = (body.name or "").strip()[:100] or "Jemand"
    beitrag.thema = body.thema[:50]
    beitrag.text = text[:2000]
    beitrag.wert = max(0.0, min(1.0, body.wert))
    beitrag.mut = max(0, min(5, body.mut))
    beitrag.signatur = body.signatur[:16]
    db.commit()
    db.refresh(beitrag)
    return _beitrag_out(beitrag, wer)


def _beitrag_out(b: SimBeitrag, wer: dict) -> BeitragOut:
    selbst = all(getattr(b, spalte) == wert for spalte, wert in wer.items())
    return BeitragOut(
        id=b.id, name=b.name, thema=b.thema, text=b.text,
        wert=b.wert, mut=b.mut, signatur=b.signatur, art=b.art, selbst=selbst,
    )


@router.get("/{code}/beitraege", response_model=list[BeitragOut])
def beitraege(
    code: str,
    art: str = "text",
    db: Session = Depends(get_db),
    spieler=Depends(get_player),
):
    """Die Tafel: alle Texte der Sitzung, der erwartbarste zuerst.

    Mit ``?art=korpus`` stattdessen die gesammelten Saetze fuers Trainieren —
    die stehen in der Reihenfolge ihrer Abgabe, eine Rangliste waere dort
    sinnlos.
    """
    session = _beitrag_session(code, db)
    if art not in BEITRAG_ARTEN:
        raise HTTPException(422, f"Unbekannte Art: {art}")
    wer = teilnehmer(spieler)
    sortierung = (
        (SimBeitrag.id,) if art == "korpus"
        else (SimBeitrag.wert.desc(), SimBeitrag.id)
    )
    zeilen = (
        db.query(SimBeitrag)
        .filter_by(session_id=session.id, art=art)
        .order_by(*sortierung)
        .all()
    )
    return [_beitrag_out(b, wer) for b in zeilen]


@router.delete("/{code}/beitraege", status_code=204)
def beitraege_leeren(
    code: str,
    art: str = "text",
    db: Session = Depends(get_db),
    teacher: Teacher = Depends(get_current_teacher),
):
    """Runde leeren — nur die Lehrkraft, der die Sitzung gehört.

    Geleert wird genau eine Sorte: Wer die Tafel abraeumt, verliert nicht den
    muehsam gesammelten Klassenkorpus.
    """
    session = _beitrag_session(code, db)
    if art not in BEITRAG_ARTEN:
        raise HTTPException(422, f"Unbekannte Art: {art}")
    if not darf_sitzung(db, teacher, session):
        raise HTTPException(403, "Diese Sitzung gehört jemand anderem.")
    db.query(SimBeitrag).filter_by(session_id=session.id, art=art).delete()
    db.commit()
