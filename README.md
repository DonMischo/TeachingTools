# TT - Teaching Tools

**TT - Teaching Tools** (früher »Hauspokal«) ist schulweites Punktesystem und Unterrichtsplattform in einem. Lehrkräfte vergeben Punkte an Klassen, die Klassen sammeln in ihren Häusern für den Hauspokal. Dazu kommen Aktivitäten, Simulationen, Unterrichtswerkzeuge, Klassenverwaltung, Kalender und Slideshow. Alles läuft auf dem eigenen Schulserver.

- **Ausführliche Beschreibung aller Funktionen:** [Wiki](https://github.com/DonMischo/TeachingTools/wiki)
- **Maschinenlesbare Feature-Liste:** [features.yml](features.yml)

## Tech-Stack

| Schicht | Technologie |
|---------|-------------|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, TanStack Query, KaTeX, three.js |
| Backend | FastAPI (Python), SQLAlchemy, WebSockets |
| Datenbank | PostgreSQL 17 |
| Betrieb | Docker Compose (Postgres, API, Frontend); LibreOffice im API-Container für PDF-Exporte |

## Schnellstart

Auf dem Host braucht es nur Docker. Das Setup-Skript installiert es bei Bedarf, legt `.env` mit zufälligen Schlüsseln an und startet alle Dienste.

- Windows: `install.bat`
- macOS: `install-macos.command` im Finder doppelklicken (oder `sh install-macos.command`). Fragt Docker oder ohne Docker, installiert per Homebrew, was fehlt (Homebrew selbst, Docker Desktop bzw. Node.js/Python, LibreOffice auf Nachfrage), und ruft dann `install.sh` auf. Blockiert macOS den Doppelklick: Rechtsklick → Öffnen.
- Linux: `sh install.sh`
- Danach: `start` / `stop` (`.bat` bzw. `.sh`)
- Frontend: http://localhost:1339 · API: http://localhost:8000
- Beim ersten Start legt ein Setup-Dialog den ersten Admin und die Klassen an.

**Ohne Docker** (z. B. ohne Adminrechte oder ohne WSL2): `install.bat -NoDocker` bzw. `./install.sh --no-docker`. Unter Windows fragt `install.bat` auch selbst, wenn Docker fehlt. Gebraucht werden Node.js 20+ und Python 3.11+ (Windows: per winget nachinstalliert), PostgreSQL 17 kommt als npm-Paket mit (`desktop/native.js`). Die Datenbank liegt in `.native/`, Python in `.venv/`. `start`/`stop` erkennen den Modus an `TT_MODE` in `.env`. pandoc kommt als Python-Paket mit (`pypandoc_binary`). Für PDF-/ODT-Exporte braucht es LibreOffice, `install.bat` bietet es an (winget) und findet es auch außerhalb des PATH. Unter Linux/macOS als normaler Benutzer starten, PostgreSQL läuft nicht als root.

**Windows-App** (Electron, ohne Docker, ohne Node/Python beim Nutzer): `build.bat` baut `desktop\dist\TT - Teaching Tools Setup *.exe` (Installation pro Benutzer, ohne Adminrechte) und `desktop\dist\win-unpacked\` zum Ausprobieren (`build.bat -NoInstaller` hört dort auf). Der Installer fragt nach dem Port (Standard 1339; ist er belegt, nimmt die App den nächsten freien). Die App startet PostgreSQL, API und Frontend selbst. Schüler·innen erreichen sie im selben Netz unter der Adresse im Fenstertitel. pandoc und die Arbeitsblatt-Schrift sind dabei, für PDF-Exporte nutzt sie ein installiertes LibreOffice (Menü TT zeigt, ob es gefunden wurde). Daten liegen in `%APPDATA%\TT - Teaching Tools`. Zum Bauen: Node.js 20+, git, uv (wird bei Bedarf installiert). `api/` und `data/` kommen aus dem letzten Commit, damit keine lokalen Schuldaten in den Installer geraten.

**Nur Beamer** (persönliche Installation auf dem eigenen Laptop für Beamer oder Smartboard): im Windows-Installer das Häkchen »Nur dieser Rechner« setzen, sonst `./install.sh --beamer` (Linux, ohne Docker) bzw. `install-macos.command` (fragt danach, oder `--beamer`). TT meldet dann ohne Passwort die lokale Lehrkraft »beamer« (Admin) an und lauscht nur auf 127.0.0.1: im Netz ist es nicht erreichbar, Beitritt per Code/QR gibt es nicht. Technisch: `TT_BEAMER=1`; `/api/auth/me` setzt das Anmelde-Cookie nur für Anfragen an localhost. Ohne das Häkchen bzw. bei `install.sh` ohne `--beamer` ist der Modus wieder aus, dann fragt TT nach dem ersten Admin.

**Neue Simulation** (für Entwickler·innen): in `frontend/` `npm run neu-sim <slug> -- --titel "Titel"`. Eine Sim ist ein Ordner mit einem Manifest, Aufbau in [docs/sim-integration.md](docs/sim-integration.md).

**Release der Windows-App:** `release.bat` → [1] nur bauen (wie `build.bat`) oder [2] Release: Version in `desktop/package.json` erhöhen, optional lokal testbauen, committen, Tag `vX.Y.Z` pushen. GitHub Actions (`.github/workflows/desktop-release.yml`) baut dann den Installer und hängt ihn an ein GitHub-Release.

Details, Workshop-Instanz und Gestaltungsregeln: [Wiki → Setup](https://github.com/DonMischo/TeachingTools/wiki/Setup)

---

## Funktionen

### 🏆 Plattform

- **[Hauspokal und Punkte](https://github.com/DonMischo/TeachingTools/wiki/Hauspokal-und-Punkte)** — Live-Häuserdiagramm, Punkte an Klassen, Kurse und Gruppen, Punkte-Leitfaden und Log
- **KI direkt (OpenRouter)** — Lehrkräfte schicken die JSON-Vorlage eines Werkzeugs mit Text, Fotos, Scans oder PDF-Seiten direkt an eine KI (Pilot: Karteikarten), statt sie zu kopieren. Admin → KI: Schalter, Schlüssel, Modellkette (kostenlose Bildmodelle zuerst, bezahlte als Reserve; gedrosselte Modelle werden eine Stunde übersprungen). Vorher bestätigt jede Lehrkraft einmal den Hinweis zu Kinderschutz, personenbezogenen Daten und EU-KI-Verordnung
- **[Mitmachen per Code](https://github.com/DonMischo/TeachingTools/wiki/Mitmachen-per-Code)** — ein Code für alle Werkzeuge (`/play`), QR-Beitritt mit eigenem Zugang oder zeitlich begrenztem Gastzugang, Stand bleibt am Konto
- **[Sitzungsmenü](https://github.com/DonMischo/TeachingTools/wiki/Mitmachen-per-Code#sitzungsmenü)** — Live-Dashboard und Auswertung (CSV, PDF, DOCX) für jedes Werkzeug; eigene Sitzungen mit Kolleg·innen teilen (Vertretung)
- **Unterrichtssperre** — »Klasse binden« in einer Sitzung: angemeldete Lernende sehen nur noch die Werkzeuge der Stunde (auch nicht per Adresse), die Lehrkraft holt sie zum Werkzeug, nimmt weitere dazu und schaltet den Bildschirm schwarz; endet nach 90 Minuten. Sperrt TT, nicht das Gerät
- **[Selbst mitspielen](https://github.com/DonMischo/TeachingTools/wiki/Mitmachen-per-Code#selbst-mitspielen)** — Lehrkraft spielt mit, ohne in Ranglisten oder Hauspunkten aufzutauchen
- **[Erfolge](https://github.com/DonMischo/TeachingTools/wiki/Mitmachen-per-Code#erfolge)** — alle Erfolge aller Werkzeuge auf einer Seite; mit Konto auf jedem Gerät
- **Tickets** (`/tickets`) — Fehler, Wünsche, Verbesserungen und Fragen melden, betroffenes Feature wählen, Dringlichkeit von dringend bis nice to have, Upvotes; Bereich frei wählen oder einen benutzten wiederverwenden; Admins pflegen alles im Board (Karten per Ziehen in Bereiche, Checkliste, Antwort, Zeiterfassung) und tragen Tickets per JSON-Export/-Import zwischen Instanzen (Abgleich ohne Doppelte)
- **Begleiterin** — Pixel-Helferin unten rechts in jedem Werkzeug: sagt Tipps der Sims in Sprechblasen, zeigt Kurzhilfe und Wiki-Eintrag zum Werkzeug und führt in Rundgängen (je Sim eine `lexi.json`, auf Wunsch mit Vorlesen) Schritt für Schritt durch ein Blatt; in der Seitenleiste an- und ausschaltbar
- **Wiki** (`/wiki`) — Seiten in Markdown nach Kategorie, Upload als .md oder .json, JSON-Vorlage mit Markdown-Beispiel, Export je Seite; Startinhalt mit einer Seite je Feature (`data/wiki/tt-wiki.json`), aus dem ☰-Menü jedes Werkzeugs erreichbar

### 🎮 Aktivitäten

- **[Caputh](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#caputh)** — Live-Quiz mit Host-Screen, Team-Modus, Auto-Modus, 3D-Lobby und Siegertreppe mit den Avataren, Szenen statt Bildern (Skizze/Graph, Antwort per Klick), Quiz-Bibliothek und Werkzeugen (Simulationen) je Frage; Vorlage mit wählbaren Fragetypen und Werkzeugen für die KI
- **[Wissenswand](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#wissenswand)** — Quiz-Wand aus Kategorien × Punktwerten am Beamer, alle antworten auf dem eigenen Gerät; Joker, Minuspunkte, Teams, Werkzeuge (Simulationen) und Szenen je Frage, Bearbeiten im Raster, JSON-Import/-Export und KI-Vorlage; läuft auf der Caputh-Sitzung
- **[Zettelbombe](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#zettelbombe)** — Ball aus Fragen: eine Frage wird ausgewickelt, wer die passende Antwort auf dem Zettel hat, meldet sich und liest vor, die Klasse flaggt Falsches, die Lehrkraft bestätigt oder greift ein; JSON-Vorlage mit Import, Export und Editor; Bibliothek der Vorlagen (teilbar), Sitzung je Klasse mit QR
- **[Vokabeltrainer](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#vokabeln)** — Wörter und Sätze mit Lücken üben, kapitelweise je Lehrwerk (Englisch, Französisch, Spanisch, weitere anlegbar); Gedächtnismodell wiederholt Schwieriges öfter und mischt Erfolge unter, wachsendes Wörterbuch, Klassenübersicht, Import/Export auch als Wörterbuch für KI
- **[Karteikarten-Builder](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#karteikarten)** — Lernkarten mit Thema und Fakten bauen, auch mit LaTeX-Formeln (Editor oder JSON-Import/-Export), Karten durchklicken (Aufdecken, Gewusst/Nochmal), sechs Karten je A4-Seite als PDF oder Word drucken oder als eigenständige Lern-HTML-Datei für zu Hause laden; Bibliothek der Sätze (teilbar), Sitzung mit QR und Gastzugang
- **[Bingo](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#bingo)** — eigene Karte je Person, Lehrkraft ruft auf
- **[TaskCrawler](https://github.com/DonMischo/TeachingTools/wiki/TaskCrawler)** — Aufgabenpfad im eigenen Tempo, als Folien, Gebäude, Verlies oder 3D-Welt; Vorlage mit wählbaren Bausteinen und Werkzeugen für die KI
- **[Challenge](https://github.com/DonMischo/TeachingTools/wiki/Challenge)** — Leistungsüberprüfung als Minispiel in zehn Spielarten auf denselben Daten
- **[Lückentext](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#lückentext)** — Wortbank, Freitext oder Multiple Choice, live oder als Übung, PDF-Export
- **[Zeitstrahl](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#zeitstrahl)** — Zeitleisten anzeigen, Ereignisse einsortieren, Fehler finden
- **[Karten](https://github.com/DonMischo/TeachingTools/wiki/Karten)** — selbst gehostete Atlaskarten, Kartensätze, Arbeitsblätter und Kartenquiz; dazu ein Globus zum Gradnetz mit Wende- und Polarkreisen, Klimazonen und Tag/Nacht
- **[Übung](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#übung)** — generierte Matheaufgaben Kl. 1–7 mit mitwachsender Schwierigkeit
- **Minen-Quiz** — Minesweeper, bei dem jede Mine mit einer richtigen Antwort entschärft wird; Fragenwahl per Fuzzy-DDA, Bibliothek der Fragensätze (Formular, Text oder JSON, teilbar), Feldgröße und Startform je Sitzung, auch als schlichtes Textquiz
- **[Elemon](https://github.com/DonMischo/TeachingTools/wiki/Aktivitaeten#elemon)** — Monster-Sammelspiel mit QR-Karten, Arenen und Duellen
- **Das zerstreute Bestiarium** — Fabelwesen aus aller Welt in einer zusammenhängenden Welt treffen (Burgstadt Aldermark, neun Regionen mit prozeduralem Umland, für alle dieselbe Welt, Verstecke, Truhen, Teleportsteine, betretbare Gebäude), wahlweise als 3D-Bühne im Bilderbuch-Stil oder als ruhige Kachelkarte; animierte Karten sammeln, geprüfte Wiki-Seiten (DE/EN) studieren und vorlesen lassen, Kartenduell »Drei Orte« gegen den Computer mit Ortsregeln, Ausrüstung und Rätseln, die zum Wesen passen; mit Konto wandert der Spielstand auf andere Geräte; Tauschbörse, Tauschen live (Tauschfenster mit Sperre und Zustimmung beider wie bei Pokémon) und Duelle gegeneinander im gemeinsamen Raum aller mit Konto

### 🔬 Simulationen

Alle Simulationen sind für Schüler offen, haben einen eigenen Beitritts-Code und lassen sich nach Fächern filtern.

**[Mathematik](https://github.com/DonMischo/TeachingTools/wiki/Sim-Mathematik)**

- **Gleichungswaage** — Äquivalenzumformungen an der Waage, von Äpfeln bis Reaktionsgleichungen
- **Nachbarzahlen** — Vorgänger und Nachfolger ausprobieren und üben (zugleich das Muster für neue Simulationen)
- **Uhrzeit** — Uhr lesen und stellen (analog, digital, 24 h oder AM/PM, gesprochen), Tagesplan mit Symbolen nach dem Dayroutinator (Jetzt/Als Nächstes, Zeitscheibe, Ring auf der Uhr) und Übungen in fünf Stufen; bewusst bildgestützt, ohne Zeitdruck
- **Abakus** — Rechenrahmen zum Schieben
- **Rechenregeln** — Punkt vor Strich am Obstkorb
- **Rechenzeichen** — ein Bild zu jedem Zeichen, von + bis ∫ und f′
- **Analysis** — Differenzial- und Integralrechnung für Kl. 11/12 (gA und eA): elf Lektionen von der Änderungsrate bis zum Rotationskörper, Ableitungsmaschine, Aufgaben in drei Stufen und die Spiele Ableitungs-Pilot, Staudamm und Paare
- **Vektoren im Raum** — analytische Geometrie für Kl. 11/12 (gA und eA) in drehbarem 3D: zehn Lektionen vom Punkt bis zum Abstand von einer Ebene, dazu die Spiele Drohnenkurier, Spiegellaser und Fluglotse
- **Stochastik Oberstufe** — Kl. 11/12 (gA und eA): neun Lektionen von der Bernoulli-Kette bis zu Konfidenzintervall und Glockenkurve, dazu die Spiele Galton-Wette, Intervall-Angler und Würfel-Detektiv
- **Stellenwerttafeln** — Dezimal-, Binär- und Hexadezimaltafel mit Bündeln und Spielen, Binär-Rechner als Hilfsmittel
- **Zahlenbereiche** — ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ mit Mengendiagramm und Zahlenstrahl-Lupe
- **Brüche** — Brüche als Pizza und Band, Rechnen mit Bild
- **Schriftliche Rechenverfahren** — schriftlich rechnen Schritt für Schritt auf Karopapier
- **Größen und Einheiten** — Einheitenleiter und Umrechner nach dem Merkblatt Kl. 5
- **Prozent- und Zinsrechnung** — Prozentstreifen, Dreisatz, Zinsen und vier Spiele
- **Geometrie** — Winkel, Lagebeziehungen und Symmetrie für Kl. 5–7
- **Dreiecke** — Dreiecke ziehen, Winkelsätze, besondere Linien, Kongruenz
- **Vierecke** — Formeln, Umfang und Fläche mit Herleitung als Trickfilm
- **Kreis** — π herleiten, Geraden am Kreis, Kreisteile
- **Körper** — 3D-Körper, Netze, Bastelbogen, Risse und Rechenspiele
- **Ähnlichkeit und Maßstab** — zentrische Streckung und Maßstab
- **Strahlensätze** — V- und X-Figur zum Ziehen, Vorführen an Alltagsbeispielen, Übungen mit Skizze
- **Trigonometrie** — Einheitskreis, Funktionsgraphen, Dreiecksrechner, Pendel
- **Funktionen und Koordinatensystem** — Term, Tabelle und Graph verbunden, dazu ein Koordinaten-Jump'n'Run
- **Quadratische Funktionen** — Unterrichtseinheit von der Normalparabel bis zur p-q-Formel
- **Lineare Gleichungssysteme** — grafisch und mit allen drei Verfahren
- **Daten und Stochastik** — Lerneinheit Kl. 5–10 von der Strichliste bis zur Vierfeldertafel

**[Naturwissenschaften](https://github.com/DonMischo/TeachingTools/wiki/Sim-Naturwissenschaften)**

- **Sonnensystem** — 3D-Modell mit echten Bahnen, Mondphasen, Finsternisse und Jahreszeiten zum Einstellen, Mehrspieler-Flugmodus
- **Stromkreise** — Schaltungen bauen und rechnen, Schaltplan oder realistisch, Wassermodell
- **Druck und Strömung** — Wasser und Luft in Rohren, gerechnet wie ein Stromkreis
- **Tiefblau** — Aufbauspiel über eine Schule unter dem Meer: Luft, Wärme, Strom und Stoffe hängen zusammen, und nichts verschwindet; eine Station in acht Etappen, die Offene See zum Überleben, sieben kurze Aufträge, sechs Versuche
- **Runoff** — Denk- und Hüpfspiel in einem Tuschebild: Tinte aus Dingen ziehen oder hineingießen, vorausplanen und nebenbei einen Brief entschlüsseln (Godot-Spiel im Browser, der Fortschritt wandert mit dem Konto)
- **ShroomWorld** — Aufbauspiel als Pilz: ein Geflecht durch den Boden wachsen lassen, Holz zersetzen, mit Bäumen tauschen und durch die Jahreszeiten kommen (Godot-Spiel im Browser, der Wald wandert mit dem Konto)
- **SynthForge** — Klänge aus dem Nichts: über 2000 Instrumente, Spieleffekte aus einem Seed, Tongenerator und ganze Stücke, alles berechnet, ohne Samples (Mix, Notenrolle, WAV-Export)
- **WonderVFX** — eigene Effekte bauen, flach, isometrisch und in 3D: Formen, Kräfte, Linsen, Zahlen als Welle, Formel oder gezeichnete Kurve; teilen per Code, speichern als Bild mit eingebettetem Zauber
- **Physiklabor** — Baukasten, in dem Mechanik, Strom, Wärme, Licht und Magnetismus zusammenwirken (ein Box2D-Löser, 2D und 3D); Kettenreaktionen bauen, jede Übergabe anklicken und nachrechnen, zurückspulen, Energiebuch; Aufgaben mit Sternen, Teile und Aufgaben je Klasse freigeben, Kettenbörse in der Sitzung
- **Periodensystem** — alle 118 Elemente mit Steckbrief und PSE-Rallye
- **Atommodelle** — fünf Atommodelle, Bindungs- und Lewis-Labor, Teilchenmodell mit Van-der-Waals-Kräften, Metall- und Ionengitter (biegen, legieren, Strom), Salz löst sich in Wasser, bis die Lampe leuchtet
- **Klima** — Strahlungshaushalt der Erde mit Albedo und Treibhausgasen, natürlicher und menschengemachter Treibhauseffekt, sechs Analogieversuche, Rückkopplungen und Kippelemente, 23 Klimadiagramme lesen und zeichnen, Klimafaktoren auf einem erfundenen Kontinent; Spiele »Planetenwache« und »Wo bin ich?« auf dem 3D-Globus (Physik Kl. 9/10, Geografie Kl. 6 bis 8)
- **Der Berg** — Aktivierungsenergie als 3D-Gebirge aus Papier: Kugeln über den Pass heizen, zünden oder mit einem Katalysator den niedrigeren Weg öffnen, von der Seite das Energiediagramm; Wettrennen zur Reaktionsgeschwindigkeit, Diagramme lesen, echte Zahlen zu Wasserstoffperoxid (Chemie Kl. 8 bis 10)
- **Sternenleben** — Masse eines Sterns wählen und sein Leben in 3D sehen, bis zum Weißen Zwerg, Neutronenstern oder Schwarzen Loch; maßstäblicher Größenvergleich mit der Sonne, Farbe und Hertzsprung-Russell-Diagramm, Sternhaufen datieren, Aufbau der Sonne mit Satellitenbildern, Galerie von NASA, ESA und ESO, neue Forschung einschätzen (Physik Kl. 9/10)
- **Säuren und Basen** — Alltagsstoffe mit Indikatoren prüfen, der pH-Wert als Würfel mit genau einem Ion, Protonen verschieben, sieben Schulversuche vorhersagen, titrieren mit Teilchenlupe, Neutralisation ausgleichen; Spiel »Das blinde Becken«, allein oder live mit der Klasse (Chemie Kl. 8 und 10)
- **Strukturformeln** — IUPAC-Namen eintippen, Strukturformel und 3D-Modell entstehen
- **Baumleben** — ein Baum vom Samen bis zum Humus in 3D, auch als Film und als Fraktal, Fotosynthese, Bestimmen, Spiel
- **Tarnung – ihr seid die Auslese** — Evolution zum Selberspielen: acht Generationen Falter auf einer Baumrinde jagen, vorher eine Vorhersage abgeben, am Ende mit einer ausgelosten Kontrollgruppe vergleichen; zweite Runde mit lauter gleichen Faltern (Bio Kl. 9/10)
- **Zellteilung von Hand** — Chromosomen selbst auseinanderziehen: Mitose, Meiose mit Crossing-over und Nicht-Trennung, warum Geschwister verschieden sind, Falter über Generationen züchten, Spurensuche an fertigen Zellen; Fehler stecken danach in den Tochterzellen (Bio Kl. 9/10)
- **Mikroskop** — ein durchgehender Zoom vom Baum auf der Wiese bis in den Chloroplasten; unterwegs das Blatt mit der Rasierklinge schneiden und die Fotosynthese mit Licht, CO₂ und Temperatur steuern (auch in Baumleben)
- **Anatomie** — das Skelett in Pixel-Art mit allen 206 Knochen und 28 Zähnen zum Antippen, ganz und aus der Nähe; 167 Muskeln in 23 Ansichten, die man Schicht für Schicht bis auf die Knochen abnimmt, mit Ursprung, Ansatz und Bewegung; die Organe in 33 Ansichten, Blutgefäße und Nerven in 34, ebenfalls in Schichten; das schlagende Herz mit Klappen, Druckkurve und Herztönen, eine Karte beider Kreisläufe, auf der man einem Blutkörperchen folgt, Atembewegung mit Glocken- und Rippenmodell und Gasaustausch am Lungenbläschen; Ellenbogen und Knie zum Beugen mit Gegenspielern und Muskelkraft, fünf Gelenkarten als bewegliche Modelle; der Weg der Nahrung mit Verdauungslabor, die Niere bis zum einzelnen Nephron; das Gehirn bei der Arbeit, die Nervenzelle mit Erregung und Synapse, die Haut beim Fühlen und Schwitzen, der Zahn mit Belag und Karies, der Knochen von innen mit Bruch und Heilung; Fortpflanzung als Schnittschema mit Zyklus und Entwicklung vor der Geburt, je Sitzung von der Lehrkraft freigeschaltet; »Reise eines Blutkörperchens« durch die echten Adern und ein Reaktionsrennen, das die eigene Reaktionszeit in Zeitlupe durch Auge oder Ohr, Gehirn und Nerven laufen lässt; das Skelett als Puzzle in fünf Bausätzen und ein Röntgen-Detektiv, der Knochen und Organe am Schatten erkennt; Arbeitsblätter mit leeren Linien aus jedem beschrifteten Bild; für die Klasse wählbare Blätter mit Auftrag; das Auge zum Antippen mit Röntgenlinse, Versuche zu Nah- und Fernsicht, Brille, Pupille, blindem Fleck und Farbsehen; optische Bank, auf der man Bilder aus Strahlen selbst baut, Kamera und Auge im Vergleich; das Ohr mit einer Reise des Schalls von der Luft bis ins Gehirn, Stimme, Lärm und Richtungshören; alle Namen deutsch und lateinisch
- **Cyberspace – Hacking-Spiele** — achtundzwanzig Minispiele nach Vorbildern aus Computerspielen auf einem Mainboard von oben: ein Daten-Käfer fährt über Leiterbahnen und Busse zu dreizehn Bauteilen (CPU, RAM, Netzwerk …) und betritt sie als Räume; dabei Kryptografie, Binärzahlen, Logikgatter, Phishing, SQL-Injection und Passwortsicherheit; Einsteiger-Erklärungen, Fortschritt im Browser und 44 Erfolge
- **Fraktales Wachstum** — diffusionsbegrenzte Aggregation in 2D und 3D

**[Geografie](https://github.com/DonMischo/TeachingTools/wiki/Sim-Geografie)**

- **Aufbau der Erde** — Erde in 3D mit Keil, Schichtdaten, Erdbebenwellen, Konvektion
- **Wilson-Zyklus** — ein ganzer Plattenzyklus als 3D-Blockbild, im Zeitraffer oder als Film
- **Vulkane** — Schild-, Schichtvulkan und Hotspot wachsen aus dem Magma, als aufgeschnittener 3D-Block mit Ausbruch
- **Erosion** — Regen formt Gelände, Küsten und Verwitterung
- **Küstendynamik** — Flach- und Steilküste, Gezeiten, Sturmfluten, Küstenschutz
- **Stadtentwicklung** — zwölf Stadttypen aufbauen, wachsen lassen und planen; im Aufbauspiel wächst die europäische Stadt mit Warenketten um die eigenen Gebäude

**[Informatik](https://github.com/DonMischo/TeachingTools/wiki/Sim-Informatik)**

- **Tippen** — 10-Finger-Trainer mit Fehlersperre und Klassenrennen (Text oder Wortregen)
- **Maus-Führerschein** — PC-Grundkurs auf nachgebautem Windows, Ubuntu, macOS und Handy
- **Markieren und Bearbeiten** — Textbearbeitung und Tastenkürzel, Quellen fürs Referat
- **Schreibwerkstatt** — allein schreiben mit Menüleiste, Dateiverwaltung »Meine Dokumente«, Kapiteln, Tabellen, Bildern und Formatvorlagen; als Markdown-Datei speichern und öffnen, Word und PDF; Übungen zu Textelementen und Rechtschreibung (MBI Kl. 5/6)
- **PC-Werkstatt** — PC (drehbar in 3D), 386er und Raspberry Pi zusammenbauen, Handy zerlegen, EVAS-Prinzip am laufenden PC erleben
- **Suchwerkstatt** — wie eine Suchmaschine arbeitet (Crawler als 3D-Käfer, Register, Ranking mit Siegertreppchen, Weg der Anfrage und der Daten samt Werbegeld), gut suchen mit Operatoren und Filtern, Treffer prüfen, Suchmaschinen vergleichen und eine KI-Antwort gegen die Suche prüfen; läuft auf einem erfundenen Netz
- **Lebende Tabelle** — Tabellenkalkulation zum Zusehen: Formeln aus Chips, Pfeile zu den gelesenen Zellen, die Neuberechnung als Welle, Kopieren mit relativen Bezügen und `$` als Anker; drei Fälle (Taschengeld, Klassenkasse, Notenschnitt), bei denen ein eingetipptes Ergebnis nicht besteht (MBI Kl. 7/8)
- **Digitale Bilder** — Pixel, Bits und Farben, Auflösung und Speicher, Codieren (Geheimbild per Geheimpost an die Klasse), BMP/PNG/GIF/JPG mit echten Größen, Kompression zum Zusehen, IrfanView-Trainer, »Echt oder bearbeitet?«, das Spiel Bildfunk und 18 Erfolge
- **Schichtenmodell** — OSI/TCP-IP mit echten Bytes, ein Katzenfoto reist nach Tokio
- **Algorithmen-Werkstatt** — Automaten, Flussdiagramme und Code-Abenteuer mit Blöcken
- **Diagramm-Werkstatt** — Ablaufdiagramme und Mindmaps mit D2
- **KI-Werkstatt** — wie Sprach- und Bildmodelle arbeiten; ein kleines neuronales Netz selbst bauen und trainieren
- **Regel-Labor** — Ersetzungsregeln nach MarkovJunior, Labyrinthe, Gebäude
- **Spielalgorithmen** — wie Spiele ihre Welten prozedural bauen, dazu Parallax-Scrolling und Sprünge, die sich gut anfühlen (mit Scratch-Minimalbeispielen)
- **Wellenfunktionskollaps** — Wave Function Collapse und Textur-Synthese Schritt für Schritt
- **Pixel-Studio** — Zeichenprogramm im Vollbild (Menüs, Werkzeugkasten mit Gruppen wie in GIMP – angedockt oder schwebend, einklappbare Felder und Bilderreihe, passt ohne Scrollen auf PC und Tablet) für Pixelgrafik mit Ebenen und Animation bis 512 Pixel je Seite (Formatvorschläge und feste Seitenverhältnisse), Import-Dialog für Sprite-Sheets (Freistellen, Farbreduktion), Lasso/Zauberstab, mehrere Bilder auf einmal löschen, veränderbare Vektorformen mit Zwischenbildern, Gelenke für Gehen, Winken, Nicken, Hinknien und Hinlegen, Farbrampe aus einer Farbe, gedrehte und animierte Kacheln, Muster-Pinsel, Drehen und Verformen (3D mit angenommenem Körper oder aus Vorder- und Seitenbild), Waffen-Schwünge, Effekte für Teleport (verschwinden und erscheinen), Heilen, Zauberkreise und Elemente (Feuer, Wasser, Eis, Blitz) – auch über gemalte Bilder mit Zwischenbildern, Pixel-Prüfung auf typische Fehler, Zeitraffer, Referenzbild, Abtönen mit Farbtonverschiebung, Lospec-Paletten, Export in jeder ganzzahligen Vergrößerung, Formen wie Stern, Vieleck, Herz und schattierte 3D-Körper (Würfel, Kugel, Zylinder …), Hitboxen und Ankerpunkt je Bild (mit Erklärfenster), Export als Scratch-Figur samt unsichtbaren Hitbox-Figuren, Kachelkarte mit Auto-Tiling, Farben anpassen wie in IrfanView mit Live-Vorschau, Klassen-Challenge mit anonymer Abstimmung, Reiter »Kreaturen« mit 169 animierten Wesen (Fabelwesen und Tiere); Lernende schlagen Bilder für die Bibliothek vor, die Lehrkraft gibt sie frei

**[Medien und Gesellschaft](https://github.com/DonMischo/TeachingTools/wiki/Sim-Medien-und-Gesellschaft)**

- **KI-Kompass** — Kompetenzraster, KI-Führerschein und Material für Lehrkräfte
- **Geschichte der Medien** — 81 Stationen von der Höhlenmalerei bis zur KI, mit Mitmach-Demos, Medienarten (rezeptiv/interaktiv, öffentlich-rechtlich/privat) und dem Sortierspiel »Wer sendet, wer zahlt?«
- **Akte Schulfest** — Datenbanken an einem Kriminalfall: 60 Gäste auf dem Schulhof laufen bei jeder Abfrage in Gruppen; erst Blöcke, dann SQL von Hand, Schlüssel und mehrere Tabellen; am Ende findet man sich selbst in einer »anonymen« Liste und schützt sie (MBI Kl. 7/8)
- **Klikk** — eine Schulwoche mit einer Social-Media-App, danach der Datenspiegel
- **Höllenpost** — erst als Teufelslehrling Chat-Nachrichten verdrehen, dann als Schutzengel retten und Chat-Regeln fürs Plakat schreiben, am Himmelstor erfundene Chat-Apps verhören; live als »Teufel gegen Engel« mit Klassen-Abstimmung über die Regeln
- **Stille Post 3000** — Live-Spiel für die Klasse: Nachrichten wandern durch enge Kanäle (Blitzblick, Telegramm, Emojis, Zeichnung, Rauschen), dazu ein Kanal-Labor zum Ausprobieren
- **Nobody** — Live-Spiel (Wurm-Test): Alle im Raum sind Nervenzellen eines Wurms und bringen ihn ohne Reden zum Licht
- **SCHLUND** — Actionspiel für bis zu 40 Leute oder allein: Alle sind Schwarze Löcher in einer Arena, fressen Sterne und kleinere Löcher; Licht biegt sich um die Löcher, Verschmelzungen schicken Wellen durchs Bild
- **SATT** — Live-Spiel: Der Raum ist ein Wald, jedes Handy ein Bestand (Gras, Hase, Luchs …); Räuber und Beute, Nahrungsnetz, Energie und Stoffkreislauf als Linolschnitt, der jedes Jahr neu gedruckt wird
- **Tippfehler** — im Aufbau: DNA gegen die Zeit abschreiben, als gestrickter Strang durch ein Nadelöhr; zählt falsche, fehlende und doppelte Buchstaben
- **Rock your Life** — Lebenssimulation: fünf Jahre nach der 10. Klasse
- **Leviathan** — vernetzte Regierungssimulation
- **GTA – Verkehr** — zu Fuß durchs echte Schulviertel, mit Fußgänger-Führerschein

**Musik**

- **Play-Along** — Klassenmusizieren im gemeinsamen Takt: Beamer mit Neon-Spuren und Ton, jedes Gerät zeigt die eigene Stimme; Editor für eigene Arrangements
- **Musik-Kompendium** — Instrumente, Richtungen und Epochen aus der ganzen Welt mit Hörproben, Zeitstrahl und verlinkten Pop-ups; dazu ein Harmonie-Labor zu Reibung, Obertönen, Akkorden und Stimmungen

### 🔨 Tools für Lehrkräfte

- **[Schreibraum](https://github.com/DonMischo/TeachingTools/wiki/Tools#schreibraum)** — die Klasse schreibt gemeinsam an einem Text
- **[Umfrage](https://github.com/DonMischo/TeachingTools/wiki/Tools#umfrage)** — viele Fragetypen, live oder zum Selbstausfüllen
- **[Exit Ticket](https://github.com/DonMischo/TeachingTools/wiki/Tools#exit-ticket)** — anonymes Feedback am Stundenende, nachträglich bearbeitbar, mit optionaler Rückmeldung/Musterlösung
- **[Auktion](https://github.com/DonMischo/TeachingTools/wiki/Tools#auktion)** — Haussprecher bieten mit Hauspunkten
- **[Tafelorganizer](https://github.com/DonMischo/TeachingTools/wiki/Tools#tafelorganizer)** — Beamer-Ansicht mit Uhr, Timer und Markdown-Notizen, Widgets skalierbar, Ruhe-Safari als Hintergrund
- **[Ruhe-Safari](https://github.com/DonMischo/TeachingTools/wiki/Tools#ruhe-safari)** — Lautstärke-Begleiter für den Beamer: in der Stille zeigen sich scheue Tiere, in sieben Sagenwelten und im Zauberland auch 108 animierte Fabelwesen, nach Größe gestaffelt und in ihrem Lebensraum
- **[Stundenplaner](https://github.com/DonMischo/TeachingTools/wiki/Tools#stundenplaner)** — Verlaufsplanungen mit Material und Export, Stundenfeedback (Thüringer Bogen zur Unterrichtsbeobachtung)
- **[Methoden-Kompendium](https://github.com/DonMischo/TeachingTools/wiki/Tools#methoden-kompendium)** — über 400 Methoden mit Quellen
- **[Was kann TT?](https://github.com/DonMischo/TeachingTools/wiki/Tools#was-kann-tt)** — diese Feature-Liste als durchsuchbare Seite
- **[Curriculinator](https://github.com/DonMischo/TeachingTools/wiki/Tools#curriculinator)** — Schulcurriculum gegen alten und neuen Lehrplan
- **[Main Character](https://github.com/DonMischo/TeachingTools/wiki/Tools#main-character)** — Lebenssimulation mit Fragebogen und Zeugnis für Abschlussklassen
- **[Snap!](https://github.com/DonMischo/TeachingTools/wiki/Tools#snap)** — blockbasiertes Programmieren, komplett lokal
- **[Offline-Dateien](https://github.com/DonMischo/TeachingTools/wiki/Tools#offline-dateien)** — Werkzeuge als einzelne HTML-Datei

### 🛡️ Schulorganisation

- **[Wettkämpfe und Sportfest](https://github.com/DonMischo/TeachingTools/wiki/Schulorganisation#wettkämpfe)** — Turniere und Sportfest nach DLV-Tabellen
- **[Klassenverwaltung](https://github.com/DonMischo/TeachingTools/wiki/Schulorganisation#klassenverwaltung)** — Häuser, Rollen, Dienste, Checklisten, Gruppen, Sitzplan
- **[Kalender](https://github.com/DonMischo/TeachingTools/wiki/Schulorganisation#kalender)** — Schuljahreskalender mit Zielgruppen, Ferien und ICS
- **[Fragmente](https://github.com/DonMischo/TeachingTools/wiki/Schulorganisation#fragmente)** — Pinnwände für Material und Recherche mit Zugriffsrechten
- **[Startseiten-Slideshow](https://github.com/DonMischo/TeachingTools/wiki/Schulorganisation#startseiten-slideshow)** — Kiosk-Ansicht für den Bildschirm im Schulflur, auf Wunsch mit dem Mittagsband der laufenden Woche aus dem Werkstatttool: früh und spät als eigene Folien mit eigenem Zeitfenster (Verbindung mit Adresse und API-Schlüssel unter Admin → Startseiten-Slideshow → Mittagsband früh → Anpassen)
- **[Admin](https://github.com/DonMischo/TeachingTools/wiki/Schulorganisation#admin)** — Bereiche nach Themen in einer Seitenliste; Konten von Schüler:innen und Lehrkräften (Klassen mit Zugängen anlegen, Klassenleitung), Freigaben, Module schulweit ein- und ausschalten (aus gilt auch für Klassen mit eigener Regel; eine ausgeschaltete Simulation ist auch als Station, in den Erfolgen und für Gäste weg), Darstellung, Quellen

### 🔒 Rollen und Datenschutz

- Rollen: Admin, Lehrkraft, Klassenlehrkraft, Schüler, Gast
- Von Schüler:innen werden nur Vorname, abgekürzter Nachname und Klasse gespeichert; Klassenzugänge heißen nach der Abschlussklasse (z. B. AK2032bgt)
- Unter »Mein Konto« ändert jedes Konto sein Passwort; Lehrkräfte und Admins schalten dort 2FA ein (Code bei der Anmeldung, Rechner 4 Wochen merkbar)
- Verschlüsselte Zugangsdaten, Audit-Log, Login-Drossel gegen Passwort-Raten
- Keine KI in der App: KI-Funktionen erzeugen nur Prompts, Schülerdaten bleiben auf dem Server
- Ruhe-Safari: Die Lautstärke wird nur auf dem Gerät gemessen, nichts wird aufgenommen, gespeichert oder verschickt
- Details: [Wiki → Rollen und Datenschutz](https://github.com/DonMischo/TeachingTools/wiki/Rollen-und-Datenschutz)

---

## Lizenz

- **Code:** [Apache License 2.0](LICENSE). Nutzen, ändern und erweitern ist erlaubt, auch kommerziell, und eigene Erweiterungen (etwa neue Simulationen) dürfen privat bleiben. Wer TT weitergibt oder darauf aufbaut, behält die Datei [NOTICE](NOTICE) bei und nennt damit das Original-Repository.
- **Eigene Inhalte** (Texte, Aufgaben, Vorlagen und Datensätze unter `data/` und `docs/`, eigene Bilder): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de) mit Namensnennung »TT - Teaching Tools, github.com/DonMischo/TeachingTools«.
- **Fremdes Material** (Fotos, Schriften, Kartendaten, 3D-Modelle, Datensätze, portierter Code, Bibliotheken) steht unter der Lizenz aus seinem Nachweis, nicht unter den beiden oben. Alle Nachweise sammelt die Admin-Seite **Quellen** (`/admin/quellen`); welche Dateien dahinter stehen, listet [NOTICE](NOTICE).
