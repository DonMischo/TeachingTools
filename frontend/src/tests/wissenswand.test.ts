import { describe, expect, it } from "vitest";
import {
  alsFeld, fehler, fortschritt, kategorieEntfernen, kategorieVerschieben, leereWand, naechsterWert,
  neueFrage, neueKategorie, punkteText, spalten, umbenennen, zeilen, MAX_KATEGORIEN, type WandFrage,
} from "@/lib/wissenswand/raster";

const f = (kategorie: string, wert: number): WandFrage => neueFrage(kategorie, wert);

describe("Wissenswand-Raster", () => {
  it("bildet Spalten in der Reihenfolge des ersten Vorkommens, Felder nach Wert", () => {
    const fragen = [f("B", 300), f("A", 100), f("B", 100)];
    expect(spalten(fragen)).toEqual([
      { name: "B", indizes: [2, 0] },
      { name: "A", indizes: [1] },
    ]);
  });

  it("schlägt den nächsten freien Standardwert vor, danach +100", () => {
    expect(naechsterWert([f("A", 100), f("A", 200)], "A")).toBe(300);
    const voll = [100, 200, 300, 400, 500].map(w => f("A", w));
    expect(naechsterWert(voll, "A")).toBe(600);
    expect(naechsterWert(voll, "B")).toBe(100);
  });

  it("findet einen freien Kategorienamen", () => {
    expect(neueKategorie([f("Kategorie 1", 100), f("Kategorie 2", 100)])).toBe("Kategorie 3");
    expect(neueKategorie([f("Kategorie 2", 100)])).toBe("Kategorie 3");
  });

  it("benennt um, entfernt und verschiebt ganze Spalten", () => {
    const fragen = [f("A", 100), f("B", 100), f("A", 200)];
    expect(umbenennen(fragen, "A", "Z").map(q => q.kategorie)).toEqual(["Z", "B", "Z"]);
    expect(kategorieEntfernen(fragen, "A").map(q => q.kategorie)).toEqual(["B"]);
    const rechts = kategorieVerschieben(fragen, "A", 1);
    expect(spalten(rechts).map(s => s.name)).toEqual(["B", "A"]);
    expect(kategorieVerschieben(fragen, "A", -1)).toBe(fragen);
  });

  it("holt eine Caputh-Frage ohne Joker auf die Wand", () => {
    const feld = alsFeld({ ...f("X", 999), joker: true } as WandFrage, "Planeten", 200);
    expect(feld.kategorie).toBe("Planeten");
    expect(feld.wert).toBe(200);
    expect("joker" in feld).toBe(false);
  });

  it("prüft wie der Server", () => {
    expect(fehler([])).toContain("Die Wand braucht mindestens ein Feld.");
    expect(fehler([{ ...f("", 100) }])[0]).toMatch(/Kategorie fehlt/);
    expect(fehler([{ ...f("A", 0) }])[0]).toMatch(/Wert/);
    expect(fehler([{ ...f("A", 100), type: "survey" }])[0]).toMatch(/Umfragen/);
    const breit = Array.from({ length: MAX_KATEGORIEN + 1 }, (_, i) => f(`K${i}`, 100));
    expect(fehler(breit).join()).toMatch(/Höchstens 6 Kategorien/);
    expect(fehler(leereWand().questions)).toEqual([]);
  });

  it("zählt Fortschritt und Zeilen der Server-Wand", () => {
    const wand = [
      { name: "A", felder: [{ question_id: 1, wert: 100, gespielt: true }, { question_id: 2, wert: 200, gespielt: false }] },
      { name: "B", felder: [{ question_id: 3, wert: 100, gespielt: false }] },
    ];
    expect(fortschritt(wand)).toEqual({ gespielt: 1, gesamt: 3 });
    expect(zeilen(wand)).toBe(2);
    expect(zeilen([])).toBe(0);
  });

  it("schreibt Punkte mit Vorzeichen", () => {
    expect(punkteText(300)).toBe("+300");
    expect(punkteText(-200)).toBe("−200");
    expect(punkteText(0)).toBe("0");
    expect(punkteText(150.004)).toBe("+150");
  });
});
