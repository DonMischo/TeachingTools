/**
 * Magnetismus und Induktion — ein Modell für beides.
 *
 * Magnete und stromdurchflossene Spulen sind hier **Dipole**: ein Punkt mit
 * einem magnetischen Moment m (in A·m²). Ihr Feld ist das des Dipols,
 *
 *     B(r) = μ₀/4π · (3(m·r̂)r̂ − m) / r³,
 *
 * und alles Weitere folgt aus diesem einen Feld:
 *
 * - Zwei Dipole ziehen sich an oder stoßen sich ab: F = ∇(m · B), Drehmoment
 *   τ = m × B. Daraus wird von selbst, was Kinder an Magneten entdecken — Pole,
 *   die sich anziehen oder abstoßen, eine Kompassnadel, die sich ausrichtet.
 * - Eine Spule mit Strom I ist ein Dipol m = N·I·A (mit Eisenkern ein Vielfaches):
 *   der Elektromagnet. Er zieht Eisen an, ohne dass es dafür ein Sonderteil gäbe.
 * - Dasselbe Feld führt durch die Spule und erzeugt den Fluss Φ = N·A·B∥.
 *   Ändert er sich, entsteht die Induktionsspannung U = −dΦ/dt.
 *
 * Und weil Kraft und Fluss aus demselben Feld kommen, gilt die Gegenseitigkeit:
 * die Kraft auf den Magneten ist genau so groß, dass die mechanische Leistung
 * F·v der elektrischen U·I entspricht. Die Lenzsche Regel muss hier nicht
 * hineingerechnet werden — sie ist die Energieerhaltung.
 *
 * Spulen koppeln sich auch untereinander: der Strom der einen macht einen Fluss
 * durch die andere (Gegeninduktivität M), und jede Spule durchsetzt sich selbst
 * (Selbstinduktivität L). Beides rechnet der Stromkreis *mit* — als gekoppelte
 * Induktivitäten im Gleichungssystem —, nicht als nachhinkende Spannung. Hier
 * steht nur, was die Geometrie dazu liefert: L und M.
 *
 * Eisen (Stahl) wird im Feld selbst zum Magneten: F = χV/(2μ₀) · ∇|B|².
 *
 * Der Löser ist dreidimensional gedacht und in der Ebene ausgewertet: Momente
 * und Abstände liegen in der Werkbankebene, so bleibt die Dipolformel gültig.
 */
import type { Punkt } from "../typen";
import type { Aufbau, Teil } from "./modell";
import { teilTyp } from "./teile";

/** μ₀/4π in T·m/A. */
export const MU0_4PI = 1e-7;
const MU0 = 4 * Math.PI * 1e-7;

/** Wie viel stärker eine Spule mit Eisenkern wirkt — Moment und Fluss gleichermaßen. */
export const KERN_FAKTOR = 20;

/**
 * Die Magnetisierbarkeit eines Eisenstücks, wie sie bei kompakter Gestalt
 * wirkt: bei einer Kugel entmagnetisiert sich der Stoff selbst, aus χ ≈ 1000
 * werden gut 3.
 */
const CHI = 3;

/** Weiche Kante: im Abstand unter einem Zentimeter bleibt das Feld endlich. */
const WEICH = 0.01;

/** Obergrenzen, damit ein Magnet im Kontakt den Löser nicht sprengt. */
const MAX_KRAFT = 40;
const MAX_MOMENT = 2;

export interface Dipol {
  id: string;
  pos: Punkt;
  /** Das Moment als Vektor in A·m². */
  m: Punkt;
}

/** Die Flussdichte eines Dipols an einem Punkt, in Tesla. */
export function dipolFeld(d: Dipol, p: Punkt): Punkt {
  const dx = p.x - d.pos.x, dy = p.y - d.pos.y;
  const r2 = dx * dx + dy * dy + WEICH * WEICH;
  const r = Math.sqrt(r2);
  const r3 = r2 * r, r5 = r3 * r2;
  const mr = d.m.x * dx + d.m.y * dy;
  return {
    x: MU0_4PI * (3 * mr * dx / r5 - d.m.x / r3),
    y: MU0_4PI * (3 * mr * dy / r5 - d.m.y / r3),
  };
}

/** Das Feld aller Dipole an einem Punkt — ohne den einen, der selbst fragt. */
export function gesamtFeld(dipole: readonly Dipol[], p: Punkt, ausser?: string): Punkt {
  let x = 0, y = 0;
  for (const d of dipole) {
    if (d.id === ausser) continue;
    const b = dipolFeld(d, p);
    x += b.x; y += b.y;
  }
  return { x, y };
}

/** Ob ein Teil im Feld selbst zum Magneten wird: Stahl. */
export function istEisen(t: Teil): boolean {
  if (!("stoff" in t.werte)) return false;
  return t.werte.stoff === 1 && ["brett", "stange", "klotz", "kugel", "scheibe", "zahnrad"].includes(t.art);
}

const einheitsrichtung = (winkel: number): Punkt => ({ x: Math.cos(winkel), y: Math.sin(winkel) });

/** Wie viele Windungen, welche Fläche und ob mit Kern — alles, was eine Spule magnetisch ausmacht. */
export function spulenDaten(t: Teil): { n: number; flaeche: number; kern: number } {
  const d = t.werte.durchmesser ?? 0.05;
  return {
    n: Math.max(1, Math.round(t.werte.windungen ?? 200)),
    flaeche: Math.PI * (d / 2) ** 2,
    kern: (t.werte.kern ?? 0) >= 0.5 ? KERN_FAKTOR : 1,
  };
}

/**
 * Wie viel ein geschlossener Eisenring (das Joch) die Induktivität hebt — und wie viel
 * Fluss dabei an der anderen Spule ankommt. Ein echter Ring hat µᵣ von Tausend und mehr
 * und kaum Streuung; so bleibt es im Schulmaß.
 */
export const KERN_JOCH = 100;
export const K_JOCH = 0.95;

/** Die Nummer des Jochs, auf dem eine Spule sitzt; 0 heißt: auf keinem. */
export const joch = (t: Teil): number => Math.round(t.werte.joch ?? 0);

/**
 * Die Selbstinduktivität einer langen Spule: L = μ₀ · μ · N² · A / l.
 *
 * Mit Eisenstab wirkt dieselbe Zahl wie beim Magnetfeld (`KERN_FAKTOR`) — der
 * offene Stab bleibt bei zwanzig; das Joch ist ein geschlossener Ring und hebt viel mehr.
 */
export function induktivitaet(t: Teil): number {
  const { n, flaeche, kern } = spulenDaten(t);
  const laenge = Math.max(0.01, t.werte.laenge ?? 0.08);
  const mu = joch(t) > 0 ? KERN_JOCH : kern;
  return Math.max(1e-6, (MU0 * mu * n * n * flaeche) / laenge);
}

/** Mehr Kopplung als das gibt es nicht: ohne Streufluss wäre die Matrix der Induktivitäten nicht umkehrbar. */
export const K_MAX = 0.97;

export interface Lage { pos: Punkt; winkel: number }

export interface Wirkung {
  /** Kraft in N und Drehmoment in N·m je Teil. */
  kraefte: Map<string, { f: Punkt; moment: number }>;
  /** Induktionsspannung je Spule in V (positiv: der rechte Anschluss wird positiv). */
  emk: Map<string, number>;
  /** Fluss durch die Spule (inkl. Windungszahl) in Wb. */
  fluss: Map<string, number>;
}

export class Magnetik {
  private magnete: Teil[];
  private spulen: Teil[];
  private eisen: Teil[];
  private flussVorher = new Map<string, number>();
  private volumen = new Map<string, number>();

  constructor(aufbau: Aufbau) {
    this.magnete = aufbau.teile.filter(t => t.art === "magnet");
    this.spulen = aufbau.teile.filter(t => t.art === "spule");
    this.eisen = aufbau.teile.filter(istEisen);
    for (const t of this.eisen) this.volumen.set(t.id, teilTyp(t.art)?.volumen(t) ?? 0);
  }

  /** Ob es überhaupt etwas Magnetisches gibt. */
  get leer(): boolean {
    return this.magnete.length === 0 && this.spulen.length === 0;
  }

  /** Die Dipole des Augenblicks: Dauermagnete und Spulen, durch die gerade Strom fließt. */
  dipole(lage: (id: string) => Lage, strom: (id: string) => number): Dipol[] {
    const liste: Dipol[] = [];
    for (const t of this.magnete) {
      const l = lage(t.id);
      const e = einheitsrichtung(l.winkel);
      const m = t.werte.moment ?? 2;
      liste.push({ id: t.id, pos: l.pos, m: { x: e.x * m, y: e.y * m } });
    }
    for (const t of this.spulen) {
      const l = lage(t.id);
      const e = einheitsrichtung(l.winkel);
      const { n, flaeche, kern } = spulenDaten(t);
      const m = n * strom(t.id) * flaeche * kern;
      if (Math.abs(m) > 1e-12) liste.push({ id: t.id, pos: l.pos, m: { x: e.x * m, y: e.y * m } });
    }
    return liste;
  }

  /**
   * Die Gegeninduktivität zweier Spulen in Henry: der Fluss durch die eine je Ampere in der anderen.
   *
   * Aus demselben Dipolfeld wie alles andere, mit Eisenkern also vielfach größer.
   * Nach oben gedeckelt bei K_MAX · √(L₁ L₂), denn die Dipolformel überschätzt
   * dicht beieinander — dort liegen die Spulen praktisch auf demselben Kern.
   */
  gegeninduktivitaet(lage: (id: string) => Lage, a: string, b: string): number {
    const ta = this.spulen.find(t => t.id === a), tb = this.spulen.find(t => t.id === b);
    if (!ta || !tb || a === b) return 0;
    // Auf demselben Eisenring koppeln die Spulen fast ganz, wo sie auch sitzen.
    if (joch(ta) > 0 && joch(ta) === joch(tb)) return K_JOCH * Math.sqrt(induktivitaet(ta) * induktivitaet(tb)) * Math.sign(Math.cos(this.winkelUnterschied(lage, a, b)) || 1);
    const la = lage(a), lb = lage(b);
    const ea = einheitsrichtung(la.winkel), eb = einheitsrichtung(lb.winkel);
    const da = spulenDaten(ta), db = spulenDaten(tb);
    const m = da.n * da.flaeche * da.kern;
    const feld = dipolFeld({ id: a, pos: la.pos, m: { x: ea.x * m, y: ea.y * m } }, lb.pos);
    const roh = db.n * db.flaeche * db.kern * (feld.x * eb.x + feld.y * eb.y);
    const grenze = K_MAX * Math.sqrt(induktivitaet(ta) * induktivitaet(tb));
    return Math.max(-grenze, Math.min(grenze, roh));
  }

  /** Der Winkel zwischen den Achsen zweier Spulen: gegenläufig gewickelt kehrt die Spannung um. */
  private winkelUnterschied(lage: (id: string) => Lage, a: string, b: string): number {
    return lage(a).winkel - lage(b).winkel;
  }

  /**
   * Die Induktionsspannung jeder Spule aus der Flussänderung dieses Takts.
   *
   * Zuerst gerechnet, damit der Stromkreis danach schon den Strom dieser
   * Spannung löst — und die Kräfte (`kraefte`) mit dem frischen Strom
   * arbeiten. Mit dem Strom des Takts davor lägen Strom und Bewegung einen
   * Takt auseinander und die Energiebilanz wäre um Zehntel falsch.
   */
  induziere(lage: (id: string) => Lage, strom: (id: string) => number, dt: number): { emk: Map<string, number>; fluss: Map<string, number> } {
    // Nur Dauermagnete: was die Spulen untereinander tun, steckt in L und M des Stromkreises.
    const dipole = this.dipole(lage, strom).filter(d => this.magnete.some(m => m.id === d.id));
    const emk = new Map<string, number>();
    const fluss = new Map<string, number>();
    for (const t of this.spulen) {
      const l = lage(t.id);
      const e = einheitsrichtung(l.winkel);
      const { n, flaeche, kern } = spulenDaten(t);
      const b = gesamtFeld(dipole, l.pos, t.id);
      const phi = n * flaeche * kern * (b.x * e.x + b.y * e.y);
      const vorher = this.flussVorher.get(t.id) ?? phi;
      this.flussVorher.set(t.id, phi);
      fluss.set(t.id, phi);
      emk.set(t.id, -(phi - vorher) / dt);
    }
    return { emk, fluss };
  }

  /**
   * Kräfte und Drehmomente auf Magnete, stromdurchflossene Spulen und Eisen.
   *
   * `strom` ist der Strom, den die Spule *liefert* — von links nach rechts durch
   * die Wicklung.
   */
  kraefte(lage: (id: string) => Lage, strom: (id: string) => number): { kraefte: Map<string, { f: Punkt; moment: number }>; dipole: Dipol[] } {
    const dipole = this.dipole(lage, strom);
    const kraefte = new Map<string, { f: Punkt; moment: number }>();
    const zu = (id: string, f: Punkt, moment: number) => {
      const alt = kraefte.get(id) ?? { f: { x: 0, y: 0 }, moment: 0 };
      kraefte.set(id, { f: { x: alt.f.x + f.x, y: alt.f.y + f.y }, moment: alt.moment + moment });
    };

    // Dipole im Feld der anderen: F = ∇(m·B), τ = m × B.
    for (const d of dipole) {
      const wechselwirkung = (p: Punkt) => {
        const b = gesamtFeld(dipole, p, d.id);
        return d.m.x * b.x + d.m.y * b.y;
      };
      const h = 1e-4;
      const f = {
        x: (wechselwirkung({ x: d.pos.x + h, y: d.pos.y }) - wechselwirkung({ x: d.pos.x - h, y: d.pos.y })) / (2 * h),
        y: (wechselwirkung({ x: d.pos.x, y: d.pos.y + h }) - wechselwirkung({ x: d.pos.x, y: d.pos.y - h })) / (2 * h),
      };
      const b = gesamtFeld(dipole, d.pos, d.id);
      zu(d.id, f, d.m.x * b.y - d.m.y * b.x);
    }

    // Eisen im Feld: F = χV/(2μ₀) · ∇|B|².
    for (const t of this.eisen) {
      const p = lage(t.id).pos;
      const b2 = (q: Punkt) => { const b = gesamtFeld(dipole, q); return b.x * b.x + b.y * b.y; };
      const h = 1e-4;
      const k = (CHI * (this.volumen.get(t.id) ?? 0)) / (2 * MU0);
      zu(t.id, {
        x: k * (b2({ x: p.x + h, y: p.y }) - b2({ x: p.x - h, y: p.y })) / (2 * h),
        y: k * (b2({ x: p.x, y: p.y + h }) - b2({ x: p.x, y: p.y - h })) / (2 * h),
      }, 0);
    }

    for (const w of kraefte.values()) {
      const betrag = Math.hypot(w.f.x, w.f.y);
      if (betrag > MAX_KRAFT) { w.f.x *= MAX_KRAFT / betrag; w.f.y *= MAX_KRAFT / betrag; }
      w.moment = Math.max(-MAX_MOMENT, Math.min(MAX_MOMENT, w.moment));
    }
    return { kraefte, dipole };
  }
}
