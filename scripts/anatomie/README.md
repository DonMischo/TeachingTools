# Anatomie: vom 3D-Modell zur Pixelkunst

Zwei Stufen (Plan: `docs/plan-anatomie.md`, Abschnitt 4):

1. `rendern.py` (in Blender) rendert je Ansicht aus derselben Kamera ein **ID-Bild** (eine Farbe je Teil, ohne Glättung), ein **Lichtbild** (mattes Grau, Licht von links oben vorn) und eine **Tiefenkarte**.
2. `pixeln.py` (Python mit numpy und Pillow) verkleinert aufs Pixelraster: Nummern per Mehrheit, fünf Tonstufen mit Rasterung, 1 px Umriss auf dem hinteren Teil, Lichtkante, Handkorrekturen.

## Modell

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International (diese Nennung verlangt die [Lizenzseite](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)). Gebraucht werden `partof_BP3D_4.0_obj_99.zip` (62 MB) und für die 28 Zähne `isa_BP3D_4.0_obj_99.zip` (136 MB), beide von https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/. Aus dem zweiten Archiv nur `FJ1254.obj` bis `FJ1281.obj` in einen eigenen Ordner entpacken und die Dateien aus `muskeln.json` in einen weiteren: Viele Dateien stehen in beiden Archiven. Steht ein Dateiname in mehreren Ordnern, zählt der erste. Die Archive liegen **außerhalb des Repos**. Vor dem Herunterladen nachfragen. In einen eigenen, leeren Ordner entpacken und als nicht vertrauenswürdig behandeln: Die OBJ-Dateien werden nur mit Blenders OBJ-Importer gelesen, Materialien werden verworfen.

Einheit Millimeter; x = links am Körper, y = hinten (vorn ist negativ), z = oben.

## Aufruf (PowerShell, im Wurzelordner des Repos)

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
& $blender --background --factory-startup --python-exit-code 1 --python scripts\anatomie\rendern.py -- `
  --obj D:\bodyparts3d\obj --obj D:\bodyparts3d\zaehne --teile scripts\anatomie\teile.json --ansichten scripts\anatomie\ansichten.json --aus D:\bodyparts3d\roh
python scripts\anatomie\pixeln.py --ein D:\bodyparts3d\roh --rampen frontend\src\lib\anatomie\rampen.json `
  --korrekturen scripts\anatomie\korrekturen.json --aus frontend\src\lib\anatomie\skelett\bilder `
  --wo frontend\src\lib\anatomie\skelett\wo.json --vorschau D:\bodyparts3d\vorschau
```

### Muskeln

28 Muskeln fehlen in BodyParts3D (Gesicht, Kaumuskeln, breiter Rückenmuskel, Bauchwand und einige kleine). `nachbau.py` baut sie aus Faserbündeln von Ursprung zu Ansatz auf den Knochen des Modells, vereinfacht, und schreibt sie als `NB-*.obj` samt Tabelle `muskeln-nachbau.json`. Dieselben Muskeln stehen in `NACHGEBAUT` in `frontend/src/lib/anatomie/muskeln.ts`, damit die Seite es dazusagt.

```powershell
& $blender --background --factory-startup --python-exit-code 1 --python scripts\anatomie\nachbau.py -- `
  --knochen D:\bodyparts3d\obj --zaehne D:\bodyparts3d\zaehne --muskeln D:\bodyparts3d\muskeln `
  --aus D:\bodyparts3d\nachbau --tabelle scripts\anatomie\muskeln-nachbau.json
& $blender --background --factory-startup --python-exit-code 1 --python scripts\anatomie\rendern.py -- `
  --obj D:\bodyparts3d\obj --obj D:\bodyparts3d\zaehne --obj D:\bodyparts3d\muskeln --obj D:\bodyparts3d\nachbau `
  --teile scripts\anatomie\teile.json --teile scripts\anatomie\muskeln.json --teile scripts\anatomie\muskeln-nachbau.json `
  --ansichten scripts\anatomie\ansichten-muskeln.json --aus D:\bodyparts3d\roh-muskeln --ueber 4 --proben 16
python scripts\anatomie\pixeln.py --ein D:\bodyparts3d\roh-muskeln --rampen frontend\src\lib\anatomie\rampen.json `
  --korrekturen scripts\anatomie\korrekturen.json --aus D:\bodyparts3d\bilder-muskeln --buendel `
  --wo frontend\src\lib\anatomie\muskeln\wo.json --vorschau D:\bodyparts3d\vorschau
```

Danach die 23 Dateien aus `bilder-muskeln` nach `frontend\src\lib\anatomie\muskeln\bilder` kopieren. Alle 110 Bilder brauchen auf einem Rechner mit 12 Kernen etwa 25 Minuten. Nur ein Blender auf einmal laufen lassen.

### Organe

Vorlage: `organe.json` (Organe) und `gefaesse.json` (Adern), dazu die beiden Nachbauten unten. Aus dem zweiten Archiv (`isa`) kommen alle Dateien, die es im ersten nicht gibt, in einen eigenen Ordner.

```powershell
& $blender --background --factory-startup --python-exit-code 1 --python scripts\anatomie\rendern.py -- `
  --obj D:\bodyparts3d\obj --obj D:\bodyparts3d\zaehne --obj D:\bodyparts3d\muskeln --obj D:\bodyparts3d\organe `
  --obj D:\bodyparts3d\nachbau-organe --obj D:\bodyparts3d\nachbau-nerven `
  --teile scripts\anatomie\teile.json --teile scripts\anatomie\organe.json --teile scripts\anatomie\organe-nachbau.json `
  --teile scripts\anatomie\gefaesse.json --teile scripts\anatomie\nerven-nachbau.json `
  --ansichten scripts\anatomie\ansichten-organe.json --aus D:\bodyparts3d\roh-organe --ueber 4 --proben 16
python scripts\anatomie\pixeln.py --ein D:\bodyparts3d\roh-organe --rampen frontend\src\lib\anatomie\rampen.json `
  --korrekturen scripts\anatomie\korrekturen.json --aus D:\bodyparts3d\bilder-organe --buendel `
  --wo frontend\src\lib\anatomie\organe\wo.json --vorschau D:\bodyparts3d\vorschau
```

Die Bündel nach `frontend\src\lib\anatomie\organe\bilder` kopieren. Blutgefäße und Nerven gehen genauso mit `ansichten-adern.json`, aber in zwei Läufen von `pixeln.py`: `adern-*` und `pfortader` mit `--wo …\adern\wo-adern.json`, `nerven-*` und `rueckenmark` mit `--wo …\adern\wo-nerven.json`. Beide Bildersätze liegen in `adern\bilder`.

### Organe, die fehlen

Lunge (fünf Lappen), Schilddrüse, Nebenschilddrüsen, Ohrspeicheldrüse, Gaumenmandeln, Rückenmark mit Pferdeschweif, Milchbrustgang, Lymphknoten und Lymphbahnen sowie ein kurzes Stück Harnröhre baut `organe_nachbau.py` aus den Nachbarteilen: vereinfacht, als `NO-*.obj` samt Tabelle `organe-nachbau.json`. Außerdem teilt es die Kammerwand des Herzens in rechte und linke Kammer und vom Dickdarm den Blinddarm (`caecum`) und das S-förmige Stück (`colon-sigmoideum`) ab. Und es füllt die Fugen zwischen den Lebersegmenten des Modells, damit die Lappen glatt aussehen. In der eigenen Organtabelle stehen `FJ2428`, `FJ2566`, `FJ2567` und die Leberdateien deshalb nicht.

`--organe` ist der Ordner mit den Dateien, die es nur im zweiten Archiv (`isa`) gibt. Jede Datei wird in allen drei Ordnern gesucht. Ein Lauf dauert unter einer Minute. Die Ausgabe nennt Maße je Teil und den Anteil der Bronchien- und Gefäßäste, die außerhalb der Lunge liegen.

```powershell
& $blender --background --factory-startup --python-exit-code 1 --python scripts\anatomie\organe_nachbau.py -- `
  --knochen D:\bodyparts3d\obj --muskeln D:\bodyparts3d\muskeln --organe D:\bodyparts3d\organe `
  --aus D:\bodyparts3d\nachbau-organe --tabelle scripts\anatomie\organe-nachbau.json
```

### Nerven und Gefäße, die fehlen

Das Modell hat nur Gehirn, Sehbahn und die Nerven der Augenhöhle, und einigen Halsgefäßen fehlt ein Stück. `nerven_nachbau.py` baut den Rest als Röhren entlang der Knochen, Muskeln und Adern des Modells: Hirnnerven, Spinalnerven, Grenzstrang, Geflechte, die großen Nerven von Arm und Bein, dazu äußere Halsschlagader, Gesichtsgefäße, äußere Drosselvene und Wadenbeinarterie. Es läuft ohne Blender (nur numpy, unter einer Minute) und schreibt `NN-*.obj` samt Tabelle `nerven-nachbau.json`. Am Ende meldet es, wie viel jeder Röhre in einem Knochen steckt und welche Enden frei hängen. `--daten` ist der Ordner über den Unterordnern `bp3d-partof`, `bp3d-zaehne`, `bp3d-muskeln`, `bp3d-organe-isa` und `nachbau` (Ausgabe von `nachbau.py`).

```powershell
python -I scripts\anatomie\nerven_nachbau.py --daten D:\bodyparts3d --aus D:\bodyparts3d\nachbau-nerven --tabelle scripts\anatomie\nerven-nachbau.json
```

### Gelenke zum Bewegen

`ansichten-gelenke.json` rendert Arm und Knie der rechten Seite von rechts, je beweglichem Knochenstück ein Bild, das Knie auch im Schnitt (mit `rendern.py` wie beim Skelett, Tabelle `teile.json`). `gelenke.py` packt daraus drehbare Einzelbilder mit der Gelenkachse und rechnet aus den Knochen aus, wie Schienbein und Kniescheibe beim Beugen gleiten. Die Kniescheibe sitzt im Modell zu tief und wird um 8 mm angehoben.

```powershell
python -I scripts\anatomie\gelenke.py --ein D:\bodyparts3d\roh-gelenke --obj D:\bodyparts3d\obj --aus frontend\src\lib\anatomie\gelenk\bilder.json
```

### Wege durch Adern und Nerven

`wege.py` sucht in den fertigen Bildern den Weg zwischen Marken, der auf den genannten Adern oder Nerven bleibt, für »Reise eines Blutkörperchens« und »Reaktionsrennen«. Nach jeder Änderung an den Aderbildern neu laufen lassen und die Linien über dem Bild ansehen.

```powershell
python -I scripts\anatomie\wege.py --bilder frontend\src\lib\anatomie\adern\bilder --aus frontend\src\lib\anatomie\reise\wege.json
```

### Skelett zusammensetzen

`puzzle.py ansichten` rechnet aus `ansichten.json` für jedes der 77 Stücke einen Ausschnitt mit genau derselben Kamera wie im fertigen Bild. Nach `rendern.py` und `pixeln.py` schneidet `puzzle.py packen` sie zu und schreibt je Bausatz eine Datei, von hinten nach vorn. Die Ausgabe nennt, wie viele Punkte des fertigen Bildes von keinem Stück bedeckt sind: nur im Schädel, die kleinen Knochen der Augenhöhle.

```powershell
python -I scripts\anatomie\puzzle.py ansichten --obj D:\bodyparts3d\obj --obj D:\bodyparts3d\zaehne --aus D:\bodyparts3d\puzzle
& $blender --background --factory-startup --python-exit-code 1 --python scripts\anatomie\rendern.py -- `
  --obj D:\bodyparts3d\obj --obj D:\bodyparts3d\zaehne --teile scripts\anatomie\teile.json --teile D:\bodyparts3d\puzzle\teile-puzzle.json `
  --ansichten D:\bodyparts3d\puzzle\ansichten-puzzle.json --aus D:\bodyparts3d\puzzle\roh --ueber 4 --proben 16
python scripts\anatomie\pixeln.py --ein D:\bodyparts3d\puzzle\roh --rampen frontend\src\lib\anatomie\rampen.json `
  --korrekturen scripts\anatomie\korrekturen.json --aus D:\bodyparts3d\puzzle\bilder --vorschau D:\bodyparts3d\puzzle\vorschau
Copy-Item D:\bodyparts3d\puzzle\ansichten-puzzle.json D:\bodyparts3d\puzzle\bilder
python -I scripts\anatomie\puzzle.py packen --ein D:\bodyparts3d\puzzle\bilder `
  --brett frontend\src\lib\anatomie\skelett\bilder --aus frontend\src\lib\anatomie\puzzle\bilder
```

### Röntgen-Detektiv

`roentgen.py` rechnet ohne Blender (nur numpy, unter einer Minute) für jeden Bildpunkt aus, wie viel Gewebe der Strahl durchquert. Bei Knochen ist die äußere Rinde dicht und das Innere schwammig, deshalb leuchten die Ränder. Knorpel und Bandscheiben fehlen, weil Röntgenstrahlen fast ungehindert hindurchgehen. Die Fälle stehen oben im Skript. Ausgabe: je Fall und Blickrichtung `{ breite, hoehe, mm, daten }`, `daten` ist base64 über zlib mit einem Byte je Punkt (0 bis 15).

```powershell
python -I scripts\anatomie\roentgen.py --obj D:\bodyparts3d\obj --obj D:\bodyparts3d\zaehne --obj D:\bodyparts3d\organe --obj D:\bodyparts3d\nachbau-organe `
  --aus frontend\src\lib\anatomie\roentgen\bilder.json --vorschau D:\bodyparts3d\roentgen
```

### Schalter

`--nur <Ansicht>` (mehrfach möglich; auch ein einzelnes Bild `<Ansicht>-<Schicht>`) rendert nur einzelne Ansichten, `--ueber 4` rendert viermal so schnell wie die Vorgabe 8. Die Bilder im Repo sind mit 4 gerendert, ein Unterschied ist kaum zu sehen. `--proben 16` halbiert die Zeit für das Licht. `--teile` und `--obj` dürfen mehrfach stehen: Spätere Tabellen überschreiben frühere, `null` nimmt eine Datei heraus. `pixeln.py` verarbeitet alles, was im Ordner `--ein` liegt.

## Dateien

**`teile.json`**: OBJ-Dateiname ohne Endung → Teil. Mehrere Dateien dürfen auf dasselbe Teil zeigen. Dateien ohne Eintrag werden gemeldet und nicht gerendert. `"unter": { "z": 816, "teil": "os-coccygis" }` trennt alles unterhalb dieser Höhe als eigenes Teil ab: Im Modell sind Kreuz- und Steißbein ein Stück. Nicht im Archiv sind die Gehörknöchelchen, die Knorpel der 8. bis 10. Rippe und Weisheitszähne.

```json
{ "FJ3200": { "teil": "femur", "seite": "links", "gewebe": "knochen" } }
```

Muskeln haben dazu `schicht` (1 = außen … 5 = am tiefsten, auch 2.5 und 3.5; 4 auch Kehlkopf und Luftröhre, 6 = Augen, Ohren, Nasenknorpel; ohne Angabe Knochen) und `sehne` (Anteil: die dünnsten Stellen dieses Netzes gelten als Sehne). Eigene Dateien für Sehnen haben `"gewebe": "sehne"` und dasselbe `teil` wie der Muskel.

`"einzeln": true` steht bei einem Organ, das im Modell aus zwei Hälften besteht (Kleinhirn) oder nur auf einer Seite liegt (Mittellappen der Lunge): Die Seite zählt nur für `seite` und `weg` einer Ansicht, im Bild ist es ein Teil ohne Seite.

`teil` ist die lateinische Kennung in kebab-case, `seite` ist `links`, `rechts` oder `null` (Mitte), `gewebe` ein Schlüssel aus `rampen.json`.

**`ansichten.json`**: Liste von Ansichten.

| Feld | Bedeutung |
|---|---|
| `id` | Name der Ausgabedateien |
| `richtung` | Seite des Körpers, auf der die Kamera steht: `vorn`, `hinten`, `links`, `rechts`, `oben`, `unten` |
| `teile` | `"alle"` oder Liste von Kennungen |
| `seite` | `null`, `links` oder `rechts` (Teile der Mitte bleiben dabei) |
| `breite`, `hoehe`, `rand` | Pixelraster und freier Rand |
| `drehung` | optional `[rx, ry, rz]` in Grad, dreht die gewählten Teile um ihre Mitte |
| `mmProPixel` | optional fester Maßstab, sonst eingepasst |
| `mitte` | optional `[x, y, z]`: Punkt des Modells in der Bildmitte, mit `mmProPixel` ein fester Ausschnitt |
| `tiefe` | optional `[von, bis]`: zeigt nur, was in Blickrichtung so weit (mm) vor oder hinter `mitte` liegt |
| `schichten` | optional: je Zahl ein Bild `<id>-<Zahl>` mit allem ab dieser `schicht`, dazu die Knochen; 0 = nur Knochen. Oder ein Verzeichnis `{ "1": ["pulmo", "@herz"], "2": [...] }`: je Bild die Teile, die zu sehen sind |
| `@name` | in jeder Teileliste: eine Gruppe aus `gruppen.json` |
| `schnitt` | optional `{ "bei": 0, "teile": "alle" }`: schneidet die Teile quer zur Blickrichtung auf, `bei` mm hinter `mitte`; nur ohne `drehung` |
| `weg` | optional `{ "3": ["mandibula"] }`: in dieser Schicht weggelassene Teile; `"teil:links"` oder `"teil:rechts"` nur eine Seite |
| `ordnung` | optional `{ "teil": schicht }`: ersetzt in dieser Ansicht die Schicht aus der Tabelle (auch von 0 weg oder auf 0) |
| `als` | optional `{ "teil": "neu" }` oder `{ "teil": { "teil": "neu", "seite": null } }`: benennt in dieser Ansicht um. `teile`, `seite`, `weg` und `ordnung` meinen noch den alten Namen; ohne `seite` bleibt die Seite |
| `kante` | optional: ab welchem Tiefensprung (mm) innerhalb eines Teils eine Innenlinie entsteht (Vorgabe 6, mindestens 2 Pixelbreiten); auch je Teil: `{ "hepar": 40 }` |
| `gamma` | optional: Helligkeit der Mitteltöne (Vorgabe 1.35), kleiner = heller, etwa für dunkle Unterseiten |

Bildrichtungen: Bei `vorn` liegt die linke Körperseite **rechts** im Bild. `schaedel-seite` nimmt `links`: Die Kamera steht an der linken Körperseite, das Gesicht schaut im Bild nach **links**. Bei `oben` und `unten` zeigt die Körpervorderseite im Bild nach oben.

Das Modell steht aufrecht, die Handflächen zeigen nach vorn. `drehung` stellt die Finger nach oben und dreht den Fuß gerade.

`wo.json` schreibt `pixeln.py` mit `--wo`: Teil → Ansichten, in denen es mindestens 12 Pixel groß ist, die größte zuerst. Nur mit allen Ansichten im Ordner `--ein` aufrufen. Mit `--buendel` stehen dort Bilder `<Ansicht>-<Schicht>`, je Ansicht nur die Schicht, in der das Teil am größten ist.

**`korrekturen.json`**: je Ansicht eine Liste, zuletzt und in dieser Reihenfolge angewendet. Nie im Ergebnis malen.

```json
{ "schaedel-vorn": [
  { "x": 120, "y": 88, "ton": 0 },
  { "x": 60, "y": 40, "b": 3, "h": 2, "teil": "os-nasale", "seite": "links", "ton": 4 },
  { "x": 10, "y": 10, "teil": null }
] }
```

`seite` weglassen bei Teilen der Mitte, `teil: null` löscht, `ton` 0 ist der Umriss und 5 der hellste Ton. Ein neues Teil bekommt das Gewebe aus `gewebe` (Vorgabe `knochen`).

**Ergebnis `<ansicht>.json`**: `{ breite, hoehe, teile, gewebe, daten }`. Nummer 1 ist `teile[0]`, 0 ist leer. `daten` ist base64 über zlib: erst Läufe zeilenweise über das ganze Bild, je zwei LEB128-Zahlen (Nummer, Länge), dann je belegtem Pixel ein Byte mit dem Ton, plus 6 bei Sehne. Der Browser entpackt es in `entpacke()` (`frontend/src/lib/anatomie/bild.ts`). Mit `--buendel` ist die Datei eine Liste der Schichten von außen nach innen, jede dazu mit `schicht`. Gleiche Eingabe gibt byte-gleiche Ausgabe.

## Neue Ansicht oder Korrektur

Ansicht: Eintrag in `ansichten.json`, mit `--nur <id>` rendern, `pixeln.py` laufen lassen, die 4×-Vorschau ansehen. Die Tabelle am Ende warnt vor Teilen unter 12 Pixeln. Korrektur: Koordinaten in der 1×-Vorschau ablesen, in `korrekturen.json` eintragen, nur `pixeln.py` neu laufen lassen.

Vereinzelte Mischfarben, die Blender an Kanten ins ID-Bild setzt, übergeht `pixeln.py`. Bei mehr als 0,1 % bricht es ab: Dann stimmt eine Einstellung nicht.

Die Stellschrauben (Rasterung, Schärfe, Gamma, Schwellen) stehen oben in `pixeln.py`, Licht und Umgebung oben in `rendern.py`.
