"""Aktivität »Minen-Quiz«: Bibliothek der Fragensätze und Satz zur Sitzung.

Paket-Vertrag (api/aktivitaeten/__init__.py). Feldgröße und Startform
(Minenfeld/Textquiz) wählt die Lehrkraft je Sitzung (ToolSession.settings),
die Fragen liegen im Satz. Ältere Sitzungen ohne Satz tragen ihre Fragen
noch in den Einstellungen; das Spiel liest sie dort weiter.
"""
from .modelle import MinenquizSatz
from .router import router

REF_MODELL = MinenquizSatz

__all__ = ["MinenquizSatz", "REF_MODELL", "router"]
