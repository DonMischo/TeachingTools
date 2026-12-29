/** Terme lesen und ableiten, Vektorgeometrie, Eingaben prüfen: die gemeinsame Grundlage der Oberstufen-Sims. */
// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ableiten, gleich, lies, polyTex, tex, wert } from "@/lib/bausteine/oberstufe/term";
import { fortschritt, leseVektor, START, stimmt, type Lektion } from "@/lib/bausteine/oberstufe/aufgabe";
import { abstandPE, abstandPG, ebeneAus, ebeneImKasten, kreuz, lage, schnittEE, schnittGE, skalar, spiegel, winkel, winkelGE, type V3 } from "@/lib/bausteine/oberstufe/raum";

const w = (s: string, x: number) => wert(lies(s)!, x);

describe("Terme", () => {
  it("liest die Schreibweisen, die Schüler·innen tippen", () => {
    expect(w("3x^2 − 2x + 1", 2)).toBeCloseTo(9);
    expect(w("-x^2", 3)).toBe(-9);
    expect(w("2x³", 2)).toBe(16);
    expect(w("0,5x", 4)).toBe(2);
    expect(w("e^(2x)", 1)).toBeCloseTo(Math.exp(2));
    expect(w("(x+1)e^x", 1)).toBeCloseTo(2 * Math.E);
    expect(w("sin(2x)·x", 1)).toBeCloseTo(Math.sin(2));
    expect(w("sin 2x", 1)).toBeCloseTo(Math.sin(2));
    expect(w("1/x^2", 2)).toBeCloseTo(0.25);
    expect(w("√(x)+ln(x)", 4)).toBeCloseTo(2 + Math.log(4));
    expect(w("x^-1", 4)).toBeCloseTo(0.25);
    expect(w("e^-x", 1)).toBeCloseTo(1 / Math.E);
    for (const s of ["", "3x+", "(x", "abc", "x)", "2**3"]) expect(lies(s), s).toBeNull();
  });
  it("leitet richtig ab (gegen den Differenzenquotienten)", () => {
    for (const s of ["3x^4-2x+7", "x^2*e^x", "sin(3x^2)", "ln(x^2+1)", "e^(2x+1)*cos(x)", "sqrt(x)*x", "(2x+1)^5", "x/(x^2+1)", "2^x", "1/x", "(x+1)/3"]) {
      const { d } = ableiten(lies(s)!);
      for (const x of [0.4, 1.1, 2.3]) expect(wert(d, x), `${s} bei ${x}`).toBeCloseTo((w(s, x + 1e-5) - w(s, x - 1e-5)) / 2e-5, 3);
    }
  });
  it("nennt die benutzten Regeln", () => {
    const r = (s: string) => ableiten(lies(s)!).schritte.map(x => x.regel);
    expect(r("x*e^x")).toContain("Produktregel");
    expect(r("sin(2x)")).toContain("Kettenregel");
    expect(r("3x^2+x")).not.toContain("Kettenregel");
  });
  it("erkennt gleiche Terme und schreibt LaTeX, das dasselbe meint", () => {
    expect(gleich(lies("(x+1)^2")!, lies("x^2+2x+1")!)).toBe(true);
    expect(gleich(lies("(x+1)^2")!, lies("x^2+1")!)).toBe(false);
    expect(polyTex([1, 0, -3])).toBe("x^{2} - 3");
    expect(polyTex([-1, 1, 0])).toBe("-x^{2} + x");
    expect(tex(lies("-3x")!)).toBe("-3x");
  });
});

describe("Eingaben", () => {
  it("nimmt Zahl, Bruch, Prozent und Vektor", () => {
    const zahl = { key: "a", label: "", art: "zahl", loesung: 0.75 } as const;
    for (const e of ["0,75", "3/4", "75 %"]) expect(stimmt(zahl, e), e).toBe(true);
    expect(stimmt(zahl, "0,7")).toBe(false);
    expect(leseVektor("(1 | −2 | 0,5)")).toEqual([1, -2, 0.5]);
    expect(leseVektor("1; 2; 3")).toEqual([1, 2, 3]);
    expect(leseVektor("1 x 3")).toBeNull();
    const n = { key: "n", label: "", art: "vektor", loesung: [1, -2, 0], richtung: true } as const;
    expect(stimmt({ ...n, loesung: [...n.loesung] }, "-3 | 6 | 0")).toBe(true);
    expect(stimmt({ ...n, loesung: [...n.loesung] }, "0 | 0 | 0")).toBe(false);
  });
  it("Stammfunktion: jede Konstante zählt, ein falscher Faktor nicht", () => {
    const f = { key: "F", label: "", art: "term", loesung: "x^3", stamm: true } as const;
    for (const e of ["x^3", "x^3+5", "x^3 + C", "x³ + c"]) expect(stimmt(f, e), e).toBe(true);
    expect(stimmt(f, "2x^3")).toBe(false);
  });
  it("Rang: Lektionen auf eA zählen auf gA nicht mit", () => {
    const l = [{ id: "a" }, { id: "b", eA: true }] as unknown as Lektion[];
    expect(fortschritt({ ...START, sterne: { a: 3 } }, l, []).rang.name).toBe("Hero");
    expect(fortschritt({ ...START, niveau: "eA", sterne: { a: 3 } }, l, []).rang.name).toBe("Könner");
    expect(fortschritt(START, l, []).rang.name).toBe("Zero");
  });
});

describe("Raum", () => {
  const nah = (a: V3, b: V3) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i]));
  it("Produkte und Winkel", () => {
    expect(kreuz([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(winkel([1, 0, 0], [1, 1, 0])).toBeCloseTo(45);
    expect(winkelGE([1, 0, 1], [0, 0, 1])).toBeCloseTo(45);
  });
  it("Lage zweier Geraden", () => {
    const g = { p: [1, 0, 2], r: [1, 1, 0] } as { p: V3; r: V3 };
    expect(lage(g, { p: [3, 2, 2], r: [2, 2, 0] }).art).toBe("identisch");
    expect(lage(g, { p: [0, 0, 0], r: [-1, -1, 0] }).art).toBe("parallel");
    expect(lage(g, { p: [0, 0, 0], r: [0, 0, 1] }).art).toBe("windschief");
    const s = lage(g, { p: [3, 2, 0], r: [0, 0, 1] });
    expect(s.art).toBe("schneiden"); nah(s.s!, [3, 2, 2]);
  });
  it("Ebenen: Schnitt, Abstand, Spiegelpunkt, Ausschnitt", () => {
    const e = ebeneAus([0, 0, 3], [1, 0, 0], [0, 1, 0]);
    nah(schnittGE({ p: [1, 1, 0], r: [0, 0, 1] }, e).s!, [1, 1, 3]);
    expect(abstandPE([5, 5, 7], e)).toBeCloseTo(4);
    nah(spiegel([1, 2, 1], e), [1, 2, 5]);
    expect(abstandPG([0, 3, 4], { p: [0, 0, 0], r: [1, 0, 0] })).toBeCloseTo(5);
    const a = { n: [1, 2, 3] as V3, d: 6 }, b = { n: [1, -1, 0] as V3, d: 1 }, g = schnittEE(a, b)!;
    for (const t of [-1, 0, 2]) { const p = g.p.map((x, i) => x + t * g.r[i]) as V3; expect(skalar(p, a.n)).toBeCloseTo(6); expect(skalar(p, b.n)).toBeCloseTo(1); }
    const v = ebeneImKasten({ n: [1, 1, 1], d: 0 }, 2);
    expect(v).toHaveLength(6);
    for (const p of v) expect(skalar(p, [1, 1, 1])).toBeCloseTo(0);
    expect(ebeneImKasten({ n: [0, 0, 1], d: 9 }, 2)).toEqual([]);
  });
});
