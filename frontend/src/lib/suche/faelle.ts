/**
 * Blatt »Treffer prüfen«: Zu jeder Seite gibt es vier Prüffragen (Wer? Wann? Wozu? Zweite Quelle?) und am
 * Ende ein Urteil. Das richtige Urteil folgt aus den Seitendaten (`urteilFuer`); ein Test hält beides zusammen.
 */
import { HEUTE } from "./ranking";
import { SEITE } from "./netz";
import type { Seite, Zweck } from "./typen";

export type Urteil = "vertrauen" | "vorsicht" | "nein";
export type ZweiteQuelle = { ids: string[]; sagt: "bestaetigt" | "widerspricht" | "nichts" };

export type Fall = {
  id: string;
  seite: string;
  /** Was die Seite behauptet; das wird geprüft. */
  behauptung: string;
  zweite: ZweiteQuelle;
  erklaerung: string;
};

export const URTEILE: { id: Urteil; icon: string; label: string }[] = [
  { id: "vertrauen", icon: "✅", label: "Kann ich verwenden" },
  { id: "vorsicht", icon: "🤔", label: "Nur mit Vorsicht" },
  { id: "nein", icon: "⛔", label: "Nicht verwenden" },
];

export const FAELLE: Fall[] = [
  { id: "milch", seite: "ig-milch", behauptung: "Igel lieben Milch und sollen im Herbst Milch bekommen.",
    zweite: { ids: ["ig-futter"], sagt: "widerspricht" },
    erklaerung: "Kein Autor, keine Quelle, nur Behauptungen (»das weiß doch jeder«). Und die zweite Quelle sagt das Gegenteil: Igel vertragen Milch nicht." },
  { id: "lexikon", seite: "ig-lexikon", behauptung: "Igel halten im Winter Winterschlaf.",
    zweite: { ids: ["ig-winter"], sagt: "bestaetigt" },
    erklaerung: "Eine Redaktion ist genannt, die Seite ist aktuell, sie will erklären. Und eine zweite Seite sagt dasselbe." },
  { id: "zahl2012", seite: "ig-alt", behauptung: "In Eulenbach leben 300 Igel und der Bestand ist stabil.",
    zweite: { ids: ["ig-zaehlung"], sagt: "widerspricht" },
    erklaerung: "Die Seite ist von 2012. Eine neuere Zählung von 2025 kommt auf nur 120 Igel. Die Zahl stimmt für heute nicht mehr." },
  { id: "helmwerbung", seite: "fa-deal", behauptung: "Der Rolli Star ist der Testsieger unter den Fahrradhelmen.",
    zweite: { ids: ["fa-test"], sagt: "widerspricht" },
    erklaerung: "Diese Seite will einen Helm verkaufen: Sie ist Werbung und keine Quelle. Der aktuelle Test sagt, dass der Rolli Star nur noch mittelmäßig ist." },
  { id: "blog", seite: "ig-blog", behauptung: "Igel kommen jeden Abend und fressen Katzenfutter.",
    zweite: { ids: ["ig-futter"], sagt: "bestaetigt" },
    erklaerung: "Das ist die Erfahrung einer einzelnen Person und ihre Meinung. Katzenfutter stimmt (die zweite Quelle bestätigt es), aber dass er »jeden Abend« kommt, gilt nur für diesen Garten." },
  { id: "vollmond", seite: "mo-forum", behauptung: "Bei Vollmond schläft man schlechter.",
    zweite: { ids: [], sagt: "nichts" },
    erklaerung: "Ein Forum voller Meinungen, ohne Beleg. Es lässt sich keine zweite Quelle finden, die es beweist. Also: höchstens als Idee, nicht als Tatsache." },
  { id: "zahl2025", seite: "ig-zaehlung", behauptung: "In Eulenbach wurden 2025 nur noch 120 Igel gezählt.",
    zweite: { ids: ["ig-alt"], sagt: "bestaetigt" },
    erklaerung: "Autorin genannt, neues Datum, und die ältere Zählung passt zum Vergleich (damals 300, heute weniger)." },
  { id: "bienen", seite: "bi-sterben", behauptung: "Alle Bienen sterben in fünf Jahren aus.",
    zweite: { ids: ["bi-lexikon"], sagt: "widerspricht" },
    erklaerung: "Schlagzeile mit Alarm, kein Autor, am Ende eine Verkaufsaufforderung. Das Lexikon beschreibt Honigbienen als weit verbreitet." },
];

/** Das Urteil, das aus den Seitendaten folgt: veraltet, falsch oder Werbung → nein; Meinung → Vorsicht; sonst vertrauen. */
export function urteilFuer(s: Seite): Urteil {
  if (s.stand !== "ok" || s.zweck === "verkaufen" || s.zweck === "werben" || s.anzeige) return "nein";
  if (s.zweck === "meinung" || !s.autor) return "vorsicht";
  return "vertrauen";
}

export const richtigesUrteil = (f: Fall): Urteil => urteilFuer(SEITE.get(f.seite)!);

export const ZWECK_TEXT: Record<Zweck, string> = {
  erklaeren: "Die Seite will etwas erklären.",
  meinung: "Die Seite zeigt eine Meinung oder Erfahrung.",
  verkaufen: "Die Seite will dir etwas verkaufen.",
  werben: "Die Seite will dich zu etwas bewegen (Alarm und Werbung).",
};

export function alterText(datum: string): string {
  const j = Math.floor((Date.parse(HEUTE) - Date.parse(datum)) / (365.25 * 86400000));
  return j < 1 ? "weniger als ein Jahr alt" : j === 1 ? "etwa 1 Jahr alt" : `etwa ${j} Jahre alt`;
}
