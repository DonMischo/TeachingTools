"""Aktivität »Zettelbombe«: Bibliothek der Vorlagen (eigene Tabelle) und Live-Raum.

Paket-Vertrag (api/aktivitaeten/__init__.py). Spielregeln: ``api/zettelbombe_spiel.py``,
Prüfung der Vorlage: ``api/zettelbombe_satz.py``.
"""
from .modelle import ZettelbombeSatz
from .router import router

REF_MODELL = ZettelbombeSatz

__all__ = ["REF_MODELL", "ZettelbombeSatz", "router"]
