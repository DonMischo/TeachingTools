/** Regeln der drei Stochastik-Spiele, ohne Zeichnung. */
import type { SpielInfo, Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { konfidenz, schmalstes, ziehe, zwischen } from "./verteilung";

export const SPIELE: SpielInfo[] = [
  { id: "galton", icon: "🎰", titel: "Galton-Wette", ziel: 60, text: "Verteile 20 Chips auf die Fächer, bevor 200 Kugeln durch das Nagelbrett fallen." },
  { id: "angler", icon: "🎣", titel: "Intervall-Angler", eA: true, ziel: 60, text: "Wirf das schmalste Netz aus, das trotzdem mindestens 95 % aller Fische fängt." },
  { id: "detektiv", icon: "🕵️", titel: "Würfel-Detektiv", eA: true, ziel: 60, text: "Fair oder gezinkt? Jeder Wurf kostet. Wann weißt du genug?" },
];
export const RUNDEN = 5;

/* ── Galton-Wette ──────────────────────────────────────── */
export const BRETTER = [{ n: 4, p: 0.5 }, { n: 6, p: 0.5 }, { n: 6, p: 0.3 }, { n: 8, p: 0.7 }, { n: 10, p: 0.2 }];
export const CHIPS = 20, KUGELN = 200;
/** Gemeinsamer Anteil von Wette und Ergebnis, 0 bis 1 */
export const deckung = (chips: number[], kugeln: number[]) => { const c = chips.reduce((a, b) => a + b, 0) || 1, k = kugeln.reduce((a, b) => a + b, 0) || 1; return chips.reduce((s, x, i) => s + Math.min(x / c, kugeln[i] / k), 0); };
/** Ab 60 % Deckung gibt es Punkte, ab 90 % alle 20 */
export const galtonPunkte = (d: number) => Math.max(0, Math.min(20, Math.round((d - 0.6) * (20 / 0.3))));

/* ── Intervall-Angler ──────────────────────────────────── */
export type See = { n: number; p: number; best: [number, number] };
export function see(w: Wuerfel, nr: number): See { const n = w.aus([[20, 25], [40, 50], [80, 100], [150, 200], [300, 400]][nr]), p = nr === 0 ? 0.5 : w.aus([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]); return { n, p, best: schmalstes(n, p) }; }
export const fang = (s: See, a: number, b: number) => zwischen(s.n, s.p, a, b);
/** Netz zu klein: 3 Punkte je fehlendem Prozentpunkt. Netz zu breit: 1 Punkt je Prozent der Netzbreite, mindestens 1 je Zahl. */
export function anglerPunkte(s: See, a: number, b: number): number {
  const f = fang(s, a, b), opt = s.best[1] - s.best[0], mehr = b - a - opt;
  return Math.max(0, Math.round(f < 0.95 ? 20 - 3 * Math.ceil((0.95 - f) * 100) : 20 - mehr * Math.min(1, 60 / opt / 3)));
}

/* ── Würfel-Detektiv ───────────────────────────────────── */
export type Fall = { p: number; gezinkt: boolean };
/** Die Hälfte ist fair; gezinkte Würfel zeigen die Sechs deutlich zu oft oder zu selten. */
export function fall(w: Wuerfel): Fall { const gezinkt = w.zufall() < 0.5; return { gezinkt, p: gezinkt ? w.aus([0.07, 0.09, 0.24, 0.27, 0.3]) : 1 / 6 }; }
/** Ein falsches Urteil kostet, sonst holt sich blindes Raten in jeder zweiten Partie den Stern. */
export const PACK = 50, PACKS = 16, FALSCH = 10;
export const detektivPunkte = (f: Fall, sagtGezinkt: boolean, packs: number) => (sagtGezinkt === f.gezinkt ? Math.max(4, 20 - Math.max(0, packs - 1)) : -FALSCH);
/** Strategie zum Eichen: weiterwürfeln, bis das Intervall 1/6 ausschließt oder schmal genug ist */
export function spieleDetektiv(f: Fall, zufall: () => number, bis = 7): number {
  let k = 0;
  for (let i = 1; i <= PACKS; i++) { k += ziehe(PACK, f.p, zufall); const [a, b] = konfidenz(k / (i * PACK), i * PACK); if (a > 1 / 6 || b < 1 / 6) return detektivPunkte(f, true, i); if (i >= bis) return detektivPunkte(f, false, i); }
  return -FALSCH;
}
