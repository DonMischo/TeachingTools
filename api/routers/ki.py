"""KI direkt aus den Werkzeugen (OpenRouter), für Lehrkräfte.

Der Admin schaltet das schulweit ein, hinterlegt den Schlüssel und legt die
Modellkette fest (Seite »KI«). Jede Lehrkraft bestätigt einmal den Hinweis zu
Kinderschutz, personenbezogenen Daten und EU-KI-Verordnung; ohne gültige
Bestätigung geht keine Anfrage raus. Schüler und Gäste haben hier keinen Zugang.

Inhalte werden nie gespeichert oder protokolliert — nur wer, wann, welches Modell.
"""
from __future__ import annotations

import logging
import re
import time
from collections import defaultdict, deque
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import ki_openrouter as ki
from ..auth import get_current_teacher, require_admin
from ..database import get_db
from ..models import KiEinwilligung, SchoolSettings, Teacher
from ..pw_crypto import decrypt, encrypt

router = APIRouter(prefix="/api/ki", tags=["ki"])
_log = logging.getLogger(__name__)

# Steigt, wenn sich der Hinweis inhaltlich ändert — dann bestätigen alle neu.
KI_HINWEIS_VERSION = "2026-12-1"

HINWEIS = {
    "version": KI_HINWEIS_VERSION,
    "titel": "Bevor du eine KI nutzt",
    "punkte": [
        {"titel": "Keine personenbezogenen Daten",
         "text": "Sende keine Namen, Fotos von Personen, Noten, Gesundheits- oder andere Angaben zu Schüler·innen, "
                 "Eltern oder Kolleg·innen. Scans und Fotos vorher prüfen: Namen, Gesichter und Unterschriften "
                 "gehören nicht hinein. Arbeiten von Schüler·innen nur ohne erkennbare Person."},
        {"titel": "Kinder- und Jugendschutz",
         "text": "Die KI ist für Lehrkräfte da, nicht für Schüler·innen. Gib nichts ein, was Minderjährige "
                 "identifiziert oder gefährdet, und prüfe jedes Ergebnis, bevor es vor eine Klasse kommt: "
                 "KI-Texte können falsch, unpassend oder altersungeeignet sein."},
        {"titel": "Daten verlassen die Schule",
         "text": "Deine Eingabe geht an OpenRouter und von dort an den Anbieter des Modells, meist außerhalb der EU. "
                 "Bei kostenlosen Modellen dürfen Anbieter Eingaben speichern und zum Training nutzen. "
                 "Sende nur, was öffentlich sein dürfte."},
        {"titel": "EU-KI-Verordnung",
         "text": "Das Ergebnis ist KI-erzeugt und muss als solches erkennbar sein, wenn du es veröffentlichst oder "
                 "weitergibst (Art. 50). Du bleibst verantwortlich und kontrollierst das Ergebnis selbst "
                 "(menschliche Aufsicht). Nutze die KI nicht, um Schüler·innen zu bewerten, zu benoten oder "
                 "Entscheidungen über sie zu treffen: In der Bildung gilt das als Hochrisiko-Anwendung."},
    ],
    "bestaetigung": "Ich habe den Hinweis gelesen und verstanden und sende keine personenbezogenen Daten.",
}

# Grenzen je Anfrage — freie Modelle brechen sonst ab, und der Schlüssel gehört der Schule.
MAX_BILDER = 8
MAX_BILDER_ZEICHEN = 14_000_000   # Base64 aller Bilder zusammen, grob 10 MB
MAX_PDFS = 2
MAX_TEXT = 60_000
MAX_KETTE = 12
ANFRAGEN_JE_STUNDE = 30

_BILD = re.compile(r"^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$")
_PDF = re.compile(r"^data:application/pdf;base64,[A-Za-z0-9+/=]+$")
_MODELL = re.compile(r"^[\w.~:/\-]{3,120}$")
_verlauf: dict[int, deque] = defaultdict(deque)


def _settings(db: Session) -> SchoolSettings:
    row = db.get(SchoolSettings, 1)
    if row is None:
        row = SchoolSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _aktiv(row: SchoolSettings) -> bool:
    return bool(row.ki_enabled and row.ki_api_key_enc and row.ki_kette)


def _hat_bestaetigt(db: Session, teacher: Teacher) -> bool:
    e = db.get(KiEinwilligung, teacher.id)
    return e is not None and e.version == KI_HINWEIS_VERSION


def _begrenzen(teacher_id: int) -> None:
    jetzt = time.time()
    q = _verlauf[teacher_id]
    while q and q[0] < jetzt - 3600:
        q.popleft()
    if len(q) >= ANFRAGEN_JE_STUNDE:
        raise HTTPException(429, f"Du hast {ANFRAGEN_JE_STUNDE} KI-Anfragen in der letzten Stunde gestellt. Bitte später wieder.")
    q.append(jetzt)


# ── Lehrkräfte ──────────────────────────────────────────────────────────────

def _pdf_direkt(kette: list[dict]) -> bool:
    """Jedes Modell der Kette, das Bilder liest, nimmt auch PDFs selbst an. Nur dann
    schickt der Browser die PDF unverändert (Textebene bleibt erhalten, nichts wird
    gerendert); sonst zeichnet er die Seiten zu Bildern, die jedes Bildmodell kann."""
    bild = [m for m in kette if m.get("bild")]
    return bool(bild) and all(m.get("pdf") for m in bild)


class StatusOut(BaseModel):
    aktiv: bool
    bestaetigt: bool
    bilder: bool            # mindestens ein Modell der Kette liest Bilder
    pdf_direkt: bool        # die ganze Bildkette nimmt PDFs ohne Umweg an
    hinweis: dict
    max_bilder: int = MAX_BILDER


@router.get("/status", response_model=StatusOut)
def status(db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    row = _settings(db)
    return StatusOut(
        aktiv=_aktiv(row),
        bestaetigt=_hat_bestaetigt(db, teacher),
        bilder=any(m.get("bild") for m in row.ki_kette or []),
        pdf_direkt=_pdf_direkt(row.ki_kette or []),
        hinweis=HINWEIS,
    )


class BestaetigungIn(BaseModel):
    version: str


@router.post("/einwilligung")
def bestaetigen(body: BestaetigungIn, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    if body.version != KI_HINWEIS_VERSION:
        raise HTTPException(409, "Der Hinweis wurde inzwischen geändert. Bitte neu laden und erneut lesen.")
    e = db.get(KiEinwilligung, teacher.id)
    if e is None:
        db.add(KiEinwilligung(teacher_id=teacher.id, version=KI_HINWEIS_VERSION))
    else:
        e.version = KI_HINWEIS_VERSION
        e.accepted_at = datetime.now(timezone.utc)
    db.commit()
    return {"bestaetigt": True}


class AnfrageIn(BaseModel):
    anweisung: str = Field(min_length=1, max_length=MAX_TEXT)    # Format und Auftrag des Werkzeugs
    text: str = Field(default="", max_length=MAX_TEXT)           # Wunsch der Lehrkraft / eingefügter Inhalt
    bilder: list[str] = Field(default_factory=list)              # data:image/...;base64,...
    pdfs: list[str] = Field(default_factory=list)                # data:application/pdf;base64,... (nur wenn status.pdf_direkt)
    json_erwartet: bool = True
    werkzeug: str = Field(default="", max_length=60)             # nur fürs Protokoll


SYSTEM = ("Du hilfst Lehrkräften an einer Schule, Unterrichtsmaterial zu erstellen. Antworte auf Deutsch, "
          "sachlich und für Schüler·innen geeignet. Erfinde keine Fakten. ")
SYSTEM_JSON = ("Antworte ausschließlich mit dem geforderten JSON, ohne Erklärung davor oder danach.")


@router.post("/anfrage")
async def anfrage(body: AnfrageIn, db: Session = Depends(get_db), teacher: Teacher = Depends(get_current_teacher)):
    row = _settings(db)
    if not _aktiv(row):
        raise HTTPException(403, "Die KI ist an dieser Schule nicht eingeschaltet.")
    if not _hat_bestaetigt(db, teacher):
        raise HTTPException(403, "Bitte zuerst den Hinweis zur KI-Nutzung bestätigen.")
    if len(body.bilder) > MAX_BILDER:
        raise HTTPException(422, f"Höchstens {MAX_BILDER} Bilder je Anfrage.")
    if len(body.pdfs) > MAX_PDFS:
        raise HTTPException(422, f"Höchstens {MAX_PDFS} PDFs je Anfrage.")
    if sum(len(b) for b in body.bilder) + sum(len(p) for p in body.pdfs) > MAX_BILDER_ZEICHEN:
        raise HTTPException(413, "Die Dateien sind zusammen zu groß (etwa 10 MB). Weniger oder kleinere Seiten wählen.")
    if any(not _BILD.match(b) for b in body.bilder):
        raise HTTPException(422, "Nur PNG-, JPEG-, WebP- oder GIF-Bilder.")
    if any(not _PDF.match(p) for p in body.pdfs):
        raise HTTPException(422, "Ungültige PDF-Datei.")

    _begrenzen(teacher.id)

    inhalt: list[dict] = [{"type": "text", "text": body.text or "Bitte nach der Anweisung vorgehen."}]
    inhalt += [{"type": "image_url", "image_url": {"url": b}} for b in body.bilder]
    inhalt += [{"type": "file", "file": {"filename": f"dokument-{i + 1}.pdf", "file_data": p}} for i, p in enumerate(body.pdfs)]
    messages = [
        {"role": "system", "content": SYSTEM + (SYSTEM_JSON if body.json_erwartet else "") + "\n\n" + body.anweisung},
        {"role": "user", "content": inhalt if len(inhalt) > 1 else inhalt[0]["text"]},
    ]
    try:
        res = await ki.aufrufen(decrypt(row.ki_api_key_enc), row.ki_kette, messages,
                                mit_bild=bool(body.bilder) or bool(body.pdfs), mit_pdf=bool(body.pdfs),
                                json_erwartet=body.json_erwartet, max_tokens=8000)
    except ki.KiFehler as e:
        _log.info("KI Lehrkraft=%s Werkzeug=%s Ausgang=%s Versuche=%s", teacher.id, body.werkzeug, e.status, e.versuche)
        raise HTTPException(e.status, {"meldung": e.detail, "versuche": e.versuche})
    _log.info("KI Lehrkraft=%s Werkzeug=%s Modell=%s Bilder=%d PDFs=%d", teacher.id, body.werkzeug, res["modell"], len(body.bilder), len(body.pdfs))
    return res


# ── Admin ───────────────────────────────────────────────────────────────────

class KettenGlied(BaseModel):
    model: str
    bezahlt: bool = False
    bild: bool = False
    pdf: bool = False      # nimmt PDFs selbst an (Eingabeart »file« bei OpenRouter)


class AdminOut(BaseModel):
    enabled: bool
    key_gesetzt: bool
    kette: list[KettenGlied]
    sperren: list[dict]


def _admin_out(row: SchoolSettings) -> AdminOut:
    jetzt = time.time()
    sperren = []
    for m in row.ki_kette or []:
        s = ki.sperre_von(m["model"], jetzt)
        if s:
            sperren.append({"modell": m["model"], "grund": s[1], "noch_sekunden": int(s[0] - jetzt)})
    return AdminOut(enabled=row.ki_enabled, key_gesetzt=bool(row.ki_api_key_enc),
                    kette=[KettenGlied(**m) for m in row.ki_kette or []], sperren=sperren)


@router.get("/admin", response_model=AdminOut)
def admin_lesen(db: Session = Depends(get_db), _=Depends(require_admin)):
    return _admin_out(_settings(db))


class AdminIn(BaseModel):
    enabled: bool | None = None
    api_key: str | None = None           # None = unverändert, "" = löschen
    kette: list[KettenGlied] | None = None


@router.put("/admin", response_model=AdminOut)
def admin_setzen(body: AdminIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    row = _settings(db)
    if body.kette is not None:
        if len(body.kette) > MAX_KETTE or any(not _MODELL.match(m.model) for m in body.kette):
            raise HTTPException(422, "Ungültige Modellkette.")
        if len({m.model for m in body.kette}) != len(body.kette):
            raise HTTPException(422, "Ein Modell steht doppelt in der Kette.")
        row.ki_kette = [m.model_dump() for m in body.kette]
    if body.api_key is not None:
        row.ki_api_key_enc = encrypt(body.api_key.strip())
    if body.enabled is not None:
        row.ki_enabled = body.enabled
    db.commit()
    return _admin_out(row)


@router.get("/admin/modelle")
async def admin_modelle(_=Depends(require_admin)):
    """Live von OpenRouter, damit die Auswahl nicht mit veralteten Namen arbeitet."""
    try:
        return await ki.modelle_laden()
    except httpx.HTTPError:
        raise HTTPException(503, "OpenRouter ist gerade nicht erreichbar.")


@router.post("/admin/test")
async def admin_test(db: Session = Depends(get_db), _=Depends(require_admin)):
    """Eine winzige Anfrage durch die Kette, zeigt welches Modell antwortet."""
    row = _settings(db)
    if not row.ki_api_key_enc or not row.ki_kette:
        raise HTTPException(422, "Erst Schlüssel und mindestens ein Modell eintragen.")
    try:
        res = await ki.aufrufen(decrypt(row.ki_api_key_enc), row.ki_kette,
                                [{"role": "user", "content": "Antworte nur mit dem Wort: ok"}],
                                mit_bild=False, json_erwartet=False, max_tokens=20)
    except ki.KiFehler as e:
        raise HTTPException(e.status, {"meldung": e.detail, "versuche": e.versuche})
    return {"modell": res["modell"], "versuche": res["versuche"]}


@router.delete("/admin/sperren")
def admin_sperren_aufheben(_=Depends(require_admin)):
    ki.sperre_aufheben()
    return {"ok": True}
