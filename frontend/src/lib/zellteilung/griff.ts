/** Von der Handbewegung zum Zug: Bühne, Zeichnung und Tastenliste entscheiden hier gleich. */
import { GLAS_NAME, knoten } from "./chromosom";
import { partner, type Chrom, type Faden, type Teilung, type Zug } from "./teilung";

/** Was jemand gegriffen hat: einen Strang, oder die Perle, die zwei zusammenhält */
export interface Griff { faden: number; beide: boolean }

const erste = (t: Teilung) => t.art === "meiose" && t.schritt === "ziehen";
const chrom = (t: Teilung, id: number) => t.chroms.find(c => c.id === id)!;

/** Hängt am Gegriffenen noch ein Partner? */
export function haengt(t: Teilung, id: number): boolean {
  const c = chrom(t, t.faeden.find(f => f.id === id)!.chrom);
  return erste(t) ? t.gepaart[c.paar] : c.verbunden;
}
/** Wandert f mit (1), in die Gegenrichtung (−1) oder gar nicht (0)? */
export function anteil(t: Teilung, g: Griff, f: Faden): number {
  const x = t.faeden.find(q => q.id === g.faden); if (!x) return 0;
  const c = chrom(t, x.chrom), selbst = f.chrom === x.chrom, mit = g.beide ? 1 : -1;
  if (t.schritt === "reihen") return selbst ? 1 : 0;
  if (erste(t)) return selbst ? 1 : f.strang.paar === x.strang.paar && t.gepaart[c.paar] ? mit : 0;
  return f.id === x.id ? 1 : selbst && c.verbunden ? mit : 0;
}
/** Losgelassen: Knoten von [x, y] um [dx, dy] verschoben. Zu kurz gezogen heißt: Es federt zurück. */
export function loslassen(t: Teilung, g: Griff, [x, y]: readonly [number, number], dx: number, dy: number): Zug | null {
  const f = t.faeden.find(q => q.id === g.faden); if (!f) return null;
  if (t.schritt === "reihen") return Math.abs(x + dx) < 1.15 && Math.hypot(dx, dy) > .25 ? { art: "reihe", chrom: f.chrom } : null;
  const quer = t.schritt === "ziehen2", d = quer ? dy : dx, wo = (quer ? y : x) + d;
  if (haengt(t, f.id) && !g.beide && !f.pol) return Math.abs(d) > .7 ? { art: "ziehe", faden: f.id, seite: d > 0 ? 1 : -1 } : null;
  if (Math.abs(d) < .4) return null;
  return { art: "ziehe", faden: f.id, seite: Math.abs(wo) > .8 ? (wo > 0 ? 1 : -1) : 0, beide: g.beide };
}
/** Für Knöpfe: ein Chromosom (oder Paar) ganz hinstellen, auch wenn es schon getrennt ist */
export function stelle(t: Teilung, c: Chrom, seite: -1 | 1, beide: boolean): Zug[] {
  const id = t.faeden.find(f => f.chrom === c.id && !f.weg)?.id; if (id === undefined) return [];
  if (haengt(t, id)) return [{ art: "ziehe", faden: id, seite, beide }];
  const andere = erste(t) ? partner(t, c.paar)?.find(q => q.id !== c.id) : null, zweiter = erste(t) ? (andere ? 2 * andere.id : null) : id + 1;
  const gegen = (beide ? seite : -seite) as -1 | 1;
  return [{ art: "ziehe", faden: id, seite }, ...(zweiter === null ? [] : [{ art: "ziehe", faden: zweiter, seite: gegen } as Zug])];
}
/** »Paar 1, kobalt« */
export function name(t: Teilung, c: Chrom): string {
  const s = t.faeden.find(f => f.chrom === c.id)!.strang, sex = s.art === "a" ? "" : ` (${s.art})`;
  return `Paar ${c.paar + 1}${sex}, ${GLAS_NAME[s.glas[knoten(s)]]}`;
}
/** Diese Perlen sind zu sehen: Faden → Partnerfaden, dazwischen sitzt sie */
export function perlen(t: Teilung): [number, number][] {
  if (t.schritt !== "ziehen" && t.schritt !== "ziehen2") return [];
  if (erste(t)) return [0, 1, 2].flatMap(p => { const q = t.gepaart[p] ? partner(t, p) : null; return q ? [[2 * q[0].id + 1, 2 * q[1].id] as [number, number]] : []; });
  return t.chroms.filter(c => c.verbunden && t.faeden.some(f => f.chrom === c.id && !f.weg)).map(c => [2 * c.id, 2 * c.id + 1]);
}
