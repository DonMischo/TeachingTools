/**
 * Gas im Zylinder: ideales Gasgesetz, Gay-Lussac, Boyle-Mariotte, Arbeit.
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { fuegeTeilHinzu, neuerAufbau, type Aufbau } from "@/lib/physik/kern/modell";
import { KOLBEN, LUFTDRUCK, R_GAS } from "@/lib/physik/kern/gas";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

function zylinder(werte: Record<string, number> = {}): { a: Aufbau; id: string } {
  const t = fuegeTeilHinzu(neuerAufbau(), "gaszylinder", { x: 0, y: 1 }, { ...standardWerteTeil("gaszylinder"), ...werte });
  return { a: t.aufbau, id: t.id };
}
const laufe = (w: Welt, s: number) => { for (let i = 0; i < s / TAKT; i++) w.schritt(); };

describe("Gaszylinder", () => {
  it("steht zu Beginn im Gleichgewicht: der Kolben bleibt, wo er ist, bei Zimmertemperatur", () => {
    const { a, id } = zylinder();
    const w = new Welt(a);
    laufe(w, 1);
    const g = w.gas(id)!;
    expect(g.h).toBeCloseTo(0.1, 3);
    expect(g.temperatur).toBeCloseTo(293.15, 1);
    // p = p₀ + M·g/A
    const A = Math.PI * 0.03 ** 2;
    expect(g.druck).toBeCloseTo(LUFTDRUCK + (0.5 + KOLBEN) * 9.81 / A, -1);
    // p·V = n·R·T
    expect(g.druck * g.volumen).toBeCloseTo(g.n * R_GAS * g.temperatur, 6);
  });

  it("Gay-Lussac: bei fester Last wächst das Volumen mit der Temperatur (V/T = const)", () => {
    const { a, id } = zylinder({ heizung: 100 });
    const w = new Welt(a);
    laufe(w, 25);
    const g = w.gas(id)!;
    expect(g.temperatur).toBeGreaterThan(310);
    const v0 = g.start * g.flaeche;
    expect(g.volumen / v0).toBeGreaterThan(1.05);
    // Quasistatisch: V/V₀ = T/T₀ auf 1 %.
    expect(g.volumen / v0 / (g.temperatur / 293.15)).toBeGreaterThan(0.99);
    expect(g.volumen / v0 / (g.temperatur / 293.15)).toBeLessThan(1.01);
    // Der Druck bleibt dabei gleich: p ≈ p₀ + M·g/A.
    const A = g.flaeche;
    expect(g.druck / (LUFTDRUCK + (0.5 + KOLBEN) * 9.81 / A)).toBeGreaterThan(0.99);
    expect(g.druck / (LUFTDRUCK + (0.5 + KOLBEN) * 9.81 / A)).toBeLessThan(1.01);
  });

  it("Boyle-Mariotte: mehr Last bei gleicher Temperatur, p·V bleibt gleich", () => {
    const { a, id } = zylinder({ last: 0.5 });
    const w = new Welt(a);
    laufe(w, 0.5);
    const vorher = { ...w.gas(id)! };
    const pv0 = vorher.druck * vorher.volumen;
    w.setzeTeilWert(id, { last: 15 });
    laufe(w, 2);
    const nachher = w.gas(id)!;
    expect(nachher.volumen).toBeLessThan(vorher.volumen);
    expect(nachher.druck).toBeGreaterThan(vorher.druck * 1.1);
    expect(nachher.druck * nachher.volumen / pv0).toBeGreaterThan(0.999);
    expect(nachher.druck * nachher.volumen / pv0).toBeLessThan(1.001);
    // Der Druck ist der der Last: p₀ + (M+m)g/A.
    expect(nachher.druck / (LUFTDRUCK + (15 + KOLBEN) * 9.81 / nachher.flaeche)).toBeGreaterThan(0.995);
  });

  it("die Arbeit bei konstantem Druck ist W = p·ΔV, und der Kolben schwingt nicht über", () => {
    const { a, id } = zylinder({ heizung: 100 });
    const w = new Welt(a);
    let hoechst = 0;
    for (let i = 0; i < 25 / TAKT; i++) { w.schritt(); hoechst = Math.max(hoechst, w.gas(id)!.h); }
    const g = w.gas(id)!;
    const p = LUFTDRUCK + (0.5 + KOLBEN) * 9.81 / g.flaeche;
    const dV = g.volumen - g.start * g.flaeche;
    expect(g.arbeit / (p * dV)).toBeGreaterThan(0.98);
    expect(g.arbeit / (p * dV)).toBeLessThan(1.02);
    expect(hoechst).toBeLessThanOrEqual(g.h + 1e-6);
  });

  it("der Kolben stößt am Deckel an und bleibt dort", () => {
    const { a, id } = zylinder({ heizung: 200, laenge: 0.12 });
    const w = new Welt(a);
    laufe(w, 40);
    expect(w.gas(id)!.h).toBeCloseTo(0.115, 3);
    expect(Number.isFinite(w.gas(id)!.druck)).toBe(true);
  });

  it("ohne Heizung und ohne Änderung bleibt alles ruhig, über lange Zeit", () => {
    const { a, id } = zylinder();
    const w = new Welt(a);
    laufe(w, 10);
    expect(w.gas(id)!.h).toBeCloseTo(0.1, 3);
    expect(Math.abs(w.gas(id)!.arbeit)).toBeLessThan(1e-3);
  });

  it("das Labor meldet das Ausdehnen mit Gay-Lussac, das Zusammendrücken mit Boyle-Mariotte", () => {
    const a = bauplan("gaskolben")!.aufbau;
    const id = a.teile.find(t => t.art === "gaszylinder")!.id;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle: { titel: string; rechnung: { formel: string } }[] = [];
    for (let i = 0; i < 25 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    expect(alle.some(e => /dehnt sich aus/.test(e.titel) && /Gay-Lussac/.test(e.rechnung.formel))).toBe(true);
    w.setzeTeilWert(id, { heizung: 0, last: 19 });
    for (let i = 0; i < 40 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    expect(alle.some(e => /zusammengedrückt/.test(e.titel))).toBe(true);
    w.zerstoere();
  });
});
