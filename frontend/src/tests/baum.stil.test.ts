// Baumleben: Stilregeln gelten nur unter .baumleben, @media-Regeln bleiben dabei gültig.
import { describe, expect, it } from "vitest";
import { BL } from "@/lib/baum/bl";
import "@/lib/baum/util";

describe("BL.scope", () => {
  const css = BL.scope(":root { --a: 1 }\n.a, .b { color: red }\n  @media (max-width: 480px) { .rings { display: grid } }\n@keyframes x { from { top: 0 } 50% { top: 1px } }") as string;
  it("setzt den Bereich vor jede Regel", () => {
    expect(css).toContain(".baumleben { --a: 1 }");
    expect(css).toContain(".baumleben .a, .baumleben .b { color: red }");
  });
  it("lässt @media und @keyframes stehen und begrenzt nur die Regeln darin", () => {
    expect(css).not.toMatch(/\.baumleben\s+@/);
    expect(css).toContain("@media (max-width: 480px) { .baumleben .rings { display: grid } }");
    expect(css).toContain("@keyframes x { from { top: 0 } 50% { top: 1px } }");
  });
});
