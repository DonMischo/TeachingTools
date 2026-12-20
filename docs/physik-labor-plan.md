# Physiklabor: Kettenreaktionen über alle Rechenwerke

Stand: 2026-12-18, Zweig `feat/physiklabor-3d`. Aufgabe: ein Labor, in dem
Mechanik, Strom, Wärme, Licht, Magnetismus, Schwingungen und Kernphysik **in
einer Kette** zusammenarbeiten (Kugel rollt → Hebel → Schalter → Lampe →
Brennglas → Bimetall → Glocke) und jede Übergabe anklickbar ist.

## 1. Was schon da ist (aus `feat/physiklabor-v2`, hier übernommen)

`lib/physik/kern/`: ein Box2D-Löser (`welt.ts`), Seil über Rollen (`seilzug.ts`),
ein domänenfreier MNA-Löser (`netz.ts`) für Strom (`strom.ts`) **und** Wärme
(`waerme.ts`), Strahlenoptik (`optik.ts`), Messgrößen (`messen.ts`), Baupläne,
Rückgängig, Schaltplan als zweite Lage. 14 Testdateien. Zeichner bisher PixiJS
(`components/physik/baukasten/buehne.ts`).

Entscheidungen (2026-12-18): **2.5D** — gerechnet wird in einer Ebene (Box2D),
gezeichnet mit three.js samt Tiefe, Licht, Bloom. Das Labor bleibt unter dem
Slug `physik`. Alle vier Modi: freier Baukasten, Aufgaben mit Sternen,
Teilesätze je Klasse (Lehrkraft), Live-Sitzung mit Klasse.

## 2. Vier Ideen, die das Labor ausmachen

### 2.1 Jedes Gerät hat ein Innenleben
Ein Kasten in der Szene (Schaltung, Motor, Lampe, Kessel) wird per Klick
**geöffnet**: Kamera fährt heran, daneben der Schaltplan bzw. das Prozessbild
mit Knotenspannungen, Strömen und dem **Rechenweg** (Kirchhoff, P = U·I, …).
Technisch ist das die zweite Lage (`Teil.plan`) aus v2, nur mit Rechenweg
und Kamerafahrt.

### 2.2 Drei Maßstabsebenen
1. **Maschine** — das Diorama auf dem Labortisch.
2. **Plan** — Schaltplan, Strahlengang, Wärmenetz, Zustandsdiagramm.
3. **Teilchen** — Elektronengas im Draht, Gasteilchen im Kolben, Gitterschwingung,
   Zerfall eines Kerns. Reine Veranschaulichung derselben Zahlen (kein
   eigener Löser), damit das Teilchenmodell aus Kl. 7/8 sichtbar wird.

### 2.3 Ereignis-Pins (die Übergaben)
Wo ein Rechenwerk an das nächste übergibt, entsteht ein **Ereignis**:

```ts
interface LaborEreignis {
  id: string;
  t: number;               // s seit Versuchsbeginn
  art: Ereignis;           // stoss | kontakt | strom | licht | waerme | magnet | induktion | schwingung | zerfall | ladung | druck
  ort: Punkt;              // wo das Icon steht
  von: string; nach?: string;   // Teil-Kennungen
  werte: { name: string; wert: number; einheit: string }[];
  rechnung: { formel: string; eingesetzt: string; ergebnis: string };
  kapitel: string;         // Kapitel aus lib/physik/lehrplan.ts
}
```

Der Löser erzeugt sie an den Brücken (Stoß ≥ Schwelle, Kontakt schließt/öffnet,
Strahl trifft Teil, Wärmequelle geht an, Induktion durch Flussänderung …).
Anzeige: kleines Icon am Ort; Klick öffnet die Karte (Art, Wert, Formel mit
eingesetzten Zahlen). **Zeitleiste:** alle Ereignisse in einer Reihe; weil der
Versuch deterministisch ist (festes 60 Hz), kann man zurückspulen und
Ereignisse nacheinander anspringen.

### 2.4 Energiebuch
Aus den Ereignissen entsteht von selbst ein **Energieflussdiagramm** (Sankey):
Hubarbeit → Bewegungsenergie → elektrische → Licht + Wärme, mit Wirkungsgrad je
Stufe und Summe = Erhaltung. Trifft Lehrplan Kl. 8 (Energieflussdiagramme,
Wirkungsgrad, Erhaltung, Entwertung) und Kl. 9/10 (Leistung, Kosten) und prüft
sich selbst: summiert sich die Bilanz nicht, ist ein Ereignis vergessen worden.

## 3. Lehrplan-Bindung (eine Tabelle, drei Verbraucher)

`lib/physik/lehrplan.ts` hat je Lernbereich des Thüringer Lehrplans Physik 2026
ein **Kapitel**: Bauteile, Bauplan, Ereignisarten, Stand. Daraus lesen:

- der Kapitel-Wähler im Labor (Thema → Teile und Bauplan bereit),
- die Teilesätze je Klasse (Lehrkraft sperrt/gibt frei nach `bauteile`),
- `scripts/physik-lehrplan-links.mjs`: schreibt den Link »🔬 Physiklabor« an jede
  Karte (JSON `public/curriculum/physik_thueringen.json`),
- der Test `physik.lehrplan.test.ts`: jede Karte außer Astronomie gehört zu einem
  Kapitel. Kommt ein Lernbereich im Lehrplan dazu, wird der Test rot.

Fakten aus dem Datenbestand:
- Der Lehrplan heißt »Physik und Astronomie«, Blöcke **7/8** und **9/10**. Astronomie
  (Sonnensystem, Sterne, Universum, Strahlungshaushalt) bleibt draußen.
- **RS und GY ordnen verschieden ein:** Elektrizitätslehre und Magnetismus liegen
  im Gymnasium in 7/8, in der Regelschule in 9/10 (`blockRS`); »Elektrische Energie
  und Leistung im Alltag« ist im GY ein Bereich Energie, in der RS Elektrizitätslehre.
  Darum matcht das Kapitel über den Lernbereich, nicht den Bereich.
- **Kl. 5/6** ist in Thüringen »Natur und Technik«; dieser Lehrplan fehlt im
  Datenbestand. Die vier Kapitel dafür sind Platzhalter ohne Karten (gleiche
  Pipeline, sobald das PDF da ist). **Kl. 11/12** (Kursstufe) ebenfalls.

## 4. Neue Rechenwerke (Lücken gegenüber v2)

| Kapitel | Was fehlt | Aufwand |
|---|---|---|
| Magnetismus/Induktion | **da:** Magnet, Spule, Eisenkern, Fluss, ΔΦ/Δt, Lenz (`kern/magnetik.ts`: Dipolmodell, Kraft F = ∇(m·B), Eisen χ = 3, Spule als Quelle mit Innenwiderstand). **Trafo/Dynamo da:** Wechselspannung in Zeitlupe (0,2–5 Hz, `kern/strom.ts`, Effektivwerte in `kern/wechsel.ts`), echte Selbstinduktion L = μ₀μN²A/l mit gekoppelten Spulen im Netzlöser (`kopplung` in `kern/netz.ts`, θ-Verfahren, vier Teilschritte je Takt), Joch (geschlossener Eisenring, k ≈ 0,95), Transformator U₂/U₁ = k·N₂/N₁, Fahrraddynamo mit Lenz-Bremse und Antriebsmoment. **Oszilloskop da** (`kern/oszi.ts`: Oszilloskop mit Tastkopf als Kanal 2, 10 MΩ Eingang, Ringspeicher der Teilschritte, Trigger, AC/DC, XY, Standbild; f, T, U_ss, U_eff und Phase Δφ = 360°·Δt/T aus den Nulldurchgängen; Bild in 2D und als Leinwand auf dem 3D-Gerät). **Blindleistung und Kompensation da** (Leistungsdreieck S/P/Q und cos φ an der Wechselquelle, Spule parallel zum Kondensator kompensiert). **Glasblock da** (zwei parallele Flächen, Parallelverschiebung v = d·sin(α − β)/cos β gemessen und vorgerechnet). **Beugungsgitter da** (sin θ = k·λ/g, Ordnungen 0, ±1, ±2 mit festen Leistungsanteilen, Strichzahl einstellbar, Rot stärker gebeugt als Violett, Wellenlänge aus dem Winkel). **Prisma + Dispersion da** (Cauchy n = A + B/λ², Kron-/Flintglas/Wasser, Strahler mit Spektrum in 7 Farben oder einfarbig, Snellius an den drei Flächen, Totalreflexion, Ereignisse mit Rechnung; Umkehrprisma). **Elko-Durchschlag da** (Nennspannung 6,3–100 V; darüber leitet er mit 0,5 Ω, Energie ½·C·U² wird gemeldet; Plattenkondensator nicht, 24 V reichen dort nie). **Offen:** Blindleistung als Anzeige, Drehstrom, Einschalt-Funken | mittel |
| Elektrostatik | **da:** Ladung, Coulomb, Influenz, Ladungsausgleich, Elektroskop mit Erdung (`kern/elektrostatik.ts`). **Feldlinienbild da** (`kern/feldlinien.ts`: Runge-Kutta auf dem normierten Feld, Linien je Ladung im Verhältnis der Beträge, Dipol/Überschuss/nur Minus; Knopf »⚡ Feldlinien« in 2D). **Kondensator da** (`kern/kondensator.ts`, im MNA-Löser `strom.ts` als θ-Verfahren mit der Ladung als Zustand): Elko (RC-Glied, Blitz über LED, Energie ½·C·U² und die Hälfte-Wärme-Regel) und Plattenkondensator (C = ε₀·ε_r·A/d, Abstand und Dielektrikum im Versuch verstellbar; abgeklemmt bleibt Q, angeschlossen bleibt U). **Kondensator am Wechselstrom da** (`Welt.kondensatorWechsel`: X_C = 1/(2π·f·C), Phase aus cos φ = P/(U·I), I = U/X_C; Baupläne Strom-eilt-voraus und Tiefpass an der Grenzfrequenz mit Oszilloskop: 71 % und 45°). **Schwingkreis da** (`Welt.schwingkreis`: Thomson f₀ = 1/(2π·√(L·C)), Güte Q = √(L/C)/R; freie gedämpfte Schwingung mit Messung der Frequenz, Resonanz unter Antrieb mit X_L = X_C und Spannungsüberhöhung). **Reibungselektrizität da** (`kern/reibung.ts`: Reibstab und Reibtuch nach der Spannungsreihe; nur Gleiten trennt Ladung, ΔQ_Stab = −ΔQ_Tuch, Sättigung 25 nC je Stufe, 63 % nach 15 cm Reibweg; beide sind Isolatoren und gleichen bei Berührung nichts aus; von Hand mit dem Zeiger oder per Rutsche). **Funke da** (`pruefeFunken` in `elektrostatik.ts`: Spannung der Kugeln aus den Oberflächenpotentialen, Durchschlag bei E = U/d ≥ 3 MV/m, danach gleiches Potential, Ladung erhalten, Energie ½·Q·U als Ereignis, Funkenzeichnung). **Frequenzfilter da** (`Welt.rcGlied`: f_g = 1/(2π·R·C), Durchlass am Kondensator = Tiefpass, am Widerstand = Hochpass; Bauplan Hochpass, Aufgabe). **Aufladen durch Berühren da** (geladener Stab an Elektroskop oder Kugel: 25 % Wirksamkeit, τ = 0,5 s, Ladung bleibt nach dem Wegnehmen). **Offen:** Feldlinien der Kondensatorplatten im Raum (Streufeld nur angedeutet) | klein |
| Wärme | Bimetall, Aggregatzustände, Wasserbad, Wärmeübertragung sichtbar | mittel |
| Halbleiter | **da:** Diode, LED, Solarzelle (Photostrom, U_oc, MPP, η) und LDR (`kern/halbleiter.ts`, Newton-Schleife in `strom.ts`). **Offen:** Transistor als Schalter, Temperaturabhängigkeit der Kennlinie | klein |
| Wellen | **da:** Töne — Glocke, Stimmgabel, Lautsprecher, Mikrofon, Pegel, Resonanz (`kern/schall.ts`). **Wellenseil da** (`kern/welle.ts`: Reflexion, stehende Welle, Interferenz, Schwebung). **Wellenwanne da** (`kern/wanne.ts`: 2D-Wellengleichung in Flussform, c = 0,3 m/s, Strand oder Wand am Rand; Punkt-, Zwei-Punkt- und Linienerreger; Spalt, Doppelspalt, Spiegelwand, Flachwasser; Wellen- oder Intensitätsanzeige; 3D mit Wasserrelief). **Echo und Doppler da** (`kern/echo.ts`: Schall in Zeitlupe, c = 2 m/s; jeder Wellenberg ist ein Kreis um den Ort seiner Aussendung, das Ohr meldet ihn, wenn der Kreis ankommt — Doppler f′ = f·(c+v_B)/(c−v_Q), Echo s = c·Δt/2 über Spiegelquellen, Schallschatten hinter der Wand, Machscher Kegel bei v > c; Sirene, Ohr, Echowand). **Offen:** Wellenwanne mit eigenem Hindernis zum Ziehen, Reflexion an bewegten Wänden (Radar), Schallbeugung | mittel |
| Kernphysik | **da:** Präparat, Zählrohr, Zerfall (Zufall, Halbwertszeit), Abschirmung (`kern/radioaktiv.ts`: Poisson-Würfel mit festem Anfang, Fensterwinkel p = A/(4πr²)). **Offen:** Absorber mit Dicke und Werkstoff, Zerfallsreihen | klein |
| Gas/Dampf | **da:** Gaszylinder mit Kolben und Last, ideales Gasgesetz, Gay-Lussac, Boyle-Mariotte, Arbeit (`kern/gas.ts`). **Dampf da:** Dampfzylinder mit Sieden, Verdampfungswärme, Wirkungsgrad (`kern/gas.ts`). **Carnot-Kreis da** (`kern/carnot.ts`: ideales Gas auf vorgegebener Bahn im (V, T)-Raum, W, dU und dQ je Takt aufsummiert; η = 1 − T_k/T_h folgt aus der Buchführung; endlicher Wärmeübergang G gibt T_gas = T/(1 ± x) und damit Entropieerzeugung, η fällt mit der Drehzahl; rückwärts als Wärmepumpe mit ε = T_h/(T_h − T_k); p-V-Diagramm live in 2D und 3D). **Offen:** Carnot-Maschine am Wärmenetz (Bäder aus Teiltemperaturen) und mit Welle/Generator, Zweitakt-Maschine mit Ventilen und Schwungrad, adiabatische Erwärmung beim schnellen Verdichten, Gasaustausch zwischen Zylindern | mittel |
| Messgeräte | **da:** Voltmeter (10 MΩ parallel), Amperemeter (in Reihe, ohne Spannungsabfall), Thermometer (Glasröhrchen, Schraube leitet Wärme), Stromzähler (kWh, Kosten), alle mit Ablesung am Gerät im Versuch. Offen: Lichtschranke, Stoppuhr, Kraftmesser | klein |

## 5. Aussehen (three.js)

Dunkles Labor, Diorama auf einem Tisch mit leichtem Tilt-Shift, PBR-Material.
Strahlen als leuchtende Volumen mit Bloom; Strom als wandernde Lichtpunkte im
Kabel; Wärme als Glühfarbe nach Planck und Flimmern über heißen Teilen;
Feldlinien als Partikel. Ablauf: Box2D rechnet in `x/y`, die Szene bekommt aus
Teilmaß + Tiefe (`TIEFE` in `material.ts`) einen Körper. Ohne WebGL bleibt der
Baukasten bedienbar (wie in v2, Test in jsdom). Schwere Modelle:
`docs/physik-modelle-auftrag.md`.

## 6. Reihenfolge

1. **Übernahme** (erledigt): v2 als Modul `physik`, Tests, Lehrplan-Tabelle.
2. **Ereignisse**: `lib/physik/kern/ereignis.ts` (Erzeugung an den Brücken) + Tests,
   Pin-Icons + Karte in der Oberfläche, Zeitleiste mit Spulen.
3. **three.js-Bühne**: Pixi → three.js (Teile, Verbinder, Strahlen, Glühen), Pixi-Pfad als Rückfall.
4. **Erste Kette** (erledigt): Kugel → Wippe → Taster → Strahler → Linse → Bimetall → Glocke
   als Bauplan `kettenreaktion` (Test `physik.kette.test.ts`: Reihenfolge der Ursachen, Stille ohne
   Kugel, Energiebilanz). Neu dafür: der Schalter kann als Taster durch Berührung schalten
   (`betaetigung`, `rastet`; Box2D-Kontaktdaten), das Bimetall (Motor auf Winkel ∝ ΔT, springt
   bei der Schwelle um), die Glocke (Stoß → Ereignis »Schwingung«, λ = c/f, Ton per WebAudio) und
   das Energiebuch (`Welt.energie()` bucht je Takt; Sankey in `Energiebuch.tsx`).
5. **Kapitel nach Lehrplan** in der Reihenfolge Kl. 7/8 → 9/10, je Kapitel: Bauteile,
   Bauplan, Aufgabe, Test.
6. **Modi**: Aufgaben mit Sternen (**da**: `lib/physik/aufgaben.ts`, Ziele als Daten,
   `pruefe` lässt den Aufbau laufen, Musterlösung je Aufgabe als Test), Teilesätze je Klasse (**da**: `lib/physik/klasse.ts`, `KlassePanel`, `ToolSession.settings`; Seite `simulationen/physik/page.tsx` gibt der Lehrkraft ihren Code),
   Live-Sitzung (**da**: Sterne im Dashboard über `useSimStand`; Kettenbörse `api/routers/physik_live.py` + `lib/physik/live.ts`, ohne Freitext, Test `physik.boerse.test.tsx` prüft, dass alle Baupläne die Serverregeln bestehen). Offen: gleichzeitiges Bauen an einer Kette.
7. **Lexi-Rundgänge** je Kapitel (`lexi.json`): Überblick, Induktion, Messen und Licht sind da; weitere Kapitel folgen nach Bedarf. README und Wiki stehen noch aus (erst nach dem Merge).

## 7. Offen

- Natur-und-Technik-Lehrplan 5/6 (PDF) und ggf. Kursstufe 11/12.
- Schwere Modelle auf dem großen Rechner (Auftragsdatei).
- Ob Box2D in 60-Hz-Takten für Ketten mit > 300 Körpern in einen Web Worker muss
  (v2 misst: 300 Körper = 40 % Echtzeit).
