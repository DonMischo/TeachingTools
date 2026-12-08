# Ruhe-Safari – Herkunft der Bilder und Ideen

- **Alle Bilder sind eigene Arbeit** für TT: die Vektor-Szenen und -Tiere
  (`components/ruhesafari/stile/svg/*.tsx`, von Hand geschriebenes SVG) und die
  Pixel-Sprites und -Hintergründe (`components/ruhesafari/stile/pixel/*.ts`,
  Zeichenketten bzw. Zeichenbefehle). Keine fremden Grafiken, Schriften oder Töne.
- Der Gong am Ende wird im Browser per Web Audio erzeugt.
- **Idee:** angeregt vom Grundgedanken von shysafari.com (scheue Tiere zeigen sich,
  wenn es still ist). Übernommen wurde nur diese Idee, keine Bilder, Tiere, Texte
  oder Gestaltung.
- Tier-Infos in `szenen/*.ts` sind allgemeines Wissen in eigenen Worten.
- Fantasie: Fabelwesen aus allgemein bekannten Sagen (Einhorn, Greif, Phönix,
  Drache, Fee, Irrlicht, Mondhase, Wolpertinger, Kobold, Elwedritsche, Basilisk) in
  eigener Gestaltung; Pilzwichtel, Kristallschnecke, Feendrache, Laternenfrosch,
  Wolkenschaf, Moosling, Gartenschildkröte, Sternenhirsch und Himmelswal sind eigene Erfindungen.

- Fantasie-Hintergrund: Aufbau (Schneeberge, Gletscher, Schloss, Wasserfall, Wüste,
  Vulkan, Kristallhöhle) nach einer Bildvorlage, die die Lehrkraft am 2026-12-08
  geliefert hat. Eigene 3D-Szene in Blender 5.3 (EEVEE), aus Code aufgebaut, als Tag-
  und Nachtbild mit durchsichtigem Himmel gerendert: `public/ruhesafari/fantasie-*.webp`.
  Keine fremden Modelle oder Texturen, keine Pixel aus der Vorlage.

- Wolpertinger (Pixel-Stil, animiert): aus einem 4×4-Tilesheet, das die Lehrkraft
  selbst mit einem Bildgenerator erzeugt und am 2026-12-08 geliefert hat; aufbereitet
  mit `scripts/ruhesafari/sprite_aufbereiten.py` (Raster, Palette, Ausrichtung,
  Zwischenbilder). Liegt als `lib/pixel/wolpertinger.json`, auch im Pixel-Studio.

- Sagenwelten (Sagenwald, Wolkenreich, Drachenberge, Nebelsee, Nordland, Geisterburg,
  Wüstenoase): Landschaften als eigene Blender-Szenen aus Code (wie Fantasie), Tag und
  Nacht, Pixel-Fassung mit `scripts/ruhesafari/pixel_hintergrund.py`.
  Fabelwesen: 4×4-Tilesheets, die die Lehrkraft selbst mit einem Bildgenerator erzeugt
  und am 2026-12-08 geliefert hat; aufbereitet mit `scripts/ruhesafari/kreaturen.py`
  (`public/pixel/kreaturen/*.png`, Liste `lib/pixel/kreaturen.json`). Ausgelassen:
  Blut, freizügige Fassungen, Figuren fremder Marken und religiös heikle Figuren.

- Fantasie-Eigenerfindungen (Greif, Pilzwichtel, Kristallschnecke, Feendrache,
  Laternenfrosch, Wolkenschaf, Moosling, Elwedritsche, Gartenschildkröte, Sternenhirsch,
  Himmelswal): eigene Bögen im gleichen Stil, aus Formteilen gezeichnet mit
  `scripts/ruhesafari/kreaturen_zeichnen.py`. Größen aller Bögen und die kleinen Bühnenbögen
  (`public/pixel/kreaturen/buehne/`): `scripts/ruhesafari/kreaturen_masse.py`.

Wer etwas Fremdes hinzufügt (Bild, Ton), trägt hier Quelle, Urheber und Lizenz ein.
