# Bestiarium: Kulturdörfer

Neben dem europäischen Dorf bekommt jede große Erzähltradition ein eigenes Dorf. Der Plan (Wer wohnt wo, welche Stufe) steht in
`frontend/src/lib/bestiarium/kulturen.ts` und ist getestet (`bestiariumKulturen.test.ts`). Er greift erst ins Spiel ein, wenn ein Dorf
in `GEBAUT` steht. Vorher bleiben seine Wesen in ihren bisherigen Regionen.

## Die Dörfer (alle neun gebaut)

| Region | Stufe | Wesen | Bauweise | Gebaut aus |
|---|---|---|---|---|
| `village_oceania` | 2 | 8 | Pfahlhäuser mit Palmdach, Gemeinschaftshaus, Totems | Stelzenhaus |
| `village_japan` | 2 | 23 | Minka, Schrein, Pagode, Teehaus, Torii, Steinlaternen | von Hand (bauten_japan.py) |
| `village_steppe` | 2 | 12 | Jurten und Blockhäuser, Gehege, Schamanenpfahl | Jurte, Blockhaus |
| `village_africa` | 3 | 21 | Rundhütten mit Reetdach, Speicher, Baobab | Rundhaus, Speicher |
| `village_southeast_asia` | 3 | 10 | Bambus-Pfahlhäuser, Tempelturm, Stufenbrunnen | Stelzenhaus, Tempelturm |
| `village_americas` | 3 | 19 | Tipis, Langhaus, Totempfähle | Tipi, Langhaus |
| `village_china` | 4 | 17 | Hofhäuser mit roten und grünen Dächern, Pailou, Pagode | Hofhaus |
| `village_india` | 4 | 12 | Flachdachhäuser in Orange und Rosa, Tempelturm, Stufenbrunnen | Flachhaus, Tempelturm |
| `village_middle_east` | 4 | 9 | Lehmhäuser mit Markisen, Moschee, Brunnen | Flachhaus, Moschee |

Die Stufe folgt dem Anspruch der Wesen. Das europäische Dorf (51 Wesen), der Wald (24) und das Gewässer (26) bleiben Stufe 1.
**Wer zieht um:** Nur Wesen aus Dorf, Wald und Gewässer, die einer Kultur mit Dorf angehören und geprüfte Texte haben. Wesen aus Friedhof, Burg,
Gebirge, Höhlen, Moor und den übrigen Landschaften bleiben dort. So bleiben deren Gegenden gefüllt, und die Dörfer bekommen trotzdem ihre Kultur.
Zahlen in der Tabelle: wer heute in diesem Dorf wohnt; die Daten kennen mehr Wesen je Kultur (WESEN_JE_DORF), die erst mit ihren Landschaften
(Meer, Himmel, Wüste, Regenwald, Eis) spielbar werden.

Wege: Waters ↔ Afrika und Südsee, Moor ↔ Südostasien, Gebirge ↔ Steppe und Japan, Höhlen ↔ Indien, Burg ↔ Orient, Wald ↔ Amerika und Japan,
Japan ↔ China.

## Was ein Dorf braucht (Checkliste je Dorf)

1. **Karte.** Raster `frontend/src/lib/bestiarium/karten/<region>.json` mit den Buchstaben der übrigen Karten (Gebiete, Objekte, Stein,
   Start, Ausgänge in die Nachbarn). Skript nach dem Muster von `scripts/bestiarium/dorf_raster.py`.
2. **Bilder.** `scripts/bestiarium/karte_malen.py <region>` malt Karte, Boden, Oberlage, Wasser und Rand. Die Region muss dort in `REGIONEN`
   und in `ARTEN` stehen; Häuser brauchen eine eigene Variante (`haus_variante`), sonst sehen alle Dörfer europäisch aus.
3. **3D-Bauten.** Die Bauweise (Spalte oben) als Teile in `drei/handwerk3d.ts` (im Browser gebaut) oder im Bausatz `modelle/baue.py`.
   Dachfarben je Dorf stehen in `KULTURDOERFER[].dach`.
4. **Region anmelden.** `welt.ts` (`KARTEN_DER_REGIONEN`, `NACHBARN`, `DORFLEUTE`, Stein), `daten.ts` (`SPIELBARE_REGIONEN`, `texteLaden`),
   `gegner.ts` (Trainer, `HUETER_RANG`), `stufen.ts` (Stufe aus `kulturStufe`), Namen in `REGIONEN` (`wesen.json`, aus `wesen_bauen.py`).
5. **Wesen umziehen.** Das Dorf in `GEBAUT` eintragen: `wohnort(karte)` liefert dann die Dorfregion. Die geprüften Texte der Wesen
   liegen weiter in den Dateien der alten Regionen; `texteLaden` muss für das Dorf die Texte seiner Wesen daraus zusammensetzen.
6. **Dorfleute.** Ein Hüter, zwei bis drei Trainer, ein Händler (Figuren aus `scripts/avatare/npcs.py`), Texte zweisprachig.
7. **Tests.** Jedes Wesen des Dorfs ist erreichbar, kein Gebäude blockiert einen Weg, Stufen- und Hüterzahlen in `bestiariumWelt.test.ts`
   stimmen.

## Offen im Plan

- Stufen und Hüter: `stufen.ts` rechnet Stufe und Aufstieg aus der Reihenfolge von `SPIELBARE_REGIONEN` (je drei Gebiete eine Stufe). Mit
  den Dörfern müssen die Stufen aus einer festen Tabelle kommen (`kulturStufe` für Dörfer), der Aufstieg nach der Zahl der Hüter je Stufe.
- Die fünf Wesen-Regionen ohne Karte (Regenwald, Meer, Eis, Himmel, Wüste) bleiben davon unberührt.

## Stand: Bergdorf in Japan (von Hand gebaut)

Karte 56 × 44, fünf Gebiete (Bambushain, Schreinhang, Reisfelder, Dorfstraße, Teich), Minka, Schreine, Pagode, Teehaus, Torii, Steinlaternen.
Dorfleute: Hüterin Haruka, Schreinwächter Daichi, Teemeisterin Sachiko (Laden), Reisbauer Kenji, Holzfäller Tarō; vier Trainer auf Stufe 2.
Verbunden mit Wald und Gebirge. Innenräume gibt es noch nicht, die Häuser stehen als Kulisse.

### Ablauf, wie das Dorf entstand (Vorlage für die übrigen)

1. `scripts/bestiarium/bauten_<kultur>.py`: Gebäude als Pixelbild (Muster: `bauten_japan.py`), in `bauten.py` über `bau()` und `KLEIN` eingehängt.
2. `scripts/bestiarium/<kultur>_raster.py` → `karten/<region>.json`; Ausgänge und Stein in `welt_verbinden.py` (`AUSGAENGE`, `STEINE`)
   und bei den Nachbarn eintragen; danach `welt_verbinden.py` laufen lassen. Es schreibt auch `city.json`, `waters.json` und `innen.json`
   unverändert neu; diese per `git checkout` zurückholen, wenn nur das Dorf und seine Nachbarn geändert werden sollen.
3. `karte_malen.py <region>` malt Bilder; auch die Nachbarn neu malen (ihre Wege zum Dorf).
4. 3D: `drei/<kultur>3d.ts` (Muster: `japan3d.ts`), in `szene.ts` bei `plaetze` und beim Laden der Teile eintragen.
5. `kulturdaten.ts`: `GEBAUT`, `KULTUR_REGIONEN` (Name und Gebiete), `GEBIET_NACH_HERKUNFT`. `daten.ts` zieht die Wesen um und fügt die Region
   zu `SPIELBARE_REGIONEN` hinzu; `welt.ts` (Karte, Dorfleute, Nachbarn), `gegner.ts` (Trainer, Hüterrang), `umland.ts`, `szene.ts`,
   `umlandBild.ts` (Baumarten), `klang.ts`, `weltkarte.ts`. Hüter brauchen ein eigenes Pixelbild `bes_hueter_<region>_idle_1…4.png`
   (für Japan aus der Waldhüterin umgefärbt).
6. Tests laufen lassen (Erreichbarkeit, Modelle im Bausatz, Hüterfiguren). Stufen: Kulturdörfer zählen nicht für den Stufenaufstieg der Basisregionen.

### Die übrigen acht Dörfer

Sie entstehen datengetrieben: `kulturdorf.py` (Karten, ein Grundriss für alle), `bauten_kultur.py` (2D-Bauformen), `kultur3d.ts` (3D-Bauformen),
`kulturleute.ts` (Dorfleute und Trainer, je fünf Rollen), `kulturdaten.ts` (Name, Gebiete, Bäume, Nachbarn). Ein neues Dorf mit vorhandenen Bauformen
braucht nur Einträge in `kulturdorf.py` (DOERFER), `welt_verbinden.py` (Wege), `kulturdaten.ts`, `kulturleute.ts` und die JSON-Einbindung in `welt.ts`.
Dorfleute stehen auf Feldern, die der Generator je Rolle sucht (Schlüssel »leute« in der Karte). Die Hüterbilder sind aus der Waldhüterin umgefärbt.
