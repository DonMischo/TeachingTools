/** Binomial- und Normalverteilung, σ-Regeln, Prognose- und Konfidenzintervall. */
export const binom = (n: number, k: number) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= Math.min(k, n - k); i++) r = (r * (n - i + 1)) / i; return Math.round(r); };

/** log(n!) aufsummiert, damit auch n = 1000 nicht überläuft */
const LOG = [0];
const logFak = (n: number) => { for (let i = LOG.length; i <= n; i++) LOG.push(LOG[i - 1] + Math.log(i)); return LOG[n]; };
export function pmf(n: number, p: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(logFak(n) - logFak(k) - logFak(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}
/** P(a ≤ X ≤ b) */
export const zwischen = (n: number, p: number, a: number, b: number) => { let s = 0; for (let k = Math.max(0, a); k <= Math.min(n, b); k++) s += pmf(n, p, k); return s; };
export const mu = (n: number, p: number) => n * p;
export const sigma = (n: number, p: number) => Math.sqrt(n * p * (1 - p));

/** Sicherheiten der gemeinsamen Formelsammlung (IQB) */
export const SICHER = [[90, 1.64], [95, 1.96], [99, 2.58]] as const;
/** Prognoseintervall für die relative Häufigkeit */
export const prognose = (p: number, n: number, c = 1.96): [number, number] => { const d = c * Math.sqrt((p * (1 - p)) / n); return [p - d, p + d]; };
/** Konfidenzintervall: Lösungen p von |h − p| = c·√(p(1−p)/n) */
export function konfidenz(h: number, n: number, c = 1.96): [number, number] {
  const q = (c * c) / n, m = h + q / 2, w = c * Math.sqrt((h * (1 - h)) / n + (c * c) / (4 * n * n));
  return [(m - w) / (1 + q), (m + w) / (1 + q)];
}
/** Schmalstes Intervall [a; b] mit P(a ≤ X ≤ b) ≥ s */
export function schmalstes(n: number, p: number, s = 0.95): [number, number] {
  let best: [number, number] = [0, n];
  for (let a = 0; a <= n; a++) { let summe = 0; for (let b = a; b <= n && b - a < best[1] - best[0]; b++) { summe += pmf(n, p, b); if (summe >= s) { best = [a, b]; break; } } }
  return best;
}

export const dichte = (x: number, m = 0, s = 1) => Math.exp(-(((x - m) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI));
/** P(X ≤ x) der Normalverteilung: Potenzreihe innen, Kettenbruch außen */
export function phi(x: number, m = 0, s = 1): number {
  const z = (x - m) / s, a = Math.abs(z);
  let r: number;
  if (a < 3) { let t = a, u = a; for (let k = 1; k < 60; k++) { t *= (a * a) / (2 * k + 1); u += t; } r = 0.5 + dichte(a) * u; }
  else { let f = 0; for (let k = 40; k > 0; k--) f = k / (a + f); r = 1 - dichte(a) / (a + f); }
  return z < 0 ? 1 - r : r;
}
/** x mit P(X ≤ x) = w */
export function quantil(w: number, m = 0, s = 1): number { let a = -9, b = 9; for (let i = 0; i < 70; i++) { const c = (a + b) / 2; if (phi(c) < w) a = c; else b = c; } return m + s * ((a + b) / 2); }

export const ziehe = (n: number, p: number, zufall: () => number = Math.random) => { let k = 0; for (let i = 0; i < n; i++) if (zufall() < p) k++; return k; };
