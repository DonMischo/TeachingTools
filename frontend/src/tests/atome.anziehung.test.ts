/** Kräfte zwischen Molekülen von nah: Reihenfolge wie bei den Siedepunkten, Gleichtakt der Wolken nur in der Nähe. */
import { describe, expect, it } from "vitest";
import { anziehung, beruehrungen, DREI_KRAEFTE, gleichtakt, MOLEKUELE_NAH, nah, neuesPaar, REIHEN, ruhelage, schrittNah, zusammenhalt } from "@/lib/atome/anziehung";
import { einzelSzene } from "@/lib/atome/teilchen";
import { STOFFE, stoff } from "@/lib/atome/stoffe";

const neuerZufall = (s = 5) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

describe("Anziehung im Bild", () => {
  it.each(REIHEN.map(r => [r.id, r] as const))("%s: wer im Bild stärker zieht, siedet auch höher", (_id, r) => {
    const w = r.ids.map(id => ruhelage(id).gesamt), t = r.ids.map(id => nah(id).siede);
    for (let i = 1; i < w.length; i++) {
      expect(w[i], `${r.ids[i]} gegen ${r.ids[i - 1]}: ${w.map(x => x.toFixed(2)).join(" ")}`).toBeGreaterThan(w[i - 1]);
      expect(t[i]).toBeGreaterThan(t[i - 1]);
    }
  });
  it("Pentan berührt den Nachbarn an mehr Stellen als Neopentan, bei gleicher Elektronenzahl", () => {
    expect(nah("pentan").elektronen).toBe(nah("neopentan").elektronen);
    expect(ruhelage("pentan").kontakte).toBeGreaterThan(ruhelage("neopentan").kontakte);
  });
  it("drei Kräfte: Propan nur Wolken, Ethanal Dipole, Ethanol die Brücke", () => {
    const [p, a, e] = DREI_KRAEFTE.map(id => ruhelage(id));
    expect(p.polar).toBe(0);
    expect(a.polar).toBeGreaterThan(0.5);
    expect(a.gesamt).toBeGreaterThan(p.gesamt);
    expect(e.gesamt).toBeGreaterThan(a.gesamt);
    for (const id of DREI_KRAEFTE) expect(Math.abs(nah(id).elektronen - 25)).toBeLessThanOrEqual(1);
  });
  it("weit weg zieht fast nichts, losgelassen in der Nähe finden sie zusammen", () => {
    const P = neuesPaar("pentan", 3);
    expect(anziehung(P).gesamt).toBeLessThan(0.05);
    const Q = neuesPaar("pentan", 1.3), vorher = anziehung(Q).gesamt;
    for (let i = 0; i < 300; i++) schrittNah(Q, 1 / 60, neuerZufall());
    expect(anziehung(Q).gesamt).toBeGreaterThan(2 * vorher);
  });
});

describe("Wolken", () => {
  const mittel = (weit: number, id = "xe") => {
    const P = neuesPaar(id, weit), z = neuerZufall(9);
    let g = 0, px = 0;
    for (let i = 0; i < 6000; i++) { schrittNah(P, 1 / 60, z, false); if (i > 200) { g += gleichtakt(P) / 5800; px += P.p[0][0][0] / 5800; } }
    return { g, px };
  };
  it("im Kontakt gehen sie im Mittel im Gleichtakt, weit weg nicht", () => {
    const nahe = mittel(1), fern = mittel(4);
    expect(nahe.g).toBeGreaterThan(0.02);
    expect(Math.abs(fern.g)).toBeLessThan(nahe.g / 8);
  });
  it("über die Zeit gemittelt ist kein Molekül ein Dipol", () => expect(Math.abs(mittel(1).px)).toBeLessThan(0.08));
  it("beim Helium schwankt weniger als beim Xenon", () => expect(mittel(1, "he").g).toBeLessThan(mittel(1).g / 3));
});

describe("Im Gefäß", () => {
  it("Flüssiges hat viele Berührungen, Gas keine", () => {
    const z = neuerZufall(3);
    expect(beruehrungen(einzelSzene("pentan", 20, z)).length).toBeGreaterThan(100);
    expect(beruehrungen(einzelSzene("pentan", 60, z))).toHaveLength(0);
  });
  it("jeder Stoff hat seinen Zusammenhalt", () => {
    expect(["ch4", "br2", "he", "h2o", "hcl", "fe", "nacl", "sio2"].map(id => zusammenhalt(stoff(id))))
      .toEqual(["london", "london", "london", "bruecke", "dipol", "metall", "ionen", "netz"]);
    expect(STOFFE.every(s => zusammenhalt(s))).toBe(true);
  });
  it("Siedepunkte sind dieselben wie in der Stoffliste", () => {
    for (const m of MOLEKUELE_NAH) { const s = STOFFE.find(x => x.id === m.id); if (s) expect(s.siede, m.id).toBeCloseTo(m.siede, 0); }
  });
});
