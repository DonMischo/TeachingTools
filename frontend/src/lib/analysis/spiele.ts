/** Regeln der drei Analysis-Spiele, ohne Zeichnung. */
import type { SpielInfo, Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";

export const SPIELE: SpielInfo[] = [
  { id: "pilot", icon: "✈️", titel: "Ableitungs-Pilot", ziel: 60, text: "Dein Steuerknüppel ist die Ableitung. Flieg durch alle Ringe, die auf dem Graphen von f liegen." },
  { id: "staudamm", icon: "🌊", titel: "Staudamm", ziel: 60, text: "Du siehst nur, wie schnell Wasser zufließt. Schließ das Tor, wenn genau die bestellte Menge dazugekommen ist." },
  { id: "paare", icon: "🃏", titel: "Paare", ziel: 40, text: "60 Sekunden: Welcher Graph ist die Ableitung?" },
];

/* ── Ableitungs-Pilot ──────────────────────────────────── */

export type Strecke = { id: 1 | 2 | 3; name: string; f: (x: number) => number; d: (x: number) => number; dd: (x: number) => number; ringe: number[]; stick: "f′" | "f″"; max: number };
export const LAENGE = 20;
/** Weltbreite je Sekunde */
export const TEMPO = 1.25;
const ringe = (n: number) => Array.from({ length: n }, (_, i) => 2.5 + (i * (LAENGE - 3.5)) / (n - 1));
const wellen = (t: [a: number, w: number, p: number][], c: number) => ({
  f: (x: number) => t.reduce((s, [a, w, p]) => s + a * Math.sin(w * x + p), c),
  d: (x: number) => t.reduce((s, [a, w, p]) => s + a * w * Math.cos(w * x + p), 0),
  dd: (x: number) => t.reduce((s, [a, w, p]) => s - a * w * w * Math.sin(w * x + p), 0),
});
export const STRECKEN: Strecke[] = [
  { id: 1, name: "Rundflug", ...wellen([[2, 0.32, 0]], 3.5), ringe: ringe(8), stick: "f′", max: 1.5 },
  { id: 2, name: "Alpen", ...wellen([[1.7, 0.45, 0.4], [0.6, 1.1, 1]], 3.4), ringe: ringe(10), stick: "f′", max: 2 },
  { id: 3, name: "Kunstflug", ...wellen([[1.9, 0.4, 0]], 3.5), ringe: ringe(8), stick: "f″", max: 0.8 },
];
export const RING_RADIUS = 0.55;
export type Flug = { x: number; y: number; m: number; getroffen: (boolean | null)[]; spur: [x: number, y: number, m: number][] };
export const starte = (s: Strecke): Flug => ({ x: 0, y: s.f(0), m: s.d(0), getroffen: s.ringe.map(() => null), spur: [[0, s.f(0), s.d(0)]] });

/** Ein Zeitschritt: Der Stick ist die Steigung (oder auf der dritten Strecke deren Änderung). */
export function fliege(s: Strecke, z: Flug, stick: number, dt: number): Flug {
  const dx = Math.min(TEMPO * dt, LAENGE - z.x), x = z.x + dx;
  const m = s.stick === "f′" ? stick : Math.max(-3, Math.min(3, z.m + stick * dx));
  // Mittelwert aus alter und neuer Steigung, sonst driftet auch ein perfekter Flug ab
  const y = Math.max(0.1, Math.min(6.9, z.y + (s.stick === "f′" ? m : (z.m + m) / 2) * dx));
  const getroffen = z.getroffen.map((g, i) => (g === null && s.ringe[i] <= x ? Math.abs(z.y + ((y - z.y) * (s.ringe[i] - z.x)) / (dx || 1) - s.f(s.ringe[i])) <= RING_RADIUS : g));
  return { x, y, m, getroffen, spur: [...z.spur, [x, y, m]] };
}
export const flugPunkte = (z: Flug) => Math.round((100 * z.getroffen.filter(Boolean).length) / z.getroffen.length);

/* ── Staudamm ──────────────────────────────────────────── */

export type Zufluss = { name: string; r: (t: number) => number; R: (t: number) => number; ziel: number; t: number; satz: string };
/** Fünf Runden: konstant, linear, Parabel, mit Abfluss, Welle. `t` ist ein richtiger Zeitpunkt. */
export function runden(w: Wuerfel): Zufluss[] {
  const c = w.ganz(2, 4), t1 = w.ganz(4, 7);
  const m = w.aus([0.5, 1]), t2 = w.ganz(4, 6);
  const t3 = w.ganz(5, 7);
  const n = w.ganz(3, 4), t4 = n + 2;
  const t5 = w.ganz(5, 8);
  const p = (x: number) => 4 - 0.16 * (x - 5) ** 2, P = (x: number) => 4 * x - (0.16 * (x - 5) ** 3) / 3 - (0.16 * 125) / 3;
  const s = (x: number) => 2 + 1.5 * Math.sin(x), S = (x: number) => 2 * x - 1.5 * Math.cos(x) + 1.5;
  const l = (x: number) => n - x, L = (x: number) => n * x - (x * x) / 2;
  return [
    { name: "Gleichmäßig", r: () => c, R: t => c * t, ziel: c * t1, t: t1, satz: "Ein Rechteck: Höhe mal Breite." },
    { name: "Es taut", r: t => m * t, R: t => (m * t * t) / 2, ziel: (m * t2 * t2) / 2, t: t2, satz: "Ein Dreieck: Es wächst quadratisch mit der Zeit." },
    { name: "Gewitter", r: p, R: P, ziel: Math.round(P(t3) * 10) / 10, t: t3, satz: "Unter der Parabel hilft Kästchenzählen." },
    // Erst Zufluss, dann Abfluss: Die Menge passt zweimal, auf dem Hin- und auf dem Rückweg
    { name: "Turbinen an", r: l, R: L, ziel: L(t4), t: t4, satz: "Unter der Achse fließt Wasser ab. Diese Fläche zählt negativ. Deshalb gab es zwei richtige Augenblicke." },
    { name: "Ebbe und Flut", r: s, R: S, ziel: Math.round(S(t5) * 10) / 10, t: t5, satz: "Berge und Täler gleichen sich um den Mittelwert 2 herum aus." },
  ];
}
/** 20 Punkte für genau getroffen, 0 ab 4 Einheiten daneben. */
export const dammPunkte = (ist: number, ziel: number) => Math.max(0, Math.round(20 * (1 - Math.abs(ist - ziel) / 4)));

/* ── Paare ─────────────────────────────────────────────── */

export type Kurvenpaar = { f: (x: number) => number; wahl: ((x: number) => number)[]; richtig: number; warum: string };
const norm = (g: (x: number) => number) => { let m = 0; for (let x = -3; x <= 3; x += 0.05) m = Math.max(m, Math.abs(g(x))); return m || 1; };
const abstand = (g: (x: number) => number, h: (x: number) => number) => { const a = norm(g), b = norm(h); let s = 0; for (let x = -3; x <= 3; x += 0.1) s += (g(x) / a - h(x) / b) ** 2; return s / 61; };

export function paar(w: Wuerfel): Kurvenpaar {
  const v = w.aus([1, -1]), a = w.aus([-1, -0.5, 0.5, 1]);
  const [f, d, dd, warum] = w.aus<[(x: number) => number, (x: number) => number, (x: number) => number, string]>([
    [x => v * 0.5 * (x - a) ** 2 - v, x => v * (x - a), () => v, "Eine Parabel hat als Ableitung eine Gerade. Beim Scheitel ist sie null."],
    [x => v * ((x - a) ** 3 / 4 - (x - a)), x => v * (0.75 * (x - a) ** 2 - 1), x => v * 1.5 * (x - a), "Zwei Extrema heißt: Die Ableitung hat zwei Nullstellen."],
    [x => v * 2 * Math.sin(1.2 * x), x => v * 2.4 * Math.cos(1.2 * x), x => -v * 2.88 * Math.sin(1.2 * x), "Aus Sinus wird Kosinus: Wo f am steilsten ist, hat f′ ein Extremum."],
    [x => v * 0.35 * Math.exp(0.7 * x), x => v * 0.245 * Math.exp(0.7 * x), x => v * 0.17 * Math.exp(0.7 * x), "Die e-Funktion behält beim Ableiten ihre Form."],
    [x => v * 2 * Math.exp((-x * x) / 1.6), x => -v * 2.5 * x * Math.exp((-x * x) / 1.6), x => v * Math.exp((-x * x) / 1.6) * (3.125 * x * x - 2.5), "Am Gipfel ist f′ null, davor hat f′ ein anderes Vorzeichen als danach."],
  ]);
  const falsch: ((x: number) => number)[] = [];
  const kandidaten = w.mische([(x: number) => -d(x), f, (x: number) => -f(x), dd, (x: number) => d(x - 1.2), (x: number) => d(-x), (x: number) => 0.6 * x * x - 1, (x: number) => -0.8 * x + 0.5]);
  for (const g of kandidaten) if (falsch.length < 3 && abstand(g, d) > 0.06 && falsch.every(h => abstand(g, h) > 0.06)) falsch.push(g);
  const wahl = w.mische([d, ...falsch]);
  return { f, wahl, richtig: wahl.indexOf(d), warum };
}
