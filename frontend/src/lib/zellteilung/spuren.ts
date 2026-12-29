/** Spiel »Spuren«: fertige Zellen, gesucht ist, was beim Teilen geschah. Die Fälle entstehen durch echte Teilungen. */
import { falterGenom, type Zufall } from "./chromosom";
import { neu, wuerfle, zug, type Teilung } from "./teilung";

export type Spur = "mitose" | "mitose-beide" | "mitose-verloren" | "meiose" | "meiose-1" | "meiose-2";
export const SPUREN: Record<Spur, { text: string; grund: string }> = {
  mitose: { text: "Mitose, alles richtig", grund: "Zwei Zellen, beide mit dem vollen Satz: von jedem Paar zwei." },
  "mitose-beide": { text: "Mitose, zwei Kopien blieben zusammen", grund: "Zwei Zellen. Was der einen fehlt, hat die andere zu viel." },
  "mitose-verloren": { text: "Mitose, ein Chromosom blieb liegen", grund: "Zwei Zellen. Beiden fehlt dasselbe Chromosom, und keine hat eins zu viel." },
  meiose: { text: "Meiose, alles richtig", grund: "Vier Zellen, jede mit einem Chromosom von jedem Paar." },
  "meiose-1": { text: "Meiose, ein Paar blieb in der ersten Teilung zusammen", grund: "Vier Zellen, und alle sind betroffen: zwei haben eins zu viel, zwei eins zu wenig." },
  "meiose-2": { text: "Meiose, zwei Kopien blieben in der zweiten Teilung zusammen", grund: "Vier Zellen, aber nur zwei sind betroffen: eine hat eins zu viel, eine eins zu wenig." },
};
export const SPUR_LISTE = Object.keys(SPUREN) as Spur[];

export function fall(spur: Spur, z: Zufall): Teilung {
  const genom = falterGenom("DRG", "drg", "m", 0, 2), chrom = Math.floor(z() * 6);
  if (spur === "mitose") return wuerfle("mitose", genom, false, z);
  if (spur === "mitose-beide") return wuerfle("mitose", genom, false, z, { teilung: 1, chrom });
  if (spur === "meiose") return wuerfle("meiose", genom, true, z);
  if (spur === "meiose-1") return wuerfle("meiose", genom, true, z, { teilung: 1, chrom });
  if (spur === "meiose-2") return wuerfle("meiose", genom, true, z, { teilung: 2, chrom });
  let t = zug(neu("mitose", genom), { art: "verdoppeln" });
  for (const c of t.chroms) t = zug(t, { art: "reihe", chrom: c.id });
  t = zug(t, { art: "weiter" });
  for (const c of t.chroms) if (c.id !== chrom) t = zug(t, { art: "ziehe", faden: 2 * c.id, seite: z() < .5 ? -1 : 1 });
  return zug(t, { art: "schnuere" });
}
/** Alle sechs, gemischt */
export function reihenfolge(z: Zufall): Spur[] {
  const a = [...SPUR_LISTE];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Erster Versuch 10 Punkte, zweiter 5, dann 0 */
export const punkte = (versuche: number) => (versuche === 1 ? 10 : versuche === 2 ? 5 : 0);
