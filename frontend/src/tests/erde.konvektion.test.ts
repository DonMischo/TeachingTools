import { describe, expect, it } from "vitest";
import { Konvektion, viskositaetAusRa } from "@/lib/erde/konvektion";

const fest = () => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const klein = { nx: 40, nz: 16, seiten: 2.5 };

describe("Mantelkonvektion", () => {
  it("heißes Gestein steigt auf, kaltes sinkt", () => {
    const k = new Konvektion({ ...klein, ra: 1e5, kernHeizt: false }, fest());
    k.T.fill(0.5);
    k.heizeFleck(1.25, 0.5, 0.5, 0.1);
    k.stokes();
    expect(k.geschwindigkeit(1.25, 0.5)[1]).toBeGreaterThan(0);
    k.T.fill(0.5);
    k.heizeFleck(1.25, 0.5, -0.5, 0.1);
    k.stokes();
    expect(k.geschwindigkeit(1.25, 0.5)[1]).toBeLessThan(0);
  });

  it("unter der kritischen Rayleigh-Zahl (≈ 657) bleibt es bei Wärmeleitung", () => {
    const k = new Konvektion({ ...klein, ra: 300 }, fest());
    for (let i = 0; i < 400; i++) k.schritt();
    expect(k.maxTempo()).toBeLessThan(0.5);
    expect(k.nusselt()).toBeCloseTo(1, 1);
  });

  it("darüber setzt Konvektion ein und transportiert mehr Wärme", () => {
    const k = new Konvektion({ ...klein, ra: 2e4 }, fest());
    for (let i = 0; i < 1500; i++) k.schritt();
    expect(k.maxTempo()).toBeGreaterThan(10);
    expect(k.nusselt()).toBeGreaterThan(2);
  });

  it("ein Kontinent als Deckel staut die Wärme unter sich", () => {
    const ohne = new Konvektion({ ...klein, ra: 2e4, kernHeizt: false, zerfall: 8 }, fest());
    const mit = new Konvektion({ ...klein, ra: 2e4, kernHeizt: false, zerfall: 8, deckel: [0.3, 0.7] }, fest());
    for (let i = 0; i < 1500; i++) { ohne.schritt(); mit.schritt(); }
    const unter = (k: Konvektion) => k.temperatur(1.25, 0.9);
    expect(unter(mit)).toBeGreaterThan(unter(ohne) + 0.05);
  });

  it("die Rayleigh-Zahl des echten Mantels passt zu 10²¹–10²² Pa·s", () => {
    expect(Math.log10(viskositaetAusRa(1e7))).toBeGreaterThan(21);
    expect(Math.log10(viskositaetAusRa(1e7))).toBeLessThan(22);
  });

  it("mit 80 statt aller Wellen bleibt die Strömung dieselbe (Wilson-Zyklus auf Schulrechnern)", () => {
    const o = { nx: 240, nz: 24, seiten: 13.333, ra: 6e4, kernHeizt: false, zerfall: 8 }, a = new Konvektion(o, fest());
    for (let i = 0; i < 40; i++) { for (let j = 3; j < 20; j++) { a.T[a.idx(60, j)] = 0; a.T[a.idx(150, j)] = 1.1; } a.schritt(); }
    const b = new Konvektion({ ...o, moden: 80 }, fest()); b.T.set(a.T); a.stokes(); b.stokes();
    let tempo = 0, fehler = 0;
    for (let i = 0; i < a.u.length; i++) { tempo = Math.max(tempo, Math.hypot(a.u[i], a.w[i])); fehler = Math.max(fehler, Math.hypot(a.u[i] - b.u[i], a.w[i] - b.w[i])); }
    expect(fehler / tempo).toBeLessThan(0.03);
  });
});
