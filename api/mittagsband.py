"""
The current week's Mittagsband plan, fetched from the Werkstatttool.

The Werkstatttool serves it at `GET <base>/api/mittagsband/api/plan` to whoever
sends one of its API keys in `X-API-Key`. Base address and key live in
`SchoolSettings` (the key encrypted); the key never leaves the server.
"""
import logging
import time
from datetime import date

import httpx
from sqlalchemy.orm import Session

from . import pw_crypto
from .models import SchoolSettings
from .schemas import SlideshowMittagsbandOut

PLAN_PATH = "/api/mittagsband/api/plan"
# Short, so that a cancelled offer reaches the screen within a few minutes
TTL_SECONDS = 5 * 60
RETRY_SECONDS = 60  # after a failed fetch, don't block every poll on a timeout
# "value": (source, fetched_at, plan) of the last good fetch; "failed": (source, monotonic time)
_CACHE: dict = {}

log = logging.getLogger(__name__)


class MittagsbandError(Exception):
    """Why the plan could not be fetched, worded for the admin."""


def base_url(value: str) -> str:
    """What was typed, reduced to the base address. The Werkstatttool shows the
    full endpoint next to its keys, so pasting that works too."""
    return value.strip().rstrip("/").removesuffix(PLAN_PATH).rstrip("/")


def connection(db: Session) -> tuple[str, str]:
    """(base address, API key); two empty strings while not set up."""
    row = db.get(SchoolSettings, 1)
    if row is None or not row.werkstatt_url:
        return "", ""
    key = pw_crypto.decrypt(row.werkstatt_api_key_enc or "")
    return (row.werkstatt_url, key) if key else ("", "")


def _load(url: str, key: str, year: int, week: int) -> dict:
    # No redirects: httpx would carry X-API-Key along to whatever host they name
    resp = httpx.get(url + PLAN_PATH, params={"year": year, "week": week},
                     headers={"X-API-Key": key}, timeout=5)
    resp.raise_for_status()
    return resp.json()


def fetch(url: str, key: str, today: date) -> SlideshowMittagsbandOut:
    """The plan of `today`'s ISO week, uncached. Raises MittagsbandError."""
    year, week, _ = today.isocalendar()
    try:
        plan = SlideshowMittagsbandOut.model_validate(_load(url, key, year, week))
    except httpx.HTTPStatusError as exc:
        code = exc.response.status_code
        if code == 401:
            raise MittagsbandError("Der API-Schlüssel wird abgelehnt.") from exc
        raise MittagsbandError(f"Das Werkstatttool antwortet mit Fehler {code}.") from exc
    except (httpx.HTTPError, httpx.InvalidURL) as exc:
        raise MittagsbandError("Unter dieser Adresse ist vom Server aus nichts erreichbar.") from exc
    except Exception as exc:  # not JSON, or not shaped like a plan
        raise MittagsbandError(
            "Die Antwort ist kein Mittagsband-Plan – stimmt die Adresse?") from exc
    # Closed groups have fixed members; like the Werkstatttool's PDF export,
    # the public plan leaves them out.
    for day in plan.days:
        for slot in day.slots:
            slot.angebote = [a for a in slot.angebote if not a.closed]
    return plan


def current_plan(db: Session, today: date) -> SlideshowMittagsbandOut | None:
    """Cached plan of the current week. On an outage the last good plan of the
    same week is kept; None if there is none or nothing is set up."""
    url, key = connection(db)
    if not url:
        return None
    now = time.monotonic()
    source = (url, key, today.isocalendar()[:2])
    cached = _CACHE.get("value")
    stale = cached[2] if cached and cached[0] == source else None
    if stale and now - cached[1] < TTL_SECONDS:
        return stale
    failed = _CACHE.get("failed")
    if failed and failed[0] == source and now - failed[1] < RETRY_SECONDS:
        return stale
    try:
        plan = fetch(url, key, today)
    except MittagsbandError as exc:
        log.warning("Mittagsband nicht abrufbar: %s", exc)
        _CACHE["failed"] = (source, now)
        return stale
    _CACHE["value"] = (source, now, plan)
    _CACHE.pop("failed", None)
    return plan


def clear_cache() -> None:
    _CACHE.clear()
