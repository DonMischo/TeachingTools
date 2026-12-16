"""
Canonical catalog of student/teacher-facing tools for the availability system.

This is the single source of truth for:
  - which tools appear on /aktivitaeten, /simulationen and /tools,
  - which capabilities (use/host/create/upload) each tool actually has, and
  - the default allow/deny per audience (teacher | student) when no admin or
    class-teacher override exists.

Availability overrides (see models.ToolAvailability) supersede these defaults.
Keeping defaults here preserves today's behaviour out of the box: e.g. students
may use activities but not host them, and the teacher-only Tools surface stays
teacher-only until an admin opens something up.

The admin grid, the resolved `/availability/me` map and the enforcement guards
all read from this list. A tool with a join session is a module: its manifest
(frontend/src/module/<slug>/modul.json) is the entry; see api/module.py.
"""
from dataclasses import dataclass, field

from .module import MODULE

# The four capability kinds. Not every tool has every one; a tool lists only the
# capabilities it really exposes.
CAPABILITIES = ("use", "host", "create", "upload")

CAPABILITY_LABELS = {
    "use": "Öffnen/Beitreten",
    "host": "Hosten",
    "create": "Erstellen",
    "upload": "Hochladen",
}


@dataclass(frozen=True)
class CatalogTool:
    slug: str
    label: str
    icon: str
    surface: str  # "aktivitaeten" | "simulationen" | "tools"
    # capability -> {"teacher": default_allowed, "student": default_allowed}
    capabilities: dict[str, dict[str, bool]] = field(default_factory=dict)


def _cap(teacher: bool, student: bool) -> dict[str, bool]:
    return {"teacher": teacher, "student": student}


# ── the catalog ────────────────────────────────────────────────────────────────
# Defaults mirror current behaviour: activities are student-usable, hosting stays
# teacher-only, and the Tools surface is teacher-only across the board.

def _aus_modul(m: dict) -> CatalogTool:
    return CatalogTool(m["slug"], f"{m['icon']} {m['titel']}", m["icon"], m["bereich"], m["rechte"])


# Werkzeuge ohne Modul (eigene Tabellen bzw. ohne Beitritts-Sitzung). Alles mit
# Sitzung steht in seiner frontend/src/module/<slug>/modul.json und kommt unten dazu.
# Tools: Vorgabe nur für Lehrkräfte.
_EIGENE: list[CatalogTool] = [
    # Caputh & TaskCrawler author via file upload (no separate builder endpoint),
    # so their authoring capability is "upload", not "create".
    CatalogTool("caputh", "🎲 Caputh", "🎲", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, True),
    }),
    # Wissenswand: Caputh als Wand aus Kategorien × Werten (api/wissenswand.py).
    # Läuft über die Caputh-Endpunkte; sperrt man Caputh, ist auch die Wand gesperrt.
    CatalogTool("wissenswand", "🧱 Wissenswand", "🧱", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, False),
    }),
    CatalogTool("bingo", "🎰 Bingo", "🎰", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "create": _cap(True, True),
    }),
    CatalogTool("exitgame", "🗝️ TaskCrawler", "🗝️", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, True),
    }),
    CatalogTool("lueckentext", "🧩 Lückentext", "🧩", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "create": _cap(True, True),
        "upload": _cap(True, True),
    }),
    # Karteikarten-Builder: Werkzeug ohne Sitzung, alles im Browser (JSON, PDF, Word).
    CatalogTool("karteikarten", "🗂️ Karteikarten-Builder", "🗂️", "aktivitaeten", {
        "use": _cap(True, True),
    }),
    CatalogTool("schreibraum", "📝 Schreibraum", "📝", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    # Barometer / Exit Ticket / Auktion: a session is the artifact — creating it
    # is the host act, so a single "host" capability covers authoring+hosting.
    CatalogTool("barometer", "🧭 Umfrage", "🧭", "tools", {
        "use": _cap(True, False),
        "host": _cap(True, False),
    }),
    CatalogTool("exit-ticket", "🎫 Exit Ticket", "🎫", "tools", {
        "use": _cap(True, False),
        "host": _cap(True, False),
    }),
    CatalogTool("auktion", "🏷️ Auktion", "🏷️", "tools", {
        "use": _cap(True, False),
        "host": _cap(True, False),
    }),
    CatalogTool("classroom", "🖥️ Tafelorganizer", "🖥️", "tools", {
        "use": _cap(True, False),
    }),
    CatalogTool("stundenplaner", "📋 Stundenplaner", "📋", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    CatalogTool("wettkampf", "🏆 Wettkämpfe", "🏆", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    CatalogTool("sportfest", "🏃 Sportfest", "🏃", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    # Nachschlagewerk (nur lesen): Methoden aus Didaktik, Pädagogik, Psychologie.
    CatalogTool("kompendium", "📚 Methoden-Kompendium", "📚", "tools", {
        "use": _cap(True, False),
    }),
    # »Was kann TT?«: die Feature-Liste zum Durchsuchen (nur lesen).
    CatalogTool("ueberblick", "🧾 Was kann TT?", "🧾", "tools", {
        "use": _cap(True, False),
    }),
    # Curriculum-Abgleich der Fachschaft (nur Lehrkräfte).
    CatalogTool("curriculum", "🧭 Curriculinator", "🧭", "tools", {
        "use": _cap(True, False),
    }),
    # Fragmente: students may USE boards shared with their class (default on);
    # creating a collection is teacher-only. Per-collection access is further
    # governed by the collection's own ACL grants.
    CatalogTool("fragmente", "🗂️ Fragmente", "🗂️", "tools", {
        "use": _cap(True, True),
        "create": _cap(True, False),
    }),
    CatalogTool("snap", "🧱 Snap!", "🧱", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
]

CATALOG: list[CatalogTool] = _EIGENE + [_aus_modul(m) for m in MODULE.values()]

BY_SLUG: dict[str, CatalogTool] = {t.slug: t for t in CATALOG}


def default_allowed(slug: str, capability: str, audience: str) -> bool:
    """Catalog default for a (tool, capability, audience) with no override.

    Returns False if the tool doesn't exist or doesn't expose the capability.
    """
    tool = BY_SLUG.get(slug)
    if not tool or capability not in tool.capabilities:
        return False
    return tool.capabilities[capability].get(audience, False)
