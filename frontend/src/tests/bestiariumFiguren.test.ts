import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { DORFLEUTE } from "@/lib/bestiarium/welt";
import { kachelFigur } from "@/components/bestiarium/Bestiarium";

const MAENNER = ["townsfolk_m", "merchant", "mage", "alchemist", "king", "bes_druide"];
describe("Kachel-Bilder der Personen", () => {
  it("Frauen (look …_w) sehen nie aus wie ein Mann, und jedes Bild gibt es als Datei", () => {
    for (const [ort, leute] of Object.entries(DORFLEUTE)) for (const n of leute) {
      const f = kachelFigur(n.figur, n.look);
      if (n.look?.endsWith("_w")) expect(MAENNER, `${ort}/${n.name.de}: ${f}`).not.toContain(f);
      expect(existsSync(`public/challenge/pixel/npcs/${f}_idle_1.png`), `${f} fehlt`).toBe(true);
    }
  });
  it("jeder Hüter hat eine eigene Pixelfigur, und Frauen und Männer desselben Berufs sehen verschieden aus", () => {
    const figuren = Object.values(DORFLEUTE).flat().filter(n => n.id === "hueter").map(n => n.figur);
    expect(figuren.length).toBeGreaterThanOrEqual(10);
    expect(new Set(figuren).size).toBe(figuren.length);
    expect(kachelFigur("townsfolk_m", "schmied_w")).toBe("bes_schmied_w");
    expect(kachelFigur("townsfolk_m", "schmied_m")).toBe("bes_schmied_m");
  });
});
