/** »zellteilung« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

/** Kennungen, unter denen die Blätter gelöste Aufgaben melden */
export const AUFGABEN = [
  { id: "mitose", titel: "Mitose ohne Fehler", icon: "🫧" },
  { id: "fehler", titel: "Fehler gemacht und verfolgt", icon: "⚠️" },
  { id: "meiose", titel: "Keimzellen ohne Fehler", icon: "✂️" },
  { id: "tausch", titel: "Crossing-over", icon: "🔀" },
  { id: "acht", titel: "Alle acht Keimzellen", icon: "👯" },
  { id: "zucht", titel: "Zuchtaufträge", icon: "🦋" },
];
export const zellteilungAnsicht = () => simAnsicht({ aufgaben: AUFGABEN, spiele: [{ id: "spuren", titel: "Spuren", icon: "🔍" }] });

/** Was sich das Konto merkt: erledigte Punkte (»mitose:fehlerfrei«, »zucht:hell« …) und die beste Spurensuche */
export type Fortschritt = { geloest: string[]; spuren: number };
export const FORTSCHRITT: Fortschritt = { geloest: [], spuren: 0 };
export type BlattProps = { fortschritt: Fortschritt; aendere: (f: (alt: Fortschritt) => Fortschritt) => void };
export const dazu = (f: Fortschritt, id: string): Fortschritt => (f.geloest.includes(id) ? f : { ...f, geloest: [...f.geloest, id] });
