/**
 * Die Arena von »SCHLUND« fürs Spiel allein. Die Regeln stehen auch in api/schlund_welt.py, dort rechnet der Server für
 * die Klasse. Beide müssen gleich rechnen: tests/schlund.test.ts vergleicht mit einem Verlauf aus der Python-Fassung.
 */
export const TAKT = 1 / 15, WEIT = 100, PLATZ = 10, WEIT_HOECHSTENS = 190, START = 10, VORTEIL = 1.2, BLEIBT = .8;
/** Roter Zwerg, Sonne, Blauer Riese, Neutronenstern, Staub */
export const WERT = [1, 2, 6, 12, .5] as const;
export const STAUB = 4;
const STERNE = 420, ZELLE = 10, NACHSCHUB = 4, NACHSCHUB_JE = 1, SCHWUND = .016, ZUG = 12;
const NOVA_ALLE = 22, NOVA_WARNUNG = 3, NOVA_WEIT = 26;
export const BOTS = ["Cygnus X-1", "Sagittarius A*", "M87*", "Gaia BH1", "V404 Cygni", "TON 618", "GW150914", "Gaia BH3", "A0620-00", "LMC X-1", "Holm 15A*"];

export const radius = (m: number) => .55 * Math.sqrt(m);

export function zufall(saat: number) {
  let a = saat | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface Loch {
  id: number; name: string; bot: boolean; x: number; y: number; vx: number; vy: number; m: number; zx: number; zy: number;
  jet: boolean; /** Sekunden bis zur Rückkehr */ tot: number; schutz: number; hoch: number; beute: number; staub: number;
}
/** Kennung, x, y, Masse, 1 = Schutz + 2 = Jet */
export type Lage = [number, number, number, number, number];
export type Ereignis =
  | ["+", number, number, number, number] | ["-", number, number] | ["f", number, number, number, number, number]
  | ["r", number] | ["w", number, number] | ["n", number, number] | ["wer", Record<string, [string, boolean]>];

const rund = (x: number, n = 100) => Math.round(x * n) / n;
const zelle = (i: number, j: number) => i * 1000 + j;

export class Welt {
  loecher = new Map<number, Loch>(); sterne = new Map<number, [number, number, number]>(); neu: Ereignis[] = [];
  takt = 0; nova: [number, number, number] | null = null; weit = WEIT;
  private rng: () => number; private dicht: number; private zellen = new Map<number, number[]>(); private nr = 0; private novaIn = NOVA_ALLE; private vorrat = 0;

  constructor(saat = 1, sterne = STERNE) { this.rng = zufall(saat); this.dicht = sterne / (WEIT * WEIT); for (let i = 0; i < sterne; i++) this.stern(); this.neu = []; }

  private ort(rand: number): [number, number] {
    for (;;) { const x = this.rng() * 2 - 1, y = this.rng() * 2 - 1; if (x * x + y * y <= 1) return [x * (this.weit - rand), y * (this.weit - rand)]; }
  }
  setze(x: number, y: number, art: number) {
    const i = ++this.nr, k = zelle(Math.floor(x / ZELLE), Math.floor(y / ZELLE)), z = this.zellen.get(k);
    this.sterne.set(i, [x, y, art]); if (z) z.push(i); else this.zellen.set(k, [i]);
    this.neu.push(["+", i, rund(x), rund(y), art]);
  }
  private stern() { const w = this.rng(), art = w < .62 ? 0 : w < .9 ? 1 : w < .985 ? 2 : 3, [x, y] = this.ort(2); this.setze(x, y, art); }
  private weg(i: number) { const [x, y] = this.sterne.get(i)!; this.sterne.delete(i); const z = this.zellen.get(zelle(Math.floor(x / ZELLE), Math.floor(y / ZELLE)))!; z.splice(z.indexOf(i), 1); }

  dazu(name: string, bot = false): Loch {
    const q: Loch = { id: ++this.nr, name, bot, x: 0, y: 0, vx: 0, vy: 0, m: START, zx: 0, zy: 0, jet: false, tot: 0, schutz: 3, hoch: START, beute: 0, staub: 0 };
    this.loecher.set(q.id, q); this.erscheine(q); return q;
  }
  private erscheine(q: Loch) {
    let ort: [number, number] = [0, 0], weit = -1;
    for (let i = 0; i < 8; i++) {
      const [x, y] = this.ort(12); let d = 1000, erst = true;
      for (const o of this.loecher.values()) if (o !== q && o.tot <= 0) { const a = o.x - x, b = o.y - y, e = Math.sqrt(a * a + b * b) - radius(o.m); if (erst || e < d) d = e; erst = false; }
      if (d > weit) { ort = [x, y]; weit = d; }
    }
    [q.x, q.y] = ort; q.vx = q.vy = q.staub = 0; q.m = START; q.tot = 0; q.schutz = 3;
  }
  botsAuf(anzahl: number) {
    const bots = [...this.loecher.values()].filter(q => q.bot), soll = Math.max(0, Math.min(BOTS.length, anzahl - (this.loecher.size - bots.length)));
    for (const q of bots.slice(soll)) this.loecher.delete(q.id);
    for (const n of BOTS.filter(n => !bots.some(b => b.name === n)).slice(0, Math.max(0, soll - bots.length))) this.dazu(n, true);
  }

  schritt(dt = TAKT) {
    this.takt++;
    const ziel = Math.min(WEIT_HOECHSTENS, WEIT * Math.sqrt(Math.max(1, this.loecher.size / PLATZ)));
    this.weit += Math.max(-1, Math.min(1, ziel - this.weit)) * dt * 4;
    if (ziel < this.weit && this.takt % 15 === 0) for (const [i, [x, y]] of [...this.sterne]) if (x * x + y * y > this.weit * this.weit) { this.weg(i); this.neu.push(["-", i, 0]); }
    const leben = [...this.loecher.values()].filter(q => q.tot <= 0);
    for (const q of leben) if (q.bot && (this.takt + q.id) % 5 === 0) this.denke(q, leben);
    for (const q of leben) this.bewege(q, leben, dt);
    for (const q of leben) this.frissSterne(q);
    this.frissLoecher(leben);
    for (const q of this.loecher.values()) if (q.tot > 0) { q.tot -= dt; if (q.tot <= 0) { this.erscheine(q); this.neu.push(["r", q.id]); } }
    this.novae(dt);
    this.vorrat = Math.min(3, this.vorrat + (NACHSCHUB + NACHSCHUB_JE * this.loecher.size) * dt);
    while (this.vorrat >= 1) { this.vorrat--; if (this.sterne.size < this.dicht * this.weit * this.weit) this.stern(); }
  }
  private bewege(q: Loch, leben: Loch[], dt: number) {
    const s = Math.sqrt(Math.sqrt(Math.sqrt(Math.sqrt(q.m / START)))), jet = q.jet && q.m > 14; let tempo = 15 / (s * s * s);
    if (jet) { const ab = q.m * .07 * dt; q.m -= ab; q.staub += ab; tempo *= 1.85; }
    q.vx += (q.zx * tempo - q.vx) * Math.min(1, dt * 3.2); q.vy += (q.zy * tempo - q.vy) * Math.min(1, dt * 3.2);
    const r = radius(q.m);
    if (jet && q.staub >= .5) {
      q.staub -= .5; const v = Math.sqrt(q.vx * q.vx + q.vy * q.vy);
      if (v > 1) { const x = q.x - q.vx / v * (r * 1.5 + 2.2), y = q.y - q.vy / v * (r * 1.5 + 2.2); if (x * x + y * y < this.weit * this.weit) this.setze(x, y, STAUB); }
    }
    for (const o of leben) if (o.m > q.m * VORTEIL && q.schutz <= 0) {
      const dx = o.x - q.x, dy = o.y - q.y, weit = 3.5 * radius(o.m), d = Math.sqrt(dx * dx + dy * dy);
      if (d > .01 && d < weit) { const zug = ZUG * (1 - d / weit) * dt; q.x += dx / d * zug; q.y += dy / d * zug; }
    }
    q.x += q.vx * dt; q.y += q.vy * dt;
    const d = Math.sqrt(q.x * q.x + q.y * q.y); if (d > this.weit) { q.x *= this.weit / d; q.y *= this.weit / d; }
    if (q.m > 60) q.m -= (q.m - 60) * SCHWUND * dt;
    q.schutz = Math.max(0, q.schutz - dt); q.hoch = Math.max(q.hoch, q.m);
  }
  private frissSterne(q: Loch) {
    const f = 1.5 * radius(q.m) + .4;
    for (let i = Math.floor((q.x - f) / ZELLE); i <= Math.floor((q.x + f) / ZELLE); i++) for (let j = Math.floor((q.y - f) / ZELLE); j <= Math.floor((q.y + f) / ZELLE); j++)
      for (const s of [...this.zellen.get(zelle(i, j)) ?? []]) { const [x, y, art] = this.sterne.get(s)!; if ((x - q.x) * (x - q.x) + (y - q.y) * (y - q.y) < f * f) { this.weg(s); q.m += WERT[art]; this.neu.push(["-", s, q.id]); } }
  }
  private frissLoecher(leben: Loch[]) {
    const reihe = [...leben].sort((a, b) => b.m - a.m || a.id - b.id);
    for (const a of reihe) if (a.tot <= 0) for (const b of reihe) {
      if (b.tot > 0 || b.schutz > 0 || a.m <= b.m * VORTEIL) continue;
      const w = radius(a.m) + .2 * radius(b.m);
      if ((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < w * w) { a.m += b.m * BLEIBT; a.beute++; b.tot = 3; b.jet = false; this.neu.push(["f", a.id, b.id, rund(b.x), rund(b.y), Math.round(b.m)]); }
    }
  }
  private novae(dt: number) {
    if (!this.nova) { this.novaIn -= dt; if (this.novaIn <= 0) { const [x, y] = this.ort(20); this.nova = [NOVA_WARNUNG, x, y]; this.neu.push(["w", rund(x), rund(y)]); } return; }
    this.nova[0] -= dt; if (this.nova[0] > 0) return;
    const [, x, y] = this.nova; this.nova = null; this.novaIn = NOVA_ALLE; this.neu.push(["n", rund(x), rund(y)]);
    for (const q of this.loecher.values()) { const dx = q.x - x, dy = q.y - y, d = Math.sqrt(dx * dx + dy * dy); if (q.tot <= 0 && d > .01 && d < NOVA_WEIT) { const s = 55 * (1 - d / NOVA_WEIT); q.vx += dx / d * s; q.vy += dy / d * s; } }
    for (let i = 0; i < 14; i++) { const a = x + (this.rng() * 2 - 1) * 9, b = y + (this.rng() * 2 - 1) * 9; if (a * a + b * b < this.weit * this.weit) this.setze(a, b, 1); }
  }
  private denke(q: Loch, leben: Loch[]) {
    const r = radius(q.m); let gefahr: Loch | null = null, nah = 1e9, beute: Loch | null = null, jagd = 1e9;
    for (const o of leben) {
      if (o === q) continue; const d = Math.sqrt((o.x - q.x) * (o.x - q.x) + (o.y - q.y) * (o.y - q.y));
      if (o.m > q.m * VORTEIL && d < 2.3 * radius(o.m) + 4 && d < nah) { gefahr = o; nah = d; }
      if (q.m > 25 && q.m > o.m * 1.35 && o.schutz <= 0 && d < r + 16 && d < jagd) { beute = o; jagd = d; }
    }
    q.jet = false; let zx: number, zy: number;
    if (gefahr) { zx = q.x - gefahr.x - q.x * .12; zy = q.y - gefahr.y - q.y * .12; q.jet = q.m > 20 && nah < 1.6 * radius(gefahr.m); }
    else if (beute) { zx = beute.x - q.x; zy = beute.y - q.y; q.jet = q.m > 40 && r < jagd && jagd < r + 9; }
    else {
      zx = -q.x; zy = -q.y; let bester = 0; const ci = Math.floor(q.x / ZELLE), cj = Math.floor(q.y / ZELLE);
      for (let i = ci - 2; i < ci + 3; i++) for (let j = cj - 2; j < cj + 3; j++) for (const s of this.zellen.get(zelle(i, j)) ?? []) {
        const [x, y, art] = this.sterne.get(s)!, w = WERT[art] / (Math.sqrt((x - q.x) * (x - q.x) + (y - q.y) * (y - q.y)) + 2); if (w > bester) { bester = w; zx = x - q.x; zy = y - q.y; }
      }
    }
    const d = Math.sqrt(zx * zx + zy * zy); q.zx = d > .01 ? zx / d : 0; q.zy = d > .01 ? zy / d : 0;
  }
  lage(): Lage[] { return [...this.loecher.values()].filter(q => q.tot <= 0).map(q => [q.id, rund(q.x), rund(q.y), rund(q.m, 10), (q.schutz > 0 ? 1 : 0) + (q.jet && q.m > 14 ? 2 : 0)]); }
}
