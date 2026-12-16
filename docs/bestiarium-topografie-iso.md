# Bestiarium: Topografie, Treppen und isometrischer Diablo-Stil

Stand 2026-12-16. Wunsch: Höhen in allen Karten. Klassischer Pixelstil (Zelda/Pokémon) bleibt und bekommt Klippen mit Treppen, der neue
Pixelstil wird isometrisch im Stil von Diablo 2 (eigene Grafik, nichts aus dem Spiel übernommen), 3D bekommt echtes Gelände.
Erst eine Pilotregion (Wald, `forest`), dann alle.

## 1. Datenmodell (Grundlage für alles andere)

- Neue Ebene je Karte: `stufen: string[]`, gleich groß wie `raster`, Ziffern `0`–`3` (Höhenstufe des Feldes).
- Wo zwei Stufen aneinanderstoßen, liegt ein Klippenband von einem Feld auf der oberen Stufe: neues Zeichen `K` (nicht begehbar).
- Treppen: neues Zeichen `/` (begehbar, gehört zu `BEGEHBAR`, aber nicht zu `STELLPLATZ`). Treppen liegen im Klippenband, wo ein Weg die
  Stufe wechselt, und wo sonst ein Teil der Karte abgeschnitten wäre.
- Begehbarkeit bleibt eine Eigenschaft des einzelnen Feldes: `lauf.ts`, `erreichbar`, `plaetze`, Verstecke und Truhen brauchen keine neue
  Logik. Höhen lesen nur die Maler und die 3D-Bühne.
- Ältere Spielstände: Wer auf einem neuen `K` steht, rückt auf das nächste freie Feld (Rettung in `lauf.ts`, bis zwölf Felder).

Erzeugt wird das in Python (`scripts/bestiarium/topografie.py`, nach `<region>_raster.py`, vor `welt_verbinden.py`):

1. Höhenfeld aus Rauschen (fbm) je Region, geformt nach Thema (Wald: sanfte Hügel, Gebirge: steil, Wasser/Meer/Sumpf: fast flach),
   quantisiert auf Stufen, kleine Inseln geglättet.
2. Unter Häusern, Höfen, Brunnen, Toren, Leuten, Start, Teleportstein und Himmelstor wird eingeebnet (eine Stufe je Bauwerk samt Rand).
3. Klippenband setzen, Wege (`,`) und Brücken, die die Stufe wechseln, bekommen Treppen.
4. Prüfen wie heute: alles Begehbare vom Start aus erreichbar, sonst Treppen nachsetzen; feste Felder bleiben begehbar.
5. Das Umland (`umland.ts`) bekommt dieselbe Ebene zur Laufzeit (ganzzahlig gerechnet, wie der Rest dort), an den Kern angeglichen.

Tests: Erreichbarkeit, keine Treppe ins Leere, jede Stufenkante ist `K` oder `/`, Bauwerke stehen eben.

## 2. Klassischer Pixelstil (Zelda/Pokémon), gebaut

`karte_malen.py`, `Maler.klippen()`: keine Wand aus Kacheln mehr (sah nach Voxeln aus), sondern natürliche, runde Klippen:

- Der Umriss jeder Stufe wird weichgezeichnet (Ecken mit etwa einem halben Feld Radius) und leicht gewellt.
- Unter dem Umriss hängt eine Wand von bis zu einem Feld Höhe. Ihre Höhe folgt der Blickrichtung des Umrisses: voll, wo er nach Süden
  schaut, zu den Seiten hin auslaufend. So enden Wände nicht abrupt, und schräge Kanten werden schräge Wände.
- Mal Fels (Textur der Felswand aus Overworld.png, oben überhängendes Gras, helle Lippe, vier Töne nach unten dunkler, dunkler Fuß), mal
  eine Grasböschung; der Übergang gestreut (Bayer-Raster).
- Weicher Schatten am Fuß nach Südosten, schmaler Schatten östlich der Kante; nach Norden, Osten und Westen ein dunkler Umriss mit heller
  Innenkante, dazu meist ein Busch, Stein oder Grasbüschel im Kantenfeld (es ist nicht begehbar).
- Treppen: die Steintreppe aus dem Tileset.
- Vorbild (Recherche): Klippen mit rundem Fuß und gerundeter Oberkante, mehrere Schattierungsstufen statt zwei, versetzter Bodenschatten,
  hellere Hochfläche; eckige Schatten passen nicht zu runden Klippen.

## 3. 3D, gebaut

- `stufenGelaende` (`drei/szene.ts`): je Stufe ein vorzeichenbehafteter Abstand zum Rand (4 Punkte je Feld), zweimal weichgezeichnet, damit
  die Umrisse rund werden; daraus die Höhe mit einem S-Profil (gerundete Schulter oben, gerundeter Fuß). Die Breite des Hangs wechselt
  weich zwischen 0,4 Feldern (Fels) und 0,95 (Grasböschung); Treppen steigen über ihr ganzes Feld. Stufenhöhe 0,8 Felder. Begehbare
  Felder abseits der Kanten bleiben eben (Test).
- Fels (`klippenWaende`): keine eigenen Wände auf den Feldgrenzen, sondern eine Haut über den steilen Stellen des Geländes (8 Punkte je
  Feld), buckelig, mit Gesteinsbändern und Moos oben; zum Flachen hin über die Deckkraft ausgeblendet (mit Kantenglättung
  `alphaToCoverage`, sonst `alphaHash`).
- Treppen: vier Steinstufen auf der Rampe. Im Wald bekommt der Pilzwald-Bau dieselbe Höhe (`WaldArt.hebung`).
- Malfilter: Der Pinsel (Kuwahara) und das Leinwandkorn sind im Bestiarium aus (die Umrisse verschwammen); »fein« rechnet in voller
  Auflösung mit Kantenglättung. Der TaskCrawler behält seinen Pinsel.

## 4. Isometrisch wie Diablo 2 (gebaut als Ansicht der 3D-Welt)

Statt eines eigenen Renderers mit neu gemalten Sprites zeigt »Iso« (Umschalter neben »3D« und »Kacheln«) dieselbe three.js-Welt wie »3D«,
so wie Diablo 2 seine Grafik aus 3D vorgerechnet hat. Gelände, Klippen, Treppen, Bauten, Figuren, Licht und Nacht kommen damit ohne
zweite Grafik mit.

- Kamera (`drei/szene.ts`, `ISO`, `stelleIso`): fern mit engem Blickwinkel (5°, fast parallel), um 45° gedreht, 38° geneigt (30° wären
  echte 2 : 1-Rauten; im dichten Wald verdecken die Kronen dann fast alles). Steht im Südosten der Figur; der Blickpunkt rastet auf die
  Pixel des kleinen Bilds ein, damit nichts flimmert. Mausrad zoomt (8 bis 22 Felder Bildhöhe).
- Bild (`malfilter.ts`, `pixel()`): etwa 220 Zeilen, ganzzahlig und scharf vergrößert, 14 Farbstufen je Kanal mit Bayer-Raster, Tuschekanten
  (Maßstab `tuscheMass` für die ferne Kamera), keine Luftperspektive, Schatten kühler und dunkler, Licht wärmer.
- Steuerung: `kameraWinkel()` liefert 45°, die Lauflogik dreht die Pfeiltasten damit: hoch ist auf dem Bildschirm oben (im Raster
  Nordwesten). Klick auf den Boden geht über den Strahl der Kamera wie in 3D.
- Bäume zwischen Kamera und Figur werden durchsichtig (Durchsicht entlang des Strahls wie über der Schulter).
- Eigener Bewuchs (`plaetze(…, iso)`, eigene Szene im Speicher): Bäume 0,6-mal so groß, an begehbaren Feldern jeder zweite weggelassen,
  kaum Büsche auf Wiesen; so bleiben Wege und Lichtungen von schräg oben offen.
- Drinnen (Häuser, Höhlenräume mit `innen`) gilt weiter die feste Schrägsicht ohne Pixelbild.
- Godot (Ordner `GitHub/Godot`, nur der Editor 4.7) wurde erwogen: Ein Web-Export hätte Karte, Laufen und Begegnungen ein zweites Mal
  gebraucht. Sinnvoll wäre er später höchstens, um isometrische Sprites vorzurechnen.

## Stand der Einführung (2026-12-16)

Mit Stufen (Profile in `topografie.py`): forest, dark_forest, mythic_forest, rainforest, desert, ice, moor, graveyard, mountains. Gestein
getönt je Gegend (2D und 3D). Das Gebirge ist schon ein Labyrinth aus Felswänden (`V`) mit schmalen Gängen, Rauschen zerfällt dort: Es hat
statt dessen eine feste Kante (`kante`: Spalte 25,5), östlich davon liegen Felsterrassen eine Stufe höher, mit Treppen; das Tal in der Mitte
bleibt unten (Leute und Ausgänge). Das alte Gebirgsrelief in `gelaendeFuer` braucht `kern`, den die Karte nicht hat; es lief nie.
Eben bleiben bewusst: Dörfer und Stadt, Burg, Innenräume und Höhlen (eigene Wände), Gewässer (fast nur Wasser), Himmel und Unterwelt
(eigene Bauweise).

## Reihenfolge

1. Datenmodell und Generator für `forest`, Tests.   ← zuerst, alles andere hängt daran
2. Danach unabhängig voneinander: klassischer Maler (2), 3D-Gelände (3), isometrischer Renderer mit Maler (4).
3. Abnahme am Wald, dann alle Regionen (Generator-Profile je Region, Maler laufen über alle).
