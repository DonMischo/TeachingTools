import { describe, expect, it } from "vitest";
import { SZENEN } from "@/lib/ruhesafari/szenen";
import { STILE } from "@/components/ruhesafari/stile";
import { PIXEL_SAETZE } from "@/components/ruhesafari/stile/pixel";

describe("Ruhe-Safari: Szenen und Stile", () => {
  it("jede Szene hat 5 häufige, 3 ungewöhnliche, 1 seltenes, 1 episches Tier je Zehnerreihe – mit gültigem Ort", () => {
    expect(SZENEN.map(s => s.id)).toEqual(["savanne", "riff", "wald", "arktis", "dschungel", "urzeit", "fantasie"]);
    for (const s of SZENEN) {
      const zahl = (st: string) => s.tiere.filter(t => t.seltenheit === st).length;
      const reihen = s.tiere.length / 10;
      expect(Number.isInteger(reihen), s.id).toBe(true);
      expect([zahl("haeufig"), zahl("ungewoehnlich"), zahl("selten"), zahl("episch")], s.id).toEqual([5, 3, 1, 1].map(n => n * reihen));
      expect(new Set(s.tiere.map(t => t.id)).size).toBe(s.tiere.length);
      for (const t of s.tiere) {
        for (const [a, b] of [t.ort.x, t.ort.y]) {
          expect(a).toBeGreaterThanOrEqual(0);
          expect(b).toBeLessThanOrEqual(1);
          expect(a).toBeLessThanOrEqual(b);
        }
      }
    }
  });

  it("jedes Tier hat in jedem Stil ein Bild", () => {
    for (const stil of Object.values(STILE)) {
      for (const s of SZENEN) for (const t of s.tiere) {
        expect(stil.hatTier(s.id, t.id), `${stil.id}: ${s.id}/${t.id}`).toBe(true);
      }
    }
  });

  it("jedes Pixel-Zeichen hat eine Farbe in der Palette der Szene", () => {
    for (const [id, satz] of Object.entries(PIXEL_SAETZE)) {
      for (const [tier, zeilen] of Object.entries(satz.tiere)) {
        for (const z of zeilen) for (const c of z) {
          if (c !== ".") expect(satz.palette[c], `${id}/${tier}: »${c}«`).toBeTruthy();
        }
        expect(Object.keys(satz.palette).length).toBeLessThanOrEqual(20);
      }
    }
  });
});
