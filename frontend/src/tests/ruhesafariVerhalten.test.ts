import { describe, expect, it } from "vitest";
import { ABKLINGEN_MS, spielraum, Wandel, ZEILE, type Tun } from "@/lib/ruhesafari/verhalten";
import { kreaturBildJetzt, figurFuer, spiegeln } from "@/components/ruhesafari/stile/kreatur";
import { ZEILEN_MS } from "@/lib/pixel/kreaturen";

const BODEN = { ort: { x: [0.3, 0.7] as [number, number], y: [0.85, 0.95] as [number, number] }, groesse: 0.2, ruhe: "atmen" as const };
const LUFT = { ...BODEN, ruhe: "schweben" as const };

function verlauf(w: Wandel, bisMs: number, schritt = 100) {
  const out = [];
  for (let t = 0; t <= bisMs; t += schritt) out.push(w.stand(t));
  return out;
}

describe("Ruhe-Safari: was Fabelwesen tun", () => {
  it("es kommt laufend an und tut danach alles vier: ruhig, laufen, Spezialaktion, ausruhen", () => {
    const w = new Wandel(5, BODEN, 0.5, 1200, true);
    const v = verlauf(w, 600_000);
    expect(v[0].tun).toBe("laufen");
    const taten = new Set<Tun>(v.map(s => s.tun));
    expect([...taten].sort()).toEqual(["ausruhen", "laufen", "ruhig", "spezial"]);
  });

  it("es bewegt sich nur beim Laufen, bleibt im Spielraum und im eigenen Bereich", () => {
    const x = 0.68; // nah am rechten Rand des Bereichs
    const v = verlauf(new Wandel(11, BODEN, x, 1200, false), 300_000);
    for (let i = 1; i < v.length; i++) {
      if (v[i].tun !== "laufen" && v[i - 1].tun !== "laufen") expect(v[i].dx).toBeCloseTo(v[i - 1].dx, 9);
      expect(Math.abs(v[i].dx)).toBeLessThanOrEqual(spielraum(false) + 1e-9);
      expect(x + v[i].dx).toBeLessThanOrEqual(0.7 + 1e-9);
    }
    expect(new Set(v.map(s => s.dx.toFixed(3))).size).toBeGreaterThan(5);
  });

  it("beim Laufen schaut es in Laufrichtung", () => {
    const v = verlauf(new Wandel(3, BODEN, 0.5, 1200, true), 300_000, 50);
    for (let i = 1; i < v.length; i++) {
      if (v[i].tun === "laufen" && v[i - 1].tun === "laufen" && v[i].zeit > v[i - 1].zeit && v[i].dx !== v[i - 1].dx) expect(v[i].rechts).toBe(v[i].dx > v[i - 1].dx);
    }
  });

  it("Fliegendes hat mehr Spielraum und treibt auf und ab", () => {
    const v = verlauf(new Wandel(8, LUFT, 0.5, 1200, true), 300_000);
    expect(Math.max(...v.map(s => Math.abs(s.dx)))).toBeGreaterThan(spielraum(false));
    expect(Math.max(...v.map(s => Math.abs(s.dy)))).toBeGreaterThan(0);
  });

  it("gleiche Sichtung, gleicher Ablauf", () => {
    const a = verlauf(new Wandel(42, BODEN, 0.5, 1200, true), 60_000);
    const b = verlauf(new Wandel(42, BODEN, 0.5, 1200, true), 60_000);
    expect(a).toEqual(b);
  });

  it("jede Tätigkeit spielt ihre Zeile im Bogen, Flucht die Bewegungszeile", () => {
    const f = figurFuer("einhorn")!;
    for (const tun of ["ruhig", "laufen", "spezial", "ausruhen"] as Tun[]) {
      const { k } = kreaturBildJetzt(f, { tun, zeit: 0, dx: 0, dy: 0, rechts: true }, false, 0);
      expect(Math.floor(k / 4)).toBe(ZEILE[tun]);
    }
    expect(Math.floor(kreaturBildJetzt(f, null, true, 500).k / 4)).toBe(1);
  });

  it("Spezialaktion, Ruhen und Stehen laufen einmal durch, nur Bewegung in Schleife", () => {
    const f = figurFuer("einhorn")!;
    const bild = (tun: Tun, zeit: number) => kreaturBildJetzt(f, { tun, zeit, dx: 0, dy: 0, rechts: true }, false, 0).k;
    const nachEinmal = (tun: Tun) => 4 * ZEILEN_MS[ZEILE[tun]] + 10;
    expect(bild("spezial", nachEinmal("spezial") - 20)).toBe(ZEILE.spezial * 4 + 3);
    expect(bild("spezial", nachEinmal("spezial"))).toBe(0); // steht dann still
    expect(bild("ruhig", nachEinmal("ruhig"))).toBe(0);
    expect(bild("ausruhen", nachEinmal("ausruhen") * 3)).toBe(ZEILE.ausruhen * 4 + 3); // bleibt liegen
    expect(bild("laufen", nachEinmal("laufen"))).toBe(ZEILE.laufen * 4); // läuft weiter
    // Schwebendes bewegt die Flügel auch im Stehen weiter
    const luft = figurFuer("phoenix")!;
    expect(kreaturBildJetzt(luft, { tun: "ruhig", zeit: 4 * ZEILEN_MS[0] + 10, dx: 0, dy: 0, rechts: true }, false, 0).k).toBe(0);
    expect(kreaturBildJetzt(luft, { tun: "ruhig", zeit: 5 * ZEILEN_MS[0] + 10, dx: 0, dy: 0, rechts: true }, false, 0).k).toBe(1);
  });

  it("nach einer Spezialaktion dauert es, bis die nächste kommt", () => {
    for (const nr of [1, 2, 3, 5, 8, 13]) {
      const v = verlauf(new Wandel(nr, BODEN, 0.5, 600, true), 900_000, 100);
      const starts: number[] = [];
      v.forEach((s, i) => { if (s.tun === "spezial" && (i === 0 || v[i - 1].tun !== "spezial" || s.zeit < v[i - 1].zeit)) starts.push(i * 100); });
      expect(starts.length).toBeGreaterThan(1);
      for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(ABKLINGEN_MS[0]);
    }
  });

  it("Bögen mit Blick nach links werden zum Rechtslaufen gespiegelt", () => {
    expect(spiegeln(figurFuer("einhorn")!, true)).toBe(false);
    expect(spiegeln(figurFuer("einhorn")!, false)).toBe(true);
    expect(spiegeln(figurFuer("kokatrix")!, true)).toBe(true);
  });
});
