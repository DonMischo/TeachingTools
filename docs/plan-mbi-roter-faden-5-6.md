# Plan: Roter Faden MBI 5/6 – vom ersten Klick zum eigenen Spiel

Status: **Entwurf**, Stand 2026-12-18. Gebaut sind: EVA-Lückentext in zwei Teilen, Blatt EVAS in der PC-Werkstatt, Stufen in den Spielalgorithmen, Lexi-Rundgänge, die Suchwerkstatt (Sim `suche`, fünf Blätter inkl. »Suche gegen KI«) die Schreibwerkstatt (Sim `schreibwerkstatt`) und die Medienarten in Geschichte der Medien (Profil und Spiel »Wer sendet, wer zahlt?«). Geplant ist der Rest aus Abschnitt 5.

Grundlage: Lehrplan Medienbildung und Informatik 2026 (Erprobungsfassung), Klassenstufen 5/6, alle 44 Ziele der Sach- und Methodenkompetenz. Regelschule und Gymnasium sind hier bis auf zwei Formulierungen gleich. Die Einordnung der Sims stammt aus `features.yml` und dem Code, nicht aus einem Unterrichtsversuch.

## 1. Die Idee

Jede Einheit liefert ein Stück für **ein eigenes Scratch-Spiel**. Wer am Ende der 6. Klasse das Spiel vorstellt, hat alle Lernbereiche durchlaufen. Text und Präsentation sind kein eigener Kurs, sondern Planung und Vorstellung des Projekts.

## 2. Was fehlt

| Stand | Ziele |
|---|---|
| ✅ Sim: mit vorhandenen Sims abgedeckt | 37 |
| 🟡 teilweise: Ansatz vorhanden, etwas fehlt | 2 |
| 📁 Projekt: gehört in echte Programme, keine Sim nötig | 5 |
| 🔴 Lücke: nichts vorhanden | 0 |

1. **Suchen im Netz** war die große Lücke und ist mit der Suchwerkstatt geschlossen (info-01 bis info-06).
2. **Texte gestalten** geht im Schreibraum nur zum Teil: Tabellen, Schriften, Formatvorlagen und ein Inhaltsverzeichnis fehlen (Abschnitt 5).
3. **Geräte anschließen** (Peripherie) gibt es nur beim Raspberry Pi in der PC-Werkstatt. Am echten Gerät geht es besser.
4. **Kleinere Stücke:** Urheberrecht für Jüngere, direktes Gespräch gegen Chat. Medienarten sortieren (öffentlich-rechtlich/privat, nur ansehen/mitmachen) ist mit dem Spiel »Wer sendet, wer zahlt?« in Geschichte der Medien gebaut.

## 3. Der Faden

### Klasse 5

| Nr. | Einheit | Wochen | Womit | Ergebnis fürs Spiel | Ziele |
|---|---|---|---|---|---|
| 1 | **Ankommen am PC** | 5 | Belehrung PC-Raum (TaskCrawler), **Maus-Führerschein** Teil 1 und 2, Tippen (ab jetzt 5 Minuten zum Stundenbeginn) | Ordner »Mein Spiel« mit Unterordnern, sauber benannt | sys-03, sys-05, sys-07, sys-08 |
| 2 | **Von der Höhle zum Handy** | 4 | **Geschichte der Medien** (Zeitreise, Eilbote, Wer war zuerst?, Wer sendet, wer zahlt?), Challenge oder TaskCrawler dazu, Zeitstrahl »MBI Media«, Lückentext Medienarten | Welt des Spiels: Jede·r wählt eine Epoche als Schauplatz | ges-01, ges-02 |
| 3 | **Was ist ein Computer?** | 4 | PC-Werkstatt: erst **EVAS**, dann Erkennen und Bauen; Lückentexte EVAS (1) und Hardware/Software/Netzwerk (2); Maus-Führerschein Teil 3, Schichtenmodell (Einsteiger, ab Kl. 6 gedacht, deshalb von der Lehrkraft vorgeführt) für das Netzwerk, echtes Gerät anschließen | EVAS-Karte des Spiels: Taste → Regel → Bild und Ton → Punktestand | sys-01, sys-02, sys-04, sys-06 |
| 4 | **Genau sagen, was passieren soll** | 5 | Algorithmen-Werkstatt: Automat, Code-Abenteuer Welt 1–4 | Handlungskarte: Was tut meine Figur, Schritt für Schritt? | algo-01, algo-02, algo-03 |
| 5 | **Bilder aus Zahlen** | 7 | Digitale Bilder (Pixel & Bits, Farben, Auflösung, Codieren, Bildfunk), Stellenwerttafeln (Bit-Fall, Geheimbotschaft), Pixel-Studio | Eigene Figur mit Laufbildern, als Scratch-Figur exportiert | sys-04, gest-05, gest-06, gest-07, gest-08, gest-09, gest-10 |
| 6 | **Die Figur läuft** | 4 | Koordinaten-Lauf (x und y), dann **Scratch**: Figur laden, mit Pfeiltasten bewegen | Erste Szene: eigene Figur läuft durch die eigene Welt | algo-05 |

Summe: 29 von 36 Wochen, der Rest ist Puffer. Die Wochen sind geschätzt; die Zahl der Stunden je Woche steht nicht im Lehrplan und fehlt hier noch.

### Klasse 6

| Nr. | Einheit | Wochen | Womit | Ergebnis fürs Spiel | Ziele |
|---|---|---|---|---|---|
| 7 | **Handy, Chat und ich** | 5 | Maus-Führerschein Teil 4, **Höllenpost**, **Stille Post 3000**, Medientagebuch, Hacking-Spiele (Phishing-Check, Passwort-Knacker) | Chat-Regeln fürs Team; Fair-Karte: keine Kauf-Fallen im Spiel | ges-02, ges-03, ges-04, komm-01, komm-02, komm-03, komm-04, komm-05, komm-06 |
| 8 | **Finden und prüfen** | 5 | **Suchwerkstatt** (neu) mit »Suche gegen KI«, KI-Werkstatt »Sprachmodell«, Markieren & Bearbeiten (Quellen), »Echt oder bearbeitet?« | Geräusche, Bilder und Fakten fürs Spiel, mit Quellenliste | info-01, info-02, info-03, info-04, info-05, info-06, info-07, gest-02, gest-13 |
| 9 | **Regeln fürs Spiel** | 4 | Code-Abenteuer Welt 5, aus Welt 6–8 nur die leichten Level (schwer für 5/6: 6-1, 7-1 bis 7-3, 8-2 bis 8-4); Flussdiagramm ohne die Aufgaben 6 und 7; Spielalgorithmen, Stufe »Einsteiger« (Springen, Parallax, Labyrinthe) | Spielregeln als Flussdiagramm: Wann gewonnen, wann verloren? | algo-02, algo-03, algo-04 |
| 10 | **Projekt planen (Text)** | 4 | **Schreibwerkstatt** (neu) mit Überschriften, Tabellen und Formatvorlagen, Markieren & Bearbeiten (Lektionen), Diagramm-Werkstatt (Mindmap, Ablauf) | Spielkonzept, 2 Seiten: Idee, Figuren, Regeln, Aufgaben im Team, Quellen; kurzer Pitch vor der Klasse | gest-01, gest-02, gest-03, gest-04 |
| 11 | **Das Spiel bauen** | 8 | **Scratch** zu zweit; Startprojekte `springen-einfach.sb3`, `parallax-dorf.sb3`; Pixel-Studio für Nachschub | Spielbare Fassung, von einem anderen Team getestet | algo-04, algo-05 |
| 12 | **Spielemesse (Präsentation)** | 4 | Präsentationsprogramm; Umfrage oder Exit Ticket für die Rückmeldung | Vorstellung mit 5 Folien, danach spielen alle alles | gest-11, gest-12, gest-13, gest-14 |

Summe: 30 von 36 Wochen, der Rest ist Puffer. Die Wochen sind geschätzt; die Zahl der Stunden je Woche steht nicht im Lehrplan und fehlt hier noch.

### KI läuft mit

KI ist kein eigener Block, sondern taucht dort auf, wo sie hingehört. Alles außer dem letzten Schritt läuft ohne echten KI-Dienst. Den Chat (AIS.chat) öffnet nur die Lehrkraft per QR-Code.

| Einheit | KI-Moment | Womit |
|---|---|---|
| 4 Genau sagen | Ein Algorithmus folgt Regeln, eine KI lernt aus Beispielen. Wo liegt der Unterschied? | KI-Kompass »Mensch oder Maschine?«; KI-Werkstatt »Lernen: Zeichnen & Erkennen« |
| 5 Bilder | Kann man sehen, ob ein Bild von einer KI stammt? | KI-Kompass »Echt oder KI?« (Übung am Bildschirm) |
| 7 Handy und Chat | Was darf nie in einen Chat mit einer KI? | KI-Kompass »Was nie in die KI gehört«, »Daten sind das Futter« |
| 8 Finden und prüfen | **Suchmaschine oder KI?** Die eine zeigt Fundstellen, die andere schreibt wahrscheinliche Wörter. Beide Antworten prüfen | KI-Werkstatt »Sprachmodell« (Wörter raten lassen); Suchwerkstatt, Teil »Suche gegen KI« |
| 10 Projekt planen | Rückmeldung zur Spielidee holen und angeben, wo KI geholfen hat | KI-Kompass »Mein erster Prompt« mit AIS.chat, Vorlage im Portfolio |

In der KI-Werkstatt sind »Trainieren«, »Attention« und »Zwei Neuronen« für 5/6 zu schwer.

### Echte Dateien

In jeder Einheit entsteht eine Datei, die in den Ordner »Mein Spiel« auf der Festplatte oder dem USB-Stick kommt. So wird Dateiverwaltung (sys-07, sys-08) über zwei Jahre geübt und nicht nur einmal erklärt.

| Einheit | Datei | Woher |
|---|---|---|
| 1 | Urkunde als PDF | Maus-Führerschein |
| 3 | `EVAS-….md` | PC-Werkstatt, EVAS, »Mein Spiel«: speichern **und wieder öffnen** |
| 5 | Figur als `.png` und `.sprite3` | Pixel-Studio |
| 6, 11 | Spiel als `.sb3` | Scratch |
| 9 | Regeln als Bild | Diagramm-Werkstatt |
| 10 | Spielkonzept als `.docx` oder `.pdf` | Schreibwerkstatt (siehe Abschnitt 5) |
| 12 | Vorstellung als `.pptx` oder `.odp`, dazu PDF | PowerPoint oder Impress, das einzige Programm außerhalb von TT neben Scratch |

In Chrome und Edge fragt die EVAS-Karte nach Ordner und Dateiname, aber nur über https oder localhost. Sonst landet sie im Ordner »Downloads« und wird von dort verschoben. Auch das ist Übung.

### Lexi hilft mit

Alle Sims des Fadens haben jetzt Rundgänge, bis auf Pixel-Studio, Hacking-Spiele und den Koordinaten-Lauf (die Rundgänge der übrigen Sims entstehen in einer eigenen Sitzung). Lexi führt Schritt für Schritt durch ein Blatt, und die Lehrkraft hat Zeit für einzelne Kinder.

### Hinweise

**Reihenfolge am Anfang:** Teil 1 des Maus-Führerscheins kommt vor der Zeitreise, weil man dort schon klicken und ziehen muss. Danach folgen Geschichte der Medien und EVAS.

**Über den Lehrplan hinaus:** Für 5/6 verlangt er einfache Algorithmen in einer grafischen Umgebung. Ein Computerspiel zu programmieren steht erst in Klasse 10. Deshalb gibt es Einheit 11 in drei Stufen:

- **Basis:** Figur fängt fallende Dinge, Punkte zählen.
- **Mittel:** Springen und Hindernisse, ausgehend von `springen-einfach.sb3`.
- **Profi:** mehrere Level, Parallax-Hintergrund, Ideen aus Regel-Labor und den Stufen »Fortgeschrittene« und »Profis« der Spielalgorithmen.

**Scratch** ist nicht in TT enthalten und muss auf den Schulrechnern laufen (Programm oder Webseite). Snap! läuft lokal in TT, ist aber in der Grundeinstellung nur für Lehrkräfte frei.

**Klikk** bleibt für »Social Media« in 7/8. Es läuft nur als ganze Schulwoche und zeigt schwere Fälle (Mobbing, gefährliche Challenges). Für 5/6 deckt der Maus-Führerschein Teil 4 die Risiken kindgerecht ab.

## 4. EVA wird EVAS (gebaut)

Was am alten Lückentext `data/lueckentext_examples/EVA_new.json` störte:

- Der Lehrplan verlangt EVA**S** mit Speicherung, dazu Hardware, Software **und Netzwerke**. Netzwerke fehlen, und der Titel nennt nur EVA.
- Beim Zuordnen sind acht von zwölf Begriffen doppeldeutig: Eine Maus ist Eingabe **und** Hardware. Wer »Hardware« einträgt, bekommt trotzdem »falsch«.
- Die Aufgabenstellung nennt die Lösungswörter der ersten Lücken im selben Text.
- Es bleibt beim Benennen. Niemand sieht, wie Daten durch das Gerät laufen.

**Der Lückentext** hat jetzt zwei Teile: `EVA_new.json` (E, V, A, S an einem Computerspiel) und `Hardware_Software_Netzwerk.json`. Kein Begriff ist mehr doppeldeutig, und die Aufgabenstellung verrät nichts. Beide müssen unter Aktivitäten → Lückentexte einmal hochgeladen werden.

**Das Blatt EVAS** in der PC-Werkstatt lässt die Kinder das Prinzip erleben:

1. **Ausprobieren:** auf der echten Tastatur tippen, und der Buchstabe läuft sichtbar durch Prozessor, Arbeitsspeicher und Grafikkarte zum Monitor. Nach dem Ausschalten ist nur das Gespeicherte noch da. Jedes Teil lässt sich herausziehen: Wo bleibt das Signal stecken?
2. **Was ist kaputt?** Sieben Fälle: erst testen, dann auf das defekte Teil klicken.
3. **Geräte im Alltag:** Konsole, Fahrkartenautomat, Smartwatch, Handy. Ein Touchscreen zählt als Eingabe und Ausgabe.
4. **Mein Spiel:** dieselben vier Felder für das eigene Scratch-Spiel. Das ist die EVAS-Karte aus Einheit 3, gespeichert als echte Datei.

In 7/8 kommt EVAS mit Sensoren und Aktoren wieder; das Blatt lässt sich dann erweitern.

## 5. Was zu bauen ist

| Rang | Was | Schließt | Für Einheit |
|---|---|---|---|
| 1 | ✅ gebaut: Sim **Suchwerkstatt**: kleines erfundenes Netz, Index selbst bauen, Rangfolge verstellen, Suchaufträge mit Operatoren und Filtern, Treffer bewerten. Dazu **»Suche gegen KI«**: dieselbe Frage an die Suche und an eine vorbereitete KI-Antwort, in der Fehler stecken | info-01 bis info-06 | 8 |
| 2 | ✅ **Schreibwerkstatt** (gebaut, Sim `schreibwerkstatt`): allein schreiben mit der TipTap-Ausstattung des Schreibraums, ohne dessen Editor zu ändern (siehe unten) | gest-01, gest-03, gest-04 | 10 |
| 3 | **Startprojekte für Scratch**: »Figur läuft« und »Fangspiel« als `.sb3` (der Erzeuger in `lib/spielalgo/scratch.ts` ist da) | Einstieg zu algo-05 | 6, 11 |
| 4 | ✅ gebaut: Sortierspiel **Medienarten** in Geschichte der Medien (»Wer sendet, wer zahlt?«), dazu die Medienart im Profil jeder Station und im Profil-Duell | ges-01 | 2 |
| 5 | **Vorlagen**: Spielkonzept, Medientagebuch, Fair-Karte, Bewertungsbogen | gest-01, gest-03, gest-11, ges-04 | 7, 10, 12 |

**Zur Schreibwerkstatt:** Der Schreibraum hat schon viel davon: Überschriften in drei Stufen, Listen, Ausrichtung, Markieren, Bilder und den Export als Word, PDF und Markdown. Er ist aber fürs gemeinsame Schreiben gedacht, und die Schriftfarbe zeigt dort, wer etwas geschrieben hat. Für die Schreibwerkstatt fehlte (inzwischen gebaut; Schriften und Farben je Formatvorlage aus festen Listen, Bilder als Data-URI in der Datei):

- allein schreiben, ohne Raum und Code; Datei öffnen und speichern (`.md`)
- Tabellen, wenige Schriften, wenige Textfarben
- Gliederung: Kapitel und Abschnitte aus `#` und `##`, daraus ein Inhaltsverzeichnis; ein Schalter zeigt den Markdown-Text dahinter
- Formatvorlagen: »Überschrift 1« einmal ändern, und alle Kapitel ändern sich mit (gest-03)
- Rechtschreibung über die Prüfung des Browsers, dazu eine Übung »Was die Prüfung nicht findet« (gest-04)

Schriften und Farben kennt Markdown nicht. Sie gehören deshalb in die Formatvorlage des Dokuments und nicht an einzelne Wörter. Das passt zum Lehrplan, der genau diese Trennung verlangt.

Der Faden selbst braucht keine neue Seite: Die Lehrplankarten für MBI liegen schon als Vorlage im Curriculinator (`frontend/public/curriculum/mbi_thueringen.json`); er kann Einheiten, Wochen und Sims als Material aufnehmen.

## 6. Alle Ziele im Einzelnen


### Den Medienalltag reflektieren

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| ges-01 | Medienarten charakterisieren | ✅ Sim | Geschichte der Medien: Profil je Station (Publikum, Reichweite …, dazu rezeptiv/interaktiv, Betreiber und wer zahlt), Profil-Duell, Spiel »Wer sendet, wer zahlt?« (rezeptiv/interaktiv; öffentlich-rechtlich mit Rundfunkbeitrag, privat mit Werbung, Abo, eigene Daten); Lückentext »Medienarten« | 2 |
| ges-02 | Nutzungsmotive und Funktionen von Medien | 🟡 teilweise | Geschichte der Medien (wozu ein Medium diente); Gruppendruck nur in Klikk (7/8) | 2, 7 |
| ges-03 | Allgemeine Risiken der Mediennutzung | ✅ Sim | Maus-Führerschein Teil 4 (Lootbox, Handy nachts …) | 7 |
| ges-04 | Eigene Mediennutzung dokumentieren | 📁 Projekt | Medientagebuch, eine Woche; Auswertung mit Umfrage | 7 |

### Informatiksysteme verstehen und kompetent nutzen

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| sys-01 | Informatiksysteme der Umwelt erkennen | ✅ Sim | PC-Werkstatt, EVAS »Geräte im Alltag« (Konsole, Automat, Uhr, Handy) | 3 |
| sys-02 | Bestandteile nach EVAS beschreiben | ✅ Sim | PC-Werkstatt, EVAS; zwei Lückentexte; Netzwerke: Schichtenmodell (Einsteiger) | 3 |
| sys-03 | Elemente von Benutzeroberflächen | ✅ Sim | Maus-Führerschein Teil 1–3 | 1 |
| sys-04 | Dateitypen und Anwendungen zuordnen | ✅ Sim | Maus-Führerschein »Welche App?«; Digitale Bilder, Spiel Dateiendungen | 3, 5 |
| sys-05 | Handlungsvorschriften am Informatiksystem | ✅ Sim | Maus-Führerschein; die Anmeldung im Schulnetz am echten PC | 1 |
| sys-06 | Peripheriegeräte in Betrieb nehmen | ✅ abgedeckt | PC-Werkstatt: Tastatur, Monitor und Netzwerk am Raspberry Pi. Am echten Gerät gehört es zum Alltag im Raum (Kopfhörer einstecken, Maus anschließen); Treiber installieren entfällt | 3 |
| sys-07 | Dateiverwaltung durchführen | ✅ Sim | Maus-Führerschein »Dateien«, »Speichern & USB-Stick« | 1 |
| sys-08 | Dateiablage und Ordnerstrukturen | ✅ Sim | Maus-Führerschein »Dateien«; danach die eigene Spielmappe | 1 |

### Informationen suchen, recherchieren und bewerten I

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| info-01 | Funktionsweise von Suchumgebungen | ✅ Sim | Suchwerkstatt, ⚙️ So arbeitet eine Suchmaschine (Crawler, Index, Ranking) | 8 |
| info-02 | Suchumgebungen vergleichen | ✅ Sim | Suchwerkstatt, ⚖️ Suchmaschinen vergleichen | 8 |
| info-03 | Merkmale effektiver Suchanfragen | ✅ Sim | Suchwerkstatt, 🔎 Gut suchen (Stichwörter statt Sätze) | 8 |
| info-04 | Suchmethoden und Suchoperatoren | ✅ Sim | Suchwerkstatt, 🔎 Gut suchen (Anführungszeichen, Minus, ODER, site:, intitle:) | 8 |
| info-05 | Suchergebnisse kritisch bewerten | ✅ Sim | Suchwerkstatt: 🕵️ Treffer prüfen (Autor, Datum, Zweck, zweite Quelle) und 🤖 Suche gegen KI; für Bilder »Echt oder bearbeitet?« in Digitale Bilder | 8 |
| info-06 | Suchergebnisse filtern | ✅ Sim | Suchwerkstatt, 🔎 Gut suchen (Filter für Art, Datum, Lizenz) | 8 |
| info-07 | Quellen korrekt angeben | ✅ Sim | Markieren & Bearbeiten, Reiter Quellen | 8 |

### Texte strukturieren und gestalten I

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| gest-01 | Textelemente als Objekte mit Eigenschaften | ✅ Sim | Schreibwerkstatt: Elemente benennen, Tabelle bauen, Gliedern; Schreibraum bleibt fürs gemeinsame Schreiben | 10 |
| gest-02 | Quellenangaben und Zitierregeln | ✅ Sim | Markieren & Bearbeiten, Reiter Quellen | 8, 10 |
| gest-03 | Formatvorlagen verwenden | ✅ Sim | Schreibwerkstatt: Formatvorlagen Text, Überschrift 1–3, Zitat; einmal ändern, alle ändern sich; Übung »Vorlage ändern« | 10 |
| gest-04 | Rechtschreibwerkzeuge nutzen | ✅ Sim | Schreibwerkstatt: Prüfung des Browsers (lang de) und Übung »Was die Rechtschreibprüfung nicht findet« | 10 |

### Bilder bearbeiten

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| gest-05 | Information und Daten bei Rastergrafiken | ✅ Sim | Digitale Bilder, Pixel & Bits | 5 |
| gest-06 | Binärsystem für Rastergrafiken | ✅ Sim | Digitale Bilder; Stellenwerttafeln (Bit-Fall) | 5 |
| gest-07 | RGB-Farbmodell | ✅ Sim | Digitale Bilder, Farben | 5 |
| gest-08 | Auflösung, Farbtiefe, Speicherbedarf | ✅ Sim | Digitale Bilder, Auflösung & Farbtiefe; Spiel Bildfunk | 5 |
| gest-09 | Bilder in Bitfolgen codieren | ✅ Sim | Digitale Bilder, Codieren (Geheimbild) | 5 |
| gest-10 | Rastergrafiken bearbeiten | ✅ Sim | Digitale Bilder (IrfanView-Trainer); Pixel-Studio | 5 |

### Digitale Präsentationen visuell gestalten

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| gest-11 | Gestaltungsgrundsätze für Präsentationen | 📁 Projekt | Vorstellung des Spiels | 12 |
| gest-12 | Präsentationen adressatengerecht gestalten | 📁 Projekt | Vorstellung des Spiels | 12 |
| gest-13 | Urheberrecht und Quellen bei Präsentationen | 🟡 teilweise | Quellen: Markieren & Bearbeiten. Urheberrecht für Kl. 5/6 fehlt | 8, 12 |
| gest-14 | Präsentationen exportieren und teilen | 📁 Projekt | Vorstellung des Spiels (als PDF speichern, teilen) | 12 |

### In digitalen Medienumgebungen handeln I: Kommunizieren

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| komm-01 | Umgangsregeln der Kommunikation | ✅ Sim | Höllenpost »Schutzengel«: aus jeder Rettung wird ein Regelsatz, die Kinder formulieren ihn um und drucken das Plakat »Unsere Chat-Regeln«; live »Teufel gegen Engel« mit Abstimmung der ganzen Klasse über die Regeln; Klassenchat-Fälle in Maus-Führerschein Teil 4 | 7 |
| komm-02 | Face-to-Face und digitale Kommunikation | ✅ Sim | Höllenpost »Teufelslehre« (Tabelle »Gespräch gegen Chat«: Tonfall, Mimik, Nachfragen, der richtige Moment, wer dabei ist); Stille Post 3000 (was ein enger Kanal verliert); Geschichte der Medien (Messenger, Videokonferenz) | 7 |
| komm-03 | Risiken digitaler Kommunikation | ✅ Sim | Maus-Führerschein Teil 4 »Risiken erkennen« | 7 |
| komm-04 | Datenschutz in Kommunikationsmitteln | ✅ Sim | Maus-Führerschein Teil 4 »Berechtigungen«, »Privatsphäre« | 7 |
| komm-05 | Kommunikationsmittel auf Interessen untersuchen | ✅ Sim | Höllenpost »Himmelstor«: vier erfundene Chat-Apps nach Geld, Daten, Mindestalter und Schutz verhören, »wem nützt das?«; Profil-Duell in Geschichte der Medien | 7 |
| komm-06 | Privatsphäre-Einstellungen anwenden | ✅ Sim | Maus-Führerschein Teil 4 »Privatsphäre« | 7 |

### Mit algorithmischen Grundkonzepten kreativ gestalten

| Ziel | Inhalt | Stand | Womit | Einheit |
|---|---|---|---|---|
| algo-01 | Algorithmen in der Lebenswelt | ✅ Sim | Algorithmen-Werkstatt, Automat | 4 |
| algo-02 | Algorithmische Grundbausteine | ✅ Sim | Algorithmen-Werkstatt, Code-Abenteuer | 4, 9 |
| algo-03 | Algorithmische Vorgaben analysieren | ✅ Sim | Code-Abenteuer, Vorhersage-Level | 4, 9 |
| algo-04 | Programmierfehler analysieren | ✅ Sim | Code-Abenteuer, Fehlersuche | 9, 11 |
| algo-05 | Algorithmen grafisch kooperativ umsetzen | 📁 Projekt | Scratch zu zweit; Vorübung: Code-Abenteuer (Blöcke im Scratch-Look) | 6, 11 |

## 7. Später: 7/8 und 9/10

»Alle Sims« heißt hier: alle, die zu MBI passen. Mathematik, Geografie und Naturwissenschaften sind nicht aufgenommen, außer wo sie direkt helfen (Koordinaten-Lauf, Stellenwerttafeln). Diese Sims kommen nach Klasse 6 zum Zug:

- **7/8:** Klikk, KI-Werkstatt und KI-Kompass (jeweils die schweren Teile), Digitale Bilder (Formate, Packen), Daten und Stochastik, Stromkreise, Flussdiagramme.
- **9/10:** Schichtenmodell (Rest), Hacking-Spiele (Rest), Spielalgorithmen (Rest), Regel-Labor, Wellenfunktionskollaps, Fraktales Wachstum.

### Lücken in 7–10, grob

Nur nach Stichworten im Code gesucht, nicht Ziel für Ziel geprüft wie bei 5/6.

| Klasse | Lernbereich | Stand | Was da ist | Was fehlt |
|---|---|---|---|---|
| 7/8 | Tabellenkalkulation | 🔴 | Auswerten und Diagramme in Daten und Stochastik | Arbeiten mit Zellen, Formeln, Bezügen |
| 7/8 | Physical Computing | 🔴 | Vorstufen: Flussdiagramm, Code-Abenteuer, Stromkreise | Sensoren, Aktoren, Roboter, Struktogramme |
| 7/8 | Datenbanken | 🔴 | Datensammeln in Klikk; ein SQL-Rätsel im Hacking | ER-Modell, Einfügen/Ändern/Abfragen |
| 7/8 | Recherche II (mit KI) | 🟡 | KI-Werkstatt, KI-Kompass | Suchalgorithmen, Personalisierung (Suchwerkstatt ausbauen: Ranking ist da, Personalisierung fehlt) |
| 7/8 | Digitale Inhalte veröffentlichen | 🟡 | Digitale Bilder für die Technik | Barrierefreiheit, Rechte; Podcast und Video sind Projekte |
| 7/8 | Social Media | ✅ | Klikk | |
| 9/10 | Große Datenmengen | 🔴 | Daten und Stochastik für die Statistik | automatisch erfassen, aufbereiten, auswerten |
| 9/10 | Meinungsbildung | 🟡 | KI-Kompass (Deepfakes), Faktencheck in Klikk | Filterblasen, Hatespeech |
| 9/10 | Digitale Spielwelten | 🟡 | Spielalgorithmen, Scratch; Lootboxen im Maus-Führerschein | Geschäftsmodelle, Jugendschutz, Spielkultur |
| 9/10 | Netzwerke | 🟡 | Schichtenmodell, Hacking-Spiele | ein Netzwerk selbst aufbauen, virtuelle Räume verwalten |
| 9/10 | Komplexe Dokumente | 📁 | Markieren & Bearbeiten (Quellen), KI-Kompass | gehört ins Schreibprogramm |
