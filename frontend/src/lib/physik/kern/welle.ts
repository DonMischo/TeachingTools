/**
 * Das Wellenseil: die eindimensionale Wellengleichung, Schritt für Schritt.
 *
 *     ∂²y/∂t² = c² · ∂²y/∂x² − γ · ∂y/∂t,      c = √(F / μ)
 *
 * F ist die Spannkraft des Seils, μ die Masse je Länge. Das Seil ist in Zellen
 * von einem Zentimeter geteilt; jede Zelle hängt an ihren Nachbarn wie an
 * Federn. Gerechnet wird mit dem Leapfrog-Verfahren, das für kleine
 * Auslenkungen genau die Welle des Schulbuchs liefert: sie läuft mit c, sie
 * wird am festen Ende mit Phasensprung π zurückgeworfen, am losen Ende ohne,
 * und wo zwei Wellen sich treffen, addieren sie sich.
 *
 * Nichts davon ist eingebaut. Stehende Wellen, Knoten und Resonanz bei
 * f = n·c/2L fallen aus den Randbedingungen heraus: Wer die Frequenz verstimmt,
 * sieht das Muster zerfallen.
 *
 * - **Erreger:** an jedem Ende kann ein Erreger sitzen, der das Seilende sinus-
 *   förmig auslenkt, y = a · sin(2π f t). Amplitude 0 heißt: dort ist ein Ende.
 * - **Enden:** fest (y = 0) oder lose (∂y/∂x = 0, ein Ring auf einer Stange).
 * - **Puls:** statt dauernd zu laufen, sendet der Erreger nur n Perioden.
 * - **Dämpfung:** γ = 0,3 / s — innere Reibung. Ohne sie wüchse die Amplitude
 *   bei Resonanz ohne Grenze, und das Seil risse.
 *
 * Gerechnet wird mit so vielen Unterschritten je Takt, dass die Welle eine
 * Zelle nie in einem Schritt überspringt (Courant-Zahl ≤ 0,9).
 */
import type { Aufbau, Teil } from "./modell";

const ZELLE = 0.01;
const MAX_ZELLEN = 400;
export const DAEMPFUNG = 0.3;
const COURANT = 0.9;

export interface Seil {
  /** Länge in m. */
  laenge: number;
  /** Wellengeschwindigkeit in m/s. */
  c: number;
  /** Auslenkung je Punkt, von links nach rechts, in m. */
  y: Float64Array;
  /** Hüllkurve: größte Auslenkung der letzten Perioden je Punkt, in m. */
  huelle: Float64Array;
  /** Wo es still bleibt (Knoten), als Anzahl getrennter Stellen im Inneren. */
  knoten: number;
  /** Zeit seit Beginn in s. */
  t: number;
}

interface Zustand extends Seil {
  alt: Float64Array;
  phase: [number, number];
  /** Wann der Erreger zuletzt angelaufen ist, je Seite, für Pulse. */
  gesendet: [number, number];
}

export class Wellen {
  private readonly seile: Teil[];
  private readonly zustand = new Map<string, Zustand>();

  constructor(aufbau: Aufbau) {
    this.seile = aufbau.teile.filter(t => t.art === "wellenseil");
    for (const t of this.seile) {
      const L = t.werte.laenge ?? 2;
      const n = Math.min(MAX_ZELLEN, Math.max(20, Math.round(L / ZELLE))) + 1;
      this.zustand.set(t.id, {
        laenge: L, c: 0, y: new Float64Array(n), alt: new Float64Array(n), huelle: new Float64Array(n),
        knoten: 0, t: 0, phase: [0, 0], gesendet: [0, 0],
      });
    }
  }

  get leer(): boolean { return this.seile.length === 0; }

  /** Wellengeschwindigkeit c = √(F/μ) aus den Werten des Teils. */
  static geschwindigkeit(spannung: number, belag: number): number {
    return Math.sqrt(Math.max(1e-9, spannung) / Math.max(1e-9, belag));
  }

  /** Ein Takt. `wert` liefert die Bedienwerte (Frequenz, Amplitude, Spannung). */
  rechne(dt: number, wert: (id: string, k: string) => number | undefined): void {
    for (const t of this.seile) {
      const z = this.zustand.get(t.id)!;
      const v = (k: string, vorgabe: number) => wert(t.id, k) ?? t.werte[k] ?? vorgabe;
      const F = v("spannung", 0.2), mu = v("belag", 0.05);
      const c = Wellen.geschwindigkeit(F, mu);
      z.c = c;
      const n = z.y.length;
      const dx = z.laenge / (n - 1);
      const unter = Math.max(1, Math.ceil((dt * c) / (COURANT * dx)));
      const h = dt / unter;
      const r2 = (c * h / dx) ** 2;
      const lose = v("ende", 0) > 0.5;
      const f = [v("frequenz", 1), v("frequenz2", 1)];
      const a = [v("amplitude", 0.03), v("amplitude2", 0)];
      const perioden = v("perioden", 0);
      const zerfall = Math.exp(-h / Math.max(0.5, 3 / Math.max(0.1, Math.min(f[0], f[1]))));
      for (let s = 0; s < unter; s++) {
        const neu = new Float64Array(n);
        for (let i = 1; i < n - 1; i++) {
          neu[i] = 2 * z.y[i] - z.alt[i] + r2 * (z.y[i + 1] - 2 * z.y[i] + z.y[i - 1]) - DAEMPFUNG * h * (z.y[i] - z.alt[i]);
        }
        // Ränder: ein Erreger lenkt das Ende aus; sonst ist es fest oder lose.
        for (const seite of [0, 1] as const) {
          const i = seite === 0 ? 0 : n - 1;
          const nachbar = seite === 0 ? 1 : n - 2;
          const sendet = a[seite] > 0 && (perioden <= 0 || z.gesendet[seite] < perioden / f[seite]);
          if (sendet) {
            z.phase[seite] += 2 * Math.PI * f[seite] * h;
            z.gesendet[seite] += h;
            neu[i] = a[seite] * Math.sin(z.phase[seite]);
          } else if (lose) {
            neu[i] = neu[nachbar];
          } else {
            neu[i] = 0;
          }
        }
        z.alt = z.y;
        z.y = neu;
        z.t += h;
        for (let i = 0; i < n; i++) z.huelle[i] = Math.max(Math.abs(z.y[i]), z.huelle[i] * zerfall);
      }
      z.knoten = zaehleKnoten(z.huelle);
    }
  }

  seil(id: string): Seil | undefined { return this.zustand.get(id); }

  /** Schwingungsenergie des Seils in J: Bewegung plus Spannung. */
  energie(id: string, spannung: number, belag: number, dt: number): number {
    const z = this.zustand.get(id);
    if (!z) return 0;
    const dx = z.laenge / (z.y.length - 1);
    let e = 0;
    for (let i = 1; i < z.y.length; i++) {
      const vy = (z.y[i] - z.alt[i]) / dt;
      const sy = (z.y[i] - z.y[i - 1]) / dx;
      e += (0.5 * belag * vy * vy + 0.5 * spannung * sy * sy) * dx;
    }
    return e;
  }
}

/**
 * Wie viele Knoten das Seil im Inneren hat: Stellen, an denen die Hüllkurve unter
 * ein Viertel des Maximums fällt, getrennt durch Bäuche. Die Seilenden zählen nicht —
 * dort liegt immer ein Knoten, wenn das Ende fest ist.
 */
export function zaehleKnoten(huelle: Float64Array): number {
  let max = 0;
  for (const h of huelle) max = Math.max(max, h);
  if (max < 0.005) return 0;
  const n = huelle.length;
  // Eine stille Strecke ist nur dann ein Knoten, wenn auf beiden Seiten ein Bauch liegt.
  // Was an ein Ende grenzt, ist das Ende selbst (fest, oder vom Erreger kaum bewegt).
  let knoten = 0, von = -1;
  for (let i = 0; i < n; i++) {
    const still = huelle[i] < 0.25 * max;
    if (still && von < 0) von = i;
    if (!still && von >= 0) { if (von > 0) knoten++; von = -1; }
  }
  return knoten;
}
