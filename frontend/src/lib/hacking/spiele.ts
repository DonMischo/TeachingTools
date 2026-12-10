/** Die sechzehn Hacking-Spiele (ihr Platz auf der Platine steht in platine.ts). */
export type SpielId = "breach" | "terminal" | "knoten" | "rohre" | "ice" | "anruf" | "schloss" | "segmente"
  | "nadel" | "abgleich" | "datenstrom" | "schaltkreis" | "quickhack" | "serverlauf" | "konsole" | "assembler";

export type Spiel = {
  id: SpielId; titel: string; icon: string;
  /** Vorbild, nach dem die Spielart gebaut ist (eigene Regeln, keine Inhalte übernommen) */
  vorbild: string;
  kurz: string; anleitung: string;
  farbe: string;
};

export const SPIELE: Spiel[] = [
  { id: "breach", titel: "Breach-Protokoll", icon: "🧬", vorbild: "Cyberpunk 2077",
    kurz: "Codes im Raster verketten", farbe: "#f7ec3b",
    anleitung: "Wähle Felder abwechselnd in der Zeile und in der Spalte. Die Codes landen im Puffer. Steht eine Folge am Stück darin, ist sie geknackt – der Puffer hat nur wenige Plätze, und die Zeit läuft." },
  { id: "terminal", titel: "Terminal-Knacker", icon: "🖥️", vorbild: "Fallout",
    kurz: "Das Passwort erraten", farbe: "#46ff7a",
    anleitung: "Zwischen dem Datenmüll stehen Wörter. Eines ist das Passwort. Nach jedem Versuch zeigt das Terminal, an wie vielen Stellen das Wort stimmt. Vier Versuche – schließe klug aus." },
  { id: "knoten", titel: "Knoten-Übernahme", icon: "🕸️", vorbild: "Deus Ex",
    kurz: "Das Netz bis zum Kern erobern", farbe: "#ffb62e",
    anleitung: "Du besitzt den Startknoten. Klicke auf einen Nachbarn, um ihn zu übernehmen. Der Alarm steigt immer schneller. Feste Knoten dauern lang, Datenknoten senken den Alarm. Erreiche den Kern, bevor du entdeckt wirst." },
  { id: "rohre", titel: "Rohrleitung", icon: "🔧", vorbild: "BioShock",
    kurz: "Den Datenstrom umleiten", farbe: "#3fa9ff",
    anleitung: "Drehe die Rohrstücke mit einem Klick, bis der Datenstrom von der Quelle (links oben) zum Ziel (rechts unten) fließt. Wenige Klicks bringen mehr Punkte." },
  { id: "ice", titel: "Matrix-Lauf", icon: "🧊", vorbild: "Shadowrun",
    kurz: "An ICE-Wächtern vorbei zum Host", farbe: "#ff3fa8",
    anleitung: "Du ziehst, dann ziehen die ICE-Wächter. Ihr nächstes Feld ist markiert. Berühre keinen Wächter, komm zum Host und sammle unterwegs Daten. Pfeiltasten oder WASD, Leertaste wartet." },
  { id: "anruf", titel: "Der Anruf", icon: "☎️", vorbild: "Social Engineering",
    kurz: "Mit Worten statt mit Code", farbe: "#b583ff",
    anleitung: "Du rufst als falscher IT-Support an. Sammle zuerst Hinweise, dann wähle deine Sätze: Misstrauen darf nicht auf drei steigen. Am Ende erfährst du, woran man so einen Anruf erkennt." },
  { id: "schloss", titel: "Zahlenschloss", icon: "🔐", vorbild: "Uplink",
    kurz: "Den Code Zug um Zug knacken", farbe: "#6ff6ff",
    anleitung: "Ein geheimer Code aus vier Symbolen. Nach jedem Versuch zeigt das Schloss, wie viele richtig sitzen (Treffer) und wie viele nur vorkommen (Beinahe). Acht Versuche." },
  { id: "segmente", titel: "Segment-Hack", icon: "🦠", vorbild: "D1ALogue",
    kurz: "Segmente verschmelzen, Viren stoppen", farbe: "#ff7a59",
    anleitung: "Zieh ein Segment übers Rad, überquerte Felder rücken nach (Vorschau beim Ziehen, Rechtsklick bricht ab, jeder Zug kostet Akku): Drei Segmente gleicher Farbe und Stufe in einer Reihe (im Ring oder von innen nach außen) verschmelzen dort, wo dein Zug endet, zur nächsten Stufe; Neue fallen von außen zum Kern nach. Vier laden die Farbe auf (drei Ladungen färben ein Segment um). Achte auf Viren, Bomben und blockierte Felder – und auf den Akku. Acht Ebenen." },
  { id: "nadel", titel: "Nadel-Hack", icon: "💉", vorbild: "BioShock 2",
    kurz: "Die Nadel im richtigen Moment stoppen", farbe: "#5affc4",
    anleitung: "Eine Nadel pendelt über die Leiste. Stoppe sie mit Klick oder Leertaste in der grünen Zone, der blaue Kern gibt Bonus. Rote Zonen lösen Alarm aus – zweimal und die Verbindung ist weg. Fünf Runden, jede schneller." },
  { id: "abgleich", titel: "Code-Abgleich", icon: "🔎", vorbild: "Mass Effect 2",
    kurz: "Den passenden Datenblock finden", farbe: "#8aa4ff",
    anleitung: "Links steht der Zielcode. Im Feld stehen fast gleiche Blöcke – genau einer passt vollständig. Finde ihn, bevor die Zeit abläuft. Drei Runden mit mehr Blöcken und längeren Codes." },
  { id: "datenstrom", titel: "Datenstrom", icon: "🌊", vorbild: "Mass Effect 1",
    kurz: "Zugweise über die Datenspuren", farbe: "#ff9b3c",
    anleitung: "Du willst ans andere Ufer. Jeder Zug lässt alle Spuren einen Takt weiterlaufen. Steht danach ein Paket auf deinem Feld, verlierst du ein Leben und beginnst von vorn. Warten ist erlaubt. Drei Felder, jedes ist lösbar." },
  { id: "schaltkreis", titel: "Schaltkreis", icon: "💡", vorbild: "Watch Dogs",
    kurz: "Alle Knoten zum Leuchten bringen", farbe: "#c8ff3c",
    anleitung: "Ein Klick schaltet den Knoten und seine vier Nachbarn um. Bringe den ganzen Schaltkreis zum Leuchten – mit wenigen Zügen. Drei Größen: 3×3, 4×4, 5×5. Jedes Brett ist lösbar." },
  { id: "quickhack", titel: "Quickhacks", icon: "⚡", vorbild: "Cyberpunk 2077",
    kurz: "Mit RAM planen, Gegner überlisten", farbe: "#ff4f6e",
    anleitung: "Eine Runden-Strategie: RAM ist deine Energie, jeder Hack kostet davon. Pro Zug darfst du mehrere Hacks nutzen, solange der RAM reicht, dann beendest du den Zug – die Gegner sind dran und du bekommst 2 RAM zurück. Über jedem Gegner steht, was er als Nächstes tut. Schild? Feuer! Heiler? Zuerst ausschalten! Kanone lädt? Blenden!" },
  { id: "serverlauf", titel: "Server-Lauf", icon: "🚀", vorbild: "Deus Ex: Breach",
    kurz: "Arcade-Lauf durch den Server", farbe: "#39d0ff",
    anleitung: "Pakete rasen von oben heran. Sammle Daten (◆) und Bonus (★), weiche Firewalls (▓) aus. Pfeiltasten oder A/D bewegen, drei Leben, 70 Takte. Es bleibt immer ein Ausweg." },
  { id: "konsole", titel: "Konsolen-Hack", icon: "⌨️", vorbild: "Hacknet",
    kurz: "Per Kommandozeile ins System", farbe: "#7dff6a",
    anleitung: "Ein Server als Dateibaum. Mit ls, cd und cat suchst du nach Nutzername und Passwort, dann login <nutzer> <passwort>. Die Tab-Taste ergänzt Befehle, Ordner und Dateinamen. Nur drei Fehlversuche. Drei Server, der letzte mit falschen Fährten." },
  { id: "assembler", titel: "Assembler", icon: "🧮", vorbild: "TIS-100",
    kurz: "Ein Mini-Programm schreiben", farbe: "#e8a6ff",
    anleitung: "Du steuerst einen winzigen Prozessor, ganz ohne Vorwissen: Zahlen kommen auf einem Band herein, du schreibst eine Liste einfacher Befehle (IN, OUT, ADD, SUB, NEG, SAV, SWP), und am Ende muss die richtige Zahlenfolge auf dem Ausgabeband liegen – mit möglichst wenigen Zeilen. Die Einführung unten erklärt alles, und »Schritt für Schritt« zeigt dir, was dein Programm tut." },
];
