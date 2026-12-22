"""Der Playhub: ein Beitrittscode, egal welches Werkzeug ihn ausgibt.

Schüler bekommen einen Code an die Tafel geschrieben, nicht den Namen des
Werkzeugs. ``/play`` fragt hier nach, welches Werkzeug den Code kennt, und
schickt sie an dessen Spielerseite weiter. Bewusst ohne Login — der Code *ist*
die Eintrittskarte, genau wie bei den Spielerseiten selbst.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session, object_session

from ..database import get_db
from ..auth import get_current_teacher
from ..join_codes import BY_KEY, JoinCodeTool, find_sessions
from ..freigabe import darf_leiten, ist_besitzer
from ..models import Class, SitzungFreigabe, Teacher
from .. import scoping

router = APIRouter(prefix="/api/play", tags=["play"])


class PlayMatch(BaseModel):
    tool: str
    label: str
    code: str
    join_url: str
    # Werkzeuge ohne Statusspalte (Schreibraum, Simulationen) liefern None.
    status: str | None = None
    # "none" | "guests" | "always" - wer im Hub einen Avatar waehlt.
    avatar: str = "none"
    # Anonyme Umfrage: der Hub fragt keinen Namen ab.
    anonymous: bool = False


class PlayResolveOut(BaseModel):
    code: str
    matches: list[PlayMatch]


def normalize_code(raw: str) -> str:
    """Wie Schüler tippen (Leerzeichen, Bindestriche, klein) auf die Codeform bringen."""
    return "".join(c for c in raw.upper() if c.isalnum())


@router.get("/resolve/{code}", response_model=PlayResolveOut)
def resolve(code: str, db: Session = Depends(get_db)):
    clean = normalize_code(code)
    if not clean:
        raise HTTPException(422, "Bitte einen Code eingeben")

    hits = find_sessions(db, clean)
    if not hits:
        raise HTTPException(404, "Kein Spiel mit diesem Code gefunden")

    return PlayResolveOut(
        code=clean,
        matches=[
            PlayMatch(
                tool=tool.key,
                label=tool.label,
                code=clean,
                join_url=tool.join_url(clean),
                status=getattr(session, "status", None),
                avatar=tool.avatar,
                anonymous=bool(getattr(session, "anonymous", False)),
            )
            for tool, session in hits
        ],
    )


# ── Geltungsbereich einer Sitzung ───────────────────────────────────────────


class ScopeClass(BaseModel):
    id: int
    code: str
    display_name: str


class ScopeOut(BaseModel):
    code: str
    # "class" | "group" | "none"
    scope: str
    # »9a« bzw. »9 NaT«
    label: str
    # Ein Kurs/WPF ist klassenübergreifend: wer sich ohne Konto anmeldet, muss
    # sagen, für welche Klasse er spielt — sonst zählt seine Leistung nirgends.
    # Bei nur einer beteiligten Klasse (A/B-Gruppe) entfällt die Frage.
    needs_class_choice: bool = False
    classes: list[ScopeClass] = []


@router.get("/scope/{code}", response_model=ScopeOut)
def session_scope(code: str, db: Session = Depends(get_db)):
    """Für welche Klasse bzw. welchen Kurs eine Sitzung läuft.

    Öffentlich wie ``/resolve`` — die Spielerseite braucht es, bevor irgendwer
    angemeldet ist, und mehr als Klassenkürzel steht nicht darin. Ein Code kann
    zu mehreren Werkzeugen passen; genommen wird die erste Sitzung, die
    überhaupt einen Geltungsbereich kennt.
    """
    clean = normalize_code(code)
    hits = find_sessions(db, clean) if clean else []
    if not hits:
        raise HTTPException(404, "Kein Spiel mit diesem Code gefunden")

    for _tool, session in hits:
        class_id = getattr(session, "class_id", None)
        group_id = getattr(session, "group_id", None)
        if class_id is None and group_id is None:
            continue
        label = scoping.scope_label(db, class_id, group_id)
        if group_id is None:
            return ScopeOut(code=clean, scope="class", label=label)
        ids = scoping.scope_class_ids(db, None, group_id)
        rows = db.query(Class).filter(Class.id.in_(ids)).order_by(Class.code).all() if ids else []
        return ScopeOut(
            # Nur bei mehreren Klassen gibt es etwas zu waehlen: eine A/B-Gruppe
            # gehoert zu genau einer Klasse.
            code=clean, scope="group", label=label, needs_class_choice=len(ids) > 1,
            classes=[ScopeClass(id=c.id, code=c.code, display_name=c.display_name) for c in rows],
        )

    return ScopeOut(code=clean, scope="none", label="Ohne Klasse")


# ── Sitzungsuebersicht ──────────────────────────────────────────────────────
#
# Eine Liste statt zehn: welche Sitzungen laufen gerade, und wer darf sie
# schliessen. Die Werkzeuge mit eigenem Spielverlauf (Caputh, Bingo, Auktion,
# Lueckentext, Wettschreiben) bleiben bei ihren eigenen Endpunkten — bei ihnen
# ist der Status Spielstand, und Bingo verteilt beim Schliessen Punkte.


class SessionRow(BaseModel):
    tool: str
    label: str
    code: str
    join_url: str
    status: str | None = None
    closed: bool = False
    mine: bool = True
    created_at: str | None = None
    # Nur bei den zustandslosen Werkzeugen belegt: welches Werkzeug genau
    # (Abakus, Tippen, Zeitstrahl …) und welchen Inhalt es teilt.
    tool_slug: str | None = None
    ref_id: int | None = None
    ref_title: str | None = None
    owner: str | None = None
    # Für welche Klasse bzw. welchen Kurs die Sitzung läuft (»9a«, »9 NaT«)
    scope_label: str | None = None
    # Mit mir geteilt (Vertretung): leiten ja, aber nicht meine — mine bleibt False
    geteilt: bool = False
    # Mit wie vielen Kolleg·innen die Besitzerin die Sitzung teilt
    freigaben: int = 0
    # Für »Meine Sitzungen«: vorbei (geschlossen oder Spiel beendet), einfach
    # zu schließen (ohne Nebenwirkungen), und welches Werkzeug genau
    beendet: bool = False
    schliessbar: bool = False
    werkzeug: str | None = None
    bereich: str | None = None


def _row(tool: JoinCodeTool, session, teacher: Teacher, geteilt: bool = False) -> SessionRow:
    from ..tool_catalog import BY_SLUG
    from ..unterricht import ENDSTATUS

    status = getattr(session, "status", None)
    created = getattr(session, "created_at", None)
    ende = tool.closed_status or ENDSTATUS.get(tool.key)
    katalog = BY_SLUG.get(getattr(session, "tool_slug", None) or "")
    return SessionRow(
        beendet=ende is not None and status == ende,
        schliessbar=tool.closable,
        werkzeug=katalog.label if katalog else None,
        bereich=katalog.surface if katalog else None,
        tool=tool.key,
        label=tool.label,
        code=getattr(session, tool.column),
        join_url=tool.join_url(getattr(session, tool.column)),
        status=status,
        closed=tool.closable and status == tool.closed_status,
        mine=getattr(session, tool.owner_column, None) == teacher.id,
        created_at=created.isoformat() if created else None,
        tool_slug=getattr(session, "tool_slug", None),
        ref_id=getattr(session, "ref_id", None),
        ref_title=_ref_title(session),
        owner=_owner_name(session, tool),
        scope_label=_scope_label(session),
        geteilt=geteilt,
        freigaben=object_session(session).query(SitzungFreigabe)
        .filter_by(tool=tool.key, code=getattr(session, tool.column)).count(),
    )


def _scope_label(session) -> str | None:
    class_id, group_id = getattr(session, "class_id", None), getattr(session, "group_id", None)
    if class_id is None and group_id is None:
        return None
    return scoping.scope_label(object_session(session), class_id, group_id)


def _ref_title(session) -> str | None:
    """Titel des geteilten Inhalts — sonst stuenden in der Liste nur nackte Ids."""
    from .tool_sessions import REF_TOOLS

    model = REF_TOOLS.get(getattr(session, "tool_slug", "") or "")
    ref_id = getattr(session, "ref_id", None)
    if model is None or ref_id is None:
        return None
    row = object_session(session).get(model, ref_id)
    # Zeitleisten heißen »title«, Kartensätze und Lehrwerke »titel«
    return (getattr(row, "title", None) or getattr(row, "titel", None)) if row else None


def _owner_name(session, tool: JoinCodeTool) -> str | None:
    """Wem die Sitzung gehoert — Admins sehen fremde und sollen wissen wessen."""
    owner = getattr(session, "creator", None) or getattr(session, "teacher", None)
    if owner is None:
        return None
    return f"{owner.first_name} {owner.last_name}"


def _tool_or_400(key: str) -> JoinCodeTool:
    tool = BY_KEY.get(key)
    if not tool:
        raise HTTPException(400, "Unbekanntes Werkzeug")
    return tool


@router.get("/sessions", response_model=list[SessionRow])
def list_sessions(
    tool: str,
    slug: str | None = None,
    db: Session = Depends(get_db),
    current: Teacher = Depends(get_current_teacher),
):
    """Laufende Sitzungen eines Werkzeugs — die eigenen, fuer Admins alle,
    dazu die mit mir geteilten (``geteilt``, hinten angehaengt).

    `slug` grenzt die zustandslosen Werkzeuge weiter ein: sie teilen sich das
    Modell ToolSession, "welche Tipp-Sitzungen laufen" braucht also noch den
    Werkzeug-Slug.
    """
    entry = _tool_or_400(tool)
    q = db.query(entry.model)
    if current.role != "admin":
        q = q.filter(getattr(entry.model, entry.owner_column) == current.id)
    if slug is not None:
        if not hasattr(entry.model, "tool_slug"):
            raise HTTPException(400, f"{entry.label} kennt keine Slugs")
        q = q.filter(entry.model.tool_slug == slug)
    rows = q.all()
    geteilt = _geteilte(db, entry, current, slug)
    if hasattr(entry.model, "created_at"):
        rows.sort(key=lambda r: r.created_at or "", reverse=True)
        geteilt.sort(key=lambda r: r.created_at or "", reverse=True)
    schon = {id(r) for r in rows}
    return [_row(entry, r, current) for r in rows] + [
        _row(entry, r, current, geteilt=True) for r in geteilt if id(r) not in schon]


def _geteilte(db: Session, entry: JoinCodeTool, current: Teacher, slug: str | None = None) -> list:
    codes = [c for (c,) in db.query(SitzungFreigabe.code).filter_by(tool=entry.key, teacher_id=current.id).all()]
    if not codes:
        return []
    q = db.query(entry.model).filter(getattr(entry.model, entry.column).in_(codes))
    if slug is not None and hasattr(entry.model, "tool_slug"):
        q = q.filter(entry.model.tool_slug == slug)
    # Admins sehen fremde Sitzungen ohnehin; geteilt heißt hier: nicht meine
    return [r for r in q.all() if getattr(r, entry.owner_column, None) != current.id]


@router.get("/geteilt", response_model=list[SessionRow])
def mit_mir_geteilt(db: Session = Depends(get_db), current: Teacher = Depends(get_current_teacher)):
    """Alle mit mir geteilten Sitzungen, über alle Werkzeuge — für die Vertretung."""
    out = []
    for entry in BY_KEY.values():
        out += [_row(entry, r, current, geteilt=True) for r in _geteilte(db, entry, current)]
    out.sort(key=lambda r: r.created_at or "", reverse=True)
    return out


# ── Meine Sitzungen: alle Werkzeuge auf einer Seite ─────────────────────────
#
# Persönlich, auch für Admins: nur die eigenen und die mit mir geteilten —
# sonst träfe »alle auswählen, löschen« die Sitzungen der Kolleg·innen.
# Pinnwände, Curriculum-Pläne und Schreibräume sind keine Stundensitzungen.
MEINE_TOOLS = ("caputh", "bingo", "exit-ticket", "barometer", "auction", "exitgame",
               "lueckentext", "wettschreiben", "simulation")


@router.get("/meine", response_model=list[SessionRow])
def meine_sitzungen(db: Session = Depends(get_db), current: Teacher = Depends(get_current_teacher)):
    out = []
    for key in MEINE_TOOLS:
        entry = BY_KEY[key]
        eigene = db.query(entry.model).filter(getattr(entry.model, entry.owner_column) == current.id).all()
        out += [_row(entry, r, current) for r in eigene]
        out += [_row(entry, r, current, geteilt=True) for r in _geteilte(db, entry, current)]
    out.sort(key=lambda r: r.created_at or "", reverse=True)
    return out


@router.delete("/sessions/{code}", status_code=204)
def delete_session(code: str, tool: str, db: Session = Depends(get_db),
                   current: Teacher = Depends(get_current_teacher)):
    """Sitzung samt Teilnehmenden und Antworten löschen — nur die Besitzerin
    (oder ein Admin); eine geteilte Sitzung gehört der Kollegin nicht."""
    if tool not in MEINE_TOOLS:
        raise HTTPException(400, "Hier lassen sich nur Sitzungen löschen.")
    entry, session = _sitzung_oder_404(tool, code, db)
    if current.role != "admin" and not ist_besitzer(tool, session, current):
        raise HTTPException(403, "Löschen kann nur, wem die Sitzung gehört.")
    echt = getattr(session, entry.column)
    # Wie retention.py: als DELETE statt über die ORM, das ON DELETE CASCADE
    # der Kindtabellen nimmt Teilnehmer, Antworten und Stände mit.
    db.query(entry.model).filter(entry.model.id == session.id).delete(synchronize_session=False)
    # Freigaben hängen am Code, nicht an der Zeile: ein später neu vergebener
    # Code darf der Kollegin keine fremde Sitzung öffnen.
    db.query(SitzungFreigabe).filter_by(tool=entry.key, code=echt).delete(synchronize_session=False)
    db.commit()


def _own_session(tool: str, code: str, db: Session, current: Teacher):
    entry = _tool_or_400(tool)
    if not entry.closable:
        raise HTTPException(400, f"{entry.label} kennt kein einfaches Schliessen")
    session = db.query(entry.model).filter(getattr(entry.model, entry.column) == code).first()
    if not session:
        raise HTTPException(404, "Sitzung nicht gefunden")
    if not darf_leiten(db, current, tool, session):
        raise HTTPException(403, "Das ist nicht deine Sitzung")
    return entry, session


@router.post("/sessions/{code}/close", response_model=SessionRow)
def close_session(code: str, tool: str, db: Session = Depends(get_db),
                  current: Teacher = Depends(get_current_teacher)):
    entry, session = _own_session(tool, code, db, current)
    session.status = entry.closed_status
    db.commit()
    db.refresh(session)
    return _row(entry, session, current)


@router.post("/sessions/{code}/reopen", response_model=SessionRow)
def reopen_session(code: str, tool: str, db: Session = Depends(get_db),
                   current: Teacher = Depends(get_current_teacher)):
    """Der Code bleibt derselbe — ein gedruckter QR funktioniert danach weiter."""
    entry, session = _own_session(tool, code, db, current)
    session.status = entry.open_status
    db.commit()
    db.refresh(session)
    return _row(entry, session, current)


# ── Teilen mit Kolleg·innen (Vertretung) ────────────────────────────────────
#
# Nur die Besitzerin teilt — eine geteilte Sitzung ist nicht eigen, also auch
# nicht weiterzugeben. Zurückgeben (die eigene Freigabe löschen) darf auch die
# Kollegin, mit der geteilt wurde.


class FreigabeIn(BaseModel):
    teacher_id: int


class FreigabeOut(BaseModel):
    teacher_id: int
    name: str


def _sitzung_oder_404(tool: str, code: str, db: Session):
    entry = _tool_or_400(tool)
    session = db.query(entry.model).filter(getattr(entry.model, entry.column) == code.upper()).first()
    if not session:
        raise HTTPException(404, "Sitzung nicht gefunden")
    return entry, session


def _nur_besitzerin(tool: str, code: str, db: Session, current: Teacher):
    entry, session = _sitzung_oder_404(tool, code, db)
    if not ist_besitzer(tool, session, current):
        raise HTTPException(403, "Teilen kann nur, wem die Sitzung gehört.")
    return entry, session


def _freigabe_out(f: SitzungFreigabe) -> FreigabeOut:
    t = f.teacher
    return FreigabeOut(teacher_id=f.teacher_id, name=f"{t.first_name} {t.last_name}".strip() if t else "?")


@router.get("/sessions/{code}/freigaben", response_model=list[FreigabeOut])
def freigaben(code: str, tool: str, db: Session = Depends(get_db), current: Teacher = Depends(get_current_teacher)):
    entry, session = _nur_besitzerin(tool, code, db, current)
    zeilen = db.query(SitzungFreigabe).filter_by(tool=entry.key, code=getattr(session, entry.column)).all()
    return sorted((_freigabe_out(f) for f in zeilen), key=lambda f: f.name.lower())


@router.post("/sessions/{code}/freigaben", response_model=FreigabeOut, status_code=201)
def freigabe_geben(code: str, tool: str, body: FreigabeIn, db: Session = Depends(get_db),
                   current: Teacher = Depends(get_current_teacher)):
    entry, session = _nur_besitzerin(tool, code, db, current)
    if body.teacher_id == current.id:
        raise HTTPException(422, "Die Sitzung gehört dir schon.")
    kollegin = db.get(Teacher, body.teacher_id)
    if kollegin is None or not kollegin.active:
        raise HTTPException(404, "Lehrkraft nicht gefunden")
    echt = getattr(session, entry.column)
    f = db.query(SitzungFreigabe).filter_by(tool=entry.key, code=echt, teacher_id=kollegin.id).first()
    if f is None:
        f = SitzungFreigabe(tool=entry.key, code=echt, teacher_id=kollegin.id, erteilt_von=current.id)
        db.add(f)
        db.commit()
        db.refresh(f)
    return _freigabe_out(f)


@router.delete("/sessions/{code}/freigaben/{teacher_id}", status_code=204)
def freigabe_nehmen(code: str, tool: str, teacher_id: int, db: Session = Depends(get_db),
                    current: Teacher = Depends(get_current_teacher)):
    """Die Besitzerin nimmt die Freigabe zurück — oder die Kollegin gibt sie zurück."""
    entry, session = _sitzung_oder_404(tool, code, db)
    if teacher_id != current.id and not ist_besitzer(tool, session, current):
        raise HTTPException(403, "Das ist nicht deine Sitzung")
    db.query(SitzungFreigabe).filter_by(tool=entry.key, code=getattr(session, entry.column),
                                        teacher_id=teacher_id).delete()
    db.commit()
