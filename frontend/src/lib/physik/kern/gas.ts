/**
 * Gas im Zylinder: das ideale Gasgesetz mit beweglichem Kolben.
 *
 *     p · V = n · R · T
 *
 * Ein **Gaszylinder** ist ein Teil mit einem Kolben, der oben mit dem Luftdruck
 * p₀ und der aufgelegten Last belastet wird und unten das eingeschlossene Gas
 * trägt. Das Gas hat die Temperatur des Teils — wer den Zylinder heizt (Heizung
 * am Teil, ein Strahler, ein Widerstand daneben), heizt das Gas. Der Kolben ist
 * ein Körper mit einem Freiheitsgrad, h:
 *
 *     M · h'' = (p − p₀) · A − M · g − c · h',    p = n·R·T / (A·h).
 *
 * Daraus folgen die Gesetze, ohne dass eines davon eingebaut wäre:
 *
 * - **Gay-Lussac** (isobar): bei fester Last bleibt p gleich, also V ∝ T.
 * - **Boyle-Mariotte** (isotherm): mehr Last, mehr Druck, weniger Volumen: p·V = const.
 * - Die **Arbeit** des Gases ist W = ∫p·dV; bei konstantem Druck W = p·ΔV, und
 *   davon geht der Teil p₀·ΔV an die Luft, der Rest hebt Kolben und Last.
 *
 * Stoffmenge n legt der Zustand zu Beginn fest: der Kolben steht in der Anfangshöhe
 * im Gleichgewicht bei Zimmertemperatur. Dass sich das Gas beim schnellen
 * Zusammendrücken selbst erwärmt, ist nicht eingebaut: die Temperatur kommt
 * allein aus dem Wärmenetz des Teils.
 *
 * Gerechnet wird in 20 Unterschritten je Takt, weil der Kolben mit dem Gas
 * eine steife Feder bildet (Periode um 80 ms). Die Dämpfung ist so gewählt,
 * dass er nie überschwingt: ζ = 0,7 — Reibung und Gasströmung.
 */
import type { Aufbau, Teil } from "./modell";

export const R_GAS = 8.314462618;
export const LUFTDRUCK = 101325;
const G = 9.81;
const UNTERSCHRITTE = 20;
const ZETA = 0.7;
/** Der Kolben darf nicht ganz bis zum Boden und nicht ganz an den Deckel. */
const RAND = 0.005;
export const UMGEBUNG_K = 293.15;

export interface GasZustand {
  /** Höhe des Kolbens über dem Boden in m. */
  h: number;
  /** Druck des Gases in Pa. */
  druck: number;
  /** Volumen in m³. */
  volumen: number;
  /** Temperatur in K. */
  temperatur: number;
  /** Stoffmenge in mol. */
  n: number;
  /** Vom Gas geleistete Arbeit seit Beginn in J (negativ beim Zusammendrücken). */
  arbeit: number;
  /** Anfangshöhe in m. */
  start: number;
  /** Druck zu Beginn in Pa. */
  druck0: number;
  /** Querschnitt in m². */
  flaeche: number;
}

const flaecheVon = (t: Teil) => Math.PI * ((t.werte.durchmesser ?? 0.06) / 2) ** 2;

export class Gas {
  private readonly zylinder: Teil[];
  private readonly zustand = new Map<string, GasZustand>();
  private readonly tempo = new Map<string, number>();

  constructor(aufbau: Aufbau) {
    this.zylinder = aufbau.teile.filter(t => t.art === "gaszylinder");
    for (const t of this.zylinder) {
      const A = flaecheVon(t);
      const h0 = Math.min(Math.max(t.werte.hoehe ?? 0.1, RAND), (t.werte.laenge ?? 0.2) - RAND);
      const p0 = LUFTDRUCK + ((t.werte.last ?? 0) + KOLBEN) * G / A;
      this.zustand.set(t.id, {
        h: h0, druck: p0, volumen: A * h0, temperatur: UMGEBUNG_K,
        n: (p0 * A * h0) / (R_GAS * UMGEBUNG_K), arbeit: 0, start: h0, druck0: p0, flaeche: A,
      });
      this.tempo.set(t.id, 0);
    }
  }

  get leer(): boolean { return this.zylinder.length === 0; }

  /** Ein Takt. `temperatur` ist die Teiltemperatur in K, `wert` ein Bedienwert (die Last). */
  rechne(dt: number, temperatur: (id: string) => number, wert: (id: string, k: string) => number | undefined): void {
    for (const t of this.zylinder) {
      const z = this.zustand.get(t.id)!;
      const A = z.flaeche;
      const laenge = t.werte.laenge ?? 0.2;
      const M = KOLBEN + Math.max(0, wert(t.id, "last") ?? t.werte.last ?? 0);
      const T = temperatur(t.id);
      const d = dt / UNTERSCHRITTE;
      let v = this.tempo.get(t.id) ?? 0;
      for (let i = 0; i < UNTERSCHRITTE; i++) {
        const p = (z.n * R_GAS * T) / (A * z.h);
        const k = (p * A) / z.h;
        const c = 2 * ZETA * Math.sqrt(k * M);
        v += (((p - LUFTDRUCK) * A - M * G - c * v) / M) * d;
        const hNeu = z.h + v * d;
        const h = Math.min(Math.max(hNeu, RAND), laenge - RAND);
        if (h !== hNeu) v = 0;
        z.arbeit += p * A * (h - z.h);
        z.h = h;
      }
      this.tempo.set(t.id, v);
      z.temperatur = T;
      z.volumen = A * z.h;
      z.druck = (z.n * R_GAS * T) / z.volumen;
    }
  }

  gas(id: string): GasZustand | undefined { return this.zustand.get(id); }
}

/** Die Masse des Kolbens in kg — die Last kommt obendrauf. */
export const KOLBEN = 0.05;
