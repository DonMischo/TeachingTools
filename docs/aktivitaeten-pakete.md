# Aktivitäten als Pakete (Bibliothek → Sitzung → Host-Seite)

Aktivitäten mit eigenen Daten (Sätze von Fragen, Karten, Vorlagen) folgen alle demselben Ablauf, dem des TaskCrawlers:

1. **Satz wählen**: Bibliothek der Lehrkraft (eigene und geteilte Sätze als Kartenraster)
2. **Sitzung anlegen**: auf der Satzseite je Klasse bzw. Kurs, mit eigenem Code und QR
3. **Starten**: Host-Seite mit Code, QR, Gastzugang und der Ansicht der Aktivität

Gemacht sind so: Karteikarten, Knall-Duell, Minen-Quiz, Zettelbombe. Der TaskCrawler hat eigene Sitzungstabellen und bleibt das Vorbild.

## Backend: ein Ordner, eine Tabelle

```
api/aktivitaeten/<slug>/        (Ordnername: Bindestrich → Unterstrich)
  __init__.py   exportiert router und REF_MODELL
  modelle.py    die Tabellen der Aktivität (SQLAlchemy, Base aus ...database)
  router.py     meist baue_satz_router(...) aus ..satz_router
  satz.py       Prüfung des Inhalts (wirft SatzFehler mit Liste .fehler)
```

`api/aktivitaeten/__init__.py` lädt jeden Ordner mit `__init__.py` beim Import, hängt die Router ein (`binde_ein`) und füllt `REF_MODELLE` (worauf `ToolSession.ref_id` zeigt). Das Manifest `frontend/src/module/<slug>/modul.json` muss es geben; ohne Manifest bricht das Laden ab. Tabellen entstehen beim Start (`create_all`), Neues braucht also einen Neustart der API.

**`baue_satz_router`** (`api/aktivitaeten/satz_router.py`) liefert `GET/POST /api/<slug>`, `GET/PUT/DELETE /api/<slug>/{id}` und `GET /api/<slug>/{code}/satz` (Satz der Sitzung für Lernende und Gäste, 403 wenn geschlossen). Das Modell braucht `id, titel, fach, inhalt (JSON), geteilt, created_by, aktualisiert_am` und `autor`. Die Aktivität liefert die Prüfung und die Form des Spielsatzes (`spielsatz`). Aktivitäten mit anderer Form (Knall-Duell: `/fragen`, `daten`) bauen ihren Router selbst und bleiben im selben Paket.

`/{code}/satz` kommt vor `/{id}` in den Routen, damit ein Code nie als Id gelesen wird. Ein Router mit festen Pfaden (`/template`, Live-Raum) wird **vor** den Satz-Router eingehängt (siehe `zettelbombe/router.py`).

### Sitzungen

`POST /api/tool-sessions` verlangt für Werkzeuge in `REF_TOOLS` (= Kern + `REF_MODELLE`) eine `ref_id`. Wo es ältere Sitzungen ohne Satz gibt, steht der Slug in `OHNE_INHALT_MOEGLICH` (`api/routers/tool_sessions.py`): Knall-Duell, Minen-Quiz, Zettelbombe. Minen-Quiz liest dann die Fragen weiter aus `settings.fragen`.

Optionen je Sitzung (Feldgröße, Startform) stehen in `ToolSession.settings`, nicht im Satz.

### Entfernen

Admin → Module zeigt bei jeder Aktivität mit Paket die Tabellen mit Zeilenzahl und die Knöpfe »Entfernen …« (Name eintippen) und »Wieder einrichten« (`api/routers/aktivitaeten_admin.py`).

- **Entfernen** löscht die Sitzungen und Stände der Aktivität, sperrt sie in der Verfügbarkeit, vermerkt den Slug in `modul_entfernt` und löscht die Tabellen. Beim nächsten Start überspringt der Lader das Paket (kein Router, keine Tabelle).
- **Wieder einrichten** nimmt Vermerk und Sperre zurück; beim nächsten Start entstehen die Tabellen leer.
- Fehlt nur der Ordner, löscht nichts: Daten gehen nur durch »Entfernen«. Den Ordner selbst löscht man von Hand.

## Frontend: die Bausteine

| Baustein | Aufgabe |
|---|---|
| `components/aktivitaet/SatzBibliothek.tsx` | Kartenraster der Sätze (Zeilen und Pfade kommen vom Aufrufer) |
| `components/aktivitaet/SatzSitzungen.tsx` | »Sitzungen zu diesem Satz«: Neue Sitzung führt auf die Host-Seite |
| `components/sitzung/SitzungKopf.tsx` / `ToolSessionBar` | Kopf der Host-Seite: Code, QR, Gäste, Schließen, Dashboard |
| `ToolSessionList` mit `hostPfad` | Liste der Sitzungen, »Öffnen« zur Host-Seite |

Seiten je Aktivität: Bibliothek (`/…/<slug>`), Satzseite (`/…/<slug>/<id>`, `/neu`), Host (`/…/<slug>/host/<code>`). Lernende kommen über `/play/simulation/<code>`; Aktivitäten mit eigener Spielansicht tragen sich in `app/play/simulation/[code]/sonderfaelle.tsx` ein.

## Neue Aktivität mit Bibliothek

1. Ordner `api/aktivitaeten/<slug>/` anlegen (siehe oben), Manifest schreiben, `node scripts/module-index.mjs`.
2. Backend-Tests nach dem Muster von `api/tests/test_minenquiz.py` (Prüfung, Bibliothek, Sitzung, Gast mit Token, geschlossen, gelöscht).
3. Frontend: Bibliothek, Satzseite, Host-Seite aus den Bausteinen; Spielansicht für Lernende.
4. README und `features.yml` mitpflegen.
