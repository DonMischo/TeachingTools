/**
 * Der Baum als Fraktal: Astordnung nach Strahler, Verzweigungsverhältnis, Box-Dimension und der Weg vom ganzen
 * Baum über Ast und Zweig bis zum Trieb (jeder Ast sieht wieder aus wie ein kleiner Baum). Reine Rechnung.
 */
import { lebt, type Geruest } from "./wuchs";

export interface Ordnungen {
  /** Ordnung je Knoten (0 = nicht da); 1 = äußerster Trieb */
  je: Float32Array;
  /** Zahl der Aststücke je Ordnung, Index 0 = Ordnung 1 */
  zahl: number[];
  /** Mittlere Länge eines Aststücks je Ordnung in m */
  laenge: number[];
  /** Mittleres Verzweigungsverhältnis N(k) / N(k+1) */
  verhaeltnis: number;
}

export function strahler(g: Geruest, s: number): Ordnungen {
  const je = new Float32Array(g.n), hoch = new Uint8Array(g.n), gleich = new Uint8Array(g.n);
  const zahl: number[] = [], laenge: number[] = [];
  for (let i = g.n - 1; i >= 0; i--) {
    if (!lebt(g, i, s)) continue;
    // Treffen sich zwei gleich hohe Äste, steigt die Ordnung um eins
    const o = hoch[i] === 0 ? 1 : gleich[i] > 1 ? hoch[i] + 1 : hoch[i];
    je[i] = o;
    const p = g.eltern[i];
    if (p >= 0) {
      if (o > hoch[p]) { hoch[p] = o; gleich[p] = 1; } else if (o === hoch[p]) gleich[p]++;
      laenge[o - 1] = (laenge[o - 1] ?? 0) + Math.hypot(g.ort[i * 3] - g.ort[p * 3], g.ort[i * 3 + 1] - g.ort[p * 3 + 1], g.ort[i * 3 + 2] - g.ort[p * 3 + 2]);
    }
  }
  // Ein Aststück beginnt dort, wo der Elternknoten eine höhere Ordnung hat
  for (let i = 0; i < g.n; i++) if (je[i] && (g.eltern[i] < 0 || je[g.eltern[i]] !== je[i])) zahl[je[i] - 1] = (zahl[je[i] - 1] ?? 0) + 1;
  for (let k = 0; k < zahl.length; k++) { zahl[k] ??= 0; laenge[k] = zahl[k] ? (laenge[k] ?? 0) / zahl[k] : 0; }
  // Mittel im Logarithmus über alle Ordnungen: N(1) = R^(k-1)
  const k = zahl.length;
  return { je, zahl, laenge, verhaeltnis: k > 1 ? Math.pow(zahl[0] / Math.max(1, zahl[k - 1]), 1 / (k - 1)) : 0 };
}

/**
 * Box-Dimension der lebenden Äste: Wie wächst die Zahl der belegten Würfel, wenn die Würfel kleiner werden?
 * Eine Linie hat 1, eine Fläche 2, ein voller Körper 3. Ausgleichsgerade im doppelt logarithmischen Bild.
 */
export function boxDimension(g: Geruest, s: number): number {
  const p: number[] = [];
  let gross = 1e-6;
  for (let i = 1; i < g.n; i++) {
    if (!lebt(g, i, s)) continue;
    const e = g.eltern[i] * 3, a = i * 3;
    for (const t of [0, .25, .5, .75]) p.push(g.ort[e] + (g.ort[a] - g.ort[e]) * t, g.ort[e + 1] + (g.ort[a + 1] - g.ort[e + 1]) * t, g.ort[e + 2] + (g.ort[a + 2] - g.ort[e + 2]) * t);
    gross = Math.max(gross, Math.abs(g.ort[a]), g.ort[a + 1], Math.abs(g.ort[a + 2]));
  }
  if (p.length < 60) return 1;
  const xs: number[] = [], ys: number[] = [];
  for (const teile of [4, 6, 9, 13, 19, 28]) {
    const w = gross / teile, belegt = new Set<number>();
    for (let i = 0; i < p.length; i += 3) belegt.add((Math.floor(p[i] / w) + 64) * 40000 + (Math.floor(p[i + 1] / w) + 2) * 200 + Math.floor(p[i + 2] / w) + 64);
    xs.push(Math.log(teile)); ys.push(Math.log(belegt.size));
  }
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let oben = 0, unten = 0;
  xs.forEach((x, i) => { oben += (x - mx) * (ys[i] - my); unten += (x - mx) ** 2; });
  return oben / unten;
}

export interface Ausschnitt {
  /** Erster Knoten des Astes */
  wurzel: number;
  /** 1 = gehört dazu */
  drin: Uint8Array;
  ordnung: number;
  laenge: number;
  mitte: [number, number, number];
  /** Richtung von der Astbasis zur Mitte der Spitzen: So herum steht der Ast wie ein Baum */
  hoch: [number, number, number];
  knoten: number;
}

/** Vom ganzen Baum in immer kleinere Äste: Jeder Ausschnitt ist ein Ast des vorigen. */
export function tauchgang(g: Geruest, s: number, tiefe = 4): Ausschnitt[] {
  const { je } = strahler(g, s), aus: Ausschnitt[] = [], groesse = new Int32Array(g.n);
  for (let i = g.n - 1; i >= 0; i--) if (lebt(g, i, s)) { groesse[i]++; if (i) groesse[g.eltern[i]] += groesse[i]; }
  const nimm = (w: number): Ausschnitt => {
    const drin = new Uint8Array(g.n), basis = Math.max(0, g.eltern[w]) * 3; drin[w] = 1;
    let mx = 0, my = 0, mz = 0, k = 0, weit = 0;
    for (let i = w; i < g.n; i++) {
      if (i !== w && !(g.eltern[i] >= 0 && drin[g.eltern[i]])) continue;
      if (!lebt(g, i, s)) continue;
      drin[i] = 1; k++;
      const a = i * 3;
      mx += g.ort[a]; my += g.ort[a + 1]; mz += g.ort[a + 2];
      weit = Math.max(weit, Math.hypot(g.ort[a] - g.ort[basis], g.ort[a + 1] - g.ort[basis + 1], g.ort[a + 2] - g.ort[basis + 2]));
    }
    mx /= k; my /= k; mz /= k;
    const hx = mx - g.ort[basis], hy = my - g.ort[basis + 1], hz = mz - g.ort[basis + 2], l = Math.hypot(hx, hy, hz) || 1;
    return { wurzel: w, drin, ordnung: je[w], laenge: weit, mitte: [mx, my, mz], hoch: [hx / l, hy / l, hz / l], knoten: k };
  };
  let jetzt = nimm(0);
  aus.push(jetzt);
  while (aus.length < tiefe) {
    // Der stärkste Ast, der höchstens ein Drittel der Knoten des vorigen hat
    const ziel = jetzt.knoten * .34;
    let best = -1;
    for (let i = jetzt.wurzel + 1; i < g.n; i++) if (jetzt.drin[i] && groesse[i] <= ziel && groesse[i] >= 9 && !g.schaft[i] && (best < 0 || groesse[i] > groesse[best])) best = i;
    if (best < 0) break;
    jetzt = nimm(best); aus.push(jetzt);
  }
  return aus;
}
