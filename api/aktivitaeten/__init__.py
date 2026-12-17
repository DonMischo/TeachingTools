"""Aktivitäten als Pakete: ein Ordner, ein Manifest, eigene Tabellen.

Eine Aktivität mit eigenen Tabellen liegt hier als Paket ``api/aktivitaeten/<slug>/``
(Bindestriche im Slug werden zu Unterstrichen) und hat ein Manifest
``frontend/src/module/<slug>/modul.json``. Das Paket bringt mit:

  * ``modelle.py``: SQLAlchemy-Modelle auf ``api.database.Base``. Alle Tabellen
    dieser Modelle gehören der Aktivität.
  * ``router``: ein ``APIRouter``, den ``binde_ein`` einhängt.
  * ``REF_MODELL`` (optional): der Inhalt, auf den ``ToolSession.ref_id`` zeigt
    (ein Satz, eine Zeitleiste …); dann trägt die Sitzungsliste seinen Titel.

Mehr braucht es nicht: kein Eintrag in ``models.py``, ``main.py`` oder
``tool_sessions.py``. Die Tabellen entstehen beim Start (``create_all``), weil das
Paket vorher importiert wurde.

**Entfernen** (Admin → Module → »Entfernen«, ``routers/aktivitaeten_admin.py``)
löscht die Tabellen samt Daten und merkt sich den Slug in ``modul_entfernt``.
Solange der Eintrag steht, lädt dieser Lader das Paket nicht, auch wenn der Ordner
noch da ist. Den Ordner löscht man danach von Hand; ein fehlender Ordner allein
löscht nie etwas (ein falsch eingebundenes Laufwerk soll keine Daten vernichten).
Wieder einrichten: Eintrag löschen (Admin) und die API neu starten.
"""
import importlib
import logging
from dataclasses import dataclass, field
from pathlib import Path

from fastapi import APIRouter, FastAPI
from sqlalchemy import inspect, text

from ..database import Base, engine
from ..module import MODULE

log = logging.getLogger(__name__)

ORDNER = Path(__file__).resolve().parent


@dataclass
class Aktivitaet:
    slug: str
    paket: str
    router: APIRouter | None = None
    ref_modell: type | None = None
    tabellen: list[str] = field(default_factory=list)


#: geladene Aktivitäten nach Slug
AKTIVITAETEN: dict[str, Aktivitaet] = {}
#: Slug → Inhaltsmodell, auf das ToolSession.ref_id zeigt (siehe routers/tool_sessions.py)
REF_MODELLE: dict[str, type] = {}


def entfernte_slugs() -> set[str]:
    """Slugs, die ein Admin entfernt hat. Ohne Tabelle oder bei einem Fehler: keine."""
    try:
        if not inspect(engine).has_table("modul_entfernt"):
            return set()
        with engine.connect() as c:
            return {zeile[0] for zeile in c.execute(text("SELECT slug FROM modul_entfernt"))}
    except Exception:
        log.warning("modul_entfernt ließ sich nicht lesen; alle Aktivitäten werden geladen", exc_info=True)
        return set()


def _tabellen_von(paket_name: str) -> list[str]:
    """Tabellen aller Modelle, die in diesem Paket definiert sind."""
    return sorted(
        m.local_table.name for m in Base.registry.mappers
        if m.class_.__module__ == paket_name or m.class_.__module__.startswith(paket_name + ".")
    )


def slug_von(ordner: str) -> str:
    return ordner.replace("_", "-")


def lade() -> None:
    """Alle Pakete unter api/aktivitaeten importieren, außer entfernten."""
    entfernt = entfernte_slugs()
    for ordner in sorted(p for p in ORDNER.iterdir() if (p / "__init__.py").exists()):
        slug = slug_von(ordner.name)
        if slug not in MODULE:
            raise RuntimeError(
                f"api/aktivitaeten/{ordner.name}: kein Manifest frontend/src/module/{slug}/modul.json "
                "(fehlt die Einbindung in docker-compose.yml?)"
            )
        if slug in entfernt:
            log.info("Aktivität %s ist entfernt und wird nicht geladen", slug)
            continue
        name = f"{__name__}.{ordner.name}"
        paket = importlib.import_module(name)
        a = Aktivitaet(slug=slug, paket=name, router=getattr(paket, "router", None),
                       ref_modell=getattr(paket, "REF_MODELL", None), tabellen=_tabellen_von(name))
        AKTIVITAETEN[slug] = a
        if a.ref_modell is not None:
            REF_MODELLE[slug] = a.ref_modell


def binde_ein(app: FastAPI) -> None:
    for a in AKTIVITAETEN.values():
        if a.router is not None:
            app.include_router(a.router)


lade()
