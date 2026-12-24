import { describe, expect, it, beforeAll } from "vitest";
import { mitKugel, bizepsBauch, zeichneArm } from "@/lib/anatomie/gelenk/arm";
import { FRAGEN } from "@/lib/anatomie/gelenk/fragen";
import { zeichneKnie } from "@/lib/anatomie/gelenk/knie";
import { kniescheibe, ladeKnochen, schienbein, stelle, type Knochenbilder } from "@/lib/anatomie/gelenk/knochen";
import {
  bizepsHebel, bizepsKraft, bizepsLaenge, HOECKER, kreuzbandLaenge, POL, rutsch, schienbeinLage, trizepsLaenge,
} from "@/lib/anatomie/gelenk/mechanik";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const BEUGUNG = Array.from({ length: 29 }, (_, i) => i * 5);
const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));

describe("Ellenbogen", () => {
  it("Hebel bei 90° etwa 4 cm, nie unter 2 cm; Kraft wie im Lehrbuch", () => {
    expect(bizepsHebel(90)).toBeGreaterThanOrEqual(38);
    expect(bizepsHebel(90)).toBeLessThanOrEqual(42);
    for (const g of BEUGUNG) expect(bizepsHebel(g)).toBeGreaterThanOrEqual(20);
    // OpenStax College Physics 9.6: 4 kg bei 90° und 40 mm Hebel rund 471 N
    expect(bizepsKraft(4, 90) * bizepsHebel(90) / 40).toBeCloseTo(471, -1);
    expect(bizepsKraft(4, 90)).toBeGreaterThan(10 * 4 * 9.81);
    expect(bizepsKraft(4, 0)).toBe(0);
  });

  it("Gegenspieler: beim Beugen wird der Bizeps kürzer und der Trizeps länger", () => {
    for (const g of BEUGUNG.slice(1)) {
      expect(bizepsLaenge(g)).toBeLessThan(bizepsLaenge(g - 5));
      expect(trizepsLaenge(g)).toBeGreaterThanOrEqual(trizepsLaenge(g - 5) - 0.5);
    }
    expect(bizepsBauch(140)).toBeLessThan(0.75 * bizepsBauch(0));
  });
});

describe("Knie", () => {
  const abstand = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  it("das Kniescheibenband bleibt rund 44 mm lang", () => {
    for (const g of BEUGUNG) {
      const l = abstand(stelle(kniescheibe(g), ...POL), stelle(schienbein(g), ...HOECKER));
      expect(Math.abs(l - 44)).toBeLessThan(1.5);
    }
  });

  it("die Kreuzbänder ändern ihre Länge um weniger als 15 %", () => {
    for (const [band, von, bis] of [["vorn", 28, 38], ["hinten", 32, 42]] as const) {
      const l = BEUGUNG.map(g => kreuzbandLaenge(band, g));
      expect(Math.min(...l)).toBeGreaterThanOrEqual(von);
      expect(Math.max(...l)).toBeLessThanOrEqual(bis);
      expect((Math.max(...l) - Math.min(...l)) / l[0]).toBeLessThan(0.15);
    }
  });

  it("ohne vorderes Kreuzband rutscht das Schienbein in seiner eigenen Vorwärtsrichtung", () => {
    expect(rutsch(0)).toBe(0);
    for (const g of BEUGUNG) expect(rutsch(g)).toBeLessThanOrEqual(10);
    expect(rutsch(25)).toBe(10);
    expect(rutsch(90)).toBeLessThan(rutsch(30));
    const heil = schienbeinLage(90), kaputt = schienbeinLage(90, true);
    // bei 90° zeigt »vorn« des Unterschenkels im Bild nach unten
    expect(kaputt.du! - heil.du!).toBeCloseTo(0);
    expect(kaputt.dv! - heil.dv!).toBeCloseTo(rutsch(90));
  });
});

describe("Gelenkbilder", () => {
  let k: Knochenbilder;
  beforeAll(async () => { k = await ladeKnochen("gelenke"); });

  it("haben nur bekannte Teile", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    const bilder = [0, 90, 145].map(g => zeichneArm(k, g)).concat(
      [0, 90, 140].flatMap(g => [zeichneKnie(k, g, { schnitt: false }), zeichneKnie(k, g, { schnitt: true })]));
    for (const b of bilder) expect([...namen(b)].filter(n => !bekannt.has(n))).toEqual([]);
  });

  it("zeigen Muskeln, Bänder und Menisken; im Versuch fehlt nur das vordere Kreuzband", () => {
    for (const g of [0, 90, 140]) {
      const arm = namen(zeichneArm(k, g));
      for (const t of ["musculus-biceps-brachii", "musculus-triceps-brachii", "humerus", "ulna"]) expect(arm).toContain(t);
    }
    for (const g of [0, 30, 90]) {
      const heil = namen(zeichneKnie(k, g, { schnitt: true })), ohne = namen(zeichneKnie(k, g, { schnitt: true, ohneBand: true }));
      for (const t of ["meniscus", "cartilago-articularis", "ligamentum-patellae", "ligamentum-cruciatum-posterius"]) expect(ohne).toContain(t);
      expect(heil).toContain("ligamentum-cruciatum-anterius");
      expect(ohne).not.toContain("ligamentum-cruciatum-anterius");
    }
  });

  it("die Kugel verändert keine Teilnummern, und ohne Kugel bleibt das Bild", () => {
    const bild = zeichneArm(k, 90);
    expect(mitKugel(bild, 0, 90)).toBe(bild);
    const mit = mitKugel(bild, 10, 90);
    expect(mit.ids).toBe(bild.ids);
    expect(mit.farben).not.toEqual(bild.farben);
  });
});

it("vier Fragen mit Hinweisen, die richtige nicht immer an derselben Stelle", () => {
  expect(FRAGEN).toHaveLength(4);
  for (const f of FRAGEN) expect(f.falsch.filter(x => !x)).toHaveLength(1);
  expect(new Set(FRAGEN.map(f => f.richtig)).size).toBeGreaterThan(1);
});
