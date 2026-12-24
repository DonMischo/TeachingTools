/** Die Zähne der Sim »Anatomie«: Anzahl, eindeutige Namen, Zahnschema. */
import { describe, expect, it } from "vitest";
import { TEILE } from "@/lib/anatomie/teile";
import { ZAEHNE } from "@/lib/anatomie/zaehne";

describe("Zähne", () => {
  it("sind 28, je Kiefer 14, und keine Knochen", () => {
    expect(ZAEHNE.reduce((s, z) => s + z.anzahl, 0)).toBe(28);
    expect(ZAEHNE.filter(z => z.de.endsWith(" oben"))).toHaveLength(7);
    expect(ZAEHNE.every(z => z.system !== "skelett")).toBe(true);
  });

  it("haben Namen und Texte, die in der ganzen Sim nur einmal vorkommen", () => {
    for (const feld of ["id", "de", "la", "text"] as const) {
      const alle = TEILE.map(t => t[feld]);
      expect(ZAEHNE.filter(z => alle.filter(w => w === z[feld]).length > 1)).toEqual([]);
    }
    expect(ZAEHNE.filter(z => z.text.length > 240)).toEqual([]);
  });

  it("tragen jede Nummer des Zahnschemas von 11 bis 47 genau einmal", () => {
    const nummern = ZAEHNE.flatMap(z => z.text.match(/\b\d\d\b/g)!).sort();
    expect(nummern).toEqual([1, 2, 3, 4].flatMap(v => [1, 2, 3, 4, 5, 6, 7].map(p => `${v}${p}`)));
    const oben = ZAEHNE.find(z => z.id === "dens-incisivus-medialis-superior")!;
    expect(oben.text).toContain("21 (links) und 11 (rechts)");
  });
});
