/** Das Sternmodell gegen gemessene Sterne und veröffentlichte Rechnungen */
import { describe, expect, it } from "vitest";
import { css, ende, farbe, hauptreihe, inPhase, L0, leben, lebensdauer, R0, rest, spitze, temperatur, zustand } from "@/lib/sterne/modell";
const nah = (a: number, b: number, teil: number, was = "") => expect(Math.abs(a / b - 1), `${was}: ${a} statt ${b}`).toBeLessThan(teil);

describe("Sonne (Schröder & Smith 2008)", () => {
  it("heute, am Ende der Hauptreihe, als Riese", () => {
    nah(L0(1), .7, .01); nah(R0(1), .89, .01); const j = zustand(1, 4580); nah(j.L, 1, .02); nah(j.R, 1, .02); nah(j.T, 5774, .02);
    const e = zustand(1, 9999.9); nah(e.L, 1.84, .02); nah(e.R, 1.37, .02); const r = zustand(1, 12169.9); expect(r.phase.id).toBe("riese"); nah(r.L, 2730, .03); nah(r.R, 256, .03); nah(r.T, 2602, .03); nah(lebensdauer(1), 12300, .02);
  });
});
describe("andere Massen", () => {
  it("Lebensdauer wie Ekström u. a. 2012", () => { for (const [m, t] of [[1.5, 2241.8], [2, 1008.8], [3, 320.6], [5, 88.2], [9, 26.3], [15, 11.0], [25, 6.31], [40, 4.44], [60, 3.53]]) nah(hauptreihe(m), t, .25, `${m} Sonnen`); });
  it("Hauptreihe trifft gemessene Sterne", () => {
    // Masse, Leuchtkraft, Radius, Alter in Mio. Jahren (0 = egal, dann irgendwo auf der Hauptreihe)
    for (const [n, m, L, R] of [["Proxima", .122, .00157, .154], ["61 Cygni A", .677, .150, .667], ["Alpha Centauri A", 1.079, 1.506, 1.223], ["Sirius A", 2.063, 24.7, 1.714], ["Wega", 2.15, 47.2, 2.57]] as const) {
      const p = leben(m)[1], a = inPhase(p, 0), b = inPhase(p, 1); expect(L, n).toBeGreaterThan(a.L * .72); expect(L, n).toBeLessThan(b.L * 1.4); expect(R, n).toBeGreaterThan(a.R * .85); expect(R, n).toBeLessThan(b.R * 1.15);
    }
  });
  it("Überriesen liegen bei den gemessenen", () => {
    const b = leben(15).find(p => p.id === "ueber")!, w = leben(22).find(p => p.id === "ueber")!; nah(b.R[1], 764, .2, "Beteigeuze"); nah(b.L[1], 87100, .25); expect(temperatur(b.L[1], b.R[1])).toBeGreaterThan(3300); expect(temperatur(b.L[1], b.R[1])).toBeLessThan(3900); expect(w.L[1]).toBeGreaterThan(2e5);
  });
  it("alle Phasen schließen an und bleiben glaubhaft", () => {
    for (let m = .1; m <= 60; m *= 1.07) { const l = leben(m); for (let i = 1; i < l.length; i++) nah(l[i].von + 1e4, l[i - 1].von + l[i - 1].dauer + 1e4, 1e-9);
      for (const p of l) if (["haupt", "riese", "helium", "agb", "ueber"].includes(p.id)) for (const a of [0, .5, 1]) { const z = inPhase(p, a); expect(z.T, `${m.toFixed(2)} ${p.id} ${a}`).toBeGreaterThan(2300); expect(z.T, `${m.toFixed(2)} ${p.id} ${a}`).toBeLessThan(50000); if (p.id === "riese" && a === 1 || p.id === "agb" && a === 1) expect(z.T).toBeLessThan(4600); } }
  });
  it("Enden: schwerer heißt kürzer, Rest wird kleiner", () => { expect([1, 7.9, 12, 22, 30].map(ende)).toEqual(["weiss", "weiss", "neutron", "unsicher", "loch"]); let v = Infinity; for (let m = .1; m <= 60; m *= 1.1) { const t = lebensdauer(m); expect(t).toBeLessThan(v); v = t; } nah(rest(1).masse, .544, .02); nah(rest(1).radius, 8900, .1); expect(rest(6).radius).toBeLessThan(rest(1).radius); });
});
describe("Farbe", () => {
  it("rot, weiß, blau in der richtigen Reihenfolge", () => { const r = farbe(3000), s = farbe(5772), b = farbe(20000); expect(r[0]).toBe(1); expect(r[2]).toBeLessThan(.25); expect(Math.min(...s)).toBeGreaterThan(.75); expect(b[2]).toBe(1); expect(b[0]).toBeLessThan(.5); nah(spitze(5772), 502, .01); expect(css(6600)).toMatch(/^rgb\(/); });
});
