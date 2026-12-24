/** »Knochen innen«: Balkenmodell, Proben, Heilungsphasen und die Bilder. */
import { describe, expect, it } from "vitest";
import { zeichneBank, zeichneBruch } from "@/lib/anatomie/knocheninnen/bildBruch";
import { mitUmbau, zeichneFein } from "@/lib/anatomie/knocheninnen/bildFein";
import { mitKraftlinien, zeichneFemur, zeichneSchaedel } from "@/lib/anatomie/knocheninnen/bildSchnitt";
import { biegung, gebrochen, KANAL, phase, rohr, umbau } from "@/lib/anatomie/knocheninnen/last";
import { teil } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const namen = (b: PixelBild) => new Set(b.teile.map(t => t.teil));
const punkte = (b: PixelBild, id: string) => {
  const n = b.teile.findIndex(t => t.teil === id) + 1;
  return n ? b.ids.filter(i => i === n).length : 0;
};

describe("Rohr oder Stab", () => {
  it("rechnet mit gleicher Fläche und den geprüften Zahlen", () => {
    expect(rohr(0).steif).toBe(1);
    expect(rohr(0).fest).toBe(1);
    expect(rohr(0.5).steif).toBeCloseTo(1.67, 2);
    expect(rohr(0.5).fest).toBeCloseTo(1.44, 2);
    const r = rohr(0.8);
    expect(r.aussen ** 2 - r.innen ** 2).toBeCloseTo(1);
  });
});

describe("Proben", () => {
  it("ohne Kalk biegt stärker und bricht nicht, ohne Eiweiß bricht früh", () => {
    expect(biegung("ohne-kalk", 50)).toBeGreaterThan(biegung("knochen", 50));
    expect(biegung("knochen", 40)).toBeCloseTo(2 * biegung("knochen", 20));
    expect(gebrochen("ohne-kalk", 100)).toBe(false);
    expect(gebrochen("ohne-eiweiss", 40)).toBe(true);
    expect(gebrochen("knochen", 40)).toBe(false);
    expect(gebrochen("knochen", 100)).toBe(true);
  });
});

describe("Zeitverläufe", () => {
  it("die Heilung läuft durch vier Phasen", () => {
    expect([0, 30, 55, 100].map(phase)).toEqual([0, 1, 2, 3]);
  });
  it("beim Umbau wird erst gegraben, dann bis zum Kanal gefüllt", () => {
    expect(umbau(20).bauen).toBe(false);
    expect(umbau(45).loch).toBe(1);
    expect(umbau(60).bauen).toBe(true);
    expect(umbau(100).loch).toBe(KANAL);
  });
});

describe("Bilder", () => {
  it("jedes antippbare Teil gibt es", () => {
    const fein = zeichneFein();
    for (const b of [zeichneFemur(), zeichneSchaedel(), fein, mitUmbau(fein, 30), mitUmbau(fein, 70), zeichneBruch(0), zeichneBruch(30), zeichneBruch(100)]) {
      for (const id of namen(b)) expect(teil(id), id).toBeTruthy();
    }
  });
  it("Kraftlinien ändern die Farben, nicht die Teile", () => {
    const f = zeichneFemur(), k = mitKraftlinien(f);
    expect(k.ids).toBe(f.ids);
    expect(k.farben).not.toEqual(f.farben);
  });
  it("erst kommen die Abbauzellen, dann die Aufbauzellen", () => {
    const fein = zeichneFein();
    expect(punkte(mitUmbau(fein, 30), "osteoclastus")).toBeGreaterThan(0);
    expect(punkte(mitUmbau(fein, 30), "osteoblastus")).toBe(0);
    expect(punkte(mitUmbau(fein, 70), "osteoblastus")).toBeGreaterThan(0);
    expect(punkte(mitUmbau(fein, 100), "osteoclastus")).toBe(0);
  });
  it("der Bluterguss verschwindet, der Kallus kommt und wird wieder weniger", () => {
    expect(punkte(zeichneBruch(0), "haematoma")).toBeGreaterThan(500);
    expect(punkte(zeichneBruch(50), "haematoma")).toBe(0);
    expect(punkte(zeichneBruch(55), "callus")).toBeGreaterThan(2 * punkte(zeichneBruch(100), "callus"));
  });
  it("die Bruchstücke haben in der Mitte eine Lücke", () => {
    const mitte = (b: PixelBild) => Array.from({ length: 130 }, (_, y) => b.farben[(y * 320 + 160) * 4 + 3]).filter(a => a).length;
    expect(mitte(zeichneBank("ohne-eiweiss", 40, 1))).toBeLessThan(mitte(zeichneBank("ohne-eiweiss", 10)));
  });
});
