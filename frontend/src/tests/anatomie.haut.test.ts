/** Modell und Bilder zum Blatt »Haut«: Wärmebilanz, Reize, Zweipunkt-Test, Teile und Tempo. */
import { describe, expect, it } from "vitest";
import { FUEHLER_ORT, grenze, oberkante, zeichneHaut } from "@/lib/anatomie/haut/bildHaut";
import { mitReiz, mitWaerme } from "@/lib/anatomie/haut/bildWarm";
import { BEGINN, ENDE, feuert, FUEHLER, REIZE, spuertZwei, STELLEN } from "@/lib/anatomie/haut/fuehlen";
import { TAETIGKEIT, waerme } from "@/lib/anatomie/haut/waerme";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));

describe("Wärmebilanz", () => {
  it("20 °C im Sitzen: ausgeglichen ohne Schweiß", () => {
    const w = waerme(20, TAETIGKEIT.sitzen, "trocken");
    expect(w.schweiss).toBe(0);
    expect(w.folge).toBe("gleich");
    expect(w.trocken).toBeCloseTo(100);
  });
  it("30 °C beim Rennen: etwa 1 l Schweiß je Stunde", () => {
    const w = waerme(30, TAETIGKEIT.rennen, "trocken");
    expect(w.weite).toBe(1);
    expect(w.schweiss).toBeCloseTo(1, 1);
  });
  it("45 °C: die Luft heizt, trocken reicht Schwitzen, schwül nicht", () => {
    const w = waerme(45, TAETIGKEIT.sitzen, "trocken");
    expect(w.trocken).toBeLessThan(0);
    expect(w.verdunstet).toBeCloseTo(w.erzeugt - w.trocken);
    expect(w.folge).toBe("gleich");
    const s = waerme(45, TAETIGKEIT.sitzen, "schwuel");
    expect(s.verdunstet).toBe(150);
    expect(s.folge).toBe("steigt");
  });
  it("0 °C: Gefäße eng, Haare auf, Zittern; erst noch kälter reicht es nicht mehr", () => {
    const w = waerme(0, TAETIGKEIT.sitzen, "trocken");
    expect([w.weite, w.haareAuf, w.folge]).toEqual([0, true, "gleich"]);
    expect(w.zittern).toBeCloseTo(146.5);
    expect(waerme(-20, TAETIGKEIT.sitzen, "trocken").folge).toBe("sinkt");
  });
});

describe("Fühlen", () => {
  it("die Feder meldet nur Anfang und Ende, der Druck die ganze Zeit", () => {
    const mitte = (BEGINN + ENDE) / 2;
    expect([feuert("feder", BEGINN + 0.1), feuert("feder", mitte), feuert("feder", ENDE - 0.1)]).toEqual([true, false, true]);
    expect([feuert("druck", BEGINN + 0.1), feuert("druck", mitte), feuert("druck", ENDE - 0.1)]).toEqual([true, true, true]);
    expect(feuert("druck", ENDE + 0.1)).toBe(false);
    expect(new Set(REIZE.map(r => r.fuehler))).toEqual(new Set(FUEHLER));
  });
  it("Zweipunkt-Schwellen in mm", () => {
    expect(STELLEN.map(s => [s.id, s.schwelle])).toEqual([["finger", 3], ["lippe", 3], ["handflaeche", 10], ["unterarm", 35], ["ruecken", 40]]);
    expect([spuertZwei("ruecken", 39), spuertZwei("ruecken", 40), spuertZwei("finger", 3)]).toEqual([false, true, true]);
  });
});

describe("Hautbilder", () => {
  const haare = zeichneHaut("haare"), finger = zeichneHaut("finger");
  const eng = zeichneHaut("warm", 0, true), weit = zeichneHaut("warm", 3, false);
  const bekannt = new Set(TEILE.map(t => t.id));

  it("nennen nur bekannte Teile, jede Kennung gibt es einmal", () => {
    for (const b of [haare, finger, eng, weit]) expect([...namen(b)].filter(n => !bekannt.has(n))).toEqual([]);
    expect(bekannt.size).toBe(TEILE.length);
  });
  it("mit Haaren alles da; die Fingerkuppe ohne Haar, Talgdrüse und Haarbalgmuskel", () => {
    for (const t of ["pilus", "musculus-arrector-pili", "glandula-sebacea", "glandula-sudorifera", "melanocytus", ...FUEHLER]) expect(namen(haare)).toContain(t);
    for (const t of ["pilus", "radix-pili", "folliculus-pili", "musculus-arrector-pili", "glandula-sebacea"]) expect(namen(finger)).not.toContain(t);
    for (const t of FUEHLER) expect(namen(finger)).toContain(t);
  });
  it("auf der Fingerkuppe ist die Hornschicht 5- bis 8-mal so dick", () => {
    // Vorderseite ab der Oberkante, in einer Spalte ohne Haar, Fühler und Schweißgang
    const dicke = (art: "haare" | "finger", b: PixelBild) => Array.from({ length: 50 }, (_, i) => Math.ceil(oberkante(art, 140.5) - 0.5) + i)
      .filter(y => b.teile[b.ids[y * 320 + 140] - 1]?.teil === "stratum-corneum").length;
    const mal = dicke("finger", finger) / dicke("haare", haare);
    expect(mal).toBeGreaterThanOrEqual(5);
    expect(mal).toBeLessThanOrEqual(8);
  });
  it("keine Gefäße in der Oberhaut", () => {
    for (const [art, b] of [["haare", haare], ["finger", finger]] as const) {
      const drin = b.ids.some((id, i) => id > 0 && /arteriola|venula|capillare/.test(b.teile[id - 1].teil)
        && i % b.breite < 304 && Math.floor(i / b.breite) + 0.5 < grenze(art, (i % b.breite) + 0.5));
      expect(drin).toBe(false);
    }
  });
  it("warm sind mehr Bildpunkte Gefäß als kalt", () => {
    const gefaess = (b: PixelBild) => b.ids.reduce((n, id) => n + (id && /arteriola|venula/.test(b.teile[id - 1].teil) ? 1 : 0), 0);
    expect(gefaess(weit)).toBeGreaterThan(gefaess(eng) * 1.2);
  });
  it("Ringe liegen auf ihrem Fühler", () => {
    for (const [art, b] of [["haare", haare], ["finger", finger]] as const) for (const f of FUEHLER) {
      const [x, y, r] = FUEHLER_ORT[art][f];
      let n = 0;
      for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) if (b.teile[b.ids[j * b.breite + i] - 1]?.teil === f) n++;
      expect(n).toBeGreaterThan(5);
    }
  });
  it("bewegte Bilder ändern keine Nummern und sind schnell", () => {
    const w = waerme(45, 300, "schwuel");
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      expect(mitWaerme(weit, w, 3, true, i / 15).ids).toBe(weit.ids);
      expect(mitReiz(finger, REIZE[i % REIZE.length].id, i / 5).ids).toBe(finger.ids);
    }
    expect((performance.now() - t0) / 40).toBeLessThan(40);
  });
});
