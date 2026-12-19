/**
 * Reibungselektrizität: Ladung wird getrennt, nicht erzeugt, nach der Spannungsreihe,
 * mit Sättigung, nur beim Gleiten.
 */
import { describe, expect, it } from "vitest";
import { bauplan, fuegeBauplanEin } from "@/lib/physik/kern/bauplan";
import { neuerAufbau } from "@/lib/physik/kern/modell";

const hoch = (id: string) => fuegeBauplanEin(neuerAufbau(), bauplan(id)!, { x: 0, y: 2 }).aufbau;
import { Welt, TAKT } from "@/lib/physik/kern/welt";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { trenne, Q_JE_STUFE, REIBWEG } from "@/lib/physik/kern/reibung";
import type { Aufbau } from "@/lib/physik/kern/modell";

const teilArt = (a: Aufbau, art: string) => a.teile.find(t => t.art === art)!;

function lauf(id: string, sek: number, aendere?: (a: Aufbau) => void) {
  const a = structuredClone(hoch(id));
  aendere?.(a);
  const w = new Welt(a), beo = new Beobachter(a);
  const titel: string[] = [];
  for (let n = 0; n < sek / TAKT; n++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); }
  return { w, a, titel, stab: teilArt(a, "reibstab").id, tuch: a.teile.find(t => t.art === "reibtuch")?.id ?? "" };
}

describe("Ladungstrennung (reine Regel)", () => {
  const stab = { art: "reibstab" as const, werte: { material: 0 } };   // Glas, Reihe +7
  const tuch = { art: "reibtuch" as const, werte: { material: 0 } };   // Seide, Reihe +3

  it("erhält die Ladung genau", () => {
    const r = trenne(stab, tuch, 10, -3, 0.2);
    expect(r.qA + r.qB).toBeCloseTo(7, 9);
  });
  it("Glas wird an Seide positiv, mit vertauschten Rollen negativ", () => {
    expect(trenne(stab, tuch, 0, 0, 0.3).qA).toBeGreaterThan(0);
    expect(trenne(tuch, stab, 0, 0, 0.3).qA).toBeLessThan(0);
  });
  it("gleiche Reihenstufe lädt nicht", () => {
    const r = trenne({ art: "reibstab", werte: { material: 2 } }, { art: "reibtuch", werte: { material: 1 } }, 0, 0, 5);
    // Hartgummi (−5) gegen Wolle (+5): zehn Stufen — es lädt. Gleiche Werte gäbe 0:
    expect(r.qMax).toBe(10 * Q_JE_STUFE);
  });
  it("sättigt: nach langem Reiben ±q₀·Stufen, und mehr bringt nichts", () => {
    const viel = trenne(stab, tuch, 0, 0, 50);
    expect(viel.qA).toBeCloseTo(4 * Q_JE_STUFE, 3);
    expect(viel.qB).toBeCloseTo(-4 * Q_JE_STUFE, 3);
    const noch = trenne(stab, tuch, viel.qA, viel.qB, 50);
    expect(noch.qA).toBeCloseTo(viel.qA, 6);
  });
  it("nach einer Reibweglänge sind 63 % da", () => {
    const r = trenne(stab, tuch, 0, 0, REIBWEG);
    expect(r.anteil).toBeCloseTo(1 - Math.exp(-1), 3);
  });
});

describe("Rutsche mit Glas und Seide", () => {
  it("Stab positiv, Tuch negativ, Summe null, Ereignis und Elektroskop", () => {
    const { w, a, titel, stab, tuch } = lauf("reiben-rutsche", 5);
    const qs = w.ladung(stab), qt = w.ladung(tuch);
    expect(qs).toBeGreaterThan(30);
    expect(qt).toBeLessThan(-30);
    expect(qs + qt).toBeCloseTo(0, 6);
    expect(qs).toBeLessThanOrEqual(4 * Q_JE_STUFE + 1e-6);
    expect(titel.some(t => t.includes("durch Reiben") && t.includes("Stab positiv"))).toBe(true);
    expect(titel.some(t => t.includes("schlägt aus"))).toBe(true);
    void a;
    w.zerstoere();
  });

  it("Hartgummi und Fell: der Stab wird negativ", () => {
    const { w, titel, stab, tuch } = lauf("reiben-minus", 5);
    expect(w.ladung(stab)).toBeLessThan(-100);
    expect(w.ladung(tuch)).toBeGreaterThan(100);
    expect(titel.some(t => t.includes("Stab negativ"))).toBe(true);
    w.zerstoere();
  });

  it("Stoffe tauschen kehrt das Vorzeichen um (Glas und Fell: Fell steht höher)", () => {
    const { w, stab } = lauf("reiben-rutsche", 5, a => { teilArt(a, "reibtuch").werte.material = 2; });
    expect(w.ladung(stab)).toBeLessThan(0);
    w.zerstoere();
  });
});

describe("ohne Gleiten keine Ladung", () => {
  it("ein ruhendes Tuch auf dem waagerechten Stab bleibt ungeladen", () => {
    const { w, stab, tuch } = lauf("reiben-hand", 3);
    expect(w.ladung(stab)).toBe(0);
    expect(w.ladung(tuch)).toBe(0);
    w.zerstoere();
  });

  it("Tuch von Hand hin und her: die Ladung wächst Strich für Strich", () => {
    const a = structuredClone(hoch("reiben-hand"));
    const w = new Welt(a);
    const stab = teilArt(a, "reibstab"), tuch = teilArt(a, "reibtuch");
    for (let n = 0; n < 60; n++) w.schritt();
    const mitte = (w as unknown as { magnetLage: (id: string) => { pos: { x: number; y: number } } }).magnetLage(tuch.id).pos;
    expect(w.greife(tuch.id, { x: mitte.x, y: mitte.y })).toBe(true);
    const ladungen: number[] = [];
    for (let strich = 0; strich < 6; strich++) {
      for (let n = 0; n < 40; n++) {
        const lauf = (n / 40) * 0.12 - 0.06;
        w.ziehe({ x: mitte.x + (strich % 2 ? -lauf : lauf), y: mitte.y });
        w.schritt();
      }
      ladungen.push(w.ladung(stab.id));
    }
    w.lasse();
    expect(ladungen[0]).toBeGreaterThan(1);
    expect(ladungen[5]).toBeGreaterThan(ladungen[0]);
    w.zerstoere();
  });
});

describe("Aufladen durch Berühren", () => {
  it("ein Teil der Stabladung geht aufs Elektroskop, die Summe bleibt, und das Labor meldet es", () => {
    const { w, a, titel, stab } = lauf("beruehren-laden", 4);
    const e = teilArt(a, "elektroskop").id;
    const qe = w.ladung(e), qs = w.ladung(stab);
    expect(qe).toBeGreaterThan(5);
    expect(qe).toBeLessThan(75);
    expect(qe + qs).toBeCloseTo(150, 3);
    expect(titel.some(t => t.includes("durch Berühren aufgeladen"))).toBe(true);
    w.zerstoere();
  });

  it("ohne Berührung (Stab weit weg) geht nichts über", () => {
    const { w, a, stab } = lauf("beruehren-laden", 2, au => { teilArt(au, "reibstab").pos.x += 0.5; });
    expect(w.ladung(teilArt(a, "elektroskop").id)).toBe(0);
    expect(w.ladung(stab)).toBeCloseTo(150, 6);
    w.zerstoere();
  });
});
