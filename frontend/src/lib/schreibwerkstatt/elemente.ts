/** Übung »Textelemente benennen« (gest-01): Welches Element ist das, und welche Eigenschaft hat es? */

export const ARTEN = [
  { id: "ueberschrift", name: "Überschrift" },
  { id: "absatz", name: "Absatz" },
  { id: "aufzaehlung", name: "Aufzählung" },
  { id: "tabelle", name: "Tabelle" },
  { id: "zitat", name: "Zitat" },
  { id: "bild", name: "Bild" },
] as const;
export type ArtId = (typeof ARTEN)[number]["id"];

export type Element = {
  id: string;
  art: ArtId;
  /** was gezeigt wird (siehe Elemente.tsx) */
  zeigt: string;
  frage: string;
  optionen: string[];
  richtig: string;
};

export const ELEMENTE: Element[] = [
  { id: "titel", art: "ueberschrift", zeigt: "Mein Spiel: Kletterkater", frage: "Welche Eigenschaft hat sie? Sie steht ganz oben im Text, vor den Kapiteln.", optionen: ["Ebene 1", "Ebene 3", "zwei Spalten", "nummeriert"], richtig: "Ebene 1" },
  { id: "absatz", art: "absatz", zeigt: "Der Kater klettert auf Dächer und sammelt Fische. Die Hunde passen auf.", frage: "Was legt die Formatvorlage für alle Absätze fest?", optionen: ["Schriftart, Größe und Farbe", "Zahl der Zeilen", "Zahl der Spalten", "Ebene"], richtig: "Schriftart, Größe und Farbe" },
  { id: "liste", art: "aufzaehlung", zeigt: "- Kater Kim\n- Hund Rex\n- Vogel Pip", frage: "Wie sind die Punkte gekennzeichnet?", optionen: ["mit Punkten", "mit Zahlen", "mit Buchstaben", "gar nicht"], richtig: "mit Punkten" },
  { id: "tabelle", art: "tabelle", zeigt: "Figur|Fähigkeit|Leben\nKim|klettert|3\nRex|rollt|5", frage: "Wie viele Spalten hat sie?", optionen: ["2", "3", "4", "6"], richtig: "3" },
  { id: "zitat", art: "zitat", zeigt: "Ein Spiel ist ein Weg, ohne Angst zu lernen.", frage: "Woran erkennst du es im Text?", optionen: ["Es ist eingerückt und hat einen Strich links", "Es ist eine Tabelle", "Es hat eine Nummer", "Es ist eine Überschrift"], richtig: "Es ist eingerückt und hat einen Strich links" },
  { id: "bild", art: "bild", zeigt: "Zeichnung: Kater auf einem Dach", frage: "Welche Eigenschaft hilft, wenn man das Bild nicht sehen kann?", optionen: ["die Beschreibung (Alt-Text)", "die Spaltenzahl", "die Ebene", "die Nummerierung"], richtig: "die Beschreibung (Alt-Text)" },
];

export type Antwort = { art?: ArtId; eigenschaft?: string };
export const pruefeElement = (e: Element, a: Antwort) => a.art === e.art && a.eigenschaft === e.richtig;
export const alleRichtig = (antworten: Record<string, Antwort>) => ELEMENTE.every(e => pruefeElement(e, antworten[e.id] ?? {}));
