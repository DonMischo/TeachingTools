/** Teilchen auf festen Wegen: gemeinsam für die drei Stufen (Gewebe, Zelle, Chloroplast). */
import type { EreignisArt, Haushalt, Umwelt } from "./modell";
import { schritt as haushaltSchritt } from "./modell";
import { zufallsquelle } from "../bausteine/zufall";
import { DUNKLER, F } from "./palette";
import { hash2, type Stift } from "./raster";
import { stemple, zeichen, type Art, type Groesse } from "./symbole";

/** »hinten«: an einer Berührstelle hinter der Schnittebene vorbei in den nächsten Luftraum. */
export const LUFT_PHASE = 0, ZELLE_PHASE = 1, SPALT_PHASE = 2, HINTEN_PHASE = 3;
export type Phase = typeof LUFT_PHASE | typeof ZELLE_PHASE | typeof SPALT_PHASE | typeof HINTEN_PHASE;

export interface Punkt { x: number; y: number; phase?: Phase; halt?: number }

/** Streckenzug mit Bogenlängen; `phase` eines Punktes gilt für das Stück, das zu ihm führt. */
export class Weg {
  readonly bis: number[] = [0];
  constructor(readonly punkte: readonly Punkt[]) {
    for (let i = 1; i < punkte.length; i++) {
      this.bis.push(this.bis[i - 1] + Math.hypot(punkte[i].x - punkte[i - 1].x, punkte[i].y - punkte[i - 1].y));
    }
  }
  get lang(): number { return this.bis[this.bis.length - 1]; }

  /** Ort und Richtung nach s µm; `i` ist das Ende des Stücks. */
  ort(s: number): { x: number; y: number; dx: number; dy: number; i: number } {
    const p = this.punkte, bis = this.bis;
    let i = 1;
    while (i < p.length - 1 && bis[i] < s) i++;
    const a = p[i - 1], b = p[i] ?? a;
    const l = bis[i] - bis[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (s - bis[i - 1]) / l));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, i };
  }
}

export interface Teilchen {
  id: number; art: Art; weg: Weg; s: number; v: number;
  /** Sekunden bis zum Auftauchen. */
  warte: number;
  /** Restliche Pause und nächster noch nicht besuchter Punkt. */
  halt: number; naechst: number;
  /** Kleiner als sonst (Krümel). */
  klein?: boolean;
  fertig?: (t: Teilchen) => void;
}

export interface Los { warte?: number; fertig?: (t: Teilchen) => void; klein?: boolean; v?: number }

export interface TeilchenOrt { id: number; art: Art; phase: Phase; x: number; y: number }

export class Schwarm {
  liste: Teilchen[] = [];
  private naechsteId = 1;
  private rndF: () => number;

  constructor(private readonly deckel: number, private readonly jeArt: Partial<Record<Art, number>>, private readonly saat: number) {
    this.rndF = zufallsquelle(saat);
  }

  rnd = (): number => this.rndF();
  zw = (a: number, b: number): number => a + (b - a) * this.rndF();
  aus<T>(liste: readonly T[]): T { return liste[Math.floor(this.rndF() * liste.length)]; }

  leeren(): void {
    this.liste = [];
    this.naechsteId = 1;
    this.rndF = zufallsquelle(this.saat);
  }

  neu(art: Art, punkte: readonly Punkt[], v: number, los: Los = {}): Teilchen | null {
    if (this.liste.length >= this.deckel) return null;
    const max = this.jeArt[art];
    if (max !== undefined && this.liste.reduce((n, t) => n + (t.art === art ? 1 : 0), 0) >= max) return null;
    const t: Teilchen = {
      id: this.naechsteId++, art, weg: new Weg(punkte), s: 0, v: (los.v ?? v) * this.zw(0.85, 1.15),
      warte: los.warte ?? 0, halt: 0, naechst: 1, klein: los.klein, fertig: los.fertig,
    };
    this.liste.push(t);
    return t;
  }

  schritt(dt: number): void {
    const weg: Teilchen[] = [];
    for (const t of this.liste) {
      if (t.warte > 0) { t.warte -= dt; continue; }
      if (t.halt > 0) { t.halt -= dt; continue; }
      t.s += t.v * dt;
      const p = t.weg.punkte;
      while (t.naechst < p.length && t.weg.bis[t.naechst] <= t.s) {
        const halt = p[t.naechst].halt;
        t.naechst++;
        if (halt) { t.s = t.weg.bis[t.naechst - 1]; t.halt = halt; break; }
      }
      if (t.s >= t.weg.lang && t.halt <= 0) weg.push(t);
    }
    if (!weg.length) return;
    this.liste = this.liste.filter((t) => !weg.includes(t));
    for (const t of weg) t.fertig?.(t);
  }

  orte(): TeilchenOrt[] {
    return this.liste.filter((t) => t.warte <= 0).map((t) => {
      const o = t.weg.ort(t.s);
      return { id: t.id, art: t.art, phase: t.weg.punkte[o.i]?.phase ?? LUFT_PHASE, x: o.x, y: o.y };
    });
  }

  /** `gewicht` blendet die Stufe ein und aus: jedes Teilchen erscheint bei seinem eigenen Wert. */
  zeichne(stift: Stift, gewicht: number, groesse: Groesse, takt: number, ruhig: boolean): void {
    for (const t of this.liste) {
      if (t.warte > 0 || hash2(t.id, this.saat, 99) >= gewicht) continue;
      const o = t.weg.ort(t.s);
      const sx = stift.sx(o.x), sy = stift.sy(o.y);
      if (sx < -12 || sy < -12 || sx > 396 || sy > 228) continue;
      const dreh = ruhig ? t.id : Math.floor(takt * 4 + t.id * 1.7) * (t.id & 1 ? 1 : -1);
      const z = zeichen(t.art, t.klein ? 0 : groesse, dreh);
      stemple(stift.bild, z, sx, sy, t.weg.punkte[o.i]?.phase === HINTEN_PHASE ? DUNKLER : undefined);
      if (ruhig) pfeil(stift, sx, sy, o.dx, o.dy, Math.max(z.b, z.h) / 2 + 1);
    }
  }
}

/** Kurzer Richtungspfeil vor dem Zeichen. */
function pfeil(stift: Stift, sx: number, sy: number, dx: number, dy: number, ab: number): void {
  if (!dx && !dy) return;
  const x = (u: number, q: number) => Math.round(sx + dx * u - dy * q), y = (u: number, q: number) => Math.round(sy + dy * u + dx * q);
  const punkte: [number, number][] = [];
  for (let u = ab; u <= ab + 4; u++) punkte.push([u, 0]);
  punkte.push([ab + 3, 1], [ab + 3, -1], [ab + 2, 2], [ab + 2, -2]);
  for (const [u, q] of punkte) stift.setze(x(u, q) + 1, y(u, q) + 1, F.nacht);
  for (const [u, q] of punkte) stift.setze(x(u, q), y(u, q), F.glanz);
}

/** Eine Stufe der Welt. */
export interface Stufe {
  schwarm: Schwarm;
  leeren(): void;
  ereignis(e: EreignisArt, u: Umwelt): void;
  /** Lichtteilchen und anderes, das nicht aus dem Haushalt kommt. */
  schritt(dt: number, u: Umwelt): void;
}

/** Lässt die Buchhaltung auf einer Kopie vorlaufen, damit das Bild nie leer ist. */
export function vorlauf(stufe: Stufe, u: Umwelt, h: Haushalt, sekunden: number): void {
  let stand = h;
  for (let i = 0; i < sekunden * 12; i++) {
    const r = haushaltSchritt(stand, u, 1 / 12);
    stand = r.h;
    for (const e of r.ereignisse) stufe.ereignis(e, u);
    stufe.schritt(1 / 12, u);
  }
}
