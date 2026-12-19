/**
 * Elektrostatik: Ladungen, Coulomb-Kraft, Influenz, Elektroskop.
 *
 * Jede geladene Kugel ist hier eine **Punktladung** in ihrem Mittelpunkt, und
 * zwischen zwei Ladungen wirkt das Coulombsche Gesetz,
 *
 *     F = k · q₁ · q₂ / r²    (k = 1/4πε₀ ≈ 9·10⁹ N·m²/C²),
 *
 * abstoßend bei gleichem, anziehend bei verschiedenem Vorzeichen. Ein neutrales
 * Leichtgewicht wird trotzdem angezogen: das Feld E einer Ladung verschiebt die
 * Ladungen in ihm — es **influenziert** ein Dipolmoment p = α·E, und der Dipol
 * wird zur stärkeren Feldstelle gezogen,
 *
 *     F = ½ · α · ∇|E|².
 *
 * Für eine leitende Kugel vom Radius R ist α = 4πε₀R³. Ein Papierschnipsel ist
 * flach und lang, seine Ladungen trennen sich viel leichter: dafür steht ein fester
 * Gestaltfaktor, sonst bliebe die Kraft Größenordnungen unter seinem Gewicht und
 * kein Kind sähe je einen Schnipsel springen.
 *
 * Das **Elektroskop** zeigt kein Ladungsvorzeichen, sondern sein Potential: der
 * Ausschlag steht für die Ladung auf Stab und Blättchen, q = C·V mit
 * V = V_außen + q_eigen/C. Daraus folgt alles Bekannte von selbst —
 * Aufladen durch Berühren, Influenz ohne Berührung (V_außen ≠ 0), und das
 * Erden: V = 0 heißt q_eigen = −C·V_außen, nimmt man danach die Ladung weg und
 * löst die Erdung, bleibt das Elektroskop entgegengesetzt geladen.
 *
 * Alle Ladungen werden in nC angegeben (Nanocoulomb), gerechnet wird in C.
 */
import type { Punkt } from "../typen";
import type { Aufbau, Teil } from "./modell";

export const K_COULOMB = 8.9875517923e9;
export const EPSILON0 = 8.8541878128e-12;
export const NC = 1e-9;

/** Wie viel stärker sich ein flacher Schnipsel polarisieren lässt als eine Kugel gleicher Größe. */
export const GESTALT_SCHNIPSEL = 200;
/** Obergrenze der Kraft, damit zwei Kugeln im Kontakt den Löser nicht sprengen. */
const MAX_KRAFT = 3;
/** Wie nah sich Leiter kommen müssen, damit Ladung überspringt, über den Rand hinaus. */
export const KONTAKT_SPIEL = 0.003;
/** Das Elektroskop: Radius der Kugel (für die Kapazität) und der Blättchen. */
export const R_ELEKTROSKOP = 0.05;
const BLATT_LAENGE = 0.05;
const BLATT_MASSE = 1e-4;
const G = 9.81;

export const ARTEN_LADUNG = ["ladung", "elektroskop", "reibstab", "reibtuch"] as const;
export const traegtLadung = (art: string) => art === "ladung" || art === "elektroskop" || art === "reibstab" || art === "reibtuch";
/** Stab und Tuch sind Isolatoren: ihre Ladung sitzt dort, wo gerieben wurde, und fließt bei Berührung nicht ab. */
export const istIsolator = (art: string) => art === "reibstab" || art === "reibtuch";
export const istPolarisierbar = (art: string) => art === "ladung" || art === "schnipsel";

export function radiusLadung(t: Teil): number {
  if (t.art === "elektroskop") return R_ELEKTROSKOP;
  if (t.art === "schnipsel") return Math.max(t.werte.breite ?? 0.03, 0.01) / 2;
  // Stab und Tuch sind ausgedehnt; als Punktladung in der Mitte bekommen sie einen weichen Kern, damit das Feld nahe dran nicht explodiert.
  if (t.art === "reibstab") return 0.12;
  if (t.art === "reibtuch") return 0.06;
  return (t.werte.durchmesser ?? 0.04) / 2;
}

/** Die Kapazität einer leitenden Kugel: C = 4πε₀R. */
export const kapazitaet = (radius: number): number => 4 * Math.PI * EPSILON0 * radius;

/** Der Ausschlag der Blättchen aus der Ladung q (in C): sin²θ·tanθ = k·(q/2)² / (4L²·m·g). */
export function blattwinkel(q: number): number {
  const rechts = (K_COULOMB * (q / 2) ** 2) / (4 * BLATT_LAENGE ** 2 * BLATT_MASSE * G);
  // sin²θ·tanθ wächst von 0 bis unendlich — bei θ → 90° — also bisektion.
  let lo = 0, hi = Math.PI / 2 - 1e-6;
  const f = (th: number) => Math.sin(th) ** 2 * Math.tan(th);
  if (f(hi) <= rechts) return hi;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < rechts) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Die Durchschlagfeldstärke der Luft in V/m: ab etwa 3 kV je Millimeter springt ein Funke. */
export const E_DURCHSCHLAG_LUFT = 3e6;

export interface Funke {
  /** Spannung zwischen den Kugeln vor dem Funken in V. */
  u: number;
  /** Der Luftspalt zwischen den Oberflächen in m. */
  spalt: number;
  /** Mittlere Feldstärke im Spalt in V/m. */
  e: number;
  /** Die Ladungen danach in nC, in der Reihenfolge der Kugeln. */
  nachher: [number, number];
  /** Was im Funken frei wird, in J. */
  energie: number;
}

/**
 * Springt zwischen zwei leitenden Kugeln ein Funke über? Die Kugeln sind Punktladungen
 * im Mittelpunkt (wie überall in diesem Modul). Die Spannung ist der Unterschied ihrer
 * Oberflächenpotentiale, V_a = k·q_a/R_a + k·q_b/D; über den Luftspalt gerechnet ist die
 * mittlere Feldstärke E = U/d, und bei E ≥ 3 MV/m schlägt die Luft durch (die Kugeln
 * haben dann keine Spannung mehr, nur noch eine Gesamtladung). Danach haben beide dasselbe
 * Potential; die Ladung bleibt erhalten, und die Energiedifferenz ist die Energie des Funkens.
 */
export function pruefeFunken(a: { pos: Punkt; r: number; q: number }, b: { pos: Punkt; r: number; q: number }): Funke | null {
  const dist = Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
  const spalt = dist - a.r - b.r;
  if (spalt <= 1e-4) return null;
  const qa = a.q * NC, qb = b.q * NC;
  const ka = K_COULOMB / a.r, kb = K_COULOMB / b.r, m = K_COULOMB / dist;
  const va = ka * qa + m * qb, vb = m * qa + kb * qb;
  const u = va - vb;
  const e = Math.abs(u) / spalt;
  if (e < E_DURCHSCHLAG_LUFT) return null;
  const summe = qa + qb;
  const na = (summe * (kb - m)) / (ka + kb - 2 * m), nb = summe - na;
  const w = (x: number, y: number) => 0.5 * (x * (ka * x + m * y) + y * (m * x + kb * y));
  return { u, spalt, e, nachher: [na / NC, nb / NC], energie: Math.max(0, w(qa, qb) - w(na, nb)) };
}

export interface Ladungspunkt { id: string; pos: Punkt; q: number; radius: number }

/** Das Feld E (V/m) am Punkt p, ohne den Beitrag von `ohne`. */
export function feldDerLadungen(quellen: Ladungspunkt[], p: Punkt, ohne?: string): Punkt {
  let ex = 0, ey = 0;
  for (const s of quellen) {
    if (s.id === ohne || s.q === 0) continue;
    const dx = p.x - s.pos.x, dy = p.y - s.pos.y;
    const r = Math.max(Math.hypot(dx, dy), s.radius);
    const e = (K_COULOMB * s.q) / (r * r);
    ex += (e * dx) / (Math.hypot(dx, dy) || 1);
    ey += (e * dy) / (Math.hypot(dx, dy) || 1);
  }
  return { x: ex, y: ey };
}

/** Das Potential V am Punkt p, ohne den Beitrag von `ohne`. */
export function potentialDerLadungen(quellen: Ladungspunkt[], p: Punkt, ohne?: string): number {
  let v = 0;
  for (const s of quellen) {
    if (s.id === ohne || s.q === 0) continue;
    v += (K_COULOMB * s.q) / Math.max(Math.hypot(p.x - s.pos.x, p.y - s.pos.y), s.radius);
  }
  return v;
}

export interface Wirkung {
  /** Die Gesamtkraft auf ein Teil in Newton. */
  f: Punkt;
  /** Davon die Coulomb-Kraft zwischen den Ladungen. */
  coulomb: Punkt;
}

export class Elektrostatik {
  readonly traeger: Teil[];
  readonly polar: Teil[];
  private readonly elektroskope: Teil[];

  constructor(aufbau: Aufbau) {
    this.traeger = aufbau.teile.filter(t => traegtLadung(t.art));
    this.polar = aufbau.teile.filter(t => istPolarisierbar(t.art));
    this.elektroskope = aufbau.teile.filter(t => t.art === "elektroskop");
  }

  get leer(): boolean { return this.traeger.length === 0 && this.polar.length === 0; }

  /** Die Ladungen des Augenblicks. `q` liefert nC. */
  quellen(lage: (id: string) => Punkt, q: (id: string) => number): Ladungspunkt[] {
    return this.traeger.map(t => ({ id: t.id, pos: lage(t.id), q: q(t.id) * NC, radius: radiusLadung(t) }));
  }

  /** Die Spannung eines Elektroskops gegen die Umgebung: V = V_außen + q_eigen / C. */
  spannung(quellen: Ladungspunkt[], elektroskop: Teil, lage: (id: string) => Punkt, qEigenNC: number): number {
    const aussen = potentialDerLadungen(quellen, lage(elektroskop.id), elektroskop.id);
    return aussen + (qEigenNC * NC) / kapazitaet(R_ELEKTROSKOP);
  }

  /** Das äußere Potential am Elektroskop — für das Erden. */
  aeusseresPotential(quellen: Ladungspunkt[], elektroskop: Teil, lage: (id: string) => Punkt): number {
    return potentialDerLadungen(quellen, lage(elektroskop.id), elektroskop.id);
  }

  /** Alle Kräfte des Augenblicks. */
  kraefte(lage: (id: string) => Punkt, q: (id: string) => number): Map<string, Wirkung> {
    const quellen = this.quellen(lage, q);
    const aus = new Map<string, Wirkung>();
    const zu = (id: string, f: Punkt, c: Punkt) => {
      const alt = aus.get(id) ?? { f: { x: 0, y: 0 }, coulomb: { x: 0, y: 0 } };
      aus.set(id, { f: { x: alt.f.x + f.x, y: alt.f.y + f.y }, coulomb: { x: alt.coulomb.x + c.x, y: alt.coulomb.y + c.y } });
    };

    // Coulomb zwischen allen Paaren.
    for (const a of quellen) {
      if (a.q === 0) continue;
      const e = feldDerLadungen(quellen, a.pos, a.id);
      const f = { x: a.q * e.x, y: a.q * e.y };
      zu(a.id, f, f);
    }

    // Influenz: neutrale und geladene Leichtgewichte im Feld der anderen.
    const h = 1e-3;
    for (const t of this.polar) {
      const p = lage(t.id);
      const alpha = 4 * Math.PI * EPSILON0 * radiusLadung(t) ** 3 * (t.art === "schnipsel" ? GESTALT_SCHNIPSEL : 1);
      const e2 = (x: number, y: number) => { const e = feldDerLadungen(quellen, { x, y }, t.id); return e.x * e.x + e.y * e.y; };
      const f = {
        x: (alpha / 2) * (e2(p.x + h, p.y) - e2(p.x - h, p.y)) / (2 * h),
        y: (alpha / 2) * (e2(p.x, p.y + h) - e2(p.x, p.y - h)) / (2 * h),
      };
      zu(t.id, f, { x: 0, y: 0 });
    }

    for (const w of aus.values()) {
      const b = Math.hypot(w.f.x, w.f.y);
      if (b > MAX_KRAFT) { w.f.x *= MAX_KRAFT / b; w.f.y *= MAX_KRAFT / b; }
    }
    return aus;
  }

  /** Paare von Leitern, die sich berühren — dort gleicht sich die Ladung aus. */
  beruehrungen(lage: (id: string) => Punkt): [Teil, Teil][] {
    const paare: [Teil, Teil][] = [];
    for (let i = 0; i < this.traeger.length; i++) {
      for (let j = i + 1; j < this.traeger.length; j++) {
        const a = this.traeger[i], b = this.traeger[j];
        if (istIsolator(a.art) || istIsolator(b.art)) continue;
        const pa = lage(a.id), pb = lage(b.id);
        if (Math.hypot(pa.x - pb.x, pa.y - pb.y) <= radiusLadung(a) + radiusLadung(b) + KONTAKT_SPIEL) paare.push([a, b]);
      }
    }
    return paare;
  }

  get alleElektroskope(): Teil[] { return this.elektroskope; }
}
