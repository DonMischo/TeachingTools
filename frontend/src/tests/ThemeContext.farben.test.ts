/** Stilpaket der Schule (Admin → Style): Die Schrift von text-ok / text-bad folgt dem
 *  Flächenwert, solange das Paket keinen eigenen Schriftwert setzt. */
import { afterEach, describe, expect, it } from "vitest";
import { applyCustomColors } from "@/contexts/ThemeContext";

const wert = (name: string) => document.documentElement.style.getPropertyValue(name);

afterEach(() => document.documentElement.removeAttribute("style"));

describe("applyCustomColors", () => {
  it("Paket nur mit Flächenwert: die Schrift nimmt dieselbe Farbe", () => {
    applyCustomColors({ bg: "#f6f6f2", red: "#b00020" });
    expect(wert("--red")).toBe("#b00020");
    expect(wert("--red-text")).toBe("#b00020");
    expect(wert("--green-text")).toBe("");
  });

  it("Paket mit eigenem Schriftwert: beide bleiben getrennt", () => {
    applyCustomColors({ green: "#2e7d32", "green-text": "#1b5e20" });
    expect(wert("--green")).toBe("#2e7d32");
    expect(wert("--green-text")).toBe("#1b5e20");
  });
});
