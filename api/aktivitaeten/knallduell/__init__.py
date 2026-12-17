"""Aktivität »Knall-Duell«: Fragensätze (eigene Tabelle) und der Live-Raum.

Paket-Vertrag (api/aktivitaeten/__init__.py): ``router`` (Fragensätze und Live-Raum
unter /api/knallduell), ``REF_MODELL`` (worauf ToolSession.ref_id zeigt) und die
Tabelle in ``modelle.py``. Die Spielregeln liegen in ``api/knallduell_spiel.py``,
die Prüfung der Sätze in ``api/knallduell_fragen.py``.
"""
from .modelle import KnallduellFragensatz
from .router import router

REF_MODELL = KnallduellFragensatz

__all__ = ["KnallduellFragensatz", "REF_MODELL", "router"]
