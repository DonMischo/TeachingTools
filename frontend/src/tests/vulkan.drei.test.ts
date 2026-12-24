// Vulkan als Blockbild: Schnittwände, Schichten und Untertitel (ohne Grafikkarte prüfbar)
import { describe, expect, it } from "vitest";
import { ausbrechen, ausbruchBeenden, caldera, schritt, TYPEN, vulkanStart } from "@/lib/vulkan/modell";
import { schnittLinie } from "@/lib/vulkan/zeichnen";
import { bisRand, groessterSee, HALB, mass, ort, REIHEN, SPALTEN, waende, wandSpalten, zelleBei, zeigeLava } from "@/lib/vulkan/drei/masse";
import { geschehen } from "@/components/vulkan/Vulkan";

const schicht = TYPEN.find(t => t.id === "schicht")!.magma, schild = TYPEN.find(t => t.id === "schild")!.magma;

describe("Schnittwände", () => {
  it("bei 180° liegen beide auf der Linie A–B des Schemas", () => {
    const v = vulkanStart(7, false, false);
    for (const w of [0, 0.6, 1.4, 2.7]) {
      const l = schnittLinie(v, w), len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y), [a, b] = waende(w, Math.PI);
      const quer = (r: [number, number]) => (r[0] * (l.b.y - l.a.y) - r[1] * (l.b.x - l.a.x)) / len;
      expect(quer(a)).toBeCloseTo(0, 6);
      expect(quer(b)).toBeCloseTo(0, 6);
      expect(a[0] * b[0] + a[1] * b[1]).toBeCloseTo(-1, 6);
    }
  });
  it("reichen bis zum Blockrand", () => {
    expect(bisRand(0, 0, [1, 0])).toBeCloseTo(HALB, 6);
    const r = Math.SQRT1_2, d = bisRand(2, -1, [r, r]);
    expect(Math.max(2 + r * d, -1 + r * d)).toBeCloseTo(HALB, 6);
  });
  it("Zelle ↔ Einheit", () => {
    const v = vulkanStart(7, false, false);
    expect(ort(v, v.n / 2)).toBeCloseTo(0, 6);
    expect(zelleBei(v, ort(v, 37.5))).toBeCloseTo(37.5, 6);
    expect(mass(v).ueberhoehung).toBe(2);
  });
});

describe("Schichten auf der Wand", () => {
  const v = vulkanStart(7, false, false);
  for (let i = 0; i < 6; i++) { ausbrechen(v, schicht); ausbruchBeenden(v); }
  const [a] = waende(0, Math.PI), len = bisRand(ort(v, v.mitte % v.n + 0.5), ort(v, Math.floor(v.mitte / v.n) + 0.5), a), f = new Float32Array(SPALTEN * REIHEN);
  wandSpalten(v, a, len, v.B[v.mitte], f);
  it("steigen in jeder Spalte an, damit das Halbieren im Shader stimmt", () => {
    for (let s = 0; s < SPALTEN; s++) for (let k = 1; k < REIHEN; k++) expect(f[k * SPALTEN + s]).toBeGreaterThanOrEqual(f[(k - 1) * SPALTEN + s]);
  });
  it("enden am Schlot auf der Geländehöhe des Modells", () => {
    expect(f[(REIHEN - 1) * SPALTEN] + v.B[v.mitte]).toBeCloseTo(v.G[v.mitte] + zeigeLava(v.L[v.mitte]), 0);
  });
});

describe("Untertitel", () => {
  it("nennt Aschesäule, Lava und Ruhe", () => {
    const v = vulkanStart(7, false, false);
    expect(geschehen(v)).toBeNull();
    ausbrechen(v, schicht);
    expect(geschehen(v)).toMatch(/Asche/);
    while (v.ausbruch?.asche) schritt(v);
    expect(geschehen(v)).toMatch(/Zähe Lava/);
    ausbruchBeenden(v);
    v.wolke = null;
    expect(geschehen(v)).toBeNull();
    caldera(v, schicht);
    expect(geschehen(v)).toMatch(/Caldera/);
  });
  it("Basalt fließt dünnflüssig", () => {
    const v = vulkanStart(7, false, false);
    ausbrechen(v, schild);
    while (v.ausbruch?.asche) schritt(v);
    expect(geschehen(v)).toMatch(/Basaltlava/);
  });
});

describe("Kratersee", () => {
  const n = 12, seen = new Uint8Array(n * n), h = new Float64Array(n * n).fill(100), setze = (i0: number, i1: number, j0: number, j1: number, tief: number) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { seen[j * n + i] = 1; h[j * n + i] = tief; } };
  setze(1, 2, 1, 2, 80); setze(6, 9, 6, 8, 50); h[7 * n + 5] = 72;
  it("nimmt den größten See, nicht den Mittelwert aller Seen", () => {
    const s = groessterSee(seen, h, n)!;
    expect(s.zellen).toHaveLength(12);
    expect(s.zellen.every(k => k % n >= 6 && Math.floor(k / n) >= 6)).toBe(true);
    expect(s.spiegel).toBe(72);
  });
  it("Pfützen zählen nicht", () => expect(groessterSee(new Uint8Array(n * n), h, n)).toBeNull());
});
