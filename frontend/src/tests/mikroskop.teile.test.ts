// @vitest-environment node
import { describe, expect, it } from "vitest";
import { teilNachNr, TEILE, TEIL_NR } from "@/lib/mikroskop/teile";

describe("Teile", () => {
  it("haben eindeutige Kennungen, Namen und Texte", () => {
    expect(new Set(TEILE.map(t => t.id)).size).toBe(TEILE.length);
    for (const t of TEILE) {
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.text.length).toBeGreaterThanOrEqual(20);
      if (t.einfach !== undefined) expect(t.einfach.length).toBeGreaterThanOrEqual(20);
    }
  });

  it("sind von 1 an durchnummeriert und passen in ein Byte", () => {
    expect(TEILE.map(t => TEIL_NR[t.id])).toEqual(TEILE.map((_, i) => i + 1));
    expect(TEILE.length).toBeLessThan(256);
    for (const t of TEILE) expect(teilNachNr(TEIL_NR[t.id])).toBe(t);
    expect(teilNachNr(0)).toBeNull();
  });

  it("behalten die Texte aus dem Blatt »Fotosynthese«", () => {
    const anfang = (id: string) => TEILE.find(t => t.id === id)?.text.slice(0, 25);
    expect(anfang("kut")).toBe("Wachsschicht auf der Ober");
    expect(anfang("pal")).toBe("Lang gestreckte, dicht ge");
    expect(anfang("lu")).toBe("Innenraum der Thylakoide.");
    for (const id of ["kut", "oep", "pal", "sch", "lb", "uep", "sz", "ic", "am", "st", "gr", "lu", "sk", "dna"]) {
      expect(TEIL_NR[id]).toBeGreaterThan(0);
    }
  });
});
