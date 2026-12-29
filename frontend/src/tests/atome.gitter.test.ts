/** Metallgitter gegen Ionengitter, Legierungen, Strom; Salz, Zucker und Ethanol in Wasser. */
import { describe, expect, it } from "vitest";
import {
  eingerastet, elektronOrt, fremdPlaetze, gleitkraft, ladung, leitfaehig, metall, neueElektronen, neueProbe, platz, SCHICHTEN, schrittElektronen, schrittProbe, SPALTEN,
} from "@/lib/atome/metall";
import { ausrichtung, BOX, freieIonen, geloest, giesseWasser, HALB, huelle, leitwert, MASS, neueLoesung, schrittLoesung, type Loesung } from "@/lib/atome/loesen";
import { glut } from "@/lib/bausteine/leitfaehigkeit";

const zufall = (s = 7) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

describe("Schieben", () => {
  const ziehe = (art: "metall" | "salz", bis: number, tau = 1) => { const p = neueProbe(art); for (let i = 0; i < 300; i++) { p.zug = Math.min(bis, i * 0.02); schrittProbe(p, 1 / 60, tau); } return p; };
  it("Metall: eine Schicht rutscht um genau einen Platz, das Gitter ist danach wieder heil", () => {
    const p = ziehe("metall", 1.2);
    expect(p.gerutscht).toBe(1); expect(p.riss).toBeNull();
    p.zug = null;
    for (let i = 0; i < 200; i++) schrittProbe(p, 1 / 60);
    expect(p.x[SCHICHTEN - 1]).toBeCloseTo(1, 2);
    for (let i = 1; i < SCHICHTEN; i++) expect(Math.abs(p.x[i] - p.x[i - 1] - Math.round(p.x[i] - p.x[i - 1]))).toBeLessThan(0.01);
  });
  it("Salz: spaltet sich auf dem Weg zum nächsten Platz; losgelassen stehen gleiche Ladungen übereinander", () => {
    const p = ziehe("salz", 1.2);
    expect(p.riss).not.toBeNull(); expect(p.gerutscht).toBe(0); expect(p.spalt).toBeGreaterThan(0.6);
    p.zug = null; for (let i = 0; i < 200; i++) schrittProbe(p, 1 / 60);
    expect(p.x[p.riss! + 1] - p.x[p.riss!]).toBeCloseTo(1, 2);
    expect(ladung(3, 1)).toBe(-ladung(3, 2)); // vorher ungleich übereinander
    expect(ladung(3, 1)).toBe(ladung(2, 2)); // um einen Platz verschoben: gleich
  });
  it("ohne genug Kraft federt beides zurück", () => {
    for (const art of ["metall", "salz"] as const) {
      const p = ziehe(art, 0.3); expect(p.gerutscht).toBe(0); expect(p.riss).toBeNull();
      p.zug = null; for (let i = 0; i < 200; i++) schrittProbe(p, 1 / 60);
      expect(Math.abs(p.x[SCHICHTEN - 1])).toBeLessThan(0.01);
    }
  });
  it("Dehnung zählt nicht als eingerastet", () => {
    expect(eingerastet(ziehe("metall", 0.9, 2))).toBe(0);
    expect(eingerastet(ziehe("metall", 1.2))).toBe(1);
  });
  it("Legierungen brauchen mehr Kraft, auch in der Rechnung selbst", () => {
    const g = (id: "messing" | "bronze" | "stahl", c: number) => gleitkraft(metall(id), c);
    expect(gleitkraft(metall("cu"), 0)).toBe(1);
    expect(g("messing", 0.1)).toBeGreaterThan(1);
    expect(g("bronze", 0.1)).toBeGreaterThan(g("messing", 0.1));
    expect(g("stahl", 0.04)).toBeGreaterThan(g("stahl", 0.01));
    expect(ziehe("metall", 1.2, 1).gerutscht).toBeGreaterThan(0);
    expect(ziehe("metall", 1.2, g("bronze", 0.12)).gerutscht).toBe(0);
  });
  it("Fremdatome: richtige Zahl, Kohlenstoff sitzt zwischen den Schichten", () => {
    expect(fremdPlaetze(metall("messing"), 0.2)).toHaveLength(9);
    expect(fremdPlaetze(metall("cu"), 0.2)).toHaveLength(0);
    expect(fremdPlaetze(metall("stahl"), 0.04).every(p => p.dy > 0)).toBe(true);
    const o = platz(neueProbe("metall"), 2, 1);
    expect([o.x, o.y]).toEqual([2.5, 0.866]);
  });
});

describe("Strom im Metall", () => {
  it("Leitfähigkeit: Kupfer 1, wärmer schlechter, Legierung schlechter, nahe an Messwerten", () => {
    const cu = metall("cu");
    expect(leitfaehig(cu, 0, 20)).toBeCloseTo(1, 2);
    expect(leitfaehig(cu, 0, 300)).toBeLessThan(0.6);
    expect(leitfaehig(metall("messing"), 0.3, 20)).toBeGreaterThan(0.2); // gemessen rund 27 %
    expect(leitfaehig(metall("messing"), 0.3, 20)).toBeLessThan(0.33);
    expect(leitfaehig(metall("fe"), 0, 20)).toBeCloseTo(0.17, 1);
  });
  it("ohne Spannung fließt im Mittel nichts, mit Spannung zum Pluspol, bei Kupfer mehr als bei Bronze", () => {
    const lauf = (leit: number, an: boolean) => { const z = zufall(3), l = neueElektronen(z, 120); let n = 0; for (let i = 0; i < 1800; i++) n += schrittElektronen(l, 1 / 60, leit, an, z); return n; };
    expect(lauf(1, false)).toBe(0);
    const cu = lauf(1, true), br = lauf(0.2, true);
    expect(br).toBeGreaterThan(20);
    expect(cu).toBeGreaterThan(1.5 * br);
  });
  it("Elektronen bleiben auch in der verschobenen Probe", () => {
    const p = neueProbe("metall"); p.x = [0, 0, 1, 1, 2];
    expect(elektronOrt(p, 0, 0).x).toBeCloseTo(0); expect(elektronOrt(p, 0, 4).x).toBeCloseTo(2);
    const z = zufall(4), l = neueElektronen(z);
    for (let i = 0; i < 600; i++) schrittElektronen(l, 1 / 60, 1, false, z);
    expect(l.every(e => e.u >= -0.5 && e.u <= SPALTEN && e.v >= -0.5 && e.v <= SCHICHTEN - 0.5)).toBe(true);
  });
});

const lauf = (l: Loesung, s: number, feld = 0, z = zufall()) => { for (let i = 0; i < s * 60; i++) schrittLoesung(l, 1 / 60, feld, z); return l; };
const nass = (...a: Parameters<typeof neueLoesung>) => { const l = neueLoesung(...a); giesseWasser(l, zufall(11)); return l; };

describe("Lösen", () => {
  it("trocken bleibt der Kristall ganz und die Lampe aus", () => {
    const l = lauf(neueLoesung("nacl"), 5, 1);
    expect(freieIonen(l)).toBe(0); expect(glut(leitwert(l))).toBe(0);
  });
  it.each([1, 2, 3] as const)("Portion %i löst sich ganz auf, nichts verlässt das Gefäß", p => {
    const l = lauf(nass("nacl", p), 80);
    expect(geloest(l)).toBe(true);
    expect(freieIonen(l)).toBe([8, 12, 16][p - 1]);
    for (const o of [...l.korn, ...l.wasser]) { expect(Math.abs(o.x)).toBeLessThan(BOX.b / 2); expect(o.y).toBeLessThan(BOX.h / 2); expect(o.y).toBeGreaterThan(BOX.spiegel - 150); }
  });
  it("Hüllen: O zum Natrium, ein H zum Chlorid", () => {
    const l = lauf(nass("nacl", 2), 60);
    let na = 0, nNa = 0, cl = 0, nCl = 0;
    l.korn.forEach((k, i) => huelle(l, i).forEach(w => {
      const zum = Math.atan2(k.y - w.y, k.x - w.x);
      if (k.q > 0) { na += Math.cos(w.phi - zum); nNa++; } else { cl += Math.max(Math.cos(w.phi + HALB - zum), Math.cos(w.phi - HALB - zum)); nCl++; }
    }));
    expect(nNa / 6).toBeGreaterThan(2.5); expect(nCl / 6).toBeGreaterThan(2.5);
    expect(na / nNa).toBeLessThan(-0.9); // H-Seite zeigt weg
    expect(cl / nCl).toBeGreaterThan(0.9);
    expect(Math.cos(ausrichtung(1, 0, 1))).toBeCloseTo(-1);
  });
  it("mehr Ionen, hellere Lampe", () => {
    const g = ([1, 2, 3] as const).map(p => glut(leitwert(lauf(nass("nacl", p), 80))));
    expect(g[0]).toBeGreaterThan(0.3); expect(g[1]).toBeGreaterThan(g[0] + 0.05); expect(g[2]).toBeGreaterThan(g[1] + 0.05);
  });
  it("im Feld wandern Na⁺ und Cl⁻ auseinander, jedes zu seinem Gegenpol", () => {
    const l = lauf(lauf(nass("nacl", 2), 60), 12, 1), m = (q: number) => { const k = l.korn.filter(x => x.q === q); return k.reduce((s, x) => s + x.x, 0) / k.length; };
    expect(m(1) - m(-1)).toBeGreaterThan(700);
  });
  it.each(["zucker", "ethanol", "wasser"] as const)("%s: gelöst, aber keine Ladungen, Lampe aus", s => {
    const l = lauf(nass(s, 2), 60, 1);
    if (s !== "wasser") expect(geloest(l)).toBe(true);
    expect(leitwert(l)).toBe(0);
    // Gelöst heißt verteilt: kein Klumpen am Boden
    const k = l.korn;
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) expect(Math.hypot(k[i].x - k[j].x, k[i].y - k[j].y)).toBeGreaterThan(MASS[k[i].art].r * 1.7);
  });
});
