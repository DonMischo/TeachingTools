/**
 * »Suchwerkstatt« in Dashboard und Auswertung (lib/simStand.ts). Aufgaben: Suchaufträge, Prüffälle, Vergleichsfragen
 * und KI-Fragen. Die Kennungen sind dieselben, die die Sim meldet (`suche-…`, `pruefe-…`, `vergleich-…`, `ki-…`).
 */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { AUFGABEN } from "./aufgaben";
import { FAELLE } from "./faelle";
import { KI_FRAGEN } from "./ki";
import { VERGLEICHSFRAGEN } from "./maschinen";

const zaehler = (id: string) => (d: Daten) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export const SUCHE_AUFGABEN = [
  ...AUFGABEN.map(a => ({ id: `suche-${a.id}`, titel: `Suchen: ${a.titel}`, icon: "🔎" })),
  ...FAELLE.map((f, i) => ({ id: `pruefe-${f.id}`, titel: `Prüfen: Seite ${i + 1}`, icon: "🕵️" })),
  ...VERGLEICHSFRAGEN.map(f => ({ id: `vergleich-${f.id}`, titel: `Vergleich: ${f.id}`, icon: "⚖️" })),
  ...KI_FRAGEN.map(f => ({ id: `ki-${f.id}`, titel: `Suche gegen KI: ${f.id}`, icon: "🤖" })),
];

/** Erkunden ohne Richtig/Falsch: erscheint als Zähler im Dashboard. */
export const SUCHE_ZAEHLER = [
  { id: "krabbeln", titel: "Crawler gestartet", icon: "🕷️" },
  { id: "index", titel: "Im Index nachgeschlagen", icon: "📚" },
  { id: "gewichte", titel: "Ranking verstellt", icon: "🎚️" },
  { id: "weg", titel: "Weg der Daten verfolgt", icon: "🛰️" },
  { id: "pruefung", titel: "Prüffragen gestellt", icon: "🔍" },
  { id: "vergleich", titel: "Suchmaschinen verglichen", icon: "⚖️" },
  { id: "wortvorhersage", titel: "Wortvorhersage probiert", icon: "🎲" },
  { id: "blatt", titel: "Blätter angesehen", icon: "📑" },
];

export const sucheAnsicht = () => simAnsicht({
  aufgaben: SUCHE_AUFGABEN,
  extra: SUCHE_ZAEHLER.map(z => ({ id: z.id, titel: z.titel, icon: z.icon, art: "zahl" as const, wert: zaehler(z.id) })),
});
