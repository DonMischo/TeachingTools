/** Adressen, Formeln (Zerlegen, Lesen, Verschieben) und Ausfüllen der »Lebenden Tabelle«. */
import { describe, expect, it } from "vitest";
import { adresse, leseBezug, rechteck, schreibeBezug } from "@/lib/tabelle/adresse";
import { istFormel, lese, schreibe, verschiebe, verweise, wechsleAnker, zerlege } from "@/lib/tabelle/formel";
import { fuelle, fuellZiele } from "@/lib/tabelle/fuellen";
import { berechne } from "@/lib/tabelle/rechnen";

const grund = (f: string) => {
  const r = lese(zerlege(f)!);
  return r.ok ? null : r.grund;
};

describe("adresse", () => {
  it("schreibt und liest Bezüge", () => {
    expect(adresse(1, 2)).toBe("B3");
    expect(leseBezug("$B$3")).toEqual({ spalte: 1, zeile: 2, spalteFest: true, zeileFest: true });
    expect(schreibeBezug(leseBezug("b$3")!)).toBe("B$3");
    for (const falsch of ["B0", "B100", "BB3", "B", "3", ""]) expect(leseBezug(falsch)).toBeNull();
  });

  it("füllt ein Rechteck zeilenweise, egal in welcher Reihenfolge der Ecken", () => {
    expect(rechteck("B2", "A1")).toEqual(["A1", "B1", "A2", "B2"]);
    expect(rechteck("A2", "B1")).toEqual(["A1", "B1", "A2", "B2"]);
    expect(rechteck("C3", "C3")).toEqual(["C3"]);
  });
});

describe("zerlege und schreibe", () => {
  it("ist verlustfrei", () => {
    for (const f of [
      "=SUMME(A1:C1)*0,5", "=WENN(A1>=5;$B$1;B$2)", "=-A1+(3-$C4)/2", "=MIN($A$1:B2;3)<>MAX(1;2)",
      "=ANZAHL(A1)+MITTELWERT(A1:A3)", "=12,", "=#BEZUG!*2", "=A1<=B1", "=1=2",
    ]) expect(schreibe(zerlege(f)!)).toBe(f);
  });

  it("nennt die Teile beim Namen", () => {
    expect(zerlege("=SUMME(A1:C1)*0,5")).toEqual([
      { art: "funktion", text: "SUMME(" },
      { art: "bereich", text: "A1:C1" },
      { art: "zu", text: ")" },
      { art: "rechen", text: "*" },
      { art: "zahl", text: "0,5" },
    ]);
  });

  it("überliest Leerzeichen und Kleinschreibung", () => {
    expect(schreibe(zerlege(" = summe ( a1 : $b2 ) + 1")!)).toBe("=SUMME(A1:$B2)+1");
    expect(schreibe(zerlege("a1+1")!)).toBe("=A1+1");
  });

  it("gibt bei Unbekanntem null zurück", () => {
    for (const f of ["=FOO(1)", "=A1&B1", "=\"x\"", "=B100", "=A0", "=SUMME", "=1.5"]) expect(zerlege(f)).toBeNull();
  });

  it("erkennt Formeln am =", () => {
    expect(istFormel("=1")).toBe(true);
    expect(istFormel("1")).toBe(false);
  });
});

describe("lese", () => {
  it("erklärt, was fehlt", () => {
    expect(grund("=")).toBe("Die Formel ist noch leer.");
    expect(grund("=1+")).toBe("Hier fehlt noch ein Wert.");
    expect(grund("=SUMME(A1")).toBe("Eine Klammer ist noch offen.");
    expect(grund("=(1+2")).toBe("Eine Klammer ist noch offen.");
    expect(grund("=1)")).toBe("Diese Klammer zu gehört zu keiner Klammer auf.");
    expect(grund("=A1 B1")).toBe("Zwischen zwei Werten fehlt ein Rechenzeichen.");
    expect(grund("=A1:A3")).toBe("Ein Bereich wie A1:A3 passt nur in eine Funktion wie SUMME.");
    expect(grund("=SUMME(A1:A3*2)")).toBe("Ein Bereich wie A1:A3 passt nur in eine Funktion wie SUMME.");
    expect(grund("=WENN(A1:A3;1;2)")).toBe("Ein Bereich wie A1:A3 passt nur in eine Funktion wie SUMME.");
    expect(grund("=WENN(A1;1)")).toBe("WENN braucht drei Angaben: Bedingung; dann; sonst.");
    expect(grund("=1;2")).toBe("Der Strichpunkt gehört nur in eine Funktion.");
    expect(grund("=(1;2)")).toBe("Der Strichpunkt gehört nur in eine Funktion.");
    expect(grund("=12,")).toBe("Nach dem Komma fehlt eine Ziffer.");
    expect(grund("=1<2<3")).not.toBeNull();
  });

  it("nennt die Stelle", () => {
    expect(lese(zerlege("=1+")!)).toMatchObject({ ok: false, stelle: 2 });
    expect(lese(zerlege("=A1 B1")!)).toMatchObject({ ok: false, stelle: 1 });
  });

  it("nimmt je Ebene einen Vergleich", () => {
    expect(grund("=(1<2)=(3<4)")).toBeNull();
    expect(grund("=WENN(1<2;3>4;5=5)")).toBeNull();
  });
});

describe("verweise", () => {
  it("meldet Zellen und Bereiche mit Anker, Doppelte nur einmal", () => {
    expect(verweise("=A1+A1+$A$1+SUMME(B$2:A1)")).toEqual([
      { von: "A1", bis: "A1", anker: "keiner" },
      { von: "A1", bis: "A1", anker: "ganz" },
      { von: "A1", bis: "B2", anker: "teils" },
    ]);
  });

  it("liest auch unfertige Formeln, sonst nichts", () => {
    expect(verweise("=SUMME(A1+")).toEqual([{ von: "A1", bis: "A1", anker: "keiner" }]);
    expect(verweise("A1")).toEqual([]);
    expect(verweise("=A1&B1")).toEqual([]);
  });
});

describe("verschiebe und wechsleAnker", () => {
  it("lässt feste Teile stehen", () => {
    expect(verschiebe("=A1", 1, 1)).toBe("=B2");
    expect(verschiebe("=$A$1", 1, 1)).toBe("=$A$1");
    expect(verschiebe("=A$1", 1, 1)).toBe("=B$1");
    expect(verschiebe("=$A1", 1, 1)).toBe("=$A2");
    expect(verschiebe("=SUMME(A1:B2)", 1, 2)).toBe("=SUMME(B3:C4)");
    expect(verschiebe("=SUMME($B$2:B2)", 0, 3)).toBe("=SUMME($B$2:B5)");
    expect(verschiebe("=B3*$B$1+C3", 0, 1)).toBe("=B4*$B$1+C4");
  });

  it("macht aus Bezügen neben dem Blatt #BEZUG!", () => {
    expect(verschiebe("=A1+B2", -1, 0)).toBe("=#BEZUG!+A2");
    expect(verschiebe("=SUMME(A1:B2)", 0, -1)).toBe("=SUMME(#BEZUG!)");
    expect(verschiebe("=Z1", 1, 0)).toBe("=#BEZUG!");
    expect(verschiebe("=A99", 0, 1)).toBe("=#BEZUG!");
    expect(berechne({ A1: verschiebe("=B1", 0, -1) }).A1).toEqual({ fehler: "#BEZUG!" });
  });

  it("lässt Nicht-Formeln in Ruhe", () => {
    expect(verschiebe("A1", 1, 1)).toBe("A1");
    expect(verschiebe("12,5", 1, 1)).toBe("12,5");
  });

  it("geht wie F4 im Kreis", () => {
    expect(wechsleAnker("A1")).toBe("$A$1");
    expect(wechsleAnker("$A$1")).toBe("A$1");
    expect(wechsleAnker("A$1")).toBe("$A1");
    expect(wechsleAnker("$A1")).toBe("A1");
    expect(wechsleAnker("A1:$B2")).toBe("$A$1:$B$2");
  });
});

describe("fuellen", () => {
  it("zieht in die Richtung mit dem größeren Abstand, bei Gleichstand senkrecht", () => {
    expect(fuellZiele("B2", "B4")).toEqual(["B3", "B4"]);
    expect(fuellZiele("B2", "D3")).toEqual(["C2", "D2"]);
    expect(fuellZiele("B2", "C3")).toEqual(["B3"]);
    expect(fuellZiele("B3", "B1")).toEqual(["B2", "B1"]);
    expect(fuellZiele("C1", "A1")).toEqual(["B1", "A1"]);
    expect(fuellZiele("B2", "B2")).toEqual([]);
  });

  it("kopiert Formeln verschoben, Zahl und Text unverändert, Gesperrtes bleibt", () => {
    const blatt = { A1: "=B1*$C$1", A3: "alt" };
    expect(fuelle(blatt, "A1", ["A2", "A3"], new Set(["A3"]))).toEqual({ A1: "=B1*$C$1", A2: "=B2*$C$1", A3: "alt" });
    expect(blatt).toEqual({ A1: "=B1*$C$1", A3: "alt" });
    expect(fuelle({ A1: "7" }, "A1", ["B1"])).toEqual({ A1: "7", B1: "7" });
    expect(fuelle({ A2: "x" }, "A1", ["A2"])).toEqual({ A2: "x" });
  });
});
