/**
 * Dioden und Leuchtdioden: die Kennlinie, das Newton-Verfahren im Stromkreis,
 * Sperren und Durchlassen, der Vorwiderstand der LED.
 */
import { describe, expect, it } from "vitest";
import { diodenLeitwert, diodenspannung, diodenstrom, UT } from "@/lib/physik/kern/halbleiter";
import { fuegeTeilHinzu, neuerAufbau, verbinde, type Aufbau } from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

describe("Kennlinie", () => {
  it("bei der Flussspannung fließen genau 10 mA", () => {
    expect(diodenstrom(0.7, 0.7)).toBeCloseTo(0.01, 4);
    expect(diodenstrom(2, 2)).toBeCloseTo(0.01, 4);
  });
  it("zehnmal so viel Strom braucht nur UT·ln10 mehr Spannung", () => {
    const d = diodenspannung(0.1, 0.7) - diodenspannung(0.01, 0.7);
    expect(d).toBeCloseTo(UT * Math.LN10, 3);
  });
  it("sperrt: in Rückwärtsrichtung fließt praktisch nichts", () => {
    expect(Math.abs(diodenstrom(-5, 0.7))).toBeLessThan(1e-7);
  });
  it("der Leitwert ist die Steigung (Differenzenquotient)", () => {
    const u = 0.65, h = 1e-6;
    const num = (diodenstrom(u + h, 0.7) - diodenstrom(u - h, 0.7)) / (2 * h);
    expect(diodenLeitwert(u, 0.7) / num).toBeGreaterThan(0.999);
    expect(diodenLeitwert(u, 0.7) / num).toBeLessThan(1.001);
  });
  it("überläuft nicht bei absurden Spannungen", () => {
    expect(Number.isFinite(diodenstrom(100, 0.7))).toBe(true);
    expect(Number.isFinite(diodenLeitwert(100, 0.7))).toBe(true);
  });
});

/** Batterie → Widerstand → Diode (Anode rechts) → zurück; umgedreht = gesperrt. */
function kreis(art: "diode" | "led", spannung: number, ohm: number, umgedreht = false) {
  let a: Aufbau = neuerAufbau();
  const bat = fuegeTeilHinzu(a, "batterie", { x: 0, y: 1 }, { ...standardWerteTeil("batterie"), spannung, innenwiderstand: 0 }); a = bat.aufbau;
  const r = fuegeTeilHinzu(a, "widerstand", { x: 0.3, y: 1 }, { ...standardWerteTeil("widerstand"), widerstand: ohm }); a = r.aufbau;
  const d = fuegeTeilHinzu(a, art, { x: 0.6, y: 1 }, standardWerteTeil(art)); a = d.aufbau;
  const pol = (id: string, x: number) => ({ teil: id, punkt: { x, y: 0 } });
  // Plus der Batterie (rechts) → Widerstand links; Widerstand rechts → Diode. Rückweg zum Minus.
  a = verbinde(a, "kabel", pol(bat.id, 0.03), pol(r.id, -0.03)).aufbau;
  if (!umgedreht) {
    // Strom fließt von Anode (rechts) nach Kathode (links): der Widerstand speist die Anode.
    a = verbinde(a, "kabel", pol(r.id, 0.03), pol(d.id, 0.03)).aufbau;
    a = verbinde(a, "kabel", pol(d.id, -0.03), pol(bat.id, -0.03)).aufbau;
  } else {
    a = verbinde(a, "kabel", pol(r.id, 0.03), pol(d.id, -0.03)).aufbau;
    a = verbinde(a, "kabel", pol(d.id, 0.03), pol(bat.id, -0.03)).aufbau;
  }
  return { a, d: d.id, r: r.id };
}
const laufe = (a: Aufbau, s = 0.2) => { const w = new Welt(a); for (let i = 0; i < s / TAKT; i++) w.schritt(); return w; };

describe("Diode im Stromkreis", () => {
  it("in Durchlassrichtung fällt etwa die Flussspannung ab, der Widerstand regelt den Strom", () => {
    const { a, d, r } = kreis("diode", 5, 430);
    const w = laufe(a);
    const m = w.stromMessung(d);
    expect(m.spannung).toBeGreaterThan(0.6);
    expect(m.spannung).toBeLessThan(0.85);
    // I = (U − UF)/R ≈ 10 mA, und derselbe Strom im Widerstand.
    expect(m.strom).toBeGreaterThan(0.009);
    expect(m.strom).toBeLessThan(0.0115);
    expect(Math.abs(w.stromMessung(r).strom)).toBeCloseTo(Math.abs(m.strom), 6);
  });
  it("in Sperrrichtung fließt nichts und die Diode trägt die ganze Spannung", () => {
    const { a, d } = kreis("diode", 5, 430, true);
    const w = laufe(a);
    expect(Math.abs(w.stromMessung(d).strom)).toBeLessThan(1e-6);
    expect(w.stromMessung(d).spannung).toBeLessThan(-4.9);
  });
  it("bei großem Strom bleibt die Spannung fast stehen (9 V an 10 Ω)", () => {
    const { a, d } = kreis("diode", 9, 10);
    const m = laufe(a).stromMessung(d);
    expect(m.strom).toBeGreaterThan(0.8);
    expect(m.spannung).toBeLessThan(0.95);
    expect(Number.isFinite(m.strom)).toBe(true);
  });
  it("die Energie stimmt: Batterieleistung = Widerstand + Diode", () => {
    const { a, d, r } = kreis("diode", 5, 100);
    const w = laufe(a);
    const bat = a.teile.find(t => t.art === "batterie")!.id;
    const p = (id: string) => w.stromMessung(id).leistung;
    expect(Math.abs(p(bat))).toBeCloseTo(p(d) + p(r), 4);
  });
});

describe("Leuchtdiode", () => {
  it("leuchtet mit dem Strom, mit rund 2 V Spannung, und gibt Licht ab", () => {
    const { a, d } = kreis("led", 5, 150);
    const w = laufe(a, 0.3);
    const m = w.stromMessung(d);
    expect(m.spannung).toBeGreaterThan(1.9);
    expect(m.spannung).toBeLessThan(2.2);
    expect(m.strom).toBeGreaterThan(0.015);
    expect(m.strom).toBeLessThan(0.022);
    expect(w.energie().licht).toBeGreaterThan(0);
  });
  it("gesperrt bleibt sie dunkel", () => {
    const { a, d } = kreis("led", 5, 150, true);
    const w = laufe(a, 0.3);
    expect(Math.abs(w.stromMessung(d).strom)).toBeLessThan(1e-6);
    expect(w.energie().licht).toBeLessThan(1e-6); // Rest: der Sperrstrom von wenigen nA
  });
  it("ohne genug Spannung (1,5 V) leuchtet sie nicht: unter der Schwelle fließt kaum Strom", () => {
    const { a, d } = kreis("led", 1.5, 150);
    expect(laufe(a).stromMessung(d).strom).toBeLessThan(1e-4);
  });
});

describe("Bauplan »LED mit Vorwiderstand«", () => {
  it("leuchtet mit rund 15 mA, und ohne Vorwiderstand wäre der Strom viel größer", async () => {
    const { bauplan } = await import("@/lib/physik/kern/bauplan");
    const a = bauplan("led")!.aufbau;
    const led = a.teile.find(t => t.art === "led")!.id;
    const w = laufe(a, 0.3);
    expect(w.stromMessung(led).strom).toBeGreaterThan(0.012);
    expect(w.stromMessung(led).strom).toBeLessThan(0.02);
    expect(w.energie().licht).toBeGreaterThan(0);
    // Mit 5 Ω statt 150 Ω steigt der Strom auf ein Vielfaches (die Kennlinie ist steil).
    const kurz = { ...a, teile: a.teile.map(t => t.art === "widerstand" ? { ...t, werte: { ...t.werte, widerstand: 5 } } : t) };
    expect(laufe(kurz, 0.3).stromMessung(led).strom).toBeGreaterThan(0.2);
  });
});
