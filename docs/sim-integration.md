# Eine Simulation einhängen: alle Stellen

Dieses Dokument sagt, **wo eine Simulation angemeldet werden muss** und **wie sie
gebaut ist**. Fehlt eine Stelle, läuft die Sim zwar, fehlt aber irgendwo
(QR-Knopf ins Leere, keine Karte im Fächerfilter, kein Wiki, keine
TaskCrawler-Station). Für das Aussehen gilt zusätzlich `docs/styleguide.md`.

Beispiel zum Nachschlagen: `dla` (Fraktales Wachstum) ist klein und an allen
Stellen eingetragen. `git grep -n '"dla"\|dla:'` zeigt jede Stelle.

## 1. Aufbau einer Simulation

```
frontend/src/app/simulationen/<slug>/page.tsx   Seite (dünn)
frontend/src/components/<slug>/<Haupt>.tsx      die Sim selbst (SimKopf + Reiter)
frontend/src/lib/<slug>/…                       reine Rechnung, getestet, ohne React
frontend/src/lib/<slug>/sitzung.ts              SitzungAnsicht fürs Dashboard
frontend/src/tests/<slug>*.test.ts(x)           vitest
```

- **Rechnung gehört in `lib/<slug>/`**, nicht in die Komponente. Dort wird sie
  mit vitest getestet.
- Die Seite ist nur ein Rahmen:
  ```tsx
  "use client";
  import Wachstum from "@/components/dla/Wachstum";
  import { ToolSessionBar } from "@/components/ToolSessionBar";
  import { RequireAccount } from "@/components/RequireAccount";
  import { dlaAnsicht } from "@/lib/dla/sitzung";

  const ANSICHT = dlaAnsicht();

  export default function DlaPage() {
    return (
      <RequireAccount icon="🪸" title="Fraktales Wachstum">
        <Wachstum action={<ToolSessionBar tool="dla" title="Fraktales Wachstum" ansicht={ANSICHT} />} />
      </RequireAccount>
    );
  }
  ```
- Die Hauptkomponente beginnt mit `<SimKopf titel action={action}>Beschreibung</SimKopf>`,
  darunter die Reiterleiste. Sie nimmt optional `vorgabe` an (für TaskCrawler,
  siehe 4.) und läuft auch ohne Seite (Play-Ansicht, Standalone, Station).
- Farben nur als Tailwind-Tokens (`bg-surface`, `text-muted`, `.card`,
  `.btn-primary` aus `src/styles/theme.css`), Seitenbreite über
  `max-w-[var(--seite-breite)]`.

## 2. Pflichtstellen (jede neue Sim)

| # | Datei | Eintrag | Wozu |
|---|---|---|---|
| 1 | `api/tool_catalog.py` | `CatalogTool("<slug>", "🪸 Name", "🪸", "simulationen", {"use": _cap(True, True)})` | Verfügbarkeit (Admin/Klassenleitung können sperren) |
| 2 | `api/routers/tool_sessions.py` | Slug in `SESSION_TOOLS` | Sitzung, Code, QR |
| 3 | `frontend/src/app/play/simulation/[code]/page.tsx` | Eintrag in der `TOOLS`-Map `{ title, icon, node }` | Spieleransicht nach Code/QR |
| 4 | `frontend/src/app/simulationen/page.tsx` | Karte `{ slug, href, icon, title, description, color }` | Übersicht |
| 5 | `frontend/src/app/simulationen/<slug>/page.tsx` | Seite mit `<ToolSessionBar tool="<slug>">` | Lehrkraft-/Schülerseite |
| 6 | `frontend/src/lib/faecher.ts` | `STANDARD_FAECHER["<slug>"] = [...]` | Fächerfilter (Admins überschreiben schulweit) |
| 7 | `frontend/src/lib/featureHelp.ts` | Schlüssel `<slug>`: `intro` + Abschnitte | Kurzhilfe, Lexi zeigt sie |
| 8 | `README.md` + `features.yml` | Eintrag unter »simulationen«, `id: <slug>` | Feature-Übersicht; die `id` verbindet das Wiki |

Wächter: `api/tests/test_tool_sessions.py::test_every_joinable_tool_can_open_a_session`
(1+2), `frontend/src/tests/faecher.test.tsx` (jede Karte hat Fächer).

## 3. Sitzung, Dashboard, Auswertung

Alle Werkzeuge teilen eine Schicht. **Nie eigene Fortschritts- oder
Übersichtstabellen bauen.** Details: `docs/styleguide.md` §3–§9.

- `ToolSessionBar` macht für jede Sim: Klassen-/Kurswahl, Code + QR, das ☰-Menü
  mit Dashboard, Auswertung (CSV/PDF/DOCX), Wiki und Ticket.
- Lernende melden ihren Stand: `useSimStand(slug, leer, aktuell)`
  (`hooks/useSimStand.ts`) oder direkt `useMeinStand(useSimZugang(), daten, aktuell)`
  → `PUT /api/sitzungen/{code}/stand` (≤ 16 kB, `log` höchstens 50 Einträge).
  Für Aufgaben/Spiele/Erkunden gibt es die fertige Form
  `useStandMelden` + `simAnsicht` (`lib/simStand.ts`).
- `lib/<slug>/sitzung.ts` beschreibt die `SitzungAnsicht` (`spalten`, optional
  `aufgaben`/`geschafft` für die Matrix, `rang`, `log`). Beispiel:
  `lib/dla/sitzung.ts`.
- Optional prüft der Server den Stand: `_pruefe_<slug>` in `PRUEFUNGEN`,
  `api/routers/sitzungen.py`.
- Einstellungen der Lehrkraft je Sitzung: `ToolSession.settings` (JSON),
  `PUT /api/tool-sessions/{code}/settings`, Frontend
  `api.toolSessions.einstellungen(code, obj)`.
- Gäste (ohne Konto) kommen über `/play` mit einem Code; der Hub gibt
  Name/Token weiter (`api/join_codes.py`, `lib/playIdentity.ts`). Eine Sim auf
  `ToolSession` braucht dafür nichts Eigenes.
- Live-Funktionen (alle sehen dasselbe): `useLiveSocket` im Frontend,
  `reject`/`receive_json`/`remove_student(ws)` aus `api/ws_manager.py` im Backend.
- Bestenlisten: eine Tabelle `bestenlisten`, Regeln in `api/bestenliste_regeln.py`,
  Anzeige `components/Bestenliste.tsx`.

## 4. TaskCrawler-Station (empfohlen)

Eine TaskCrawler-Aufgabe kann eine Sim als Hilfsmittel öffnen
(`task.sim = { tool, config }`). Drei Stellen, die zueinander passen müssen:

| Datei | Eintrag |
|---|---|
| `api/exitgame_katalog.py` | `WERKZEUGE["<slug>"] = {"name", "config": {...}, "hinweis"?}` — `config` beschreibt die erlaubten Vorgaben (`"reiter?": "a\|b"`; `?` = optional). Die KI-Vorlage liest das. |
| `frontend/src/components/exitgame/SimStation.tsx` | `SIM_STATIONEN.<slug> = { name, icon, Komponente: laden(() => import(...)) }` (lazy) |
| `frontend/src/lib/gebaeude/exitgame.ts` | `OBJEKT_FUER_SIM.<slug>` — welches Objekt im Haus/Verlies dafür steht (`tafel`, `mikroskop`, `computer`, `globus`, …) |

Die Sim entscheidet selbst, was sie mit `vorgabe` macht (fester Reiter,
feste Aufgabe, schreibgeschützte Felder). Wer `vorgabe` nicht kennt, öffnet frei.
Wächter: `frontend/src/tests/SimVorgaben.test.tsx`, `vorlageDialog.test.tsx`.

Dieselbe Liste nutzen auch Caputh-Fragen (`q.sim`), Fragmente-Clippings und
Lückentext-Lücken (`gap.sim`, Symbol neben der Lücke). Eine Sim in
`SIM_STATIONEN` + `WERKZEUGE` steht damit überall zur Wahl, ohne weiteren
Eintrag. Editor: `components/vorlagen/SimFelder.tsx`; Vollbild:
`SimKnopf` (mit eigenem Knopf) oder `SimVollbild` (eigener Auslöser);
Prüfung: `exitgame_katalog.sim_fehler`.

## 5. Wiki

- Das ☰-Menü (»📖 Wiki«) und Lexi öffnen `GET /api/wiki/feature/<id>` — die
  Seite, deren Feld `feature` gleich der `id` in `features.yml` ist (bei Sims =
  Slug). Code: `api/routers/wiki.py`, `components/wiki/WikiAnsicht.tsx`.
- Der Startinhalt liegt in `data/wiki/tt-wiki.json` (eine Seite je Feature),
  erzeugt aus `features.yml` + GitHub-Wiki per `scripts/wiki/wiki_inhalt.py`.
  Ablauf in `data/wiki/README.md`. Danach in `/wiki` als Lehrkraft hochladen.
- Also: neue Sim → `features.yml` → JSON neu erzeugen → Seite hat `feature: <slug>`.

## 6. Lexi (Begleiterin)

Lexi steht automatisch in jedem Werkzeug (aus der `AppShell`), kein Werkzeug
baut sie ein. Im Code heißt sie `begleiterin`. Details: `docs/styleguide.md` §10.
Soll ein Werkzeug ganz ohne Lexi laufen (wie die Umfrage `barometer`), kommt
seine Feature-ID in `OHNE_BEGLEITERIN` (`lib/begleiterin.ts`).

- Sie findet das Werkzeug über den Pfad `/<bereich>/<slug>`
  (`featureAusPfad` in `lib/begleiterin.ts`) und zeigt `featureHelp[<slug>]`
  plus den Wiki-Eintrag. **Der Schlüssel in `featureHelp.ts` muss der Slug sein.**
- Seiten ohne Slug im Pfad (z. B. `/play/simulation/<code>`) setzen ihn mit
  `useBegleiterFeature(slug)`.
- Tipps der Sim gehen über `<Tipp text titel>…</Tipp>`
  (`components/begleiterin/Tipp.tsx`): Lexi an → Sprechblase, Lexi aus →
  `children` an Ort und Stelle.
- Festhängen: `useHilfeAngebot({ wann, schluessel, text, ja, onJa })` — Lexi
  fragt mit Ja/Nein, je Schlüssel einmal. Im Prüfungsmodus `wann` falsch lassen.
- Optional: `zeige("freuen")` (aus `useBegleiterin()`), wenn eine Aufgabe gelöst
  ist; weitere Aktionen in `AKTIONEN` (`lib/begleiterin.ts`).

## 7. Optionale Stellen

| Datei | Wann |
|---|---|
| `frontend/standalone/main.tsx` | Sim soll in der Offline-Datei (ohne Server) laufen |
| `frontend/src/lib/quellen/register.ts` | Fremde Daten, Bilder, Vorbilder: Quelle, Urheber, Lizenz, Verwendung |
| `frontend/src/lib/erfolge/register.ts` | Sim hat Erfolge → `/erfolge` liest sie (nur lesen, nie schreiben) |
| `api/challenge_*` | Sim soll Challenge-Minispiel werden (eigenes Thema) |
| `api/szene.py` + `frontend/src/lib/szene.ts` + `components/szene/SzeneBild.tsx` | Sim soll als **Szene statt Bild** in Caputh/TaskCrawler auftauchen: neue `art` mit Prüfung (Server), Zeichnung mit `ziele` (Klickziele per `id`), Vorlage in `SZENEN_VORLAGEN` und Formular in `vorlagen/SzeneFeld.tsx`. Bisher: `skizze` (Geometrie-Sims), `graph` (Funktionen) `kueste` (Küstendynamik), `pse` (Periodensystem), `diagramm` (nach »Daten und Stochastik«), `pc` (PC-Werkstatt-Realansicht mit `zustaende`), `vulkan` (Schema mit den Sim-Begriffen; das Sim-Modell ist zu teuer für jedes Gerät) und `bild` (eigenes Bild mit Klickflächen in Prozent) — je eine Datei in `components/szene/` |

## 8. Fallen, die schon passiert sind

- **LaTeX in TS-Template-Literalen:** `` `\frac` `` ist ein Seitenvorschub.
  Es muss `` `\\frac` `` heißen. Dateien mit LaTeX nie per Bash-Heredoc
  schreiben (Backslashes gehen verloren), sondern mit dem Write-Tool.
- **Getippte `\u`-Escapes** landen als unsichtbare Zeichen in Dateien.
  Bytes mit `od -c` prüfen.
- **StrictMode:** Laden und Speichern im selben `useEffect` löscht den Stand.
  Laden im Effekt, Schreiben nur beim Ändern (so macht es `useSimStand`).
- **Frontend im Docker ist ein Produktions-Build:** neue Routen geben 404 bis
  `docker restart hauspokal-frontend` (baut neu, mehrere Minuten). Das Backend
  lädt selbst neu. Bricht der Build mit »postcss … crashed« ab: Turbopack-Cache
  im Volume `hauspokal_frontend-next` löschen.
- **Backend-Tests** nur im Container `hauspokal-api` laufen lassen
  (lokal fehlen Pakete). Einige vitest-Dateien sind unter Last unzuverlässig.
- **SVG-Attribute** verstehen kein `var(--…)`; Farben dort per `style` setzen.
- **Keine echten Daten** (Namen, Logins) in Tests, Beispielen oder Commits.
- **Commits:** nur gezielt stagen (`git add <datei>`), nie ganze Ordner —
  oft arbeiten mehrere Sitzungen im selben Checkout.

## Checkliste zum Abhaken

- [ ] `lib/<slug>/` mit Tests, Komponente mit `SimKopf`, Seite mit `ToolSessionBar`
- [ ] `tool_catalog.py`, `SESSION_TOOLS`, Play-`TOOLS`-Map, Karte, `faecher.ts`, `featureHelp.ts`
- [ ] `lib/<slug>/sitzung.ts` + Stand melden
- [ ] TaskCrawler: `exitgame_katalog.py`, `SIM_STATIONEN`, `OBJEKT_FUER_SIM`
- [ ] `README.md`, `features.yml`, Wiki-JSON neu erzeugen
- [ ] Tipps über `<Tipp>`, ggf. `useHilfeAngebot`
- [ ] Quellen/Lizenzen, ggf. Standalone und Erfolge
- [ ] Tests grün: `test_tool_sessions.py`, `faecher.test.tsx`, `SimVorgaben.test.tsx`, eigene
