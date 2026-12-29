/** »berg« in Dashboard und Auswertung (Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const AUFGABEN = [
  { id: "hinueber", titel: "100 Kugeln hinüber", icon: "⛰️" },
  { id: "sanft", titel: "Ohne Hitze ans Ziel", icon: "🧪" },
  { id: "katalysator", titel: "Was ändert ein Katalysator?", icon: "🚪" },
  { id: "gleichgewicht", titel: "Hin und zurück", icon: "⇄" },
  { id: "zuenden", titel: "Feuer entzünden", icon: "🔥" },
  { id: "weiter", titel: "Warum brennt es weiter?", icon: "💭" },
  { id: "rennen", titel: "Rennen vorhersagen", icon: "🏁" },
  { id: "lesen", titel: "Diagramm lesen", icon: "📐" },
  { id: "zahlen", titel: "Echte Zahlen schätzen", icon: "🔢" },
];
export const bergAnsicht = () => simAnsicht({ aufgaben: AUFGABEN });

/** Was sich das Konto merkt */
export type Fortschritt = { /** gelöste Aufgaben */ geloest: string[]; /** richtig vorhergesagte Rennen */ rennen: string[] };
export const FORTSCHRITT: Fortschritt = { geloest: [], rennen: [] };
export type BlattProps = { fortschritt: Fortschritt; aendere: (f: (alt: Fortschritt) => Fortschritt) => void };
export const dazu = (liste: string[], id: string) => (liste.includes(id) ? liste : [...liste, id]);
