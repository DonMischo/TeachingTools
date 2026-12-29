# SCHLUND: Schwarze Löcher fressen Sterne und einander

Stand 29.12.2026: gebaut und mit 24 Gästen per Skript gespielt.

- **Regeln:** `api/schlund_welt.py` (Server, Klasse) und `frontend/src/lib/schlund/welt.ts` (allein) rechnen gleich. `schlund.vergleich.json` hält beide zusammen: nach Regeländerungen mit `schreibe()` aus `api/tests/test_schlund.py` neu erzeugen.
- **Raum:** `api/routers/schlund.py`, 15 Lagen je Sekunde, Üben (`frei`) → `runde` (2, 3, 5 Minuten) → `ende`. Mindestens acht Löcher, der Rest sind Bots. Die Arena wächst ab zehn Löchern.
- **Bild:** `lib/schlund/szene.ts` und `stoffe.ts`: Szene → Lichtablenkung → Löcher → Leuchten → Schatten → Schlussbild. Prüfen mit `?takt` und `window.hpSchlund.takt(n, dt)`.
- **Farben:** Gold bin ich, Blau ist Beute, Rot ist Gefahr (dazu ⚠ am Namen), Violett etwa gleich schwer.

## Gemessen

- 24 Gäste und die Lehrkraft: 15 Lagen je Sekunde ohne Lücke über 0,07 s, 12 kB/s je Gast, API-Container bei 24 % eines Kerns.
- Simulierte Runden nur aus Bots (180 s, je drei Läufe): 8 Löcher: mittlere Bestmasse 289, größte 685 bis 934, je Loch 4,0-mal verschluckt; 16 Löcher: mittlere Bestmasse 267, größte 706 bis 913, je Loch 6,1-mal verschluckt; 32 Löcher: mittlere Bestmasse 218, größte 762 bis 1019, je Loch 6,7-mal verschluckt. Im Spiel selbst gibt es höchstens elf Bots.
- Zweimal zeigte ein Bildschirmfoto ein schwarzes Bild, Ursache nicht bewiesen. In rund 10 000 geprüften Bildern trat es nicht auf; danach kam eine Absicherung gegen ungültige Bildpunkte dazu (`heil()` in stoffe.ts).

## Offen

- Mit echten Leuten spielen: Tempo, Rundenlänge, Fairness gegenüber neu Dazukommenden.
- Klang hören. Bildrate auf Schul-PC und Handy messen.
