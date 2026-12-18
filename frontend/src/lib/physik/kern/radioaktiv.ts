/**
 * Radioaktivität: Präparat und Zählrohr.
 *
 * Ein Zerfall ist Zufall — nur die Wahrscheinlichkeit ist bestimmt. Hier wird
 * er wirklich ausgewürfelt: in jedem Takt zerfallen von N Kernen so viele, wie
 * eine Poisson-Verteilung mit dem Mittel N·λ·Δt hergibt (λ = ln 2 / T½). Die
 * Kurve N(t) fällt deshalb nur im Mittel glatt; im Einzelnen zittert sie, und
 * bei wenigen Kernen springt sie. Genau das soll man sehen.
 *
 * Jeder Zerfall schickt ein Teilchen in eine zufällige Richtung. Es trifft das
 * Zählrohr mit der Wahrscheinlichkeit, mit der sein Fenster vom Präparat aus
 * gesehen wird: p = A / (4π r²). Davor schirmt, was dazwischen liegt:
 *
 * - α-Strahlung kommt nur wenige Zentimeter weit und stoppt an jedem Teil,
 * - β-Strahlung kommt etwas weiter und wird von jedem Teil auf etwa ein Drittel geschwächt,
 * - γ-Strahlung kommt weit und wird von jedem Teil nur auf etwa 0,8 geschwächt.
 *
 * Der Würfel ist ein kleiner, fester Zufallsgenerator, der nur beim Rechnen
 * weitergedreht wird. Derselbe Aufbau zählt deshalb bei jedem Durchlauf
 * dasselbe — Voraussetzung dafür, dass Zurückspulen und Nachrechnen stimmen.
 */
import type { Punkt } from "../typen";
import type { Aufbau, Teil } from "./modell";
import { teilTyp } from "./teile";

export type Strahlungsart = "alpha" | "beta" | "gamma";
export const ARTEN: Strahlungsart[] = ["alpha", "beta", "gamma"];
export const artVon = (t: Teil): Strahlungsart => ARTEN[Math.max(0, Math.min(2, Math.round(t.werte.art ?? 1)))];

/** Reichweite in der Luft, in Metern. */
export const REICHWEITE: Record<Strahlungsart, number> = { alpha: 0.06, beta: 0.6, gamma: Infinity };
/** Was ein Teil auf dem Weg durchlässt. */
export const DURCHLASS: Record<Strahlungsart, number> = { alpha: 0, beta: 0.33, gamma: 0.8 };
/** Fensterfläche des Zählrohrs in m²: seine ganze Breitseite, 12 cm × 3 cm — ein Stabzählrohr im Unterricht. */
export const FENSTER = 0.12 * 0.03;
/** Wie viele ankommende Teilchen das Zählrohr auch anzeigt. */
export const NACHWEIS = 0.9;

/** Zerfallskonstante in 1/s. */
export const lambda = (halbwertszeit: number): number => Math.LN2 / halbwertszeit;

/** Kerne nach der Zeit t im Mittel: N = N₀ · 2^(−t/T½). */
export const kerneImMittel = (n0: number, halbwertszeit: number, t: number): number => n0 * 2 ** (-t / halbwertszeit);

/** Ein kleiner, schneller Zufallsgenerator (mulberry32) — immer derselbe Anfang, immer dieselbe Folge. */
export function wuerfel(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Eine Zahl aus Poisson(mittel); für große Mittelwerte die Normalnäherung. */
export function poisson(mittel: number, w: () => number): number {
  if (mittel <= 0) return 0;
  if (mittel > 30) {
    // Box-Muller; auf null abgeschnitten.
    const u = Math.max(1e-12, w()), v = w();
    return Math.max(0, Math.round(mittel + Math.sqrt(mittel) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
  }
  const grenze = Math.exp(-mittel);
  let k = 0, p = 1;
  do { k++; p *= w(); } while (p > grenze);
  return k - 1;
}

/** Ein Teil als Scheibe, die dem Teilchen im Weg stehen kann: Mittelpunkt und Radius. */
function scheibe(t: Teil, lage: Punkt): { m: Punkt; r: number } {
  const f = teilTyp(t.art)?.formen(t)[0];
  const r = !f ? 0.02
    : f.art === "kasten" ? Math.max(f.b, f.h) / 2
    : f.art === "kreis" ? f.r
    : f.r + Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y) / 2;
  return { m: lage, r };
}

/** Der Abstand eines Punktes von der Strecke a–b. */
function abstandVonStrecke(p: Punkt, a: Punkt, b: Punkt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy));
}

export interface Praeparat { id: string; kerne: number; start: number; zerfaelle: number }
export interface Zaehler { id: string; stand: number; rate: number }

/** Das Rechenwerk: würfelt die Zerfälle und zählt, was im Zählrohr ankommt. */
export class Radioaktiv {
  private readonly praeparate: Teil[];
  private readonly zaehler: Teil[];
  private readonly zufall: () => number;
  private readonly kernen = new Map<string, number>();
  private readonly zerfaelle = new Map<string, number>();
  private readonly staende = new Map<string, number>();
  /** Je Zählrohr die Treffer der letzten Takte — für die Rate je Sekunde. */
  private readonly fenster = new Map<string, number[]>();
  private readonly lage: (id: string) => Punkt;
  private readonly andere: Teil[];

  constructor(aufbau: Aufbau, lage: (id: string) => Punkt, seed = 20260101) {
    this.praeparate = aufbau.teile.filter(t => t.art === "praeparat");
    this.zaehler = aufbau.teile.filter(t => t.art === "zaehlrohr");
    this.andere = aufbau.teile.filter(t => t.art !== "praeparat" && t.art !== "zaehlrohr");
    this.lage = lage;
    this.zufall = wuerfel(seed);
    for (const p of this.praeparate) {
      this.kernen.set(p.id, Math.round(p.werte.kerne ?? 20000));
      this.zerfaelle.set(p.id, 0);
    }
    for (const z of this.zaehler) { this.staende.set(z.id, 0); this.fenster.set(z.id, []); }
  }

  get leer(): boolean { return this.praeparate.length === 0 && this.zaehler.length === 0; }

  /** Ein Takt: würfelt die Zerfälle, verteilt die Teilchen und zählt. */
  rechne(dt: number, takteJeSekunde: number): void {
    const treffer = new Map<string, number>(this.zaehler.map(z => [z.id, 0]));
    for (const p of this.praeparate) {
      const n = this.kernen.get(p.id) ?? 0;
      if (n <= 0) continue;
      const zerfall = Math.min(n, poisson(n * lambda(Math.max(0.01, p.werte.halbwertszeit ?? 8)) * dt, this.zufall));
      if (zerfall === 0) continue;
      this.kernen.set(p.id, n - zerfall);
      this.zerfaelle.set(p.id, (this.zerfaelle.get(p.id) ?? 0) + zerfall);
      const art = artVon(p);
      const a = this.lage(p.id);
      for (const z of this.zaehler) {
        const b = this.lage(z.id);
        const r = Math.max(0.01, Math.hypot(b.x - a.x, b.y - a.y));
        if (r > REICHWEITE[art]) continue;
        // Was dazwischen liegt, schirmt ab.
        let durch = 1;
        for (const t of this.andere) {
          const s = scheibe(t, this.lage(t.id));
          if (abstandVonStrecke(s.m, a, b) < s.r) durch *= DURCHLASS[art];
        }
        const wahrscheinlichkeit = Math.min(0.5, FENSTER / (4 * Math.PI * r * r)) * durch * NACHWEIS;
        // Ausgewürfelt: zerfall Teilchen, jedes trifft mit dieser Wahrscheinlichkeit.
        let k = 0;
        if (zerfall <= 40) { for (let i = 0; i < zerfall; i++) if (this.zufall() < wahrscheinlichkeit) k++; }
        else k = poisson(zerfall * wahrscheinlichkeit, this.zufall);
        treffer.set(z.id, (treffer.get(z.id) ?? 0) + k);
      }
    }
    for (const z of this.zaehler) {
      const k = treffer.get(z.id) ?? 0;
      this.staende.set(z.id, (this.staende.get(z.id) ?? 0) + k);
      const f = this.fenster.get(z.id)!;
      f.push(k);
      if (f.length > takteJeSekunde) f.shift();
    }
  }

  praeparat(id: string): Praeparat | undefined {
    const p = this.praeparate.find(x => x.id === id);
    if (!p) return undefined;
    return { id, kerne: this.kernen.get(id) ?? 0, start: Math.round(p.werte.kerne ?? 20000), zerfaelle: this.zerfaelle.get(id) ?? 0 };
  }

  zaehlrohr(id: string): Zaehler | undefined {
    if (!this.zaehler.some(z => z.id === id)) return undefined;
    const f = this.fenster.get(id) ?? [];
    return { id, stand: this.staende.get(id) ?? 0, rate: f.reduce((s, x) => s + x, 0) };
  }

  /** Aktivität in Bq: A = λ·N. */
  aktivitaet(id: string): number {
    const p = this.praeparate.find(x => x.id === id);
    return p ? lambda(Math.max(0.01, p.werte.halbwertszeit ?? 8)) * (this.kernen.get(id) ?? 0) : 0;
  }
}
