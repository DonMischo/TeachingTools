"""Vokabeltrainer: Lehrwerke und Kapitel (Bibliothek der Lehrkräfte), Üben und Klassenübersicht.

Ordnung: Sprache → Lehrwerk → Kapitel. Ein Lehrwerk darf ohne Kapitel beginnen; Kapitel
kommen nach und nach dazu. Die Sitzung (ToolSession »vokabeln«, ref_id → VokabelLehrwerk)
schaltet mit ``settings.kapitel_bis`` frei, wie weit die Klasse im Buch ist.

Der Zeitplan (FSRS-artig, frontend/src/lib/vokabeln/gedaechtnis.ts) läuft im Browser; der
Server speichert den Lernstand je Person und Lehrwerk, führt Stände zusammen und rechnet die
Klassenübersicht. Die Dashboard-Zeilen je Person kommen wie bei allen Werkzeugen über
PUT /api/sitzungen/{code}/stand (kleine Zusammenfassung).

Einstellungen der Sitzung (ToolSession.settings):
  kapitel_bis int|null, modus "auto"|"wahl"|"tippen", laenge 5–40, neue_max 0–15,
  erfolg_anteil 0–0.5, richtungen ["fd","df"], akzente "egal"|"zaehlen", tippfehler bool,
  pruefungstermin "JJJJ-MM-TT"|null
"""
from datetime import date
from statistics import median

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import get_current_teacher, get_player
from ..database import get_db
from ..freigabe import darf_vertreten
from ..models import SitzungStand, Teacher, ToolSession, VokabelKapitel, VokabelLehrwerk, VokabelLernstand
from ..sitzung import sitzung_fuer, teilnehmer
from ..vokabel_satz import SatzFehler, fuehre_zusammen, pruefe_inhalt, pruefe_stand, pruefe_titel

router = APIRouter(prefix="/api/vokabeln", tags=["vokabeln"])

MAX_KAPITEL = 60
MAX_KETTE = 6


def _fehler(e: SatzFehler) -> HTTPException:
    return HTTPException(422, {"fehler": e.fehler})


# ── Bibliothek ───────────────────────────────────────────────────────

class LehrwerkIn(BaseModel):
    titel: str = Field(min_length=1, max_length=200)
    sprache: str = Field(min_length=2, max_length=10)
    jahrgang: int | None = Field(default=None, ge=1, le=13)
    vorgaenger_id: int | None = None
    geteilt: bool = False


class KapitelIn(BaseModel):
    titel: str = Field(min_length=1, max_length=200)
    nr: int | None = Field(default=None, ge=1, le=999)
    inhalt: dict = {}


class LehrwerkMitKapitel(LehrwerkIn):
    kapitel: list[KapitelIn] = Field(default_factory=list, max_length=MAX_KAPITEL)


def _kapitel_kurz(k: VokabelKapitel) -> dict:
    inhalt = k.inhalt or {}
    return {"id": k.id, "nr": k.nr, "titel": k.titel, "woerter": len(inhalt.get("eintraege", [])),
            "saetze": len(inhalt.get("saetze", [])), "grammatik": len(inhalt.get("grammatik", []))}


def _kurz(lw: VokabelLehrwerk, ich: Teacher) -> dict:
    return {
        "id": lw.id, "titel": lw.titel, "sprache": lw.sprache, "jahrgang": lw.jahrgang,
        "vorgaenger_id": lw.vorgaenger_id, "geteilt": lw.geteilt, "eigen": lw.created_by == ich.id,
        "autor": f"{lw.autor.first_name} {lw.autor.last_name}".strip() if lw.autor else "",
        "kapitel": [_kapitel_kurz(k) for k in lw.kapitel], "aktualisiert_am": lw.aktualisiert_am,
    }


def _voll(lw: VokabelLehrwerk, ich: Teacher) -> dict:
    return {**_kurz(lw, ich), "kapitel": [{**_kapitel_kurz(k), "inhalt": k.inhalt} for k in lw.kapitel]}


def _lade(db: Session, lw_id: int, ich: Teacher, *, schreiben: bool) -> VokabelLehrwerk:
    lw = db.get(VokabelLehrwerk, lw_id)
    if lw is None or (lw.created_by != ich.id and not lw.geteilt):
        raise HTTPException(404, "Lehrwerk nicht gefunden")
    if schreiben and lw.created_by != ich.id:
        raise HTTPException(403, "Nur die Ersteller:in darf das Lehrwerk ändern")
    return lw


def _pruefe_vorgaenger(db: Session, lw: VokabelLehrwerk | None, vorgaenger_id: int | None, ich: Teacher) -> None:
    if vorgaenger_id is None:
        return
    v = db.get(VokabelLehrwerk, vorgaenger_id)
    if v is None or (v.created_by != ich.id and not v.geteilt):
        raise HTTPException(422, "Der Vorgänger-Band ist nicht zu finden")
    gesehen = set()
    while v is not None:
        if (lw is not None and v.id == lw.id) or v.id in gesehen:
            raise HTTPException(422, "Die Bände dürfen keinen Kreis bilden")
        gesehen.add(v.id)
        v = db.get(VokabelLehrwerk, v.vorgaenger_id) if v.vorgaenger_id else None
        if len(gesehen) > MAX_KETTE:
            raise HTTPException(422, f"Höchstens {MAX_KETTE} Bände hintereinander")


def _neue_nr(lw: VokabelLehrwerk) -> int:
    return max((k.nr for k in lw.kapitel), default=0) + 1


def _kapitel_bauen(lw: VokabelLehrwerk, body: KapitelIn) -> VokabelKapitel:
    try:
        titel = pruefe_titel(body.titel)
        inhalt = pruefe_inhalt(body.inhalt)
    except SatzFehler as e:
        raise _fehler(e) from None
    nr = body.nr if body.nr is not None else _neue_nr(lw)
    if any(k.nr == nr for k in lw.kapitel):
        raise HTTPException(409, f"Kapitel {nr} gibt es in diesem Lehrwerk schon")
    return VokabelKapitel(lehrwerk=lw, nr=nr, titel=titel, inhalt=inhalt)


@router.get("/lehrwerke")
def lehrwerke(db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    alle = (db.query(VokabelLehrwerk)
            .filter(or_(VokabelLehrwerk.created_by == ich.id, VokabelLehrwerk.geteilt.is_(True)))
            .order_by(VokabelLehrwerk.sprache, VokabelLehrwerk.jahrgang, VokabelLehrwerk.titel).all())
    return [_kurz(lw, ich) for lw in alle]


@router.get("/lehrwerke/{lw_id}")
def lehrwerk(lw_id: int, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    return _voll(_lade(db, lw_id, ich, schreiben=False), ich)


@router.post("/lehrwerke", status_code=201)
def lehrwerk_anlegen(body: LehrwerkMitKapitel, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    """Ein Lehrwerk, auf Wunsch gleich mit Kapiteln (Import). Ohne Kapitel ist es ein leeres Buch."""
    _pruefe_vorgaenger(db, None, body.vorgaenger_id, ich)
    lw = VokabelLehrwerk(titel=body.titel.strip(), sprache=body.sprache.strip().lower(), jahrgang=body.jahrgang,
                         vorgaenger_id=body.vorgaenger_id, geteilt=body.geteilt, created_by=ich.id)
    db.add(lw)
    db.flush()
    fehler: list[str] = []
    for i, k in enumerate(body.kapitel):
        try:
            _kapitel_bauen(lw, k)
        except HTTPException as e:
            texte = e.detail["fehler"] if isinstance(e.detail, dict) else [str(e.detail)]
            fehler.extend(f"Kapitel {i + 1}: {t}" for t in texte)
    if fehler:
        db.rollback()
        raise HTTPException(422, {"fehler": fehler})
    db.commit()
    db.refresh(lw)
    return _voll(lw, ich)


@router.put("/lehrwerke/{lw_id}")
def lehrwerk_aendern(lw_id: int, body: LehrwerkIn, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    lw = _lade(db, lw_id, ich, schreiben=True)
    _pruefe_vorgaenger(db, lw, body.vorgaenger_id, ich)
    lw.titel, lw.sprache, lw.jahrgang = body.titel.strip(), body.sprache.strip().lower(), body.jahrgang
    lw.vorgaenger_id, lw.geteilt = body.vorgaenger_id, body.geteilt
    db.commit()
    db.refresh(lw)
    return _kurz(lw, ich)


@router.delete("/lehrwerke/{lw_id}", status_code=204)
def lehrwerk_loeschen(lw_id: int, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    db.delete(_lade(db, lw_id, ich, schreiben=True))
    db.commit()


@router.post("/lehrwerke/{lw_id}/kapitel", status_code=201)
def kapitel_hinzufuegen(lw_id: int, body: KapitelIn, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    """Ein Kapitel nachlegen, wenn die Klasse dort ankommt. Ohne ``nr`` kommt die nächste Nummer."""
    lw = _lade(db, lw_id, ich, schreiben=True)
    if len(lw.kapitel) >= MAX_KAPITEL:
        raise HTTPException(422, f"Höchstens {MAX_KAPITEL} Kapitel je Lehrwerk")
    k = _kapitel_bauen(lw, body)
    db.add(k)
    db.commit()
    db.refresh(k)
    return {**_kapitel_kurz(k), "inhalt": k.inhalt}


def _lade_kapitel(db: Session, k_id: int, ich: Teacher, *, schreiben: bool) -> VokabelKapitel:
    k = db.get(VokabelKapitel, k_id)
    if k is None:
        raise HTTPException(404, "Kapitel nicht gefunden")
    _lade(db, k.lehrwerk_id, ich, schreiben=schreiben)
    return k


@router.get("/kapitel/{k_id}")
def kapitel_lesen(k_id: int, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    k = _lade_kapitel(db, k_id, ich, schreiben=False)
    return {**_kapitel_kurz(k), "inhalt": k.inhalt}


@router.put("/kapitel/{k_id}")
def kapitel_aendern(k_id: int, body: KapitelIn, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    k = _lade_kapitel(db, k_id, ich, schreiben=True)
    try:
        titel, inhalt = pruefe_titel(body.titel), pruefe_inhalt(body.inhalt)
    except SatzFehler as e:
        raise _fehler(e) from None
    if body.nr is not None and body.nr != k.nr:
        if any(x.nr == body.nr and x.id != k.id for x in k.lehrwerk.kapitel):
            raise HTTPException(409, f"Kapitel {body.nr} gibt es in diesem Lehrwerk schon")
        k.nr = body.nr
    k.titel, k.inhalt = titel, inhalt
    db.commit()
    db.refresh(k)
    return {**_kapitel_kurz(k), "inhalt": k.inhalt}


@router.delete("/kapitel/{k_id}", status_code=204)
def kapitel_loeschen(k_id: int, db: Session = Depends(get_db), ich: Teacher = Depends(get_current_teacher)):
    db.delete(_lade_kapitel(db, k_id, ich, schreiben=True))
    db.commit()


# ── Üben ─────────────────────────────────────────────────────────────

def _sitzung(db: Session, code: str) -> ToolSession:
    return sitzung_fuer(db, code, "vokabeln", "Das ist keine Vokabel-Sitzung.")


def _buch(db: Session, s: ToolSession) -> VokabelLehrwerk:
    lw = db.get(VokabelLehrwerk, s.ref_id) if s.ref_id else None
    if lw is None:
        raise HTTPException(404, "Das Lehrwerk zu dieser Sitzung fehlt")
    return lw


def _ganze_zahl(x, lo: int, hi: int, standard):
    return min(hi, max(lo, int(x))) if isinstance(x, (int, float)) and not isinstance(x, bool) else standard


def einstellungen(s: ToolSession) -> dict:
    e = s.settings or {}
    termin = e.get("pruefungstermin")
    try:
        date.fromisoformat(termin) if termin else None
    except (TypeError, ValueError):
        termin = None
    richtungen = [r for r in ("fd", "df") if r in (e.get("richtungen") or ["fd", "df"])] or ["fd", "df"]
    anteil = e.get("erfolg_anteil")
    return {
        "kapitel_bis": _ganze_zahl(e.get("kapitel_bis"), 1, 999, None),
        "modus": e.get("modus") if e.get("modus") in ("auto", "wahl", "tippen") else "auto",
        "laenge": _ganze_zahl(e.get("laenge"), 5, 40, 15),
        "neue_max": _ganze_zahl(e.get("neue_max"), 0, 15, 5),
        "erfolg_anteil": min(0.5, max(0.0, float(anteil))) if isinstance(anteil, (int, float)) and not isinstance(anteil, bool) else 0.2,
        "richtungen": richtungen,
        "akzente": "zaehlen" if e.get("akzente") == "zaehlen" else "egal",
        "tippfehler": bool(e.get("tippfehler", True)),
        "pruefungstermin": termin or None,
    }


def _kette(db: Session, lw: VokabelLehrwerk) -> list[VokabelLehrwerk]:
    """Vorgänger-Bände zuerst, das Lehrwerk der Sitzung zuletzt."""
    kette = [lw]
    while kette[0].vorgaenger_id and len(kette) <= MAX_KETTE:
        v = db.get(VokabelLehrwerk, kette[0].vorgaenger_id)
        if v is None or any(v.id == x.id for x in kette):
            break
        kette.insert(0, v)
    return kette


def _lernstand(db: Session, lw_id: int, spieler, anlegen: bool) -> VokabelLernstand | None:
    row = db.query(VokabelLernstand).filter_by(lehrwerk_id=lw_id, **teilnehmer(spieler)).first()
    if row is None and anlegen:
        row = VokabelLernstand(lehrwerk_id=lw_id, stand={}, **teilnehmer(spieler))
        db.add(row)
        db.flush()
    return row


@router.get("/{code}/spiel")
def spiel(code: str, db: Session = Depends(get_db), spieler=Depends(get_player)):
    """Alles, was die Übung braucht: Bände bis zum freigeschalteten Kapitel, Einstellungen, eigener Stand.

    Kapitel hinter ``kapitel_bis`` verlassen den Server nicht: wer die Antworten nicht kennen soll,
    bekommt sie auch nicht.
    """
    s = _sitzung(db, code)
    lw = _buch(db, s)
    e = einstellungen(s)
    baende = []
    for i, b in enumerate(_kette(db, lw)):
        letzter = b.id == lw.id
        kapitel = [k for k in b.kapitel if not (letzter and e["kapitel_bis"] is not None and k.nr > e["kapitel_bis"])]
        baende.append({"id": b.id, "titel": b.titel, "sprache": b.sprache,
                       "kapitel": [{"nr": k.nr, "titel": k.titel, **(k.inhalt or {})} for k in kapitel]})
    ls = _lernstand(db, lw.id, spieler, anlegen=False)
    return {"lehrwerk": {"id": lw.id, "titel": lw.titel, "sprache": lw.sprache, "jahrgang": lw.jahrgang},
            "baende": baende, "einstellungen": e, "stand": ls.stand if ls else {}, "geschlossen": s.status == "closed"}


class LernstandIn(BaseModel):
    stand: dict


@router.put("/{code}/lernstand")
def lernstand_speichern(code: str, body: LernstandIn, db: Session = Depends(get_db), spieler=Depends(get_player)):
    s = _sitzung(db, code)
    if s.status == "closed":
        raise HTTPException(403, "Diese Sitzung ist geschlossen")
    lw = _buch(db, s)
    try:
        neu = pruefe_stand(body.stand)
    except SatzFehler as e:
        raise _fehler(e) from None
    row = _lernstand(db, lw.id, spieler, anlegen=True)
    row.stand = fuehre_zusammen(pruefe_stand(row.stand), neu) if row.stand else neu
    db.commit()
    return {"stand": row.stand}


# ── Lehrkraft: Klassenübersicht ──────────────────────────────────────

def _problem(v: dict) -> bool:
    letzte = v.get("h", [])[-4:]
    return v.get("l", 0) >= 3 or (v.get("d", 0) >= 8 and v.get("n", 0) >= 3) or (len(letzte) >= 3 and letzte.count(0) >= 2)


@router.get("/{code}/klasse")
def klasse(code: str, db: Session = Depends(get_db), lehrkraft: Teacher = Depends(get_current_teacher)):
    """Je Spur (Wort × Richtung, Lücke) über alle, die in dieser Sitzung geübt haben: wo es hakt.

    Zeilen der Lehrkraft zählen nie. Die Wörter selbst kennt die Lehrkraft aus dem Lehrwerk;
    hier stehen nur Zahlen je Spur-ID.
    """
    s = _sitzung(db, code)
    if not darf_vertreten(db, lehrkraft, "simulation", s):
        raise HTTPException(403, "Das ist nicht deine Sitzung.")
    lw = _buch(db, s)
    zeilen = db.query(SitzungStand).filter_by(session_id=s.id).all()
    student_ids = [z.student_id for z in zeilen if z.student_id]
    guest_ids = [z.guest_id for z in zeilen if z.guest_id]
    staende = []
    if student_ids:
        staende += db.query(VokabelLernstand).filter(VokabelLernstand.lehrwerk_id == lw.id, VokabelLernstand.student_id.in_(student_ids)).all()
    if guest_ids:
        staende += db.query(VokabelLernstand).filter(VokabelLernstand.lehrwerk_id == lw.id, VokabelLernstand.guest_id.in_(guest_ids)).all()

    spuren: dict[str, dict] = {}
    kategorien: dict[str, dict] = {}
    for ls in staende:
        st = ls.stand or {}
        for sid, v in (st.get("spuren") or {}).items():
            a = spuren.setdefault(sid, {"personen": 0, "n": 0, "f": 0, "schwach": 0, "rts": [], "v": {}})
            a["personen"] += 1
            a["n"] += int(v.get("n", 0))
            a["f"] += int(v.get("f", 0))
            a["schwach"] += 1 if _problem(v) else 0
            if v.get("rt"):
                a["rts"].append(v["rt"])
            for k, c in (v.get("v") or {}).items():
                a["v"][k] = a["v"].get(k, 0) + int(c)
        for kid, k in (st.get("kategorien") or {}).items():
            c = kategorien.setdefault(kid, {"n": 0, "r": 0, "personen": 0})
            c["n"] += int(k.get("n", 0))
            c["r"] += int(k.get("r", 0))
            c["personen"] += 1
    aus = {}
    for sid, a in spuren.items():
        aus[sid] = {"personen": a["personen"], "n": a["n"], "f": a["f"], "schwach": a["schwach"],
                    "rt": int(median(a["rts"])) if a["rts"] else None,
                    "verwechselt": dict(sorted(a["v"].items(), key=lambda x: -x[1])[:3])}
    return {"teilnehmer": len(staende), "spuren": aus, "kategorien": kategorien, "einstellungen": einstellungen(s)}
