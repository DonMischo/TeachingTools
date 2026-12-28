# Plan: Simulation »Klima« (Slug `klima`)

**Stand 28.12.2026: gebaut, alle neun Blätter.**

Thema 8 aus `docs/lehrplan-offene-themen.md`. Physik Kl. 9/10 (RS `rs2026-910-wellen-15…20`, GY `gy2026-910-astro-18…23`: Strahlung und Materie, Strahlungshaushalt, natürlicher und anthropogener Treibhauseffekt, Strahlungsgleichgewicht, Rückkopplungen und Kippelemente, Analogieexperimente) und Geografie Kl. 6 bis 8 (Klimadiagramme auswerten und zeichnen, klimabestimmende Faktoren, Klima und Vegetation, Beleuchtungszone, Kontinentalität, Maritimität, Monsun, Passat).

## 1. Rechnung (`frontend/src/lib/klima/`, Tests `klima.rechnung.test.ts`)

| Datei | Inhalt | Geeicht an |
|---|---|---|
| `haushalt.ts` | rein = raus, Albedo aus Flächen und Wolken, alle Pfeile | IPCC AR6 Abb. 7.2 (340/100/80/160/398/82/21/239); ohne Gase −18 °C |
| `eisplanet.ts` | 36 Breitengürtel, Eis unter −9 °C (Budyko, Sellers, North) | 10 % Eis und 13 °C bei 280 ppm, +3,7 °C je Verdopplung, Auftauen erst bei rund 10 % CO₂ |
| `zukunft.ts` | CO₂-Speicher (Joos 2013), zwei Meeresschichten (Geoffroy 2013) | Mauna Loa, Erwärmung 1860 bis 2020 auf 0,2 °C |
| `strahlen.ts` | optische Dicken je Stoff und Wellenlänge | gerundet |
| `stationen.ts`, `diagramm.ts` | 23 echte Orte, Auswertung nach Walter/Lieth und Köppen | Jahreswerte der Quelle; Klimakarte stimmt überall überein |
| `kontinent.ts` | erfundener Kontinent, Faustformeln für Sonne, Meer, Wind, Gebirge | Stationen |
| `kippen.ts` | sechs Kreisläufe mit Vorzeichen, zehn Kippelemente | Armstrong McKay u. a. 2022 |
| `raster.ts`, `raten.ts` | Klimakarte als Gitter, Spiel »Wo bin ich?« | |
| `wache.ts` | Spiel »Planetenwache« | `neueSaat` wählt nur Ereignisse, bei denen Nichtstun unter 45 von 100 bleibt; vorausschauend rund 80 |

## 2. Blätter (`frontend/src/components/klima/`)

1. ☀️ **Strahlen und Luft** (`Strahlen.tsx`): Lichtteilchen durch die Luftsäule schicken, Stoffe an- und ausschalten.
2. 🌡️ **Thermostat Erde** (`Bilanz.tsx`): Haushalt als Bild mit fließenden Pfeilen, Temperatur pendelt sich ein, fünf Aufträge.
3. 🏭 **Mensch und CO₂** (`Mensch.tsx`): natürlich und menschengemacht trennen, Badewanne, Ausstoß bis 2200 selbst einstellen.
4. 🧪 **Modellversuche** (`Versuche.tsx`): sechs Analogieversuche: vermuten, zusehen, beobachten, »Was zeigt das Modell, was nicht?«.
5. ⛄ **Kippen** (`Kippen.tsx`): Schneeball-Schleife auf dem Globus, Kreisläufe mit Vorzeichen, Kippelemente auf der Weltkarte.
6. 🛰️ **Planetenwache** (`Wache.tsx`): Spiel.
7. 📊 **Klimadiagramme** (`Diagramme.tsx`): lesen, vergleichen, zeichnen, eigene Werte (»Unser Klima«).
8. 🏝️ **Klimafaktoren** (`Faktoren.tsx`): Wetterstation über einen erfundenen Kontinent schieben, elf Zonen sammeln, acht Suchen; zu jeder Lösung ein echter Ort als gestricheltes Diagramm.
9. 🧭 **Wo bin ich?** (`Raten.tsx`): Spiel, Diagramm lesen, Globus eingrenzen, tippen.

Gemeinsam: `Globus.tsx` (3D, ohne WebGL flach), `Klimadiagramm.tsx`, `useTakt.ts` (`?takt` + `hpKlima.bild(ms)`), `Klima.tsx` (Hülle).

## 3. Regeln für jedes Blatt

- Deutsch, »du«, kurze Sätze, keine Gedankenstriche als Stilmittel, keine Fachwörter ohne Erklärung. Klasse 6 muss die Geografie-Blätter allein bedienen können.
- **Erst vermuten, dann Ergebnis.** Titel, Hinweise und Merksätze verraten nichts vorher. Falsche Antworten bekommen eine Erklärung, keinen Tadel, und man darf weiter probieren.
- **Bedienung neben die Bühne, nicht darunter:** Bei 1360 × 900 sind Bild, Regler und Rückmeldung ohne Scrollen zu sehen. Bei 390 px Breite läuft nichts seitlich heraus.
- **Gestaltet, nicht zusammengesteckt:** Licht, Tiefe, Bewegung. Keine nackten Grundkörper, keine Emoji als Hauptbild.
- Farben der Oberfläche nur als Tokens (`bg-surface`, `text-muted`, `text-ok`, `text-bad`, `text-warn`, `bg-accent text-accent-fg`, `border-line`, `card`, `btn-primary`, `btn-secondary`, `input`, `label`). Keine Tailwind-Palettenfarben. Hexfarben nur im SVG/Canvas. Kein `var()` in SVG-Attributen.
- Animation nur über `useTakt`; nichts läuft, wenn es nichts zu zeigen gibt. `prefers-reduced-motion` beachten. Keine CSS-Animation für Inhalte.
- Rechnen nur mit `lib/klima`. Zahlen mit `z()` aus `@/lib/bausteine/zahlen` schreiben (Dezimalkomma, echtes Minus).
- `Math.random` nur in Ereignishandlern, nie beim Rendern, nie innerhalb von `find`/`filter`.
- Melden mit `useSimMelden()`: `geloest(id, ok, text)`, `erkundet(text, zaehler)`, `gespielt(id, …)`; Kennungen stehen in `lib/klima/sitzung.ts`.
- Kein eigener Kopf, kein QR, keine Bestenliste: Das macht die Hülle.
- Ein bis zwei Stellen mit `<Tipp>` und eine Hilfe von Lexi, wenn jemand festhängt (`useHilfeAngebot`).

## 4. Entscheidungen

- Der übliche Flaschenversuch »CO₂ wird unter der Lampe wärmer« zeigt vor allem die geringere Wärmeleitung und Durchmischung von CO₂, nicht den Treibhauseffekt. Das Blatt nimmt stattdessen die Kerze hinter dem CO₂-Rohr (Wärmebildkamera) und sagt, warum.
- Tipppunkte bei »Wo bin ich?« gibt es auch für einen falschen Ort mit gleichem Klima: Aus dem Diagramm folgt das Klima, nicht die Stadt.
- Keine Einzeldatei zum Mitnehmen (`standalone` fehlt im Manifest): Globus und Klimakarte brauchen Bilder aus `public/`, wie bei »Sonnensystem«.
- Kippelemente erscheinen mit Spanne, nicht mit einer Zahl. Auch das Grünerwerden des Sahel steht dabei.
