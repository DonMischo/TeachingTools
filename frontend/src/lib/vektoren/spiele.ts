/** Regeln der drei Spiele zu Vektoren, ohne Zeichnung. */
import type { SpielInfo, Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { abstandPG, add, auf, betrag, kollinear, lage, mal, skalar, spat, spiegel, sub, type Ebene, type Gerade, type V3 } from "@/lib/bausteine/oberstufe/raum";

export const SPIELE: SpielInfo[] = [
  { id: "drohne", icon: "🚁", titel: "Drohnenkurier", ziel: 60, text: "Drei Triebwerke, drei Vektoren. Stell ein, wie oft und in welcher Reihenfolge sie feuern, damit die Drohne das Paket erreicht." },
  { id: "laser", icon: "🔦", titel: "Spiegellaser", ziel: 60, text: "Gib dem Strahl eine Richtung, sodass er über den Spiegel ins Ziel trifft." },
  { id: "lotse", icon: "🗼", titel: "Fluglotse", ziel: 60, text: "Zwei Flugbahnen. Schneiden sie sich, und wenn ja: Sind beide Flugzeuge zur gleichen Zeit dort?" },
];
export const RUNDEN = 5;

/* ── Drohnenkurier ─────────────────────────────────────── */

export type Turm = { p: V3; b: number; h: number };
export type Auftrag = { triebwerke: V3[]; loesung: number[]; start: V3; ziel: V3; tuerme: Turm[] };
/** halbe Größe der Stadt */
export const STADT = 8;
export const REIHEN: number[][] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

/** Trifft die Strecke den Turm? (Kasten mit etwas Sicherheitsabstand) */
export function trifft(a: V3, b: V3, t: Turm, rand = 0.25): boolean {
  const lo = [t.p[0] - t.b / 2 - rand, t.p[1] - t.b / 2 - rand, -1], hi = [t.p[0] + t.b / 2 + rand, t.p[1] + t.b / 2 + rand, t.h + rand];
  let von = 0, bis = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-12) { if (a[i] < lo[i] || a[i] > hi[i]) return false; continue; }
    const s = (lo[i] - a[i]) / d, u = (hi[i] - a[i]) / d;
    von = Math.max(von, Math.min(s, u)); bis = Math.min(bis, Math.max(s, u));
  }
  return von <= bis;
}

export type Flugweg = { ecken: V3[]; ende: "ziel" | "daneben" | "turm" | "boden"; /** Strecke, auf der es schiefging */ bei?: number };
export function fliege(a: Auftrag, faktoren: number[], reihe: number[]): Flugweg {
  const ecken: V3[] = [a.start];
  for (const i of reihe) {
    if (!faktoren[i]) continue;
    const von = ecken[ecken.length - 1], nach = add(von, mal(faktoren[i], a.triebwerke[i]));
    ecken.push(nach);
    if (a.tuerme.some(t => trifft(von, nach, t))) return { ecken, ende: "turm", bei: ecken.length - 2 };
    if (nach[2] < 0) return { ecken, ende: "boden", bei: ecken.length - 2 };
  }
  return { ecken, ende: betrag(sub(ecken[ecken.length - 1], a.ziel)) < 1e-9 ? "ziel" : "daneben" };
}

const SAETZE: V3[][][] = [
  [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]],
  [[[2, 0, 0], [0, 1, 1], [0, 0, 1]], [[1, 1, 0], [0, 2, 0], [0, 0, 1]]],
  [[[1, 1, 0], [1, -1, 0], [0, 0, 1]], [[2, 1, 0], [0, 1, 1], [0, 0, 1]]],
  [[[1, 1, 1], [1, -1, 0], [0, 1, 1]], [[1, 2, 0], [1, 0, 1], [0, -1, 1]]],
  [[[1, 1, 1], [1, 0, -1], [-1, 2, 1]], [[2, 1, 1], [-1, 1, 1], [0, 1, -1]]],
];
/** Auftrag der Runde `nr` (0 bis 4): immer lösbar, ab Runde 2 versperren Türme mindestens eine Reihenfolge. */
export function auftrag(w: Wuerfel, nr: number): Auftrag {
  for (;;) {
    const triebwerke = w.aus(SAETZE[nr]), loesung = triebwerke.map(() => w.ohne0(nr < 2 ? 1 : -3, nr < 2 ? 4 : 3)), start: V3 = [w.ganz(-4, 1), w.ganz(-4, 1), w.ganz(1, 2)];
    const ziel = loesung.reduce<V3>((p, k, i) => add(p, mal(k, triebwerke[i])), start);
    if (!spat(triebwerke[0], triebwerke[1], triebwerke[2]) || ziel[2] < 0.5 || ziel[2] > 7 || Math.abs(ziel[0]) > 6 || Math.abs(ziel[1]) > 6 || betrag(sub(ziel, start)) < 3) continue;
    const tuerme: Turm[] = [], frei = (t: Turm) => [start, ziel].every(p => !trifft(p, p, t, 0.6)) && tuerme.every(o => Math.max(Math.abs(o.p[0] - t.p[0]), Math.abs(o.p[1] - t.p[1])) >= 2);
    for (let i = 0; i < 40 && tuerme.length < 5 + nr; i++) { const t: Turm = { p: [w.ganz(-6, 6), w.ganz(-6, 6), 0], b: 1.4, h: w.ganz(2, 6) }; if (frei(t)) tuerme.push(t); }
    const a = { triebwerke, loesung, start, ziel, tuerme }, gut = REIHEN.filter(r => fliege(a, loesung, r).ende === "ziel").length;
    if (gut > 0 && (nr === 0 || gut < 6)) return a;
  }
}
/** 20 Punkte beim ersten Flug, 5 weniger je Absturz oder Irrflug */
export const kurierPunkte = (versuch: number) => Math.max(5, 25 - 5 * versuch);

/* ── Spiegellaser ──────────────────────────────────────── */

export type Schuss = { laser: V3; ziel: V3; spiegel: Ebene; antwort: V3 };
export type Strahl = { ecken: V3[]; treffer: boolean; abstand: number };
export const LASER_RADIUS = 0.35;

export function schiesse(s: Schuss, r: V3): Strahl {
  const k = skalar(r, s.spiegel.n), t = (s.spiegel.d - skalar(s.laser, s.spiegel.n)) / k;
  if (!betrag(r) || !Number.isFinite(t) || t <= 0) return { ecken: [s.laser, add(s.laser, mal(20 / (betrag(r) || 1), r))], treffer: false, abstand: Infinity };
  const p = auf({ p: s.laser, r }, t), aus = sub(r, mal((2 * k) / skalar(s.spiegel.n, s.spiegel.n), s.spiegel.n)), g: Gerade = { p, r: aus }, u = skalar(sub(s.ziel, p), aus) / skalar(aus, aus);
  const abstand = u > 0 ? abstandPG(s.ziel, g) : betrag(sub(s.ziel, p)), treffer = abstand <= LASER_RADIUS;
  return { ecken: [s.laser, p, treffer ? s.ziel : auf(g, 14 / betrag(aus))], treffer, abstand };
}

/** gA: Spiegel sind Koordinatenebenen und Parallelen dazu. eA: ab Runde 3 schräge Spiegel. */
export function schuss(w: Wuerfel, nr: number, eA: boolean): Schuss {
  for (;;) {
    const i = nr === 0 ? 2 : w.ganz(0, 2), achse: V3 = [0, 1, 2].map(k => (k === i ? 1 : 0)) as V3;
    const e: Ebene = eA && nr >= 2 ? { n: w.aus([[1, 1, 0], [0, 1, 1], [1, 0, 1], [1, -1, 0], [1, 1, 1]] as V3[]), d: w.ganz(-2, 1) } : { n: achse, d: nr < 2 ? 0 : i === 2 ? 0 : w.ganz(-4, -1) };
    const p = (): V3 => [w.ganz(-4, 5), w.ganz(-4, 5), w.ganz(1, 5)], laser = p(), ziel = p(), a = skalar(laser, e.n) - e.d, b = skalar(ziel, e.n) - e.d;
    if (a <= 0 || b <= 0 || betrag(sub(laser, ziel)) < 3 || kollinear(sub(laser, ziel), e.n)) continue;
    const bild = spiegel(ziel, e), s = { laser, ziel, spiegel: e, antwort: sub(bild, laser) };
    const auftreff = schiesse(s, s.antwort).ecken[1];
    if (!bild.every(x => Math.abs(x - Math.round(x)) < 1e-9) || auftreff.some(x => Math.abs(x) > 6) || auftreff[2] < 0) continue;
    return { ...s, antwort: s.antwort.map(Math.round) as V3 };
  }
}
export const laserPunkte = (versuch: number) => [0, 20, 12, 6][versuch] ?? 0;

/* ── Fluglotse ─────────────────────────────────────────── */

export const URTEILE = ["parallel", "windschief", "Bahnen kreuzen sich, aber zeitversetzt", "Zusammenstoß!"] as const;
export type Lagebild = { a: Gerade; b: Gerade; urteil: 0 | 1 | 2 | 3; /** Zeit bis zur Entscheidung */ frist: number; satz: string };
export function lagebild(w: Wuerfel): Lagebild {
  for (;;) {
    const urteil = w.ganz(0, 3) as 0 | 1 | 2 | 3, v = (): V3 => [w.ganz(-2, 2), w.ganz(-2, 2), w.ganz(-1, 1)], r = v(), q = v();
    const s: V3 = [w.ganz(-2, 2), w.ganz(-2, 2), w.ganz(3, 5)], t = w.ganz(3, 4), u = urteil === 2 ? t + w.aus([-1, 1, 2]) : t;
    const a: Gerade = { p: add(s, mal(-t, r)), r };
    const b: Gerade = urteil === 0 ? { p: add(a.p, [w.ohne0(-3, 3), w.ohne0(-3, 3), w.ganz(-1, 1)]), r: mal(w.aus([1, -1]), r) } : { p: add(add(s, mal(-u, q)), urteil === 1 ? [0, 0, w.aus([1, -1, 2])] : [0, 0, 0]), r: q };
    const l = lage(a, b), passt = l.art === (["parallel", "windschief", "schneiden", "schneiden"] as const)[urteil];
    const imBild = [a, b].every(g => [0, t + 1].every(z => auf(g, z).every((x, i) => (i === 2 ? x >= 0.5 && x <= 8 : Math.abs(x) <= 9))));
    if (!passt || !imBild || [r, b.r].some(x => Math.hypot(x[0], x[1]) < 1) || betrag(sub(a.p, b.p)) < 3) continue;
    return { a, b, urteil, frist: t, satz: urteil === 0 ? "Die Richtungen sind Vielfache voneinander, und der Startpunkt der einen liegt nicht auf der anderen." : urteil === 1 ? "Gleichsetzen führt zu einem Widerspruch: Sie fliegen übereinander hinweg." : `Schnittpunkt (${l.s!.join(" | ")}): Flug A ist bei t = ${l.t} dort, Flug B bei t = ${l.u}.`.replace(/-/g, "−") };
  }
}
/** 15 für das richtige Urteil, bis zu 5 für Schnelligkeit (Anteil der Frist, der noch übrig ist) */
export const lotsenPunkte = (l: Lagebild, urteil: number, t: number) => (urteil === l.urteil ? 15 + Math.round(5 * Math.max(0, 1 - t / l.frist)) : 0);
