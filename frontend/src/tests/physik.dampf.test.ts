/**
 * Dampf: Sättigungsdruck, Sieden bei 100 °C, Verdampfungswärme, Dampf hebt den Kolben.
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { saettigungsdruck, siedetemperatur, verdampfungswaerme } from "@/lib/physik/kern/gas";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

describe("Formeln", () => {
  it("Wasser siedet bei Normaldruck bei 100 °C", () => {
    expect(saettigungsdruck(100) / 101325).toBeGreaterThan(0.995);
    expect(saettigungsdruck(100) / 101325).toBeLessThan(1.01);
    expect(siedetemperatur(101325) - 273.15).toBeCloseTo(100, 0);
  });
  it("auf dem Berg siedet es früher: bei 70 kPa knapp 90 °C, im Dampfkochtopf bei 2 bar etwa 120 °C", () => {
    expect(siedetemperatur(70000) - 273.15).toBeGreaterThan(87);
    expect(siedetemperatur(70000) - 273.15).toBeLessThan(93);
    expect(siedetemperatur(200000) - 273.15).toBeGreaterThan(118);
    expect(siedetemperatur(200000) - 273.15).toBeLessThan(122);
  });
  it("Verdampfungswärme: rund 40,7 kJ/mol bei 100 °C", () => {
    expect(verdampfungswaerme(373.15) / 1000).toBeGreaterThan(40);
    expect(verdampfungswaerme(373.15) / 1000).toBeLessThan(41.5);
  });
});

function lauf(sekunden: number, aendere?: (w: Welt, id: string) => void) {
  const a = bauplan("dampfmaschine")!.aufbau;
  const id = a.teile.find(t => t.art === "dampfzylinder")!.id;
  const w = new Welt(a), beo = new Beobachter(a);
  aendere?.(w, id);
  const verlauf: { t: number; T: number; h: number }[] = [];
  const ereignisse: { titel: string; zeit: number; rechnung: { formel: string } }[] = [];
  for (let i = 0; i < sekunden / TAKT; i++) {
    w.schritt(); ereignisse.push(...beo.beobachte(w).map(e => ({ ...e, zeit: i * TAKT })));
    if (i % 30 === 0) verlauf.push({ t: i * TAKT, T: w.gas(id)!.temperatur, h: w.gas(id)!.h });
  }
  return { w, id, verlauf, ereignisse };
}

describe("Dampfmaschine", () => {
  it("startet kalt im Gleichgewicht: der Kolben liegt auf dem Wasser, drin nur Dampf bei 2,3 kPa", () => {
    const { w, id } = lauf(0.5, (ww, i) => ww.setzeTeilWert(i, { heizung: 0 }));
    const z = w.gas(id)!;
    expect(z.temperatur).toBeCloseTo(293.15, 1);
    expect(z.dampf!.pDampf).toBeGreaterThan(2000);
    expect(z.dampf!.pDampf).toBeLessThan(2700);
    expect(z.h).toBeCloseTo(0.005, 3);
  });
  it("beim Sieden bleibt die Temperatur bei der Siedetemperatur des Außendrucks stehen, und der Kolben steigt", () => {
    const { w, id, verlauf } = lauf(40);
    const A = w.gas(id)!.flaeche;
    const pAussen = 101325 + (1 + 0.05) * 9.81 / A;
    const tSied = siedetemperatur(pAussen);
    const hebt = verlauf.filter(v => v.h > 0.03 && v.h < 0.3);
    expect(hebt.length).toBeGreaterThan(5);
    for (const v of hebt) expect(Math.abs(v.T - tSied)).toBeLessThan(1);
    // Mitten im Sieden geht fast die ganze Heizleistung (150 W minus Verlust) in die Verdampfung.
    const mitte = lauf(20);
    expect(mitte.w.gas(id)!.dampf!.verdampfung).toBeGreaterThan(120);
    expect(mitte.w.gas(id)!.dampf!.verdampfung).toBeLessThan(150);
    mitte.w.zerstoere();
  });
  it("Energiebilanz: bis das Wasser verdampft ist, braucht es Erwärmen + Verdampfen — und nicht viel mehr", () => {
    const a = bauplan("dampfmaschine")!.aufbau;
    const id = a.teile.find(t => t.art === "dampfzylinder")!.id;
    const w = new Welt(a);
    w.setzeTeilWert(id, { heizung: 250 });
    let i = 0;
    while (w.gas(id)!.dampf!.nDampf < 0.999 * w.gas(id)!.dampf!.nWasser && i++ < 90 / TAKT) w.schritt();
    const d = w.gas(id)!.dampf!;
    expect(d.nDampf).toBeGreaterThan(0.99 * d.nWasser);
    const tS = w.gas(id)!.temperatur;
    const kapazitaet = d.huelle + d.nWasser * 4182 * 0.018015;
    const soll = kapazitaet * (tS - 293.15) + verdampfungswaerme(tS) * d.nWasser;
    expect(d.waerme).toBeGreaterThan(soll);
    expect(d.waerme).toBeLessThan(soll * 1.25); // Rest: Verlust über die Dämmung
  });
  it("das Labor meldet Sieden und Hub mit Formeln, und der Dampf hebt die Last", () => {
    const { ereignisse, w, id } = lauf(45);
    const sieden = ereignisse.filter(e => /siedet/.test(e.titel));
    expect(sieden.length).toBe(1);
    expect(sieden[0].rechnung.formel).toMatch(/Antoine/);
    // Nicht sofort, sondern erst nach dem Aufheizen: gut 12 s bei 150 W.
    expect(sieden[0].zeit).toBeGreaterThan(10);
    expect(ereignisse.some(e => /Dampf hebt den Kolben/.test(e.titel) && /Carnot/.test(e.rechnung.formel))).toBe(true);
    expect(w.gas(id)!.h).toBeGreaterThan(0.1);
    w.zerstoere();
  });
  it("der Wirkungsgrad bleibt klein und unter der Carnot-Grenze", () => {
    const { w, id } = lauf(45);
    const z = w.gas(id)!;
    const eta = (1.05 * 9.81 * (z.h - z.start)) / z.dampf!.waerme;
    expect(eta).toBeGreaterThan(0);
    expect(eta).toBeLessThan(0.05);
    expect(eta).toBeLessThan(1 - 293.15 / z.temperatur);
  });
  it("Heizung aus: der Dampf kondensiert, der Druck fällt, der Kolben sinkt wieder", () => {
    const { w, id } = lauf(30);
    const hoch = w.gas(id)!.h;
    expect(hoch).toBeGreaterThan(0.05);
    w.setzeTeilWert(id, { heizung: 0 });
    for (let i = 0; i < 200 / TAKT; i++) w.schritt();
    expect(w.gas(id)!.h).toBeLessThan(hoch);
    expect(w.gas(id)!.temperatur).toBeLessThan(373);
  });
});
