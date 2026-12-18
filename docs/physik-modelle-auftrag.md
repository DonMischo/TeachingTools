# Physiklabor: Modelle für den großen Rechner (Blender)

Auftrag für den Rechner mit Blender und starker GPU (Abläufe wie in
`docs/taskcrawler-welten-und-blender.md`). Das Labor läuft **auch ohne** diese
Modelle: jedes Teil hat einen prozeduralen Ersatz aus Grundkörpern
(`components/physik/baukasten/`). Sobald unter `frontend/public/modelle/physik/`
eine Datei mit dem Namen aus Spalte »Datei« liegt, nimmt das Labor sie statt
des Ersatzes.

## Regeln für alle Modelle

- **Einheiten:** 1 Blender-Einheit = 1 m, Teile in Laborgröße (Linse ⌀ 0,08 m,
  Spule 0,06 m, Batterie 0,06 × 0,03 m …). Maße stehen in der Tabelle.
- **Ausrichtung:** Das Labor rechnet in der **x/y-Ebene** (y oben), z ist die
  Tiefe (`TIEFE` = 0,05 m). Modell so bauen, dass die Hauptachse längs **x**
  liegt und die Vorderansicht in −z blickt. Ursprung = Drehpunkt bzw. Mittelpunkt
  des Teils (siehe Spalte »Ursprung«).
- **Anschlüsse** als leere Objekte (`Empty`), Namen `an_minus`, `an_plus`,
  `an_strahl`, `an_welle` … je nach Zeile. Sie sind die Punkte, an denen
  Kabel, Seile und Strahlen ansetzen. Sie liegen in lokaler x-Richtung
  (links = Minus/Pol 0, rechts = Plus/Pol 1, wie in `strom.ts`).
- **Bewegliche Teile** als eigene Objekte unter einem Elternobjekt, benannt
  `bew_<name>` (Läufer, Zeiger, Kolben, Klöppel). Das Labor dreht/verschiebt sie.
- **Leuchtendes** mit Material, das auf `emit_` beginnt (`emit_glueh`,
  `emit_lampe`, `emit_led`): das Labor färbt es zur Laufzeit nach Temperatur
  bzw. Leistung. Ohne Textur, nur Emission + Farbe.
- **Budget:** höchstens 4 000 Dreiecke je Teil (Standard 1 500), Texturen
  höchstens 512², ein Material je Teil bevorzugt. Weighted Normals, Bevel,
  gebackenes AO in die Grundfarbe.
- **Export:** `.glb`, Draco aus (das Labor lädt über `GLTFLoader`; die
  Draco-Bibliothek liegt in `frontend/public/draco`, darf aber an sein), Y-up,
  nur ausgewählte Objekte, Skalierung angewandt.
- **Ablage:** Bauskript in `scripts/physik/` (eine Datei je Teil, wie
  `scripts/avatare`), Ergebnis nach `frontend/public/modelle/physik/<datei>.glb`.
  Lizenz/Quelle jeder fremden Vorlage in `frontend/src/lib/quellen/register.ts`.

## Teile

| Datei | Teil | Maße (m) | Ursprung | Anschlüsse / Beweglich | Stil |
|---|---|---|---|---|---|
| `sammellinse.glb` | Sammellinse in Fassung | ⌀ 0,08, Dicke 0,02 | Linsenmitte | `an_achse` (optische Achse, x) | Glas mit Transmission, Messingring |
| `zerstreuungslinse.glb` | Zerstreuungslinse | ⌀ 0,08 | Mitte | wie oben | dito |
| `prisma.glb` | Dreikantprisma | Kante 0,06, Länge 0,04 | Schwerpunkt | – | Glas, leichter Blaustich |
| `glasblock.glb` | Halbkreis-/Planparallelplatte | 0,08 × 0,05 | Mitte der Fläche | – | Glas |
| `hohlspiegel.glb` | Hohl-/Planspiegel | ⌀ 0,08 | Scheitel | `an_achse` | Chrom |
| `lampe.glb` | Glühlampe mit Wendel | ⌀ 0,05 | Fuß | `an_minus`, `an_plus`; Wendel `emit_glueh` | Glas, Sockel |
| `led.glb` | LED 5 mm | ⌀ 0,005 | Mitte | `an_minus`, `an_plus`; `emit_led` | klar |
| `batterie.glb` | Flachbatterie / Rundzelle | 0,06 × 0,03 | Mitte | `an_minus`, `an_plus` | bedruckt |
| `schalter.glb` | Kippschalter | 0,04 | Drehpunkt | `an_minus`, `an_plus`; `bew_hebel` | Bakelit + Messing |
| `widerstand.glb` | Farbringwiderstand | 0,03 × 0,008 | Mitte | `an_minus`, `an_plus` | Keramik mit Ringen (4 Farbringe als eigene Materialien `ring_1…4`) |
| `motor.glb` | Gleichstrommotor mit Welle | 0,05 × 0,03 | Wellenmitte | `an_minus`, `an_plus`, `an_welle`; `bew_anker` | Blech, sichtbarer Kommutator |
| `spule.glb` | Spule mit Eisenkern (Kern abnehmbar) | 0,06 × 0,04 | Mitte | `an_minus`, `an_plus`; `bew_kern` | Kupferdraht-Wicklung |
| `stabmagnet.glb` | Stabmagnet N/S | 0,08 × 0,015 | Mitte | N bei +x; rot/grün-frei (Token-Farben setzt das Labor) | Lack, Pole beschriftet |
| `trafo.glb` | Trafo mit zwei Spulen, Eisenkern | 0,08 × 0,06 | Kernmitte | je 2 Anschlüsse `an_p1/2`, `an_s1/2` | Blech |
| `dynamo.glb` | Handkurbel-Generator | 0,08 | Kurbelachse | `an_minus`, `an_plus`; `bew_kurbel` | Metall |
| `bimetall.glb` | Bimetallstreifen mit Kontakt | 0,08 × 0,01 | Einspannung | `an_kontakt`; `bew_streifen` (Biegung per Morph-Target `biegung`) | zwei Metalle sichtbar |
| `thermometer.glb` | Flüssigkeitsthermometer | 0,12 × 0,01 | Fuß | `bew_saeule` (Skalierung y) | Glas, Skala als Textur |
| `wasserbad.glb` | Becherglas mit Heizplatte | ⌀ 0,08, h 0,10 | Boden | `an_heizung` | Glas, Skala |
| `kolben.glb` | Zylinder mit Kolben | ⌀ 0,05, Hub 0,10 | Zylinderboden | `bew_kolben` | Schnitt, Glas |
| `dampfmaschine.glb` | Kessel + Zylinder + Schwungrad | 0,20 × 0,12 | Kesselfuß | `bew_kolben`, `bew_rad` | Messing, Nieten |
| `glocke.glb` | Glocke mit Klöppel | ⌀ 0,06 | Aufhängung | `bew_kloeppel` | Bronze |
| `stimmgabel.glb` | Stimmgabel auf Resonanzkasten | 0,12 | Kastenmitte | `bew_zinke_l`, `bew_zinke_r` | Stahl, Holz |
| `lichtschranke.glb` | Gabellichtschranke | 0,04 | Mitte | `an_strahl` | Kunststoff, LED |
| `zaehlrohr.glb` | Geiger-Müller-Zählrohr | 0,12 × 0,02 | Mitte | `an_minus`, `an_plus` | Edelstahl |
| `praeparat.glb` | Strahlerkapsel (Warnzeichen als Textur) | 0,03 | Mitte | `an_strahl` | Blei, Kleeblatt-Zeichen |
| `gitter.glb` | Beugungsgitter in Rahmen | 0,05 | Mitte | – | Glas, feine Linien als Normal-Map |
| `solarzelle.glb` | Solarzellenplatte | 0,10 × 0,06 | Mitte | `an_minus`, `an_plus` | dunkelblau, Sammelschienen |
| `labortisch.glb` | Tisch/Wand-Kulisse für das Diorama | 3 × 2 | Tischmitte | – | Holz, Lochwand, Stativschiene (großes Teil, 20 000 Dreiecke erlaubt) |

## Reihenfolge

1. **Zuerst die Pflicht:** `sammellinse`, `lampe`, `batterie`, `schalter`,
   `motor`, `glocke`, `bimetall`, `labortisch` — damit trägt die erste Kette
   (Kugel → Hebel → Schalter → Lampe → Brennglas → Bimetall → Glocke) echte
   Modelle.
2. Dann Kapitel nach Lehrplan (Spule, Magnet, Trafo, Dynamo, Kolben …).
3. Rest nach Lust.

## Prüfen

Je Teil ein Bild aus drei Richtungen und im Laborlicht (dunkel, ein Spot) nach
`docs/physik-modelle/<datei>.png`; erst danach exportieren. Ein Rückgabetest
(`src/tests/physik.modelle.test.ts`, entsteht mit der three.js-Bühne) lädt jede
Datei, prüft Dreiecksbudget, Namen der Anschlüsse und `bew_*`-Objekte.
