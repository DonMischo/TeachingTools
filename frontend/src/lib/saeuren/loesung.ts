/**
 * pH-Rechnung für »Säuren und Basen«: Jede Mischung bekommt ihren pH aus der Ladungsbilanz (alle positiven
 * Ladungen = alle negativen), nicht aus einer Tabelle. Gilt für verdünnte Lösungen bei 25 °C; dass sich Ionen
 * in starken Lösungen gegenseitig stören (Aktivität), bleibt außen vor.
 */
import { STOFFE, type StoffId } from "./stoffe";

export const PKW = 14;

/** Ein Gefäß: Volumen in mL und was darin gelöst ist, in mmol. */
export type Topf = { ml: number; mmol: Partial<Record<StoffId, number>> };

export const topf = (ml: number, stoff?: StoffId, c = 0): Topf => ({ ml, mmol: stoff && c ? { [stoff]: c * ml } : {} });

/** `ml` einer Lösung mit `c` mol/L dazugeben (1 mol/L = 1 mmol/mL); ohne Stoff ist es reines Wasser. */
export function gib(t: Topf, ml: number, stoff?: StoffId, c = 0): Topf {
  const mmol = { ...t.mmol };
  if (stoff && c) mmol[stoff] = (mmol[stoff] ?? 0) + c * ml;
  return { ml: t.ml + ml, mmol };
}

/** Zwei Lösungen zusammengießen. */
export function mische(a: Topf, b: Topf): Topf {
  const mmol = { ...a.mmol };
  for (const [s, n] of Object.entries(b.mmol) as [StoffId, number][]) mmol[s] = (mmol[s] ?? 0) + n;
  return { ml: a.ml + b.ml, mmol };
}

/** Anteile der Stufen: [0] noch alle Protonen, [1] eins abgegeben, … Summe 1. */
export function verteilung(pks: readonly number[], pH: number): number[] {
  const log = [0];
  for (const pk of pks) log.push(log[log.length - 1] + pH - pk);
  const max = Math.max(...log);
  const t = log.map(l => 10 ** (l - max));
  const summe = t.reduce((a, b) => a + b, 0);
  return t.map(x => x / summe);
}

/** Überschuss an positiver Ladung (mol/L) bei diesem pH; fällt mit steigendem pH. */
function ladung(t: Topf, pH: number): number {
  let q = 10 ** -pH - 10 ** (pH - PKW);
  for (const [id, mmol] of Object.entries(t.mmol) as [StoffId, number][]) {
    const s = STOFFE[id], c = mmol / t.ml;
    if (s.kation) q += c * s.kation.ladung;
    if (s.pks) verteilung(s.pks, pH).forEach((a, stufe) => { q += c * a * (s.start - stufe); });
  }
  return q;
}

export function pH(t: Topf): number {
  let lo = -2, hi = 16;
  for (let i = 0; i < 48; i++) {
    const m = (lo + hi) / 2;
    if (ladung(t, m) > 0) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/** Konzentration in mol/L aus dem pH. */
export const cH = (ph: number) => 10 ** -ph;
export const cOH = (ph: number) => 10 ** (ph - PKW);

/**
 * Leitfähigkeit in mS/cm aus den Ionen und ihrer Beweglichkeit (Grenzleitfähigkeiten in S·cm²/mol).
 * H⁺ und OH⁻ leiten weit besser als alle anderen, weil Wassermoleküle ihre Ladung weiterreichen.
 */
export function leitfaehigkeit(t: Topf): number {
  const ph = pH(t);
  let k = cH(ph) * 350 + cOH(ph) * 198;
  for (const [id, mmol] of Object.entries(t.mmol) as [StoffId, number][]) {
    const s = STOFFE[id], c = mmol / t.ml;
    if (s.kation) k += c * s.kation.leit;
    if (s.pks) verteilung(s.pks, ph).forEach((a, stufe) => { k += c * a * Math.abs(s.start - stufe) * s.leit; });
  }
  return k;
}
