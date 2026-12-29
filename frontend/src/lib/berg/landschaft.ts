/**
 * Die Landschaft einer Reaktion: Höhe = Energie, in Stufen (eine Stufe = eine Papierschicht).
 * Links (x < 0) das Tal der Ausgangsstoffe bei 0, rechts das Tal der Produkte bei `dH`, dazwischen ein Kamm mit zwei
 * Pässen: der übliche (z = +1, Höhe `ea`) und der des Katalysators (z = −1), der erst mit `auf` = 1 offen ist.
 * Stufen sind Modellwerte, keine kJ/mol: Mit echten Zahlen käme nie eine Kugel hinüber (docs/plan-berg.md, Abschnitt 4).
 */
export interface Reaktion {
  /** Aktivierungsenergie auf dem üblichen Weg */ ea: number;
  /** Höhenunterschied der Täler: negativ = exotherm */ dH: number;
  /** Passhöhe mit Katalysator */ eaKat: number;
}

export const X = 3.1, Z = 2.3;
export const PASS = 1, PASS_KAT = -1;
const BREIT = .85, RAND_X = 2.2, RAND_Z = 1.7, SENKE = .58, STEIL_X = 7, STEIL_Z = 9, HANG = 1.7;

const gauss = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
/** Übergang vom linken aufs rechte Talniveau */
const boden = (x: number, dH: number) => dH * (1 + Math.tanh(HANG * x)) / 2;

/** Kammhöhe, die über dem schrägen Boden genau die Passhöhe `soll` ergibt */
function kamm(soll: number, dH: number): number {
  const gipfel = (r: number) => { let m = -1e9; for (let x = -1.5; x <= 1.5; x += .02) m = Math.max(m, boden(x, dH) + r * gauss(x, BREIT)); return m; };
  let a = 0, b = 40;
  for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if (gipfel(m) < soll) a = m; else b = m; }
  return (a + b) / 2;
}

export class Landschaft {
  readonly spitze: number; private r1: number; private r2: number;
  /** 0 = Katalysatorpass zu, 1 = offen */
  auf = 0;
  constructor(readonly art: Reaktion) {
    this.spitze = 1.45 * art.ea + 3;
    this.r1 = kamm(art.ea, art.dH); this.r2 = kamm(art.eaKat, art.dH);
  }
  /** Energie an einer Stelle */
  hoehe(x: number, z: number): number { return this.innen(x, z) + this.rand(x, z); }
  /** Fürs Auge: Der Rand endet in einer gleichmäßigen Kante, statt in den Ecken in Türme auszulaufen */
  sichtbar(x: number, z: number): number { return this.innen(x, z) + Math.min(this.rand(x, z), 3.2); }
  private rand(x: number, z: number) { const ax = Math.max(0, Math.abs(x) - RAND_X), az = Math.max(0, Math.abs(z) - RAND_Z); return STEIL_X * ax * ax + STEIL_Z * az * az; }
  private innen(x: number, z: number): number {
    const s = this.spitze, r = s - (s - this.r1) * gauss(z - PASS, SENKE) - this.auf * (s - this.r2) * gauss(z - PASS_KAT, SENKE);
    return boden(x, this.art.dH) + r * gauss(x, BREIT);
  }
  /** Gefälle [dV/dx, dV/dz] */
  gefaelle(x: number, z: number, aus: Float64Array | [number, number]) {
    const s = this.spitze, g1 = (s - this.r1) * gauss(z - PASS, SENKE), g2 = this.auf * (s - this.r2) * gauss(z - PASS_KAT, SENKE), gx = gauss(x, BREIT), c = Math.cosh(HANG * x);
    const ax = Math.max(0, Math.abs(x) - RAND_X) * Math.sign(x), az = Math.max(0, Math.abs(z) - RAND_Z) * Math.sign(z);
    aus[0] = this.art.dH * HANG / (2 * c * c) - (s - g1 - g2) * gx * 2 * x / (BREIT * BREIT) + 2 * STEIL_X * ax;
    aus[1] = gx * 2 * (g1 * (z - PASS) + g2 * (z - PASS_KAT)) / (SENKE * SENKE) + 2 * STEIL_Z * az;
  }
  /** Höhenlinie entlang eines Passes: das Energiediagramm */
  profil(z: number, n = 121): [number, number][] {
    return Array.from({ length: n }, (_, i) => { const x = -RAND_X - .5 + (2 * RAND_X + 1) * i / (n - 1); return [x, this.hoehe(x, z)]; });
  }
  /** höchster Punkt auf dem Weg über einen Pass */
  gipfel(z: number): { x: number; e: number } {
    let b = { x: 0, e: -1e9 };
    for (let x = -1.5; x <= 1.5; x += .01) { const e = this.hoehe(x, z); if (e > b.e) b = { x, e }; }
    return b;
  }
}
