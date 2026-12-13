// Illustrierte Lexi (noch nicht eingebaut): Abläufe passen zu den Bögen, Bögen liegen in public/.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import LEXI from "@/lib/lexiIllustriert.json";
import { ILLUSTRIERTE_ANIMATIONEN, LexiIllustriert } from "@/components/begleiterin/LexiIllustriert";

describe("Illustrierte Lexi", () => {
  it("jede Animation zeigt Bilder 0–15 eines vorhandenen Bogens; »Hi Listen« ohne das Herz (Bild 16)", () => {
    expect(ILLUSTRIERTE_ANIMATIONEN).toEqual(["blaettern", "hiListen", "umschauen"]);
    for (const [name, a] of Object.entries(LEXI.animationen)) {
      expect(a.frames.every(f => Number.isInteger(f) && f >= 0 && f < 16), name).toBe(true);
      expect(new Set(a.frames).size, name).toBe(name === "hiListen" ? 15 : 16);
      expect(a.ms).toBeGreaterThan(0);
      expect(existsSync(join(process.cwd(), "public", a.bild)), a.bild).toBe(true);
    }
    expect(LEXI.animationen.hiListen.frames).not.toContain(15);
    expect(LEXI.animationen.hiListen.frames.at(-1)).toBe(14);
  });

  it("spielt bis zum Ende und meldet es; Ausschnitt nach Spalte und Zeile", () => {
    vi.useFakeTimers();
    try {
      const fertig = vi.fn();
      const { container } = render(<LexiIllustriert animation="blaettern" groesse={100} onEnde={fertig} />);
      const el = () => container.querySelector<HTMLElement>("[data-frame]")!;
      expect(el().style.backgroundSize).toBe("400px 400px");
      act(() => { vi.advanceTimersByTime(LEXI.animationen.blaettern.ms * 5); });
      expect(el().dataset.frame).toBe("5");
      expect(el().style.backgroundPosition).toBe("-100px -100px");
      act(() => { vi.advanceTimersByTime(LEXI.animationen.blaettern.ms * 20); });
      expect(fertig).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
