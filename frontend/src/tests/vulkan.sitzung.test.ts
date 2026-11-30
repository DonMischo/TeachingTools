import { describe, expect, it } from "vitest";
import { erkundet, leererSimStand } from "@/lib/simStand";
import { ausbruchText, vulkanAnsicht } from "@/lib/vulkan/sitzung";

// Vulkan.tsx meldet jeden ausgelösten Ausbruch per melden.erkundet(…, "ausbrueche").
describe("Vulkane: Stand für das Dashboard", () => {
  it("beschreibt einen Ausbruch und zählt ihn ohne Wertung", () => {
    expect(ausbruchText("Schichtvulkan", { sio2: 65, gas: 4 }, 0.62)).toBe("Schichtvulkan, SiO₂ 65 %, Gas 4 % → explosiv (62 % Asche)");
    expect(ausbruchText("Schildvulkan", { sio2: 49, gas: 0.8 }, 0.02)).toContain("→ effusiv");
    let s = leererSimStand();
    s = erkundet(s, "Typ gewählt: Schichtvulkan", "typen");
    s = erkundet(s, `Ausbruch 1: ${ausbruchText("Schichtvulkan", { sio2: 65, gas: 4 }, 0.62)}`, "ausbrueche");
    const a = vulkanAnsicht();
    expect(a.spalten.find(x => x.id === "ausbrueche")!.wert(s as never)).toBe(1);
    expect(a.spalten.find(x => x.id === "caldera")!.wert(s as never)).toBeNull();
    expect(a.rang).toBeUndefined();
    expect(a.log!(s as never).at(-1)!.text).toMatch(/^Ausbruch 1: Schichtvulkan, SiO₂ 65 %/);
  });
});
