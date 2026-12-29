/** »akte« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

/** Kennungen, unter denen die Blätter Gelöstes melden */
export const AUFGABEN = [
  { id: "kappe", titel: "Fall: filtern", icon: "🧢" }, { id: "shirt", titel: "Fall: UND, ODER, Klammer", icon: "👕" }, { id: "zehner", titel: "Fall: NICHT", icon: "🎤" }, { id: "groesse", titel: "Fall: vergleichen und sortieren", icon: "📏" },
  { id: "armband", titel: "Fall: zweite Tabelle", icon: "📟" }, { id: "verbinden", titel: "Fall: JOIN", icon: "🔑" }, { id: "waffeln", titel: "Fall: gruppieren und zählen", icon: "🧇" }, { id: "anklage", titel: "Fall gelöst", icon: "🕵️" },
  { id: "liste", titel: "Widerspruch in der Riesenliste", icon: "📜" }, { id: "schluessel", titel: "Schlüssel verbinden", icon: "🗝️" }, { id: "modell", titel: "Datenmodell entwerfen", icon: "📚" }, { id: "pflege", titel: "Einfügen, ändern, löschen", icon: "✏️" },
  { id: "sql", titel: "SQL von Hand", icon: "⌨️" }, { id: "gefunden", titel: "In der Liste ohne Namen gefunden", icon: "👤" }, { id: "geschuetzt", titel: "Liste geschützt", icon: "🛡️" },
];
export const akteAnsicht = () => simAnsicht({ aufgaben: AUFGABEN });

/** Was sich das Konto merkt: nur, was geschafft ist. Angaben aus »Anonym?« gehören nie hier hinein. */
export type Fortschritt = { fall: string[]; kaesten: string[]; sql: string[]; anonym: string[] };
export const FORTSCHRITT: Fortschritt = { fall: [], kaesten: [], sql: [], anonym: [] };
export type BlattProps = { fortschritt: Fortschritt; aendere: (f: (alt: Fortschritt) => Fortschritt) => void; zuBlatt?: (id: string) => void };
export const dazu = (liste: string[], id: string) => (liste.includes(id) ? liste : [...liste, id]);
