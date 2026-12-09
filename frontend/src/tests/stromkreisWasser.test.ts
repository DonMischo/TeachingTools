import { describe, expect, it } from "vitest";
import { rechne, type WasserEinstellung } from "@/lib/stromkreis/wasser";

const basis: WasserEinstellung = { aufbau: "einzeln", antrieb: 12, ventil1: 10, ventil2: 10, bohrer: 0, rohr: 1, geschlossen: true };

describe("Wassermodell", () => {
  it("Ohmsches Gesetz über den ganzen Kreis, Spannungsfälle ergeben die Quellspannung", () => {
    const z = rechne(basis);
    expect(z.rGesamt).toBeCloseTo(12); // 10 Ω Ventil + 0,5 + 0,5 + 1 Ω Rohre
    expect(z.strom).toBeCloseTo(1);
    expect(z.uZu + z.u1 + z.uAb + z.uRueck).toBeCloseTo(12);
    expect(z.phi.hinter - z.uRueck).toBeCloseTo(0);
  });

  it("dickere Rohre: weniger Verlust in der Leitung, mehr Strom", () => {
    const duenn = rechne(basis), dick = rechne({ ...basis, rohr: 4 });
    expect(dick.strom).toBeGreaterThan(duenn.strom);
    expect(dick.uZu).toBeLessThan(duenn.uZu);
  });

  it("Knotenregel: in der Parallelschaltung teilt sich der Strom", () => {
    const z = rechne({ ...basis, aufbau: "parallel", ventil1: 10, ventil2: 40 });
    expect(z.i1 + z.i2).toBeCloseTo(z.strom);
    expect(z.i1 / z.i2).toBeCloseTo(4);
    expect(z.u1).toBeCloseTo(z.u2);
  });

  it("Reihe: gleicher Strom, die Spannung teilt sich im Verhältnis der Widerstände", () => {
    const z = rechne({ ...basis, aufbau: "reihe", ventil1: 10, ventil2: 30 });
    expect(z.i1).toBeCloseTo(z.i2);
    expect(z.u2 / z.u1).toBeCloseTo(3);
  });

  it("offener Kreis: kein Durchfluss, überall bis zur Sperre der volle Druck", () => {
    const z = rechne({ ...basis, geschlossen: false });
    expect(z.strom).toBe(0);
    expect(z.phi.nach).toBe(12);
    expect(z.phi.fass).toBe(12);
    expect(z.pQuelle).toBe(0);
  });

  it("Energie bleibt erhalten: Quelle liefert, was Ventile und Rohre verbrauchen", () => {
    const z = rechne({ ...basis, aufbau: "parallel", ventil2: 25 });
    const rohre = z.strom * (z.uZu + z.uAb + z.uRueck);
    expect(z.p1 + z.p2 + rohre).toBeCloseTo(z.pQuelle);
  });

  it("Gleichgewicht: gleich hohe Fässer, Schraube steht — nichts fließt, überall Ruhedruck", () => {
    const z = rechne({ ...basis, antrieb: 0, bohrer: 5 });
    expect(z.strom).toBe(0);
    expect(Object.values(z.phi).every(p => p === 0)).toBe(true);
  });

  it("Bohrer ist Verbraucher: senkt den Strom und bekommt seinen Teil der Leistung", () => {
    const ohne = rechne(basis), mit = rechne({ ...basis, bohrer: 6 });
    expect(mit.strom).toBeLessThan(ohne.strom);
    expect(mit.pBohrer).toBeCloseTo(mit.strom * mit.strom * 6);
    const rohre = mit.strom * (mit.uZu + mit.uAb + mit.uRueck);
    expect(mit.p1 + mit.pBohrer + rohre).toBeCloseTo(mit.pQuelle);
    expect(mit.phi.fass - mit.phi.hinter).toBeCloseTo(mit.uBohrer);
  });

  it("Hahn zu: Schraube drückt, aber Turbine und Bohrer stehen", () => {
    const z = rechne({ ...basis, bohrer: 5, geschlossen: false });
    expect(z.pBohrer).toBe(0);
    expect(z.phi.hinter).toBe(12);
  });

  it("Ventil auf 0 Ω: nur noch die Rohre bremsen, auch parallel ohne Division durch 0", () => {
    const z = rechne({ ...basis, ventil1: 0 });
    expect(z.rVentile).toBe(0);
    expect(z.strom).toBeCloseTo(12 / 2); // nur 2 Ω Rohre
    const p = rechne({ ...basis, aufbau: "parallel", ventil1: 0, ventil2: 10 });
    expect(p.i1).toBeCloseTo(p.strom);
    expect(p.i2).toBe(0);
    const beide = rechne({ ...basis, aufbau: "parallel", ventil1: 0, ventil2: 0 });
    expect(Number.isFinite(beide.i1) && Number.isFinite(beide.i2)).toBe(true);
  });

  describe("Einspeisung (Solar/Wind beim Verbraucher)", () => {
    const netz: WasserEinstellung = { ...basis, antrieb: 9, ventil1: 10, bohrer: 5, rohr: 3 };

    it("Knotenregel am Anschlusspunkt und Energiebilanz", () => {
      const z = rechne({ ...netz, einspeisung: 1 });
      expect(z.iBohrer).toBeCloseTo(z.strom + 1);
      const rohre = z.strom * (z.uZu + z.uAb + z.uRueck);
      expect(z.pQuelle + z.pEinspeisung).toBeCloseTo(z.p1 + z.pBohrer + rohre);
    });

    it("mehr Einspeisung als Verbrauch: Rückspeisung und Spannung am Anschluss über U", () => {
      const z = rechne({ ...netz, einspeisung: 3 });
      expect(z.rueckspeisung).toBe(true);
      expect(z.strom).toBeLessThan(0);
      expect(z.pQuelle).toBeLessThan(0);
      expect(z.phi.fass).toBeGreaterThan(9);
    });

    it("kritische Einspeisung trifft genau 1,1·U", () => {
      const k = rechne(netz).iKritisch;
      expect(rechne({ ...netz, einspeisung: k }).phi.fass).toBeCloseTo(9.9);
      expect(rechne({ ...netz, einspeisung: k * 0.98 }).ueberspannung).toBe(false);
      expect(rechne({ ...netz, einspeisung: k * 1.02 }).ueberspannung).toBe(true);
    });

    it("dicke Leitung ohne Engstelle verträgt mehr Einspeisung (Netzausbau)", () => {
      expect(rechne({ ...netz, ventil1: 0, rohr: 4 }).iKritisch).toBeGreaterThan(rechne(netz).iKritisch);
    });

    it("Schutz trennt den Einspeiser bei Überspannung", () => {
      const z = rechne({ ...netz, einspeisung: 5, schutz: true });
      expect(z.abgeschaltet).toBe(true);
      expect(z.iEinspeisung).toBe(0);
      expect(z.ueberspannung).toBe(false);
      expect(rechne({ ...netz, einspeisung: 1, schutz: true }).abgeschaltet).toBe(false);
    });
  });
});
