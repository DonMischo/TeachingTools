# Plan: Simulation »Musik-Kompendium« (Slug `musik`)

**Stand 29.12.2026: gebaut.** Code in `frontend/src/components/musik` und `frontend/src/lib/musik`, Tests `musik*.test.ts(x)`.

## Quelldaten (`data/musik_kompendium/`)

| Datei | Inhalt |
|---|---|
| `saat/instrumente.txt` | 180 Instrumente: id, Name, Klasse, Art, Regionen, Ort, Koordinaten, Wikipedia-Titel (en, de) |
| `saat/stile.txt` | 88 Richtungen: Regionen, Ort, von/bis, Artikel, verknüpfte Instrumente |
| `saat/epochen.txt` | 59 Epochen in neun Regionen, von der Eiszeit bis heute, mit Instrumenten und Richtungen |
| `auftrag/ANLEITUNG.md`, `auftrag/ids.txt` | Schema, Stilregeln und erlaubte Linkziele für die Recherche |
| `skripte/auftraege.py <arbeitsordner>` | schneidet die Listen in 17 Pakete; erwartet `saat/` und `auftrag/` im Arbeitsordner |
| `skripte/kandidaten.mjs <arbeitsordner>` | holt je Artikel Leitbild und Tondateien in Sammelabfragen (erwartet `saat/`, `roh/`) |
| `roh/kandidaten.json` | Ergebnis davon: 158 Einträge haben Ton im Artikel. |
| `roh/welt.geojson` | vereinfachte Landflächen (Natural Earth, gemeinfrei) für die Weltkarte |
| `texte/*.json` | geprüfte Texte je Paket |
| `bauen.mjs` | setzt Listen, Texte und `medien.json` zu `frontend/src/lib/musik/daten/*.json` zusammen, bricht bei leeren Verweisen ab |
| `bildwahl.txt`, `tonwahl.txt` | je Eintrag die gewählte Commons-Datei, Ausschnitt, Bildunterschrift, Urheber |
| `skripte/medien.mjs` | lädt und verkleinert die Auswahl, schreibt `medien.json` (Ablauf im Dateikopf) |

Eine Aufnahme oder ein Bild austauschen: Zeile in der Wahldatei ändern, `medien.mjs laden`, ffmpeg-Schritt, `medien.mjs fertig`, `bauen.mjs`.

## Daten

- Eine Kennung je Eintrag, eindeutig über alle Arten (Instrument, Richtung, Epoche, Begriff). Links im Text: `[[id]]` oder `[[id|Text]]`.
- Klassen: Selbstklinger, Fellklinger, Saitenklinger, Luftklinger, Stromklinger (`idio`, `membrano`, `chordo`, `aero`, `elektro`), darunter die Spielart (`art`).
- Regionen: europa, nahost (»Nordafrika und Westasien«), afrika (»Afrika südlich der Sahara«), zentralasien, suedasien, ostasien, suedostasien, nordamerika, lateinamerika, ozeanien.
- Rund 25 Begriffe (Schwebung, Maqam, Slendro und Pelog …, Liste am Ende von `ids.txt`) schreibt das Hauptmodell.
- Ziel: `frontend/src/lib/musik/daten/*.json`; Medien in `frontend/public/musik/`, zusammen rund 34 MB (325 Bilder, 139 Aufnahmen).

- Belege zum Harmonie-Labor: Slendro- und Pelog-Mittelwerte bei Sethares, »Tuning, Timbre, Spectrum, Scale«, Kap. 10.4 (nach Surjodiningrat u. a.); Garlandias Einteilung der Zusammenklänge im lateinischen Text (fenyx.me, GARDMM).

## Oberfläche

- Modul unter `simulationen`, Fach Musik, ohne TaskCrawler-Station. Reiter: Instrumente, Richtungen, Epochen, Harmonie.
- **Instrumente:** Filter »Was schwingt?« mit gezeichneten Schwingungsmustern statt Farben, dazu Weltkarte, Region und Suche.
- **Epochen:** Zeitstrahl mit einer Zeile je Region und gestauchter Frühzeit. Ein verschiebbarer Schnitt zeigt, was im gewählten Jahr überall gleichzeitig war; auf dem Handy ist diese Liste die Hauptansicht.
- **Pop-ups:** Stapel mit Zurück, Schließen und Escape. Jeder Schritt ist ein Eintrag im Browserverlauf (`#id`), damit die Zurück-Taste am Handy im Pop-up bleibt. `Fenster` aus `components/bausteine/Dialog.tsx` ist der Rahmen.
- **Harmonie:** (1) zwei Töne mit Rauheitskurve nach Plomp, Levelt und Sethares, die sich mit der Klangfarbe verschiebt (Gamelan); (2) Obertöne; (3) Akkorde, Spannung, Auflösung; (4) Stimmungen der Welt in Cent; (5) »Dein Ohr«: selbst urteilen und mit Lehrbüchern verschiedener Zeiten vergleichen.
- Auf Play-Along und SynthForge verlinken, nichts davon nachbauen.

## Medien

- Nur gemeinfrei, CC0, CC BY, CC BY-SA. Beim Ton Aufnahme und Komposition prüfen. Urheber, Lizenz und Quelle stehen am Eintrag, Kürzungen als »Ausschnitt«.
- Weggelassen, weil die Freigabe der Aufnahme oder des Stücks nicht belegt ist: Marimba, Rubab, georgischer Gesang, Hymne der Qing, Laute, Cuíca, Veena, Harmonium. Seit 30.12.2026 auch: Zurna, Shakuhachi, Jeliya, Gendèr, Peking-Oper, Gamelan aus Zentraljava, Höfe auf Java, Gong Kebyar, Kolonialzeit, Gagaku, Pansori, Kabuki, Kroncong, Piphat. 21 weitere Aufnahmen wurden ersetzt; Belege in `musik-lizenzpruefung.md`. Alte Schallplatten nur, wenn sie vor 1923 erschienen sind: »PD-traditional« bei Commons gilt für die Melodie, nicht für die Aufnahme. Ohne passendes freies Bild: Rubab, Gesang der Aka.
- Ton: MP3, meist 10 bis 22 Sekunden. ffmpeg fehlt auf dem Rechner; es lief in einem Wegwerf-Container (`python:3.12-slim-bookworm` plus `apt-get install ffmpeg`).
- Wikimedia drosselt Einzelabfragen stark: bis 50 Titel je Abfrage bündeln und `retry-after` beachten. Texte lesen die Recherche-Agenten per WebFetch. User-Agent ohne Namen und Projekt; das vorhandene `commons-galerie.mjs` nennt das Projekt und passt deshalb nicht unverändert.

## Reihenfolge

1. 17 Recherchepakete an Haiku, danach alle Texte prüfen (Stichproben gegen Quellen, Linkziele, Wortwahl).
2. Medien holen, Bilder ansehen, Lizenzen prüfen.
3. Modul mit `npm run neu-sim musik` anlegen; einfache Teile an Sonnet, Pop-ups, Zeitstrahl und Harmonie beim Hauptmodell.
4. Tests für Daten, Links und Lizenzen; Typprüfung, Modul-, Stil- und Quellentests; Browser hell, dunkel und Handybreite.
5. `README.md`, `features.yml`, Quellenregister.
