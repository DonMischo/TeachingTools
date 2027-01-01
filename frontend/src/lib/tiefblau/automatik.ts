/**
 * Der Steuerrechner: Regeln aus Bedingungen, mit UND und ODER verbunden.
 * Jede Regel gehört zu einem Gerät: Solange sie gilt, ist es an, sonst aus.
 */
import { anteil, celsius, stundeVon } from "./basis";
import { GERAETE } from "./geraete";
import { molmasse } from "./stoffe";
import type { Bedingung, Geraet, Groesse, Regel, Zustand } from "./typen";

export interface GroesseTyp { name: string; einheit: string; min: number; max: number; stufe: number; stellen: number; start: number; /** Braucht einen Sensor im Raum */ raum?: boolean }
export const GROESSEN: Record<Groesse, GroesseTyp> = {
  akku: { name: "Akku", einheit: "%", min: 0, max: 100, stufe: 5, stellen: 0, start: 50 },
  O2: { name: "Sauerstoff", einheit: "%", min: 15, max: 25, stufe: 0.1, stellen: 1, start: 20.5, raum: true },
  CO2: { name: "Kohlenstoffdioxid", einheit: "%", min: 0, max: 4, stufe: 0.1, stellen: 1, start: 0.5, raum: true },
  temp: { name: "Temperatur", einheit: "°C", min: 10, max: 40, stufe: 0.5, stellen: 1, start: 25, raum: true },
  stunde: { name: "Uhrzeit", einheit: "Uhr", min: 0, max: 24, stufe: 1, stellen: 0, start: 7 },
  kalk: { name: "Löschkalk", einheit: "kg", min: 0, max: 200, stufe: 5, stellen: 0, start: 20 },
  essen: { name: "Essen", einheit: "kg", min: 0, max: 200, stufe: 5, stellen: 0, start: 20 },
  wasserstoff: { name: "Wasserstoff", einheit: "kg", min: 0, max: 8, stufe: 0.1, stellen: 1, start: 0.5 },
};
export const REGELN_MAX = 8;

/** Der Messwert einer Bedingung; null, wenn ihn niemand misst. */
export function gemessen(z: Zustand, b: Bedingung): number | null {
  if (b.groesse === "akku") return z.strom.akku / z.strom.akkuMax * 100;
  if (b.groesse === "stunde") return stundeVon(z.t);
  if (b.groesse === "kalk") return z.lager.CaOH2 * molmasse("CaOH2");
  if (b.groesse === "essen") return z.lager.Nahrung * molmasse("Nahrung");
  if (b.groesse === "wasserstoff") return z.wasserstoff * molmasse("H2");
  const r = z.raeume.find(x => x.id === b.raum);
  if (!r || !z.geraete.some(g => g.art === "sensor" && g.raum === r.id && g.laeuft)) return null;
  return b.groesse === "temp" ? celsius(r.temperatur) : anteil(r, b.groesse) * 100;
}
const gilt = (z: Zustand, b: Bedingung): boolean | null => { const x = gemessen(z, b); return x === null ? null : b.ueber ? x > b.wert : x < b.wert; };
/** Gilt die Regel gerade? null: Ein Messwert fehlt, dann bleibt das Gerät, wie es ist. */
export function regelGilt(z: Zustand, r: Regel): boolean | null {
  const a = gilt(z, r.a);
  if (!r.b) return a;
  const b = gilt(z, r.b);
  return a === null || b === null ? null : r.verbinden === "oder" ? a || b : a && b;
}

export const rechnerAn = (z: Zustand) => z.geraete.some(g => g.art === "steuerrechner" && g.laeuft);
export const regelbar = (g: Geraet) => !GERAETE[g.art].passiv && g.art !== "sensor" && g.art !== "steuerrechner" && g.art !== "werkbank";

export function regelnAnwenden(z: Zustand) {
  if (!z.bau?.regeln.length || !rechnerAn(z)) return;
  for (const r of z.bau.regeln) {
    const g = z.geraete.find(x => x.id === r.geraet), an = regelGilt(z, r);
    if (!g || an === null || g.an === an) continue;
    g.an = an;
    if (!an) { g.laeuft = false; g.leistung = 0; g.umsatz = 0; }
  }
}

const gueltig = (z: Zustand, b: Bedingung | undefined) => {
  const t = b && GROESSEN[b.groesse];
  return !!t && Number.isFinite(b.wert) && b.wert >= t.min && b.wert <= t.max && (!t.raum || z.raeume.some(r => r.id === b.raum));
};
/** Speichert eine Regel; eine alte für dasselbe Gerät wird ersetzt. */
export function regelSetzen(z: Zustand, r: Regel): string | null {
  const b = z.bau, g = z.geraete.find(x => x.id === r?.geraet);
  if (!b || !z.geraete.some(x => x.art === "steuerrechner")) return "Dafür braucht die Station einen Steuerrechner.";
  if (!g || !regelbar(g)) return "Dieses Gerät kann der Rechner nicht schalten.";
  if (!gueltig(z, r.a) || (r.b && !gueltig(z, r.b))) return "Diese Bedingung ist nicht vollständig.";
  const andere = b.regeln.filter(x => x.geraet !== r.geraet);
  if (andere.length >= REGELN_MAX) return `Der Rechner merkt sich höchstens ${REGELN_MAX} Regeln.`;
  b.regeln = [...andere, structuredClone(r)];
  return null;
}
