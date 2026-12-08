# Prüfauftrag: Wesen einer Region prüfen, übersetzen, mit Spielinhalt füllen

Das Bestiarium ist ein Sammelspiel für Schülerinnen und Schüler um 12 Jahre (Klasse 5–7)
in einer deutschen Schulplattform. Jedes Wesen wird auf einer Kachelkarte getroffen,
seine Karte gesammelt und seine Wiki-Seite gelesen. Alles gibt es auf Deutsch und Englisch.

## Eingabe

`eingabe_<region>_<n>.json`: eine Liste. Je Eintrag:
- `id`: Schlüssel des Wesens (bleibt unverändert)
- `eintrag`: Grunddaten aus der Weltliste (Entwurf, meist aus dem Gedächtnis geschrieben, NICHT geprüft)
- `spiel`: Spieldaten (Werte, Klasse, Begegnung `encounter`, Kartentext `background`, bei manchen schon `wiki`)

## Auftrag je Wesen

1. **Prüfen.** Lies mindestens eine verlässliche Seite (englische oder deutsche Wikipedia,
   sonst eine volkskundliche/museale Quelle) per WebFetch. Gleiche Herkunft, Kultur,
   Eigenschaften und Geschichten ab. Falsches korrigieren, Unbelegtes weglassen oder als
   »es heißt« kennzeichnen. Nur URLs in `quellen` eintragen, die du wirklich gelesen hast.
   Findest du nichts Verlässliches: `quellen: []` und in `korrekturen` sagen, was unklar bleibt.
2. **Texte schreiben**, Deutsch und Englisch, einfache Sprache für 12-Jährige, sachlich,
   respektvoll gegenüber lebenden Religionen und indigenen Traditionen. Keine Gewaltdetails,
   nichts Sexuelles (Incubus/Succubus u. ä.: »ein Nachtgeist, der Menschen im Schlaf quält«).
3. **Spielinhalt** wie unten.

## Ausgabe

Schreibe `<region>_<n>.json` (gleicher Ordner, z. B. `village_3.json`), UTF-8, echte
Umlaute (keine `\u`-Escapes), als Objekt `{ "<id>": { ... }, ... }` mit genau diesen Feldern:

```json
{
  "name": { "de": "Heinzelmännchen", "en": "Heinzelmännchen" },
  "hintergrund": { "de": "≤ 140 Zeichen, Kartentext", "en": "≤ 140 chars" },
  "wiki": {
    "de": { "summary": "1–2 Sätze", "origin_and_history": "…", "stories_and_traits": "…", "today": "…", "think_about_it": "eine Frage zum Nachdenken" },
    "en": { "summary": "…", "origin_and_history": "…", "stories_and_traits": "…", "today": "…", "think_about_it": "…" }
  },
  "quellen": ["https://de.wikipedia.org/wiki/…"],
  "korrekturen": "was am Entwurf falsch/unbelegt war, sonst \"\"",
  "fsk": null,
  "fsk_grund": "",
  "begegnung": "help",
  "quiz": [
    { "frage": { "de": "…", "en": "…" }, "antworten": { "de": ["richtig", "falsch", "falsch"], "en": ["…", "…", "…"] } },
    { "frage": { "de": "…", "en": "…" }, "antworten": { "de": ["…", "…", "…"], "en": ["…", "…", "…"] } }
  ],
  "spur": { "de": "Gerücht, das ein Dorfbewohner erzählt, ohne den Namen zu nennen (1 Satz)", "en": "…" },
  "gruss": { "de": "erster Satz des Wesens bei der Begegnung, passend zum Charakter", "en": "…" },
  "raetsel": null,
  "hilfe": null,
  "gespraech": null
}
```

- Wiki-Abschnitte je 2–4 Sätze. Vorhandenes `spiel.wiki` (englisch) prüfen und als Grundlage nehmen.
- `quiz`: zwei Fragen, die man **nur mit der Wiki-Seite** beantworten kann. Die erste Antwort ist
  immer die richtige (das Spiel mischt). Falsche Antworten plausibel, nicht albern.
- `fsk`: `null`, `12` oder `16` nach eigener Einschätzung des Textes, den du geschrieben hast
  (der Entwurf steht in `spiel.fsk`). 16 nur, wenn das Wesen ohne verstörende Inhalte nicht
  erklärbar ist. Grund in `fsk_grund`.
- `begegnung`: übernimm `spiel.encounter` (`talk`, `help`, `riddle`, `duel`, `legendary_duel`,
  `by_alignment_roll`). **Ausnahme:** Figuren einer heute gelebten Religion, die keine heiligen
  Wesen sind (Teufel, Satan, Iblis, Qareen, Dschinn des Islam …), bekommen `riddle` statt
  `duel`; schreib das in `korrekturen`. Nicht mehr verehrte Mythenfiguren bleiben, wie sie sind.

Je nach Begegnung (bei `by_alignment_roll` **raetsel UND hilfe** füllen):

- `raetsel` (für `riddle`, `by_alignment_roll`): ein klassisches Volks- oder Denkrätsel, das das
  Wesen stellt, passend zu ihm. Schwierigkeit nach `spiel.stats.int`: 0–3 leicht, 4–6 mittel,
  7–9 schwer (für 12-Jährige lösbar). Die erste Antwort ist richtig.
  `{ "frage": {de,en}, "antworten": {de:[3], en:[3]}, "geloest": {de,en}, "falsch": {de,en} }`
  (`geloest`/`falsch` = Satz des Wesens danach).
- `hilfe` (für `help`, `by_alignment_roll`): eine kleine Bitte. Der Gegenstand MUSS einer aus
  dieser Liste sein (`gegenstand` = Kennung):
  `brei` (Schüssel Brei), `milch` (Kanne Milch), `brot`, `honig`, `apfel`, `kraeuter` (Heilkräuter),
  `kerze`, `laterne`, `werkzeug` (Hammer), `wolle` (Wollknäuel), `korn` (Kornsack), `blume`,
  `glocke`, `schluessel`, `muenze`, `ei`, `fisch`, `holz` (Feuerholz).
  Achtung bei Wesen, die Geschenke übel nehmen (Brownie: keine Kleidung!).
  `{ "gegenstand": "brei", "bitte": {de,en}, "dank": {de,en} }`
- `gespraech` (für `talk`, heilige Wesen): 2–3 kurze, respektvolle Sätze, mit denen sich das Wesen
  bzw. eine Hüterin/ein Hüter seiner Tradition vorstellt; danach stellt das Spiel die Quizfragen.
  `{ "saetze": [ {de,en}, {de,en} ], "dank": {de,en} }`. Bei heiligen Wesen spricht besser
  eine Person aus der Tradition als das Wesen selbst.
- `duel`/`legendary_duel`: `raetsel`, `hilfe`, `gespraech` bleiben `null`.

## Regeln

- Kein Wesen auslassen, `id` exakt übernehmen. Gültiges JSON (prüfe mit
  `python -c "import json;json.load(open('<datei>',encoding='utf-8'))"`).
- Nur in deine Ausgabedatei schreiben. Keine anderen Dateien ändern, kein git (kein stash,
  add, commit, checkout).
- Am Ende kurz melden: Anzahl, welche Wesen ohne Quelle blieben, welche Begegnung/FSK geändert wurde.
