# Plan: Vokabeltrainer (`vokabeln`)

Status: **Entwurf, wartet auf Freigabe**. Nichts davon ist gebaut.
Stand 2026-12-15. UI-Texte und Bezeichner bleiben deutsch.

## 1. Ziel

Kein Frage-Antwort-Abfrager, sondern ein Trainer, der
1. pro Lernender:m und pro Wort/Lücke **mitschreibt**, was sitzt und was nicht (Fehler *und* Antwortzeit),
2. Schwaches **öfter und früher** wieder fragt, Sicheres seltener, aber **immer ein paar Erfolgserlebnisse** einstreut,
3. neben Wörtern auch **Sätze mit Lücken** übt (Konjugation, Deklination, Artikel, Präpositionen …) und so Grammatik abdeckt,
4. den üblichen TT-Weg geht: Satz wählen/importieren/exportieren/bearbeiten → Sitzung → QR/Dashboard,
5. in **Caputh** (4 Antwortfelder), TaskCrawler und den Frage-Spielen als Fragequelle auftaucht.

## 2. Was die Forschung hergibt (und was daraus folgt)

Belegt in der Recherche (Quellen unten) bzw. aus Standardwissen der Lernpsychologie; die Zeile sagt, was davon ich heute nachgeschlagen habe.

| Befund | Folge fürs Design | Quelle |
|---|---|---|
| **Abrufen schlägt Wiederlesen** (Testing-Effekt, mehrere Meta-Analysen). | Jede Karte ist eine Abrufaufgabe, nie »nur anzeigen«. Neue Wörter werden einmal gezeigt, dann sofort abgefragt. | Rowland 2014, Adesope 2017 (nachgeschlagen) |
| **Verteilen schlägt Massieren**; Abrufen + Abstand sind die zwei »erwünschten Schwierigkeiten«. | Wiedervorlage nach wachsenden Abständen, nicht als Block. | Meta-Analyse zu spaced retrieval (nachgeschlagen); Cepeda 2006/08, Bjork (Standardwissen, nicht heute geprüft) |
| **FSRS** (Stabilität/Schwierigkeit/Abrufwahrscheinlichkeit) sagt Erinnern deutlich besser voraus als SM-2/Leitner: niedrigerer Log-Loss in 99,6 % von 9 999 Anki-Sammlungen. Wie viel Aufwand es spart, ist **nicht gesichert** (25 % stammt aus einem Blog). | FSRS-artiges Gedächtnismodell als Kern, nicht Leitner-Kästen. Keine Zahlenversprechen. | Open-spaced-repetition-Benchmark (nachgeschlagen) |
| **Half-Life-Regression** (Duolingo): Gedächtnis zerfällt exponentiell, Halbwertszeit je Wort aus der Übungshistorie, fast halber Fehler gegenüber Leitner. | Bestätigt das Prinzip »Stärke je Wort + Zerfall«. Der Fehler- und Zeit-Verlauf je Wort ist das Merkmal. | Settles & Meeder 2016 (nachgeschlagen) |
| Individuelle Unterschiede und die **Genauigkeit beim Üben** zählen mehr als die genaue Länge des Abstands (Klassenstudie, Verbflexion, 3,5 vs. 7 Tage). | Kein Feintuning der Abstände. Wichtiger: Fehler sofort korrigieren und gezielt wiederholen. Grobe Standardabstände reichen. | Kasprowicz, Marsden & Sephton 2019 (nachgeschlagen) |
| Wörter brauchen **viele Begegnungen**; Häufigkeit zuerst; **Flüssigkeit** (schnell abrufbar) ist ein eigenes Lernziel (Nations »fluency strand«). | Antwortzeit ist Signal für Stärke (langsam = noch nicht automatisiert). Satzvorlagen sortierbar nach Häufigkeitsstufe. | Nation (nachgeschlagen; die Zeit-Folgerung ist meine Ableitung, nicht seine Aussage) |
| Erzeugen/Selbst-Tippen ist stärker als Wiedererkennen; Wiedererkennen ist leichter und entlastet Anfänger. | **Übungsleiter:** neu/schwach = Auswahl aus 4, mittel = Rückrichtung Auswahl, stabil = Eintippen, sehr stabil = Lücke im Satz. Aus der Stärke folgt die Form. | Standardwissen; Vergleich Wiedererkennen/Abruf im Vokabelkontext **nicht** nachgewiesen gefunden |
| Beim Üben von Flexion hilft das **Lemma als Hilfe** neben der Lücke; gute Ablenker sind **echte flektierte Fehlformen**, keine zufälligen Wörter. | Lücken tragen `lemma` und `kategorie`; Ablenker für Grammatiklücken sind typische Fehlformen (»goed«, falscher Fall). | Revita, AGReE (nachgeschlagen) |

Bewusst offen: Ob 4-aus-n besser ist als Eintippen für **Anfänger in Klasse 5/6**, ist eine Unterrichtsentscheidung. Deshalb stellt die Lehrkraft den Modus je Sitzung um (Abschnitt 6).

## 3. Lernmodell

### 3.1 Was wird einzeln verfolgt?

Eine *Spur* ist eine Kombination aus **Eintrag × Richtung**:

- `fremd→deutsch` (verstehen), `deutsch→fremd` (selbst sagen/schreiben): zwei getrennte Spuren, weil sie verschieden schwer sind und sich verschieden vergessen.
- eine Lücke im Satz ist eine eigene Spur.

Je Spur im Lernstand (JSON, ca. 40 Byte):

```
s   Stabilität (Tage, bis Abrufwahrscheinlichkeit auf 90 % fällt)
d   Schwierigkeit 1–10
t   Zeitpunkt der letzten Antwort
n   Antworten, l = Fehlversuche (lapses)
rt  gleitender Median der Antwortzeit (ms)
h   letzte 8 Ergebnisse (wie in karten_lernen.py)
v   Verwechslungen {Eintrag-id: Anzahl}
```

### 3.2 Note aus Richtigkeit **und** Zeit (keine Selbstbewertung)

Kinder drücken nicht ehrlich »schwer/leicht«. Die Note leitet das System selbst ab:

| Note | Bedingung |
|---|---|
| Nochmal (Fehler) | falsch, oder Lösung aufgedeckt |
| Schwer | richtig, aber Tippfehler (Abstand 1), Hilfe benutzt oder **deutlich langsamer als die eigene Normalzeit** |
| Gut | richtig in normaler Zeit |
| Leicht | richtig und deutlich schneller als die eigene Normalzeit |

»Normalzeit« ist **pro Person, pro Aufgabenform und pro Antwortlänge** (gleitender Median, Log-Zeit), nicht eine feste Sekundenzahl. Eintippen dauert länger als Anklicken, und ein langsamer Typ soll nicht dauernd »schwer« bekommen. Die Schwellen (z. B. > 1,5× / < 0,6× Median) sind **Startwerte, die ich nach echter Nutzung nachstelle**, nicht aus einer Studie.

### 3.3 Zeitplanung

Kern: FSRS-artiges Modell mit den **Standardparametern**. Eine Anpassung je Person lohnt sich erst nach etwa tausend Antworten, die Schüler:innen nicht erreichen.

Entscheidung A (siehe Abschnitt 9): `ts-fsrs` als Bibliothek (MIT-Lizenz, soweit ich weiß; **vor dem Einbau prüfen**, ebenso Größe und ob sie zu Next dieser Version passt) oder eigene schlanke Umsetzung der Formeln mit Referenztests. Das ist reine Rechnung in `lib/vokabeln/gedaechtnis.ts`.

Zusätzlich **Prüfungstermin** (optional je Sitzung): Die Lehrkraft nennt das Datum der Vokabelarbeit, die Wunsch-Behaltensquote steigt und die Abstände werden so gekappt, dass alles vorher noch einmal dran kommt.

### 3.4 Wie die Übungsrunde zusammengestellt wird (»Mix«)

Standardlänge 15 Karten oder 5 Minuten. Zusammensetzung:

| Anteil | Quelle | Zweck |
|---|---|---|
| ca. 50 % | **fällig**: niedrigste Abrufwahrscheinlichkeit zuerst | Behalten |
| ca. 25 % | **Problemspuren** (≥ 3 Fehler, hohe Schwierigkeit, langsam, oft verwechselt) | gezielt üben |
| höchstens 5 neue | nur, wenn der Rückstand klein ist | Fortschritt |
| mindestens 20 % | **Erfolgskarten**: sichere Spuren (R > 90 %), bevorzugt die, die bald fällig würden | Motivation, kein verschenkter Aufwand |

Regeln:
- **Starten und enden mit einer Erfolgskarte** (der letzte Eindruck zählt für die Lust aufs nächste Mal).
- **Falsch heißt wiederkommen in derselben Runde**: nach 2–3 Karten, dann nach ca. 8, bis sie zweimal richtig war. Das ist kein neuer Zeitplan, sondern Wiedererlernen im Block, erst dann geht die Spur zurück in den Tagesplan.
- Nicht zweimal dasselbe Wort hintereinander, Richtungen und Lektionen mischen (Interleaving).
- **Leech-Schutz:** Eine Spur mit vielen Fehlern wird nicht endlos gefragt. Ab dem Grenzwert bekommt sie eine **Hilfe** (Eselsbrücke der Lehrkraft, Beispielsatz, Hörprobe) und erscheint in der Lehrkraft-Liste »Hier hakt es«.

Nur der Mix (`lib/vokabeln/mix.ts`) ist reine Funktion von (Lernstand, Satz, jetzt, Zufall) → Warteschlange. Gut testbar, wie `karten_lernen.waehle`.

### 3.5 Grammatik-Auswertung

Jede Lücke hat eine `kategorie` (z. B. `simple-past-unregelmaessig`, `artikel-dativ`, `plural`, `steigerung`, `preposition-ort`). Zusätzlich zur Spur je Lücke wird **je Kategorie** Trefferquote und Zeit aggregiert. So sieht die Lehrkraft nicht nur »Satz 14 schwach«, sondern »Past Simple unregelmäßig: 41 %«. Bei der Auswahl wird **zuerst die schwache Kategorie** gewählt, dann der am längsten nicht gesehene Satz darin, damit nicht der Satz, sondern die Regel gelernt wird.

**Fehlertyp** wird erkannt, wenn möglich: entspricht die Antwort einem bekannten Ablenker (»goed«) → dieser Fehler; Abstand ≤ 1 → Tippfehler; sonst »unbekannt«. Das füllt die Verwechslungsliste und die Lehrkraft-Auswertung.

## 4. Inhalt: Satz (Lektion) und Datenformat

Neue Tabelle `vokabel_saetze` nach dem Muster `lueckentext_sets`/`karten_saetze` (JSON-Blob, Bibliothek für alle Lehrkräfte, teilbar). Die Sitzung hängt daran: `ToolSession.ref_id` zeigt darauf (`REF_TOOLS`), genau wie bei `karten`.

```json
{
  "version": 1,
  "titel": "Unit 3 – At the zoo",
  "fach": "Englisch",
  "von": "en", "nach": "de",
  "einheiten": ["Unit 3 A", "Unit 3 B"],
  "eintraege": [
    { "id": "w1", "fremd": "elephant", "deutsch": ["Elefant"], "art": "nomen",
      "artikel": "der", "formen": ["elephants"], "bsp": "The elephant is big.",
      "bspDeutsch": "Der Elefant ist groß.", "einheit": "Unit 3 A",
      "hilfe": "klingt wie »Elefant«", "stufe": 1 }
  ],
  "luecken": [
    { "id": "g1", "satz": "Yesterday we {{1}} to the zoo.", "uebersetzung": "Gestern sind wir in den Zoo gegangen.",
      "luecken": [{ "nr": 1, "antwort": "went", "alternativen": [], "lemma": "go",
                    "typ": "form", "kategorie": "simple-past-unregelmaessig",
                    "ablenker": ["goed", "gone", "go"] }] }
  ]
}
```

- `typ`: `form` (Lemma gegeben, flektierte Form eintippen), `wahl` (aus 4 wählen), `wort` (Funktionswort frei: Artikel, Präposition, Pronomen).
- `deutsch` ist eine **Liste**, weil mehrere Übersetzungen richtig sind. Alle zählen.
- Mehrere Lücken je Satz sind erlaubt.
- Prüfung (`lib/vokabeln/satz.ts` + Spiegel `api/vokabel_satz.py`, Muster wie `zettelbombe_satz`): alle Fehler auf einmal, Grenzen (≈ 400 Einträge, ≈ 300 Lücken), ids eindeutig.

### Import / Export / Bearbeiten
- **Import:** JSON, **CSV/TSV** (`fremd;deutsch;artikel;beispiel`, auch aus Excel, Quizlet, Anki-Export), KI-Vorlage (Muster `vorlage_ki.py`: Prompt, den Lehrkräfte in eine KI geben und das JSON zurückholen), Zeilenliste zum Einfügen (»elephant = Elefant«).
- **Export:** JSON, CSV, Anki-TSV, **druckbare Vokabelliste** (PDF/Word, wie beim Karteikarten-Builder), Karteikarten-Satz (Wort ↔ Übersetzung).
- **Editor:** Tabelle für Wörter (Zeile = Wort, Spalten wie oben, Massenfüge), Satzeditor mit Klammer-Markierung (»Yesterday we [went](go) to the zoo.« → Lücke mit Lemma-Hilfe), Prüfanzeige je Zeile, Vorschau der Übungsformen.
- Bibliothek: eigene, geteilte, kopieren, löschen; wie bei den Lückentexten.

## 4a. Lehrwerke, Kapitel und das wachsende Wörterbuch

Der Unterricht läuft nach Lehrbuch: mit jedem Kapitel kommen neue Wörter und neue Grammatik dazu, und besonders in den unteren Klassen soll **nur Bekanntes** vorkommen. Deshalb ist die Ordnung nicht »ein Satz = eine Liste«, sondern eine Kette.

```
Sprache (en, fr, es, …)
  └ Lehrwerk (»Band«, mit Jahrgang, optional Vorgänger-Band)
      └ Kapitel 1, 2, 3 … (geordnet; je Kapitel: Wörter, Grammatikthemen, Übungssätze)
```

- **Sprache** ist eine Datei `data/vokabeln/sprachen.json`, kein Code: Name, Symbol, Sprachcode für die Sprachausgabe (`en-GB`, `fr-FR`, `es-ES`), Sonderzeichen-Leiste (é è ç œ, ñ ¿ ¡ …), Artikelsystem (le/la/les, el/la/los), Voreinstellung für Akzent-Toleranz und eine Startliste von Grammatik-Kategorien. **Weitere Sprachen = ein Eintrag** (Latein, Türkisch, Polnisch …); im Editor zusätzlich »Andere Sprache« mit Name und Code. Startumfang: Englisch, Französisch, Spanisch.
- **Lehrwerk** (`vokabel_lehrwerke`): Titel, Sprache, Jahrgang (z. B. 7), optional `vorgaenger` (Band 2 baut auf Band 1 auf), geteilt ja/nein. Verlagsnamen sind nur Freitext des Titels.
- **Kapitel** = ein `VokabelSatz` mit `lehrwerk_id`, `kapitel_nr` (Reihenfolge), `kapitel_titel`. Einzelne Listen ohne Buch bekommen ein automatisches Lehrwerk »Eigene Sätze«.
- **Kapitel für Kapitel anlegen:** Ein Lehrwerk darf mit **null Kapiteln** starten. Im Lehrwerk steht immer »＋ Kapitel hinzufügen« (leeres Kapitel, importiertes Kapitel als JSON/CSV/KI-Antwort, oder Kopie eines vorhandenen). Nummer und Titel schlägt TT vor (nächste Nummer), die Reihenfolge lässt sich später ändern. Die Lehrkraft baut das Buch also mit dem Unterricht auf: Kapitel 3 kommt erst dazu, wenn die Klasse dort ankommt. Nichts verlangt, dass das Buch vollständig ist; das Wörterbuch und die Freischaltung wachsen mit.
- **Bibliothek sortiert** nach Sprache → Jahrgang → Lehrwerk → Kapitel; Filter und Suche.
- **Bekanntes Wörterbuch bis Kapitel N** (`woerterbuch(lehrwerk, bis)`) wird **berechnet, nicht gespeichert**: alle Einträge der Kapitel 1…N (plus aller Vorgänger-Bände), je Wort mit dem Kapitel, in dem es zuerst vorkam. Dasselbe gilt für die **Grammatik bis Kapitel N** (`grammatik: [{id, name, beispiel}]` je Kapitel, z. B. »Present Simple«, »plural -s«, »pretérito indefinido«).

### Was das im Trainer ändert

- **Freischalten nach Buchfortschritt:** Die Sitzung hat die Einstellung »Kapitel bis …«. Die Lehrkraft schiebt sie weiter, wenn die Klasse im Buch weiterkommt. Neue Wörter kommen nur aus den freigeschalteten Kapiteln; ältere Kapitel laufen als Wiederholung automatisch mit (der Mix wählt nach Fälligkeit, siehe 3.4). Der Wortschatz wächst also mit der Klasse.
- **Ablenker nur aus Bekanntem:** Falsche Antworten in Auswahlfragen (Trainer und Caputh) kommen ausschließlich aus dem Wörterbuch bis zum aktuellen Kapitel. Kein Kind sieht ein unbekanntes Wort als Option.
- **Sätze prüfen auf Unbekanntes:** Der Editor zeigt je Satz »Unbekannte Wörter: …« (Satzwörter gegen Wörterbuch + Formen + Allowlist der Sprache für Eigennamen, Zahlen, Satzzeichen). Das ist ein **Hinweis, kein Sperrriegel**: Flexion im Französischen und Spanischen führt zu Fehlalarmen, deshalb pflegen Einträge eine `formen`-Liste, und die Lehrkraft kann Wörter mit einem Klick als bekannt markieren.
- **Mein Wörterbuch** (Reiter 📖 für Lernende): alle bisher bekannten Wörter nach Kapitel, durchsuchbar, Stärke als Farbpunkt, Kapitel-Wortschatz druckbar (PDF/Word, kumulativ oder nur neu).
- **Lernstand je Person und Lehrwerk** (nicht je Kapitel): `vokabel_lernstaende(student/teacher/guest, lehrwerk_id, spuren, kategorien, tage)`. So bleibt ein Wort über Kapitel und Schuljahr hinweg dieselbe Spur, und Band 2 sieht, was in Band 1 sicher war.
- **Dashboard** zusätzlich: Beherrschung **je Kapitel** (»Kap. 3: 78 % fest, Kap. 4: 31 %«), welche alten Kapitel verblassen, und der Stand im Verhältnis zu »Kapitel bis …«.

### Datenformat für ein ganzes Lehrwerk

Neben dem Einzelkapitel (Abschnitt 4) gibt es eine Mehrkapitel-Datei mit demselben Prüfschema:

```json
{ "version": 1,
  "lehrwerk": { "titel": "Beispielbuch 1", "sprache": "en", "jahrgang": 5, "vorgaenger": null },
  "kapitel": [
    { "nr": 1, "titel": "Unit 1 – Hello",
      "grammatik": [{ "id": "to-be", "name": "to be", "beispiel": "I am Tom." }],
      "eintraege": [ … ], "luecken": [ … ] },
    { "nr": 2, "titel": "Unit 2 – My family", … }
  ] }
```

### Export für KI (LLM)

Ziel: Lehrkräfte wählen Bücher/Kapitel und füttern damit eine KI, damit sie **Sätze, Texte oder Übungen nur mit bekanntem Wortschatz** schreibt, und holen das Ergebnis wieder in den Trainer.

Exportdialog (Reiter ✏️ Sätze → »⬇ Exportieren«):

| Auswahl | Optionen |
|---|---|
| **Umfang** | Lehrwerk(e) ankreuzen; Kapitel von … bis …; »nur dieses Kapitel« oder **»kumulativ: alle bisher bekannten Wörter bis hier«** (inkl. Vorgänger-Bände) |
| **Inhalt** | Wörter · Grammatikthemen · Beispielsätze · Übungslücken · Lehrernotizen/Eselsbrücken (standardmäßig aus) |
| **Format** | **Vollständig (JSON)** zum Wiedereinlesen · **Wörterbuch für KI (JSON, kompakt)** · **Wörterbuch als Textliste** (eine Zeile je Wort, spart Platz) · CSV · Anki-TSV · druckbare Liste |

Das KI-Format (`wortschatz.json`) enthält nur Inhalt, **nie Personendaten oder Lernstände**:

```json
{ "sprache": "en", "jahrgang": 5, "stand": "bis Kapitel 3",
  "woerter": [{ "fremd": "elephant", "deutsch": ["Elefant"], "art": "nomen", "formen": ["elephants"], "kap": 3 }],
  "grammatik": ["to be", "Present Simple (I/you/we/they)", "plural -s"],
  "regeln": ["Verwende nur Wörter aus 'woerter' (plus Eigennamen und Zahlen).",
             "Nutze nur die Grammatik aus 'grammatik'."] }
```

- Auf Wunsch liegt ein **fertiger Prompt** dabei (Text zum Kopieren): Aufgabe, Regeln, **das Importschema der Trainer-Sätze** und die Aufforderung, nur JSON zu liefern. Die KI-Antwort geht per »Importieren« zurück ins Kapitel; die Unbekannt-Prüfung zeigt sofort, wo die KI doch fremde Wörter benutzt hat.
- Anzeige »≈ 4 200 Tokens« und Warnung bei großer Auswahl; Vorschlag, auf die Textliste auszuweichen.
- Hinweis im Dialog, was an eine externe KI geht (Wortschatz, keine Schülerdaten). Der Export ist eine Datei zum Herunterladen; TT sendet selbst nichts an eine KI.
- Der kumulative Export ist zugleich die Grundlage der **KI-Vorlage** im Editor.

**Urheberrecht:** Wortlisten aus Schulbüchern sind oft Verlagsinhalt. TT liefert keine mit. Die Bibliothek ist **standardmäßig nicht geteilt**; Teilen ist eine bewusste Entscheidung der Lehrkraft mit Hinweis. Ob das für eure Schule so reicht, ist eine Frage an die Schulleitung, nicht an mich.

## 5. Oberfläche (nach `docs/styleguide.md`)

Seite `app/aktivitaeten/vokabeln/page.tsx` (`RequireAccount` + `ToolSessionBar tool="vokabeln"`), Komponente mit `SimKopf`, Reiterleiste:

| Reiter | Wer | Inhalt |
|---|---|---|
| 📖 **Wörterbuch** | Lernende | alles bisher Bekannte, nach Kapitel, mit Stärke, druckbar (4a) |
| 🎯 **Üben** | Lernende | Mix-Runde; je Karte: Wort/Lücke, Antwortform, Rückmeldung (richtig/fast/falsch + Lösung + Beispielsatz), 🔊 (Browser-Sprachausgabe, keine Dateien), Fortschrittsbalken der Runde, Rundenende mit »das war gut« / »das üben wir nochmal« |
| 📊 **Mein Stand** | Lernende | Wörter in Stufen (neu / lernen / sicher / fest), Problemwörter, Serie, Grammatik-Kategorien als Balken |
| ✏️ **Sätze** | Lehrkraft | Bibliothek, Editor, Import/Export |
| 🧑‍🏫 **Klasse** | Lehrkraft | über die Schublade der `ToolSessionBar` (Dashboard/Auswertung), nicht als eigener Baustein |

- Keine eigene Kopf-, Sitzungslisten- oder Teilnehmertabelle (Styleguide). Sitzung über `ToolSessionBar`; Dashboard-Spalten über `lib/vokabeln/sitzung.ts` (`SitzungAnsicht`), Zeilen über einen `SitzungQuelle`-Adapter, weil der Lernstand in eigenen Tabellen liegt (der 16-kB-Stand von `useMeinStand` reicht für 200+ Spuren nicht).
- Tipps und Hilfeangebote über `<Tipp>` und `useHilfeAngebot` (»Soll ich dir eine Eselsbrücke zeigen?« nach 3 Fehlern an derselben Spur). Lexi freut sich am Rundenende (`zeige("freuen")`).
- Eingabe auf dem Handy: große Auswahlfelder, Tastatur nur beim Eintippen, Sonderzeichen-Leiste (é, ñ, ß …) für das Zielsprachen-Tippen.

## 6. Sitzung, QR, Verfolgung

- `ToolSession` mit `tool_slug="vokabeln"`, `ref_id` = Satz. Code/QR, Klasse/Kurs, Gastzugang, Teilen kommen von der `ToolSessionBar`.
- **Einstellungen je Sitzung** (`ToolSession.settings`): **Lehrwerk, Kapitel von … bis … (»freigeschaltet bis«)**, Richtung(en), Modus (nur Auswahl / Auswahl + Eintippen / Auto nach Stärke), Rundenlänge, Anteil Erfolgskarten, neue Wörter pro Runde, Prüfungstermin, Tippfehler tolerieren, Artikel mitprüfen.
- **Lernstand** in neuer Tabelle `vokabel_lernstaende` (Muster `KartenLernstand`; **Schlüssel ist das Lehrwerk, nicht das Kapitel**, siehe 4a: `lehrwerk_id`, `student_id | teacher_id | guest_id`, `spuren` JSON, `kategorien` JSON, `tage` JSON). Er bleibt **über Sitzungen hinweg** erhalten: wer mit Konto übt, behält seinen Stand für denselben Satz, auch im nächsten Schuljahr, bis die Aufbewahrungsregeln (`retention.py`) greifen. Gäste ohne Konto: Stand nur in dieser Sitzung/diesem Browser (vermutlich so wie beim Kartenquiz; prüfen).
- **Wo wird gerechnet?** Antwort prüfen, Note bilden, Zeitplan: **im Browser** (`lib/vokabeln/`, schnell, auch bei schlechtem WLAN, ein Algorithmus nur einmal). Der Browser schickt gebündelt `PUT /api/vokabeln/{code}/stand` (nach jeder Runde und alle ~10 Antworten). Der Server prüft Form und Größe und bildet daraus das Dashboard. Das ist für Üben vertretbar (es gibt nichts zu gewinnen). Für Caputh-Fragen und Wettbewerb prüft weiter der Server (Abschnitt 8).
- **Lehrkraft sieht** (Dashboard-Tabelle + aufklappbares Log + Auswertung als CSV/PDF/DOCX):
  - je Person: Wörter fest/lernend/Problem, Grammatik-Quote, Zeit heute, Serie, »zuletzt geübt vor …«
  - **je Wort über die Klasse**: Fehlerquote, Medianzeit, häufigste Verwechslung (»X statt Y«), Leech-Liste
  - **je Grammatik-Kategorie über die Klasse**
  - wer geübt hat und wer nicht (Hausaufgaben-Kontrolle).
- Bestenliste: eher nicht in Phase 1 (Vergleiche setzen Schwache unter Druck). Statt dessen persönliche Serie und Klassenziel (»Wir haben zusammen 400 Wörter gefestigt«), falls ihr das wollt.

## 7. Einbau in TT (nach `docs/sim-integration.md`)

Der Handover zur Modularisierung ist **geplant, nicht gebaut** (Stand 2026-12-14). Bis dahin die klassischen Stellen, danach ein `modul.json`. Ich baue so, dass der Wechsel mechanisch ist (Rechnung nur in `lib/vokabeln/`, Seite dünn).

| # | Stelle | Eintrag |
|---|---|---|
| 1 | `api/tool_catalog.py` | `CatalogTool("vokabeln", "🔤 Vokabeltrainer", "🔤", "aktivitaeten", …)` |
| 2 | `api/routers/tool_sessions.py` | in `SESSION_TOOLS` und `REF_TOOLS = {"vokabeln": VokabelSatz}` |
| 3 | `app/play/simulation/[code]/page.tsx` | `TOOLS`-Eintrag (Schülerseite per QR) |
| 4 | Übersicht `app/aktivitaeten/page.tsx` | Karte |
| 5 | `app/aktivitaeten/vokabeln/page.tsx` | Seite |
| 6 | `lib/faecher.ts` | Englisch, Französisch, Latein, Spanisch, Deutsch |
| 7 | `lib/featureHelp.ts` | Kurzhilfe (Lexi) |
| 8 | `README.md`, `features.yml`, Wiki-JSON | Eintrag |
| 9 | TaskCrawler | `exitgame_katalog.WERKZEUGE["vokabeln"]`, `SIM_STATIONEN`, `OBJEKT_FUER_SIM` (Objekt z. B. `buch`/`tafel`) |
| 10 | Backend | `api/vokabel_satz.py`, `api/routers/vokabeln.py`, `models.py` (`VokabelLehrwerk`, `VokabelSatz` = Kapitel, `VokabelLernstand`), Migration, `data/vokabeln/sprachen.json` |
| 10a | Wörterbuch/Export | `lib/vokabeln/woerterbuch.ts` (kumulativ, Unbekannt-Prüfung), `lib/vokabeln/export.ts` (JSON, KI-Format, Textliste, Prompt) |
| 11 | Frontend-Rechnung | `lib/vokabeln/{satz,gedaechtnis,mix,antwort,ablenker,sitzung}.ts` + vitest |
| 12 | Tests | `test_tool_sessions.py`, `faecher.test.tsx`, `SimVorgaben.test.tsx`, eigene |

Hinweise: Die `quellen/register.ts` ist nur nötig, wenn wir Wortlisten mitliefern (Häufigkeitslisten, Lizenz prüfen). Beispielsätze liefere ich selbst, keine Fremdlisten.

## 8. Anbindung an andere Werkzeuge

**Caputh (4 Antwortfelder, wie gewünscht).** Zwei Stufen:

- **Stufe 1 (empfohlen, klein):** Im Caputh-Editor »Fragen aus Vokabelsatz …« (Lehrwerk, Kapitel von … bis …): Wörter und Lücken werden zu normalen `single`-Fragen mit 4 Antworten (richtig + 3 gute Ablenker, **nur aus dem Wörterbuch bis zum gewählten Kapitel**, plus Verwechslungen/Fehlformen). Frageformen: »Was heißt *elephant*?«, »Wie sagt man *Elefant*?«, »Yesterday we ___ to the zoo (go)« mit vier Formen. Es ändert **keinen** Caputh-Code im Spielablauf; `content.quelle = {satz, eintrag}` bleibt an der Frage hängen, damit später Ergebnisse zurückfließen könnten. Ablenker sind zum Erzeugungszeitpunkt festgelegt (Lehrkraft kann sie ändern).
- **Stufe 2 (später):** eigener Fragetyp `vokabel`, der bei jedem Spiel frische Ablenker zieht und Ergebnisse eingeloggter Schüler:innen in deren Lernstand schreibt (»Caputh zählt als Übung«). Das ist spürbar aufwendiger (Serverprüfung, Zuordnung zur Person, Wettbewerbsverzerrung) und nur sinnvoll, wenn Stufe 1 genutzt wird.
- Zusätzlich möglich ohne Aufwand: `q.sim = {tool:"vokabeln", config:{…}}`, damit eine Frage das Trainer-Fenster als Hilfsmittel öffnet (der Mechanismus existiert, braucht nur den Station-Eintrag).

**Zettelbombe / Knall-Duell / Minen-Quiz / Wissenswand:** Export als Frage-Antwort-Paare (`{frage, antwort}` wie `zettelbombe_satz`), also ein Knopf »Als Zettelbombe-Vorlage«. Das Minen-Quiz hat schon eine eigene Schwierigkeitsregelung (`lib/minenquiz/dda.ts`, Fehler + Zeit); die lasse ich unangetastet.

**Karteikarten-Builder:** Export Wort ↔ Übersetzung als Kartensatz (ein Klick) für gedruckte Karten und die Lern-HTML.

**TaskCrawler:** Station mit `vorgabe` (fester Satz, feste Einheit, nur Auswahl, Anzahl Karten), Aufgabe gilt als gelöst bei Quote ≥ x.

**Lückentext:** bleibt eigenständig (lange Texte mit Wortbank, Live-Raum). Trainer-Lücken sind kurz, einzeln und werden einzeln verfolgt. Ein Import »Lückentext → Trainer-Lücken« ist möglich (Lücken sind dort bereits `{{id}}` mit `answer`), aber nicht Phase 1.

## 9. Entscheidungen, die ich dir überlasse

Mit meiner Empfehlung. Jede lässt sich später ändern, aber A–C prägen die Datenhaltung.

| | Frage | Empfehlung |
|---|---|---|
| A | Zeitplanung: **FSRS-artig** (Bibliothek `ts-fsrs` oder eigene Formeln) oder die bestehende **Fuzzy-Bedarfsregel** aus `karten_lernen.py` erweitern? | FSRS-artig. Besser belegt, Zerfall pro Wort statt Faustregel. Die Fuzzy-Regeln bleiben für den Kartenquiz. |
| B | **Ein** Werkzeug (Wörter + Lücken) oder zwei (Vokabeln, Grammatik)? | Eins. Gleiche Engine, ein Lernstand, ein QR. Reiter/Filter trennen die Sicht. |
| C | Rechnen im **Browser** (Üben) oder auf dem Server? | Browser für Üben, Server für Caputh/Wettbewerb. |
| D | Gäste ohne Konto: Stand nur lokal oder gar nicht? | Lokal, ohne Übertrag. Dauerhafte Verfolgung nur mit Konto (Datenschutz). |
| E | Antwortzeit als Signal ja/nein? | Ja, aber nie sichtbar als Wertung (»du warst langsam«); nur für Planung und Lehrkraft-Auswertung. |
| F | Bestenliste? | Nein in Phase 1. |
| G | Lernstand je **Lehrwerk** (Wort bleibt über Kapitel und Band dieselbe Spur) oder je Kapitel? | Je Lehrwerk. |
| H | Unbekannte-Wörter-Prüfung: Hinweis oder harte Sperre? | Hinweis (Flexion macht Fehlalarme), mit »als bekannt markieren«. |
| I | Sprachen: JSON-Datei plus »Andere Sprache« im Editor, oder Verwaltung in der Admin-Oberfläche? | JSON-Datei zuerst; Admin-Oberfläche nur bei Bedarf. |
| J | Bibliothek: standardmäßig geteilt oder privat (Verlagsinhalte)? | Privat, Teilen bewusst mit Hinweis. |

## 10. Reihenfolge

Je Phase lauffähig und testbar, jeweils kleine Commits mit gezieltem Staging.

1. **Kern ohne Oberfläche:** `lib/vokabeln/` (Satzprüfung, CSV-Import, Antwortvergleich mit Tippfehlern/Umlauten/Artikel, Gedächtnismodell, Mix, Ablenker) mit vitest, inkl. Szenarien (»nach 3 Fehlern kommt das Wort in dieser Runde wieder«, »Mix enthält ≥ 20 % Erfolgskarten«, »Rückstand drosselt neue Wörter«).
1a. **Wörterbuch-Kern:** `woerterbuch.ts` (kumulativ bis Kapitel N über Vorgänger-Bände, erster Auftritt je Wort, Unbekannt-Prüfung mit Formen/Allowlist) und `export.ts` (KI-Format, Textliste, Prompt, Token-Schätzung), getestet mit einem kleinen Beispielbuch je Sprache (en, fr, es, **frei erfunden, keine Verlagsinhalte**).
2. **Lehrwerk- und Kapitel-Bibliothek:** Tabellen, Router, Sortierung Sprache → Jahrgang → Lehrwerk → Kapitel, Editor, Import/Export (Einzelkapitel und Mehrkapitel-Datei, KI-Rückimport), `sprachen.json`, Beispielsätze (Englisch + eine Grammatikreihe).
3. **Üben (Lernende):** Mix-Runde, Übungsleiter, Lücken, Mein Stand, lokal gespeichert.
4. **Sitzung und Verfolgung:** `ToolSession`, `vokabel_lernstaende`, Stand-Sync, `sitzung.ts`, Dashboard/Auswertung, Play-Ansicht, Problemlisten.
5. **Einbau:** Karte, Fächer, Hilfe, Wiki, README/features.yml, TaskCrawler-Station.
6. **Caputh Stufe 1, Zettelbombe-/Karteikarten-Export.**
7. **Später:** Caputh Stufe 2, Lern-HTML offline, KI-Vorlage verfeinern, Lückentext-Import, Sprachausgabe-Feinschliff.

Risiken: (1) Der Mix muss sich **gut anfühlen**, das lässt sich nur mit echten Kindern prüfen; die Schwellenwerte brauche ich als Einstellungen, nicht als Konstanten. (2) Datenschutz bei dauerhafter Verfolgung: Aufbewahrung in `retention.py` aufnehmen. (3) Parallel laufende Sitzungen: Dateien dieser Sim sind neu, aber die Register-Dateien (`tool_catalog.py`, `tool_sessions.py`, `play/…/page.tsx`) sind Brennpunkte, daher kleine, gezielte Commits.

## Quellen

- Open-Spaced-Repetition-Benchmark: https://expertium.github.io/Benchmark.html
- Anki-Dokumentation zu FSRS: https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm
- Settles & Meeder 2016, Half-Life Regression: https://aclanthology.org/P16-1174/
- Rowland 2014, Testing-Effekt (Meta-Analyse): https://pubmed.ncbi.nlm.nih.gov/25150680/
- Kasprowicz, Marsden & Sephton 2019, Modern Language Journal: https://eprints.whiterose.ac.uk/141710/
- Revita / AGReE (Lückenübungen, Ablenker): https://arxiv.org/pdf/2212.01711, https://arxiv.org/pdf/2210.16302
- Nation, Vier-Stränge-Rahmen und Wortlisten: Zusammenfassungen, nicht im Original gelesen
