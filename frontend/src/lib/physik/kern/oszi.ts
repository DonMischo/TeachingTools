/**
 * Das Oszilloskop: die Spannung über der Zeit, wie sie am Messpunkt wirklich war.
 *
 * Es ist ein Bauteil mit zwei Anschlüssen, das den Stromkreis kaum belastet
 * (10 MΩ), und es misst die Spannung zwischen ihnen, U = V(rechts) − V(links).
 * Ein zweiter Kanal ist der **Tastkopf**: dasselbe in klein, ohne Bildschirm.
 * Das Oszilloskop zeigt den ersten Tastkopf im Aufbau als Kanal 2.
 *
 * Der Stromkreis rechnet in Teilschritten und gibt jede Spannung an die Proben
 * weiter; hier landen sie in einem Ringspeicher. Daraus entstehen:
 *
 * - **das Bild:** 10 Teilungen breit, die Zeitbasis in s je Teilung. Mit dem
 *   Trigger steht das Bild still: es beginnt bei einer steigenden Flanke durch
 *   den Triggerpegel, eine Teilung davor, wie am echten Gerät.
 * - **die Zahlen:** Frequenz und Periode aus den steigenden Nulldurchgängen der
 *   Mittellinie, U_ss, U_eff und der Mittelwert über ganze Perioden, und bei zwei
 *   Kanälen die Phasenverschiebung Δφ = 360° · Δt / T.
 * - **XY:** Kanal 1 gegen Kanal 2 statt gegen die Zeit — die Lissajous-Figur,
 *   an der man die Phase als Ellipse sieht.
 *
 * Die Wechselspannung des Labors läuft in Zeitlupe (0,2 bis 5 Hz), das Bild
 * deshalb auch: 0,2 s je Teilung sind zwei Perioden einer 1-Hz-Spannung.
 */
import type { Aufbau, Teil } from "./modell";

/** Spalten des Bildes. */
export const SPALTEN = 400;
/** Wie viele Proben der Ringspeicher je Kanal hält. */
const KAPAZITAET = 8192;
/** Teilungen je Bildbreite. */
export const TEILUNGEN = 10;
/** Wie lange zurück Frequenz und Pegel gesucht werden, in s. */
const SUCHFENSTER = 8;

export interface OsziBild {
  /** Kanal 1 und 2 in Volt, je Spalte; NaN, wo noch nichts aufgezeichnet war. */
  ch1: Float32Array;
  ch2: Float32Array | null;
  /** Hat der Trigger gegriffen (das Bild steht), oder läuft es durch. */
  ausgeloest: boolean;
  zeitbasis: number;
  volt1: number;
  volt2: number;
  xy: boolean;
  ac: boolean;
  trigger: number;
  /** Frequenz und Periode, wenn die Spannung schwingt (mindestens zwei Perioden aufgezeichnet). */
  f: number | null;
  periode: number | null;
  /** Spitze-Spitze, Effektivwert und Mittelwert von Kanal 1 über ganze Perioden. */
  upp: number;
  ueff: number;
  mittel: number;
  /** Dasselbe für Kanal 2, oder null ohne Tastkopf. */
  upp2: number | null;
  ueff2: number | null;
  /** Phasenverschiebung von Kanal 2 gegen Kanal 1 in Grad (positiv: Kanal 2 kommt später), oder null. */
  phase: number | null;
  /** Wie viele Perioden schon aufgezeichnet sind. */
  perioden: number;
}

class Ring {
  readonly v = new Float32Array(KAPAZITAET);
  /** Wie viele Proben insgesamt geschrieben wurden. */
  n = 0;
  schreibe(x: number) { this.v[this.n % KAPAZITAET] = x; this.n++; }
  /** Die Probe mit dieser Nummer — oder NaN, wenn sie nie da war oder schon überschrieben ist. */
  hole(i: number): number {
    return i < 0 || i >= this.n || i < this.n - KAPAZITAET ? NaN : this.v[i % KAPAZITAET];
  }
}

export class Oszis {
  private readonly oszis: Teil[];
  private readonly sonden: Teil[];
  private readonly ringe = new Map<string, Ring>();
  private readonly bilder = new Map<string, OsziBild>();
  /** Zeit zwischen zwei Proben in s. */
  private h = 0;

  constructor(aufbau: Aufbau) {
    this.oszis = aufbau.teile.filter(t => t.art === "oszilloskop");
    this.sonden = aufbau.teile.filter(t => t.art === "tastkopf");
    for (const t of [...this.oszis, ...this.sonden]) this.ringe.set(t.id, new Ring());
  }

  get leer(): boolean { return this.oszis.length === 0 && this.sonden.length === 0; }

  /** Die Teile, deren Spannung aufgezeichnet werden muss. */
  get proben(): string[] { return [...this.oszis, ...this.sonden].map(t => t.id); }

  /**
   * Ein Takt. `proben` liefert die Spannungen der Teilschritte dieses Takts; `wert` die Bedienwerte.
   */
  rechne(dt: number, proben: (id: string) => number[], wert: (id: string, k: string) => number | undefined): void {
    for (const t of [...this.oszis, ...this.sonden]) {
      const p = proben(t.id);
      if (p.length === 0) continue;
      this.h = dt / p.length;
      const r = this.ringe.get(t.id)!;
      for (const x of p) r.schreibe(x);
    }
    for (const t of this.oszis) {
      if ((wert(t.id, "halt") ?? t.werte.halt ?? 0) > 0.5 && this.bilder.has(t.id)) continue;
      this.bilder.set(t.id, this.bild(t, wert));
    }
  }

  oszi(id: string): OsziBild | undefined { return this.bilder.get(id); }

  private bild(t: Teil, wert: (id: string, k: string) => number | undefined): OsziBild {
    const v = (k: string, d: number) => wert(t.id, k) ?? t.werte[k] ?? d;
    const r1 = this.ringe.get(t.id)!;
    const sonde = this.sonden[0];
    const r2 = sonde ? this.ringe.get(sonde.id)! : null;
    const h = this.h || 1 / 60;
    const jetzt = r1.n;
    const zeitbasis = v("zeitbasis", 0.2), volt1 = v("volt", 2), volt2 = v("volt2", 2);
    const xy = v("modus", 0) > 0.5, ac = v("kopplung", 0) > 0.5, trigger = v("trigger", 0);
    const fenster = zeitbasis * TEILUNGEN;

    // Die Zahlen: aus ganzen Perioden.
    const m1 = messe(r1, h, jetzt);
    const m2 = r2 ? messe(r2, h, r2.n) : null;
    const T = m1.periode;
    let phase: number | null = null;
    if (m2 && T && m1.letzte !== null && m2.kreuzungen.length > 0) {
      // Die Flanke von Kanal 2, die der letzten von Kanal 1 am nächsten liegt.
      const t1 = m1.letzte;
      let dt = m2.kreuzungen.reduce((best, c) => Math.abs(c - t1) < Math.abs(best - t1) ? c : best, m2.kreuzungen[0]) - t1;
      dt -= T * Math.round(dt / T);
      phase = (360 * dt) / T;
    }

    // Das Bild: ein Zeitfenster aus dem Speicher auf SPALTEN Punkte.
    const mitte = ac ? m1.mittel : 0;
    let start = jetzt - 1 - Math.round(fenster / h);
    let ausgeloest = false;
    if (!xy) {
      // Der letzte Trigger, nach dem noch ein ganzes Bild Platz hat; eine Teilung davor ist der Anfang.
      const vor = Math.round(zeitbasis / h), lang = Math.round(fenster / h);
      for (let i = jetzt - 1; i > Math.max(1, jetzt - KAPAZITAET + vor); i--) {
        const a = r1.hole(i - 1) - mitte, b = r1.hole(i) - mitte;
        if (a < trigger && b >= trigger && i - vor + lang <= jetzt - 1) { start = i - vor; ausgeloest = true; break; }
      }
    }
    const ch = (r: Ring, abzug: number) => {
      const out = new Float32Array(SPALTEN);
      const n = r.n;
      const lang = Math.round(fenster / h);
      // Im XY-Betrieb und ohne Trigger zählt das neueste Fenster; Kanal 2 hat denselben Takt wie Kanal 1.
      const s0 = n === jetzt ? start : start + (n - jetzt);
      for (let k = 0; k < SPALTEN; k++) {
        const x = s0 + (k * lang) / (SPALTEN - 1);
        const i = Math.floor(x), f = x - i;
        const a = r.hole(i), b = r.hole(i + 1);
        out[k] = Number.isNaN(a) ? NaN : (Number.isNaN(b) ? a : a + (b - a) * f) - abzug;
      }
      return out;
    };
    const ch1 = ch(r1, mitte);
    const ch2 = r2 ? ch(r2, ac ? (m2?.mittel ?? 0) : 0) : null;

    return {
      ch1, ch2, ausgeloest, zeitbasis, volt1, volt2, xy, ac, trigger,
      f: T ? 1 / T : null, periode: T,
      upp: m1.upp, ueff: m1.ueff, mittel: m1.mittel,
      upp2: m2 ? m2.upp : null, ueff2: m2 ? m2.ueff : null,
      phase, perioden: m1.perioden,
    };
  }
}

interface Messwerte {
  periode: number | null;
  /** Zeit der letzten steigenden Flanke durch die Mittellinie, in s. */
  letzte: number | null;
  kreuzungen: number[];
  perioden: number;
  upp: number;
  ueff: number;
  mittel: number;
}

/** Frequenz und Pegel eines Kanals aus seinen letzten Sekunden. */
function messe(r: Ring, h: number, jetzt: number): Messwerte {
  const von = Math.max(0, jetzt - Math.round(SUCHFENSTER / h), r.n - KAPAZITAET);
  let lo = Infinity, hi = -Infinity;
  for (let i = von; i < jetzt; i++) { const x = r.hole(i); if (x < lo) lo = x; if (x > hi) hi = x; }
  if (!(hi >= lo)) return { periode: null, letzte: null, kreuzungen: [], perioden: 0, upp: 0, ueff: 0, mittel: 0 };
  const mitte = (hi + lo) / 2, amp = (hi - lo) / 2;
  // Steigende Flanken durch die Mittellinie, mit Schmitt-Trigger gegen Rauschen.
  const kreuzungen: number[] = [];
  let tief = false;
  for (let i = von; i < jetzt; i++) {
    const x = r.hole(i);
    if (x < mitte - 0.1 * amp) tief = true;
    else if (tief && x >= mitte) {
      const a = r.hole(i - 1);
      kreuzungen.push((i - 1 + (mitte - a) / Math.max(1e-12, x - a) + 1) * h);
      tief = false;
    }
  }
  const schwingt = amp > 1e-3 && kreuzungen.length >= 3;
  const nutz = kreuzungen.slice(-6);
  const periode = schwingt ? (nutz[nutz.length - 1] - nutz[0]) / (nutz.length - 1) : null;
  // Über ganze Perioden: von der letzten Flanke so viele Perioden zurück, wie aufgezeichnet sind (höchstens 4).
  let a = von, b = jetzt;
  if (periode) {
    const m = Math.min(4, nutz.length - 1);
    b = Math.round(nutz[nutz.length - 1] / h);
    a = Math.round((nutz[nutz.length - 1] - m * periode) / h);
  } else {
    a = Math.max(von, jetzt - Math.round(2 / h));
  }
  let s = 0, s2 = 0, n = 0, lo2 = Infinity, hi2 = -Infinity;
  for (let i = a; i < b; i++) {
    const x = r.hole(i);
    if (Number.isNaN(x)) continue;
    s += x; s2 += x * x; n++;
    if (x < lo2) lo2 = x;
    if (x > hi2) hi2 = x;
  }
  return {
    periode, letzte: nutz.length ? nutz[nutz.length - 1] : null, kreuzungen: nutz,
    perioden: schwingt ? kreuzungen.length - 1 : 0,
    upp: n ? hi2 - lo2 : 0, ueff: n ? Math.sqrt(s2 / n) : 0, mittel: n ? s / n : 0,
  };
}

/** Die Höhe des Bildes in Teilungen. */
export const TEILUNGEN_HOCH = 8;

export interface Spur { kanal: 1 | 2; punkte: [number, number][] }

/**
 * Die Linien des Bildes in Teilungen: x von −5 bis 5, y von −4 bis 4, y nach oben. Wo die
 * Spannung aus dem Bild läuft, wird sie bei ±4 Teilungen abgeschnitten; wo es noch nichts
 * aufgezeichnet gibt (NaN), reißt die Linie ab.
 */
export function osziSpuren(b: OsziBild): Spur[] {
  const halb = TEILUNGEN / 2, hoch = TEILUNGEN_HOCH / 2;
  const klemme = (x: number, g: number) => Math.max(-g, Math.min(g, x));
  const spuren: Spur[] = [];
  const bahn = (kanal: 1 | 2, xs: (k: number) => number, ys: (k: number) => number) => {
    let aktuell: Spur | null = null;
    for (let k = 0; k < SPALTEN; k++) {
      const x = xs(k), y = ys(k);
      if (!Number.isFinite(x) || !Number.isFinite(y)) { aktuell = null; continue; }
      if (!aktuell) { aktuell = { kanal, punkte: [] }; spuren.push(aktuell); }
      aktuell.punkte.push([klemme(x, halb), klemme(y, hoch)]);
    }
  };
  if (b.xy) {
    if (b.ch2) bahn(1, k => b.ch1[k] / b.volt1, k => b.ch2![k] / b.volt2);
  } else {
    const zeit = (k: number) => -halb + (k * TEILUNGEN) / (SPALTEN - 1);
    bahn(1, zeit, k => b.ch1[k] / b.volt1);
    if (b.ch2) bahn(2, zeit, k => b.ch2![k] / b.volt2);
  }
  return spuren;
}
