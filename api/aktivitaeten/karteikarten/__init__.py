"""Aktivität »Karteikarten-Builder«: Bibliothek der Kartensätze und Satz zur Sitzung.

Paket-Vertrag (api/aktivitaeten/__init__.py): ``router`` wird eingehängt,
``REF_MODELL`` ist der Inhalt, auf den ``ToolSession.ref_id`` zeigt, und alle
Tabellen der Modelle in ``modelle.py`` gehören zu dieser Aktivität.
"""
from .modelle import KarteikartenSatz
from .router import router

REF_MODELL = KarteikartenSatz

__all__ = ["KarteikartenSatz", "REF_MODELL", "router"]
