// Gezeichnete Lexi: Abläufe passen zu den Bögen, Bögen liegen in public/, jede Pixel-Animation hat ein Gegenstück.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import LEXI from "@/lib/lexiIllustriert.json";
import { ILLUSTRIERTE_ANIMATIONEN, ILLUSTRIERT_FUER, LexiIllustriert } from "@/components/begleiterin/LexiIllustriert";
import { SPRITE, type AnimationName } from "@/lib/begleiterin";

/** Welche Bilder des Bogens jede Animation zeigt (Gefühle: je eine Zeile des Gefühle-Bogens). */
const BILDER: Record<string, number[]> = {
  blaettern: [...Array(16).keys()],
  hiListen: [...Array(15).keys()],            // ohne das Herz (Bild 15)
  umschauen: [...Array(16).keys()],
  ruhe: [0, 1, 2],                            // Blick nach vorn, Blinzeln
  schlafen: [2],                              // Augen zu
  freuen: [0, 1, 2, 3], traurig: [4, 5, 6, 7], staunen: [8, 9, 10, 11], wuetend: [12, 13, 14, 15],
};

describe("Illustrierte Lexi", () => {
  it("jede Animation zeigt ihre Bilder eines vorhandenen Bogens; »Hi Listen« ohne das Herz", () => {
    expect(ILLUSTRIERTE_ANIMATIONEN).toEqual(Object.keys(BILDER));
    for (const [name, a] of Object.entries(LEXI.animationen)) {
      expect([...new Set(a.frames)].sort((x, y) => x - y), name).toEqual(BILDER[name]);
      expect(a.ms).toBeGreaterThan(0);
      expect(existsSync(join(process.cwd(), "public", a.bild)), a.bild).toBe(true);
    }
    expect(LEXI.animationen.hiListen.frames.at(-1)).toBe(14);
    // Gefühle teilen sich einen Bogen, Ruhe und Schlafen den Bogen »umschauen«
    expect(new Set(["freuen", "traurig", "staunen", "wuetend"].map(n => LEXI.animationen[n as "freuen"].bild)).size).toBe(1);
    expect(LEXI.animationen.ruhe.bild).toBe(LEXI.animationen.umschauen.bild);
    expect(LEXI.animationen.ruhe.schleife).toBe(true);
  });

  it("jede Pixel-Animation hat ein gezeichnetes Gegenstück", () => {
    for (const name of Object.keys(SPRITE.animationen) as AnimationName[]) {
      expect(ILLUSTRIERTE_ANIMATIONEN, name).toContain(ILLUSTRIERT_FUER[name]);
    }
    expect(ILLUSTRIERT_FUER.idle).toBe("ruhe");
    expect(ILLUSTRIERT_FUER.freuen).toBe("freuen");
  });

  it("schleife überstimmt den Ablauf: Blättern beim Lesen läuft weiter", () => {
    vi.useFakeTimers();
    try {
      const fertig = vi.fn();
      render(<LexiIllustriert animation="blaettern" schleife onEnde={fertig} />);
      act(() => { vi.advanceTimersByTime(LEXI.animationen.blaettern.ms * 40); });
      expect(fertig).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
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
