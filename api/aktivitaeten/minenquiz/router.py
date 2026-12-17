"""Minen-Quiz: Bibliothek der Fragensätze und Satz für die Sitzung (gemeinsamer Satz-Router).

Die Fragen sind für Lernende lesbar (das Spiel prüft im Browser): für Klassenarbeiten ungeeignet.
"""
from ..satz_router import SatzIn, baue_satz_router
from .modelle import MinenquizSatz
from .satz import SatzFehler, pruefe_fach, pruefe_inhalt, pruefe_titel


def _pruefe(body: SatzIn) -> tuple[str, str, dict]:
    return pruefe_titel(body.titel), pruefe_fach(body.fach), pruefe_inhalt(body.inhalt)


router = baue_satz_router(
    slug="minenquiz",
    modell=MinenquizSatz,
    pruefe=_pruefe,
    fehler=SatzFehler,
    spielsatz=lambda s: {"id": s.id, "titel": s.titel, "fach": s.fach, "fragen": (s.inhalt or {}).get("fragen", [])},
    kurz_extra=lambda inhalt: {"fragen": len(inhalt.get("fragen", []))},
    sitzung_text="Das ist keine Minen-Quiz-Sitzung.",
    fehlt_text="Der Fragensatz zu dieser Sitzung fehlt",
)
