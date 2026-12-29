/**
 * Zwei Gitter im Vergleich: Metall (positive Rümpfe in einem Elektronengas)
 * und Kochsalz (Ionen, immer abwechselnd).
 *
 *  - Schieben: Jede Schicht rastet in den Mulden der Schicht darunter ein
 *    (Kraft ~ sin 2πs). Im Metall rutscht sie bei zu viel Kraft eine Mulde
 *    weiter, und alles sieht aus wie vorher. Im Salz geraten auf dem Weg zum
 *    nächsten Platz gleiche Ladungen übereinander: Der Kristall spaltet sich.
 *  - Fremdatome anderer Größe beulen die Schichten aus, das Rutschen braucht
 *    mehr Kraft (Mischkristallhärtung, Ansatz ~ δ·√c).
 *  - Strom: Elektronen stoßen an schwingenden Rümpfen und an Fremdatomen
 *    (Drude; der Widerstand beider Ursachen addiert sich, Matthiessen).
 *
 * Länge 1 = Abstand zweier Nachbarn in der Schicht.
 */
import type { Zufall } from "./teilchen";

export const SPALTEN = 9, SCHICHTEN = 5;
export type MetallId = "cu" | "messing" | "bronze" | "fe" | "stahl";
export type Metall = {
  id: MetallId; name: string; symbol: string; farbe: string;
  /** spezifischer Widerstand des reinen Metalls bei 20 °C (nΩ·m) */
  rho: number;
  fremd?: { symbol: string; name: string; farbe: string; radius: number; zwischen: boolean; max: number; start: number; delta: number; rho: number };
  text: string;
};
export const METALLE: Metall[] = [
  { id: "cu", name: "Kupfer", symbol: "Cu", farbe: "#c9804f", rho: 17, text: "Lauter gleich große Atome: Die Schichten gleiten leicht. Kupfer lässt sich zu Draht ziehen und zu Blech walzen." },
  { id: "messing", name: "Messing", symbol: "Cu", farbe: "#c9804f", rho: 17,
    fremd: { symbol: "Zn", name: "Zink", farbe: "#8f9fb8", radius: 1.05, zwischen: false, max: 30, start: 20, delta: 0.047, rho: 214 },
    text: "Zink ist nur etwa 5 % größer als Kupfer. Messing ist härter als Kupfer, lässt sich aber noch gut biegen: Türklinken, Trompeten." },
  { id: "bronze", name: "Bronze", symbol: "Cu", farbe: "#c9804f", rho: 17,
    fremd: { symbol: "Sn", name: "Zinn", farbe: "#d5dbe6", radius: 1.18, zwischen: false, max: 12, start: 8, delta: 0.18, rho: 1040 },
    text: "Zinnatome sind fast ein Fünftel größer. Schon wenige beulen die Schichten aus. Darum löste Bronze das weiche Kupfer bei Werkzeugen ab." },
  { id: "fe", name: "Eisen", symbol: "Fe", farbe: "#8d8f9c", rho: 97, text: "Reines Eisen ist überraschend weich. Hart wird es erst mit etwas Kohlenstoff." },
  { id: "stahl", name: "Stahl", symbol: "Fe", farbe: "#8d8f9c", rho: 97,
    fremd: { symbol: "C", name: "Kohlenstoff", farbe: "#2b2e38", radius: 0.5, zwischen: true, max: 6, start: 4, delta: 0.35, rho: 1200 },
    text: "Kohlenstoffatome sind klein und zwängen sich in die Lücken zwischen den Eisenatomen. Dort sperren sie die Schichten: aus weichem Eisen wird harter Stahl." },
];
export const metall = (id: MetallId): Metall => METALLE.find(m => m.id === id)!;

/** Kraft bis zum Rutschen, reines Metall = 1. `c` ist der Anteil der Fremdatome (0 … 1). */
export const gleitkraft = (m: Metall, c: number): number => 1 + (m.fremd ? 21 * m.fremd.delta * Math.sqrt(c) : 0);

/** Leitfähigkeit im Verhältnis zu Kupfer bei 20 °C. T in °C. */
export function leitfaehig(m: Metall, c: number, T: number): number {
  const waerme = m.rho * Math.max(0.05, (T + 273.15) / 293.15);
  return 17 / (waerme + (m.fremd ? m.fremd.rho * c * (1 - c) : 0));
}

export type Platz = { spalte: number; schicht: number; dx: number; dy: number };
/** Feste, gut verteilte Reihenfolge, in der Fremdatome Plätze bekommen. */
const RANG = (() => {
  const l: { s: number; r: number; w: number }[] = [];
  for (let r = 0; r < SCHICHTEN; r++) for (let s = 0; s < SPALTEN; s++) l.push({ s, r, w: (s * 0.6180339887 + r * 0.7548776662 + 0.13) % 1 });
  return l.sort((a, b) => a.w - b.w);
})();
export function fremdPlaetze(m: Metall, c: number): Platz[] {
  if (!m.fremd) return [];
  const n = Math.round(c * SPALTEN * SCHICHTEN), zw = m.fremd.zwischen;
  return RANG.filter(p => !zw || (p.r < SCHICHTEN - 1 && p.s < SPALTEN - 1)).slice(0, n).map(p => ({ spalte: p.s, schicht: p.r, dx: zw ? 0.5 : 0, dy: zw ? 0.29 : 0 }));
}

export type Probe = {
  art: "metall" | "salz";
  /** Verschiebung jeder Schicht; Schicht 0 liegt unten und ist festgeklemmt. */
  x: number[];
  /** Wohin die oberste Schicht gezogen wird; null = losgelassen */
  zug: number | null;
  /** Im Salz: nach welcher Schicht der Kristall gespalten ist, und wie weit der Spalt offen ist */
  riss: number | null; spalt: number;
  /** Wie oft eine Schicht um einen Platz weitergerutscht ist */
  gerutscht: number;
  /** Größte Kraft seit dem Neustart (reines Metall = 1) */
  spitze: number;
};
export const neueProbe = (art: Probe["art"]): Probe => ({ art, x: Array(SCHICHTEN).fill(0), zug: null, riss: null, spalt: 0, gerutscht: 0, spitze: 0 });

/** Zugfeder: so steif, dass schon ein halber Platz Dehnung ein weiches Metall rutschen lässt. */
const FEDER = 2.4, BEWEGLICH = 9;
const ruhe = (s: number) => Math.round(s);

/** Um wie viele Plätze die oberste Schicht wirklich eingerastet ist; bloße Dehnung zählt nicht. */
export const eingerastet = (p: Probe): number => p.x.reduce((s, x, i) => (i ? s + ruhe(x - p.x[i - 1]) : 0), 0);

/** Kraft, mit der gerade gezogen wird (reines Metall rutscht bei 1). */
export const zugkraft = (p: Probe): number => (p.zug === null || p.riss !== null ? 0 : FEDER * (p.zug - p.x[SCHICHTEN - 1]));

export function schrittProbe(p: Probe, dt: number, tau = 1): void {
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
  for (let k = 0; k < n; k++) {
    if (p.riss !== null) {
      p.spalt += (0.75 - p.spalt) * Math.min(1, 5 * h);
      // Das lose Stück folgt der Hand
      // Losgelassen bleibt es dort liegen, wo gleiche Ladungen übereinander stehen: so ist der Grund zu sehen.
      if (p.zug === null) { const s = p.x[p.riss + 1] - p.x[p.riss], d = (Math.sign(s) - s) * Math.min(1, 4 * h); for (let i = p.riss + 1; i < SCHICHTEN; i++) p.x[i] += d; }
      if (p.zug !== null) { const d = (p.zug - p.x[SCHICHTEN - 1]) * Math.min(1, 6 * h); for (let i = p.riss + 1; i < SCHICHTEN; i++) p.x[i] += d; }
      continue;
    }
    const vorher = p.x.map((x, i) => (i ? ruhe(x - p.x[i - 1]) : 0));
    const f = p.x.map(() => 0);
    for (let i = 0; i < SCHICHTEN - 1; i++) {
      // Nicht jede Schicht hält genau gleich fest: es rutscht erst eine, dann die nächste.
      const t = tau * (1 - 0.05 * [1, 3, 0, 2][i % 4]), s = p.x[i + 1] - p.x[i], r = -t * Math.sin(2 * Math.PI * s);
      f[i + 1] += r; f[i] -= r;
    }
    const zug = zugkraft(p);
    f[SCHICHTEN - 1] += zug;
    p.spitze = Math.max(p.spitze, Math.abs(zug));
    for (let i = 1; i < SCHICHTEN; i++) p.x[i] += f[i] * BEWEGLICH * h;
    for (let i = 1; i < SCHICHTEN; i++) {
      const s = p.x[i] - p.x[i - 1];
      if (p.art === "salz" && Math.abs(s) > 0.5) { p.riss = i - 1; break; }
      if (p.art === "metall" && ruhe(s) !== vorher[i]) p.gerutscht++;
    }
  }
}

/** Mitte eines Gitterplatzes: x nach rechts, y nach oben, Ursprung unten links. */
export function platz(p: Probe, spalte: number, schicht: number): { x: number; y: number } {
  const hoehe = p.art === "metall" ? 0.866 : 1, versetzt = p.art === "metall" ? (schicht % 2) * 0.5 : 0;
  let y = 0;
  for (let i = 0; i < schicht; i++) {
    // Beim Rutschen steigt die Schicht über die Buckel der unteren.
    const s = p.x[i + 1] - p.x[i];
    y += hoehe + (p.riss === i ? p.spalt : (p.art === "metall" ? 0.134 : 0.06) * Math.sin(Math.PI * s) ** 2);
  }
  return { x: spalte + versetzt + p.x[schicht], y };
}
/** Vorzeichen des Ions im Salz */
export const ladung = (spalte: number, schicht: number): 1 | -1 => ((spalte + schicht) % 2 ? -1 : 1);

// ── Elektronen ──────────────────────────────────────────────────────────────

/** Ort in der Probe: u von links nach rechts (Plätze), v von unten nach oben (Schichten). */
export type Elektron = { u: number; v: number; vu: number; vv: number; spur: [number, number][] };
/** Eigene Geschwindigkeit im Bild (Plätze je s). Die Drift ist gegen sie stark übertrieben gezeichnet. */
export const TEMPO = 5;
export function neueElektronen(z: Zufall, n = SPALTEN * SCHICHTEN): Elektron[] {
  return Array.from({ length: n }, () => {
    const w = z() * 2 * Math.PI;
    return { u: z() * SPALTEN - 0.5, v: z() * SCHICHTEN - 0.5, vu: TEMPO * Math.cos(w), vv: TEMPO * Math.sin(w), spur: [] };
  });
}
/** Bewegt die Elektronen; gibt die Zahl zurück, die rechts herausgelaufen ist (netto). `spannung`: Pluspol rechts. */
export function schrittElektronen(l: Elektron[], dt: number, leit: number, spannung: boolean, z: Zufall): number {
  // Freie Flugzeit ~ Leitfähigkeit, begrenzt, damit es im Bild noch stößt.
  const tau = Math.max(0.03, Math.min(0.9, 0.42 * leit)), feld = spannung ? 6 : 0;
  let netto = 0;
  for (const e of l) {
    if (z() < dt / tau) { const w = z() * 2 * Math.PI; e.vu = TEMPO * Math.cos(w); e.vv = TEMPO * Math.sin(w); }
    e.vu += feld * dt;
    e.u += e.vu * dt; e.v += e.vv * dt;
    if (e.v < -0.5) { e.v = -1 - e.v; e.vv = Math.abs(e.vv); }
    if (e.v > SCHICHTEN - 0.5) { e.v = 2 * SCHICHTEN - 1 - e.v; e.vv = -Math.abs(e.vv); }
    if (spannung) {
      if (e.u > SPALTEN) { e.u -= SPALTEN + 0.5; netto++; e.spur = []; } else if (e.u < -0.5) { e.u += SPALTEN + 0.5; netto--; e.spur = []; }
    } else {
      if (e.u < -0.5) { e.u = -1 - e.u; e.vu = Math.abs(e.vu); }
      if (e.u > SPALTEN) { e.u = 2 * SPALTEN - e.u; e.vu = -Math.abs(e.vu); }
    }
    e.spur.push([e.u, e.v]);
    if (e.spur.length > 7) e.spur.shift();
  }
  return netto;
}
/** Wo ein Elektron zu zeichnen ist: Das Elektronengas folgt den verschobenen Schichten. */
export function elektronOrt(p: Probe, u: number, v: number): { x: number; y: number } {
  const w = Math.max(0, Math.min(SCHICHTEN - 1, v)), i = Math.min(SCHICHTEN - 2, Math.floor(w)), a = w - i;
  const unten = platz(p, 0, i), oben = platz(p, 0, i + 1);
  const vers = (k: number) => (k % 2) * 0.5; // der Versatz der Schichten zählt nur für die Rümpfe
  return { x: u + (unten.x - vers(i)) * (1 - a) + (oben.x - vers(i + 1)) * a, y: unten.y * (1 - a) + oben.y * a + (v - w) * 0.866 };
}
/** Helligkeit der Lampe 0 … 1: Wurzel, damit auch ein schlechterer Leiter noch zu sehen ist. */
export const lampe = (leit: number): number => Math.min(1, Math.sqrt(leit));
