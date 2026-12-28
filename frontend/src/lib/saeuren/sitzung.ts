/** »saeuren« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

/** Kennungen, unter denen die Blätter gelöste Aufgaben melden */
export const AUFGABEN = [
  { id: "einordnen", titel: "Stoffe einordnen", icon: "🍋" },
  { id: "probe", titel: "Unbekannte Probe eingrenzen", icon: "🕵️" },
  { id: "zehn", titel: "Zehnmal mehr", icon: "🔟" },
  { id: "leitet", titel: "Leitet es?", icon: "💡" },
  { id: "proton", titel: "Protonen verschieben", icon: "🤝" },
  { id: "versuch", titel: "Versuche auswerten", icon: "⚗️" },
  { id: "titration", titel: "Gehalt bestimmen", icon: "💧" },
  { id: "umschlag", titel: "Passender Indikator", icon: "🎨" },
  { id: "salz", titel: "Neutralisation ausgleichen", icon: "🧩" },
  { id: "namen", titel: "Säuren und ihre Reste", icon: "🏷️" },
];
export type AufgabeId = "einordnen" | "probe" | "zehn" | "leitet" | "proton" | "versuch" | "titration" | "umschlag" | "salz" | "namen";

export const saeurenAnsicht = () => simAnsicht({
  aufgaben: AUFGABEN,
  spiele: [{ id: "becken", titel: "Das blinde Becken", icon: "🌫️" }],
});

/** Was sich das Konto merkt (useModulSpeicher, höchstens 16 kB) */
export type Fortschritt = {
  /** angesehene Versuche */ versuche: string[];
  /** ausgeglichene Neutralisationen als »base+saeure« */ salze: string[];
  /** beste Punkte je Fall im Becken */ becken: Record<string, number>;
  /** Kennungen einzelner Aufgaben, die gelöst sind */ geloest: string[];
};
export const FORTSCHRITT: Fortschritt = { versuche: [], salze: [], becken: {}, geloest: [] };
/** Jedes Blatt bekommt den Fortschritt und ändert nur seinen Teil. */
export type BlattProps = { fortschritt: Fortschritt; aendere: (f: (alt: Fortschritt) => Fortschritt) => void };
export const dazu = (liste: string[], id: string) => (liste.includes(id) ? liste : [...liste, id]);
