import csv
import io
import random
import re

import chardet
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Student, Class, StudentGroupMember, Teacher
from ..schemas import (
    StudentOut, StudentCredentialRow, StudentCredsResult, StudentPreviewResponse,
    StudentApplyRequest, StudentAbsentRow,
)
from ..auth import hash_password, verify_password, get_current_teacher, require_admin
from ..display_names import NameScope, student_out
from ..student_names import abkuerzen, passt, stamm
from ..audit import audit
from .twofa import has_totp
from ..admin_access import require_admin_feature
from .classes import assert_class_editor
from ..password_gen import generate_password, neues_passwort
from ..schoolyear import klasse_to_ak_code
from ..pw_crypto import encrypt as _pw_encrypt, display_password as _display_password
from ..upload_utils import lies_upload

router = APIRouter(prefix="/api/students", tags=["students"])

# ---------------------------------------------------------------------------
# CSV parsing helpers
# ---------------------------------------------------------------------------

# Nur diese Spalten werden gelesen. Alles andere in der Datei (Geschlecht,
# Geburtsdatum, Nummer, Zusatzspalten) wird verworfen und nie gespeichert.
_COL_ALIASES: dict[str, str] = {
    "nachname": "nachname", "name": "nachname",
    "vorname": "vorname",
    "klasse": "klasse", "class": "klasse",
}


def _extract_jahrgang(klasse: str) -> int | None:
    digits = "".join(c for c in klasse if c.isdigit())
    return int(digits) if digits else None


def _derive_ak_code(klasse: str) -> str | None:
    """Stable Abschlussklasse identity for `klasse` (e.g. '7a' -> 'AK2029a'), or
    None if `klasse` doesn't match the expected grade+letter format."""
    try:
        return klasse_to_ak_code(klasse)
    except ValueError:
        return None


def _resolve_class(db: Session, klasse: str, ak_code: str | None) -> Class | None:
    """Find (or roll forward) the Class row for `klasse`, using `ak_code` as the
    stable identity across the yearly grade bump ('7a' -> '8a'). Falls back to an
    exact code match for classes that haven't been backfilled with an ak_code yet."""
    cls = None
    if ak_code:
        cls = db.query(Class).filter(Class.ak_code == ak_code).one_or_none()
    if cls is None:
        cls = db.query(Class).filter(Class.code == klasse).one_or_none()
    if cls is None:
        return None
    if ak_code and cls.ak_code != ak_code:
        cls.ak_code = ak_code
    if cls.code != klasse:
        cls.code = klasse
        cls.display_name = f"Klasse {klasse}"
    return cls


def _parse_csv(raw: bytes) -> list[dict[str, str]]:
    encoding = chardet.detect(raw)["encoding"] or "utf-8"
    text = raw.decode(encoding)
    sample = text[:4096]
    dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    rows = []
    for row in reader:
        mapped: dict[str, str] = {}
        for key, val in row.items():
            if key is None:
                continue
            norm_key = _COL_ALIASES.get(key.strip().lower(), "")
            if norm_key:
                mapped[norm_key] = (val or "").strip()
        rows.append(mapped)
    return rows


def encrypt_seed_passwords(db: Session) -> int:
    """Migrate seed-based student passwords to encrypted-at-rest (idempotent):
    encrypt the seed-derived plaintext into password_enc and drop the seed, so a
    DB dump alone can't reconstruct them. Only rows whose seed still matches the
    stored hash are migrated — a drifted row keeps its seed for generate-
    credentials to heal. Caller commits. Returns the number migrated."""
    rows = db.query(Student).filter(Student.password_seed.isnot(None)).all()
    migrated = 0
    for s in rows:
        if not s.password_hash:
            continue
        plain = generate_password(s.password_seed)
        if not verify_password(plain, s.password_hash):
            continue
        if not s.password_enc:
            s.password_enc = _pw_encrypt(plain)
        s.password_seed = None
        migrated += 1
    return migrated


# ---------------------------------------------------------------------------
# Benutzernamen: Abschlussklasse + zwei Buchstaben (»AK2032bgt«)
# ---------------------------------------------------------------------------

# Buchstaben fuer die Kontokuerzel: ohne i/j/l/o/q, die Kinder beim Abtippen
# mit 1/0/g verwechseln.
_KUERZEL_BUCHSTABEN = "abcdefghkmnprstuvwxyz"


def _konto_praefix(klasse: str, ak_code: str | None) -> str:
    """Der bleibende Teil des Benutzernamens. Der AK-Code wandert nicht mit dem
    Schuljahr, »5b« schon. Klassen ohne Stufe + Buchstabe haben keinen."""
    return ak_code or _derive_ak_code(klasse) or re.sub(r"[^a-z0-9]", "", klasse.lower()) or "konto"


def _vergebene_namen(db: Session) -> set[str]:
    """Alle Benutzernamen, klein geschrieben: die Anmeldung der Kinder nimmt
    Gross- und Kleinschreibung nicht genau."""
    taken = {u.lower() for (u,) in db.query(Student.username).filter(Student.username.isnot(None)).all()}
    taken |= {u.lower() for (u,) in db.query(Teacher.username).filter(Teacher.username.isnot(None)).all()}
    return taken


def _konto_kuerzel(prefix: str, taken: set[str]) -> str:
    """»AK2032b« -> »AK2032bgt«: Praefix plus zwei Buchstaben, noch nicht vergeben."""
    frei = [
        f"{prefix}{a}{b}"
        for a in _KUERZEL_BUCHSTABEN for b in _KUERZEL_BUCHSTABEN
        if f"{prefix}{a}{b}".lower() not in taken
    ]
    if not frei:
        raise HTTPException(409, f"Für {prefix} sind keine freien Kürzel mehr übrig.")
    return random.choice(frei)


# ---------------------------------------------------------------------------
# Wiedererkennen: gleiche Klasse, gleicher Vorname, passender Nachname
# ---------------------------------------------------------------------------

def _gleiche_gruppe(pool: list[Student], vorname: str, klasse: str, ak_code: str | None) -> list[Student]:
    """Kinder dieser Klasse (ueber den Jahrgangswechsel per AK-Code) mit diesem Vornamen."""
    v = vorname.casefold()
    return [
        s for s in pool
        if (s.vorname or "").casefold() == v
        and ((ak_code and s.ak_code == ak_code) or (s.klasse or "").casefold() == klasse.casefold())
    ]


def _exakt(kandidaten: list[Student], nachname: str) -> Student | None:
    n = stamm(nachname).casefold()
    return next((s for s in kandidaten if stamm(s.nachname).casefold() == n), None)


def _ungefaehr(kandidaten: list[Student], nachname: str) -> Student | None:
    """»M.« passt zu »Müller«. Bei mehreren gewinnt die laengste Uebereinstimmung."""
    treffer = [s for s in kandidaten if passt(s.nachname, nachname)]
    return max(treffer, key=lambda s: len(stamm(s.nachname)), default=None)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.post("/preview", response_model=StudentPreviewResponse)
def preview_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: object = Depends(require_admin_feature("students")),
):
    """Parse CSV and return a diff against the current DB — no writes.

    Die Vorschau zeigt die Namen schon so, wie sie gespeichert wuerden
    (»Anna«, »M.«), dazu die Kinder der in der Datei genannten Klassen, die
    *nicht* in der Liste stehen (Loeschkandidaten).
    """
    raw = lies_upload(file)
    try:
        rows = _parse_csv(raw)
    except Exception as exc:
        raise HTTPException(400, f"CSV-Parsing fehlgeschlagen: {exc}")

    eintraege: list[dict] = []
    for row in rows:
        vorname = row.get("vorname", "")
        nachname = row.get("nachname", "")
        klasse = row.get("klasse", "")
        if not vorname or not klasse:
            continue
        eintraege.append({"vorname": vorname, "nachname": nachname, "klasse": klasse,
                          "ak_code": _derive_ak_code(klasse), "db": None})

    all_students = db.query(Student).all()
    frei = list(all_students)
    # Erst die eindeutigen Treffer, dann die abgekuerzten: sonst nimmt »Meier«
    # das »M.« weg, das zu »Müller« gehoert, obwohl »Müller« noch kommt.
    nach_name = sorted(eintraege, key=lambda e: e["nachname"].casefold())
    for finde in (_exakt, _ungefaehr):
        for e in nach_name:
            if e["db"] is None:
                s = finde(_gleiche_gruppe(frei, e["vorname"], e["klasse"], e["ak_code"]), e["nachname"])
                if s is not None:
                    e["db"] = s
                    frei.remove(s)

    unsicher: set[int] = set()
    for e in eintraege:
        s = e["db"]
        if s is None or not (s.nachname or "").endswith("."):
            continue
        auch = [
            x for x in eintraege
            if x["db"] is None and x["vorname"].casefold() == e["vorname"].casefold()
            and x["klasse"].casefold() == e["klasse"].casefold() and passt(s.nachname, x["nachname"])
        ]
        if auch:
            unsicher.update(id(x) for x in (e, *auch))

    diff: list[dict] = []
    matched_ids: set[int] = set()
    for i, e in enumerate(eintraege):
        s: Student | None = e["db"]
        andere = [
            x["nachname"] for x in eintraege
            if x is not e and x["vorname"].casefold() == e["vorname"].casefold()
            and x["klasse"].casefold() == e["klasse"].casefold()
        ]
        andere += [x.nachname for x in _gleiche_gruppe(all_students, e["vorname"], e["klasse"], e["ak_code"])
                   if x is not s]
        if s is not None and (s.nachname or "").endswith("."):
            kurz = s.nachname          # schon abgekuerzt: nicht bei jedem Import umschreiben
        else:
            kurz = abkuerzen(e["nachname"] or (s.nachname if s else ""), andere)
        csv_data = {"vorname": e["vorname"], "nachname": kurz, "klasse": e["klasse"]}
        key = f"{kurz}|{e['vorname']}|{e['klasse']}|{i}"
        hinweis = ("Zuordnung nicht eindeutig: prüfe, wer das bisherige Konto behält."
                   if id(e) in unsicher else None)
        if s is None:
            diff.append({"key": key, "action": "new", "csv_data": csv_data, "db_data": None,
                         "changed_fields": [k for k, v in csv_data.items() if v], "hinweis": hinweis})
            continue
        matched_ids.add(s.id)
        db_data = {"vorname": s.vorname or "", "nachname": s.nachname or "", "klasse": s.klasse or ""}
        changed = [f for f in ("nachname", "klasse") if csv_data[f] and csv_data[f] != db_data[f]]
        diff.append({"key": key, "action": "update" if changed else "unchanged",
                     "csv_data": {**csv_data, "_id": str(s.id)}, "db_data": db_data,
                     "changed_fields": changed, "hinweis": hinweis})

    # Absent = active students in one of the file's classes but not in the file.
    file_classes = {e["klasse"].casefold() for e in eintraege}
    absent = [
        StudentAbsentRow(id=s.id, nachname=s.nachname, vorname=s.vorname, klasse=s.klasse)
        for s in all_students
        if s.active and (s.klasse or "").casefold() in file_classes and s.id not in matched_ids
    ]

    return {
        "diff": diff,
        "absent": absent,
        "summary": {
            "new": sum(1 for d in diff if d["action"] == "new"),
            "update": sum(1 for d in diff if d["action"] == "update"),
            "unchanged": sum(1 for d in diff if d["action"] == "unchanged"),
            "absent": len(absent),
        },
    }


@router.post("/apply")
def apply_import(
    body: StudentApplyRequest,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin_feature("students")),
):
    """Apply the reviewed diff: upsert the selected rows (matched by the preview's
    `_id`, so a student is recognized across the "7a"->"8a" grade bump instead of
    duplicated) and delete the students in `delete_ids`. Gespeichert werden nur
    Vorname, abgekuerzter Nachname und Klasse/AK-Code — was sonst noch in der
    Anfrage steht, wird ignoriert."""
    applied = 0
    errors: list[str] = []

    for key in body.selected_keys:
        row = body.csv_data.get(key)
        if not row:
            errors.append(f"Keine Daten für Schlüssel: {key}")
            continue

        vorname = row.get("vorname", "").strip()
        nachname = row.get("nachname", "").strip()
        klasse = row.get("klasse", "").strip()
        if not vorname or not klasse:
            errors.append(f"Pflichtfelder fehlen: {key}")
            continue

        ak_code = _derive_ak_code(klasse)
        cls = _resolve_class(db, klasse, ak_code)

        db_student = None
        sid = row.get("_id", "")
        if sid.isdigit():
            db_student = db.get(Student, int(sid))
            if db_student and (db_student.vorname or "").casefold() != vorname.casefold():
                db_student = None

        gruppe = _gleiche_gruppe(db.query(Student).all(), vorname, klasse, ak_code)
        kurz = abkuerzen(nachname, [s.nachname for s in gruppe if s is not db_student])
        if db_student:
            db_student.nachname = kurz or db_student.nachname
            db_student.klasse = klasse
            db_student.class_id = cls.id if cls else db_student.class_id
            db_student.jahrgang = _extract_jahrgang(klasse)
            if ak_code:
                db_student.ak_code = ak_code
        else:
            db.add(Student(
                nachname=kurz, vorname=vorname, klasse=klasse,
                class_id=cls.id if cls else None,
                jahrgang=_extract_jahrgang(klasse), ak_code=ak_code,
            ))
        db.flush()
        applied += 1

    deleted = 0
    if body.delete_ids:
        for sid in set(body.delete_ids):
            s = db.get(Student, sid)
            if s:
                db.delete(s)
                deleted += 1

    db.commit()
    return {"applied": applied, "deleted": deleted, "errors": errors}


@router.post("/import", status_code=201)
def import_students(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: object = Depends(require_admin_feature("students")),
):
    raw = lies_upload(file)
    try:
        rows = _parse_csv(raw)
    except Exception as exc:
        raise HTTPException(400, f"CSV-Parsing fehlgeschlagen: {exc}")

    # Delete all existing students (replaces entire list)
    db.query(Student).delete()
    db.flush()

    # Build a map of class code → id for FK linking
    class_map: dict[str, int] = {
        c.code: c.id for c in db.query(Class).all()
    }

    errors: list[str] = []
    gueltig: list[dict[str, str]] = []
    for i, row in enumerate(rows, start=2):
        if not row.get("vorname") or not row.get("klasse"):
            errors.append(f"Zeile {i}: Pflichtfelder fehlen (Vorname/Klasse)")
            continue
        gueltig.append(row)

    for row in gueltig:
        andere = [
            x.get("nachname", "") for x in gueltig
            if x is not row and x["vorname"].casefold() == row["vorname"].casefold()
            and x["klasse"] == row["klasse"]
        ]
        db.add(Student(
            nachname=abkuerzen(row.get("nachname", ""), andere),
            vorname=row["vorname"],
            klasse=row["klasse"],
            class_id=class_map.get(row["klasse"]),
            jahrgang=_extract_jahrgang(row["klasse"]),
            ak_code=_derive_ak_code(row["klasse"]),
        ))

    db.commit()
    result: dict = {"imported": len(gueltig)}
    if errors:
        result["errors"] = errors
    return result


@router.get("", response_model=list[StudentOut])
def list_students(
    klasse: str | None = None,
    jahrgang: int | None = None,
    group_id: int | None = None,
    db: Session = Depends(get_db),
    viewer: Teacher = Depends(get_current_teacher),
):
    """Schuelerliste, optional nach Klasse / Kurs / Jahrgang gefiltert.

    Bewusst **nicht** auf die eigenen Klassen eingegrenzt: Klassenlisten, Kurse
    und WPF muessen jeder Lehrkraft offenstehen, sonst steht eine Vertretung
    ohne Liste da. Der Datenschutz sitzt stattdessen im Inhalt — ueber
    ``student_out`` gehen nur Kurznamen hinaus (»Anna B.«), kein Geburtsdatum
    und kein Nachteilsausgleich.
    """
    q = db.query(Student)
    if klasse:
        q = q.filter(Student.klasse == klasse)
    if group_id is not None:
        # Members of a Kurs/WPF (or A/B group) — the roster its detail view shows.
        q = q.join(StudentGroupMember, StudentGroupMember.student_id == Student.id).filter(
            StudentGroupMember.group_id == group_id
        )
    if jahrgang is not None:
        q = q.filter(Student.jahrgang == jahrgang)
    students = q.order_by(Student.klasse, Student.vorname, Student.nachname).all()
    scope = NameScope(db, viewer)
    return [student_out(s, scope) for s in students]


def _new_student_password(student: Student) -> str:
    """Assign a fresh random password to the student; returns the plaintext."""
    plain = neues_passwort()
    student.password_seed = None
    student.password_hash = hash_password(plain)
    student.password_enc = _pw_encrypt(plain)
    return plain


class StudentCreate(BaseModel):
    vorname: str
    nachname: str
    klasse: str


@router.post("", response_model=StudentCredentialRow, status_code=201)
def create_student(
    body: StudentCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin_feature("students")),
):
    """Manually create a single student and mint username + password."""
    vorname = body.vorname.strip()
    nachname = body.nachname.strip()
    klasse = body.klasse.strip()
    if not vorname or not klasse:
        raise HTTPException(422, "Vorname und Klasse erforderlich")

    ak_code = _derive_ak_code(klasse)
    cls = _resolve_class(db, klasse, ak_code)
    gruppe = _gleiche_gruppe(db.query(Student).all(), vorname, klasse, ak_code)

    student = Student(
        nachname=abkuerzen(nachname, [s.nachname for s in gruppe]), vorname=vorname, klasse=klasse,
        class_id=cls.id if cls else None, jahrgang=_extract_jahrgang(klasse),
        ak_code=ak_code,
        username=_konto_kuerzel(_konto_praefix(klasse, ak_code), _vergebene_namen(db)),
    )
    plain = _new_student_password(student)
    db.add(student)
    db.commit()
    db.refresh(student)
    return StudentCredentialRow(
        id=student.id, nachname=student.nachname, vorname=student.vorname,
        klasse=student.klasse, username=student.username, password=plain,
    )


# ---------------------------------------------------------------------------
# Klasse mit anonymen Zugängen anlegen
# ---------------------------------------------------------------------------

_KLASSEN_CODE = re.compile(r"^[A-Za-z0-9]{1,8}$")
MAX_KLASSEN_KONTEN = 60


class ClassAccountsIn(BaseModel):
    klasse: str
    anzahl: int


class ClassAccountRow(BaseModel):
    id: int
    username: str
    password: str


class ClassAccountsOut(BaseModel):
    klasse: str
    class_id: int
    class_created: bool
    rows: list[ClassAccountRow]


@router.post("/class-accounts", response_model=ClassAccountsOut, status_code=201)
def create_class_accounts(
    body: ClassAccountsIn,
    request: Request = None,  # noqa: RUF013 — nur fuer die IP im Protokoll
    db: Session = Depends(get_db),
    user: Teacher = Depends(require_admin_feature("students")),
):
    """Eine Klasse mit `anzahl` anonymen Schuelerkonten anlegen.

    Jedes Konto heisst wie die Abschlussklasse plus zwei Buchstaben (»5b« ->
    »AK2032bgt«) und
    bekommt ein Zufallspasswort (Eigenschaft + Tier + Zahl). Namen gibt es keine: das
    Kuerzel ist zugleich Anzeigename, die Klassenleitung kann spaeter einen
    Rufnamen (alias) setzen. Damit kommen Kinder ueber den QR einer Sitzung mit
    eigenem Zugang hinein, und ihr Stand haengt am Konto statt an einem Gastnamen.

    Gibt es die Klasse schon, kommen die Konten dazu."""
    klasse = body.klasse.strip()
    if not _KLASSEN_CODE.match(klasse):
        raise HTTPException(422, "Klassenkürzel: nur Buchstaben und Ziffern, höchstens 8 Zeichen (z. B. 5b).")
    if not 1 <= body.anzahl <= MAX_KLASSEN_KONTEN:
        raise HTTPException(422, f"Anzahl zwischen 1 und {MAX_KLASSEN_KONTEN}.")

    ak_code = _derive_ak_code(klasse)
    cls = _resolve_class(db, klasse, ak_code)
    created = cls is None
    if cls is None:
        cls = Class(code=klasse, display_name=f"Klasse {klasse}", ak_code=ak_code)
        db.add(cls)
        db.flush()

    taken = _vergebene_namen(db)
    prefix = _konto_praefix(cls.code, cls.ak_code or ak_code)

    neue: list[tuple[Student, str]] = []
    for _ in range(body.anzahl):
        username = _konto_kuerzel(prefix, taken)
        taken.add(username.lower())
        s = Student(
            nachname="", vorname=username, klasse=cls.code, class_id=cls.id,
            jahrgang=_extract_jahrgang(cls.code), ak_code=ak_code, username=username,
        )
        plain = _new_student_password(s)
        db.add(s)
        neue.append((s, plain))
    db.flush()
    neue.sort(key=lambda p: p[0].username)
    rows = [ClassAccountRow(id=s.id, username=s.username, password=pw) for s, pw in neue]
    db.commit()
    audit("students.class_accounts.create", user, target=cls.code,
          detail=f"{len(rows)} Zugänge{' (neue Klasse)' if created else ''}", request=request, db=db)
    return ClassAccountsOut(klasse=cls.code, class_id=cls.id, class_created=created, rows=rows)


class DeleteAllIn(BaseModel):
    # Muss genau »LÖSCHEN« lauten — eine Absicherung gegen versehentliche Aufrufe.
    confirm: str


@router.post("/delete-all")
def delete_all_students(
    body: DeleteAllIn,
    request: Request = None,  # noqa: RUF013 — nur fuer die IP im Protokoll
    db: Session = Depends(get_db),
    admin: Teacher = Depends(require_admin),
):
    """Admin: alle Schuelerkonten samt allem, was daran haengt, endgueltig loeschen.

    Die Fremdschluessel auf students.id loeschen mit oder setzen auf NULL (wie
    beim Einzelloeschen). Klassen, Lehrkraefte und Hauspunkte bleiben stehen.
    Nur fuer Admins, nicht fuer das delegierbare Recht »Schülerdaten«."""
    if body.confirm.strip() != "LÖSCHEN":
        raise HTTPException(422, "Zur Bestätigung »LÖSCHEN« eingeben.")
    deleted = 0
    for s in db.query(Student).all():
        db.delete(s)
        deleted += 1
    db.commit()
    audit("students.delete_all", admin, target="alle Klassen",
          detail=f"{deleted} Schülerkonten", request=request, db=db)
    return {"deleted": deleted}


@router.post("/{student_id}/reset-password", response_model=StudentCredentialRow)
def reset_student_password(
    student_id: int,
    request: Request = None,  # noqa: RUF013 — nur fuer die IP im Protokoll
    db: Session = Depends(get_db),
    user: Teacher = Depends(get_current_teacher),
):
    """Ein frisches Zufallspasswort (und, falls noetig, einen Benutzernamen).

    Gibt das Klarpasswort zurueck, faellt also unter dieselbe Regel wie der
    Export: Admin, oder die Klassenleitung dieses Kindes."""
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    _assert_credential_scope(db, user, student.klasse)
    if not student.username:
        student.username = _konto_kuerzel(
            _konto_praefix(student.klasse, student.ak_code), _vergebene_namen(db))
    plain = _new_student_password(student)
    db.commit()
    db.refresh(student)
    audit("students.password.reset", user, target=student.klasse,
          detail=f"1 Konto (#{student.id})", request=request, db=db)
    return StudentCredentialRow(
        id=student.id, nachname=student.nachname, vorname=student.vorname,
        klasse=student.klasse, username=student.username, password=plain,
    )


class StudentProfileUpdate(BaseModel):
    alias: str | None = None
    nta: list[int] = []


@router.patch("/{student_id}/profile", response_model=StudentOut)
def update_student_profile(
    student_id: int,
    body: StudentProfileUpdate,
    db: Session = Depends(get_db),
    teacher=Depends(get_current_teacher),
):
    """Set a student's Sitzplan alias and Nachteilsausgleich flags. Allowed for the
    student's Klassenlehrer or an admin."""
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    if student.class_id is None and teacher.role != "admin":
        raise HTTPException(403, "Schüler ohne Klasse — nur Admins")
    if student.class_id is not None:
        assert_class_editor(teacher, student.class_id)

    alias = (body.alias or "").strip()
    student.alias = alias or None
    student.nta = sorted({n for n in body.nta if 1 <= n <= 5})
    db.commit()
    db.refresh(student)
    return student_out(student, NameScope(db, teacher))


class UsernameUpdate(BaseModel):
    username: str


@router.patch("/{student_id}/username", response_model=StudentOut)
def set_student_username(
    student_id: int,
    body: UsernameUpdate,
    db: Session = Depends(get_db),
    admin: Teacher = Depends(require_admin_feature("students")),
):
    """Admin: change a student's login username (must stay unique)."""
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    username = body.username.strip()
    if not username:
        raise HTTPException(422, "Benutzername darf nicht leer sein")
    clash = db.query(Student).filter(
        Student.username == username, Student.id != student_id
    ).first()
    if clash:
        raise HTTPException(409, "Benutzername bereits vergeben")
    student.username = username
    db.commit()
    db.refresh(student)
    return student_out(student, NameScope(db, admin))


@router.delete("/{student_id}", status_code=204)
def delete_student(
    student_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin_feature("students")),
):
    """Admin: permanently delete a student. All references cascade or null out
    (see the ondelete rules on students.id FKs)."""
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    db.delete(student)
    db.commit()


@router.post("/generate-credentials", response_model=StudentCredsResult)
def generate_credentials(
    request: Request = None,  # noqa: RUF013 — nur fuer die IP im Protokoll
    db: Session = Depends(get_db),
    user: Teacher = Depends(require_admin_feature("students")),
):
    """Issue login credentials for all active students that lack them, and
    return only those. The right »students« can be delegated and does not cover
    existing plaintext passwords (see _assert_credential_scope).

    Login passwords are stored bcrypt-hashed (for verification) and
    Fernet-encrypted (for re-display); see api/pw_crypto.py."""
    students = db.query(Student).filter(Student.active == True).order_by(
        Student.klasse, Student.vorname, Student.nachname
    ).all()

    taken = _vergebene_namen(db)
    result: list[StudentCredentialRow] = []

    for student in students:
        neuer_name = not student.username
        if neuer_name:
            student.username = _konto_kuerzel(_konto_praefix(student.klasse, student.ak_code), taken)
            taken.add(student.username.lower())

        # (Re)issue when there is no hash, or the seed-derived plaintext no
        # longer matches the hash (drift from an older generator). A row with a
        # hash but no seed is externally or self set — keep it.
        if not student.password_hash:
            needs_password = True
        elif student.password_seed:
            needs_password = not verify_password(
                generate_password(student.password_seed), student.password_hash)
        else:
            needs_password = False

        if needs_password:
            plain_pw = _new_student_password(student)
        else:
            plain_pw = _display_password(student)
            if not student.password_enc and plain_pw:
                student.password_enc = _pw_encrypt(plain_pw)  # backfill legacy rows
            if not neuer_name:
                continue

        result.append(StudentCredentialRow(
            id=student.id,
            nachname=student.nachname,
            vorname=student.vorname,
            klasse=student.klasse,
            username=student.username or "",
            password=plain_pw,
        ))

    db.commit()
    audit("students.credentials.generate", user, target="alle Klassen",
          detail=f"{len(result)} Zugänge", request=request, db=db)
    return {"rows": result, "errors": []}


# ---------------------------------------------------------------------------
# Wer Zugangsdaten (also Klarpasswoerter) ausgeben darf
# ---------------------------------------------------------------------------

def _assert_credential_scope(db: Session, user, klasse: str | None) -> str | None:
    """Prueft die Ausgabe von Klarpasswoertern und liefert die erzwungene Klasse.

    Zwei Wege hinein, mehr nicht:

      * **Admin** — die ganze Schule, mit oder ohne Klassenfilter.
      * **Klassenleitung** — genau die eigene Klasse, und ``klasse`` muss
        gesetzt sein und dazu passen. Ein Klassenfilter ist hier keine Bequem-
        lichkeit, sondern die Grenze.

    Das delegierbare Recht »Schülerdaten« reicht ausdruecklich *nicht*: es
    traegt Import, Anlegen und Umbenennen, aber nicht den Griff auf die
    Klarpasswoerter der ganzen Schule.
    """
    if isinstance(user, Teacher) and user.role == "admin":
        return klasse
    cls = db.get(Class, user.klasse_id) if isinstance(user, Teacher) and user.klasse_id else None
    if cls is None:
        raise HTTPException(403, "Zugangsdaten gibt es nur für die eigene Klasse — oder als Admin.")
    if klasse and klasse != cls.code:
        raise HTTPException(403, f"Du bist Klassenleitung von {cls.code}, nicht von {klasse}.")
    # Zwei-Faktor ist der Preis fuer den Griff auf Klarpasswoerter. Nicht bei
    # jedem Abruf ein Code — die Liste wandert ohnehin auf Papier in die Klasse
    # —, aber das Konto muss den zweiten Faktor eingerichtet haben.
    if not has_totp(user):
        raise HTTPException(
            403,
            "Zugangsdaten der Klasse gibt es nur mit Zwei-Faktor. "
            "Einzurichten unter »Konto → Zwei-Faktor«.",
        )
    return cls.code


@router.get("/credentials/download")
def download_credentials(
    klasse: str | None = None,
    request: Request = None,  # noqa: RUF013 — nur fuer die IP im Protokoll
    db: Session = Depends(get_db),
    user: Teacher = Depends(get_current_teacher),
):
    """Zugangsdaten als CSV — Klarpasswoerter. Siehe _assert_credential_scope."""
    klasse = _assert_credential_scope(db, user, klasse)
    q = db.query(Student).filter(
        Student.active == True, Student.username.isnot(None)
    )
    if klasse:
        q = q.filter(Student.klasse == klasse)
    students = q.order_by(Student.klasse, Student.nachname).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Klasse", "Nachname", "Vorname", "Benutzername", "Passwort"])
    for s in students:
        writer.writerow([s.klasse, s.nachname, s.vorname, s.username or "", _display_password(s)])

    output.seek(0)
    audit("students.credentials.download", user, target=klasse or "alle Klassen",
          detail=f"{len(students)} Zugänge", request=request, db=db)
    name = f"zugangsdaten_{klasse}.csv" if klasse else "zugangsdaten.csv"
    return StreamingResponse(
        iter([output.getvalue().encode("utf-8-sig")]),  # utf-8-sig for Excel
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
