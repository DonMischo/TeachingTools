import { describe, expect, it } from "vitest";
import { zufallsquelle } from "@/lib/bausteine/zufall";
import { hash } from "@/lib/bausteine/rng";
import { SPIEL, type Allel, type Genom } from "@/lib/auslese/werte";
import {
  amSeltenstenGefunden, aussehen, auffaelligkeit, ausgelost, fundchance, klone,
  nachkomme, naechsteGeneration, startpopulation,
} from "@/lib/auslese/zucht";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const mittel = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

interface Aufbau { n: number; blicke: number; generationen: number; mutation: number; kontrolle?: boolean; gleich?: boolean }

/** Gedachte Spieler: jeder Blick findet den Falter mit dessen Auffälligkeit. */
function lauf(seed: number, o: Aufbau) {
  const z = zufallsquelle(hash([seed]));
  let pop = o.gleich ? klone(o.n) : startpopulation(o.n, z);
  const start = fundchance(pop);
  for (let g = 0; g < o.generationen; g++) {
    const funde = pop.map(f => {
      let k = 0;
      for (let b = 0; b < o.blicke; b++) if (z() < auffaelligkeit(aussehen(f))) k++;
      return k;
    });
    const eltern = o.kontrolle ? ausgelost(pop, z) : amSeltenstenGefunden(pop, funde, z);
    pop = naechsteGeneration(eltern, o.n, z, o.mutation);
  }
  return { start, ende: fundchance(pop) };
}

function reihe(o: Aufbau) {
  const l = SEEDS.map(s => lauf(s, o));
  return {
    start: mittel(l.map(x => x.start)),
    ende: mittel(l.map(x => x.ende)),
    stark: l.filter(x => x.ende <= 0.6 * x.start).length / l.length,
  };
}

const solo: Aufbau = { n: 12, blicke: 4, generationen: 8, mutation: SPIEL.mutation };

describe("Auslese im Modell", () => {
  const basis = reihe(solo);

  it("macht die Falter in 8 Generationen schwer zu finden", () => {
    expect(basis.start).toBeGreaterThan(0.62);
    expect(basis.start).toBeLessThan(0.72);
    expect(basis.ende).toBeGreaterThan(0.26);
    expect(basis.ende).toBeLessThan(0.38);
    expect(basis.stark).toBeGreaterThanOrEqual(0.7);
  });

  it("ändert nichts, wenn das Los entscheidet", () => {
    const k = reihe({ ...solo, kontrolle: true });
    expect(Math.abs(k.ende - k.start)).toBeLessThanOrEqual(0.06);
    expect(k.stark).toBeLessThan(0.12);
  });

  it("braucht genug Blicke, Falter und wenig Mutation", () => {
    expect(reihe({ ...solo, blicke: 2 }).ende).toBeGreaterThan(basis.ende + 0.03);
    expect(reihe({ ...solo, n: 24, blicke: 6 }).ende).toBeLessThan(basis.ende);
    expect(reihe({ ...solo, mutation: 0.25 }).ende).toBeGreaterThan(basis.ende + 0.04);
  });

  it("kann ohne Unterschiede nichts auslesen", () => {
    const chance = fundchance(klone(12));
    expect(chance).toBeGreaterThan(0.5);
    expect(chance).toBeLessThan(0.66);
    let pop = klone(12);
    const erster = structuredClone(pop[0]);
    const z = zufallsquelle(5);
    for (let g = 0; g < 8; g++) {
      pop = naechsteGeneration(amSeltenstenGefunden(pop, pop.map((_, i) => i % 5), z), 12, z, 0);
      for (const f of pop) expect(f).toEqual(erster);
    }
  });
});

const falter = (muster: [Allel, Allel], wert = 0.5): Genom => ({
  additiv: Array.from({ length: 5 }, () => [wert, wert] as [number, number]),
  muster,
});

describe("Vererbung", () => {
  it("zeigt die Binde nur bei rr", () => {
    expect(aussehen(falter(["R", "R"])).binde).toBe(false);
    expect(aussehen(falter(["R", "r"])).binde).toBe(false);
    expect(aussehen(falter(["r", "R"])).binde).toBe(false);
    expect(aussehen(falter(["r", "r"])).binde).toBe(true);
  });

  it("gibt bei zwei Rr-Eltern etwa ein Viertel gebänderte Kinder", () => {
    const z = zufallsquelle(1);
    let binde = 0;
    for (let i = 0; i < 4000; i++) if (aussehen(nachkomme(falter(["R", "r"]), falter(["R", "r"]), z, 0)).binde) binde++;
    expect(binde / 4000).toBeGreaterThan(0.22);
    expect(binde / 4000).toBeLessThan(0.28);
  });

  it("vererbt ohne Mutation nur Elternallele und lässt die Eltern unberührt", () => {
    const eltern = [falter(["R", "R"], 0.2), falter(["r", "r"], 0.9)];
    const kopie = structuredClone(eltern);
    const kinder = naechsteGeneration(eltern, 40, zufallsquelle(2), 0);
    for (const k of kinder) {
      for (const paar of k.additiv) expect([...paar].sort()).toEqual([0.2, 0.9]);
      expect([...k.muster].sort()).toEqual(["R", "r"]);
    }
    naechsteGeneration(eltern, 40, zufallsquelle(3), 1);
    expect(eltern).toEqual(kopie);
  });

  it("beginnt jedes Spiel mit der ganzen Spanne", () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const pop = startpopulation(12, zufallsquelle(seed));
      expect(pop.flatMap(f => f.muster).filter(a => a === "r")).toHaveLength(12);
      for (let gen = 0; gen < 5; gen++) {
        const allele = pop.flatMap(f => f.additiv[gen]);
        expect(Math.min(...allele)).toBeLessThan(1 / 12);
        expect(Math.max(...allele)).toBeGreaterThan(1 - 1 / 12);
      }
    }
    expect(startpopulation(12, zufallsquelle(7))).toEqual(startpopulation(12, zufallsquelle(7)));
  });

  it("lässt die seltener gefundene Hälfte übrig, Gleichstand entscheidet das Los", () => {
    const pop = [0, 0.1, 0.2, 0.3].map(w => falter(["R", "R"], w));
    const kopie = structuredClone(pop);
    const beste = amSeltenstenGefunden(pop, [3, 0, 4, 1], zufallsquelle(1));
    expect(beste.map(f => f.additiv[0][0]).sort()).toEqual([0.1, 0.3]);
    const wahlen = new Set(SEEDS.slice(0, 50).map(s =>
      amSeltenstenGefunden(pop, [2, 2, 2, 2], zufallsquelle(s)).map(f => f.additiv[0][0]).sort().join()));
    expect(wahlen.size).toBeGreaterThan(3);
    expect(pop).toEqual(kopie);
  });
});
