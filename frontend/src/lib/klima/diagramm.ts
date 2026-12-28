/** Klimadiagramme auswerten: trockene Monate, Spanne, Regenzeit, Halbkugel, Hauptklima. */
export const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const M_KURZ = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
export type Werte = { t: readonly number[]; p: readonly number[] };

export const summe = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
export const mittelT = (w: Werte) => summe(w.t) / 12;
export const summeP = (w: Werte) => summe(w.p);
const stelle = (a: readonly number[], f: (...n: number[]) => number) => a.indexOf(f(...a));
export const waermster = (w: Werte) => stelle(w.t, Math.max);
export const kaeltester = (w: Werte) => stelle(w.t, Math.min);
export const nassester = (w: Werte) => stelle(w.p, Math.max);
export const spanne = (w: Werte) => Math.max(...w.t) - Math.min(...w.t);
/** Trocken (arid), wenn der Niederschlag in mm kleiner ist als die doppelte Temperatur in °C */
export const arid = (w: Werte, monat: number) => w.p[monat] < 2 * w.t[monat];
export const aride = (w: Werte) => w.t.map((_, i) => i).filter(i => arid(w, i));

/** Mittel über Oktober–März gegen April–September */
const winterhalbjahr = (a: readonly number[]) => a[9] + a[10] + a[11] + a[0] + a[1] + a[2];
export type Halbkugel = "nord" | "sued" | "aequator";
/** Aus dem Temperaturverlauf; unter 5 °C Spanne ist es nicht sicher zu erkennen. */
export function halbkugel(w: Werte): Halbkugel {
  if (spanne(w) < 5) return "aequator";
  return winterhalbjahr(w.t) < summe(w.t) / 2 ? "nord" : "sued";
}
export type Regen = "kaum" | "ganzjaehrig" | "sommer" | "winter";
export const REGEN: Record<Regen, string> = { kaum: "fast nie", ganzjaehrig: "das ganze Jahr", sommer: "vor allem in der warmen Zeit", winter: "vor allem in der kalten Zeit" };
export function regenzeit(w: Werte): Regen {
  const jahr = summeP(w);
  if (jahr < 60) return "kaum";
  // die sechs warmen Monate
  const warm = w.t.map((t, i) => [t, i]).sort((a, b) => b[0] - a[0]).slice(0, 6).reduce((s, [, i]) => s + w.p[i], 0) / jahr;
  // in den Tropen entscheidet das Halbjahr, nicht die Temperatur
  if (spanne(w) < 9 && Math.min(...w.t) > 15) {
    const h = winterhalbjahr(w.p) / jahr;
    return Math.max(h, 1 - h) > 0.72 ? "sommer" : "ganzjaehrig";
  }
  return warm > 0.7 ? "sommer" : warm < 0.36 ? "winter" : "ganzjaehrig";
}
export type Haupt = "A" | "B" | "C" | "D" | "E";
/** Hauptklima nach Köppen und Geiger (Grenze zwischen C und D: 0 °C wie bei Beck u. a.) */
export function hauptklima(w: Werte): Haupt {
  const max = Math.max(...w.t), min = Math.min(...w.t), r = regenzeit(w);
  if (max < 10) return "E";
  const grenze = 20 * mittelT(w) + (r === "sommer" ? 280 : r === "winter" ? 0 : 140);
  if (summeP(w) < grenze) return "B";
  return min >= 18 ? "A" : min > 0 ? "C" : "D";
}
/** Seeklima oder Landklima, nur sinnvoll außerhalb der Tropen; Maß ist die Spanne je Breitengrad. */
export const kontinental = (w: Werte, breite: number) => spanne(w) / Math.max(15, Math.abs(breite));

/** Skala nach Walter und Lieth: 10 °C stehen neben 20 mm. Über 100 mm wird gestaucht (1 Teilstrich = 200 mm). */
export const hoeheP = (mm: number) => (mm <= 100 ? mm / 2 : 50 + (mm - 100) / 20);
export function mmZu(hoehe: number): number { return hoehe <= 50 ? hoehe * 2 : 100 + (hoehe - 50) * 20; }
export function achse(...alle: Werte[]): { unten: number; oben: number } {
  const t = alle.flatMap(w => [...w.t]), h = alle.flatMap(w => w.p.map(hoeheP));
  return { unten: Math.min(0, Math.floor(Math.min(...t) / 10) * 10), oben: Math.max(30, Math.ceil(Math.max(...t, ...h) / 10) * 10) };
}
