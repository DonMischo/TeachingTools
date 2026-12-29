/** »sterne« in Dashboard und Auswertung (Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const AUFGABEN = [
  { id: "vorhersage", titel: "Ende vorhergesagt", icon: "🌟" }, { id: "enden", titel: "Alle drei Enden gesehen", icon: "⚫" }, { id: "schaetzen", titel: "Größe geschätzt", icon: "📏" },
  { id: "farbe", titel: "Farbe und Temperatur", icon: "🌈" }, { id: "hrd", titel: "Sterne eingetragen", icon: "📍" }, { id: "haufen", titel: "Alter bestimmt", icon: "⏳" },
  { id: "energie", titel: "Energie der Sonne", icon: "☀️" }, { id: "augen", titel: "Sonnenbilder deuten", icon: "🛰️" }, { id: "ordnen", titel: "Lebensweg geordnet", icon: "🔭" }, { id: "forschung", titel: "Forschung eingeschätzt", icon: "📰" },
];
export const sterneAnsicht = () => simAnsicht({ aufgaben: AUFGABEN });

/** Was sich das Konto merkt */
export type Fortschritt = { geloest: string[]; /** gesehene Enden */ enden: string[]; /** eingeschätzte Funde */ funde: string[]; /** datierte Haufen */ haufen: string[] };
export const FORTSCHRITT: Fortschritt = { geloest: [], enden: [], funde: [], haufen: [] };
export type BlattProps = { fortschritt: Fortschritt; aendere: (f: (alt: Fortschritt) => Fortschritt) => void };
export const dazu = (liste: string[], id: string) => (liste.includes(id) ? liste : [...liste, id]);
