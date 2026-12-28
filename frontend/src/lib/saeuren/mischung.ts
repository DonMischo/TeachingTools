/**
 * Flüssigkeit im Kolben als Gitter: Jede Zelle weiß, welcher Anteil dort Maßlösung ist. Ein Tropfen zieht
 * Schlieren, der Rührfisch wälzt um. So sieht man, was man im Labor sieht: Kurz vor dem Umschlag färbt sich
 * die Stelle, an der der Tropfen landet, und wird beim Rühren wieder farblos.
 *
 * Die Strömung ist vorgegeben (zwei Walzen plus Wirbel), der Anteil wandert mit ihr. Danach wird die Summe
 * auf die echte Zugabe gebracht, damit nichts verloren geht.
 */
const klemme = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export class Mischung {
  readonly w: number;
  readonly h: number;
  feld: Float32Array;
  private neu: Float32Array;
  private zeit = 0;
  /** Nachlauf der letzten Tropfen: treibt die Schliere nach unten */
  private stoss = 0;
  private anteil = 0;

  constructor(w = 60, h = 44) {
    this.w = w; this.h = h;
    this.feld = new Float32Array(w * h);
    this.neu = new Float32Array(w * h);
  }

  /** Alles gleich verteilt (Neustart, Sprung mit dem Regler). */
  setze(anteil: number) { this.anteil = anteil; this.feld.fill(anteil); this.stoss = 0; }

  /** Der Anteil im ganzen Kolben steigt auf `anteil`; das Neue steht zuerst oben in der Mitte. */
  tropfen(anteil: number) {
    let fehlt = (anteil - this.anteil) * this.w * this.h;
    this.anteil = anteil;
    this.stoss = Math.min(1.4, this.stoss + 0.5);
    const cx = (this.w - 1) / 2 + Math.sin(this.zeit * 7) * 1.2;
    for (let r = 1; fehlt > 1e-6 && r < this.w; r++) {
      for (let y = 0; y <= Math.min(r, this.h - 1); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(this.w - 1, cx + r); x++) {
        if ((x - cx) ** 2 + (y - 1) ** 2 > r * r) continue;
        const i = y * this.w + x, platz = Math.min(fehlt, (1 - this.feld[i]) * 0.5);
        this.feld[i] += platz; fehlt -= platz;
      }
    }
  }

  /** Geschwindigkeit in Gitterbreiten je Sekunde an der Stelle u, v ∈ [0, 1]. */
  private strom(u: number, v: number, ruehren: number): [number, number] {
    const t = this.zeit, pi = Math.PI;
    const a = 0.012 + 0.2 * ruehren;
    // Zwei Walzen: in der Mitte abwärts, an den Wänden hoch
    let vx = -a * Math.sin(2 * pi * u) * Math.cos(pi * v) * pi * 0.5;
    let vy = a * Math.cos(2 * pi * (u - 0.5)) * Math.sin(pi * v) * pi;
    const b = 0.008 + 0.16 * ruehren;
    vx += b * Math.sin(7 * v + 1.7 * t) * Math.cos(5 * u - 0.9 * t);
    vy += b * Math.sin(6 * u - 1.3 * t) * Math.cos(4 * v + 1.1 * t);
    if (this.stoss > 0.01) {
      const d = (u - 0.5 - 0.05 * Math.sin(5 * v + 3 * t)) / 0.09;
      vy += this.stoss * 0.55 * Math.exp(-d * d) * (1 - v);
    }
    return [vx, vy];
  }

  schritt(dt: number, ruehren: number) {
    const { w, h, feld, neu } = this;
    this.zeit += dt;
    this.stoss *= Math.exp(-1.6 * dt);
    let summe = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [vx, vy] = this.strom(x / (w - 1), y / (h - 1), ruehren);
      const px = klemme(x - vx * dt * w, 0, w - 1.001), py = klemme(y - vy * dt * h, 0, h - 1.001);
      const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy, i = iy * w + ix;
      const wert = (feld[i] * (1 - fx) + feld[i + 1] * fx) * (1 - fy) + (feld[i + w] * (1 - fx) + feld[i + w + 1] * fx) * fy;
      neu[y * w + x] = wert; summe += wert;
    }
    // Vermischen im Kleinen, das das Gitter nicht zeigen kann, und die Summe geradeziehen
    const misch = 1 - Math.exp(-(0.03 + 1.5 * ruehren) * dt);
    const f = summe > 1e-9 ? (this.anteil * w * h) / summe : 0;
    for (let i = 0; i < neu.length; i++) {
      const x = f ? neu[i] * f : this.anteil;
      neu[i] = klemme(x + (this.anteil - x) * misch, 0, 1);
    }
    this.feld = neu; this.neu = feld;
  }

  /** Größte Abweichung vom Mittel: 0 = fertig gemischt. */
  unruhe(): number {
    let m = 0;
    for (const x of this.feld) m = Math.max(m, Math.abs(x - this.anteil));
    return m;
  }

  mittel(): number { return this.feld.reduce((a, b) => a + b, 0) / this.feld.length; }
}
