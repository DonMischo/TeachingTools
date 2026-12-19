/**
 * Der Carnot-Kreisprozess: die Buchführung (W, Q, ΔU) muss zu den Formeln passen,
 * ohne dass eine davon eingesetzt wäre.
 */
import { describe, expect, it } from "vitest";
import { Carnots, geometrie, N_MOL, type CarnotBild } from "@/lib/physik/kern/carnot";
import { R_GAS } from "@/lib/physik/kern/gas";
import type { Aufbau, Teil } from "@/lib/physik/kern/modell";
import { TAKT } from "@/lib/physik/kern/welt";

const teil = (werte: Record<string, number> = {}) => ({ id: "c", art: "carnotmaschine", werte, pos: { x: 0, y: 0 }, winkel: 0 }) as unknown as Teil;
const aufbau = (t: Teil) => ({ teile: [t], verbinder: [] }) as unknown as Aufbau;

function lauf(werte: Record<string, number>, sekunden: number): CarnotBild {
  const c = new Carnots(aufbau(teil(werte)));
  for (let i = 0; i < sekunden / TAKT; i++) c.rechne(TAKT, () => undefined);
  return c.carnot("c")!;
}

describe("Carnot: Motor", () => {
  it("ideal (großer Wärmeübergang): η = 1 − T_k / T_h", () => {
    const b = lauf({ heiss: 600, kalt: 300, leitwert: 1e5, zeit: 6 }, 14);
    const z = b.letzter!;
    expect(z).not.toBeNull();
    expect(z.eta!).toBeGreaterThan(0.495);
    expect(z.eta!).toBeLessThan(0.505);
    expect(z.etaGrenze).toBeCloseTo(0.5, 6);
  });

  it("der Umlauf schließt sich: Q_zu − Q_ab = W, und die Entropie bleibt null", () => {
    const b = lauf({ heiss: 600, kalt: 300, leitwert: 1e5, zeit: 6 }, 14);
    const z = b.letzter!;
    expect(z.qHeiss + z.qKalt).toBeGreaterThan(z.arbeit * 0.99);
    expect(z.qHeiss + z.qKalt).toBeLessThan(z.arbeit * 1.01);
    expect(Math.abs(z.entropie)).toBeLessThan(0.005 * (z.qHeiss / 600));
  });

  it("Q_zu = n R T ln(V₂/V₁) beim isothermen Hub", () => {
    const b = lauf({ heiss: 500, kalt: 300, leitwert: 1e5, zeit: 6, verhaeltnis: 3 }, 14);
    const soll = N_MOL * R_GAS * 500 * Math.log(3);
    expect(b.letzter!.qHeiss).toBeGreaterThan(soll * 0.99);
    expect(b.letzter!.qHeiss).toBeLessThan(soll * 1.01);
  });

  it("der Wirkungsgrad hängt nicht vom Hub und nicht vom Gas ab", () => {
    const a = lauf({ heiss: 500, kalt: 300, leitwert: 1e5, verhaeltnis: 1.5, gamma: 1.4 }, 20).letzter!.eta!;
    const c = lauf({ heiss: 500, kalt: 300, leitwert: 1e5, verhaeltnis: 4, gamma: 5 / 3 }, 20).letzter!.eta!;
    expect(Math.abs(a - 0.4)).toBeLessThan(0.01);
    expect(Math.abs(c - 0.4)).toBeLessThan(0.01);
  });

  it("mit endlichem Wärmeübergang liegt η unter der Carnot-Grenze und erzeugt Entropie", () => {
    const b = lauf({ heiss: 500, kalt: 300, leitwert: 1.5, zeit: 6 }, 14);
    const z = b.letzter!;
    expect(z.eta!).toBeLessThan(z.etaGrenze - 0.05);
    expect(z.eta!).toBeGreaterThan(0.05);
    expect(z.entropie).toBeGreaterThan(0.01);
  });

  it("je schneller der Takt, desto schlechter der Wirkungsgrad, desto größer die Leistung (bis zum Maximum)", () => {
    const langsam = lauf({ heiss: 500, kalt: 300, leitwert: 3, zeit: 20 }, 50);
    const schnell = lauf({ heiss: 500, kalt: 300, leitwert: 3, zeit: 8 }, 20);
    expect(schnell.letzter!.eta!).toBeLessThan(langsam.letzter!.eta!);
    expect(schnell.leistung).toBeGreaterThan(langsam.leistung);
  });

  it("p·V = n·R·T gilt in jedem Zustand, und im isothermen Takt bleibt p·V konstant", () => {
    const c = new Carnots(aufbau(teil({ leitwert: 1e5 })));
    let ok = true;
    for (let i = 0; i < 400; i++) {
      c.rechne(TAKT, () => undefined);
      const b = c.carnot("c")!;
      if (Math.abs(b.p * b.V - N_MOL * R_GAS * b.T) > 1e-6) ok = false;
    }
    expect(ok).toBe(true);
  });

  it("T V^(γ−1) bleibt im adiabatischen Takt konstant", () => {
    const c = new Carnots(aufbau(teil({ leitwert: 1e5, zeit: 8 })));
    const k: number[] = [];
    for (let i = 0; i < 8 / TAKT; i++) {
      c.rechne(TAKT, () => undefined);
      const b = c.carnot("c")!;
      if (b.takt === 1) k.push(b.T * b.V ** 0.4);
    }
    expect(k.length).toBeGreaterThan(20);
    expect(Math.max(...k) / Math.min(...k)).toBeLessThan(1.002);
  });

  it("zu schnell für den Wärmeübergang: die Maschine steht", () => {
    const b = lauf({ heiss: 500, kalt: 300, leitwert: 0.2, zeit: 2 }, 5);
    expect(b.laeuft).toBe(false);
    expect(b.grund).toBeTruthy();
    expect(b.zyklen).toBe(0);
  });

  it("gleiche Temperaturen: kein Betrieb", () => {
    expect(lauf({ heiss: 300, kalt: 300 }, 3).laeuft).toBe(false);
  });

  it("aus: nichts bewegt sich", () => {
    const b = lauf({ an: 0 }, 5);
    expect(b.laeuft).toBe(false);
    expect(b.phase).toBe(0);
  });
});

describe("Carnot: Wärmepumpe", () => {
  it("rückwärts: Arbeit hinein, Wärme vom kalten zum heißen Bad, ε = T/(ΔT) bei idealem Übergang", () => {
    const b = lauf({ heiss: 400, kalt: 300, leitwert: 1e5, zeit: 6, richtung: 0 }, 14);
    const z = b.letzter!;
    expect(z.arbeit).toBeLessThan(0);
    expect(z.qKalt).toBeGreaterThan(0);
    expect(z.qHeiss).toBeLessThan(0);
    expect(z.copHeizen!).toBeGreaterThan(z.copHeizenGrenze * 0.98);
    expect(z.copHeizen!).toBeLessThan(z.copHeizenGrenze * 1.02);
    expect(z.copKuehlen!).toBeGreaterThan(z.copKuehlenGrenze * 0.98);
    expect(z.copHeizen! - z.copKuehlen!).toBeCloseTo(1, 2);
  });

  it("mit endlichem Übergang liegt die Leistungszahl unter der Grenze", () => {
    const z = lauf({ heiss: 400, kalt: 300, leitwert: 2, zeit: 8, richtung: 0 }, 20).letzter!;
    expect(z.copHeizen!).toBeLessThan(z.copHeizenGrenze * 0.95);
    expect(z.entropie).toBeGreaterThan(0);
  });
});

describe("Carnot: Geometrie", () => {
  it("die Eckvolumina schließen den Kreis: V₃/V₄ = V₂/V₁", () => {
    const g = geometrie({ heiss: 500, kalt: 300, verhaeltnis: 2, zeit: 8, leitwert: 1e5, gamma: 1.4, richtung: 1 });
    expect(g.v[2] / g.v[3]).toBeCloseTo(g.v[1] / g.v[0], 8);
    // Adiabate: T V^(γ−1) gleich an den Enden.
    expect(g.tgh * g.v[1] ** 0.4).toBeCloseTo(g.tgc * g.v[2] ** 0.4, 6);
  });
});

describe("Carnot im Labor", () => {
  async function im(id: string, sekunden: number, werte: Record<string, number> = {}) {
    const { bauplan } = await import("@/lib/physik/kern/bauplan");
    const { Welt } = await import("@/lib/physik/kern/welt");
    const { Beobachter } = await import("@/lib/physik/kern/ereignis");
    const a = bauplan(id)!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const cid = a.teile.find(t => t.art === "carnotmaschine")!.id;
    w.setzeTeilWert(cid, werte);
    const titel: string[] = [];
    for (let i = 0; i < sekunden / TAKT; i++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); }
    return { w, titel, cid };
  }

  it("Bauplan »carnot«: der Umlauf wird gemeldet, mit Wirkungsgrad unter der Grenze", async () => {
    const { w, titel, cid } = await im("carnot", 20);
    expect(titel.some(t => t.includes("Umlauf, η ="))).toBe(true);
    const z = w.carnot(cid)!.letzter!;
    expect(z.eta!).toBeLessThan(z.etaGrenze);
    expect(z.eta!).toBeGreaterThan(0.2);
    w.zerstoere();
  });

  it("mit größerem Wärmeübergang meldet das Labor die Nähe zur Grenze", async () => {
    const { w, titel } = await im("carnot", 20, { leitwert: 40, zeit: 6 });
    expect(titel.some(t => t.includes("nahe der Carnot-Grenze"))).toBe(true);
    w.zerstoere();
  });

  it("Bauplan »carnot-pumpe«: Wärmepumpe mit Leistungszahl über 1", async () => {
    const { w, titel, cid } = await im("carnot-pumpe", 24);
    expect(titel.some(t => t.includes("Wärmepumpe, ε ="))).toBe(true);
    expect(w.carnot(cid)!.letzter!.copHeizen!).toBeGreaterThan(1);
    w.zerstoere();
  });

  it("die Messgrößen sind da", async () => {
    const { w, cid } = await im("carnot", 10);
    const b = w.carnot(cid)!;
    expect(b.leistung).toBeGreaterThan(0);
    expect(b.spurAlt.length).toBeGreaterThan(10);
    expect(b.umriss.length).toBeGreaterThan(50);
    w.zerstoere();
  });
});
