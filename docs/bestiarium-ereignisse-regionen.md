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
  - **Styx-Ufer**: Garm, Meng Po (Suppe des Vergessens an der Brücke), Heibai Wuchang, Jeoseung Saja, Charon-artige Fährstelle
  - **Hallen des Gerichts**: Erlik, Tod (death), Baron Samedi, Lilith
  - **Abgrund**: Nidhöggr, Apep, Abaddon, Belial, Dämon, Teufel, Iblis
- Diese Wesen ziehen vom Friedhof in die Unterwelt; der Friedhof behält Gräber und Wege (63 Wesen).
- **Kerberos-Ereignis**: Kerberos bewacht das Tor zur Halle. Er schläft nur bei Musik (Leier/Flöte von Rufus) oder lässt sich mit Honigkuchen
  ablenken (wie bei Orpheus und Psyche). Wer ihn weckt, muss ihn im Duell schlagen (legendär); wer ihn einschläfert, kommt an ihm vorbei
  und bekommt seine Karte erst, wenn er ihn später besiegt.
- Hüter der Unterwelt, zwei Trainer, ein Händler (Totenfährmann). Tileset: Basaltboden, Lava- und Styxwasser, Knochenstaub, glühende Risse.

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

## 5. Jagden (Ereignis `jagd`)

| Wesen | Region |
|---|---|
| Slender Man | Wald, nachts |
| Wendigo | Finsterwald |
| Minotaurus | Höhlen, Labyrinth |
| Mädchen in Rot | Gebirge |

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

## 7. Die fünf Landschaften

Jede Landschaft folgt der Checkliste in `bestiarium-kulturdoerfer.md` (Karte, Bilder, 3D, Anmeldung, Leute, Tests). Dazu:

| Region | Stufe | Gebiete | Weg von | Zugang (Rufus + Stoff) |
|---|---|---|---|---|
| `sea` Meer | 4 | Schiffe, Küste, Hohe See | Gewässer, Südsee | Seekarte + Boot (Teer aus dem Verlies im Moor) |
| `desert` Wüste | 4 | Tempel, Dünen, Savanne | Orient, Afrika | Schleier + Wasserschlauch |
| `rainforest` Regenwald | 4 | Dschungel, Blätterdach | Südostasien, Amerika | Machete (Stahl vom Schmied) |
| `ice` Eis | 5 | Gletscher, Schnee, Tundra | Gebirge, Steppe | Pelzmantel (Wolfspelz aus dem Verlies im Gebirge) |
| `sky` Himmel | 5 | Wolken, Himmelszelt | Gipfel des Gebirges | Greifenfeder vom Hüter des Mythischen Walds |
| `underworld` Unterwelt | 5 | Styx, Gericht, Abgrund | Ritualkreis auf dem Friedhof | Totenkerzen |

**Stufen als Tabelle** (statt aus der Reihenfolge): 1 Dorf, Wald, Gewässer · 2 Finsterwald, Burg, Friedhof · 3 Moor, Höhlen, Gebirge ·
4 Mythischer Wald, Meer, Wüste, Regenwald · 5 Eis, Himmel, Unterwelt. Der Aufstieg bleibt »je drei Hüter eine Stufe«.

**Texte:** Die 172 Wesen der fünf Landschaften haben noch keine geprüften Texte. Sie laufen durch den Prüfauftrag
(`data/bestiarium/pruefung/ANLEITUNG.md`) in Stapeln zu etwa 15 Wesen: Meer 4, Wüste 3, Regenwald 3, Himmel 2, Eis 2. Das ist Rechercharbeit
mit Quellen und lässt sich gut parallel in eigenen Sitzungen erledigen. Ohne Texte ist eine Landschaft begehbar, ihre Wesen aber nicht spielbar.

**Gäste vorab:** Bis eine Landschaft steht, können einzelne Wesen als Gäste kommen (Yeti am Gipfel bei Schneefall, Sphinx mit Rätsel in der Oase).
