/** Die sechzehn Hacking-Spiele in zwei Sektoren des Netzes (Gitterplätze, Höhe, Farbe). */
export type SpielId = "breach" | "terminal" | "knoten" | "rohre" | "ice" | "anruf" | "schloss" | "segmente"
  | "nadel" | "abgleich" | "datenstrom" | "schaltkreis" | "quickhack" | "serverlauf" | "konsole" | "assembler";

export type Sektor = 1 | 2;
export const SEKTOREN: { id: Sektor; name: string }[] = [{ id: 1, name: "Sektor 1 · Klassiker" }, { id: 2, name: "Sektor 2 · Tiefennetz" }];

export type Spiel = {
  id: SpielId; titel: string; icon: string;
  /** Vorbild, nach dem die Spielart gebaut ist (eigene Regeln, keine Inhalte übernommen) */
  vorbild: string;
  kurz: string; anleitung: string;
  farbe: string;
  sektor: Sektor;
  /** Platz im Netz: Gitter (3,5 pro Schritt) und Höhe */
  gx: number; gy: number; gz: number;
};

export const SPIELE: Spiel[] = [
  { id: "breach", titel: "Breach-Protokoll", icon: "🧬", vorbild: "Cyberpunk 2077",
    kurz: "Codes im Raster verketten", farbe: "#f7ec3b", sektor: 1, gx: 3.5, gy: 3.5, gz: 34,
    anleitung: "Wähle Felder abwechselnd in der Zeile und in der Spalte. Die Codes landen im Puffer. Steht eine Folge am Stück darin, ist sie geknackt – der Puffer hat nur wenige Plätze, und die Zeit läuft." },
  { id: "terminal", titel: "Terminal-Knacker", icon: "🖥️", vorbild: "Fallout",
    kurz: "Das Passwort erraten", farbe: "#46ff7a", sektor: 1, gx: 3.5, gy: 0, gz: 70,
    anleitung: "Zwischen dem Datenmüll stehen Wörter. Eines ist das Passwort. Nach jedem Versuch zeigt das Terminal, an wie vielen Stellen das Wort stimmt. Vier Versuche – schließe klug aus." },
  { id: "knoten", titel: "Knoten-Übernahme", icon: "🕸️", vorbild: "Deus Ex",
    kurz: "Das Netz bis zum Kern erobern", farbe: "#ffb62e", sektor: 1, gx: 7, gy: 0, gz: 20,
    anleitung: "Du besitzt den Startknoten. Klicke auf einen Nachbarn, um ihn zu übernehmen. Der Alarm steigt immer schneller. Feste Knoten dauern lang, Datenknoten senken den Alarm. Erreiche den Kern, bevor du entdeckt wirst." },
  { id: "rohre", titel: "Rohrleitung", icon: "🔧", vorbild: "BioShock",
    kurz: "Den Datenstrom umleiten", farbe: "#3fa9ff", sektor: 1, gx: 7, gy: 3.5, gz: 56,
    anleitung: "Drehe die Rohrstücke mit einem Klick, bis der Datenstrom von der Quelle (links oben) zum Ziel (rechts unten) fließt. Wenige Klicks bringen mehr Punkte." },
  { id: "ice", titel: "Matrix-Lauf", icon: "🧊", vorbild: "Shadowrun",
    kurz: "An ICE-Wächtern vorbei zum Host", farbe: "#ff3fa8", sektor: 1, gx: 7, gy: 7, gz: 30,
    anleitung: "Du ziehst, dann ziehen die ICE-Wächter. Ihr nächstes Feld ist markiert. Berühre keinen Wächter, komm zum Host und sammle unterwegs Daten. Pfeiltasten oder WASD, Leertaste wartet." },
  { id: "anruf", titel: "Der Anruf", icon: "☎️", vorbild: "Social Engineering",
    kurz: "Mit Worten statt mit Code", farbe: "#b583ff", sektor: 1, gx: 3.5, gy: 7, gz: 64,
    anleitung: "Du rufst als falscher IT-Support an. Sammle zuerst Hinweise, dann wähle deine Sätze: Misstrauen darf nicht auf drei steigen. Am Ende erfährst du, woran man so einen Anruf erkennt." },
  { id: "schloss", titel: "Zahlenschloss", icon: "🔐", vorbild: "Uplink",
    kurz: "Den Code Zug um Zug knacken", farbe: "#6ff6ff", sektor: 1, gx: 0, gy: 7, gz: 28,
    anleitung: "Ein geheimer Code aus vier Symbolen. Nach jedem Versuch zeigt das Schloss, wie viele richtig sitzen (Treffer) und wie viele nur vorkommen (Beinahe). Acht Versuche." },
  { id: "segmente", titel: "Segment-Hack", icon: "🦠", vorbild: "D1ALogue",
    kurz: "Segmente verschmelzen, Viren stoppen", farbe: "#ff7a59", sektor: 1, gx: 0, gy: 0, gz: 48,
    anleitung: "Tausche zwei Nachbarn: Drei Segmente gleicher Farbe und Stufe in einer Reihe verschmelzen zur nächsten Stufe, vier laden die Farbe auf (drei Ladungen färben ein Segment um). Achte auf Viren, Bomben und blockierte Felder – und auf den Akku. Acht Ebenen." },
  { id: "nadel", titel: "Nadel-Hack", icon: "💉", vorbild: "BioShock 2",
    kurz: "Die Nadel im richtigen Moment stoppen", farbe: "#5affc4", sektor: 2, gx: 0, gy: 0, gz: 44,
    anleitung: "Eine Nadel pendelt über die Leiste. Stoppe sie mit Klick oder Leertaste in der grünen Zone, der blaue Kern gibt Bonus. Rote Zonen lösen Alarm aus – zweimal und die Verbindung ist weg. Fünf Runden, jede schneller." },
  { id: "abgleich", titel: "Code-Abgleich", icon: "🔎", vorbild: "Mass Effect 2",
    kurz: "Den passenden Datenblock finden", farbe: "#8aa4ff", sektor: 2, gx: 3.5, gy: 0, gz: 66,
    anleitung: "Links steht der Zielcode. Im Feld stehen fast gleiche Blöcke – genau einer passt vollständig. Finde ihn, bevor die Zeit abläuft. Drei Runden mit mehr Blöcken und längeren Codes." },
  { id: "datenstrom", titel: "Datenstrom", icon: "🌊", vorbild: "Mass Effect 1",
    kurz: "Zugweise über die Datenspuren", farbe: "#ff9b3c", sektor: 2, gx: 7, gy: 0, gz: 22,
    anleitung: "Du willst ans andere Ufer. Jeder Zug lässt alle Spuren einen Takt weiterlaufen. Steht danach ein Paket auf deinem Feld, verlierst du ein Leben und beginnst von vorn. Warten ist erlaubt. Drei Felder, jedes ist lösbar." },
  { id: "schaltkreis", titel: "Schaltkreis", icon: "💡", vorbild: "Watch Dogs",
    kurz: "Alle Knoten zum Leuchten bringen", farbe: "#c8ff3c", sektor: 2, gx: 7, gy: 3.5, gz: 52,
    anleitung: "Ein Klick schaltet den Knoten und seine vier Nachbarn um. Bringe den ganzen Schaltkreis zum Leuchten – mit wenigen Zügen. Drei Größen: 3×3, 4×4, 5×5. Jedes Brett ist lösbar." },
  { id: "quickhack", titel: "Quickhacks", icon: "⚡", vorbild: "Cyberpunk 2077",
    kurz: "Gegner mit RAM-Hacks ausschalten", farbe: "#ff4f6e", sektor: 2, gx: 3.5, gy: 3.5, gz: 36,
    anleitung: "Gegner im Netz greifen dich an. Wähle Quickhacks, die RAM kosten: Kurzschluss, Überhitzung, Netzschock, Blenden. Dein RAM füllt sich pro Zug nur um drei auf – plane voraus. Schalte alle Gegner aus, bevor deine Lebenspunkte leer sind." },
  { id: "serverlauf", titel: "Server-Lauf", icon: "🚀", vorbild: "Deus Ex: Breach",
    kurz: "Arcade-Lauf durch den Server", farbe: "#39d0ff", sektor: 2, gx: 7, gy: 7, gz: 30,
    anleitung: "Pakete rasen von oben heran. Sammle Daten (◆) und Bonus (★), weiche Firewalls (▓) aus. Pfeiltasten oder A/D bewegen, drei Leben, 70 Takte. Es bleibt immer ein Ausweg." },
  { id: "konsole", titel: "Konsolen-Hack", icon: "⌨️", vorbild: "Hacknet",
    kurz: "Per Kommandozeile ins System", farbe: "#7dff6a", sektor: 2, gx: 3.5, gy: 7, gz: 62,
    anleitung: "Ein Server als Dateibaum. Mit ls, cd und cat suchst du nach Nutzername und Passwort, dann login <nutzer> <passwort>. Nur drei Fehlversuche. Drei Server, der letzte mit falschen Fährten." },
  { id: "assembler", titel: "Assembler", icon: "🧮", vorbild: "TIS-100",
    kurz: "Ein Mini-Programm schreiben", farbe: "#e8a6ff", sektor: 2, gx: 0, gy: 7, gz: 26,
    anleitung: "Ein winziger Rechner mit ACC und BAK. Das Programm läuft für jede Eingabezahl von vorn. Baue es aus den Befehlen IN, OUT, ADD, SUB, NEG, SAV, SWP so, dass die richtige Ausgabe herauskommt – mit möglichst wenigen Zeilen." },
];
export const TOR = { gx: 0, gy: 3.5, gz: 0, farbe: "#19f0e6" };

/** Brücken zwischen den Plattformen (immer entlang einer Gitterachse) */
export const BRUECKEN: [string, string][] = [
  ["tor", "breach"], ["breach", "terminal"], ["terminal", "knoten"], ["knoten", "rohre"],
  ["rohre", "ice"], ["ice", "anruf"], ["anruf", "schloss"], ["breach", "anruf"], ["schloss", "tor"], ["segmente", "tor"], ["segmente", "terminal"],
  // Sektor 2
  ["tor", "nadel"], ["nadel", "abgleich"], ["abgleich", "datenstrom"], ["datenstrom", "schaltkreis"], ["schaltkreis", "serverlauf"],
  ["serverlauf", "konsole"], ["konsole", "assembler"], ["assembler", "tor"], ["quickhack", "tor"], ["quickhack", "abgleich"],
  ["quickhack", "konsole"], ["quickhack", "schaltkreis"],
];
