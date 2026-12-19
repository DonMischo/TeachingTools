/**
 * Fotowiderstand und Solarzelle: R(E), Photostrom, Kennlinie, Leerlauf, Kurzschluss, MPP, Energie.
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import {
  beleuchtungsstaerke, diodenstrom, EMPFINDLICHKEIT, ldrWiderstand, leerlaufspannung, maximaleLeistung, photostrom, UT,
} from "@/lib/physik/kern/halbleiter";
import { fuegeTeilHinzu, neuerAufbau, type Aufbau } from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

describe("Formeln", () => {
  it("LDR: bei 10 lx gerade R₁₀, zehnfaches Licht senkt R um den Faktor 10^0,8 ≈ 6,3", () => {
    expect(ldrWiderstand(10, 10000)).toBeCloseTo(10000, 6);
    expect(ldrWiderstand(10, 10000) / ldrWiderstand(100, 10000)).toBeCloseTo(10 ** 0.8, 6);
  });
  it("LDR: im Dunkeln Megaohm, im hellen Licht nie unter 50 Ω", () => {
    expect(ldrWiderstand(0, 10000)).toBeGreaterThan(1e6);
    expect(ldrWiderstand(1e9, 10000)).toBe(50);
  });
  it("Sonne: 1000 W/m² sind 100 000 lx", () => {
    expect(beleuchtungsstaerke(1000 * 0.002, 0.002)).toBeCloseTo(100000, 3);
  });
  it("Photostrom ist dem Licht proportional: 1 Sonne auf 20 cm² gibt 0,7 A in einer Zelle, 0,175 A bei vier in Reihe", () => {
    expect(photostrom(0, 0.002, 100000)).toBeCloseTo(0.7, 9);
    expect(photostrom(0, 0.002, 50000)).toBeCloseTo(0.35, 9);
    expect(photostrom(2, 0.002, 0)).toBeCloseTo(2 * EMPFINDLICHKEIT, 9);
    expect(photostrom(0, 0.002, 100000, 4)).toBeCloseTo(0.175, 9);
  });
  it("Leerlaufspannung wächst logarithmisch: doppeltes Licht gibt n·UT·ln 2 mehr", () => {
    const u1 = leerlaufspannung(0.175, 0.4, 4), u2 = leerlaufspannung(0.35, 0.4, 4);
    expect(u2 - u1).toBeCloseTo(4 * UT * Math.log(2), 3);
    expect(u1).toBeGreaterThan(1.9);
    expect(u1).toBeLessThan(2.6);
  });
  it("der MPP liegt bei 70 bis 90 % der Leerlaufspannung, die Leistung unter U_oc · I_ph", () => {
    const iph = 0.5, uoc = leerlaufspannung(iph, 0.4, 4), m = maximaleLeistung(iph, 0.4, 4);
    expect(m.u / uoc).toBeGreaterThan(0.7);
    expect(m.u / uoc).toBeLessThan(0.95);
    expect(m.p).toBeLessThan(uoc * iph);
    expect(m.p).toBeGreaterThan(0.7 * uoc * iph);
    // Die Kennlinie gibt am MPP den Strom I_ph − I_D.
    expect(m.i).toBeCloseTo(iph - diodenstrom(m.u, 0.4, 4), 9);
  });
});

function zelleMitLast(ohm: number | null, zusatz: number) {
  let a: Aufbau = neuerAufbau();
  const s = fuegeTeilHinzu(a, "solarzelle", { x: 0, y: 1 }, { ...standardWerteTeil("solarzelle"), zusatz }); a = s.aufbau;
  const ids = { zelle: s.id, last: "" };
  if (ohm !== null) {
    const r = fuegeTeilHinzu(a, "widerstand", { x: 0.3, y: 1 }, { ...standardWerteTeil("widerstand"), widerstand: ohm }); a = r.aufbau;
    ids.last = r.id;
    a = { ...a, verbinder: [
      ...a.verbinder,
      { id: "k1", art: "kabel", a: { teil: s.id, punkt: { x: 0.05, y: 0 } }, b: { teil: r.id, punkt: { x: -0.05, y: 0 } }, werte: {} },
      { id: "k2", art: "kabel", a: { teil: r.id, punkt: { x: 0.05, y: 0 } }, b: { teil: s.id, punkt: { x: -0.05, y: 0 } }, werte: {} },
    ] } as Aufbau;
  }
  return { a, ...ids };
}
const laufe = (w: Welt, s: number) => { for (let i = 0; i < s / TAKT; i++) w.schritt(); };

describe("Solarzelle im Stromkreis", () => {
  it("im Dunkeln liefert sie nichts", () => {
    const { a, zelle } = zelleMitLast(10, 0);
    const w = new Welt(a); laufe(w, 0.3);
    expect(Math.abs(w.stromMessung(zelle).strom)).toBeLessThan(1e-6);
    w.zerstoere();
  });
  it("mit Licht und Last gilt I = I_ph − I_D(U) und U = R·I — die Zelle folgt ihrer Kennlinie", () => {
    const { a, zelle, last } = zelleMitLast(5, 60000);
    const w = new Welt(a); laufe(w, 0.3);
    const m = w.stromMessung(zelle), iph = w.photostromVon(zelle);
    expect(iph).toBeCloseTo(0.525, 6); // 6 W · 0,35 A/W / 4 Zellen
    expect(m.spannung).toBeGreaterThan(1);
    // Der Strom aus der Zelle (negativ = abgegeben) ist I_D − I_ph.
    expect(-m.strom).toBeCloseTo(iph - diodenstrom(m.spannung, 0.4, 4), 4);
    // Und derselbe Strom fließt durch den Widerstand.
    expect(Math.abs(w.stromMessung(last).strom)).toBeCloseTo(-m.strom, 4);
    expect(m.spannung).toBeCloseTo(5 * -m.strom, 3);
    w.zerstoere();
  });
  it("Kurzschluss (0,001 Ω): fast der ganze Photostrom, kaum Spannung; Leerlauf: U ≈ U_oc, kein Strom", () => {
    const k = zelleMitLast(0.001, 60000);
    const wk = new Welt(k.a); laufe(wk, 0.3);
    expect(-wk.stromMessung(k.zelle).strom).toBeGreaterThan(0.99 * 0.525);
    expect(wk.stromMessung(k.zelle).spannung).toBeLessThan(0.01);
    wk.zerstoere();
    const o = zelleMitLast(1e9, 60000);
    const wo = new Welt(o.a); laufe(wo, 0.3);
    const uoc = leerlaufspannung(0.525, 0.4, 4);
    expect(wo.stromMessung(o.zelle).spannung).toBeGreaterThan(0.99 * uoc);
    expect(wo.stromMessung(o.zelle).spannung).toBeLessThan(1.01 * uoc);
    wo.zerstoere();
  });
  it("die abgegebene Leistung liegt nie über dem MPP und bei der passenden Last nahe daran", () => {
    const iph = 0.525, mpp = maximaleLeistung(iph, 0.4, 4);
    const rOpt = mpp.u / mpp.i;
    const gut = zelleMitLast(rOpt, 60000);
    const wg = new Welt(gut.a); laufe(wg, 0.3);
    const pGut = -wg.stromMessung(gut.zelle).leistung;
    expect(pGut).toBeLessThanOrEqual(mpp.p * 1.001);
    expect(pGut).toBeGreaterThan(0.97 * mpp.p);
    wg.zerstoere();
    for (const ohm of [rOpt / 5, rOpt * 5]) {
      const z = zelleMitLast(ohm, 60000);
      const w = new Welt(z.a); laufe(w, 0.3);
      expect(-w.stromMessung(z.zelle).leistung).toBeLessThan(0.8 * mpp.p);
      w.zerstoere();
    }
  });
  it("Energie: Licht = Strom + Wärme; die Zelle verheizt nur den Rest", () => {
    const { a, zelle, last } = zelleMitLast(5, 100000);
    const w = new Welt(a); laufe(w, 2);
    const lichtP = (100000 * 0.01) / 100; // W
    const p = -w.stromMessung(zelle).leistung;
    expect(p / lichtP).toBeGreaterThan(0.05);
    expect(p / lichtP).toBeLessThan(0.25); // Wirkungsgrad einer Solarzelle
    expect(w.stromMessung(last).leistung).toBeCloseTo(p, 4);
    w.zerstoere();
  });
});

describe("Bauplan Dämmerungsschalter", () => {
  const lauf = (zusatz: number) => {
    const a = bauplan("ldr-licht")!.aufbau;
    const ldr = a.teile.find(t => t.art === "ldr")!, led = a.teile.find(t => t.art === "led")!;
    const w = new Welt(a), beo = new Beobachter(a);
    w.setzeTeilWert(ldr.id, { zusatz });
    const ereignisse: { titel: string; rechnung: { formel: string } }[] = [];
    for (let i = 0; i < 1 / TAKT; i++) { w.schritt(); ereignisse.push(...beo.beobachte(w)); }
    return { w, ldr, led, ereignisse };
  };
  it("im Dunkeln bleibt die LED aus, mit 3000 lx leuchtet sie", () => {
    const dunkel = lauf(0), hell = lauf(3000);
    expect(Math.abs(dunkel.w.stromMessung(dunkel.led.id).strom)).toBeLessThan(1e-4);
    expect(Math.abs(hell.w.stromMessung(hell.led.id).strom)).toBeGreaterThan(0.005);
    dunkel.w.zerstoere(); hell.w.zerstoere();
  });
  it("der Widerstand des LDR folgt der Formel, und das Labor meldet das Hellwerden", () => {
    const hell = lauf(3000);
    const soll = ldrWiderstand(3000, 10000);
    const m = hell.w.stromMessung(hell.ldr.id);
    expect(m.spannung / m.strom).toBeCloseTo(soll, 0);
    expect(hell.ereignisse.some(e => /Es wird hell/.test(e.titel) && /γ/.test(e.rechnung.formel))).toBe(true);
    hell.w.zerstoere();
  });
});

describe("Bauplan Solarlampe", () => {
  it("das Lämpchen bekommt Strom, und das Labor meldet Photostrom, U_oc und Wirkungsgrad", () => {
    const a = bauplan("solarlampe")!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle: { titel: string; rechnung: { formel: string; ergebnis: string } }[] = [];
    for (let i = 0; i < 1 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    const lampe = a.teile.find(t => t.art === "lampe")!;
    expect(Math.abs(w.stromMessung(lampe.id).strom)).toBeGreaterThan(0.1);
    const e = alle.find(x => /Solarzelle liefert Strom/.test(x.titel));
    expect(e).toBeTruthy();
    expect(e!.rechnung.formel).toMatch(/I_ph/);
    expect(e!.rechnung.ergebnis).toMatch(/η/);
    w.zerstoere();
  });
});
