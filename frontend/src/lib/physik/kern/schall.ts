/**
 * Schall: Tonquellen, Pegel, Resonanz.
 *
 * Schall ist hier das, was ein Körper an Leistung in die Luft abgibt, und jede
 * Quelle strahlt als **Punktquelle** nach allen Seiten:
 *
 *     I = P / (4π r²)          Intensität in W/m²
 *     L = 10 · lg(I / I₀)      Schallpegel in dB, I₀ = 10⁻¹² W/m² (Hörschwelle)
 *
 * Wer die Leistung liefert:
 *
 * - **Glocke und Stimmgabel** schwingen nach einem Schlag aus, solange ihre
 *   Schwingungsenergie E reicht. Sie strahlen P = E/τ und verlieren dabei genau
 *   so viel — der Ton klingt exponentiell ab, und es geht keine Energie verloren.
 *   Vom Stoß wird nur ein kleiner Teil zur Schwingung, der Rest ist Wärme.
 * - **Der Lautsprecher** wandelt einen Teil seiner elektrischen Leistung in Schall.
 *
 * **Resonanz:** eine Stimmgabel nimmt aus dem Schall um sie herum Leistung auf,
 * P_auf = I · A · g(f), mit der Aufnahmefläche A = λ²/4π (das Größte, was ein
 * Resonator aus einer Welle fischen kann) und der Resonanzkurve
 *
 *     g(f) = 1 / (1 + (2Q · (f − f₀)/f₀)²).
 *
 * Trifft der Ton ihre Eigenfrequenz, wächst ihre Energie, bis Aufnahme und
 * Abstrahlung sich die Waage halten — und sie klingt selbst. Ist er auch nur
 * ein paar Prozent daneben, passiert fast nichts.
 *
 * Die Laufzeit des Schalls (r/c) ist zu kurz, um im Aufbau eine Rolle zu spielen;
 * sie steht in der Rechnung des Mikrofons, wird aber nicht abgewartet.
 */
import type { Punkt } from "../typen";
import type { Aufbau, Teil } from "./modell";

export const SCHALLGESCHWINDIGKEIT = 343;
export const HOERSCHWELLE = 1e-12;
/** Kleinster Abstand, damit eine Quelle am Mikrofon nicht unendlich laut wird. */
const MIN_ABSTAND = 0.05;
/** Güte der Stimmgabel: je größer, desto schmaler die Resonanz. */
export const GUETE = 40;
/** Wie lange Glocke und Gabel ausklingen (Energie fällt auf 1/e), in Sekunden. */
const ABKLINGZEIT = { glocke: 2.5, stimmgabel: 4 } as const;
/** Der Anteil der Stoßenergie, der als Schwingung bleibt. */
const ANREGUNG = { glocke: 0.02, stimmgabel: 0.01 } as const;

export const strahlt = (art: string) => art === "glocke" || art === "stimmgabel" || art === "lautsprecher";
export const istSchallteil = (art: string) => strahlt(art) || art === "mikrofon";

/** Der Pegel in dB für eine Intensität. */
export const pegel = (intensitaet: number): number =>
  intensitaet <= 0 ? 0 : Math.max(0, 10 * Math.log10(intensitaet / HOERSCHWELLE));

/** Die Intensität einer Punktquelle im Abstand r. */
export const intensitaetImAbstand = (leistung: number, r: number): number =>
  leistung / (4 * Math.PI * Math.max(r, MIN_ABSTAND) ** 2);

/** Die Resonanzkurve einer Stimmgabel. */
export const resonanz = (f: number, f0: number): number => 1 / (1 + (2 * GUETE * (f - f0) / f0) ** 2);

/** Die Aufnahmefläche eines Resonators bei Frequenz f: A = λ²/4π. */
export const aufnahmeflaeche = (f: number): number => (SCHALLGESCHWINDIGKEIT / f) ** 2 / (4 * Math.PI);

export interface Hoerer {
  /** Pegel in dB. */
  pegel: number;
  /** Gesamtintensität in W/m². */
  intensitaet: number;
  /** Die lauteste Quelle: ihre Kennung, ihre Frequenz in Hz und ihr Abstand in m. */
  lauteste?: { id: string; frequenz: number; abstand: number };
}

export class Schall {
  private readonly teile: Teil[];
  private readonly strahler: Teil[];
  private readonly gabeln: Teil[];
  private readonly mikrofone: Teil[];
  /** Schwingungsenergie je Glocke und Gabel in J. */
  private readonly energie = new Map<string, number>();
  /** Wodurch eine Gabel zuletzt angeregt wurde. */
  private readonly angeregt = new Map<string, "stoss" | "resonanz">();
  private readonly leistungen = new Map<string, number>();
  private readonly hoerer = new Map<string, Hoerer>();

  constructor(aufbau: Aufbau) {
    this.teile = aufbau.teile.filter(t => istSchallteil(t.art));
    this.strahler = this.teile.filter(t => strahlt(t.art));
    this.gabeln = this.teile.filter(t => t.art === "stimmgabel");
    this.mikrofone = this.teile.filter(t => t.art === "mikrofon");
    for (const t of this.teile) if (t.art === "glocke" || t.art === "stimmgabel") this.energie.set(t.id, 0);
  }

  get leer(): boolean { return this.teile.length === 0; }

  /** Ein Schlag auf Glocke oder Gabel: der kleine Anteil der Stoßenergie, der als Schwingung bleibt. */
  anrege(id: string, stossenergie: number): void {
    const t = this.teile.find(x => x.id === id);
    if (!t || (t.art !== "glocke" && t.art !== "stimmgabel")) return;
    this.energie.set(id, Math.min(5, (this.energie.get(id) ?? 0) + stossenergie * ANREGUNG[t.art]));
    if (t.art === "stimmgabel") this.angeregt.set(id, "stoss");
  }

  private frequenz(t: Teil): number {
    return Math.max(1, t.werte.frequenz ?? (t.art === "stimmgabel" ? 440 : 880));
  }

  /** Ein Takt: Leistungen der Quellen, Aufnahme der Gabeln, Pegel an den Mikrofonen. `elektrisch` liefert Watt. */
  rechne(dt: number, lage: (id: string) => Punkt, elektrisch: (id: string) => number, wert: (id: string, k: string) => number | undefined): void {
    const f = (t: Teil) => Math.max(1, wert(t.id, "frequenz") ?? this.frequenz(t));
    const quellen = (): { t: Teil; p: number }[] => this.strahler.map(t => ({
      t,
      p: t.art === "lautsprecher"
        ? elektrisch(t.id) * Math.min(1, Math.max(0, wert(t.id, "wirkungsgrad") ?? t.werte.wirkungsgrad ?? 0.005))
        : (this.energie.get(t.id) ?? 0) / ABKLINGZEIT[t.art as "glocke" | "stimmgabel"],
    }));

    // Die Gabeln nehmen auf, was zu ihnen passt, und klingen ab.
    const jetzt = quellen();
    for (const g of this.gabeln) {
      const pos = lage(g.id), f0 = f(g);
      let aufnahme = 0;
      for (const q of jetzt) {
        if (q.t.id === g.id || q.p <= 0) continue;
        const p = lage(q.t.id);
        const i = intensitaetImAbstand(q.p, Math.hypot(pos.x - p.x, pos.y - p.y));
        aufnahme += i * aufnahmeflaeche(f0) * resonanz(f(q.t), f0);
      }
      const e = this.energie.get(g.id) ?? 0;
      const neu = Math.max(0, e + (aufnahme - e / ABKLINGZEIT.stimmgabel) * dt);
      this.energie.set(g.id, neu);
      if (aufnahme > 1e-6 && this.angeregt.get(g.id) !== "stoss") this.angeregt.set(g.id, "resonanz");
    }

    // Die Glocke klingt nur ab.
    for (const t of this.strahler) {
      if (t.art !== "glocke") continue;
      const e = this.energie.get(t.id) ?? 0;
      this.energie.set(t.id, Math.max(0, e - (e / ABKLINGZEIT.glocke) * dt));
    }

    const jetzt2 = quellen();
    this.leistungen.clear();
    for (const q of jetzt2) this.leistungen.set(q.t.id, q.p);

    for (const m of this.mikrofone) {
      const pos = lage(m.id);
      let summe = 0;
      let lauteste: Hoerer["lauteste"];
      let max = 0;
      for (const q of jetzt2) {
        if (q.p <= 0) continue;
        const p = lage(q.t.id);
        const r = Math.hypot(pos.x - p.x, pos.y - p.y);
        const i = intensitaetImAbstand(q.p, r);
        summe += i;
        if (i > max) { max = i; lauteste = { id: q.t.id, frequenz: f(q.t), abstand: r }; }
      }
      this.hoerer.set(m.id, { pegel: pegel(summe), intensitaet: summe, lauteste });
    }
  }

  /** Die Schallleistung, die ein Teil gerade abgibt, in Watt. */
  leistung(id: string): number { return this.leistungen.get(id) ?? 0; }
  /** Die Schwingungsenergie einer Glocke oder Gabel in Joule. */
  schwingung(id: string): number { return this.energie.get(id) ?? 0; }
  /** Was ein Mikrofon hört. */
  hoert(id: string): Hoerer | undefined { return this.hoerer.get(id); }
  /** Wodurch eine Gabel angeregt wurde. */
  anregung(id: string): "stoss" | "resonanz" | undefined { return this.angeregt.get(id); }
}
