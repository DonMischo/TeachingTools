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
  Was sie sonst für eine Sim tun kann (Tipps, Hilfe anbieten, Rundgänge,
  Vorlesen), steht in Abschnitt 10.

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

**Ein Godot-Spiel** (Vorbild: `shroomworld`) bleibt in seinem eigenen Repository.
`GODOT=<Programm> node scripts/godot-spiel.mjs <slug> <Projektordner>` baut dessen
letzten Commit nach `public/godot/`: die Engine einmal für alle Spiele (30 MB),
dazu je Spiel eine `.pck`. Die Komponente zeigt `components/bausteine/GodotSpiel`
und reicht die Dateien aus `user://` an `useModulSpeicher` weiter; ohne das gehörte
der Spielstand dem Browser statt der Person. Zu beachten:

- Gebaut wird **ohne Threads** (die brauchen HTTPS und eigene Kopfzeilen). Was das
  Spiel mit `WorkerThreadPool` oder `Thread` rechnet, hält das Bild an oder läuft nie.
  Lange Rechnungen muss das Spiel selbst auf viele Bilder verteilen (Vorbild: `_pause` in
  `solver.gd` von Runoff).
- Alle Spiele brauchen dieselbe Godot-Version, sonst bricht das Skript ab.
- Bilder und Töne im Spiel stehen mit Lizenz in `lib/quellen/register.ts`; Godot selbst
  bringt `public/godot/LIZENZ.txt` mit.
- Nach einer Änderung am Spiel das Skript neu laufen lassen und die Dateien mit einchecken.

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

## 10. Lexi: was sie für deine Sim tun kann

Lexi (Code: `begleiterin`) kommt aus der `AppShell`; keine Sim baut sie ein.
Sie ist ein kleiner Helfer, kein Frage-Antwort-Bot: Sie erklärt, gibt Tipps und
bietet Hilfe an. Details und Beispiele: `docs/styleguide.md` §10.

| Ich will … | Dann … |
|---|---|
| eine Kurzhilfe, die Lexi und das (?) zeigen | `hilfe` im Manifest (`intro`, `sections`) |
| einen Hinweis nach einem Fehler | `<Tipp text={hinweis}>` statt einer eigenen Zeile; Lexi sagt ihn, ist sie aus, steht `children` in der Sim |
| Hilfe anbieten, wenn jemand festhängt | `useHilfeAngebot({ wann, schluessel, text, ja, onJa })` (Ja/Nein in der Blase, je Schlüssel einmal) |
| dass sie sich mitfreut oder staunt | `const { zeige } = useBegleiterin(); zeige("freuen")`; Aktionen: `AKTIONEN` in `lib/begleiterin.ts` |
| dass sie Schüler Schritt für Schritt durch ein Blatt führt | **Rundgang**, siehe unten |
| dass sie merkt, wenn jemand einen Regler, ein Auswahlfeld oder einen Schalter verstellt | nichts: kommt von selbst als `geaendert:<kennung>` (Name aus `aria-label` oder `<label>`; gleiche Namen oder eigene Steuerungen: `data-lexi`, siehe `docs/styleguide.md` §10) |
| dass sie dort steht, wo der Pfad keinen Slug hat (`/play/...`) | `useBegleiterFeature(slug)` |
| dass sie in der Sim selbst auftritt (Tanz, Bühne) | `useLexiAufDerBuehne()` blendet die Eck-Lexi aus; Figur: `LexiFigur` |
| dass sie in diesem Werkzeug fehlt (z. B. Umfrage) | Slug in `OHNE_BEGLEITERIN` (`lib/begleiterin.ts`) |

Eine eigene Sprechblase per `sage()` nur in Ausnahmefällen: Sie gibt es einmal;
`<Tipp>` und `useHilfeAngebot` kümmern sich um Aufräumen und Vorrang.

### Rundgang: Lexi führt durchs Blatt

Zweck: Schüler arbeiten im eigenen Tempo, die Lehrkraft muss weniger vorsagen.
Lexi sagt je Schritt kurz, worum es geht und **worauf man achten soll**.

1. **Datei** `frontend/src/module/<slug>/lexi.json`, danach
   `node scripts/module-index.mjs` (erzeugt `src/module/lexi.gen.ts`, mit einchecken):

```json
{
  "rundgaenge": [
    {
      "id": "farben",
      "titel": "Wie mischt der Computer Farben?",
      "ort": "farben",
      "schritte": [
        {
          "id": "rgb",
          "titel": "Drei Lichter",
          "text": "Ein Bildschirm mischt jede Farbe aus Rot, Grün und Blau.",
          "achte": "Wähle eine Farbe und schau, wie sie in RGB und CMYK aussieht.",
          "bei": "geloest:farbmischer",
          "ton": "Anderer Wortlaut nur fürs Vorlesen (selten nötig)"
        }
      ]
    }
  ]
}
```

   - `ort`: Blatt/Reiter, zu dem der Rundgang gehört; ohne `ort` erscheint er auf jedem Blatt (Überblick).
   - `achte`: der Kern. Was soll man sehen oder ausprobieren? Mit den Beschriftungen, wie sie in der Sim stehen.
   - `bei`: Ereignis, bei dem der Schritt von selbst weitergeht (nur wenn die Lernenden »⚡ Weiter, wenn ich etwas tue« eingeschaltet haben): `geloest:<id>`, `erkundet:<zähler>` oder `geaendert:<kennung>` (ein Regler, Auswahlfeld oder Schalter wurde verstellt, ohne Wert). Weglassen, wenn nichts Messbares passiert; dann gilt »Weiter«.
   - Der letzte Schritt hat kein `bei` (ein Schluss, den man liest); ein Test prüft das.
   - Texte: zwei, drei Sätze, »du«, nur Text. Keine HTML-Tags, Links oder LaTeX; die Prüfung (`lib/lexi/rundgang.ts`, `GRENZEN`) wirft Unpassendes weg. Zahlen, Zeichen und Abkürzungen (×, ÷, →, PNG …) spricht `lib/lexi/stimme.ts` selbst aus; bei Bedarf in `GESPROCHEN` ergänzen statt `ton` zu pflegen.

2. **Anschluss in der Sim**, einmal in der Hauptkomponente (Vorbild `components/bilder/DigitaleBilder.tsx`):

```tsx
useLexiOrt(blatt);                       // wo die Lernenden gerade sind
const lexi = useLexiEreignis();          // lexi(ereignisName("geloest", id)) bei Erfolg
```

   Ereignisse nicht neu erfinden: Die Sim meldet ohnehin `geloest(id, ok)`,
   `gespielt` und `erkundet(text, zähler)` an die Sitzung. Dort leitet man sie
   (bei `ok`, bzw. mit Zähler) an `lexi(...)` weiter. Keine zusätzlichen
   `melden`-Aufrufe nur für Lexi, sie landen im Dashboard und im Log.

3. **Test:** `src/tests/lexi.dateien.test.ts` prüft jede `lexi.json` (Form, kein Tag,
   Schluss ohne `bei`, `featureAusPfad(pfad) === slug`). Pro Sim kommt ein kleiner
   Test dazu: jeder `ort` ist ein echtes Blatt, jedes `bei` ein Ereignis, das die
   Sim wirklich meldet (Beispiel: der Block »lexi.json von Digitale Bilder«).

Was Lexi dabei selbst übernimmt: Menü-Eintrag »🧭 …« (Rundgänge des Blatts, dann
die ohne `ort`), Begrüßung mit Hinweis, Vorlesen mit der Browser-Stimme (Standard
aus), Blase links/rechts, Vorrang für Tipps, Ende beim Blatt- oder Werkzeugwechsel.

Fallen: Ein Rundgang ohne `ort` überlebt den Blattwechsel, einer mit `ort` nicht.
Der Fortschritt bleibt nicht über ein Neuladen. `ort` und Blatt-Kennung müssen
genau gleich heißen (bei fester `vorgabe.reiter` meldet die Sim das feste Blatt).
Heißt die Seite anders als der Slug (`/simulationen/bilder` → `bildformate`),
löst `featureAusPfad` das über `pfad` im Manifest auf; ohne passendes `pfad`
findet Lexi weder Hilfe noch Rundgänge.

## Checkliste

- [ ] `npm run neu-sim`, Inhalt und Texte ersetzt
- [ ] Rechnung in `lib/<slug>/` mit Tests
- [ ] Stand gemeldet, `sitzung.ts` passt dazu
- [ ] `station` und `vorgabe` passen zusammen (oder `station` entfernt)
- [ ] `speicher` genutzt oder entfernt
- [ ] Lexi: `hilfe` im Manifest, `<Tipp>` statt eigener Hinweiszeilen, ggf. Rundgang (`lexi.json`, Abschnitt 10)
- [ ] `README.md`, `features.yml`, Wiki-JSON neu erzeugen
- [ ] Lehrplan-Links: Zeile in `frontend/scripts/lehrplan-links.mjs`, dann `node scripts/lehrplan-links.mjs` (nur Ziele, die die Sim wirklich abdeckt)
- [ ] Quellen/Lizenzen, ggf. Offline-Datei und Erfolge
- [ ] Tests grün: `module.konform`, `module.index`, eigene; im Container `test_module.py`
