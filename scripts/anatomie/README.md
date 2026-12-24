# Anatomie: vom 3D-Modell zur Pixelkunst

Zwei Stufen (Plan: `docs/plan-anatomie.md`, Abschnitt 4):

1. `rendern.py` (in Blender) rendert je Ansicht aus derselben Kamera ein **ID-Bild** (eine Farbe je Teil, ohne Glättung), ein **Lichtbild** (mattes Grau, Licht von links oben vorn) und eine **Tiefenkarte**.
2. `pixeln.py` (Python mit numpy und Pillow) verkleinert aufs Pixelraster: Nummern per Mehrheit, fünf Tonstufen mit Rasterung, 1 px Umriss auf dem hinteren Teil, Lichtkante, Handkorrekturen.

## Modell

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International (diese Nennung verlangt die [Lizenzseite](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)). Gebraucht werden `partof_BP3D_4.0_obj_99.zip` (62 MB) und für die 28 Zähne `isa_BP3D_4.0_obj_99.zip` (136 MB), beide von https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/. Aus dem zweiten Archiv nur `FJ1254.obj` bis `FJ1281.obj` in einen eigenen Ordner entpacken: Viele Dateien stehen in beiden Archiven. Die Archive liegen **außerhalb des Repos**. Vor dem Herunterladen nachfragen. In einen eigenen, leeren Ordner entpacken und als nicht vertrauenswürdig behandeln: Die OBJ-Dateien werden nur mit Blenders OBJ-Importer gelesen, Materialien werden verworfen.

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

`--nur <Ansicht>` (mehrfach möglich) rendert nur einzelne Ansichten, `--ueber 4` rendert viermal so schnell wie die Vorgabe 8. Die Bilder im Repo sind mit 4 gerendert, ein Unterschied ist kaum zu sehen. `pixeln.py` verarbeitet alles, was im Ordner `--ein` liegt.

## Dateien

**`teile.json`**: OBJ-Dateiname ohne Endung → Teil. Mehrere Dateien dürfen auf dasselbe Teil zeigen. Dateien ohne Eintrag werden gemeldet und nicht gerendert. `"unter": { "z": 816, "teil": "os-coccygis" }` trennt alles unterhalb dieser Höhe als eigenes Teil ab: Im Modell sind Kreuz- und Steißbein ein Stück. Nicht im Archiv sind die Gehörknöchelchen, die Knorpel der 8. bis 10. Rippe und Weisheitszähne.

```json
{ "FJ3200": { "teil": "femur", "seite": "links", "gewebe": "knochen" } }
```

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
| `kante` | optional: ab welchem Tiefensprung (mm) innerhalb eines Teils eine Innenlinie entsteht (Vorgabe 6, mindestens 2 Pixelbreiten) |

Bildrichtungen: Bei `vorn` liegt die linke Körperseite **rechts** im Bild. `schaedel-seite` nimmt `links`: Die Kamera steht an der linken Körperseite, das Gesicht schaut im Bild nach **links**. Bei `oben` und `unten` zeigt die Körpervorderseite im Bild nach oben.

Das Modell steht aufrecht, die Handflächen zeigen nach vorn. `drehung` stellt die Finger nach oben und dreht den Fuß gerade.

`wo.json` schreibt `pixeln.py` mit `--wo`: Teil → Ansichten, in denen es mindestens 12 Pixel groß ist, die größte zuerst. Nur mit allen Ansichten im Ordner `--ein` aufrufen.

**`korrekturen.json`**: je Ansicht eine Liste, zuletzt und in dieser Reihenfolge angewendet. Nie im Ergebnis malen.

```json
{ "schaedel-vorn": [
  { "x": 120, "y": 88, "ton": 0 },
  { "x": 60, "y": 40, "b": 3, "h": 2, "teil": "os-nasale", "seite": "links", "ton": 4 },
  { "x": 10, "y": 10, "teil": null }
] }
```

`seite` weglassen bei Teilen der Mitte, `teil: null` löscht, `ton` 0 ist der Umriss und 5 der hellste Ton. Ein neues Teil bekommt das Gewebe aus `gewebe` (Vorgabe `knochen`).

**Ergebnis `<ansicht>.json`**: `{ breite, hoehe, teile, gewebe, laeufe, toene }`. Nummer 1 ist `teile[0]`, 0 ist leer. `laeufe` (base64): Läufe zeilenweise über das ganze Bild, je zwei LEB128-Zahlen (Nummer, Länge). `toene` (base64): zwei Pixel je Byte, der erste im oberen Halbbyte. Gleiche Eingabe gibt byte-gleiche Ausgabe.

## Neue Ansicht oder Korrektur

Ansicht: Eintrag in `ansichten.json`, mit `--nur <id>` rendern, `pixeln.py` laufen lassen, die 4×-Vorschau ansehen. Die Tabelle am Ende warnt vor Teilen unter 12 Pixeln. Korrektur: Koordinaten in der 1×-Vorschau ablesen, in `korrekturen.json` eintragen, nur `pixeln.py` neu laufen lassen.

Vereinzelte Mischfarben, die Blender an Kanten ins ID-Bild setzt, übergeht `pixeln.py`. Bei mehr als 0,01 % bricht es ab: Dann stimmt eine Einstellung nicht.

Die Stellschrauben (Rasterung, Schärfe, Gamma, Schwellen) stehen oben in `pixeln.py`, Licht und Umgebung oben in `rendern.py`.
