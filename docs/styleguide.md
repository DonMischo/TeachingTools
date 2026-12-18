# TT-Styleguide: eine Oberfläche für alle Werkzeuge

TT soll sich wie ein Stück anfühlen. Deshalb baut keine Simulation, kein Spiel und keine Aktivität ihren Kopf, ihre Sitzungsliste oder ihr Dashboard selbst. Es gibt je einen Baustein, und den nehmen alle. Vorbild für Sitzungen und Dashboard ist der TaskCrawler.

Stand 2026-12-18. Wer einen neuen Baustein braucht, erweitert den bestehenden, statt eine Kopie anzulegen.

## 1. Grundlagen

**Farben nur als Tokens** (`src/styles/theme.css`). Sie wechseln mit dem Theme:

| Zweck | Klassen |
|---|---|
| Flächen | `bg-page`, `bg-surface`, `bg-surface-hover` |
| Schrift | `text-fg`, `text-muted` |
| Rahmen | `border-line`, `border-line-active` |
| Akzent | `accent`, `accent-fg` (Schrift auf Akzent) |
| richtig / falsch | `ok`, `bad` |
| Achtung, fast richtig / neutraler Hinweis | `warn`, `info` |
| Antwortfelder A–D (Caputh) | `antwort-1` … `antwort-4`, Schrift darauf weiß |

**Bausteine:**
- `.page` ist der Seitenrahmen.
- `.card` ist eine Karte.
- `.btn-primary` ist die Hauptaktion, `.btn-secondary` und `.btn-danger` stehen daneben.
- `.chip` dient als Umschalter oder Filter, `.chip-on` markiert den gewählten.
- `.input` und `.label` sind für Formulare.

**Seitenbreite:** Jede Seite nutzt `max-w-seite` (1440 px). Ausnahmen sind `/play/*` und schmale Formulare.

**Keine festen Farben** wie `text-red-400` oder `text-amber-600`. Sie passen zu genau einem Theme und sind in den anderen schlecht lesbar (`text-red-400` hat im hellen Theme einen Kontrast von 2,9). Für jede Bedeutung gibt es ein Token:

| Bedeutung | Schrift | getönte Fläche | Rahmen |
|---|---|---|---|
| Fehler, Löschen, falsch | `text-bad` | `bg-bad/10` | `border-bad/40` |
| richtig, erledigt, gespeichert | `text-ok` | `bg-ok/10` | `border-ok/40` |
| Achtung, fast richtig, »✋ Noch nicht« | `text-warn` | `bg-warn/10` | `border-warn/40` |
| neutraler Hinweis, geteilt, Entwurf | `text-info` | `bg-info/10` | `border-info/40` |
| hervorgehoben, gewählt | `text-accent` | `bg-accent/15` | `border-accent` |

- Rot und Grün haben je Theme zwei Werte: einen Flächenwert (`--red`, `--green`: `bg-bad`, `border-ok`, Balken, die Antwortfelder im Caputh) und einen Schriftwert (`--red-text`, `--green-text`), den nur `text-bad` und `text-ok` nehmen. Der Schriftwert erreicht auf Seite, Karte und getönter Fläche 4,5:1. Wer Schrift per `style` färbt, nimmt `var(--red-text)` und nicht `var(--red)`.
- Schrift auf einer Akzentfläche ist `text-accent-fg`, nicht `text-white` (der Akzent ist im Standard-Theme gelb).
- Kein `dark:` für Farben. Es folgt dem Betriebssystem und nicht dem gewählten TT-Theme.
- Vollflächen mit eigener fester Schrift (`bg-red-600 text-white`, `bg-green-700 text-white`, `bg-amber-400 text-black`) sind in sich lesbar und dürfen bleiben. Umgekehrt gilt: keine weiße Schrift auf `bg-ok`, `bg-bad`, `bg-warn`, `bg-info`, denn die Fläche wechselt mit dem Theme.
- Sterne, Punkte und der erste Platz sind eine Hervorhebung und nehmen `accent`, nicht `warn`.

**Wer das Aussehen ändern kann:** Jede Person wählt eines von vier Themes (Standard dunkel, Cyberpunk, Fantasy, EGE hell). Unter Admin → Style überschreibt die Schule einzelne Farben oder lädt ein Style Pack (`theme.json`). Ein neues Token braucht deshalb einen Wert in **allen vier** Themes in `theme.css` und einen Eintrag in `COLOR_VARS` (`app/admin/style/page.tsx`), `clearCustomColors` (`contexts/ThemeContext.tsx`) und `CSS_VARS` (`api/routers/style.py`).

**Ausnahmen, mit Absicht bunt:**
- Sims mit eigener Bühne oder eigener Farbsprache setzen ihren Hintergrund selbst: Sonnensystem, Rock your Life, Verkehr, Gebäude, Klikk, Play-Along, Elemon, Medien (gezeichnete Geräte), Schichtenmodell (Bytes farblich codiert), Pixel-Studio.
- Kategorien, die keine Bewertung sind: Sitzungsarten im Caputh, Kurse I–III, Ticket-Stufen, Änderungsarten im Curriculum.
- Status-Pillen (Abschnitt 4), Druckbögen auf weißem Papier, gezeichnete Dinge und Schrift auf festem Weiß über Karten und 3D-Ansichten.

Der Test `src/tests/stil.farben.test.ts` hält die Liste fest. Außerhalb davon schlägt er bei jeder neuen festen Farbe fehl. Wer eine Ausnahme braucht, trägt sie dort mit Grund ein.

## 2. Kopf einer Simulation, eines Spiels oder einer Aktivität: `SimKopf`

`components/SimKopf.tsx`

```tsx
<SimKopf titel="🌋 Vulkane" action={action}>
  Schildvulkan oder Schichtvulkan? …
</SimKopf>
```

- Der Titel steht als `h1` links.
- Am **Ende derselben Zeile** stehen die Knöpfe (`action`): zuerst die Schalter der Sim (Hilfsmodus, Punkte, Quellen …), zuletzt immer die `ToolSessionBar`.
- Die Beschreibung steht als `children` darunter. Sie ist höchstens zwei Sätze lang.
- Die Sim bekommt die `ToolSessionBar` als Prop `action` von ihrer Seite (bei Modulen `app/simulationen/[slug]/page.tsx`, `docs/sim-integration.md`) und gibt sie an `SimKopf` weiter.
- Darunter folgt die Reiterleiste: `inline-flex rounded-xl border border-line p-1 bg-surface`. Der aktive Reiter ist `bg-accent text-accent-fg`.

## 3. Sitzungsknöpfe: `ToolSessionBar`

`components/ToolSessionBar.tsx`

Die Leiste hat zwei Knöpfe:
- »📱 Zum Mitmachen« öffnet Code, QR, Gastzugang und die Liste der Sitzungen.
- ☰ öffnet das Sitzungsmenü mit Dashboard, Auswertung, Sitzung wechseln, Neue Runde und den Anzeige-Optionen des Werkzeugs. Darunter steht »Hilfe« mit »📖 Wiki« (Wiki-Seite mit `feature` = `tool`) und »🎫 Ticket melden« (Feature schon eingetragen); das kommt automatisch, kein Werkzeug baut es selbst.

Dashboard und Auswertung öffnen sich als **Schublade von rechts** (`components/sitzung/Schublade.tsx`). Die Sim bleibt daneben bedienbar, und »Vollbild« macht daraus die Beamer-Ansicht.

Props, je nach Werkzeug:

| Prop | Wofür |
|---|---|
| `ansicht` | Spalten, Aufgaben und Wertung (`lib/<werkzeug>/sitzung.ts`) |
| `wahl` | Sitzung je Klasse, aus `useWerkzeugSitzung` |
| `quelle` | Adapter für Werkzeuge mit eigenen Tabellen |
| `menue` | Anzeige-Optionen im ☰ |
| `anonym` | ohne Dashboard und ohne Auswertung |

Kein Werkzeug baut einen eigenen QR-Knopf oder einen eigenen Dialog »Code holen«.

## 4. Sitzungen wählen und verwalten: `SitzungListe`

`components/sitzung/SitzungListe.tsx`

Die Liste ist eine Karte mit zwei Teilen.

1. **»▶ Neue Sitzung«**: »Für [Klasse/Kurs ▾] [Starten]«, optional mit »Ohne Klasse«, einem Hinweis je Wahl und Extra-Einstellungen (Caputh: Team-Modus).
2. **Je Sitzung eine Zeile:** Status-Pille · Code (mono) · Klassen-Pille · kurze Fakten, rechts die Aktionen.

**Status-Pillen** (`ton`):

| Ton | Farbe | Wofür |
|---|---|---|
| `live` | grün | offen, läuft |
| `wartet` | blau | wartet auf den Start |
| `aus` | grau | beendet, geschlossen |

Die Beschriftung ist klein geschrieben: »offen«, »läuft«, »wartet«, »beendet«, »geschlossen«.

**Aktionen** sind Textlinks (`SitzungAktion`), keine Knöpfe. Sie stehen immer in dieser Reihenfolge:
1. `haupt` (Akzent): **Dashboard**, Wählen, Ansehen
2. `normal`: Auswertung, CSV, Schließen / Wieder öffnen, Zurücksetzen
3. `gefahr` (rot): Beenden, **Löschen**. Vor dem Löschen kommt immer ein `confirm`.

**Teilen (Vertretung):** Eigene Sitzungen bekommen »👥 Teilen« (öffnet `SitzungTeilen` in einer `Schublade`), im ☰-Menü steht »👥 Mit Kolleg·in teilen«. Mit mir geteilte Sitzungen stehen in derselben Liste mit »👥 geteilt von …«; sie sind wählbar, schließbar und zurückzugeben, aber nicht »meine« (`mine` false, `geteilt` true) und nicht weiterzuteilen. Backend: `api/freigabe.py` (`darf_sitzung`, `darf_leiten`, `darf_vertreten`) statt eigener `created_by`-Vergleiche.

**Wörter:** Es heißt »Sitzung«, nicht »Session«. Bingo sagt »Runde«.

Nicht wiederverwenden: `SessionGrid` (entfernt) und eigene `<ul>`-Listen.

## 5. Kopf einer Host-Seite: `SitzungKopf`

`components/sitzung/SitzungKopf.tsx`, für Live-Seiten unter `…/host/[code]`.

Links steht Folgendes:
- Zurück, darunter der Titel;
- »Code: XXX · 🟢 live / 🔴 getrennt · Fakten«;
- darunter die Knöpfe der Seite in der Klasse `KOPF_KNOPF`: ⬇ CSV, 📊 Auswertung, PDF.

Rechts stehen QR, Beitrittspfad, Gastzugang und »selbst spielen«.

```tsx
<SitzungKopf titel="🎰 Bingo" code={code} pfad={`/play/bingo/${code}`} gast="bingo"
  live={connected} zurueck={{ href: "/aktivitaeten/bingo", label: "Bingo" }} info={[…]}>
  <AuswertungKnopf … />
</SitzungKopf>
```

Ausnahme ist der Caputh-Host. Er ist eine Beamer-Vollbildansicht mit eigenem Aufbau.

## 6. Wer macht mit: `SitzungDashboard`

`components/sitzung/SitzungDashboard.tsx`

Es gibt vier Ansichten. Welche gewählt ist, merkt sich der Browser.

| Ansicht | Inhalt |
|---|---|
| **Tabelle** (Standard) | Je Person eine Zeile wie im TaskCrawler: Name und Klasse, Fortschrittsbalken mit %, Pille fertig/läuft, Kennzahlen als »Icon Wert«, »gerade«, »vor x Min.«. Optional aufklappbar per `detail` und `detailLabel`, z. B. das Log im TaskCrawler oder »Stufe« in der Challenge. |
| Kacheln | für den Beamer |
| Matrix | Personen × Aufgaben; nur mit `aufgaben` + `geschafft` |
| Rangliste | nur mit `rang` |

Spalten beschreibt das Werkzeug einmal in seiner `SitzungAnsicht` (`lib/sitzung/typen.ts`). Dieselbe Beschreibung speist Dashboard, Auswertung und den Download als CSV, PDF oder DOCX.

**Werkzeuge mit eigenen Tabellen** (TaskCrawler, Challenge, Kartenquiz, Bingo, Caputh, Lückentext) liefern ihre Zeilen über einen `SitzungQuelle`-Adapter. Eine eigene Teilnehmertabelle bauen sie nicht. Werkzeuge mit WebSocket laden die Quelle bei jeder Meldung neu (`invalidateQueries`).

Auswertung jederzeit: Auf Host-Seiten öffnet sie `AuswertungKnopf`, in Sims das ☰-Menü.

## 7. Bestenlisten

`components/Bestenliste.tsx` mit den Filtern Sitzung, Klasse und Alle. Die Regeln stehen in `api/bestenliste_regeln.py`. Zeilen der Lehrkraft zählen nie.

## 8. Neues Werkzeug: Checkliste

1. **Seite:** `<MeinWerkzeug action={<ToolSessionBar tool="slug" title="…" ansicht={…} />} />`.
2. **Komponente:** Sie beginnt mit `<SimKopf titel action={action}>Beschreibung</SimKopf>`, darunter folgt die Reiterleiste.
3. **Stand der Lernenden:** `useMeinStand(useSimZugang(), daten, aktuell)` schreibt ihn, `lib/<slug>/sitzung.ts` liefert die `SitzungAnsicht` (Abschnitt 9).
4. **Host-Seite, falls es eine gibt:** `SitzungKopf` + `SitzungDashboard`. Die Startseite bekommt eine `SitzungListe`.
5. **Hilfe, README und features.yml** im selben Zug nachziehen.

Eine neue Simulation entsteht mit `npm run neu-sim <slug>` (`docs/sim-integration.md`); 1–3 sind darin schon angelegt.

## 9. Sitzung und Stand je Sim

**Sitzung wählen** macht die `ToolSessionBar` für jede Sim selbst: Beim Öffnen fragt sie die Lehrkraft einmal je Tab nach Klasse/Kurs (oder »Ohne Sitzung weiter«). Eine Seite mit eigener Wahl gibt `wahl` oder `sitzung` mit, dann fragt die Leiste nicht.

**Lernende** bekommen den Zugang zur Sitzung über den Kontext, nicht als Prop:
- über Code/QR setzt `/play/simulation/<code>` ihn,
- wer `/simulationen/<slug>` direkt öffnet, landet in der offenen Sitzung der eigenen Klasse bzw. des Kurses (`SimSitzungAuto`, `/api/tool-sessions/fuer-mich`).

**Was eine Sim tun muss, damit die Lehrkraft sieht, was die Lernenden machen:**

**Gemeinsame Helfer** (nicht je Sim neu bauen):
- `useSimStand(slug, leer, aktuell)` (`hooks/useSimStand.ts`): eigener Stand `S` mit `log`, je Sitzung im Browser gemerkt und gemeldet; `aendern(s => mitLog(s, text, ok))`.
- `useStandMelden(slug, aktuell)` + `simAnsicht({ aufgaben, spiele, rang })` (`lib/simStand.ts`): fertige Form für Aufgaben (richtig/Versuche), Spiele (Bestwert) und Erkunden; Unterkomponenten melden über `useSimMelden()`.
- Geometrie-Blätter: `MatheStandGeben` + `useMelden()` (`components/mathe/MatheStand.tsx`), Ansicht `matheAnsicht` (`lib/mathe-stand.ts`).

1. In der Komponente den Stand melden:
   ```tsx
   const zugang = useSimZugang();
   useMeinStand(zugang, { aufgaben, log }, aktuellerReiter);
   ```
   - `daten` ist ein kleines JSON (wenige kB): je Aufgabe Ergebnis und Versuche, Punkte, geschaffte Stufen.
   - `log`: die letzten Ereignisse, höchstens 50, je `{ zeit: ISO, text: "37 + 45 = 82", ok: true }`. Ältere fallen vorne heraus.
   - `aktuell`: was gerade offen ist (»Üben: Subtrahieren«), höchstens 120 Zeichen.
2. In `lib/<slug>/sitzung.ts` die `SitzungAnsicht` beschreiben: `spalten` (Kennzahlen), optional `aufgaben` + `geschafft` (Matrix), `rang`, und `log: d => liste(d, "log") as LogEintrag[]` für den aufklappbaren Verlauf.
3. Die Seite gibt sie der Leiste mit: `<ToolSessionBar tool="slug" title="…" ansicht={meineAnsicht()} />`.
4. Lehrkräfte melden keinen Stand (`useSimZugang()` ist für sie leer); Tests mit gemocktem `useMeinStand` prüfen, was gemeldet wird.

## 10. Tipps und Begleiterin

`components/begleiterin/Tipp.tsx`, `components/begleiterin/Begleiterin.tsx`

Die Begleiterin (Pixelfigur unten rechts) steht in jedem Werkzeug und unter `/play`. Ausnahmen: Host-/Beamer-Seiten und die Werkzeuge in `OHNE_BEGLEITERIN` (`lib/begleiterin.ts`, derzeit die Umfrage `barometer`). Sie kommt aus der `AppShell`, kein Werkzeug baut sie selbst ein. Ein Klick auf sie zeigt die Kurzhilfe (`hilfe` im Manifest, sonst `lib/featureHelp.ts`) und den Wiki-Eintrag zum Feature. In der Seitenleiste schaltet ihr Gesicht sie an (farbig) und aus (grau). Unten in ihrem Menü wählt man ihr Aussehen: »Pixel« oder »Gezeichnet« (`aussehen` im Kontext, `components/begleiterin/LexiFigur.tsx`). Die Begleiterin und die (?)-Hilfe zeigen sie über `LexiFigur`, damit sie zur Wahl passt; Pixel-Welten (Bestiarium, Play-Along-Tanz) behalten die Pixelfigur.

**Tipps einer Sim** laufen über `<Tipp>`, nicht über eine eigene Zeile:

```tsx
<Tipp text={hinweis} titel="✋ Noch nicht">
  <p className="text-sm font-bold text-amber-600">✋ {hinweis}</p>
</Tipp>
```

- Ist die Begleiterin an, sagt sie den Tipp in ihrer Sprechblase, und an der Stelle erscheint nichts.
- Ist sie aus, steht `children` in der Sim (ohne `children` eine schlichte Zeile »💡 text«).
- `text` leer oder `null` heißt: kein Tipp. Die Sprechblase geht dann wieder weg.
- Seiten ohne Werkzeug-Slug im Pfad sagen ihr mit `useBegleiterFeature(slug)`, welches Werkzeug läuft (so macht es `/play/simulation/<code>`).
- Lösungen, die erst nach einem Klick auf »💡 Tipp« erscheinen sollen, bleiben hinter dem Knopf. Erst der aufgedeckte Tipp kommt in `<Tipp>`.

**Hilfe anbieten, wenn jemand festhängt:** `useHilfeAngebot` (`components/begleiterin/useHilfeAngebot.ts`). Die Sim entscheidet, wann jemand festhängt (Fehlversuche, Richtzeit, Hilfestufe), die Begleiterin fragt mit Ja/Nein:

```tsx
useHilfeAngebot({
  wann: fehler >= 3 && !geschafft,
  schluessel: aufgabe.id,              // je Schlüssel höchstens einmal fragen
  text: "Soll ich dir den Weg vorführen?",
  ja: "▶ Ja, zeig's mir",
  onJa: vorfuehren,                    // dieselbe Aktion wie der Knopf der Sim
});
```

Die Knöpfe der Sim (»Vorführen«, »Hinweis anzeigen«) bleiben stehen; ist die Begleiterin aus, fragt niemand. Im Prüfungsmodus `wann` falsch lassen.

**Was sie spielt** regelt die Begleiterin selbst: Tipps und Fragen kündigt sie mit »Hi! Listen!« an, nimmt die Sim einen Tipp zurück, freut sie sich, bei »Ja« nickt sie, bei »Nein« freut sie sich mit. Eine Sim baut dafür nichts. Für einen eigenen Moment (Aufgabe gelöst, Überraschung) ruft sie `zeige(aktion)` aus `useBegleiterin()`:

```tsx
const { zeige } = useBegleiterin();
useEffect(() => { if (geschafft) zeige("freuen"); }, [geschafft, zeige]);
```

Aktionen: `AKTIONEN` in `lib/begleiterin.ts` (hallo, hiListen, blaettern, freuen, staunen, nicken, erklaeren, nachdenken, schwindelig, aufwachen, umschauen). Neue Bilder und Animationen entstehen in `scripts/begleiterin/zeichne.py`, nicht von Hand im Sheet.

**Rundgang durch ein Blatt:** Lexi führt Schritt für Schritt durch eine Sim und sagt, worauf man achten soll; die Lernenden bestimmen das Tempo, die Lehrkraft muss nicht jeden Schritt vorsagen. Sie ist keine Fragen-Maschine, sie erklärt nur.

- Inhalt: `src/module/<slug>/lexi.json` (`rundgaenge` → `schritte` mit `titel`, `text`, `achte`, optional `bei`, `ton`). Ein Rundgang mit `ort` erscheint nur auf diesem Blatt, einer ohne überall. Texte kurz halten (zwei, drei Sätze), in der Ansprache der Sim (»du«), nur Text: keine HTML-Tags, Links oder Formeln mit Backslash. `lib/lexi/rundgang.ts` wirft alles weg, was nicht passt.
- Anschluss in der Sim: `useLexiOrt(blatt)` einmal im Kopf der Sim, `useLexiEreignis()` für `geloest:<id>`/`erkundet:<zähler>`. Meldungen an die Sitzung (`melden`) leitet man dafür weiter, es gibt keine zusätzlichen Meldungen nur für Lexi.
- Verstellte Regler, Auswahlfelder, Schalter und Farbwähler merkt Lexi **von selbst** (`geaendert:<kennung>`, `lib/lexi/aenderung.ts`); die Sim baut dafür nichts ein. Ein Schritt kann mit `"bei": "geaendert:qualitaet"` darauf warten, und beim ersten Verstellen je Regler staunt sie kurz mit. Gemeldet wird nur, *was* verstellt wurde, nie der Wert; Textfelder und Zahlenfelder bleiben außen vor. Das gilt nur im Inhaltsbereich (`<main>`).
  - Die Kennung kommt aus `data-lexi="…"`, sonst `aria-label`, sonst dem `<label>`-Text ohne den angezeigten Wert, sonst `name`/`id`; klein, Umlaute ausgeschrieben (»JPG-Qualität« → `jpg-qualitaet`). Ohne stabilen Namen wird nichts gemeldet.
  - Zwei gleich beschriftete Regler auf einem Blatt, oder ein Name, den man nicht ändern will, bekommen `data-lexi="…"`. `data-lexi="aus"` an einem Element oder Umfeld schaltet die Meldung ab (Prüfungen, Umfragen).
  - Eigene Steuerungen (Canvas, SVG-Ziehen) kennt der Hörer nicht; die Sim meldet sie mit `useLexiEreignis()` selbst: `lexi(ereignisName("geaendert", "…"))`.
- Bedienung: ein Klick auf Lexi, dann »🧭 <Rundgang>«. »Weiter«/»Zurück« im eigenen Tempo; Schalter »🔊 Vorlesen« (Sprachausgabe des Browsers, Standard aus) und »⚡ Weiter, wenn ich etwas tue« (nur Schritte mit `bei`, Standard aus), je Person gemerkt. Ein Tipp der Sim geht vor, der Rundgang kommt danach zurück. Verdeckt die Blase etwas, lässt sie sich nach links schieben.

## 11. Unterrichtssperre: `components/unterricht/`

Kein Werkzeug baut dafür etwas selbst.

- **»🔒 Klasse binden«** (`KlasseBindenKnopf`, `BindenDialog`) steckt in `SitzungKopf` und im ☰ der `ToolSessionBar`. Ein Host mit eigenem Aufbau (Caputh) setzt den Knopf selbst.
- **`StundeLeiste`** ist die Leiste der Lehrkraft; sie kommt aus der `AppShell` und steht über jeder Seite, solange eine Stunde läuft.
- Bei Lernenden sorgen `StundeProvider` und `StundeTor` in der `AppShell` für Wächter, »alle hierher« und Schwarzbild.
- **Neue Werkzeugseite mit Pfad ≠ Slug:** in `lib/unterricht/pfade.ts` eintragen, sonst greifen weder Verfügbarkeit noch Sperre richtig.
