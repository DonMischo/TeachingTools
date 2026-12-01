/** »Markieren & Bearbeiten« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, objekt, type Daten, type SitzungAnsicht, type Spalte } from "@/lib/sitzung/typen";
import { LEKTIONEN, MODI, type Modus } from "./aufgaben";
import { faelle } from "./quellen";
import { SCHREIB_LEKTIONEN } from "./schreiben";

const challenge = (d: Daten, m: Modus) => objekt(objekt(d, "challenge"), m) as { best_ms?: unknown; runden?: unknown };

const bestzeit = (d: Daten, m: Modus): number | null => {
  const c = challenge(d, m);
  return typeof c.best_ms === "number" ? c.best_ms : null;
};

const runden = (d: Daten): number =>
  (Object.keys(MODI) as Modus[]).reduce((n, m) => { const r = challenge(d, m).runden; return n + (typeof r === "number" ? r : 0); }, 0);

/** Schreib-Lektionen stehen mit Vorsilbe in der Matrix, damit sich keine Id mit einer Technik deckt. */
const SCHREIB = "schreiben:";

export function markierAnsicht(): SitzungAnsicht {
  const quellen = faelle().length;
  const spalten: Spalte[] = [
    { id: "techniken", titel: "Geschaffte Techniken", icon: "📘", art: "anteil", max: LEKTIONEN.length, wert: d => liste(d, "lektionen").length },
    { id: "schreiben", titel: "Geschaffte Schreib-Lektionen", icon: "🔤", art: "anteil", max: SCHREIB_LEKTIONEN.length, wert: d => liste(d, "schreiben").length },
    { id: "runden", titel: "Gespielte Challenge-Runden", icon: "⏱️", art: "zahl", wert: runden },
    ...(Object.keys(MODI) as Modus[]).map((m): Spalte => ({
      id: `beste-${m}`, titel: `Bestzeit ${MODI[m].titel}`, icon: MODI[m].icon, art: "zeit", wert: d => bestzeit(d, m),
    })),
    { id: "quellen", titel: "Richtig zitierte Quellen", icon: "📚", art: "anteil", max: quellen, wert: d => Object.keys(objekt(d, "quellen")).length },
  ];
  return {
    spalten,
    aufgaben: [
      ...LEKTIONEN.map(l => ({ id: l.id, titel: l.titel, icon: l.icon })),
      ...SCHREIB_LEKTIONEN.map(l => ({ id: SCHREIB + l.id, titel: `Schreiben: ${l.titel}`, icon: l.icon })),
    ],
    geschafft: (d, id) => id.startsWith(SCHREIB) ? liste(d, "schreiben").includes(id.slice(SCHREIB.length)) : liste(d, "lektionen").includes(id),
    rang: { titel: "Bestzeit Gemischt", art: "zeit", richtung: "min", wert: d => bestzeit(d, "gemischt") },
  };
}
