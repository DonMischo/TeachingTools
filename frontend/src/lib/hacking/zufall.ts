/** Kleiner, setzbarer Zufall (mulberry32) — gleicher Seed, gleiche Runde. */
export type Zufall = () => number;

export function zufall(seed: number): Zufall {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ganz = (r: Zufall, n: number) => Math.floor(r() * n);
export const waehle = <T,>(r: Zufall, liste: readonly T[]): T => liste[ganz(r, liste.length)];

export function mische<T>(r: Zufall, liste: readonly T[]): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = ganz(r, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const neuerSeed = () => (Math.random() * 2 ** 32) >>> 0;
