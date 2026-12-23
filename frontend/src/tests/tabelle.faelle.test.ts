/** Die drei Fälle, der Prüfer (nichts Getipptes geht durch) und die Vorlagen. */
import { describe, expect, it } from "vitest";
import { rechteck, type Adresse } from "@/lib/tabelle/adresse";
import { verweise } from "@/lib/tabelle/formel";
import { FAELLE } from "@/lib/tabelle/faelle";
import { fuelle, fuellZiele } from "@/lib/tabelle/fuellen";
import { erklaere, geschafft, gesperrt, pruefe, type Fall } from "@/lib/tabelle/pruefen";
import { berechne, type Blatt } from "@/lib/tabelle/rechnen";
import { beschriftungen, VORLAGEN } from "@/lib/tabelle/vorlagen";

const fall = (id: string) => FAELLE.find((f) => f.id === id)!;
const loesungen = (f: Fall) => Object.fromEntries(f.ziele.map((z) => [z.adresse, z.loesung]));
const muster = (f: Fall, mehr: Blatt = {}): Blatt => ({ ...f.start, ...loesungen(f), ...mehr });
const befund = (id: string, adresse: Adresse, inhalt: string) =>
  pruefe(fall(id), muster(fall(id), { [adresse]: inhalt }))[adresse];
const satz = (id: string, adresse: Adresse, mehr: Blatt) => {
  const f = fall(id);
  const ziel = f.ziele.find((z) => z.adresse === adresse)!;
  return erklaere(f, ziel, pruefe(f, muster(f, mehr))[adresse]);
};

describe("die Fälle", () => {
  it("sind drei, und keine Zielzelle steht schon im Blatt", () => {
    expect(FAELLE.map((f) => f.id)).toEqual(["taschengeld", "klassenkasse", "notenschnitt"]);
    for (const f of FAELLE) for (const z of f.ziele) expect(f.start[z.adresse]).toBeUndefined();
  });

  it("lassen die Musterlösung durch", () => {
    for (const f of FAELLE) {
      const befunde = pruefe(f, muster(f));
      expect(Object.keys(befunde)).toEqual(f.ziele.map((z) => z.adresse));
      expect(geschafft(befunde)).toBe(true);
    }
  });

  it("lassen getippte richtige Ergebnisse nicht durch", () => {
    for (const f of FAELLE) {
      const werte = berechne(muster(f));
      for (const z of f.ziele) {
        const zahl = String(werte[z.adresse]).replace(".", ",");
        for (const inhalt of [zahl, "=" + zahl]) {
          expect(pruefe(f, muster(f, { [z.adresse]: inhalt }))[z.adresse]).toEqual({ art: "getippt" });
        }
      }
    }
  });

  it("melden Leeres", () => {
    for (const f of FAELLE) {
      const befunde = pruefe(f, f.start);
      for (const z of f.ziele) expect(befunde[z.adresse]).toEqual({ art: "leer" });
      expect(geschafft(befunde)).toBe(false);
    }
  });

  it("erkennen halb Getipptes an der Zelle, die fehlt", () => {
    expect(befund("taschengeld", "B5", "=B2+B3+4,75")).toMatchObject({
      art: "starr", aenderung: { B4: "2,25" }, vorher: 47.25, bekommen: 47.25, erwartet: 44.75,
    });
  });

  it("erkennen jede vergessene Zelle in jedem Bereich", () => {
    for (const f of FAELLE) {
      for (const z of f.ziele) {
        for (const v of verweise(z.loesung).filter((v) => v.von !== v.bis)) {
          const zellen = rechteck(v.von, v.bis);
          const funktion = z.loesung.slice(0, z.loesung.indexOf("(") + 1);
          for (const fehlt of zellen) {
            const inhalt = funktion + zellen.filter((c) => c !== fehlt).join(";") + ")";
            const b = pruefe(f, muster(f, { [z.adresse]: inhalt }))[z.adresse];
            expect(b.art, `${f.id} ${inhalt}`).not.toBe("richtig");
          }
        }
      }
    }
  });

  it("fallen bei Klassenkasse ohne $ durch und gehen mit $", () => {
    const f = fall("klassenkasse");
    const ziehe = (formel: string) =>
      fuelle({ ...f.start, C3: formel, C7: "=SUMME(C3:C6)" }, "C3", fuellZiele("C3", "C6"), gesperrt(f));
    const ohne = pruefe(f, ziehe("=B3*B1"));
    expect(ohne.C3).toEqual({ art: "richtig" });
    for (const a of ["C4", "C5", "C6"]) expect(["falsch", "fehler", "starr"]).toContain(ohne[a].art);
    expect(ohne.C7).toEqual({ art: "folge", von: "C4" });
    const mit = pruefe(f, ziehe("=B3*$B$1"));
    for (const a of ["C3", "C4", "C5", "C6", "C7"]) expect(mit[a]).toEqual({ art: "richtig" });
  });

  it("lassen andere richtige Wege gelten", () => {
    const wege = [
      ["taschengeld", "B5", "=B2+B3+B4"],
      ["klassenkasse", "C9", "=MAX(0;C8-C7)"],
      ["klassenkasse", "C3", "=B1*B3"],
      ["klassenkasse", "C7", "=C3+C4+C5+C6"],
      ["notenschnitt", "B6", "=SUMME(B2:B5)/ANZAHL(B2:B5)"],
    ] as const;
    for (const [id, a, inhalt] of wege) expect(befund(id, a, inhalt), inhalt).toEqual({ art: "richtig" });
  });

  it("lassen eigene Hilfszellen gelten", () => {
    const f = fall("taschengeld");
    expect(pruefe(f, muster(f, { D1: "=B2+B3", B5: "=D1+B4" })).B5).toEqual({ art: "richtig" });
  });

  it("merken, wenn die vierte Note fehlt", () => {
    expect(befund("notenschnitt", "B6", "=(B2+B3+B4)/3")).toMatchObject({ art: "starr", aenderung: { B5: "3" } });
  });

  it("nennen die Zelle, an der es eigentlich liegt", () => {
    const b = pruefe(fall("taschengeld"), muster(fall("taschengeld"), { B5: "=B2+B3" }));
    expect(b.B5.art).toBe("falsch");
    expect(b.B11).toEqual({ art: "folge", von: "B5" });
    expect(b.B10).toEqual({ art: "richtig" });
  });

  it("melden Kreise und Fehler, nie richtig", () => {
    const b = pruefe(fall("taschengeld"), muster(fall("taschengeld"), { B5: "=B11+B2" }));
    expect(b.B5).toEqual({ art: "fehler", fehler: "#KREIS!" });
    expect(b.B11).toEqual({ art: "fehler", fehler: "#KREIS!" });
    expect(befund("taschengeld", "B5", "=SUMME(")).toEqual({ art: "fehler", fehler: "#FEHLER!" });
    expect(befund("klassenkasse", "C3", "=#BEZUG!*#BEZUG!")).toEqual({ art: "fehler", fehler: "#BEZUG!" });
    expect(befund("klassenkasse", "C3", "=B3*B2")).toEqual({ art: "fehler", fehler: "#WERT!" });
    expect(befund("notenschnitt", "B6", "=B2/B5")).toEqual({ art: "fehler", fehler: "#DIV/0!" });
  });

  it("urteilen unabhängig von verstellten oder geleerten Eingaben", () => {
    for (const f of FAELLE) {
      const verstellt = Object.fromEntries(f.eingaben.map((e, i) => [e.adresse, i % 2 ? "" : "999"]));
      expect(geschafft(pruefe(f, muster(f, verstellt)))).toBe(true);
    }
    const f = fall("taschengeld");
    expect(pruefe(f, muster(f, { B2: "", A1: "", B5: "47,25" })).B5).toEqual({ art: "getippt" });
  });

  it("haben keine Eingabe ohne Wirkung", () => {
    for (const f of FAELLE) {
      const vorher = berechne(muster(f));
      for (const e of f.eingaben) {
        const nachher = berechne(muster(f, { [e.adresse]: e.probe }));
        expect(f.ziele.some((z) => vorher[z.adresse] !== nachher[z.adresse]), `${f.id} ${e.adresse}`).toBe(true);
      }
    }
  });

  it("sperren Beschriftungen, nicht Eingaben und Ziele", () => {
    const g = gesperrt(fall("notenschnitt"));
    expect(g.has("A1")).toBe(true);
    expect(g.has("C5")).toBe(true);
    for (const a of ["B2", "B5", "B6"]) expect(g.has(a)).toBe(false);
  });

  it("verändern das Blatt nicht", () => {
    const f = fall("taschengeld");
    const blatt = muster(f, { B2: "7" });
    const kopie = { ...blatt };
    pruefe(f, blatt);
    expect(blatt).toEqual(kopie);
    expect(f.start.B2).toBe("30");
  });
});

describe("erklaere", () => {
  it("sagt, was stehen geblieben ist", () => {
    expect(satz("taschengeld", "B5", { B5: "=B2+B3+4,75" })).toBe(
      "Ich habe B4 von 4,75 € auf 2,25 € geändert, aber B5 blieb bei 47,25 € stehen. Richtig wäre 44,75 €.",
    );
  });

  it("sagt, was falsch reagiert hat", () => {
    expect(satz("taschengeld", "B5", { B5: "=B2+B3+B4*B4/4,75" })).toBe(
      "Ich habe B4 von 4,75 € auf 2,25 € geändert. In B5 steht jetzt 43,57 €, richtig wäre 44,75 €.",
    );
    expect(satz("notenschnitt", "B6", { B6: "=(B2+B3+B4)/3" })).toContain("Ich habe B5 von leer auf 3 geändert");
  });

  it("zählt mehrere Änderungen auf", () => {
    // Der erste auffällige Wert zählt: schon beim höheren Preis wird es negativ.
    expect(satz("klassenkasse", "C9", { C9: "=C8-C7" })).toBe(
      "Ich habe B1 von 1,20 € auf 2,50 € geändert. In C9 steht jetzt −50,00 €, richtig wäre 0,00 €.",
    );
    // Fällt erst auf, wenn mehrere Eingaben zugleich anders sind.
    expect(satz("notenschnitt", "B7", { B7: "=MIN(B2;B4:B5)" })).toContain("Ich habe B3 auf 1 und B4 auf 4 geändert.");
  });

  it("hat für jeden Befund einen Satz", () => {
    expect(satz("taschengeld", "B5", { B5: "" })).toBe("In B5 steht noch nichts.");
    expect(satz("taschengeld", "B5", { B5: "47,25" })).toContain("fest getippte Zahl");
    expect(satz("taschengeld", "B5", {})).toBe("B5 stimmt, auch mit anderen Zahlen.");
    expect(satz("taschengeld", "B5", { B5: "=B5" })).toBe("B5 rechnet im Kreis: Die Formel braucht ihr eigenes Ergebnis.");
    expect(satz("taschengeld", "B5", { B5: "=A1" })).toContain("Schon mit den Zahlen im Blatt");
    expect(satz("taschengeld", "B5", { B5: "=A1+1" })).toBe("B5 rechnet mit einer Zelle, in der Text steht.");
    expect(satz("taschengeld", "B5", { B5: "=B2/0" })).toBe("B5 teilt durch 0 oder durch eine leere Zelle.");
    expect(satz("taschengeld", "B5", { B5: "=#BEZUG!" })).toBe("Beim Kopieren ist ein Bezug aus dem Blatt gerutscht.");
    expect(satz("taschengeld", "B5", { B5: "=B2+" })).toBe("Die Formel in B5 ist noch nicht vollständig.");
    expect(satz("taschengeld", "B11", { B5: "=B2+B3" })).toBe(
      "Die Formel in B11 stimmt. Sie rechnet aber mit B5, und dort stimmt noch etwas nicht.",
    );
  });

  it("verrät nie die Musterlösung", () => {
    for (const f of FAELLE) {
      for (const z of f.ziele) {
        const saetze = ["", "1", "=A1", "=" + z.adresse, "=B2+"].map((i) => satz(f.id, z.adresse, { [z.adresse]: i }));
        for (const text of [...saetze, z.auftrag, z.tipp]) expect(text).not.toContain(z.loesung.slice(1));
      }
    }
  });
});

describe("Vorlagen", () => {
  it("rechnen ohne Fehler und kennen ihre Beschriftungen", () => {
    expect(VORLAGEN.map((v) => v.id)).toEqual(["handyzeit", "einkauf", "leer"]);
    for (const v of VORLAGEN) {
      expect(Object.values(berechne(v.start)).some((w) => typeof w === "object")).toBe(false);
    }
    const handy = berechne(VORLAGEN[0].start);
    expect(handy.B9).toBe(960);
    expect(handy.B12).toBe(640);
    const g = beschriftungen(VORLAGEN[0].start);
    expect(g.has("A1")).toBe(true);
    expect(g.has("B1")).toBe(true);
    expect(g.has("B2")).toBe(false);
    expect(g.has("B9")).toBe(false);
  });

  it("Einkauf lässt sich nach unten ziehen", () => {
    const v = VORLAGEN[1];
    const werte = berechne(fuelle(v.start, "D3", fuellZiele("D3", "D6")));
    expect(werte.D7).toBeCloseTo((6 + 8 + 5.8 + 5.85) * 0.9);
  });
});
