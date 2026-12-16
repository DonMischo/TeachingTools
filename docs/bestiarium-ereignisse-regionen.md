# Bestiarium: Ereignisse, Unterwelt und die fünf fehlenden Landschaften

Ziel: mehr Vielfalt in der Sammlung. Heute sind 172 von 668 Karten unerreichbar (Meer 50, Wüste 36, Regenwald 37, Himmel 27, Eis 22),
und nur die Hauptstadt kennt Ereignisse (vier Köder, Vampirbesuch, Wasserspeier). Die Mimik ist überall eine Truhe mit Rang 1.

Reihenfolge der Umsetzung: Abschnitt 1 bis 7. Jeder Abschnitt ist für sich spielbar und getestet, bevor der nächste beginnt.

## Grundsatz: Ereigniswesen

Ein Wesen, das nur über ein Ereignis kommt (Sarg, Köder, Auftauchen, Jagd), steht nicht mehr frei auf der Karte. `EREIGNIS_WESEN`
(ereignisse.ts) sammelt diese Kennungen; `wesenPlaetze` (welt.ts) lässt sie aus. Die Sammelzählung der Region zählt sie weiter mit.

Neue Ereignisarten neben `koeder | nachtbesuch | nachtgast`:

| Art | Ablauf |
|---|---|
| `sarg` | Ein Sarg im Innenraum. Man untersucht ihn; eine Bedingung (Nacht, Gegenstand, Handlung) weckt das Wesen. |
| `auftauchen` | Ein Zeichen erscheint (Wellen, Licht, Nebel). Das Wesen taucht auf und bewegt sich auf die Spielfigur zu. Einzigartige Wesen nur einmal. |
| `jagd` | Das Wesen pirscht von außerhalb der Sicht heran, nachts schneller. Fackellicht hält es auf Abstand. Holt es einen ein, beginnt das Duell mit Nachteil; stellt man es vorher, ist es ein normales Duell. Wer die Karte verlässt, beendet die Jagd. |

## 1. Mimiken je Region

- Rang = Stufe des Gebiets (`gebietStufe`), KI nach Rang (`kiFuerRang`), Deckschwere wie wilde Wesen.
- Hort wächst mit der Stufe (Taler × Stufe); was die Mimik bei einer Niederlage nimmt, ebenso.
- Tarnung je Region (2D als SVG, 3D aus Sculta):

| Region | Tarnung |
|---|---|
| Dorf, Burg, Kulturdörfer | Fass bzw. Truhe |
| Wald, Finsterwald, Mythischer Wald | Hohler Baumstumpf |
| Gewässer, Moor, Meer | Weidenkorb |
| Höhlen | Erzlore |
| Gebirge, Eis | Rucksack |
| Wüste, Regenwald, Himmel, Unterwelt | Truhe |
| Friedhof | keine Mimik: Die Särge der Gruft sind die Überraschung |

Erst geöffnete oder entlarvte Verstecke zeigen, was sie sind; vorher sehen echte Schätze und Mimiken gleich aus.

## 2. Friedhof: die Särge der Gruft

Die Gruft (`graveyard-gruft0`) hat zwei Sarkophage. Drei Wesen kommen nur noch aus ihnen:

| Wesen | Auslöser | Was passiert |
|---|---|---|
| Strzyga | Nachts den Sarg mit der Sichel auf dem Deckel öffnen | Mit zwei Seelen begraben: die zweite erwacht. Duell. |
| Nachzehrer | Am Sarg horchen: Schmatzen | Eine Münze in den Mund legen (Brauch) weckt ihn zur Begegnung; wer geht, lässt ihn schlafen. |
| Pocong | Die Knoten des Leichentuchs lösen | Er hüpft einem durch die Gruft nach; holt er einen ein, Duell. |

## 3. Ritualkreis und Unterwelt (Stufe 5)

- Auf dem Friedhof liegt ein Ritualkreis (neues Objekt `ritualkreis`, 2D-Kachel und Sculta-Modell). Er öffnet den Weg in die Unterwelt,
  wenn man Stufe 5 erreicht hat und **Totenkerzen** dabeihat (Rufus fertigt sie; Stoff: **Grabwachs** aus dem Verlies des Gebirges).
- Neue Region `underworld` (Stufe 5), drei Gebiete:
  - **Ufer des Styx** (`styx`, griechisch): Kerberos, Tod (death), Meng Po (Suppe des Vergessens an der Brücke), Heibai Wuchang, Jeoseung Saja, Charon-artige Fährstelle
  - **Hels Nebelhallen** (`gericht`, nordisch): Garm, Nidhöggr, Erlik, Baron Samedi
  - **Höllenschlund** (`abgrund`, christliche Hölle): Apep, Abaddon, Belial, Dämon, Teufel, Iblis, Lilith
- Diese Wesen ziehen vom Friedhof in die Unterwelt; der Friedhof behält Gräber und Wege (63 Wesen).
- **Kerberos-Ereignis**: Kerberos bewacht das Tor zur Halle. Er schläft nur bei Musik (Leier/Flöte von Rufus) oder lässt sich mit Honigkuchen
  ablenken (wie bei Orpheus und Psyche). Wer ihn weckt, muss ihn im Duell schlagen (legendär); wer ihn einschläfert, kommt an ihm vorbei
  und bekommt seine Karte erst, wenn er ihn später besiegt.
- Hüter der Unterwelt, zwei Trainer, ein Händler (Totenfährmann). Drei Unterwelten gehen von West nach Ost ineinander über (`unterwelt_raster.py`, `hel_ab`, `glut_ab`; gemalt in `karte_malen.py unterwelt_toenen`, 3D in `hoehlenwelt.ts`): griechisch (aschgrauer Fels, Styx, Säulen, Asphodelos; Kerberos, Thanatos), nordisch (Hel: frostblauer Fels, gefrorene Seen, Nebel; Garm, Nidhöggr) und die christliche Hölle (rotes Basalt, Lavaseen, Schwefel; Teufel und Dämonen).

**Umgesetzt** (Stand 2026-12-15):

- `unterwelt.ts`: Wesen und Gebiete (styx, gericht, abgrund), Ritualstufe, Ankunft. `daten.ts` lässt die 16 Wesen umziehen (`herkunft:
  "graveyard"`, Texte aus texte/graveyard.json); das Friedhofsgebiet im Osten heißt jetzt `schwelle`. Der Friedhof behält 59 Karten.
- Stufen kommen aus `GEBIET_STUFE` (stufen.ts) statt aus der Reihenfolge; `ab` zählt die Hüter aller spielbaren Gebiete darunter.
- Karte: `scripts/bestiarium/unterwelt_raster.py` (56 × 38, Höhle; Wasser östlich von `glut_ab` = 37 ist Glut). Gemalt mit
  `karte_malen.py underworld`: als Höhle gemalt, dann umgefärbt (`unterwelt_toenen`: Basalt, grüner Styx, Glut). 3D: Höhle des
  TaskCrawlers, Glut als leuchtende Fläche (`glut` in der Ebene, hoehlenwelt.ts), eigenes Licht und Aschefunken (`ton` in szene.ts).
- Kein Weg am Kartenrand: Hinein nur durch den Ritualkreis (Friedhof, Feld 41,7, 3 × 3, begehbar), hinaus durch die Tür am Westrand.
  Drei Gänge an der Kartenkante führen ins Umland. Nach dem ersten Besuch bringt der Teleportstein einen hin.
- Leute: Fährmann Charis (Händler), Seelenführerin Ianthe, Knochenleser Morten, Glutwächter Brann (Trainer, Rang 5), Hüterin
  Schattenfürstin Nyx (Rang 5, Pixelfigur in `scripts/npcs/zeichne_berufe.py`).
- Totenkerzen (Reisebedarf) aus Grabwachs (Verlies im Gebirge), zwei Kerzen und Wolle.
- Kerberos: Ereignisart `wache` (wie `sarg`): Honig hinwerfen, dann erscheint er zum legendären Duell. Die Musik-Variante und das
  Versperren des Tors fehlen noch.

## 4. Einzigartige Wesen (Ereignis `auftauchen`)

| Wesen | Region | Ereignis |
|---|---|---|
| Nessie (legendär) | Gewässer, Seen | Wellen auf dem See, sie taucht auf und schwimmt zum Ufer nächst der Spielfigur. Nur eine Begegnung; danach bleibt eine Sichtung auf der Karte. |
| Kelpie | Gewässer | Weißes Pferd am Ufer. Mit Zaumzeug (Rufus) Duell; ohne zieht es einen ins Wasser: Taler weg. |
| Lorelei | Gewässer, Flüsse | Singt in der Dämmerung auf einem Felsen und zieht einen zu sich. Wachs in den Ohren (Rufus) lässt einen stehen bleiben. |
| Einhorn (legendär) | Wald | Nur in der Dämmerung auf einer Lichtung, nur wer still steht. Wer läuft, verscheucht es. |
| Werwolf | Wald | Nur in Vollmondnächten (jede siebte Nacht). |
| Irrlicht | Moor | Lichter locken nachts vom Weg. Wer folgt, findet es (und eine Moorfalle). |
| Krampus | Gebirge | Nur im Dezember; Perchta in den Rauhnächten. |

**Umgesetzt** (Stand 2026-12-15): Ereignisart `auftauchen` in `ereignisse.ts` (`wann`, `wege`, `wannPasst`, `auftauchenGeht`, `wegGehen`).

- Das Zeichen steht nur auf der Karte, solange sich das Wesen zeigt; auf der Weltkarte steht es immer, mit dem Hinweis auf die Zeit.
- Zeiten: Dämmerung (Morgen und Abend, gut eine Spielstunde), Nacht, Vollmond (Nacht, jede siebte `nachtNr`), Dezember und Rauhnächte
  (nach dem echten Datum: Krampus 1. bis 24. Dezember, Perchta 25. Dezember bis 6. Januar).
- Wege: Jedes Ereignis hat Wege (`kommt`, `scheu`, `verlust`). Zaumzeug (Kelpie) und Ohrenwachs (Lorelei) macht Rufus aus Leder und Eisen
  bzw. zwei Kerzen; ohne sie bleibt nur der Verlust von 25 Talern. Einhorn und Irrlicht scheuen bei der falschen Antwort, Nessie, Werwolf,
  Krampus und Perchta kommen, wenn man standhält.
- Nessie ist einmalig: Hat man die Karte, bleibt nur die Sichtung. Alle anderen kommen nach einer Pause wieder.
- Orte: Nessie (Gewässer, Seeufer 29,16), Kelpie (Flussufer vor der Brücke 10,17), Lorelei (Felsen im Fluss 20,6), Einhorn (Lichtung im
  Wald 14,9), Werwolf (Lichtung im Altwald 45,12), Irrlicht (Moor 34,8), Krampus (Gebirge 23,9), Perchta (Gebirge 13,9).
- Offen: Krampus und Perchta sind nur im Winter zu bekommen (echtes Datum); die Zeichen sind Emoji-Marker, noch ohne eigene 3D-Modelle.

## 5. Jagden (Ereignis `jagd`)

| Wesen | Region |
|---|---|
| Slender Man | Wald, nachts |
| Wendigo | Finsterwald |
| Minotaurus | Höhlen, Labyrinth |
| Mädchen in Rot | Gebirge |

**Umgesetzt** (Stand 2026-12-15): Ereignisart `jagd` (ereignisse.ts) mit der Rechnung in `jagd.ts`, die Ansicht in Bestiarium.tsx.

| Wesen | Region | Wann | Begegnung |
|---|---|---|---|
| Slender Man | Wald | nachts | Duell |
| Wendigo | Finsterwald | nachts | Rätsel |
| Minotaurus | Höhlen | jederzeit | Duell |
| Mädchen in Rot | Gebirge | in der Dämmerung | Rätsel |

- Beginn: 25 bis 30 Sekunden nach dem Betreten der Region, zur rechten Zeit und nach der Pause (10 bis 15 Minuten). Der Jäger startet auf einem
  erreichbaren Feld außerhalb der Sichtweite (8 Felder) und läuft auf dem kürzesten Weg zur Figur; nachts in 0,65-facher Zeit je Feld.
- Fackel (an, nachts oder in der Höhle): Er hält vier Felder Abstand. Ohne Fackel holt er einen ein: Bleibt er ein Feld nah und 1,4 Sekunden
  lang, ist man gefangen.
- Ansprechen, bevor er einen einholt, stellt ihn: normale Begegnung. Gefangen: Beim Duell hält man zwei Handkarten weniger (mindestens vier) und
  der Gegner beginnt (`NACHTEIL_HAND`, DuellBrett.tsx); bei Rätseln und Gesprächen fallen 15 Taler aus dem Beutel.
- Wer 20 Felder wegläuft, die Region verlässt oder drei Minuten wartet, verliert ihn aus den Augen; die Pause beginnt dann trotzdem.
- Der Wendigo steht für Gier und Teilen in den Überlieferungen der Algonkin-Völker, der Slender Man ist eine erfundene Figur von 2009 (Texte
  sagen es). Offen: Der Jäger ist ein Emoji-Marker, noch ohne 3D-Modell.

## 6. Köderstellen in allen Regionen

| Köder (Rufus) | Wesen | Region |
|---|---|---|
| Sack und Laterne, nachts | Elwetritsche | Dorf, Felder |
| Schale Rahm | Brownie / Tomte | Dorf, Häuser |
| Brot und Salz | Domovoi | Dorf, Häuser |
| Rüben | Rübezahl | Gebirge |
| Sack am Hang | Dahu | Gebirge |
| Gurke | Kappa | Japan, Teich |
| Alter Schuh | Leprechaun | Burg |
| Ziege am Strick, nachts | Chupacabra | Amerika |
| Strick und Hund, nachts | Alraune | Moor |
| Spiegelschild | Medusa | Höhlen |

**Umgesetzt** (Stand 2026-12-15): Zehn Lockplätze außerhalb der Hauptstadt (`art: "koeder"`, ereignisse.ts), zehn neue Köder (gegenstaende.ts, alle mit Rezept beim Fallensteller Rufus).

| Köder | Wesen | Ort (Platz) | Wann |
|---|---|---|---|
| Sack und Laterne | Elwetritsche | Dorf (Acker am Dorfrand) | nachts |
| Schale Rahm | Brownie | Dorf, Wohnhaus (Ecke am Kamin) | jederzeit, 10 min Pause |
| Grütze mit Butter | Tomte | Dorf, Hof (Ecke im Stall) | jederzeit |
| Brot und Salz | Domovoi | Dorf, Wohnhaus (hinter dem Ofen) | jederzeit |
| Korb Rüben | Rübezahl | Gebirge (Rübenacker) | jederzeit |
| Sack am Hang | Dahu | Gebirge (steiler Hang) | jederzeit |
| Gurke | Kappa | Japan (Ufer am Teich) | jederzeit |
| Alter Schuh | Leprechaun | Burg (zwischen den Ruinen) | jederzeit |
| Ziegenköder am Strick | Chupacabra | Amerika (Koppel) | nachts |
| Strick und Hundekuchen | Alraune | Moor (Galgenhügel) | nachts |
| Spiegelschild | Medusa | Höhlen (Nische mit Statuen) | jederzeit |

- Diese Wesen stehen nicht mehr frei auf der Karte (`nurEreignis`): Man trifft sie nur am Lockplatz. Die Gerüchte-Markierungen und der Wesenplan lassen sie aus.
- Die Ortstexte erklären die Überlieferung (Elwetritsche und Dahu sind Scherze für Neulinge, der Chupacabra erst seit 1995 bekannt).
- Offen: Der Kappa und der Chupacabra haben je ein Dorf; die übrigen Kulturdörfer (Afrika, China, Indien …) haben noch keinen Lockplatz.

## 7. Die fünf Landschaften

Jede Landschaft folgt der Checkliste in `bestiarium-kulturdoerfer.md` (Karte, Bilder, 3D, Anmeldung, Leute, Tests). Dazu:

| Region | Stufe | Gebiete | Weg von | Zugang (Rufus + Stoff) |
|---|---|---|---|---|
| `sea` Meer | 4 | Schiffe, Küste, Hohe See | Gewässer, Südsee | Seekarte + Boot (Teer aus dem Verlies im Moor) |
| `desert` Wüste | 4 | Tempel, Dünen, Savanne | Orient, Afrika | Schleier + Wasserschlauch |
| `rainforest` Regenwald | 4 | Dschungel, Blätterdach | Südostasien, Amerika | Machete (Stahl vom Schmied) |
| `ice` Eis | 5 | Gletscher, Schnee, Tundra | Gebirge, Steppe | Pelzmantel (Wolfspelz aus dem Verlies im Gebirge) |
| `sky` Himmel | 5 | Wolkenfelder am Taghimmel, dann schwebende Steinwege über der sternklaren Leere (`T` ist dort Luft) | Himmelstor im Mythischen Wald (kein Weg am Kartenrand) | Greifenfeder vom Hüter des Mythischen Walds |
| `underworld` Unterwelt | 5 | Styx (griechisch), Hel (nordisch), Höllenschlund | Ritualkreis auf dem Friedhof | Totenkerzen |

**Stufen als Tabelle** (statt aus der Reihenfolge): 1 Dorf, Wald, Gewässer · 2 Finsterwald, Burg, Friedhof · 3 Moor, Höhlen, Gebirge ·
4 Mythischer Wald, Meer, Wüste, Regenwald · 5 Eis, Himmel, Unterwelt. Der Aufstieg bleibt »je drei Hüter eine Stufe«.

**Texte:** Die 172 Wesen der fünf Landschaften haben noch keine geprüften Texte. Sie laufen durch den Prüfauftrag
(`data/bestiarium/pruefung/ANLEITUNG.md`) in Stapeln zu etwa 15 Wesen: Meer 4, Wüste 3, Regenwald 3, Himmel 2, Eis 2. Das ist Rechercharbeit
mit Quellen und lässt sich gut parallel in eigenen Sitzungen erledigen. Ohne Texte ist eine Landschaft begehbar, ihre Wesen aber nicht spielbar.

**Gäste vorab:** Bis eine Landschaft steht, können einzelne Wesen als Gäste kommen (Yeti am Gipfel bei Schneefall, Sphinx mit Rätsel in der Oase).

**Umgesetzt: Wüste (Vorlage für die übrigen vier).** Karte 64×44 (`scripts/bestiarium/wueste_raster.py`): Dünen aus Felsreihen, Oase mit Teich, Tempelhof mit Pylonen und Gruft, Savanne mit Teichen. Zwei Ausgänge im Süden führen ins Dorf im Orient und ins Dorf in Afrika; die Dörfer haben dafür je einen Ausgang im Norden. `welt_verbinden.py` legt Ausgänge jetzt nur noch an Felder, die vom Start aus zu erreichen sind (sonst lag der Weg in einer abgeschnittenen Lichtung). Der Maler kennt trockene Landschaften (`TROCKEN` in `karte_malen.py`: Sandpalette, Dornbüsche statt Wald und Blumen), `atlas_bauen.py` hat eine Sandkachel, und das Umland (`umlandBild.ts`) lässt den grünen Waldboden weg. Fünf Leute (Händler Idris, Oasenwächterin, Tempelwächter, Savannenjäger, Hüterin Samira; die Hüterfigur entsteht aus einer Vorlage mit `hueter_umfaerben.py`). Zugang: Wüstenschleier bei Rufus, Kamelhaar vom Pferdehirten Temur in der Steppe (Stoff aus Stufe 3, Ziel Stufe 4). 37 Wesen mit geprüften Texten, Region steht in `SPIELBARE_REGIONEN` nach `underworld`.

**Folge für den Aufstieg:** Stufe 5 verlangt jetzt je ein Hüter aller Regionen unterhalb. Mit der Wüste (Stufe 4) steigt die Zahl von 14 auf 15 (`STUFEN[4].ab`); mit Meer und Regenwald kommen zwei weitere dazu, und auch der Ritualkreis zur Unterwelt (Stufe 5) rückt entsprechend später. Spielstände auf Stufe 4 brauchen dann mehr Hüter. Dungeons: Die Wüste bekam nur wenige Höhleneingänge (`umland.ts`), weil sie sonst fast nur epische und legendäre Verliese stellte.

**Umgesetzt: Regenwald, Meer, Eis, Himmel.** Alle vier laufen über `scripts/bestiarium/regionen_raster.py` (Karten 64×44, danach `welt_verbinden.py` und `karte_malen.py <region>`) und folgen der Wüste als Vorlage. Der Maler kennt jetzt vier kahle Paletten (Sand, Strand, Schnee, Wolke; `PALETTEN`, `BUSCH`, `TROCKEN` in `karte_malen.py`, Kacheln in `atlas_bauen.py`), `umlandBild.ts` und `drei/szene.ts` dieselben Farben für Umland und 3D, der Regenwald ist ein dunkler Wald (`DUNKEL_AB`) mit eigenem Grün.

| Region | Stufe | Karte | Zugänge | Zugang (Rufus + Stoff) |
|---|---|---|---|---|
| `rainforest` | 4 | Dschungel mit Fluss und Lianenbrücken, im Osten Baumkronen mit Riesenbäumen und einer Ruine | Dörfer in Südostasien und Amerika | Machete; Klingenstahl von Ritterin Adelheid auf der Burg |
| `sea` | 4 | Festland mit Hafen, Stegen und zwei Schiffen, im Osten Inseln, ringsum ein Strand | Gewässer (Norden) und Dorf in Ozeanien | Boot; Teer von Moorhexe Gesche |
| `ice` | 5 | Tundra, Schneefelder, im Osten ein Gletscher mit See | Gebirge und Jurtenlager der Steppe | Pelzmantel; Wolfspelz von Bergführer Kaspar |
| `sky` | 5 | Wolkenfelder mit Teichen, im Osten der Tempelhof des Himmelreichs | Himmelstor im Mythischen Wald (kein Weg am Kartenrand) | Federschwingen; Greifenfeder von Sternenseher Liran im Mythischen Wald |

Je Region fünf Leute (Händler, drei Trainer, Hüter; die Hüterfiguren mit `hueter_umfaerben.py`), die Texte der 50 / 39 / 22 / 27 Wesen sind geprüft. Die Zugangsstoffe liegen in leichteren Gebieten als das Ziel (Prüfung `bestiariumReisestoffe`).

**Folgen für Aufstieg und Stärke (bewusst so):**
- Stufe 5 verlangt jetzt 13 Hüter der Stufen darunter plus vier Stufenprüfungen: 17 statt 14.
- Die Schwere der Trainer innerhalb einer Stufe richtet sich nach `GEBIET_STUFE` statt nach dem Platz in `SPIELBARE_REGIONEN` (`trainerSchwere`); die Unterwelt ist der schwerste Ort der Stufe 5. Auf Stufe 5 gibt es keine leichten Trainer mehr (Untergrenze 0,5), sonst blieben sie mit ihren Zweisterne-Decks zu weit hinter der Spielerin.
- Die Referenzkraft für Hüter (`referenzKraft`) nimmt alle Gebiete bis zur eigenen Stufe, nicht mehr die ersten drei je Stufe.
- Wenige Höhleneingänge im Meer, im Eis und im Himmel (`umland.ts`), sonst stellen die kleinen Regionen fast nur epische und legendäre Verliese. Der Test »leichte Verliese sind nicht seltener als legendäre« hat jetzt 10 % Spielraum.
