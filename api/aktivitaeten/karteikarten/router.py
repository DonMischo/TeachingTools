"""Karteikarten-Builder: Bibliothek der Lehrkräfte und Satz für die Sitzung.

Alles Wesentliche steckt im gemeinsamen Satz-Router (``..satz_router``); hier stehen
nur die Prüfung und die Form des Spielsatzes. Karten enthalten keine Lösungen,
die man verstecken müsste.
"""
from ..satz_router import SatzIn, baue_satz_router
from .modelle import KarteikartenSatz
from .satz import SatzFehler, pruefe_fach, pruefe_inhalt, pruefe_titel


def _pruefe(body: SatzIn) -> tuple[str, str, dict]:
    return pruefe_titel(body.titel), pruefe_fach(body.fach), pruefe_inhalt(body.inhalt)


router = baue_satz_router(
    slug="karteikarten",
    modell=KarteikartenSatz,
    pruefe=_pruefe,
    fehler=SatzFehler,
    spielsatz=lambda s: {"id": s.id, "titel": s.titel, "fach": s.fach, "karten": (s.inhalt or {}).get("karten", [])},
    kurz_extra=lambda inhalt: {"karten": len(inhalt.get("karten", []))},
    sitzung_text="Das ist keine Karteikarten-Sitzung.",
    fehlt_text="Der Kartensatz zu dieser Sitzung fehlt",
)
