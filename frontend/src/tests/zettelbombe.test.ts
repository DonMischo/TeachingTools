import { describe, expect, it } from "vitest";
import { BEISPIEL, ausText, dateiname, neuesPaar, pruefeEditor, pruefeSatz, zumExport } from "@/lib/zettelbombe/satz";
import { standAus, zettelbombeAnsicht } from "@/lib/zettelbombe/sitzung";

describe("Zettelbombe: Vorlage prüfen", () => {
  it("nimmt das eingebaute Beispiel an und erkennt es nach Export und Import wieder", () => {
    const p = pruefeSatz(BEISPIEL);
    expect(p.fehler).toEqual([]);
    expect(pruefeSatz(JSON.parse(JSON.stringify(zumExport(p.satz!)))).satz).toEqual(p.satz);
  });

  it("vergibt fehlende IDs nach der Stelle und stutzt Leerraum", () => {
    const p = pruefeSatz({ titel: " Bio  ", paare: [{ frage: " a   b ", antwort: "c" }, { frage: "d", antwort: "e" }] });
    expect(p.satz?.titel).toBe("Bio");
    expect(p.satz?.paare.map(x => [x.id, x.frage])).toEqual([["p1", "a b"], ["p2", "d"]]);
  });

  it("sammelt alle Fehler und übernimmt nichts halb", () => {
    const p = pruefeSatz({ version: 2, paare: [{ id: "a", frage: "", antwort: "x" }, { id: "a", frage: "y", antwort: "" }, "kaputt"] });
    expect(p.satz).toBeNull();
    const text = p.fehler.join(" | ");
    for (const teil of ["version", "'titel' fehlt", "Paar 1: 'frage' fehlt", "Paar 2: 'antwort' fehlt", "doppelt", "Paar 3"]) {
      expect(text).toContain(teil);
    }
  });

  it("lehnt Unsinn und kaputtes JSON ab", () => {
    expect(pruefeSatz(null).satz).toBeNull();
    expect(pruefeSatz({ titel: "T", paare: [] }).satz).toBeNull();
    expect(ausText("{kaputt").fehler).toEqual(["Das ist kein gültiges JSON."]);
    expect(ausText(JSON.stringify(BEISPIEL)).satz?.titel).toBe(BEISPIEL.titel);
  });

  it("zeigt im Editor Fehler je Paar", () => {
    const s = { ...BEISPIEL, paare: [...BEISPIEL.paare, { ...neuesPaar(BEISPIEL.paare) }] };
    const e = pruefeEditor(s);
    expect(e.satz).toBeNull();
    expect(Object.keys(e.paare)).toEqual([String(s.paare.length - 1)]);
    expect(pruefeEditor({ ...s, titel: " " }).satz).toBe("Titel fehlt");
  });

  it("macht einen Dateinamen aus dem Titel", () => {
    expect(dateiname({ ...BEISPIEL, titel: "Größen & Einheiten (Klasse 7)" })).toBe("zettelbombe_groessen-einheiten-klasse-7.json");
    expect(dateiname({ ...BEISPIEL, titel: "???" })).toBe("zettelbombe_vorlage.json");
  });
});

describe("Zettelbombe: Dashboard", () => {
  it("liest die Spalten aus dem gemeldeten Stand", () => {
    const stand = standAus({ gemeldet: 3, richtig: 1, falsch: 2, flags: 4, fehlflags: 1, karte: true, geloest: true },
      Array.from({ length: 60 }, (_, i) => ({ text: `e${i}` })));
    expect(stand.log).toHaveLength(50);
    const a = zettelbombeAnsicht();
    const d = stand as unknown as Record<string, unknown>;
    const wert = (id: string) => { const sp = a.spalten.find(s => s.id === id)!; return "wert" in sp ? sp.wert(d) : null; };
    expect([wert("richtig"), wert("falsch"), wert("gemeldet"), wert("flags"), wert("fehlflags")]).toEqual([1, 2, 3, 4, 1]);
    expect(a.log?.(d)).toHaveLength(50);
  });
});
