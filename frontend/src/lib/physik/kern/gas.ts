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
import { teilMasse } from "./teile";

/**
 * Sättigungsdampfdruck von Wasser in Pa nach Antoine (Tc in °C).
 *
 * Zwei Parametersätze, weil einer allein nicht den ganzen Bereich trägt:
 * 1 bis 100 °C und 99 bis 374 °C. Bei 100 °C kommt 760 mmHg heraus.
 */
export function saettigungsdruck(tc: number): number {
  const mmHg = tc < 99
    ? 10 ** (8.07131 - 1730.63 / (233.426 + tc))
    : 10 ** (8.14019 - 1810.94 / (244.485 + tc));
  return mmHg * 133.322368;
}

/** Siedetemperatur in K bei dem Druck p in Pa — die Umkehrung von `saettigungsdruck`. */
export function siedetemperatur(p: number): number {
  let lo = 273.2, hi = 647;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (saettigungsdruck(m - 273.15) < p) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/** Molare Verdampfungswärme in J/mol bei der Temperatur T in K (2501 kJ/kg bei 0 °C, minus 2,37 kJ/(kg·K)). */
export function verdampfungswaerme(t: number): number {
  return (2.501e6 - 2369 * (t - 273.15)) * 0.018015;
}

const M_WASSER = 0.018015;
const C_WASSER = 4182 * M_WASSER; // J/(mol·K)
const C_GAS = 30; // J/(mol·K), Luft und Dampf zusammen — klein gegen den Rest
/** Dämmung des Kessels: Verlust in W je Kelvin über der Umgebung. */
const VERLUST = 0.2;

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
  /** Nur beim Dampfzylinder: Zustand von Wasser und Dampf. */
  dampf?: {
    /** Mol Wasser insgesamt, flüssig und gasförmig. */
    nWasser: number;
    /** Mol Wasserdampf. */
    nDampf: number;
    /** Mol Luft. */
    nLuft: number;
    /** Partialdruck des Dampfes in Pa. */
    pDampf: number;
    /** Zugeführte Wärme seit Beginn in J. */
    waerme: number;
    /** Leistung, mit der gerade verdampft wird (negativ beim Kondensieren), in W. */
    verdampfung: number;
    /** Wärmekapazität ohne Wasser in J/K. */
    huelle: number;
  };
}

const flaecheVon = (t: Teil) => Math.PI * ((t.werte.durchmesser ?? 0.06) / 2) ** 2;

export class Gas {
  private readonly zylinder: Teil[];
  private readonly zustand = new Map<string, GasZustand>();
  private readonly tempo = new Map<string, number>();

  constructor(aufbau: Aufbau) {
    this.zylinder = aufbau.teile.filter(t => t.art === "gaszylinder" || t.art === "dampfzylinder");
    for (const t of this.zylinder) {
      const A = flaecheVon(t);
      // Im Dampfzylinder ist die Luft vorher ausgetrieben: der Kolben liegt auf dem Wasser.
      const h0 = t.art === "dampfzylinder" ? RAND : Math.min(Math.max(t.werte.hoehe ?? 0.1, RAND), (t.werte.laenge ?? 0.2) - RAND);
      const p0 = LUFTDRUCK + ((t.werte.last ?? 0) + KOLBEN) * G / A;
      const z: GasZustand = {
        h: h0, druck: p0, volumen: A * h0, temperatur: UMGEBUNG_K,
        n: (p0 * A * h0) / (R_GAS * UMGEBUNG_K), arbeit: 0, start: h0, druck0: p0, flaeche: A,
      };
      if (t.art === "dampfzylinder") {
        // Im Gleichgewicht mit dem Wasser: der Dampf steht auf seinem Sättigungsdruck. Luft gibt es keine.
        const pD = saettigungsdruck(UMGEBUNG_K - 273.15);
        const V = A * h0, RT = R_GAS * UMGEBUNG_K;
        const nWasser = Math.max(1e-6, (t.werte.wasser ?? 0.001) / M_WASSER);
        const nDampf = Math.min(nWasser, pD * V / RT);
        z.dampf = {
          nWasser, nDampf, nLuft: 0, pDampf: pD,
          waerme: 0, verdampfung: 0, huelle: teilMasse(t) * 900,
        };
        z.n = nDampf;
        z.druck = pD;
        z.volumen = V;
      }
      this.zustand.set(t.id, z);
      this.tempo.set(t.id, 0);
    }
  }

  get leer(): boolean { return this.zylinder.length === 0; }

  /**
   * Ein Takt. `temperatur` ist die Teiltemperatur in K, `wert` ein Bedienwert (die Last).
   * `zufuhr` ist die Heizleistung in W — nur der Dampfzylinder braucht sie, denn er rechnet
   * seine Temperatur selbst: im Wärmenetz gäbe es keine Verdampfungswärme.
   */
  rechne(
    dt: number, temperatur: (id: string) => number, wert: (id: string, k: string) => number | undefined,
    zufuhr: (id: string) => number = () => 0,
  ): void {
    for (const t of this.zylinder) {
      const z = this.zustand.get(t.id)!;
      const A = z.flaeche;
      const laenge = t.werte.laenge ?? 0.2;
      const M = KOLBEN + Math.max(0, wert(t.id, "last") ?? t.werte.last ?? 0);
      const d = dt / UNTERSCHRITTE;
      let v = this.tempo.get(t.id) ?? 0;
      const dm = z.dampf;
      let T = dm ? z.temperatur : temperatur(t.id);
      let verdampft = 0;
      for (let i = 0; i < UNTERSCHRITTE; i++) {
        const nGas = dm ? dm.nLuft + dm.nDampf : z.n;
        const p = (nGas * R_GAS * T) / (A * z.h);
        const k = (p * A) / z.h;
        const c = 2 * ZETA * Math.sqrt(k * M);
        v += (((p - LUFTDRUCK) * A - M * G - c * v) / M) * d;
        const hNeu = z.h + v * d;
        const h = Math.min(Math.max(hNeu, RAND), laenge - RAND);
        if (h !== hNeu) v = 0;
        z.arbeit += p * A * (h - z.h);
        z.h = h;
        if (dm) {
          // Wärme in diesem Unterschritt: Heizung minus Verlust an die Umgebung.
          const q = (zufuhr(t.id) - VERLUST * (T - UMGEBUNG_K)) * d;
          if (zufuhr(t.id) > 0) dm.waerme += zufuhr(t.id) * d;
          const V = A * h, nFl = () => dm.nWasser - dm.nDampf;
          // Wie viel Dampf bei der Temperatur Tx im Gleichgewicht mit dem Wasser im Raum V steht.
          const nGleich = (Tx: number) => Math.min(dm.nWasser, saettigungsdruck(Tx - 273.15) * V / (R_GAS * Tx));
          const kapazitaet = dm.huelle + nFl() * C_WASSER + (dm.nLuft + dm.nDampf) * C_GAS;
          // Energiebilanz: q = C·ΔT + L·Δn. Die linke Seite steigt mit Tx, also genügt Halbieren.
          const f = (Tx: number) => kapazitaet * (Tx - T) + verdampfungswaerme(Tx) * (nGleich(Tx) - dm.nDampf) - q;
          let lo = T - 30, hi = T + 30;
          for (let it = 0; it < 40; it++) {
            const m = (lo + hi) / 2;
            if (f(m) < 0) lo = m; else hi = m;
          }
          const Tn = (lo + hi) / 2;
          const nNeu = nGleich(Tn);
          verdampft += verdampfungswaerme(Tn) * (nNeu - dm.nDampf);
          dm.nDampf = nNeu;
          T = Tn;
        }
      }
      this.tempo.set(t.id, v);
      z.temperatur = T;
      z.volumen = A * z.h;
      if (dm) {
        z.n = dm.nLuft + dm.nDampf;
        dm.pDampf = dm.nDampf * R_GAS * T / z.volumen;
        dm.verdampfung = verdampft / dt;
      }
      z.druck = (z.n * R_GAS * T) / z.volumen;
    }
  }

  gas(id: string): GasZustand | undefined { return this.zustand.get(id); }
}

/** Die Masse des Kolbens in kg — die Last kommt obendrauf. */
export const KOLBEN = 0.05;
