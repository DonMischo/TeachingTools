/** Spiel »Finde es!«: Auswahl der Teile und Ablauf einer Runde. */
import { describe, expect, it } from "vitest";
import { antworte, beginne, kandidaten, weiter, type Frage, type Runde } from "@/lib/anatomie/finden";
import type { PixelBild } from "@/lib/anatomie/typen";

/** 40 × 30 Punkte; jedes Rechteck [teil, x, y, breit, hoch] bekommt eine Nummer. */
function probe(...rechtecke: [string, number, number, number, number][]): { bild: PixelBild } {
  const ids = new Uint16Array(40 * 30);
  rechtecke.forEach(([, x0, y0, b, h], i) => {
    for (let y = y0; y < y0 + h; y++) ids.fill(i + 1, y * 40 + x0, y * 40 + x0 + b);
  });
  return { bild: { breite: 40, hoehe: 30, ids, teile: rechtecke.map(([teil]) => ({ teil })), farben: new Uint8ClampedArray(40 * 30 * 4) } };
}

const fragen = (n: number): Frage[] => Array.from({ length: n }, (_, i) => ({ teil: `t${i}`, schicht: 0 }));
const null_ = () => 0;
const verfehle = (r: Runde, zufall = null_) => antworte(antworte(r, "falsch", zufall), "falsch", zufall);

describe("kandidaten", () => {
  it("nimmt Teile der Klasse ab 12 Punkten, mit der Schicht des größten Flecks", () => {
    const schichten = [
      probe(["os-frontale", 0, 0, 4, 3], ["os-zygomaticum", 10, 0, 11, 1], ["os-sphenoidale", 0, 10, 10, 10]),
      probe(["os-frontale", 0, 0, 10, 10]),
    ];
    expect(kandidaten(schichten, 6)).toEqual([{ teil: "os-frontale", schicht: 1 }]);
    expect(kandidaten(schichten, 10).map(f => f.teil)).toEqual(["os-frontale", "os-sphenoidale"]);
  });
});

describe("Runde", () => {
  it("hat 10 verschiedene Fragen, bei wenigen Teilen entsprechend weniger", () => {
    const r = beginne(fragen(20), Math.random);
    expect(new Set(r.fragen.map(f => f.teil)).size).toBe(10);
    expect(beginne(fragen(3), Math.random).fragen).toHaveLength(3);
  });

  it("gibt beim ersten Versuch 1 Punkt, beim zweiten ½, dann die Auflösung", () => {
    let r = beginne(fragen(12), null_);
    r = antworte(r, r.fragen[0].teil, null_);
    expect(r).toMatchObject({ stand: "richtig", punkte: 1 });
    expect(antworte(r, "falsch", null_)).toBe(r);
    r = antworte(weiter(r), "falsch", null_);
    expect(r).toMatchObject({ stand: "offen", fehler: 1 });
    expect(weiter(r)).toBe(r);
    r = antworte(r, r.fragen[1].teil, null_);
    expect(r).toMatchObject({ stand: "richtig", punkte: 1.5 });
    r = verfehle(weiter(r));
    expect(r).toMatchObject({ stand: "aufgeloest", punkte: 1.5, verfehlt: [r.fragen[2].teil] });
  });

  it.each([[0, 2], [0.99, 3]])("bringt ein verfehltes Teil einmal wieder (Zufall %s: %s Fragen später)", (z, abstand) => {
    let r = beginne(fragen(12), null_);
    const id = r.fragen[0].teil;
    r = verfehle(r, () => z);
    expect(r.fragen).toHaveLength(10);
    expect(r.fragen[abstand].teil).toBe(id);
    for (let i = 0; i < abstand; i++) r = weiter(i ? antworte(r, r.fragen[r.nr].teil, null_) : r);
    r = verfehle(r);
    expect(r.fragen.filter(f => f.teil === id)).toHaveLength(2);
    expect(r.verfehlt).toEqual([id]);
  });

  it("bleibt auch bei lauter Fehlern gleich lang, nie zweimal dasselbe Teil nacheinander", () => {
    for (let lauf = 0; lauf < 200; lauf++) {
      let r = beginne(fragen(1 + (lauf % 12)), Math.random);
      const n = r.fragen.length;
      while (r.nr < r.fragen.length) r = weiter(verfehle(r, Math.random));
      expect(r.fragen).toHaveLength(n);
      r.fragen.forEach((f, i) => expect(f.teil).not.toBe(r.fragen[i + 1]?.teil));
    }
  });
});
