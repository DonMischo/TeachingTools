/**
 * Gemeinsames Werkzeug der Augenbilder: Formen in Millimetern (Bänder, Flächen),
 * Gewebemuster und der Maler, der je Bildpunkt Teil, Gewebe und Helligkeit sammelt.
 */
import type { PixelBild } from "../typen";
import { faerbe, type Rampenname } from "../stil";

export type Punkt = [number, number];

export const klemme = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** Fester Zufall 0…1 aus zwei ganzen Zahlen. */
export function zufall(a: number, b = 0): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Helligkeit einer Fläche mit dieser Normale, Licht von oben links. */
export const licht = (nx: number, ny: number, nz: number) => Math.max(0, -0.5 * nx - 0.6 * ny + 0.62 * nz);

/** Runde Kurve durch die Punkte (Catmull-Rom); jede weitere Zahl je Punkt wird mitgeführt. */
export function glatt(p: number[][], n = 6): number[][] {
  const aus: number[][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      aus.push(b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  aus.push(p[p.length - 1]);
  return aus;
}

/** Ergebnis des letzten Treffers: v quer (−1…1), nx/ny Richtung quer, s Länge ab Anfang, l Gesamtlänge, quer in mm. */
export const T = { v: 0, nx: 0, ny: 0, s: 0, l: 0, quer: 0, rand: 0 };

// Beide Formen werden für jeden Bildpunkt gefragt: Zahlenfelder statt Punktlisten und keine Math.hypot-Aufrufe,
// sonst dauert ein bewegtes Bild ein Mehrfaches.

/** Dickes Band entlang einer Linie; Punkte sind [x, y, halbe Breite]. */
export function band(punkte: number[][], rund = true) {
  const p = rund ? glatt(punkte) : punkte, n = p.length;
  const X = Float64Array.from(p, q => q[0]), Y = Float64Array.from(p, q => q[1]), W = Float64Array.from(p, q => q[2]);
  const lang = new Float64Array(n);
  for (let i = 1; i < n; i++) lang[i] = lang[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  const w = Math.max(...W);
  const x0 = Math.min(...X) - w, x1 = Math.max(...X) + w, y0 = Math.min(...Y) - w, y1 = Math.max(...Y) + w;
  return (x: number, y: number): boolean => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    let best = 1;
    let treffer = false;
    for (let i = 1; i < n; i++) {
      const ax = X[i - 1], ay = Y[i - 1], dx = X[i] - ax, dy = Y[i] - ay, l2 = dx * dx + dy * dy || 1e-9;
      const t = klemme(((x - ax) * dx + (y - ay) * dy) / l2);
      const ex = x - ax - dx * t, ey = y - ay - dy * t, d2 = ex * ex + ey * ey, h = W[i - 1] + (W[i] - W[i - 1]) * t;
      if (d2 > h * h) continue;
      const d = Math.sqrt(d2);
      if (d / h >= best) continue;
      best = d / h; treffer = true;
      const seite = dx * ey - dy * ex < 0 ? -1 : 1, l = Math.sqrt(l2);
      T.v = seite * best; T.quer = seite * d; T.nx = -dy / l; T.ny = dx / l;
      T.s = lang[i - 1] + l * t; T.l = lang[n - 1]; T.rand = h - d;
    }
    return treffer;
  };
}

/** Geschlossene Fläche; ein Treffer liefert in T.rand den Abstand zum Rand und in T.nx/ny die Richtung dorthin. */
export function flaeche(punkte: number[][], rund = true) {
  const p = rund ? glatt([...punkte, punkte[0]], 5) : [...punkte, punkte[0]], n = p.length;
  const X = Float64Array.from(p, q => q[0]), Y = Float64Array.from(p, q => q[1]);
  const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  /** Kante zuletzt: Der nächste Bildpunkt hat fast immer dieselbe, dann fallen die meisten anderen sofort weg. */
  let zuletzt = 1;
  return (x: number, y: number): boolean => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    let drin = false;
    for (let i = 1; i < n; i++) {
      const ay = Y[i - 1], by = Y[i];
      if ((ay > y) !== (by > y) && x < X[i - 1] + ((y - ay) * (X[i] - X[i - 1])) / (by - ay)) drin = !drin;
    }
    if (!drin) return false;
    let best = Infinity, nahe = zuletzt;
    for (let k = 0; k < n; k++) {
      const i = k || zuletzt, ax = X[i - 1], ay = Y[i - 1], bx = X[i], by = Y[i];
      // Schon der Kasten um die Kante liegt weiter weg als die beste bisher
      const kx = ax < bx ? (x < ax ? ax - x : x > bx ? x - bx : 0) : x < bx ? bx - x : x > ax ? x - ax : 0;
      const ky = ay < by ? (y < ay ? ay - y : y > by ? y - by : 0) : y < by ? by - y : y > ay ? y - ay : 0;
      if (kx * kx + ky * ky >= best) continue;
      const dx = bx - ax, dy = by - ay;
      const t = klemme(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9));
      const ex = ax + dx * t - x, ey = ay + dy * t - y, d2 = ex * ex + ey * ey;
      if (d2 < best) { best = d2; nahe = i; T.nx = ex; T.ny = ey; }
    }
    zuletzt = nahe;
    T.rand = Math.sqrt(best);
    T.nx /= T.rand || 1; T.ny /= T.rand || 1;
    return true;
  };
}

/** Zellenmuster: Abstände zu den zwei nächsten Keimen, Lage zum nächsten, fester Zufall der Zelle. */
export const Z = { d1: 0, d2: 0, dx: 0, dy: 0, h: 0 };
export function zellen(x: number, y: number, g: number) {
  const cx = Math.floor(x / g), cy = Math.floor(y / g);
  Z.d1 = Z.d2 = 1e9;
  for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    const kx = (i + 0.15 + 0.7 * zufall(i, j)) * g, ky = (j + 0.15 + 0.7 * zufall(j + 91, i)) * g;
    const d = Math.sqrt((x - kx) ** 2 + (y - ky) ** 2);
    if (d < Z.d1) { Z.d2 = Z.d1; Z.d1 = d; Z.dx = x - kx; Z.dy = y - ky; Z.h = zufall(i + 7, j + 13); }
    else if (d < Z.d2) Z.d2 = d;
  }
}

/** Strähnen längs einer Faser: s längs, quer in mm; Ergebnis −0,5…0,5. */
export function straehnen(s: number, quer: number, breit: number, lang: number, saat = 0): number {
  const bahn = Math.floor(quer / breit);
  const stueck = Math.floor((s + zufall(bahn, saat) * 7) / (lang * (0.6 + zufall(bahn, saat + 1))));
  return zufall(bahn * 31 + saat, stueck) - 0.5;
}

/** Der Bildpunkt, den ein Bild gerade beschreibt: Teil, Gewebe, Helligkeit, Höhe (für den Schlagschatten). */
export const P = { teil: "", stoff: "haut" as Rampenname, h: 0.5, z: 1, i: 0, j: 0 };
export function setze(teil: string, stoff: Rampenname, h: number, z: number): true {
  P.teil = teil; P.stoff = stoff; P.h = h; P.z = z;
  return true;
}

export class Maler {
  private namen: string[] = [];
  private nummern = new Map<string, number>();
  private feine = new Set<number>();
  readonly ids: Uint16Array;
  private hell: Float32Array;
  private hoch: Uint8Array;
  private stoff: Rampenname[];

  constructor(readonly breite: number, readonly hoehe: number, readonly pxProMm: number, readonly mitteX: number, readonly mitteY: number) {
    const n = breite * hoehe;
    this.ids = new Uint16Array(n);
    this.hell = new Float32Array(n);
    this.hoch = new Uint8Array(n);
    this.stoff = new Array(n).fill("haut");
  }

  private nr(teil: string) {
    let n = this.nummern.get(teil);
    if (!n) { n = this.namen.push(teil); this.nummern.set(teil, n); }
    return n;
  }

  private schreibe(i: number) {
    this.ids[i] = this.nr(P.teil);
    this.stoff[i] = P.stoff;
    this.hell[i] = klemme(P.h);
    this.hoch[i] = P.z;
  }

  /** Jeden Bildpunkt fragen (x, y in mm ab Augenmitte); true heißt: P wurde gefüllt. */
  male(f: (x: number, y: number, i: number, j: number) => boolean) {
    for (let j = 0; j < this.hoehe; j++) for (let i = 0; i < this.breite; i++) {
      const x = (i + 0.5 - this.mitteX) / this.pxProMm, y = (j + 0.5 - this.mitteY) / this.pxProMm;
      P.i = i; P.j = j;
      if (f(x, y, i, j)) this.schreibe(j * this.breite + i);
    }
  }

  bei(i: number, j: number): string {
    const n = this.ids[j * this.breite + i];
    return n ? this.namen[n - 1] : "";
  }

  /** Ein Punkt breite Linie über das Gemalte (Koordinaten in mm). `auf`: nur über diesen Teilen. */
  linie(punkte: number[][], teil: string, stoff: Rampenname, h: number, opt: { auf?: string[]; dx?: number; dy?: number } = {}) {
    this.feine.add(this.nr(teil));
    const p = punkte.length > 2 ? glatt(punkte) : punkte;
    for (let k = 1; k < p.length; k++) {
      const ax = p[k - 1][0] * this.pxProMm + this.mitteX + (opt.dx ?? 0), ay = p[k - 1][1] * this.pxProMm + this.mitteY + (opt.dy ?? 0);
      const bx = p[k][0] * this.pxProMm + this.mitteX + (opt.dx ?? 0), by = p[k][1] * this.pxProMm + this.mitteY + (opt.dy ?? 0);
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let s = 0; s <= n; s++) {
        const i = Math.floor(ax + ((bx - ax) * s) / n), j = Math.floor(ay + ((by - ay) * s) / n);
        if (i < 0 || j < 0 || i >= this.breite || j >= this.hoehe) continue;
        if (opt.auf && !opt.auf.includes(this.bei(i, j))) continue;
        setze(teil, stoff, h, 6);
        this.schreibe(j * this.breite + i);
      }
    }
  }

  /** Nur umfärben, das Teil darunter bleibt (Äderchen auf der Lederhaut, Glanzlichter). */
  faerbeLinie(punkte: number[][], stoff: Rampenname, h: number, auf: string) {
    const p = punkte.length > 2 ? glatt(punkte) : punkte;
    for (let k = 1; k < p.length; k++) {
      const n = Math.max(1, Math.ceil(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]) * this.pxProMm));
      for (let s = 0; s <= n; s++) {
        this.tupf(p[k - 1][0] + ((p[k][0] - p[k - 1][0]) * s) / n, p[k - 1][1] + ((p[k][1] - p[k - 1][1]) * s) / n, stoff, h, auf);
      }
    }
  }

  /** Ein einzelner umgefärbter Bildpunkt bei (x, y) in mm, nur auf dem genannten Teil. */
  tupf(x: number, y: number, stoff: Rampenname, h: number, auf?: string) {
    const i = Math.floor(x * this.pxProMm + this.mitteX), j = Math.floor(y * this.pxProMm + this.mitteY);
    if (i < 0 || j < 0 || i >= this.breite || j >= this.hoehe || (auf && this.bei(i, j) !== auf)) return;
    this.stoff[j * this.breite + i] = stoff;
    this.hell[j * this.breite + i] = h;
  }

  /** Was höher liegt, wirft einen kurzen Schatten nach rechts unten. */
  private schatten() {
    const B = this.breite, weit = Math.max(1, Math.round(this.pxProMm * 0.45));
    for (let j = 0; j < this.hoehe; j++) for (let i = 0; i < B; i++) {
      const k = j * B + i;
      if (!this.ids[k]) continue;
      for (let s = weit; s > 0; s--) {
        if (i < s || j < s) continue;
        const o = k - s * B - s;
        if (this.ids[o] && this.ids[o] !== this.ids[k] && this.hoch[o] > this.hoch[k] && this.hoch[o] < 6) {
          this.hell[k] = klemme(this.hell[k] - 0.16 + 0.03 * s);
          break;
        }
      }
    }
  }

  /** Einzelne abstehende Randpunkte (Zacken am Scheitel eines Kreises) wegnehmen. */
  private entgraten() {
    const B = this.breite, weg: number[] = [];
    for (let j = 1; j < this.hoehe - 1; j++) for (let i = 1; i < B - 1; i++) {
      const k = j * B + i;
      if (!this.ids[k] || this.feine.has(this.ids[k])) continue;
      if ([k - 1, k + 1, k - B, k + B].filter(n => !this.ids[n]).length >= 3) weg.push(k);
    }
    for (const k of weg) this.ids[k] = 0;
  }

  /** `weich`: heller Umriss zwischen diesen Teilen; `ohne`: diese Teile bekommen gar keinen. */
  fertig(weich: string[] = [], ohne: string[] = []): PixelBild {
    this.entgraten();
    for (const teil of ohne) { const n = this.nummern.get(teil); if (n) this.feine.add(n); }
    this.schatten();
    const sanft = (n: number) => weich.includes(this.namen[n - 1]);
    const farben = faerbe({
      breite: this.breite, hoehe: this.hoehe, ids: this.ids, helligkeit: this.hell,
      gewebe: () => "haut", stoff: i => this.stoff[i],
      fein: n => this.feine.has(n), weich: (a, b) => sanft(a) && sanft(b),
    });
    // nur Teile nennen, die wirklich zu sehen sind
    const neu = new Map<number, number>();
    const teile: PixelBild["teile"] = [];
    const ids = this.ids.map(n => {
      if (!n) return 0;
      let m = neu.get(n);
      if (!m) { m = teile.push({ teil: this.namen[n - 1] }); neu.set(n, m); }
      return m;
    });
    return { breite: this.breite, hoehe: this.hoehe, ids, teile, farben };
  }
}
