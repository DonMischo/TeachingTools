import { describe, expect, it } from "vitest";
import { anfang, gesamt, imBlaeschen, KAPILLARE, schritt, zahlIn, type Gas, type Lage, type Zustand } from "@/lib/anatomie/lunge/diffusion";

const lauf = (s: Zustand, n: number, lage: Lage) => {
  for (let i = 0; i < n; i++) s = schritt(s, lage);
  return s;
};
const FLIESST = { strom: 3, anhalten: false };
const GASE: Gas[] = ["o2", "co2"];

describe("Diffusion", () => {
  it("gleicher Startwert, gleiches Bild; der alte Zustand bleibt unverändert", () => {
    const a = anfang(5), kopie = structuredClone(a);
    expect(lauf(a, 30, FLIESST)).toEqual(lauf(anfang(5), 30, FLIESST));
    expect(a).toEqual(kopie);
    expect(lauf(anfang(6), 30, FLIESST)).not.toEqual(lauf(a, 30, FLIESST));
  });

  it.each([false, true])("kein Teilchen geht verloren (Luft anhalten: %s)", anhalten => {
    let s = anfang(2);
    const soll = GASE.map(g => gesamt(s, g));
    for (let i = 0; i < 300; i++) {
      s = schritt(s, { strom: 4, anhalten });
      expect(GASE.map(g => gesamt(s, g))).toEqual(soll);
    }
    for (const t of s.teilchen) {
      if (t.ort === "bläschen") expect(imBlaeschen(t.x, t.y)).toBe(true);
      else expect(t.y).toBeLessThanOrEqual(KAPILLARE.tief);
    }
  });

  it("im Mittel geht Sauerstoff ins Blut und Kohlenstoffdioxid hinaus", () => {
    const s = lauf(anfang(3), 400, FLIESST);
    expect(s.netto.o2).toBeGreaterThan(40);
    expect(s.netto.co2).toBeGreaterThan(15);
  });

  it("beim Luftanhalten wird der Austausch langsamer", () => {
    const frei = lauf(anfang(4), 600, FLIESST), an = lauf(anfang(4), 600, { strom: 3, anhalten: true });
    expect(zahlIn(an, "o2", "bläschen")).toBeLessThan(zahlIn(frei, "o2", "bläschen"));
    expect(zahlIn(an, "co2", "bläschen")).toBeGreaterThan(zahlIn(frei, "co2", "bläschen"));
    expect(an.netto.o2).toBeLessThan(frei.netto.o2);
  });

  it("ohne Unterschied kein Nettostrom", () => {
    // Gleich viele Teilchen je Fläche auf beiden Seiten der Wand, kein Strom, kein Atem
    const basis = anfang(8);
    const flaecheBlaeschen = Math.PI * 79 ** 2, flaecheBlut = KAPILLARE.x1 * (KAPILLARE.tief - 4);
    let netto = 0, einseitig = 0;
    const laeufe = 6;
    for (let k = 0; k < laeufe; k++) {
      const imBl = Array.from({ length: 196 }, (_, i) => {
        const r = 78 * Math.sqrt((i + 0.5) / 196), w = i * 2.4;
        return { gas: "o2" as Gas, ort: "bläschen" as const, x: 160 + r * Math.cos(w), y: 98 + r * Math.sin(w) };
      });
      const n = Math.round((196 * flaecheBlut) / flaecheBlaeschen);
      const imBlut = Array.from({ length: n }, (_, i) =>
        ({ gas: "o2" as Gas, ort: "blut" as const, x: ((i + 0.5) / n) * KAPILLARE.x1, y: 2 + ((i * 13) % 34) }));
      const start = { ...basis, saat: k + 1, netto: { o2: 0, co2: 0 } };
      const wand = { strom: 0, anhalten: false, zu: true };
      netto += lauf({ ...start, teilchen: [...imBl, ...imBlut] }, 500, wand).netto.o2;
      einseitig += lauf({ ...start, teilchen: imBl }, 500, wand).netto.o2;
    }
    // Mit Unterschied wandern viele hinüber, ohne fast keine
    expect(einseitig / laeufe).toBeGreaterThan(30);
    expect(Math.abs(netto / laeufe)).toBeLessThan(einseitig / laeufe / 3);
  });
});
