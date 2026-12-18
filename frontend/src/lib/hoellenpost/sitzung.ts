/**
 * »Höllenpost« in Dashboard und Auswertung (lib/simStand.ts). Aufgaben: Teufelsfälle (stoeren-…), Rettungen (retten-…)
 * und Himmelstor-Verhöre (tor-…). Die Kennungen sind dieselben, die die Sim meldet.
 */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { APPS } from "./apps";
import { FAELLE } from "./faelle";

const zaehler = (id: string) => (d: Daten) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export const HOELLENPOST_AUFGABEN = [
  ...FAELLE.map(f => ({ id: `stoeren-${f.id}`, titel: `Teufelslehre: ${f.titel}`, icon: "😈" })),
  ...FAELLE.map(f => ({ id: `retten-${f.id}`, titel: `Schutzengel: ${f.titel}`, icon: "😇" })),
  ...APPS.map(a => ({ id: `tor-${a.id}`, titel: `Himmelstor: ${a.name}`, icon: "⚖️" })),
];

/** Erkunden ohne Richtig/Falsch: erscheint als Zähler im Dashboard. */
export const HOELLENPOST_ZAEHLER = [
  { id: "blatt", titel: "Blätter angesehen", icon: "📑" },
  { id: "plakat", titel: "Regel-Plakat gedruckt", icon: "🖨️" },
  { id: "live", titel: "Live-Fälle gespielt", icon: "🔥" },
];

export const hoellenpostAnsicht = () => simAnsicht({
  aufgaben: HOELLENPOST_AUFGABEN,
  extra: HOELLENPOST_ZAEHLER.map(z => ({ id: z.id, titel: z.titel, icon: z.icon, art: "zahl" as const, wert: zaehler(z.id) })),
});
