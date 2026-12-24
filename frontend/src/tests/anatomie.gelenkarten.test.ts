/** Gelenkarten: Achsen, Beispiele, Aufgabe und die fünf Modellbilder. */
import { describe, expect, it } from "vitest";
import { art, ARTEN, AUFGABEN, vorfuehren } from "@/lib/anatomie/gelenk/arten";
import { zeichneGelenk } from "@/lib/anatomie/gelenk/modelle";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const bekannt = new Set(TEILE.map(t => t.id));
const punkte = (b: PixelBild, teil: string) => b.ids.reduce((n, id) => n + (id && b.teile[id - 1].teil === teil ? 1 : 0), 0);

describe("Gelenkarten", () => {
  it("Zahl der Achsen je Art; was nicht geht, ist benannt", () => {
    expect(ARTEN.map(a => [a.id, a.achsen.length])).toEqual([["kugel", 3], ["scharnier", 1], ["zapfen", 1], ["sattel", 2], ["ei", 2]]);
    for (const a of ARTEN) expect(a.achsen.length + a.nicht.length).toBe(3);
  });

  it("nennt nur vorhandene Teile", () => {
    const ids = ARTEN.flatMap(a => [a.modell.fest, a.modell.bewegt, ...a.beispiele.flatMap(b => b.teile)]);
    expect(ids.filter(id => !bekannt.has(id))).toEqual([]);
  });

  it("acht Aufgaben mit der richtigen Gelenkart, jede Art kommt vor", () => {
    expect(AUFGABEN.map(a => a.art)).toEqual(["kugel", "sattel", "zapfen", "ei", "scharnier", "kugel", "zapfen", "scharnier"]);
  });

  it("Vorführen bewegt eine Achse nach der anderen bis an beide Enden und endet in der Mitte", () => {
    for (const a of ARTEN) for (const sanft of [true, false]) {
      const folge = vorfuehren(a, sanft);
      expect(folge.every(w => w.filter(v => v !== 0).length <= 1)).toBe(true);
      a.achsen.forEach((x, i) => {
        expect(Math.max(...folge.map(w => w[i]))).toBe(x.max);
        expect(Math.min(...folge.map(w => w[i]))).toBe(x.min);
      });
      expect(folge[folge.length - 1].every(v => v === 0)).toBe(true);
    }
  });

  it("jedes Modell zeigt beide Knochen, und jede Achse verändert das Bild", () => {
    for (const a of ARTEN) {
      const bei = (w: number[]) => zeichneGelenk(a.id, w, a.modell.fest, a.modell.bewegt);
      const null_ = a.achsen.map(() => 0);
      const ruhe = bei(null_);
      expect([ruhe.breite, ruhe.hoehe]).toEqual([200, 180]);
      a.achsen.forEach((x, i) => {
        const b = bei(null_.map((_, j) => (i === j ? x.max : 0)));
        expect(punkte(b, a.modell.fest)).toBeGreaterThan(1500);
        expect(punkte(b, a.modell.bewegt)).toBeGreaterThan(1000);
        expect(b.farben.reduce((n, v, k) => n + (v !== ruhe.farben[k] ? 1 : 0), 0)).toBeGreaterThan(200);
      });
    }
  });

  it("ein bewegtes Bild ist schnell genug", () => {
    for (const a of ARTEN) zeichneGelenk(a.id, art(a.id).achsen.map(() => 0), a.modell.fest, a.modell.bewegt);
    const t0 = performance.now();
    for (let w = 1; w <= 20; w++) zeichneGelenk("kugel", [w, 0, 0], "os-coxae", "femur");
    expect((performance.now() - t0) / 20).toBeLessThan(100);
  });
});
