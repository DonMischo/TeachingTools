/** »Zehnmal mehr«: Wie groß ist der Würfel aus Lösung, in dem im Schnitt genau ein Ion steckt? */
import { cH, gib, pH, topf, type Topf } from "./loesung";
import type { StoffId } from "./stoffe";

const AVOGADRO = 6.02214076e23;
/** Teilchen Wasser je Liter bei 25 °C in mol */
const WASSER = 55.3;

/** Kantenlänge in Nanometern des Würfels mit genau einem Ion bei `c` mol/L (1 Liter = 10²⁴ nm³). */
export const kanteNm = (c: number) => Math.cbrt(1e24 / (c * AVOGADRO));
export const kanteH = (ph: number) => kanteNm(cH(ph));

/** Auf wie viele Wassermoleküle kommt ein Wasserstoff-Ion? */
export const wasserJeIon = (ph: number) => WASSER / cH(ph);

export type Ding = { id: string; name: string; nm: number };
/** Vergleichsgrößen, kleinste zuerst (Größenordnungen, keine Messwerte einzelner Dinge) */
export const DINGE: Ding[] = [
  { id: "wasser", name: "Wassermolekül", nm: 0.28 },
  { id: "dna", name: "DNA-Strang (Dicke)", nm: 2 },
  { id: "virus", name: "Grippevirus", nm: 120 },
  { id: "bakterium", name: "Darmbakterium (Länge)", nm: 2000 },
  { id: "blut", name: "Rotes Blutkörperchen", nm: 7500 },
  { id: "haar", name: "Haar (Dicke)", nm: 70000 },
];

/** »255 nm«, »5,5 µm« */
export function laenge(nm: number): string {
  const [w, e] = nm < 1000 ? [nm, "nm"] : nm < 1e6 ? [nm / 1000, "µm"] : [nm / 1e6, "mm"];
  return `${w.toLocaleString("de-DE", { maximumSignificantDigits: w < 10 ? 2 : 3 })} ${e}`;
}

/** Verdünnungsreihe: Glas 0 ist die Lösung, jedes weitere enthält 1 mL aus dem Glas davor und 9 mL Wasser. */
export function reihe(stoff: StoffId, c: number, glaeser: number): number[] {
  const out: number[] = [];
  let t: Topf = topf(10, stoff, c);
  for (let i = 0; i < glaeser; i++) {
    out.push(pH(t));
    const eins: Topf = { ml: 1, mmol: Object.fromEntries(Object.entries(t.mmol).map(([s, n]) => [s, n! / t.ml])) };
    t = gib(eins, 9);
  }
  return out;
}
