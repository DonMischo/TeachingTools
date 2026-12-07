import { describe, expect, it } from "vitest";
import { lospecFarben, lospecKennung } from "@/components/pixel/LospecFenster";

describe("Lospec", () => {
  it("Name oder Link → Kennung", () => {
    expect(lospecKennung(" Endesga 32 ")).toBe("endesga-32");
    expect(lospecKennung("PICO-8")).toBe("pico-8");
    expect(lospecKennung("https://lospec.com/palette-list/sweetie-16")).toBe("sweetie-16");
    expect(lospecKennung("../../x")).toBe("x");
  });
  it("nur echte Hex-Farben aus der Antwort", () => {
    expect(lospecFarben({ name: "Test", colors: ["1A1C2C", "zzz", 5, "ffcd75"] })).toEqual({ name: "Test", farben: ["#1a1c2c", "#ffcd75"] });
    expect(lospecFarben({ colors: [] })).toBeNull();
    expect(lospecFarben(null)).toBeNull();
  });
});
