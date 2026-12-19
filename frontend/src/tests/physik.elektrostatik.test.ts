/**
 * Elektrostatik: Coulomb, Influenz, Ladungsausgleich bei Berührung, Elektroskop und Erden.
 */
import { describe, expect, it } from "vitest";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import {
  K_COULOMB, NC, R_ELEKTROSKOP, blattwinkel, feldDerLadungen, kapazitaet, potentialDerLadungen,
} from "@/lib/physik/kern/elektrostatik";
import { fuegeTeilHinzu, neuerAufbau, type Aufbau } from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

describe("Felder", () => {
  const q = (id: string, x: number, nc: number) => ({ id, pos: { x, y: 0 }, q: nc * NC, radius: 0.02 });
  it("Punktladung: E = kQ/r² und V = kQ/r", () => {
    const e = feldDerLadungen([q("a", 0, 100)], { x: 0.1, y: 0 });
    expect(e.x).toBeCloseTo((K_COULOMB * 100e-9) / 0.01, 0);
    expect(e.y).toBeCloseTo(0, 6);
    expect(potentialDerLadungen([q("a", 0, 100)], { x: 0.1, y: 0 })).toBeCloseTo((K_COULOMB * 100e-9) / 0.1, 3);
  });
  it("zeigt von einer positiven Ladung weg, zu einer negativen hin", () => {
    expect(feldDerLadungen([q("a", 0, 100)], { x: 0.1, y: 0 }).x).toBeGreaterThan(0);
    expect(feldDerLadungen([q("a", 0, -100)], { x: 0.1, y: 0 }).x).toBeLessThan(0);
  });
  it("die Kapazität einer Kugel ist 4πε₀R (5 cm ≈ 5,6 pF)", () => {
    expect(kapazitaet(0.05) / 1e-12).toBeGreaterThan(5.4);
    expect(kapazitaet(0.05) / 1e-12).toBeLessThan(5.8);
  });
  it("der Blättchenwinkel wächst mit der Ladung, ist 0 ohne und endet bei 90°", () => {
    expect(blattwinkel(0)).toBeLessThan(1e-3);
    expect(blattwinkel(30e-9)).toBeGreaterThan(0.1);
    expect(blattwinkel(30e-9)).toBeLessThan(blattwinkel(60e-9));
    expect(blattwinkel(1e-3)).toBeLessThan(Math.PI / 2);
    expect(blattwinkel(-60e-9)).toBeCloseTo(blattwinkel(60e-9), 9);
  });
});

/** Teile ohne Schwerkraft und Wand: Kugeln ruhen im Raum, wo man sie hinsetzt (festgehalten über sehr große Masse). */
function aufbau(...teile: [string, { x: number; y: number }, Record<string, number>?][]): { a: Aufbau; ids: string[] } {
  let a = neuerAufbau();
  const ids: string[] = [];
  for (const [art, pos, werte] of teile) {
    const t = fuegeTeilHinzu(a, art as never, pos, { ...standardWerteTeil(art as never), ...werte }); a = t.aufbau; ids.push(t.id);
  }
  return { a, ids };
}
const laufe = (a: Aufbau, s: number) => { const w = new Welt(a); for (let i = 0; i < s / TAKT; i++) w.schritt(); return w; };
/** Ein Schritt, damit die Kräfte des Takts stehen — die Teile haben sich danach kaum bewegt. */
const eins = (a: Aufbau) => laufe(a, TAKT);

describe("Coulomb", () => {
  it("F = k·Q₁·Q₂/r²: 100 nC und 100 nC in 10 cm Abstand", () => {
    const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["ladung", { x: 0.1, y: 1 }, { ladung: 100 }]);
    const f = eins(a).elektroKraft(ids[0]);
    const soll = (K_COULOMB * 100e-9 * 100e-9) / 0.01;
    // Influenz beider Kugeln kommt dazu, aber winzig gegen die Coulomb-Kraft.
    expect(f.coulomb).toBeGreaterThan(soll * 0.99);
    expect(f.coulomb).toBeLessThan(soll * 1.01);
  });
  it("doppelter Abstand, ein Viertel der Kraft", () => {
    const kraft = (r: number) => {
      const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["ladung", { x: r, y: 1 }, { ladung: 100 }]);
      return eins(a).elektroKraft(ids[0]).coulomb;
    };
    expect(kraft(0.1) / kraft(0.2)).toBeGreaterThan(3.9);
    expect(kraft(0.1) / kraft(0.2)).toBeLessThan(4.1);
  });
  it("gleiche Vorzeichen stoßen ab, verschiedene ziehen an (Richtung der Bewegung)", () => {
    const x = (qa: number, qb: number) => {
      const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: qa }], ["ladung", { x: 0.12, y: 1 }, { ladung: qb }]);
      const w = laufe(a, 0.1);
      return w.zustand(ids[1])!.x;
    };
    expect(x(100, 100)).toBeGreaterThan(0.12);
    expect(x(100, -100)).toBeLessThan(0.12);
  });
  it("Gegenseitigkeit: gleich große, entgegengesetzte Kräfte (3. Newtonsches Gesetz)", () => {
    const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["ladung", { x: 0.1, y: 1 }, { ladung: -50 }]);
    const w = eins(a);
    expect(w.elektroKraft(ids[0]).coulomb).toBeCloseTo(w.elektroKraft(ids[1]).coulomb, 9);
  });
});

describe("Influenz", () => {
  it("ein Papierschnipsel wird von einer geladenen Kugel angezogen — egal, welches Vorzeichen sie trägt", () => {
    for (const q of [100, -100]) {
      const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: q }], ["schnipsel", { x: 0.06, y: 1 }]);
      const f = eins(a).elektroKraft(ids[1]);
      expect(f.gesamt).toBeGreaterThan(0.002);
      const w = laufe(a, 0.05);
      expect(w.zustand(ids[1])!.x).toBeLessThan(0.06);
    }
  });
  it("hebt ihn gegen sein Gewicht (0,2 g = 2 mN) in der Nähe, nicht in der Ferne", () => {
    const kraft = (r: number) => {
      const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["schnipsel", { x: r, y: 1 }]);
      return eins(a).elektroKraft(ids[1]).gesamt;
    };
    expect(kraft(0.05)).toBeGreaterThan(0.0002 * 9.81);
    expect(kraft(0.5)).toBeLessThan(0.0002 * 9.81);
  });
  it("ohne Ladung in der Nähe passiert nichts", () => {
    const { a, ids } = aufbau(["schnipsel", { x: 0.06, y: 1 }]);
    expect(eins(a).elektroKraft(ids[0]).gesamt).toBe(0);
  });
});

describe("Berührung", () => {
  it("zwei gleich große Kugeln teilen sich die Ladung zur Hälfte", () => {
    const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["ladung", { x: 0.04, y: 1 }, { ladung: 0 }]);
    const w = eins(a);
    expect(w.ladung(ids[0])).toBeCloseTo(50, 6);
    expect(w.ladung(ids[1])).toBeCloseTo(50, 6);
  });
  it("die Gesamtladung bleibt erhalten, auch bei ungleichen Kugeln (Q₁ : Q₂ = R₁ : R₂)", () => {
    const { a, ids } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 90, durchmesser: 0.02 }], ["ladung", { x: 0.03, y: 1 }, { ladung: -30, durchmesser: 0.04 }]);
    const w = eins(a);
    expect(w.ladung(ids[0]) + w.ladung(ids[1])).toBeCloseTo(60, 6);
    expect(w.ladung(ids[0]) / w.ladung(ids[1])).toBeCloseTo(0.5, 6);
  });
  it("ohne Berührung bleibt jede bei ihrer Ladung, und das Labor meldet den Ausgleich genau einmal", () => {
    const { a } = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["ladung", { x: 0.04, y: 1 }, { ladung: 0 }]);
    const w = new Welt(a), beo = new Beobachter(a);
    const alle = [];
    for (let i = 0; i < 40; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    const ausgleich = alle.filter(e => /gleicht sich aus/.test(e.titel));
    expect(ausgleich).toHaveLength(1);
    expect(ausgleich[0].rechnung.formel).toContain("Q₁");
    const fern = aufbau(["ladung", { x: 0, y: 1 }, { ladung: 100 }], ["ladung", { x: 0.3, y: 1 }, { ladung: 0 }]);
    expect(eins(fern.a).ladung(fern.ids[0])).toBe(100);
  });
});

describe("Elektroskop", () => {
  const ausschlag = (w: Welt, id: string) => w.elektroskop(id)!.ausschlag;
  it("neutral zeigt nichts; Berühren mit einer geladenen Kugel schlägt es aus", () => {
    const leer = aufbau(["elektroskop", { x: 0, y: 1 }]);
    expect(ausschlag(eins(leer.a), leer.ids[0])).toBeLessThan(1e-3);
    const { a, ids } = aufbau(["elektroskop", { x: 0, y: 1 }], ["ladung", { x: 0.071, y: 1 }, { ladung: 300 }]);
    const w = eins(a);
    expect(ausschlag(w, ids[0])).toBeGreaterThan(0.2);
    expect(w.ladung(ids[0])).toBeGreaterThan(0);
  });
  it("Influenz: schon die Nähe einer Ladung schlägt aus, ohne dass Ladung übergeht", () => {
    const { a, ids } = aufbau(["elektroskop", { x: 0, y: 1 }], ["ladung", { x: 0.25, y: 1 }, { ladung: 300 }]);
    const w = eins(a);
    expect(w.ladung(ids[0])).toBe(0);
    expect(ausschlag(w, ids[0])).toBeGreaterThan(0.2);
  });
  it("Erden während die Ladung nah ist: das Elektroskop wird entgegengesetzt geladen und fällt in sich zusammen", () => {
    const { a, ids } = aufbau(["elektroskop", { x: 0, y: 1 }, { geerdet: 1 }], ["ladung", { x: 0.25, y: 1 }, { ladung: 300 }]);
    const w = eins(a);
    expect(w.ladung(ids[0])).toBeLessThan(-0.5);
    expect(ausschlag(w, ids[0])).toBeLessThan(1e-3);
    // Gleiche Rechnung: q_eigen = −C · V_außen
    const v = (K_COULOMB * 300e-9) / 0.25;
    expect(w.ladung(ids[0])).toBeCloseTo((-kapazitaet(R_ELEKTROSKOP) * v) / NC, 3);
  });
  it("das Labor meldet das Ausschlagen mit der Formel", () => {
    const { a } = aufbau(["elektroskop", { x: 0, y: 1 }], ["ladung", { x: 0.25, y: 1 }, { ladung: 300 }]);
    const w = new Welt(a), beo = new Beobachter(a);
    const alle = [];
    for (let i = 0; i < 10; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    expect(alle.some(e => /schlägt aus/.test(e.titel) && e.rechnung.formel.includes("V = V_außen"))).toBe(true);
  });
});

describe("Bauplan »Papierschnipsel springen«", () => {
  it("die Schnipsel steigen auf, werden aber nicht sofort eingefangen — gleich für beide Vorzeichen", async () => {
    const { bauplan } = await import("@/lib/physik/kern/bauplan");
    for (const q of [60, -60]) {
      const a = bauplan("influenz")!.aufbau;
      const mit = { ...a, teile: a.teile.map(t => t.art === "ladung" ? { ...t, werte: { ...t.werte, ladung: q } } : t) };
      const s = mit.teile.find(t => t.art === "schnipsel")!;
      const w = new Welt(mit);
      const start = w.zustand(s.id)!.y;
      for (let i = 0; i < 0.04 / TAKT; i++) w.schritt();
      const y = w.zustand(s.id)!.y;
      expect(y, `Q = ${q}`).toBeGreaterThan(start + 0.001);
      w.zerstoere();
    }
  });
});
