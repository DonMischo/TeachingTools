"""Shared file-upload validation used by any router accepting user uploads
(Schreibraum files, Stundenplaner materials, ...)."""
import zipfile
from pathlib import Path

from fastapi import HTTPException
from starlette.staticfiles import StaticFiles

ALLOWED_MIMES = {
    # Images
    "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
    # Documents
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",  # docx
    "application/vnd.oasis.opendocument.text",  # odt
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",  # pptx
    "application/vnd.oasis.opendocument.presentation",  # odp
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",  # xlsx
    "application/vnd.oasis.opendocument.spreadsheet",  # ods
    # Text
    "text/plain", "text/csv", "text/markdown",
}
ALLOWED_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg",
    ".pdf", ".docx", ".odt", ".pptx", ".odp", ".xlsx", ".ods",
    ".txt", ".csv", ".md",
}
MAX_FILE_BYTES = 20 * 1024 * 1024  # 20 MB
MAX_ZIP_BYTES = 100 * 1024 * 1024  # 100 MB, ein Vorlagen-ZIP mit Bildern
MAX_ZIP_ENTPACKT = 200 * 1024 * 1024  # 200 MB, alle Dateien eines ZIPs zusammen

# Office formats worth attempting a PDF conversion for (see api/doc_convert.py)
CONVERTIBLE_EXTENSIONS = {".docx", ".odt", ".pptx", ".odp", ".xlsx", ".ods"}

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"}


class UploadFiles(StaticFiles):
    """Liefert hochgeladene Dateien aus, ohne dass sie als Seite der Anwendung
    laufen koennen: HTML oder SVG, direkt geoeffnet, darf keine Skripte starten.
    Als <img>, <video> oder Download aendert sich nichts. PDFs sind ausgenommen,
    Chrome zeigt sie mit »sandbox« nicht an (nach dem Namen entschieden, weil eine
    304-Antwort keinen content-type traegt)."""

    async def get_response(self, path, scope):
        antwort = await super().get_response(path, scope)
        antwort.headers["X-Content-Type-Options"] = "nosniff"
        if not path.lower().endswith(".pdf"):
            antwort.headers["Content-Security-Policy"] = (
                "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox")
        return antwort


def lies_upload(file, grenze: int | None = None) -> bytes:
    """Inhalt einer hochgeladenen Datei; 413, wenn sie groesser ist als die
    Grenze (ohne Angabe MAX_FILE_BYTES). Gelesen wird nie mehr als das."""
    grenze = grenze or MAX_FILE_BYTES
    daten = file.file.read(grenze + 1)
    if len(daten) > grenze:
        raise HTTPException(413, f"Die Datei ist größer als {grenze // 1024 // 1024} MB.")
    return daten


def zip_oeffnen(quelle) -> zipfile.ZipFile:
    """ZIP oeffnen; 413, wenn es entpackt zu gross waere."""
    zf = zipfile.ZipFile(quelle)
    if sum(i.file_size for i in zf.infolist()) > MAX_ZIP_ENTPACKT:
        raise HTTPException(413, f"Das ZIP ist entpackt größer als {MAX_ZIP_ENTPACKT // 1024 // 1024} MB.")
    return zf


def zip_dateien(zf: zipfile.ZipFile, ordner: str, endungen: set[str]) -> list[tuple[str, bytes]]:
    """(Dateiname, Inhalt) aller Dateien unter ``ordner`` mit erlaubter Endung;
    alles andere bleibt im ZIP."""
    return [(Path(n).name, zf.read(n)) for n in zf.namelist()
            if ordner in n and not n.endswith("/") and Path(n).suffix.lower() in endungen]


def read_image(file) -> tuple[str, bytes]:
    """(Endung, Inhalt) eines hochgeladenen Bildes; 400 bei anderem Dateityp, 413 über 20 MB."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in IMAGE_EXTENSIONS:
        raise HTTPException(400, f"Nur Bilder erlaubt ({', '.join(sorted(IMAGE_EXTENSIONS))}).")
    data = file.file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(413, "Das Bild ist größer als 20 MB.")
    return ext, data


def save_image(file, target_dir) -> str:
    """Ein hochgeladenes Bild in target_dir ablegen und den Dateinamen
    zurückgeben — für die Bild-Knöpfe der Vorlagen-Editoren (Caputh-Fragen,
    TaskCrawler-Folien). Gleichnamige Dateien werden nicht überschrieben,
    sondern bekommen ein -2, -3 … angehängt."""
    import re

    ext, data = read_image(file)
    stem = Path(file.filename).stem
    stem = re.sub(r"[^A-Za-z0-9_-]+", "_", stem).strip("_")[:60] or "bild"
    target = Path(target_dir)
    target.mkdir(parents=True, exist_ok=True)
    fname, n = f"{stem}{ext}", 2
    while (target / fname).exists():
        fname, n = f"{stem}-{n}{ext}", n + 1
    (target / fname).write_bytes(data)
    return fname
