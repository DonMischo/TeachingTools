/**
 * Papierrelief: macht aus der glatten Landschaft gestapelte Schichten mit scharfen Kanten. Jedes Dreieck des Rasters wird
 * an den Höhenlinien zerschnitten; zwischen zwei Linien liegt ein ebenes Blatt, an jeder Linie steht eine Papierkante.
 */
import { X, Z, type Landschaft } from "./landschaft";

/** Dicke einer Papierschicht in der Szene */
export const LAGE = .15;
/** Schichtgrenzen liegen etwas unter den ganzen Zahlen, damit ein Talboden bei 0 nicht zwischen zwei Blättern flackert */
export const RUND = .35;
export const NX = 104, NZ = 76;
export const blatt = (h: number) => Math.floor(h + RUND);

export class Relief {
  orte = new Float32Array(3 * 150000); normalen = new Float32Array(3 * 150000); ecken = 0;
  /** glatte Höhen (mit RUND) auf dem ganzen Raster, für Schatten und Kanten im Shader */
  readonly feld = new Float32Array((NX + 1) * (NZ + 1));
  private g: [number, number] = [0, 0];

  constructor(private land: Landschaft) {}
  nimm(land: Landschaft) { this.land = land; }

  private ecke(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    if (this.ecken * 3 + 3 > this.orte.length) { const o = new Float32Array(this.orte.length * 2), n = new Float32Array(o.length); o.set(this.orte); n.set(this.normalen); this.orte = o; this.normalen = n; }
    const i = this.ecken++ * 3; this.orte[i] = x; this.orte[i + 1] = y; this.orte[i + 2] = z; this.normalen[i] = nx; this.normalen[i + 1] = ny; this.normalen[i + 2] = nz;
  }
  /** Viereck a-b am Fuß `u` und am Kopf `o`, Vorderseite nach (nx, nz) */
  private wand(ax: number, az: number, bx: number, bz: number, u: number, o: number, na: [number, number], nb: [number, number]) {
    // Umlaufsinn so, dass die Vorderseite zur Normalen zeigt
    if ((bz - az) * (na[0] + nb[0]) - (bx - ax) * (na[1] + nb[1]) > 0) { [ax, bx] = [bx, ax]; [az, bz] = [bz, az]; [na, nb] = [nb, na]; }
    this.ecke(ax, u, az, na[0], 0, na[1]); this.ecke(bx, u, bz, nb[0], 0, nb[1]); this.ecke(bx, o, bz, nb[0], 0, nb[1]);
    this.ecke(ax, u, az, na[0], 0, na[1]); this.ecke(bx, o, bz, nb[0], 0, nb[1]); this.ecke(ax, o, az, na[0], 0, na[1]);
  }
  private bergab(x: number, z: number): [number, number] { this.land.gefaelle(x, z, this.g); const l = Math.hypot(this.g[0], this.g[1]) || 1; return [-this.g[0] / l, -this.g[1] / l]; }

  /** Neu schneiden; alles vor `schnitt` (z größer) fällt weg. `grund` = unterstes Blatt */
  baue(schnitt: number, grund: number) {
    this.ecken = 0; const { land, feld } = this, dx = 2 * X / NX, dz = 2 * Z / NZ, B = NX + 1;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) feld[j * B + i] = land.sichtbar(-X + i * dx, -Z + j * dz) + RUND;
    const reihen = Math.min(NZ, Math.ceil((schnitt + Z) / dz - 1e-6)), vorn = new Float32Array(B); for (let i = 0; i <= NX; i++) vorn[i] = land.sichtbar(-X + i * dx, schnitt) + RUND;
    const h = (i: number, j: number) => j === reihen ? vorn[i] : feld[j * B + i], zz = (j: number) => j === reihen ? schnitt : -Z + j * dz;
    for (let j = 0; j < reihen; j++) for (let i = 0; i < NX; i++) {
      const x0 = -X + i * dx, x1 = x0 + dx, z0 = zz(j), z1 = zz(j + 1), a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
      this.dreieck([x0, z0, a, x0, z1, c, x1, z1, d]); this.dreieck([x0, z0, a, x1, z1, d, x1, z0, b]);
    }
    const fuss = grund * LAGE;
    for (let i = 0; i < NX; i++) { const x = -X + i * dx; this.seite(x, schnitt, x + dx, schnitt, h(i, reihen), h(i + 1, reihen), fuss, [0, 1]); this.seite(x, -Z, x + dx, -Z, h(i, 0), h(i + 1, 0), fuss, [0, -1]); }
    for (let j = 0; j < reihen; j++) { this.seite(-X, zz(j), -X, zz(j + 1), h(0, j), h(0, j + 1), fuss, [-1, 0]); this.seite(X, zz(j), X, zz(j + 1), h(NX, j), h(NX, j + 1), fuss, [1, 0]); }
  }

  private dreieck(p: number[]) {
    const lo = Math.floor(Math.min(p[2], p[5], p[8])), hi = Math.floor(Math.max(p[2], p[5], p[8]));
    if (lo === hi) { for (let k = 0; k < 9; k += 3) this.ecke(p[k], lo * LAGE, p[k + 1], 0, 1, 0); return; }
    let rest = p;
    for (let k = lo; k <= hi && rest.length >= 9; k++) {
      // Was unter der nächsten Linie liegt, gehört zu Blatt k; der Rest wandert eine Schicht höher
      const unten: number[] = [], oben: number[] = [], linie: number[] = [], g = k + 1;
      for (let m = 0; m < rest.length; m += 3) {
        const q = (m + 3) % rest.length, h0 = rest[m + 2], h1 = rest[q + 2]; (h0 < g ? unten : oben).push(rest[m], rest[m + 1], h0);
        if (h0 < g !== h1 < g) { const t = (g - h0) / (h1 - h0), x = rest[m] + t * (rest[q] - rest[m]), z = rest[m + 1] + t * (rest[q + 1] - rest[m + 1]); unten.push(x, z, g); oben.push(x, z, g); linie.push(x, z); }
      }
      for (let m = 3; m + 3 < unten.length; m += 3) { this.ecke(unten[0], k * LAGE, unten[1], 0, 1, 0); this.ecke(unten[m], k * LAGE, unten[m + 1], 0, 1, 0); this.ecke(unten[m + 3], k * LAGE, unten[m + 4], 0, 1, 0); }
      if (linie.length === 4) this.wand(linie[0], linie[1], linie[2], linie[3], k * LAGE, g * LAGE, this.bergab(linie[0], linie[1]), this.bergab(linie[2], linie[3]));
      rest = oben;
    }
  }
  /** Schnittkante am Rand, treppenförmig wie die Blätter darüber */
  private seite(ax: number, az: number, bx: number, bz: number, ha: number, hb: number, fuss: number, n: [number, number]) {
    let t0 = 0; const stufen: number[] = []; if (Math.floor(ha) !== Math.floor(hb)) { const [u, o] = ha < hb ? [ha, hb] : [hb, ha]; for (let k = Math.floor(u) + 1; k <= o; k++) stufen.push((k - ha) / (hb - ha)); stufen.sort((p, q) => p - q); }
    for (const t of [...stufen, 1]) { if (t > t0) { const m = (t + t0) / 2, k = Math.floor(ha + (hb - ha) * m); this.wand(ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t, az + (bz - az) * t, fuss, k * LAGE, n, n); } t0 = t; }
  }
}
