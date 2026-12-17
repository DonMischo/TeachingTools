"""Zettelbombe: Bibliothek der Vorlagen (gemeinsamer Satz-Router) und Live-Raum (``live.py``).

Die Vorlage der Sitzung schickt das Gerät der Lehrkraft wie bisher mit ``satz`` in den
Live-Raum; der Raum selbst speichert nichts. Der Live-Router kommt zuerst, damit
``/template`` nicht als Satz-Id gelesen wird.
"""
from fastapi import APIRouter

from ...zettelbombe_satz import SatzFehler, pruefe_satz
from ..satz_router import SatzIn, baue_satz_router
from . import live
from .modelle import ZettelbombeSatz


def _pruefe(body: SatzIn) -> tuple[str, str, dict]:
    paare = body.inhalt.get("paare") if isinstance(body.inhalt, dict) else None
    satz = pruefe_satz({"version": 1, "titel": body.titel, "fach": body.fach, "paare": paare})
    return satz["titel"], satz.get("fach") or "", {"paare": satz["paare"]}


saetze = baue_satz_router(
    slug="zettelbombe",
    modell=ZettelbombeSatz,
    pruefe=_pruefe,
    fehler=SatzFehler,
    spielsatz=lambda s: {"id": s.id, "titel": s.titel, "fach": s.fach, "paare": (s.inhalt or {}).get("paare", [])},
    kurz_extra=lambda inhalt: {"paare": len(inhalt.get("paare", []))},
    sitzung_text="Das ist keine Zettelbomben-Sitzung.",
    fehlt_text="Die Vorlage zu dieser Sitzung fehlt",
)

router = APIRouter()
router.include_router(live.router)
router.include_router(saetze)
