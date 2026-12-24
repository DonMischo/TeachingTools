// Fraktales Wachstum von »Baumleben« (lib/baum/drei): reine Rechnung ohne Grafik.
// @vitest-environment node
import { describe, expect, it } from "vitest";
import { boxDimension, strahler, tauchgang } from "@/lib/baum/drei/fraktal";
import { baueLaub, laubBei, spitzen } from "@/lib/baum/drei/laub";
import { anteilFuer, baueGeruest, baueWurzeln, dicken, hoehenTafel, lebt, STUFEN, WUCHS, type Baumart } from "@/lib/baum/drei/wuchs";

const ARTEN = Object.keys(WUCHS) as Baumart[];
const geruest = Object.fromEntries(ARTEN.map(a => [a, baueGeruest(a, 7, 0)])) as Record<Baumart, ReturnType<typeof baueGeruest>>;

describe.each(ARTEN)("Gerüst: %s", art => {
  const g = geruest[art], f = WUCHS[art], tafel = hoehenTafel(g);

  it("Eltern stehen vor ihren Kindern, werden früher geboren und sterben nicht vor ihnen", () => {
    for (let i = 1; i < g.n; i++) {
      const p = g.eltern[i];
      expect(p).toBeLessThan(i);
      expect(g.geburt[p]).toBeLessThan(g.geburt[i] + 1e-9);
      expect(g.tod[p]).toBeGreaterThanOrEqual(g.tod[i]);
    }
  });

  it("bleibt in einer Größe, die auch Schulgeräte zeichnen", () => {
    expect(g.n).toBeGreaterThan(3000);
    expect(g.n).toBeLessThan(40000);
    expect(laubBei(baueLaub(g, art, 7), 1)).toBeLessThan(34000);
  });

  it("wird so hoch, wie das Baumleben es vorgibt, in jedem Alter", () => {
    expect(tafel.h.at(-1)!).toBeGreaterThan(f.hoehe * .93);
    for (const h of [.05, .3, 1.2, 5, 14, f.hoehe * .85]) {
      const s = anteilFuer(tafel, h);
      let oben = 0;
      for (let i = 0; i < g.n; i++) if (lebt(g, i, s)) oben = Math.max(oben, g.ort[i * 3 + 1]);
      expect(Math.abs(oben - h) / h, `${h} m`).toBeLessThan(.08);
    }
  });

  it("trägt in jedem Alter Laub und wächst dabei stetig", () => {
    const l = baueLaub(g, art, 7);
    let vor = 0;
    for (const h of [.12, .4, 1.5, 6, 15, f.hoehe * .9]) {
      const n = laubBei(l, anteilFuer(tafel, h));
      expect(n, `${h} m`).toBeGreaterThan(h < .2 ? 1 : 3);
      expect(n, `${h} m`).toBeGreaterThan(vor * .8);
      vor = n;
    }
  });

  it("Astdicken: Stamm ist am dicksten, kein Ast dicker als sein Ursprung", () => {
    const d = dicken(g);
    for (let i = 1; i < g.n; i++) for (let j = 0; j < STUFEN; j += 3) expect(d[i * STUFEN + j]).toBeLessThanOrEqual(d[g.eltern[i] * STUFEN + j] + 1e-6);
    expect(d[STUFEN - 1]).toBeCloseTo(1, 5);
  });

  it("gleicher Startwert, gleicher Baum", () => {
    expect(Array.from(baueGeruest(art, 7, 0).ort.slice(0, 600))).toEqual(Array.from(g.ort.slice(0, 600)));
  });
});

describe("Standort", () => {
  const breite = (licht: number) => {
    const g = baueGeruest("buche", 7, licht);
    let w = 0;
    for (let i = 0; i < g.n; i++) if (lebt(g, i, 1)) w = Math.max(w, Math.hypot(g.ort[i * 3], g.ort[i * 3 + 2]));
    let tief = 99;
    for (let i = 1; i < g.n; i++) if (lebt(g, i, 1) && g.schaft[g.eltern[i]] && !g.schaft[i]) tief = Math.min(tief, g.ort[i * 3 + 1]);
    return { w, tief };
  };
  it("im Wald ist die Krone schmaler und setzt höher an als im Freistand", () => {
    const frei = breite(0), wald = breite(2);
    expect(wald.w).toBeLessThan(frei.w * .8);
    expect(wald.tief).toBeGreaterThan(frei.tief * 1.8);
  });
});

describe("Junge Nadelbäume", () => {
  /** Anteil der Nadelzweige im unteren Drittel, wenn der Baum h Meter hoch ist */
  const unten = (art: Baumart, h: number) => {
    const g = geruest[art], l = baueLaub(g, art, 7), s = anteilFuer(hoehenTafel(g), h);
    const da = Array.from({ length: l.n }, (_, i) => i).filter(i => l.werte[i * 4 + 2] <= s && l.werte[i * 4 + 3] > s);
    return da.filter(i => g.ort[l.knoten[i] * 3 + 1] < h / 3).length / da.length;
  };
  it("die Kiefer ist jung bis unten beastet und wirft diese Äste später ab", () => {
    expect(unten("waldkiefer", 2)).toBeGreaterThan(.12);
    expect(unten("waldkiefer", 25)).toBeLessThan(.02);
  });
  it("die Fichte steht jung als Kegel da, nicht als Busch mit dünner Spitze", () => {
    expect(unten("fichte", 3)).toBeLessThan(.6);
  });
});

describe("Wurzeln", () => {
  const tiefe = (a: Baumart) => Math.min(...Array.from(baueWurzeln(a, 7).ort).filter((_, i) => i % 3 === 1));
  it("Eiche wurzelt tief, Fichte flach, keine Wurzel ragt aus dem Boden", () => {
    expect(tiefe("stieleiche")).toBeLessThan(-3);
    expect(tiefe("fichte")).toBeGreaterThan(-1.6);
    for (const a of ARTEN) expect(Math.max(...Array.from(baueWurzeln(a, 7).ort).filter((_, i) => i % 3 === 1))).toBeLessThanOrEqual(0);
  });
});

describe("Baum als Fraktal", () => {
  it("die Zahl der Äste nimmt von Ordnung zu Ordnung in ähnlichem Verhältnis ab", () => {
    const o = strahler(geruest.buche, 1);
    expect(o.zahl.length).toBeGreaterThanOrEqual(4);
    for (let k = 1; k < o.zahl.length; k++) expect(o.zahl[k]).toBeLessThan(o.zahl[k - 1]);
    expect(o.zahl.at(-1)).toBe(1);
    expect(o.verhaeltnis).toBeGreaterThan(2);
    expect(o.verhaeltnis).toBeLessThan(7);
    expect(o.zahl[0]).toBe(spitzen(geruest.buche, 1).length);
  });

  it("Box-Dimension liegt zwischen Linie und Körper; ein gerader Stab hat etwa 1", () => {
    const d = boxDimension(geruest.buche, 1);
    expect(d).toBeGreaterThan(1.5);
    expect(d).toBeLessThan(2.7);
    const n = 200, stab = { n, ort: new Float32Array(n * 3), eltern: Int32Array.from({ length: n }, (_, i) => i - 1), geburt: new Float32Array(n), tod: new Float32Array(n).fill(99), schaft: new Uint8Array(n), kinder: [] };
    for (let i = 0; i < n; i++) stab.ort[i * 3 + 1] = i / 20;
    expect(boxDimension(stab, 1)).toBeCloseTo(1, 0);
  });

  it("Tauchgang: jeder Ausschnitt ist ein kleinerer Ast des vorigen", () => {
    const t = tauchgang(geruest.stieleiche, 1);
    expect(t.length).toBe(4);
    for (let i = 1; i < t.length; i++) {
      expect(t[i].knoten).toBeLessThan(t[i - 1].knoten * .4);
      expect(t[i - 1].drin[t[i].wurzel]).toBe(1);
      expect(t[i].laenge).toBeLessThan(t[i - 1].laenge);
    }
  });
});
