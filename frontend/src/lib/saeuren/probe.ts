/** »Was ist sauer?«: Wer wird wann richtig? Einordnen und die unbekannte Probe, Zufall nur über eine Saat. */
import { rng } from "@/lib/bausteine/rng";
import { bereich, schnitt, type IndikatorId } from "./indikatoren";
import { ALLTAG, type Alltag } from "./stoffe";

/** Universal und Rotkohl würden die Probe sofort verraten. */
export const ERLAUBT: IndikatorId[] = ["lackmus", "btb", "phenol", "methyl"];
export const HOECHSTENS = 3;

/** pH in Zehnteln, damit Vergleiche an den Grenzen stimmen */
const zehntel = (ph: number) => Math.round(ph * 10);

/** Verborgener pH-Wert zwischen 0,5 und 13,5 */
export const probePH = (saat: number) => (5 + Math.floor(rng(saat)() * 131)) / 10;

export const eingrenzung = (ids: IndikatorId[], ph: number): [number, number] =>
  schnitt(ids.map(id => bereich(id, ph))) ?? [0, 14];

/** Richtig, wenn die Schätzung zu allen erlaubten Farben passt oder höchstens 0,7 daneben liegt. */
export function schaetzungGut(schaetzung: number, wahr: number): boolean {
  const [von, bis] = eingrenzung(ERLAUBT, wahr), s = zehntel(schaetzung);
  return (s >= zehntel(von) && s <= zehntel(bis)) || Math.abs(s - zehntel(wahr)) <= 7;
}

/** Die drei Indikatoren, die diese Probe am engsten eingegrenzt hätten */
export function besteDrei(ph: number): IndikatorId[] {
  const breite = (ids: IndikatorId[]) => { const [a, b] = eingrenzung(ids, ph); return b - a; };
  return ERLAUBT.map(weg => ERLAUBT.filter(i => i !== weg)).reduce((a, b) => (breite(b) < breite(a) ? b : a));
}

/** Erstes Paar, das falsch herum liegt (links muss saurer sein); unter 0,2 Unterschied ist es egal. */
export function falschesPaar(folge: Alltag[]): [Alltag, Alltag] | null {
  for (let i = 0; i < folge.length; i++)
    for (let j = i + 1; j < folge.length; j++)
      if (zehntel(folge[i].pH) - zehntel(folge[j].pH) >= 2) return [folge[i], folge[j]];
  return null;
}

/** Fünf zufällige Flüssigkeiten, noch nicht richtig geordnet */
export function fuenf(saat: number): Alltag[] {
  const r = rng(saat), alle = [...ALLTAG];
  for (let i = alle.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [alle[i], alle[j]] = [alle[j], alle[i]];
  }
  const f = alle.slice(0, 5);
  return falschesPaar(f) ? f : f.reverse();
}

export const neueSaat = () => Math.floor(Math.random() * 1e9);
export const zahl = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 2 });
