"""Best-effort office-document -> PDF conversion via headless LibreOffice."""
import logging
import shutil
import subprocess
from pathlib import Path

from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

logger = logging.getLogger(__name__)

CONVERT_TIMEOUT_SECONDS = 30


def pdf_antwort(pdf_path: Path, filename: str) -> FileResponse:
    """Schickt ein PDF aus seinem eigenen temporaeren Ordner und raeumt den
    Ordner danach weg — darin stehen Namen von Kindern."""
    return FileResponse(pdf_path, media_type="application/pdf", filename=filename,
                        background=BackgroundTask(shutil.rmtree, pdf_path.parent, ignore_errors=True))


def convert_to_pdf(src_path: Path, out_dir: Path) -> Path | None:
    """Convert `src_path` (docx/odt/pptx/odp/xlsx/ods) to PDF in `out_dir`.
    Returns the resulting PDF path, or None if conversion failed/unavailable."""
    try:
        subprocess.run(
            ["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(out_dir), str(src_path)],
            capture_output=True, timeout=CONVERT_TIMEOUT_SECONDS, check=True,
        )
    except Exception as e:
        logger.warning("PDF conversion failed for %s: %s", src_path.name, e)
        return None

    pdf_path = out_dir / (src_path.stem + ".pdf")
    return pdf_path if pdf_path.exists() else None
