# Eine Simulation einhängen: ein Ordner, ein Manifest

Eine Simulation meldet sich **an einer Stelle** an:
`frontend/src/module/<slug>/modul.json`. Daraus lesen Übersicht, Seite,
Beitritt per Code/QR, TaskCrawler-Station, Verfügbarkeit, Fächerfilter, Hilfe,
Lexi und die Offline-Datei. Kein zentrales Register wird angefasst. Für das
Aussehen gilt zusätzlich `docs/styleguide.md`.

## 1. Anlegen

```
cd frontend
npm run neu-sim <slug> -- --titel "Nachbarzahlen" --icon 🔢 --fach Mathematik
```

Das schreibt eine kleine, lauffähige Sim und erneuert den Modul-Index:

```
frontend/src/module/<slug>/modul.json        Manifest (einzige Anmeldung)
frontend/src/components/<slug>/<Haupt>.tsx   die Sim (SimKopf + Reiter)
frontend/src/lib/<slug>/sitzung.ts           SitzungAnsicht fürs Dashboard
frontend/src/tests/<slug>.test.tsx           vitest
features.yml                                 Eintrag unter »simulationen«
```

Danach: `npx vitest run src/tests/<slug> src/tests/module`, dann
`docker restart hauspokal-api hauspokal-frontend` (die Manifeste werden beim
Start gelesen, das Frontend baut neu). Zum Schluss Texte und Inhalt ersetzen
und die `README.md` ergänzen.

Vorbilder: `nachbarzahlen` (die kleinste lauffähige Sim, so wie das Gerüst sie
schreibt; bleibt als Beispiel) und `dla` (Fraktales Wachstum, mit mehr Inhalt).

## 2. Das Manifest

Schema: `src/module/modul.schema.json`. Nach jeder Änderung an einem Manifest
`node scripts/module-index.mjs` (läuft auch vor `dev` und `build`); die
erzeugten `*.gen.ts` werden mit eingecheckt.

| Feld | Wozu |
|---|---|
| `slug`, `titel`, `icon` | Kennung (= Ordnername, = `id` in `features.yml`), Name, Symbol |
| `bereich`, `pfad` | `simulationen`, `aktivitaeten` oder `tools`; Adresse der Seite |
| `beschreibung`, `farbe` | Karte in der Übersicht (ohne beides keine Karte) |
| `reihenfolge` | Platz in der Übersicht und in der Offline-Datei |
| `faecher` | Fächerfilter (Admins überschreiben schulweit) |
| `braucht` | andere Module, aus deren Ordnern die Sim importiert (Abschnitt 9) |
| `komponente` | Import-Pfad der Komponente (Default-Export) |
| `ansicht` | `"@/lib/<slug>/sitzung#<name>"`: Dashboard und Auswertung |
| `rechte` | wer öffnen/hosten/erstellen darf; Verfügbarkeit lässt sich danach sperren |
| `station` | TaskCrawler-Station (Abschnitt 4); weglassen = keine |
| `speicher` | Stand im Konto (Abschnitt 5); weglassen = nichts wird gespeichert |
| `standalone`, `standaloneProps` | kommt in die Offline-Datei (`npm run build:standalone`) |
| `hilfe` | Kurzhilfe hinter dem (?) und bei Lexi: `intro`, `sections` |

## 3. Die Komponente und die Sitzung

- **Rechnung gehört in `lib/<slug>/`**, nicht in die Komponente, und wird dort
  mit vitest getestet.
- Die Komponente ist der Default-Export, beginnt mit
  `<SimKopf titel action={action}>Beschreibung</SimKopf>`, darunter die Reiter.
  Alle Props sind optional: Sie läuft auch in der Spielansicht (ohne Props), an
  der Station (nur `vorgabe`) und offline.
- Eine eigene Seite braucht sie nicht: `app/simulationen/[slug]/page.tsx` gibt
  ihr Anmeldung und `ToolSessionBar` (als `action`).
- Farben nur als Tokens (`bg-surface`, `text-muted`, `.card`, `.btn-primary`
  aus `src/styles/theme.css`).

Alle Werkzeuge teilen eine Sitzungsschicht. **Nie eigene Fortschritts- oder
Übersichtstabellen bauen** (Details: `docs/styleguide.md` §3–§9).

- Lernende melden ihren Stand: `useStandMelden` mit `simAnsicht`
  (`lib/simStand.ts`) für Aufgaben, Spiele und Erkunden; `useSimStand` oder
  `useMeinStand` für eigene Formen (≤ 16 kB, `log` höchstens 50 Einträge).
- Den Zugang zur Sitzung holen sie über `useSimZugang()`, nicht als Prop.
- Optional prüft der Server den Stand: `_pruefe_<slug>` in `PRUEFUNGEN`,
  `api/routers/sitzungen.py`.
- Einstellungen der Lehrkraft je Sitzung: `ToolSession.settings`,
  `api.toolSessions.einstellungen(code, obj)`.
- Live-Funktionen: `useLiveSocket` im Frontend, `reject`/`receive_json`/
  `remove_student(ws)` aus `api/ws_manager.py` im Backend.
- Bestenlisten: Tabelle `bestenlisten`, Regeln `api/bestenliste_regeln.py`,
  Anzeige `components/Bestenliste.tsx`.

## 4. TaskCrawler-Station

```json
"station": {
  "config": { "reiter?": "ausprobieren|ueben" },
  "objekt": "computer"
}
```

`config` beschreibt die erlaubten Vorgaben (`?` = optional; die KI-Vorlage
liest das), `objekt` ist das Ding im Haus/Verlies dafür (`OBJEKTE` in
`api/exitgame_katalog.py`). Die Komponente bekommt die Vorgabe als Prop
`vorgabe` und entscheidet selbst, was sie festlegt; jeder Schlüssel aus
`config` muss bei ihr vorkommen. Optional: `name`, `hinweis`, `vorlagenName`
und `komponente` (eigene Komponente nur für die Station).

Dieselbe Liste nutzen Caputh-Fragen (`q.sim`), Fragmente-Clippings und
Lückentext-Lücken (`gap.sim`).

## 5. Speicher: der Stand wandert mit dem Konto

```json
"speicher": { "maxKB": 16 }
```

- In der Komponente `const [stand, setStand, bereit] = useModulSpeicher("<slug>", start)`.
  Gespeichert wird je Person im Browser und, mit Konto, auf dem Server
  (`/api/speicher/<slug>`). Gäste bleiben im Browser.
- Hat die Sim schon einen eigenen `localStorage`-Schlüssel, steht er als
  `"basis"` im Block; sie ruft dann nach jedem Schreiben
  `speicherGeaendert(schluessel)` (`lib/modulSpeicher.ts`).
- Wurde auf zwei Geräten gespielt, fragt TT, welcher Stand gilt. Es wird nichts
  zusammengemischt.
- Nie Hauspunkte aus einem solchen Stand: Die Werte kommen aus dem Browser.

## 6. Wiki und Lexi

- Das ☰-Menü (»📖 Wiki«) und Lexi öffnen die Wiki-Seite, deren `feature` gleich
  dem Slug ist. Der Startinhalt `data/wiki/tt-wiki.json` wird aus `features.yml`
  und dem GitHub-Wiki erzeugt (`scripts/wiki/wiki_inhalt.py`, Ablauf in
  `data/wiki/README.md`).
- Lexi steht automatisch in jedem Werkzeug und zeigt `hilfe` aus dem Manifest.
  Tipps der Sim gehen über `<Tipp>`, Angebote beim Festhängen über
  `useHilfeAngebot` (`docs/styleguide.md` §10). Ganz ohne Lexi: Slug in
  `OHNE_BEGLEITERIN` (`lib/begleiterin.ts`).
- **Rundgang** (Lexi führt durchs Blatt, ohne Lehrkraft): `src/module/<slug>/lexi.json`,
  Form und Grenzen in `lib/lexi/rundgang.ts`. Nach dem Anlegen oder Ändern
  `node scripts/module-index.mjs` (erzeugt `lexi.gen.ts`). Die Sim sagt mit
  `useLexiOrt(blatt)`, wo sie steht, und meldet mit `useLexiEreignis()`, was
  geschafft ist (`geloest:<id>`, `erkundet:<zähler>`); Vorbild: `DigitaleBilder.tsx`
  und `module/bildformate/lexi.json`. Der Test `lexi.dateien` prüft jede Datei.

## 7. Sonderfälle (nur wenn nötig)

| Datei | Wann |
|---|---|
| `app/<bereich>/<slug>/page.tsx` | die Seite braucht mehr als Anmeldung und Sitzungsleiste (geht `[slug]` vor; für `aktivitaeten` und `tools` gibt es kein `[slug]`) |
| `app/play/simulation/[code]/sonderfaelle.tsx` | die Spielansicht muss Code, Token o. Ä. als Props geben |
| `frontend/src/lib/quellen/register.ts` | fremde Daten, Bilder, Vorbilder: Quelle, Urheber, Lizenz |
| `frontend/src/lib/erfolge/register.ts` | die Sim hat Erfolge → `/erfolge` liest sie je Person (Schlüssel über `kontoSchluessel`, `lib/person.ts`) |
| `api/challenge_*` | die Sim soll Challenge-Minispiel werden |
| `api/szene.py` + `lib/szene.ts` + `components/szene/` | die Sim soll als **Szene statt Bild** in Caputh/TaskCrawler auftauchen |

Werkzeuge ohne Beitritts-Sitzung (Caputh, Bingo, TaskCrawler …) sind keine
Module; sie stehen von Hand in `api/tool_catalog.py` (`_EIGENE`) und
`lib/featureHelp.ts`.

## 8. Fallen, die schon passiert sind

- **LaTeX in TS-Template-Literalen:** `` `\frac` `` ist ein Seitenvorschub.
  Es muss `` `\\frac` `` heißen. Dateien mit LaTeX nie per Bash-Heredoc
  schreiben (Backslashes gehen verloren), sondern mit dem Write-Tool.
- **Getippte `\u`-Escapes** landen als unsichtbare Zeichen in Dateien.
  Bytes mit `od -c` prüfen.
- **StrictMode:** Laden und Speichern im selben `useEffect` löscht den Stand.
  Laden im Effekt, Schreiben nur beim Ändern (so machen es `useSimStand` und
  `useModulSpeicher`).
- **Geteilter Rechner:** Ein fester `localStorage`-Schlüssel gehört allen. Was
  zu einer Person gehört, bekommt ihre Kennung (`lib/person.ts`).
- **Frontend im Docker ist ein Produktions-Build:** neue Routen geben 404 bis
  `docker restart hauspokal-frontend` (baut neu). Das Backend lädt `.py`-Dateien
  selbst neu, Manifeste aber erst beim Neustart. Bricht der Build mit
  »postcss … crashed« ab: Turbopack-Cache im Volume `hauspokal_frontend-next`
  löschen.
- **Backend-Tests** nur im Container `hauspokal-api` laufen lassen
  (lokal fehlen Pakete). Einige vitest-Dateien sind unter Last unzuverlässig.
- **SVG-Attribute** verstehen kein `var(--…)`; Farben dort per `style` setzen.
- **Keine echten Daten** (Namen, Logins) in Tests, Beispielen oder Commits.
- **Commits:** nur gezielt stagen (`git add <datei>`), nie ganze Ordner —
  oft arbeiten mehrere Sitzungen im selben Checkout.

## 9. Bausteine und Herausnehmen

- Was mehr als eine Sim braucht, liegt in `components/bausteine/` und
  `lib/bausteine/` (Zahlen, Regler, Geometrie-Skizze, Tastatur, Regelmaschine,
  Zufall, Welt-Generatoren …), nicht im Ordner einer Sim. Bausteine
  importieren aus keiner Sim.
- Zeigt eine Sim absichtlich eine andere (Klikk → Elemon), steht das im
  Manifest: `"braucht": ["elemon"]`. `module.bausteine` prüft, dass die Liste
  genau stimmt.
- **Herausnehmen:** Zuerst darf kein Manifest die Sim unter `braucht` nennen.
  Dann weg mit ihren Ordnern, ihren Dateien `lib/<slug>*.ts`, ihrem Manifest
  und ihrer Seite unter `app/`. Was sonst noch auf sie zeigt, sind die
  **Wirte** (Liste `WIRTE` in `module.bausteine`: Spielansicht, TaskCrawler,
  Szenen, Vorlagen, Erfolge, `lib/api.ts` …) und `standalone/`;
  `npx tsc --noEmit` nennt jede Stelle, auch in den Tests.
- **Ausschalten statt löschen:** schulweit unter Admin → Module (steht über
  allen Regeln), je Klasse oder Gruppe unter Verfügbarkeit (Recht »Nutzen«). Dann fehlt die Sim in der Übersicht, unter ihrer
  Adresse, als TaskCrawler-Station, in den Erfolgen und für Gäste; Stände und
  Erfolge bleiben gespeichert. Neue Wirte fragen `useSimAus()` (nicht in der
  Sim selbst: die Offline-Datei hat keinen Server). In der Offline-Datei
  bleibt die Sim, und Querverweise aus anderen Sims führen auf den Hinweis
  »ausgeschaltet«.

## Checkliste

- [ ] `npm run neu-sim`, Inhalt und Texte ersetzt
- [ ] Rechnung in `lib/<slug>/` mit Tests
- [ ] Stand gemeldet, `sitzung.ts` passt dazu
- [ ] `station` und `vorgabe` passen zusammen (oder `station` entfernt)
- [ ] `speicher` genutzt oder entfernt
- [ ] `README.md`, `features.yml`, Wiki-JSON neu erzeugen
- [ ] Quellen/Lizenzen, ggf. Offline-Datei und Erfolge
- [ ] Tests grün: `module.konform`, `module.index`, eigene; im Container `test_module.py`
