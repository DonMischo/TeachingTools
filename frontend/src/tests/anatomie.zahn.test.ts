/** Modell und Bilder zum Blatt »Zahn«: Säureangriffe über den Tag, Teile in den Schnitten. */
import { describe, expect, it } from "vitest";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";
import { mitBelag, zeichneBelag } from "@/lib/anatomie/zahn/bildBelag";
import { zeichneBackenzahn, zeichneSchneidezahn } from "@/lib/anatomie/zahn/bildZahn";
import { BEGINN, bonbonMinuten, ENDE, minutenUnter, tagGeloest, verlauf, type Art } from "@/lib/anatomie/zahn/saeure";

const um = (art: Art, ...zeiten: number[]) => verlauf(zeiten.map(zeit => ({ zeit, art })));

describe("Säuremodell", () => {
  it("Limo auf einmal etwa 30 bis 45 Minuten, in Schlucken etwa 2,5 Stunden", () => {
    expect(minutenUnter(um("limo", 600))).toBeGreaterThanOrEqual(30);
    expect(minutenUnter(um("limo", 600))).toBeLessThanOrEqual(45);
    expect(minutenUnter(um("schlucke", 600))).toBeGreaterThan(135);
    expect(minutenUnter(um("schlucke", 600))).toBeLessThan(170);
  });

  it("der pH fällt in 5 bis 10 Minuten unter 5,5 und kommt wieder zurück", () => {
    const v = um("limo", 600);
    expect(v.findIndex(m => m.ph < 5.5) + BEGINN - 600).toBeLessThanOrEqual(10);
    expect(v[v.length - 1].ph).toBeCloseTo(6.8, 1);
    expect(v).toHaveLength(ENDE - BEGINN + 1);
  });

  it("drei Bonbons zusammen sind viel besser als über den Nachmittag verteilt", () => {
    expect(minutenUnter(um("bonbon", 900, 900, 900)) * 2).toBeLessThan(minutenUnter(um("bonbon", 840, 960, 1020)));
  });

  it("Wasser und Käse greifen nicht an", () => {
    expect(minutenUnter(um("wasser", 600))).toBe(0);
    expect(minutenUnter(um("kaese", 600))).toBe(0);
  });

  it("nach dem Putzen ist der Angriff kleiner, aber Limo bleibt ein Angriff", () => {
    const geputzt = verlauf([{ zeit: 600, art: "limo" }], { morgens: true, abends: false });
    expect(minutenUnter(geputzt)).toBeLessThan(minutenUnter(um("limo", 600)));
    expect(minutenUnter(geputzt)).toBeGreaterThan(0);
  });

  it("Mineral geht verloren, kommt langsam zurück und übersteigt nie den Anfang", () => {
    const v = um("limo", 600);
    const tief = Math.min(...v.map(m => m.mineral));
    expect(tief).toBeLessThan(99);
    expect(v[v.length - 1].mineral).toBeGreaterThan(tief);
    expect(Math.max(...v.map(m => m.mineral))).toBe(100);
  });

  it("die Aufgabe verlangt drei Bonbons mit oder gleich nach einer Mahlzeit", () => {
    expect(tagGeloest([780, 780, 780])).toBe(true);
    expect(tagGeloest([795, 795, 795])).toBe(true);
    expect(tagGeloest([900, 900, 900])).toBe(false);
    expect(tagGeloest([600, 900, 1020])).toBe(false);
    expect(tagGeloest([780, 780])).toBe(false);
    expect(bonbonMinuten([780, 780, 780])).toBeLessThan(bonbonMinuten([900, 900, 900]));
  });
});

const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));
const punkte = (b: PixelBild, teil: string) => b.ids.reduce((n, id) => n + (id && b.teile[id - 1].teil === teil ? 1 : 0), 0);

describe("Zahnbilder", () => {
  const gesund = zeichneBackenzahn(0);
  it("zeigen nur bekannte Teile und alle Schichten", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    for (const b of [gesund, zeichneSchneidezahn(), zeichneBelag(false), zeichneBackenzahn("fuellung")]) {
      expect([...namen(b)].filter(n => !bekannt.has(n))).toEqual([]);
    }
    for (const b of [gesund, zeichneSchneidezahn()]) {
      for (const t of ["enamelum", "dentinum", "pulpa-dentis", "cementum", "periodontium", "gingiva", "mandibula", "nervus-alveolaris-inferior"]) {
        expect(namen(b)).toContain(t);
      }
    }
  });

  it("das Loch nimmt erst Schmelz, dann Zahnbein, dann reicht es ans Zahnmark", () => {
    const [s1, s2, s3, s4] = ([1, 2, 3, 4] as const).map(zeichneBackenzahn);
    expect(punkte(s1, "enamelum")).toBe(punkte(gesund, "enamelum"));
    expect(punkte(s2, "enamelum")).toBeLessThan(punkte(gesund, "enamelum"));
    expect(punkte(s2, "dentinum")).toBe(punkte(gesund, "dentinum"));
    expect(punkte(s3, "dentinum")).toBeLessThan(punkte(gesund, "dentinum"));
    expect(punkte(s3, "pulpa-dentis")).toBe(punkte(gesund, "pulpa-dentis"));
    expect(punkte(s4, "pulpa-dentis")).toBeLessThan(punkte(gesund, "pulpa-dentis"));
    expect(punkte(zeichneBackenzahn("fuellung"), "fuellung")).toBeGreaterThan(500);
  });

  it("die Nahaufnahme ist je Takt schnell und lässt die Teile stehen", () => {
    const grund = zeichneBelag(false), v = um("schlucke", 600);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) mitBelag(grund, 640 + i, v[640 + i - BEGINN]);
    expect((performance.now() - t0) / 20).toBeLessThan(40);
    expect(mitBelag(grund, 700, v[700 - BEGINN]).ids).toBe(grund.ids);
  });
});
