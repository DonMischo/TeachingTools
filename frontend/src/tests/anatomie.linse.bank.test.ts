/** Optische Bank: Maßstab, Bilder vorn und die Entscheidungen beim Zeichnen der Strahlen. */
import { describe, expect, it } from "vitest";
import { BANK, KERZE_CM, LINSE_CM, OEFFNUNG, cmBei, fleckBild, hochBei, lupenBild, schirmBild, xVon, yVon, zeichneBank, VORN } from "@/lib/anatomie/linse/bank";
import { ARTEN, aufgaben, bildpunkt, rasteNach, rasteVor, trifft, wege, winkel } from "@/lib/anatomie/linse/bauen";
import { bildweite, fall, hauptstrahl, lichtfleck } from "@/lib/anatomie/linse/optik";

describe("Maßstab der Bank", () => {
  it("cm und Bildpunkte gehen hin und zurück, in beiden Richtungen 4 Punkte je cm", () => {
    expect(xVon(0)).toBe(BANK.rand + LINSE_CM * 4);
    expect(xVon(5) - xVon(0)).toBe(20);
    expect(yVon(0) - yVon(5)).toBe(20);
    expect(cmBei(xVon(-12.5))).toBe(-12.5);
    expect(hochBei(yVon(-3))).toBe(-3);
  });
  it("g bis 36 cm und Schirm bis 40 cm passen ins Bild", () => {
    expect(xVon(-36)).toBeGreaterThanOrEqual(7);
    expect(xVon(40)).toBeLessThanOrEqual(BANK.breite - 7);
  });
  it("die Bank ist 320 × 200, deckend und ohne benannte Teile", () => {
    const b = zeichneBank({ f: 8, g: 18, schirm: 14, brennpunkte: true, bild: { b: 14.4, virtuell: false } });
    expect([b.breite, b.hoehe, b.teile.length]).toEqual([320, 200, 0]);
    expect(b.farben.filter((_, i) => i % 4 === 3).every(a => a === 255)).toBe(true);
    expect(b.ids.every(n => n === 0)).toBe(true);
  });
});

/** Schwerpunkt der roten Kerzenpunkte im Bild von vorn. */
function rot(bild: { farben: Uint8ClampedArray; breite: number }) {
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < bild.farben.length; i += 4) {
    const [r, g, bl] = bild.farben.subarray(i, i + 3);
    if (r > g + 40 && r > bl + 40) { x += (i / 4) % bild.breite; y += Math.floor(i / 4 / bild.breite); n++; }
  }
  return { x: x / n, y: y / n, n };
}

describe("Schirm von vorn", () => {
  it("das scharfe Bild steht kopf: die Kerze liegt unter der Mitte", () => {
    const b = bildweite(24, 8);
    expect(lichtfleck(OEFFNUNG, b, b)).toBe(0);
    const k = rot(schirmBild({ g: 24, f: 8, schirm: b }));
    expect(k.y).toBeGreaterThan(VORN / 2);
  });
  it("und seitenverkehrt: der Griff zeigt nach links", () => {
    // Goldene Punkte (Halter und Griff) liegen im Mittel links der Mitte
    const bild = schirmBild({ g: 16, f: 8, schirm: 16 });
    let x = 0, n = 0;
    for (let i = 0; i < bild.farben.length; i += 4) {
      const [r, g, bl] = bild.farben.subarray(i, i + 3);
      if (r > 150 && g > 100 && bl < 80) { x += (i / 4) % VORN; n++; }
    }
    expect(x / n).toBeLessThan(VORN / 2);
  });
  it("daneben verschwimmt es: die Kanten werden weich", () => {
    // größter Sprung im Rotanteil zwischen Nachbarpunkten innerhalb des Schirms
    const kante = (schirm: number) => {
      const { farben } = schirmBild({ g: 16, f: 8, schirm });
      let max = 0;
      for (let y = 3; y < VORN - 3; y++) for (let x = 3; x < VORN - 3; x++) {
        const i = (y * VORN + x) * 4;
        max = Math.max(max, Math.abs(farben[i] - farben[i + 4]));
      }
      return max;
    };
    expect(kante(30)).toBeLessThan(kante(16) / 4);
  });
  it("unscharf bleibt die Kerze als rotgelber Fleck gut zu sehen", () => {
    expect(rot(schirmBild({ g: 16, f: 8, schirm: 30 })).n).toBeGreaterThan(50);
  });
  it("der Fleck paralleler Strahlen ist heller, wenn er klein ist", () => {
    const mitte = (d: number) => fleckBild(d).farben[(48 * VORN + 48) * 4];
    expect(mitte(0)).toBeGreaterThan(mitte(12));
  });
  it("bei g = f gibt es kein Bild; die Lupe zeigt es aufrecht", () => {
    expect(bildweite(8, 8)).toBe(Infinity);
    expect(fall(8, 8)).toBe("brennpunkt");
    const k = rot(lupenBild({ g: 4, f: 8 }));
    expect(k.n).toBeGreaterThan(100);
  });
});

describe("Strahlen bauen", () => {
  const a = { g: 18, f: 8 };
  const vor = (art: (typeof ARTEN)[number]) => winkel(hauptstrahl(art, a.g, KERZE_CM, a.f)!.vor);
  const nach = (art: (typeof ARTEN)[number]) => winkel(hauptstrahl(art, a.g, KERZE_CM, a.f)!.nach);

  it("rastet auf jeden der drei Strahlen ein", () => {
    for (const art of ARTEN) {
      expect(rasteVor(vor(art) + 2, a, [])).toEqual({ art });
      expect(rasteNach(nach(art) - 2, art, a)).toBeNull();
    }
  });
  it("sagt, warum es keiner ist", () => {
    expect(rasteVor(5, a, [])).toEqual({ grund: expect.stringContaining("genau waagerecht") });
    expect(rasteVor(40, a, [])).toEqual({ grund: expect.stringContaining("keiner der drei") });
    expect(rasteVor(0, a, ["parallel"])).toEqual({ grund: expect.stringContaining("schon") });
    expect(rasteNach(0, "parallel", a)).toContain("durch den Brennpunkt F′");
    expect(rasteNach(20, "brennpunkt", a)).toContain("parallel zur optischen Achse");
  });
  it("jeder Hauptstrahl läuft durch den Bildpunkt (auch bei der Lupe, rückwärts)", () => {
    for (const x of [a, ...aufgaben(false), ...aufgaben(true)]) {
      const [b, y] = bildpunkt(x);
      for (const art of ARTEN) {
        const [, p, q] = wege(art, x).fest;
        expect(p[1] + (q[1] - p[1]) * b / q[0]).toBeCloseTo(y, 6);
      }
    }
  });
  it("Aufgaben: genug davon, reell oder Lupe, alles passt aufs Bild", () => {
    expect(aufgaben(false).length).toBeGreaterThan(20);
    expect(aufgaben(true).length).toBeGreaterThan(5);
    expect(aufgaben(false).every(x => x.g > x.f && bildpunkt(x)[0] <= 38)).toBe(true);
    expect(aufgaben(true).every(x => x.g < x.f && bildpunkt(x)[0] < 0 && bildpunkt(x)[1] > KERZE_CM)).toBe(true);
  });
  it("der Bildpunkt wird mit etwas Spielraum getroffen", () => {
    expect(trifft([14.5, -5], a)).toBeNull();
    expect(trifft([10, 0], a)).toContain("kreuzen");
  });
});
