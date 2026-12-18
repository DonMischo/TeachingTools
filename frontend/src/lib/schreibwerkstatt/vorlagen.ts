/**
 * Formatvorlagen der Schreibwerkstatt. Markdown kennt weder Schriften noch Farben; sie gehören deshalb
 * an die Vorlage (Text, Überschrift 1–3, Zitat) und nicht an einzelne Wörter. Alles kommt aus festen
 * Listen, damit jede Datei beim Öffnen wieder dieselbe Wirkung hat.
 */

export const SCHRIFTEN = [
  { id: "arial", name: "Arial", css: 'Arial, Helvetica, sans-serif', docx: "Arial" },
  { id: "georgia", name: "Georgia", css: 'Georgia, "Times New Roman", serif', docx: "Georgia" },
  { id: "verdana", name: "Verdana", css: 'Verdana, Geneva, sans-serif', docx: "Verdana" },
  { id: "courier", name: "Courier New", css: '"Courier New", Courier, monospace', docx: "Courier New" },
] as const;

/** Farben für Schrift auf weißem Papier (Dokumentfarben, keine Oberflächenfarben). */
export const FARBEN = [
  { id: "schwarz", name: "Schwarz", hex: "#111827" },
  { id: "dunkelblau", name: "Blau", hex: "#1e3a8a" },
  { id: "rot", name: "Rot", hex: "#b91c1c" },
  { id: "gruen", name: "Grün", hex: "#15803d" },
  { id: "orange", name: "Orange", hex: "#c2410c" },
  { id: "grau", name: "Grau", hex: "#4b5563" },
] as const;

export const GROESSEN = [
  { id: "klein", name: "Klein" },
  { id: "normal", name: "Normal" },
  { id: "gross", name: "Groß" },
] as const;

export const STIL_NAMEN = [
  { id: "text", name: "Text", docx: "Normal" },
  { id: "h1", name: "Überschrift 1", docx: "Heading1" },
  { id: "h2", name: "Überschrift 2", docx: "Heading2" },
  { id: "h3", name: "Überschrift 3", docx: "Heading3" },
  { id: "zitat", name: "Zitat", docx: "Quote" },
] as const;

export type SchriftId = (typeof SCHRIFTEN)[number]["id"];
export type FarbeId = (typeof FARBEN)[number]["id"];
export type GroesseId = (typeof GROESSEN)[number]["id"];
export type StilId = (typeof STIL_NAMEN)[number]["id"];

export type Stil = { schrift: SchriftId; groesse: GroesseId; farbe: FarbeId };
export type Stile = Record<StilId, Stil>;

/** Punkte je Vorlage und Größenstufe (klein, normal, groß). */
const PUNKTE: Record<StilId, [number, number, number]> = {
  text: [11, 12, 14],
  h1: [20, 24, 28],
  h2: [15, 18, 21],
  h3: [13, 14, 16],
  zitat: [11, 12, 14],
};

export const punkte = (id: StilId, groesse: GroesseId) => PUNKTE[id][GROESSEN.findIndex(g => g.id === groesse)];

export const STANDARD_STILE = (): Stile => ({
  text: { schrift: "arial", groesse: "normal", farbe: "schwarz" },
  h1: { schrift: "arial", groesse: "gross", farbe: "schwarz" },
  h2: { schrift: "arial", groesse: "normal", farbe: "schwarz" },
  h3: { schrift: "arial", groesse: "normal", farbe: "grau" },
  zitat: { schrift: "georgia", groesse: "normal", farbe: "grau" },
});

const hat = <T extends { id: string }>(liste: readonly T[], id: unknown): id is T["id"] =>
  typeof id === "string" && liste.some(x => x.id === id);

/** Aus beliebigen Eingaben (aus einer fremden Datei) ein gültiges Stile-Objekt; Fehlendes bekommt den Standard. */
export function bereinige(roh: unknown): Stile {
  const std = STANDARD_STILE();
  const quelle = roh && typeof roh === "object" ? roh as Record<string, unknown> : {};
  for (const { id } of STIL_NAMEN) {
    const s = quelle[id];
    if (!s || typeof s !== "object") continue;
    const o = s as Record<string, unknown>;
    if (hat(SCHRIFTEN, o.schrift)) std[id].schrift = o.schrift;
    if (hat(GROESSEN, o.groesse)) std[id].groesse = o.groesse;
    if (hat(FARBEN, o.farbe)) std[id].farbe = o.farbe;
  }
  return std;
}

export const schriftCss = (id: SchriftId) => SCHRIFTEN.find(s => s.id === id)!.css;
export const schriftDocx = (id: SchriftId) => SCHRIFTEN.find(s => s.id === id)!.docx;
export const farbeHex = (id: FarbeId) => FARBEN.find(f => f.id === id)!.hex;

/** Gleiche Vorlagen? (für Hinweise, ob jemand etwas verändert hat) */
export const stileGleich = (a: Stile, b: Stile) =>
  STIL_NAMEN.every(({ id }) => a[id].schrift === b[id].schrift && a[id].groesse === b[id].groesse && a[id].farbe === b[id].farbe);

/**
 * CSS für ein Blatt: `wurzel` ist der Selektor des Papiers (Editor, Druckseite). Eine Änderung an
 * `h1` wirkt auf alle Überschriften 1 — so, wie eine Formatvorlage wirken soll.
 */
export function stilCss(stile: Stile, wurzel: string): string {
  const regel = (sel: string, id: StilId, extra = "") => {
    const s = stile[id];
    // Die Wurzel gehört vor jeden Teil der Liste, sonst gilt »li, td, th« für die ganze Seite
    const wo = sel.split(",").map(x => `${wurzel} ${x}`.trim()).join(",");
    return `${wo}{font-family:${schriftCss(s.schrift)};font-size:${punkte(id, s.groesse)}pt;color:${farbeHex(s.farbe)};${extra}}`;
  };
  return [
    regel("", "text", "line-height:1.5;"),
    regel("p,li,td,th", "text"),
    regel("h1", "h1", "font-weight:700;margin:1.1em 0 .4em;line-height:1.25;"),
    regel("h2", "h2", "font-weight:700;margin:1em 0 .35em;line-height:1.25;"),
    regel("h3", "h3", "font-weight:700;margin:.9em 0 .3em;line-height:1.25;"),
    regel("blockquote", "zitat", "font-style:italic;border-left:3px solid #9ca3af;margin:.8em 0;padding-left:.9em;"),
    regel("blockquote p", "zitat"),
  ].join("\n");
}
