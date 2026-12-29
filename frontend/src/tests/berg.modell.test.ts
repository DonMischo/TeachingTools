/** Misst, was die Kugeln von selbst tun: Arrhenius, Boltzmann, Katalysator, Anzahl, Zünden. Fester Zufall. */
import { describe, expect, it } from "vitest";
import { Landschaft, PASS, PASS_KAT } from "@/lib/berg/landschaft";
import { MAX, Schar } from "@/lib/berg/teilchen";

const R = { ea: 5, dH: -3, eaKat: 3 };
/** Übergänge je Kugel im linken Tal und Sekunde; Angekommene zählen nicht mehr mit */
function rate(T: number, kat = false, sek = 60, seed = 3) {
  const s = new Schar({ reaktion: R, anzahl: MAX, temperatur: T, katalysator: kat, seed }); s.rechne(3); const h0 = s.hin; let links = 0, n = 0;
  for (let t = 0; t < sek; t += .5) { s.rechne(.5); links += s.n - s.drueben; n++; }
  return (s.hin - h0) / (links / n) / sek;
}
/** Theorie des Übergangszustands, aus der Landschaft ausgezählt: Anteil auf dem Kamm mal mittleres Tempo */
function theorie(T: number) {
  const l = new Landschaft(R), x0 = l.gipfel(PASS).x, d = .02; let oben = 0, tal = 0;
  for (let z = -2.3; z <= 2.3; z += d) { oben += Math.exp(-l.hoehe(x0, z) / T) * d; for (let x = -3.1; x < x0; x += d) tal += Math.exp(-l.hoehe(x, z) / T) * d * d; }
  return Math.sqrt(T / 2 / Math.PI) * oben / tal;
}

describe("Landschaft", () => {
  it("hat die eingestellten Höhen, mit und ohne Gefälle zwischen den Tälern", () => {
    for (const r of [R, { ea: 9, dH: 4, eaKat: 6 }, { ea: 5, dH: 0, eaKat: 3 }]) {
      const l = new Landschaft(r); l.auf = 1;
      expect(l.gipfel(PASS).e).toBeCloseTo(r.ea, 1); expect(l.gipfel(PASS_KAT).e).toBeCloseTo(r.eaKat, 1);
      expect(l.hoehe(-2.1, 0)).toBeCloseTo(0, 0); expect(l.hoehe(2.1, 0)).toBeCloseTo(r.dH, 0);
    }
  });
  it("rechnet das Gefälle passend zur Höhe", () => {
    const l = new Landschaft(R), g: [number, number] = [0, 0], d = 1e-5; l.auf = .6;
    for (const [x, z] of [[-1, .8], [.3, -1.2], [2.6, 2], [-.4, 0], [-2.7, -1.9]]) {
      l.gefaelle(x, z, g);
      expect(g[0]).toBeCloseTo((l.hoehe(x + d, z) - l.hoehe(x - d, z)) / 2 / d, 3); expect(g[1]).toBeCloseTo((l.hoehe(x, z + d) - l.hoehe(x, z - d)) / 2 / d, 3);
    }
  });
});

describe("Kugeln", () => {
  it("folgen Arrhenius: Das Tempo steigt mit der Temperatur so steil, wie es die Passhöhe verlangt", () => {
    const p = [1, 1.4, 2].map(T => ({ T, ist: rate(T, false, 60), soll: theorie(T) })), v = p.map(q => q.ist / q.soll);
    // Reibung bremst alle gleich: Das Verhältnis zur Theorie ist bei jeder Temperatur dasselbe, obwohl sich das Tempo verzehnfacht
    expect(p[2].ist / p[0].ist).toBeGreaterThan(8); for (const q of v) { expect(q / v[1]).toBeGreaterThan(.72); expect(q / v[1]).toBeLessThan(1.38); }
    const steigung = -Math.log(p[2].ist / p[0].ist) / (1 / 2 - 1); expect(Math.abs(steigung - R.ea)).toBeLessThan(1.3);
  }, 60000);
  it("landen im Gleichgewicht nach Boltzmann, der Katalysator ändert daran nichts", () => {
    const T = 2, r = { ea: 3.5, dH: -1.5, eaKat: 2 }, l = new Landschaft(r), seite = [0, 0];
    for (let x = -3.1; x <= 3.1; x += .02) for (let z = -2.3; z <= 2.3; z += .02) seite[x > 0 ? 1 : 0] += Math.exp(-l.hoehe(x, z) / T);
    const soll = seite[1] / (seite[0] + seite[1]); expect(soll).toBeCloseTo(1 / (1 + Math.exp(-1.5 / T)), 1);
    for (const kat of [false, true]) {
      const s = new Schar({ reaktion: r, anzahl: MAX, temperatur: T, katalysator: kat, seed: 5 }); s.rechne(kat ? 90 : 220); let m = 0;
      for (let i = 0; i < 60; i++) { s.rechne(1); m += s.drueben / s.n / 60; }
      expect(Math.abs(m - soll)).toBeLessThan(.04);
    }
  }, 60000);
  it("kommen mit Katalysator viel schneller hinüber, und zwar über den neuen Pass", () => {
    expect(rate(.8, true, 20)).toBeGreaterThan(4 * rate(.8, false, 60));
    const s = new Schar({ reaktion: R, anzahl: 400, temperatur: .8, katalysator: true, seed: 2 }); s.rechne(20); expect(s.ueberKat / s.hin).toBeGreaterThan(.8);
  }, 60000);
  it("brauchen für doppelt so viele Übergänge doppelt so viele Kugeln", () => {
    const zaehl = (n: number) => { const s = new Schar({ reaktion: R, anzahl: n, temperatur: 1.5, seed: 9 }); s.rechne(25); return s.hin; }, v = zaehl(600) / zaehl(300);
    expect(v).toBeGreaterThan(1.5); expect(v).toBeLessThan(2.6);
  }, 60000);
});
