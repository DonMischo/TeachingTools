/** Die acht Hacking-Spiele und ihre Plattformen im Netz (Gitterplätze, Höhe, Farbe). */
export type SpielId = "breach" | "terminal" | "knoten" | "rohre" | "ice" | "anruf" | "schloss" | "segmente";

export type Spiel = {
  id: SpielId; titel: string; icon: string;
  /** Vorbild, nach dem die Spielart gebaut ist (eigene Regeln, keine Inhalte übernommen) */
  vorbild: string;
  kurz: string; anleitung: string;
  farbe: string;
  /** Platz im Netz: Gitter (3,5 pro Schritt) und Höhe */
  gx: number; gy: number; gz: number;
};

export const SPIELE: Spiel[] = [
  { id: "breach", titel: "Breach-Protokoll", icon: "🧬", vorbild: "Cyberpunk 2077",
    kurz: "Codes im Raster verketten", farbe: "#f7ec3b", gx: 3.5, gy: 3.5, gz: 34,
    anleitung: "Wähle Felder abwechselnd in der Zeile und in der Spalte. Die Codes landen im Puffer. Steht eine Folge am Stück darin, ist sie geknackt – der Puffer hat nur wenige Plätze, und die Zeit läuft." },
  { id: "terminal", titel: "Terminal-Knacker", icon: "🖥️", vorbild: "Fallout",
    kurz: "Das Passwort erraten", farbe: "#46ff7a", gx: 3.5, gy: 0, gz: 70,
    anleitung: "Zwischen dem Datenmüll stehen Wörter. Eines ist das Passwort. Nach jedem Versuch zeigt das Terminal, an wie vielen Stellen das Wort stimmt. Vier Versuche – schließe klug aus." },
  { id: "knoten", titel: "Knoten-Übernahme", icon: "🕸️", vorbild: "Deus Ex",
    kurz: "Das Netz bis zum Kern erobern", farbe: "#ffb62e", gx: 7, gy: 0, gz: 20,
    anleitung: "Du besitzt den Startknoten. Klicke auf einen Nachbarn, um ihn zu übernehmen. Der Alarm steigt immer schneller. Feste Knoten dauern lang, Datenknoten senken den Alarm. Erreiche den Kern, bevor du entdeckt wirst." },
  { id: "rohre", titel: "Rohrleitung", icon: "🔧", vorbild: "BioShock",
    kurz: "Den Datenstrom umleiten", farbe: "#3fa9ff", gx: 7, gy: 3.5, gz: 56,
    anleitung: "Drehe die Rohrstücke mit einem Klick, bis der Datenstrom von der Quelle (links oben) zum Ziel (rechts unten) fließt. Wenige Klicks bringen mehr Punkte." },
  { id: "ice", titel: "Matrix-Lauf", icon: "🧊", vorbild: "Shadowrun",
    kurz: "An ICE-Wächtern vorbei zum Host", farbe: "#ff3fa8", gx: 7, gy: 7, gz: 30,
    anleitung: "Du ziehst, dann ziehen die ICE-Wächter. Ihr nächstes Feld ist markiert. Berühre keinen Wächter, komm zum Host und sammle unterwegs Daten. Pfeiltasten oder WASD, Leertaste wartet." },
  { id: "anruf", titel: "Der Anruf", icon: "☎️", vorbild: "Social Engineering",
    kurz: "Mit Worten statt mit Code", farbe: "#b583ff", gx: 3.5, gy: 7, gz: 64,
    anleitung: "Du rufst als falscher IT-Support an. Sammle zuerst Hinweise, dann wähle deine Sätze: Misstrauen darf nicht auf drei steigen. Am Ende erfährst du, woran man so einen Anruf erkennt." },
  { id: "schloss", titel: "Zahlenschloss", icon: "🔐", vorbild: "Uplink",
    kurz: "Den Code Zug um Zug knacken", farbe: "#6ff6ff", gx: 0, gy: 7, gz: 28,
    anleitung: "Ein geheimer Code aus vier Symbolen. Nach jedem Versuch zeigt das Schloss, wie viele richtig sitzen (Treffer) und wie viele nur vorkommen (Beinahe). Acht Versuche." },
  { id: "segmente", titel: "Segment-Hack", icon: "🦠", vorbild: "D1ALogue",
    kurz: "Segmente verschmelzen, Viren stoppen", farbe: "#ff7a59", gx: 0, gy: 0, gz: 48,
    anleitung: "Tausche zwei Nachbarn: Drei Segmente gleicher Farbe und Stufe in einer Reihe verschmelzen zur nächsten Stufe, vier laden die Farbe auf (drei Ladungen färben ein Segment um). Achte auf Viren, Bomben und blockierte Felder – und auf den Akku. Acht Ebenen." },
];

export const TOR = { gx: 0, gy: 3.5, gz: 0, farbe: "#19f0e6" };

/** Brücken zwischen den Plattformen (immer entlang einer Gitterachse) */
export const BRUECKEN: [string, string][] = [
  ["tor", "breach"], ["breach", "terminal"], ["terminal", "knoten"], ["knoten", "rohre"],
  ["rohre", "ice"], ["ice", "anruf"], ["anruf", "schloss"], ["breach", "anruf"], ["schloss", "tor"], ["segmente", "tor"], ["segmente", "terminal"],
];
