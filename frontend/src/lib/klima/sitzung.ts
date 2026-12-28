/** »klima« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

/** Kennungen, unter denen die Blätter gelöste Aufgaben melden */
export const AUFGABEN = [
  { id: "strahl", titel: "Strahlen und Luft", icon: "☀️" },
  { id: "haushalt", titel: "Thermostat Erde", icon: "🌡️" },
  { id: "zukunft", titel: "Mensch und CO₂", icon: "🏭" },
  { id: "versuch", titel: "Modellversuche auswerten", icon: "🧪" },
  { id: "kreis", titel: "Rückkopplungen", icon: "🔁" },
  { id: "schwelle", titel: "Kippelemente", icon: "⛄" },
  { id: "lesen", titel: "Klimadiagramme lesen", icon: "📊" },
  { id: "zeichnen", titel: "Klimadiagramm zeichnen", icon: "✏️" },
  { id: "suche", titel: "Klimafaktoren", icon: "🏝️" },
];
export type AufgabeId = "strahl" | "haushalt" | "zukunft" | "versuch" | "kreis" | "schwelle" | "lesen" | "zeichnen" | "suche";

export const klimaAnsicht = () => simAnsicht({
  aufgaben: AUFGABEN,
  spiele: [{ id: "wache", titel: "Planetenwache", icon: "🛰️" }, { id: "raten", titel: "Wo bin ich?", icon: "🧭" }],
});

/** Was sich das Konto merkt (useModulSpeicher, höchstens 16 kB) */
export type Fortschritt = {
  /** gelöste Aufgaben als »aufgabe:id«, z. B. »haushalt:ohne« */ geloest: string[];
  /** angesehene Modellversuche */ versuche: string[];
  /** beste Punkte je Spiel */ wache: number; raten: number;
};
export const FORTSCHRITT: Fortschritt = { geloest: [], versuche: [], wache: 0, raten: 0 };
/** Jedes Blatt bekommt den Fortschritt und ändert nur seinen Teil. */
export type BlattProps = { fortschritt: Fortschritt; aendere: (f: (alt: Fortschritt) => Fortschritt) => void };
export const dazu = (liste: string[], id: string) => (liste.includes(id) ? liste : [...liste, id]);
