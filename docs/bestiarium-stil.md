# Bestiarium: Stil (Stand 2026-12-15)

Ziel: Das Bestiarium soll weiter, klarer und reicher wirken. Vorbilder: zwei Pixel-Screenshots (kühles Blaugrau mit warmen Akzenten, kleine Chibi-Figuren mit sauberem Umriss), die 3D-Szenen Shadowbloom und Ravenmoor (Leuchten, Luftperspektive, weite Ferne) und vor allem der **Pilzwald des TaskCrawlers** (offener Boden, Unterholz an den Rändern, Lichtbahnen, weicher Pinsel).
Die HTML-Dateien und Prompt-Sammlungen sind **nur Referenz**; Code und Texte sind selbst geschrieben.

## Pixelfiguren

Skripte in `scripts/bestiarium/pixelstil/` (FLUX 3 Klein über das eigene ComfyUI, vorhandene Modelle, kein LoRA):

1. `gen_all.py`: je Wesen ein Chibi-Sprite (Auftrag aus den Qwen-Briefs; körperlose Lichter haben eigene Aufträge in `EIGEN`). `prompts.json` hält die verwendeten Aufträge fest.
2. `gen_pose.py`: aus dem Rohbild eine **Begrüßungspose** (Bildbearbeitung mit Referenz). Sie erscheint, wenn das Wesen spricht (`WesenBild` mit `zeile={2}`).
3. `pixeln.py`: BiRefNet-Freisteller, 128 × 128, 24 Farben (mit Akzentfarben für Augen und Glühen), 1 px Umriss.
4. `sheet_px.py`: Kontaktbögen zum Prüfen. `deploy.py <tag>`: kopiert nach `frontend/public/bestiarium/pixel/` (`gruss/` für die Posen) und schreibt `pixelfiguren.json` und `pixelgruss.json`. Durchgefallene Posen stehen in `pose_aus.txt` (nur die Pose entfällt, das Sprite bleibt). Typische Fehler: Flügel oder Begleiter verschwinden, Wesen ohne Hände bekommen eine.

Stand: alle 671 Wesen haben eine Figur (dazu wechselbalg und wisp ohne Karte), 480 mit Begrüßungspose; 190 Posen stehen in `pose_aus.txt` (alle Paare durchgesehen am 2026-12-16). Die FSK-Liste ist mit ausdrücklicher Kleidung nachgezeichnet (`EIGEN` in `gen_all.py`).

**Bewegungen:** 322 Wesen haben einen Bogen mit Ruhe, Gehen und einer besonderen Bewegung (`pixel/bewegt/<id>.png`, Maße in `lib/bestiarium/pixelbewegt.json`, Kopie ins Spiel mit `deploy_bewegt.py <Ordner>`). `WesenBewegt.tsx` zeichnet sie: in der Welt, als Begleiter und in Begegnungen (`WesenBild` mit `bewegt`); die besondere Bewegung läuft einmal bei `zeile={2}` statt der Begrüßungspose. Ob ein Wesen geht und wohin es schaut, schreiben `Welt.tsx` und `Welt3D.tsx` an die Marke (`setzeGang`). Unbewegt bleiben: Karten auf Hand und Brett, die klassische Fassung, »weniger Bewegung« im System und alle Wesen ohne Bogen (die übrigen zeigen ihre Figur wie bisher). Die Bögen entstehen außerhalb des Repos aus 3D-Modellen (`D:\outputs\comfy\sprites\anim3d\tool\README.md`).

**Heilige Wesen** (`data/bestiarium/design-plan.md`: Museumsfoto oder Zeichen statt erzeugtem Bild; so bestätigt am 2026-12-16): Dirawong und Kachina sind die verpixelten Kartenfotos (Nachweise in `lib/bestiarium/nachweise.json`; das Dirawong-Foto steht unter CC BY-SA 3.0, die Figur damit auch), Wandjina ist eine mit FLUX erzeugte Regenwolke als Zeichen, keine Darstellung des Wesens. Alle drei ohne Begrüßungspose. Rohbilder unter `D:\outputs\comfy\bestiarium_pixelstil\v1\`.
ComfyUI: Start per Hand mit dem Desktop-venv (`%USERPROFILE%\Documents\ComfyUI\.venv`), der MCP-Start nimmt ein CPU-Torch. Eingabeordner ist `%USERPROFILE%\Documents\ComfyUI\input` (`COMFY_INPUT`).

**Umschalten:** Der Knopf »👾 neu / klassisch« neben 3D und Kacheln (`pixelLook.ts`, gemerkt unter `hp_bestiarium_pixel`) zeigt die früheren Figuren (`sprites/`, Ruhe-Safari-Bögen) und für Wüste, Regenwald, Meer, Eis und Himmel die früheren Kachelbilder aus `karten/klassisch/`. Höhlen und Eishöhle bleiben in beiden Fassungen neu, weil ihre Gänge breiter sind. In 3D ändert der Knopf nur die Wesenbilder.

## 3D-Welt

| Baustein | Datei | Inhalt |
|---|---|---|
| Malfilter | `components/gebaeude/frei/malfilter.ts` | nur auf Wunsch: Tuschekanten (`tusche`), Luftperspektive (`dunst`), Pinselradius (`pinsel`). TaskCrawler unverändert |
| Stil-Werte | `bestiarium/drei/szene.ts`, `STIL` und `NACHT` | Tusche 0,15, Pinsel 2, Dunst 14 bis 70; Nacht hell genug, um Wege zu sehen (Höhlen bleiben schwarz) |
| Maße | ebenda | `FIGUR_MASS` 0,7, Kameraabstand 9 |
| Ferne | `drei/ferne.ts` | Himmelskuppel mit drei Höhenzügen je Region |
| Fassungen | `drei/fassung.ts` | Farbfassungen je Region (Schneedächer, gedämpftes Moor, Friedhof …) |
| Treiben | `drei/treiben.ts` | nur »fein«: Schnee, Blüten, Blütenstaub, Sand, Asche |
| Häuser | `scripts/bestiarium/modelle/sculta/dorfhaus_s*.sculta` | Fachwerk mit Läden, Blumenkästen, Laterne; nachts warme Fenster und Lichtschein. Neu bauen: `baue.py` |
| Verdeckung | `szene.ts` (`duckeHaeuser`), `frei/durchsicht.ts` (`uDsStrahl`) | Häuser zwischen Kamera und Figur ducken sich; Bäume im Sichtstrahl werden durchsichtig |
| Wald | `WALD_ART` in `szene.ts`, `frei/pilzwald.ts` (`pfade`) | breite helle Wege auf dunklerem Gras, weniger und kleinere Randbüsche |
| Weltkarte | `bestiarium/WeltKarte.tsx` | Nebel über Unbekanntem, Namen am Wegweiser, Nachbarn leuchten beim Zeigen |
| Effekte | `bestiarium/Effekt.tsx`, `public/bestiarium/effekte/CREDITS.md` | drei CC0-Effekte (Sieg, Fortgehen, gewonnene Runde), geholt mit `effekte_holen.js` |

## Bauten der neuen Gebiete

Die Karte nennt weiter `turm`, `haus`, `hof`, `gruft`; das Gebiet wählt das Modell. Die Zuordnung steht zweimal und muss übereinstimmen: `gebietsbau` in `bestiarium/drei/szene.ts` und in `scripts/bestiarium/karte_malen.py`.

| Gebiet | Bauten (`sculta/gebiet_*.sculta`) |
|---|---|
| Wüste | Sandsteinpylon |
| Meer | Leuchtturm (Insel), Mast mit Segel (Stege) |
| Eis | Iglu, verschneites Blockhaus |
| Himmel | Kuppelturm, Säulentempel |
| Regenwald | Stufenschrein |

Neu bauen, in dieser Reihenfolge: `.sculta` → `.glb` (`sculta eval --no-strict --scene`), `baue.py` (3D), `pixel_bauten.py` (Kartenbilder aus denselben Modellen), `karte_malen.py <gebiet>`. Teile `dach_*` färbt das Spiel einfarbig ein; Gold und Zierat gehören deshalb in `ding_*`.

In hellen Gebieten (`HELL`) liegen Dunst und Nebel weiter hinten. Die Wüste hat eigene Palmen und Kakteen (`pflanzen.py`).

Unterholz im Bestiarium-Wald wird verkleinert oder weggelassen, wenn es auf begehbare Felder ragt (`pilzwald.ts`).

Bilder vom Zwischenstand: `docs/bestiarium-stil/` (Dorf, Gebirge, Wüste, Eis, Friedhof; vor den neuen Häusern).

Leira PixelFX (Referenz): übernommen sind nur CC0-Bilder, kein Code. Laut Datei außerdem enthalten: pixelfx.io-Effekte unter MIT (© 2026 Patch, Hugo Duprez), eigene Leira-Effekte ohne Lizenztext (nur Referenz), Angriffs-Wiedergabe unter MIT (© 2026 rehan-remade).

## Offen

- Neu modelliert sind das Dorfhaus und die Bauten der neuen Gebiete. Kulturdörfer, Hauptstadt und Möbel haben noch den alten Detailgrad; das Meer behält am Strand die Dorfhäuser, die Unterwelt ihre Höhle.
- Verdeckung: Reste aufgelöster Bäume und geduckter Häuser, über Wände gezeichnete Wesen-Marken und Objekte ein Feld südlich der Figur sind noch nicht behandelt.
- Pixelfiguren haben Stand- und Begrüßungspose; Gehen und Angriff fehlen.
- `dorf.glb` hat nur die Materialien `Gemalt` und `Leuchten`, deshalb greift palettekit dort nicht.
- Werte in `STIL`, `NACHT` und `FASSUNGEN` sind nach Augenmaß gesetzt.
