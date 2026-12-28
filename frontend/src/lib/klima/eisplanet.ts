/**
 * Eis und Licht: Energiebilanz für 36 Breitengürtel nach Budyko und Sellers (North 1975).
 *
 *   C · dT/dt = Sonne(φ) · (1 − Albedo) − (A + B·T) + Wärmetransport
 *
 * Unter −9 °C im Jahresmittel liegt Eis, das mehr Licht zurückwirft. Daraus folgt von selbst, was das Blatt zeigen soll:
 * Zu denselben Reglern gehören zwei stabile Zustände, und der Rückweg ist ein anderer als der Hinweg.
 */
export const GUERTEL = 36;
const N = GUERTEL;
/** Mitte jedes Gürtels als x = sin(Breite); gleiche Fläche je Gürtel */
export const X = Array.from({ length: N }, (_, i) => -1 + (2 * i + 1) / N);
export const BREITE = X.map(x => (Math.asin(x) * 180) / Math.PI);
const P2 = (x: number) => (3 * x * x - 1) / 2;
/** Verteilung der Sonnenstrahlung über die Breiten im Jahresmittel */
const S = X.map(x => 1 - 0.482 * P2(x));

export const EIS_AB = -9;
const ALBEDO_EIS = 0.6, ALBEDO_FREI = 0.3;
/** Wärmestrahlung ins All: A + B·T, bei CO₂ = 280 ppm */
const A = 211, B = 1.9;
/** Transport zwischen den Breiten */
const D = 0.55;
/** Zusätzlich zurückgehaltene Wärme (W/m²): 3,9 je Verdopplung, bei sehr viel CO₂ mehr (Byrne und Goldblatt 2014) */
export const co2Antrieb = (ppm: number) => { const l = Math.log(ppm / 280); return 5.32 * l + (l > 0 ? 0.39 * l * l : 0); };

export type Steuer = { /** % von heute */ sonne: number; /** ppm */ co2: number; /** W/m², z. B. Staub nach einem Einschlag (negativ) */ extra?: number };
export const START_STEUER: Steuer = { sonne: 100, co2: 280 };

export const eisAnteilBei = (t: number) => 1 / (1 + Math.exp((t - EIS_AB) / 2.2));
/** Eisbedeckung der Erde in % */
export const eisbedeckung = (t: readonly number[]) => (t.reduce((s, v) => s + eisAnteilBei(v), 0) / N) * 100;
export const mittel = (t: readonly number[]) => t.reduce((s, v) => s + v, 0) / N;

const TRAEG = 10; // W·Jahr/(m²·K)
/** Zeitschritt in Jahren. Ausstrahlung und Transport stecken implizit in der Gleichung (Thomas-Verfahren), sonst schwingt es an den Polen. */
export function schritt(t: readonly number[], s: Steuer, jahre: number): number[] {
  const n = Math.max(1, Math.ceil(jahre)), k = jahre / n / TRAEG, dx = 2 / N;
  const f = 340 * (s.sonne / 100), a = A - co2Antrieb(s.co2) - (s.extra ?? 0);
  const jetzt = [...t], c = new Array<number>(N), d = new Array<number>(N);
  for (let r = 0; r < n; r++) {
    for (let i = 0; i < N; i++) {
      const eis = eisAnteilBei(jetzt[i]);
      const alb = (ALBEDO_FREI + 0.08 * P2(X[i])) * (1 - eis) + ALBEDO_EIS * eis;
      const auf = i < N - 1 ? (k * D * (1 - (X[i] + dx / 2) ** 2)) / (dx * dx) : 0;
      const ab = i > 0 ? (k * D * (1 - (X[i] - dx / 2) ** 2)) / (dx * dx) : 0;
      const m = 1 + k * B + auf + ab + (i > 0 ? ab * c[i - 1] : 0);
      c[i] = -auf / m;
      d[i] = (jetzt[i] + k * (f * S[i] * (1 - alb) - a) + (i > 0 ? ab * d[i - 1] : 0)) / m;
    }
    jetzt[N - 1] = d[N - 1];
    for (let i = N - 2; i >= 0; i--) jetzt[i] = d[i] - c[i] * jetzt[i + 1];
  }
  return jetzt;
}
/** Bis zur Ruhe rechnen (höchstens `jahre`) */
export function ruhe(t: readonly number[], s: Steuer, jahre = 600): number[] {
  let jetzt = [...t];
  for (let j = 0; j < jahre; j += 5) {
    const neu = schritt(jetzt, s, 5);
    if (Math.max(...neu.map((v, i) => Math.abs(v - jetzt[i]))) < 0.002) return neu;
    jetzt = neu;
  }
  return jetzt;
}
export const WARM = X.map(x => 14 - 30 * P2(x) * 0.95);
export const VEREIST = X.map(x => -45 - 12 * P2(x));

export type Zustand = "eisfrei" | "polkappen" | "schneeball";
export function zustand(t: readonly number[]): Zustand {
  const e = eisbedeckung(t);
  return e > 95 ? "schneeball" : e < 1.5 ? "eisfrei" : "polkappen";
}
/** Beide Äste der Schleife über der Sonnenstärke oder dem CO₂: einmal hinunter, einmal hinauf */
export function schleife(werte: readonly number[], art: "sonne" | "co2", fest: Steuer): { wert: number; hin: number; zurueck: number }[] {
  const mit = (w: number): Steuer => ({ ...fest, [art]: w });
  let t = ruhe(WARM, mit(werte[werte.length - 1]));
  const hin = [...werte].reverse().map(w => mittel(t = ruhe(t, mit(w)))).reverse();
  t = ruhe(VEREIST, mit(werte[0]));
  const zurueck = werte.map(w => mittel(t = ruhe(t, mit(w))));
  return werte.map((wert, i) => ({ wert, hin: hin[i], zurueck: zurueck[i] }));
}
