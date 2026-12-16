"""
Modul-Manifeste: je Werkzeug eine frontend/src/module/<slug>/modul.json.

Dieselbe Datei liest das Frontend (src/module/daten.gen.ts). Hier wird sie
einmal beim Start gelesen; nach einer Änderung an einem Manifest muss die API
neu starten (uvicorn --reload achtet nur auf *.py).

docker-compose bindet den Ordner schreibgeschützt nach
/workspace/frontend/src/module ein, ohne Docker liegt er ohnehin dort.
"""
import json
from pathlib import Path

MODUL_ORDNER = Path(__file__).resolve().parent.parent / "frontend" / "src" / "module"


def lade(ordner: Path = MODUL_ORDNER) -> dict[str, dict]:
    """Slug → Manifest, nach Platz in der Übersicht sortiert.

    Ein fehlender oder leerer Ordner ist ein Fehler: still gelesen, verschwänden
    alle Simulationen aus Freigaben, Sitzungen und TaskCrawler.
    """
    dateien = sorted(ordner.glob("*/modul.json"))
    if not dateien:
        raise RuntimeError(
            f"Keine Modul-Manifeste unter {ordner}. Im Container fehlt wohl die Einbindung "
            "aus docker-compose.yml (docker compose up -d api)."
        )
    module = []
    for datei in dateien:
        modul = json.loads(datei.read_text(encoding="utf-8"))
        if modul["slug"] != datei.parent.name:
            raise RuntimeError(f"{datei}: slug »{modul['slug']}« passt nicht zum Ordner")
        module.append(modul)
    module.sort(key=lambda m: (m.get("reihenfolge", 10_000), m["titel"].lower()))
    return {m["slug"]: m for m in module}


MODULE: dict[str, dict] = lade()
