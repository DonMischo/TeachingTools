# Aufbau neu: Produktionsketten, Parzellenwachstum, neue Modelle

Stand 2026-12-16. **Im Spiel** (freigegeben 2026-12-16): Der Reiter »🏰 Aufbau« hat den Umschalter »neu / klassisch«;
»neu« gibt es für die europäische Stadt und ist vorgewählt. Logik: `frontend/src/lib/stadt/neu/`, Oberfläche und 3D:
`frontend/src/components/stadt/neu/`, Modelle: `scripts/stadt/sculta/`.

## 1. Entscheidungen

| Frage | Stand |
|---|---|
| Wie kommt es ins Spiel? | Umschalter »neu / klassisch« im Reiter. |
| Welche Baustile? | Nur europäisch; die anderen elf laufen klassisch. |
| Dörfer als automatische Versorger | Entfallen; Höfe setzt man selbst. |
| Alte Spielstände | Bleiben im klassischen Modus ladbar, werden nicht umgerechnet. |
| Brücken | Fehlen noch; die Stadt wächst nur auf der Marktseite des Flusses. |

## 2. Spielidee

Man setzt nur die wichtigen Gebäude und die Betriebe. Häuser und Straßen entstehen von selbst um sie herum.
Wie bei Anno steigen die Häuser in Ständen auf, wenn Dienste und Waren stimmen.

1. Marktplatz setzen → Siedler ziehen ein.
2. Fisch und Wasser → Häuser füllen sich.
3. Tuch (Schäferei → Weberei) und Kapelle → Handwerker.
4. Brot (Hof → Mühle → Bäckerei), Bier (Hopfen → Brauerei), Kirche → Bürger.
5. Salz, Badehaus, Rathaus → Patrizier.
6. Dom: Grundstein, dann drei Bauabschnitte, die Ziegel, Stein, Werkzeug und Lohn verbrauchen.

| Stand | Plätze je Haus | Dienste | Waren | Ausbau |
|---|---|---|---|---|
| Siedler | 8 | Markt, Wasser | Fisch | – |
| Handwerker | 14 | + Kapelle | Fisch, Tuch | Bretter |
| Bürger | 22 | + Kirche | + Brot, Bier | Bretter, Ziegel |
| Patrizier | 30 | Markt, Wasser, Kirche, Bad, Recht | Brot, Bier, Tuch, Salz | Ziegel, Stein, Werkzeug |

### Gebäude und Ketten

S = Siedler, H = Handwerker, B = Bürger, P = Patrizier. »ab 90 S« heißt: frei ab 90 Siedlern. Bei Stellen nennt der
Buchstabe den niedrigsten Stand, der sie besetzen kann.

| Gebäude | Kosten (Taler, Stoffe) | braucht → liefert | Stellen | frei ab |
|---|---|---|---|---|
| Marktplatz | 100, 4 Holz | Dienst Markt | – | Start |
| Brunnen | 40 | Dienst Wasser | – | Start |
| Holzfäller (Wald) | 60 | → Holz | 4 S | Start |
| Fischerhütte (Ufer) | 80, 4 Holz | → Fisch | 4 S | Start |
| Sägewerk | 100, 10 Holz | Holz → Bretter | 4 S | 50 S |
| Kapelle | 120, 6 Holz, 6 Bretter | Dienst Kapelle | – | 90 S |
| Schäferei | 110, 6 Holz, 4 Bretter | → Wolle | 4 S | 130 S |
| Weberei | 150, 8 Holz, 6 Bretter | Wolle → Tuch | 4 S | 130 S |
| Kornbauernhof | 160, 8 Holz, 6 Bretter | → Korn | 4 S | 60 H |
| Mühle | 180, 10 Holz, 8 Bretter | Korn → Mehl | 4 H | 60 H |
| Bäckerei | 160, 8 Bretter | Mehl → Brot | 4 H | 60 H |
| Lehmgrube (nahe Wasser) | 100, 4 Bretter | → Lehm | 4 S | 130 H |
| Ziegelei | 200, 10 Holz, 8 Bretter | Lehm, Holz → Ziegel | 4 H | 130 H |
| Kirche | 300, 20 Bretter, 15 Ziegel | Dienst Kirche und Kapelle | – | 220 H |
| Hopfengarten | 140, 8 Holz | → Hopfen | 4 S | 220 H |
| Brauerei | 220, 10 Bretter, 8 Ziegel | Hopfen → Bier | 4 H | 220 H |
| Rathaus | 350, 20 Bretter, 20 Ziegel | Dienst Recht | – | 90 B |
| Badehaus | 300, 10 Bretter, 12 Ziegel | Dienst Bad | – | 90 B |
| Steinbruch (Hang) | 200, 10 Bretter | → Stein | 4 S | 170 B |
| Erzgrube (Hang) | 220, 10 Bretter | → Erz | 4 S | 170 B |
| Schmiede | 260, 10 Ziegel | Erz, Holz → Werkzeug | 4 H | 170 B |
| Salzkontor (Ufer) | 350, 12 Bretter, 10 Ziegel | → Salz | 4 B | 200 B |
| Dom | 2000, 40 Ziegel, 40 Stein | Dienst Kirche und Kapelle | – | 90 P |

Der Dombau verbraucht danach 180 Ziegel, 180 Stein, rund 60 Werkzeug und 12 Taler je Sekunde (etwa 12 Minuten).
Verbrauch, Erzeugung je Sekunde und die Ränge stehen in `lib/stadt/neu/regeln.ts`.

**Damit man nie hängen bleibt:**

- Das Ziel (nächste Freischaltung) ist immer bekannt; dazu Ränge nach Einwohnerzahl als Zwischenziele.
- Fehlende Baustoffe kann man zum vierfachen Preis zukaufen.
- Der Unterhalt ist höchstens 80 % der Einnahmen. Auch eine verbaute Stadt spart wieder Geld an.
- Fischer bekommen zuerst Arbeiter, damit wahllos gesetzte Betriebe die Nahrung nicht abwürgen.
- Neue Siedler kommen nur, solange der Fisch reicht. Das begrenzt auch alle höheren Stände; die Oberfläche muss es
  deutlich sagen (`welt.nahrungKnapp`).

## 3. Wachstum ohne Lücken

**Alt:** Häuser (fest 3 × 3) wurden einzeln an Straßenfelder gesetzt. Geplante, aber nie gebaute Straßen sperrten
Felder, und ein Neubau durfte das Wegenetz nicht durchschneiden.

**Neu** (`viertel.ts`):

- Das Land zwischen den geplanten Straßen ist vorab vollständig in Parzellen geteilt (Haus + Garten).
- Als Nächstes wird die freie Parzelle bebaut, die nah am Markt liegt und viele Nachbarn hat.
- Aufsteigen dürfen zuerst die Häuser am Markt. So liegen Patrizier in der Mitte und Siedler am Rand.
- Jedes Stadtgebäude hat einen Straßenring. Ein Neubau kann so das Wegenetz nicht zerschneiden.
- Verdrängte Bewohner ziehen sofort um.
- Höfe, Gruben und Fischer stehen »draußen« und bekommen keinen Ring.
- Stadtgebäude dürfen nicht ins Überschwemmungsgebiet, sonst bleiben dort leere Straßenschleifen.

| Alt (nur Markt, 600 Schritte) | Neu (volle Partie) |
|---|---|
| ![alt](stadt-neuentwurf/wachstum_alt.png) | ![neu](stadt-neuentwurf/wachstum_neu.png) |

Die Bilder haben verschiedene Farblegenden. Neu: Gelb, Rot, Blau, Türkis = die vier Stände, Violett = Gebäude,
Pink = Markt, dunkleres Grün = Überschwemmungsgebiet. Die violetten Punkte im Bogen sind die Höfe und Gruben, die der
Testspieler in gleichem Abstand setzt. Steht der Markt am Rand des Überschwemmungsgebiets, wächst die Stadt nur zu
einer Seite.

## 4. Messungen

Gespielt von Testspielern (`spieler.ts`): *flink* entscheidet alle 5 s, *gemütlich* alle 30 s. 1 Schritt = 1 s.
Sechs europäische Karten (12, 3, 7, 1, 42, 99). **Kein Mensch hat das bisher gespielt.**

| Kennzahl | Ziel | flink | gemütlich |
|---|---|---|---|
| erster Handwerker | 3–6 min | **1,8–1,9 min** | 4,1 min |
| erster Bürger | 9–18 min | **7,1–7,5 min** | 11,1–12,1 min |
| erster Patrizier | 20–30 min | **10,5–11,4 min** | **19,6**–21,6 min |
| Dom fertig | 30–45 min | **25–26 min** | 32–35 min |
| längste Zeit ohne Neues | < 6 min | 4,5–5,2 min | 4,6–5,5 min |

Fett = außerhalb des Ziels. Wer gemütlich spielt, trifft die Ziele. Flinke Spieler sind nach 11 Minuten bei den
Patriziern und brauchen dann 14 Minuten für den Dom. Weiter an Testspielern zu drehen lohnt nicht; das muss ein
Spieltest entscheiden.

| Vergleich | alt | neu |
|---|---|---|
| leere Felder in der Stadt | 16 % | 0–5 % |
| Straßenanteil | 18 % | 28–30 % |
| Kirche auf Häuser setzen | 18 von 48 möglich, 22 wegen Wegenetz abgelehnt | 94 von 162 möglich, 0 wegen Wegenetz |
| Bewohner beim Überbauen verloren | 8 | 0 |

- **Nur Markt gesetzt:** bleibt bei 35 Einwohnern.
- **Wahllos gebaut:** kommt je nach Karte nur bis Siedler oder Handwerker, lässt sich aber retten. Das ist für die
  Karten 12 und 7 als Test festgehalten.
- **Rechenzeit:** ein Schritt 0,2 ms, ein Bauvorgang bei 160 Häusern 68 ms.

## 5. Gelände und Spielstand

- Fehlt Wasser, Hang oder Wald auf der Karte, gehen Fischer, Gruben und Holzfäller trotzdem überall, mit 60 % Ertrag.
- Bauland ist bis 25° Neigung, auf engen Karten bis 32°. Reicht es auch dann nicht (manche Gebirgstäler), sagt die
  Oberfläche, dass das Gelände zu steil ist.
- Gespeichert wird im Browser, je Konto und Gelände: Gebäude, Häuser, Lager, Taler. Straßen und Parzellen
  entstehen beim Laden neu (`speicher.ts`, mit Versionsfeld). Der Spielstand wandert nicht auf andere Geräte.

## 6. Modelle, Straßen und Farben

Pipeline: Text (`*.haus`) → `sculta` → `.glb` → `palettekit` für Farbfassungen → alles in
`frontend/public/modelle/stadt/neu.glb` (Farben in den Ecken).

```powershell
node scripts/stadt/sculta/bauen.mjs <zwischenordner>
```

`palettekit` wird als Nachbar-Repository (`../palettekit`) erwartet. Eigenheiten von `sculta`: je Liste nur ein
`for` (verschachtelt mit `add([...])`), Achsen als Text (`axis="y"`).

![Häuser](stadt-neuentwurf/haeuser.png)

37 Netze, zusammen rund 430 kB. Die Dachfarbe zeigt den Stand, die Wandfarbe variiert je Haus.

Straßen sind kein Modell: aus den Straßenfeldern entsteht ein Abstandsfeld, mit dem das Gelände ein zweites Mal
gezeichnet wird (`components/stadt/neu/strassen.ts`). So liegen sie ohne Stufen auf dem Boden, Knicke sind Bögen.

## Planen und Sandkasten (seit 2026-12-16)

Beide Reiter haben denselben Umschalter wie der Aufbau. »klassisch« ist der bisherige Zeichen-Editor mit allen
Stadttypen; eine TaskCrawler-Station, die Planen oder Sandkasten fest vorgibt, öffnet ihn. Der frühere Reiter
»Bauen« (2D) ist entfernt; seine Lageregeln leben in `lib/stadt/bauen.ts` für den klassischen Aufbau weiter.

- **Sandkasten** (`Welt.sandkasten`): alles frei und kostenlos, Lager immer voll, Zuzug ohne Grenze (drei Häuser je
  Takt). Dienste, Zufriedenheit und die Stände-Pyramide gelten weiter.
- **Planen** (`lib/stadt/neu/auftraege.ts`): fünf Aufträge mit je 3–5 Zielen, normale Wirtschaft, eigener Spielstand
  je Auftrag. Die Sterne zählen mit den klassischen Aufträgen im Dashboard.

Lösbarkeit mit dem Testspieler (Flusstal Seed 12 und Ebene Seed 4, Spielsekunden bei 1×, ab leerem Land):
Marktflecken 120, Tuchmacher 210, Rathaus 480, Domstadt 1530. »Kurze Wege« braucht zusätzlich einen zweiten Markt
und nachverdichtete Dienste. Ein Mensch braucht länger; im Unterricht hat noch niemand die Aufträge gespielt.

## 7. Schwächen und offene Punkte

- **Kein Mensch hat eine ganze Partie gespielt.** Die Zeiten oben stammen von Testspielern.
- Der Straßenanteil ist hoch, weil jedes Gebäude einen eigenen Ring hat.
- Späte Partien häufen Taler an; es fehlt eine zweite Geldsenke.
- Keine Brücken, kein Handel, nur der europäische Baustil.
- Bei weit herausgezoomter Ansicht überdecken die runden Gebäudezeichen viel.

Tests: `frontend/src/tests/stadtNeu.test.ts`, `stadtNeuStrassen.test.ts`.
