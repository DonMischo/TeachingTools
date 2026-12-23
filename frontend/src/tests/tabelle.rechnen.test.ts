/** Rechenregeln, Kreise und die Wellen der Neuberechnung. */
import { describe, expect, it } from "vitest";
import { adresse, type Adresse } from "@/lib/tabelle/adresse";
import { FAELLE } from "@/lib/tabelle/faelle";
import { graph, kreise, reihenfolge, wellen, zwischenstand } from "@/lib/tabelle/graph";
import { berechne, gleich, leseInhalt, zeige, type Blatt } from "@/lib/tabelle/rechnen";
import { VORLAGEN } from "@/lib/tabelle/vorlagen";

/** Wert einer Formel in Z9, dazu ein paar Zellen. */
const w = (formel: string, blatt: Blatt = {}) => berechne({ ...blatt, Z9: formel }).Z9;

describe("Inhalte und Anzeige", () => {
  it("liest deutsche Zahlen streng", () => {
    expect(leseInhalt("12,5")).toBe(12.5);
    expect(leseInhalt("-3")).toBe(-3);
    for (const t of ["15 %", "12.5", "1,", ",5", "Montag", ""]) expect(leseInhalt(t)).toBe(t);
  });

  it("zeigt Werte", () => {
    expect(zeige(undefined)).toBe("");
    expect(zeige(2.456)).toBe("2,46");
    expect(zeige(2, "euro")).toBe("2,00 €");
    expect(zeige(true)).toBe("WAHR");
    expect(zeige(false)).toBe("FALSCH");
    expect(zeige({ fehler: "#DIV/0!" })).toBe("#DIV/0!");
    expect(zeige("Montag", "euro")).toBe("Montag");
    expect(zeige(w("=0,1+0,2"))).toBe("0,3");
  });

  it("vergleicht Werte mit Toleranz", () => {
    expect(gleich(0.1 + 0.2, 0.3)).toBe(true);
    expect(gleich(1, 1.001)).toBe(false);
    expect(gleich({ fehler: "#WERT!" }, { fehler: "#WERT!" })).toBe(true);
    expect(gleich({ fehler: "#WERT!" }, { fehler: "#KREIS!" })).toBe(false);
    expect(gleich(undefined, undefined)).toBe(true);
    expect(gleich(0, undefined)).toBe(false);
  });
});

describe("berechne", () => {
  it("rechnet Punkt vor Strich, mit Klammern, Vorzeichen und Komma", () => {
    expect(w("=2+3*4")).toBe(14);
    expect(w("=(2+3)*4")).toBe(20);
    expect(w("=10-4-3")).toBe(3);
    expect(w("=12/3/2")).toBe(2);
    expect(w("=-A1*2", { A1: "4" })).toBe(-8);
    expect(w("=3*-2")).toBe(-6);
    expect(w("=1,5*2")).toBe(3);
  });

  it("kann jede Funktion, Leeres und Text in Bereichen zählen nicht", () => {
    const b = { A1: "2", A2: "Text", A4: "6", A5: "=1=1" };
    expect(w("=SUMME(A1:A5)", b)).toBe(8);
    expect(w("=MITTELWERT(A1:A5)", b)).toBe(4);
    expect(w("=MIN(A1:A5)", b)).toBe(2);
    expect(w("=MAX(A1:A5;1)", b)).toBe(6);
    expect(w("=ANZAHL(A1:A5)", b)).toBe(2);
    expect(w("=SUMME(A1*2;3)", b)).toBe(7);
    expect(w("=ANZAHL(A1*2;3;A2)", b)).toBe(2);
    expect(w("=SUMME(B1:B3)")).toBe(0);
    expect(w("=MIN(B1:B3)")).toBe(0);
    expect(w("=MAX(A2)", b)).toBe(0);
    expect(w("=MITTELWERT(B1:B3)")).toEqual({ fehler: "#DIV/0!" });
  });

  it("zählt Leeres als 0 und WAHR als 1", () => {
    expect(w("=B5")).toBe(0);
    expect(w("=B5+1", { B5: "" })).toBe(1);
    expect(w("=(1<2)+1")).toBe(2);
  });

  it("vergleicht wie Excel", () => {
    const b = { A1: "Apfel", A2: "apfel", A3: "Birne" };
    expect(w("=A1=A2", b)).toBe(true);
    expect(w("=A1<>A3", b)).toBe(true);
    expect(w("=A1<A3", b)).toBe(true);
    expect(w("=A1=1", b)).toBe(false);
    expect(w("=A1<>1", b)).toBe(true);
    expect(w("=5<A1", b)).toBe(true);
    expect(w("=A1<5", b)).toBe(false);
    expect(w("=B1=0")).toBe(true);
    expect(w("=B1=C1")).toBe(true);
    expect(w("=B1<A1", b)).toBe(true);
    expect(w("=0,1+0,2=0,3")).toBe(true);
    expect(w("=0,1+0,2>0,3")).toBe(false);
    expect(w("=2>=2")).toBe(true);
    expect(w("=3<=2")).toBe(false);
  });

  it("meldet alle Fehlerarten", () => {
    expect(w("=A1+1", { A1: "Text" })).toEqual({ fehler: "#WERT!" });
    expect(w("=-A1", { A1: "Text" })).toEqual({ fehler: "#WERT!" });
    expect(w("=WENN(A1;1;2)", { A1: "Text" })).toEqual({ fehler: "#WERT!" });
    expect(w("=1/0")).toEqual({ fehler: "#DIV/0!" });
    expect(w("=1/B1")).toEqual({ fehler: "#DIV/0!" });
    expect(w("=#BEZUG!+1")).toEqual({ fehler: "#BEZUG!" });
    expect(w("=1+")).toEqual({ fehler: "#FEHLER!" });
    expect(w("=FOO(1)")).toEqual({ fehler: "#FEHLER!" });
    expect(w("=Z9")).toEqual({ fehler: "#KREIS!" });
  });

  it("reicht Fehler weiter, den ersten zuerst", () => {
    const b = { A1: "=1/0", A2: "=#BEZUG!" };
    expect(w("=A1+A2", b)).toEqual({ fehler: "#DIV/0!" });
    expect(w("=SUMME(A2:A3;A1)", b)).toEqual({ fehler: "#BEZUG!" });
    expect(w("=ANZAHL(A1:A3)", b)).toEqual({ fehler: "#DIV/0!" });
    expect(w("=A1=1", b)).toEqual({ fehler: "#DIV/0!" });
    expect(w("=A1", b)).toEqual({ fehler: "#DIV/0!" });
  });

  it("wertet bei WENN nur den gewählten Zweig aus und gibt auch Text zurück", () => {
    expect(w("=WENN(A1>5;B1;B2)", { A1: "7", B1: "groß", B2: "klein" })).toBe("groß");
    expect(w("=WENN(1;2;1/0)")).toBe(2);
    expect(w("=WENN(0;1/0;3)")).toBe(3);
    expect(w("=WENN(-2;1;0)")).toBe(1);
  });

  it("führt nur belegte Zellen und verändert das Blatt nicht", () => {
    const blatt = { A1: "1", A2: "", A3: "=A1" };
    expect(berechne(blatt)).toEqual({ A1: 1, A3: 1 });
    expect(blatt).toEqual({ A1: "1", A2: "", A3: "=A1" });
  });

  it("rechnet eine lange Kette und große Bereiche schnell", () => {
    const blatt: Record<Adresse, string> = { A1: "1" };
    let vorher = "A1";
    for (let i = 1; i < 26 * 99 - 1; i++) {
      const a = adresse(i % 26, Math.floor(i / 26));
      blatt[a] = `=${vorher}+1`;
      vorher = a;
    }
    blatt.Z99 = "=SUMME(A1:Y99)";
    const start = performance.now();
    const werte = berechne(blatt);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(werte[vorher]).toBe(26 * 99 - 1);
    expect(werte.Z99).toEqual(expect.any(Number));
    expect(wellen(blatt, ["A1"]).stufen.length).toBeGreaterThan(2000);
    expect(kreise(graph({ ...blatt, A1: `=${vorher}` }))).toHaveLength(1);
  });
});

describe("graph und kreise", () => {
  it("rollt Bereiche aus, ohne Doppelte, auch sich selbst", () => {
    expect(graph({ A1: "=SUMME(B1:B2)+B1+A1", B1: "3", C1: "=1" })).toEqual({ A1: ["B1", "B2", "A1"], C1: [] });
  });

  it("findet Kreise", () => {
    const k = (b: Blatt) => kreise(graph(b));
    expect(k({ A1: "=B1", B1: "=A1" })).toEqual([["A1", "B1"]]);
    expect(k({ A1: "=C1", B1: "=A1", C1: "=B1" })).toEqual([["A1", "C1", "B1"]]);
    expect(k({ A2: "=A2+1" })).toEqual([["A2"]]);
    expect(k({ A10: "=B10", B10: "=A10", A2: "=B2", B2: "=A2" })).toEqual([["A2", "B2"], ["A10", "B10"]]);
    expect(k({ A1: "=B1+C1", B1: "=D1", C1: "=D1", D1: "1" })).toEqual([]);
  });

  it("lässt Zellen hinter einem Kreis aus der Reihenfolge, andere nicht", () => {
    const blatt = { A1: "=B1", B1: "=A1", C1: "=B1+1", D1: "=WENN(0;A1;1)", E1: "=F1", F1: "=2" };
    expect(reihenfolge(graph(blatt))).toEqual(["F1", "E1"]);
    const werte = berechne(blatt);
    for (const a of ["A1", "B1", "C1", "D1"]) expect(werte[a]).toEqual({ fehler: "#KREIS!" });
    expect(werte.E1).toBe(2);
  });
});

describe("wellen", () => {
  it("läuft eine Kette Stufe für Stufe, nur nach hinten", () => {
    const blatt = { A1: "1", B1: "=A1", C1: "=B1", D1: "=C1" };
    expect(wellen(blatt, ["A1", "A1"])).toEqual({ stufen: [["A1"], ["B1"], ["C1"], ["D1"]], kreis: [] });
    expect(wellen(blatt, ["C1"])).toEqual({ stufen: [["C1"], ["D1"]], kreis: [] });
  });

  it("zählt bei der Raute den längsten Weg", () => {
    const blatt = { A1: "1", B1: "=A1", C1: "=B1", D1: "=A1+C1", A10: "=A1", A2: "=A1" };
    expect(wellen(blatt, ["A1"]).stufen).toEqual([["A1"], ["B1", "A2", "A10"], ["C1"], ["D1"]]);
    expect(wellen(blatt, ["B1", "A1"]).stufen).toEqual([["A1"], ["B1", "A2", "A10"], ["C1"], ["D1"]]);
  });

  it("stellt Kreise beiseite", () => {
    expect(wellen({ A1: "=B1", B1: "=A1" }, ["A1"])).toEqual({ stufen: [], kreis: ["A1", "B1"] });
    expect(wellen({ A1: "1", B1: "=A1+C1", C1: "=B1" }, ["A1"])).toEqual({ stufen: [["A1"]], kreis: ["B1", "C1"] });
  });

  it("zeigt den Zwischenstand", () => {
    const alt = berechne({ A1: "1", B1: "=A1", C1: "=B1", E1: "5" });
    const blatt = { A1: "2", B1: "=A1", C1: "=B1", E1: "5" };
    const neu = berechne(blatt);
    const welle = wellen(blatt, ["A1"]);
    expect(zwischenstand(alt, neu, welle, 0)).toEqual({ A1: 2, B1: 1, C1: 1, E1: 5 });
    expect(zwischenstand(alt, neu, welle, 1)).toEqual({ A1: 2, B1: 2, C1: 1, E1: 5 });
    expect(zwischenstand(alt, neu, welle, 9)).toEqual(neu);
    expect(alt.A1).toBe(1);
  });

  it("nimmt geleerte Zellen im Zwischenstand weg", () => {
    const blatt = { B1: "=A1" };
    const stand = zwischenstand(berechne({ A1: "1", B1: "=A1" }), berechne(blatt), wellen(blatt, ["A1"]), 0);
    expect(stand).toEqual({ B1: 1 });
  });

  it("erfasst bei Fällen und Vorlagen alles, was sich ändert, in richtiger Folge", () => {
    const blaetter = [
      ...FAELLE.map((f) => ({
        blatt: { ...f.start, ...Object.fromEntries(f.ziele.map((z) => [z.adresse, z.loesung])) },
        aenderungen: f.eingaben.map((e) => [e.adresse, e.probe] as const),
      })),
      ...VORLAGEN.map((v) => ({
        blatt: v.start,
        aenderungen: Object.keys(v.start).filter((a) => typeof leseInhalt(v.start[a]) === "number").map((a) => [a, "1234"] as const),
      })),
    ];
    for (const { blatt, aenderungen } of blaetter) {
      for (const [a, probe] of aenderungen) {
        const neuesBlatt: Blatt = { ...blatt, [a]: probe };
        const alt = berechne(blatt);
        const neu = berechne(neuesBlatt);
        const welle = wellen(neuesBlatt, [a]);
        const inWelle = new Set([...welle.stufen.flat(), ...welle.kreis]);
        for (const zelle of new Set([...Object.keys(alt), ...Object.keys(neu)])) {
          if (!gleich(alt[zelle], neu[zelle])) expect(inWelle).toContain(zelle);
        }
        const stufe = new Map(welle.stufen.flatMap((s, i) => s.map((zelle) => [zelle, i] as const)));
        const g = graph(neuesBlatt);
        for (const [zelle, i] of stufe) {
          for (const vor of g[zelle] ?? []) if (stufe.has(vor)) expect(stufe.get(vor)).toBeLessThan(i);
        }
      }
    }
  });
});
