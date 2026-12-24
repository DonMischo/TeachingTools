/**
 * Maße des Vulkan-Blocks und die Schichten auf den Schnittwänden. Rein rechnerisch, mit Tests.
 * Der Kartenausschnitt (16 km, beim Hotspot 320 km) ist im Raum immer 16 Einheiten breit.
 */
import { STOFFE, saeule, type Stoff, type Vulkan } from "@/lib/vulkan/modell";

export const BREIT = 16, HALB = BREIT / 2;
export interface Mass { /** Einheiten je Meter, waagerecht */ quer: number; /** Einheiten je Meter, senkrecht */ hoch: number; ueberhoehung: number; /** Unterkante des Blocks (Höhe im Raum) */ boden: number; /** Magmakammer: Höhe der Mitte, halbe Breite, halbe Höhe */ kammer: [number, number, number] }
export function mass(v: Vulkan): Mass {
  const quer = BREIT / (v.n * v.zelle), ueberhoehung = v.platte ? 10 : 2, hoch = quer * ueberhoehung;
  return { quer, hoch, ueberhoehung, boden: v.platte ? -4.5 : -3.4, kammer: v.platte ? [-2.12, .62, .17] : [-2.45, 1.7, .56] };
}
/** Kartenort (Zellen, Mitte der Zelle i = i + ½) → Einheiten */
export const ort = (v: Vulkan, zellen: number) => zellen / v.n * BREIT - HALB;
export const zelleBei = (v: Vulkan, raum: number) => (raum + HALB) / BREIT * v.n;

/** Richtungen der beiden Schnittwände im Raum [x, z]; bei 180° ist es genau die Linie A–B */
export function waende(winkel: number, oeffnung: number): [[number, number], [number, number]] {
  const mitte = Math.atan2(Math.cos(winkel), -Math.sin(winkel)), h = oeffnung / 2, r = (a: number): [number, number] => [Math.cos(a), Math.sin(a)];
  return [r(mitte + h), r(mitte - h)];
}
/** Weg vom Schlot in eine Richtung bis zum Blockrand */
export function bisRand(x: number, z: number, [dx, dz]: [number, number]): number {
  const t = (p: number, d: number) => (Math.abs(d) < 1e-9 ? Infinity : ((d > 0 ? HALB : -HALB) - p) / d);
  return Math.max(0, Math.min(t(x, dx), t(z, dz)));
}

/** Flüssige Lava staut sich im Modell als schmale Säule über dem Schlot; gezeigt wird sie niedriger, sonst steht dort eine Nadel */
export const zeigeLava = (l: number) => (l > 40 ? 40 + (l - 40) * .22 : l);

export const SPALTEN = 200, REIHEN = 96;
/**
 * Schichtgrenzen auf einer Wand: Reihe 0 Grundgebirge, dann die Oberkante jeder Schicht, Rest = Oberfläche (letzte Reihe
 * mit flüssiger Lava). Werte in Metern über `bezug`, aufsteigend — der Shader sucht die Schicht durch Halbieren.
 */
export function wandSpalten(v: Vulkan, richtung: [number, number], laenge: number, bezug: number, ziel: Float32Array): void {
  const mx = v.mitte % v.n + .5, my = Math.floor(v.mitte / v.n) + .5, S = Math.min(v.schichten.length, REIHEN - 2), je = v.n / BREIT;
  for (let s = 0; s < SPALTEN; s++) {
    const w = s / (SPALTEN - 1) * laenge * je, c = saeule(v, mx + richtung[0] * w, my + richtung[1] * w); let z = c.b;
    ziel[s] = z - bezug; for (let k = 0; k < S; k++) { z += Math.max(0, c.d[k]); ziel[(k + 1) * SPALTEN + s] = z - bezug; }
    for (let k = S + 1; k < REIHEN - 1; k++) ziel[k * SPALTEN + s] = z - bezug;
    ziel[(REIHEN - 1) * SPALTEN + s] = z + zeigeLava(c.l) - bezug;
  }
}
/** Farbe einer Schicht für die Wand, linear und dunkler als im Schema (das Licht der Szene kommt dazu) */
export function schichtFarbe(stoff: Stoff, nr: number): [number, number, number] {
  const hell = nr % 2 ? 1.12 : .9; return STOFFE[stoff].farbe.map(x => Math.pow(x / 255, 2.2) * .82 * hell) as [number, number, number];
}
/** Reihenfolge der Stoffe für den Shader */
export const STOFF_NR: Record<Stoff, number> = { basalt: 0, andesit: 1, rhyolith: 2, schlacke: 3, asche: 4, ignimbrit: 5, schutt: 6 };

/** Größter zusammenhängender See: seine Zellen und der Wasserspiegel (niedrigste Stelle am Ufer), sonst null */
export function groessterSee(seen: Uint8Array, hoehe: ArrayLike<number>, n: number): { zellen: number[]; spiegel: number } | null {
  const zu = new Uint8Array(seen.length); let gross: number[] = [];
  for (let s = 0; s < seen.length; s++) {
    if (!seen[s] || zu[s]) continue; const zellen = [s]; zu[s] = 1;
    for (let a = 0; a < zellen.length; a++) { const k = zellen[a], i = k % n; for (const q of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) if (q >= 0 && q < seen.length && seen[q] && !zu[q]) { zu[q] = 1; zellen.push(q); } }
    if (zellen.length > gross.length) gross = zellen;
  }
  if (gross.length < 4) return null; let spiegel = Infinity;
  for (const k of gross) for (const q of [k - 1, k + 1, k - n, k + n]) if (q >= 0 && q < seen.length && !seen[q]) spiegel = Math.min(spiegel, hoehe[q]);
  return { zellen: gross, spiegel };
}
