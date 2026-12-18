import { describe, expect, it } from "vitest";
import { STANDARD_STILE, stilCss } from "@/lib/schreibwerkstatt/vorlagen";

describe("Formatvorlagen als CSS", () => {
  it("jede Regel gilt nur im Blatt: Die Wurzel steht vor jedem Teil der Selektorliste", () => {
    const css = stilCss(STANDARD_STILE(), ".blatt");
    const selektoren = [...css.matchAll(/(?:^|})([^{}]+)\{/g)].flatMap(m => m[1].split(","));
    expect(selektoren.length).toBeGreaterThan(5);
    for (const s of selektoren) expect(s.trim().startsWith(".blatt")).toBe(true);
    expect(css).toContain(".blatt li");
  });
});
