import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { BEISPIEL, alsText, ausText, bereinigt, dateiname, farbe, kiVorlage, neueKarte, pruefeEditor, pruefeSatz, seiten, themenFarben } from "@/lib/karteikarten/satz";
import { kartenDocx } from "@/lib/karteikarten/docx";

describe("Karteikarten: Satz prüfen", () => {
  it("nimmt das Beispiel an und erkennt es nach Export und Import wieder", () => {
    const p = ausText(alsText(BEISPIEL));
    expect(p.fehler).toEqual([]);
    expect(p.satz).toEqual(BEISPIEL);
  });

  it("nimmt 'fakt' als Text mit Zeilen und vergibt fehlende IDs", () => {
    const p = pruefeSatz({ titel: " T ", karten: [{ thema: " A  b ", fakt: "eins\n\nzwei" }, { thema: "C", fakten: ["x"] }] });
    expect(p.satz?.karten.map(k => [k.id, k.thema, k.fakten])).toEqual([["k1", "A b", ["eins", "zwei"]], ["k2", "C", ["x"]]]);
  });

  it("sammelt alle Fehler und übernimmt nichts halb", () => {
    const p = pruefeSatz({ version: 2, karten: [{ thema: "", fakten: ["a"] }, { thema: "B", fakten: [] }, { id: "k1", thema: "C", fakten: ["c"] }, "kaputt"] });
    expect(p.satz).toBeNull();
    const t = p.fehler.join(" | ");
    for (const teil of ["version", "'titel' fehlt", "Karte 1: 'thema' fehlt", "Karte 2: mindestens ein Fakt", "Karte 4"]) expect(t).toContain(teil);
  });

  it("lehnt Unsinn ab", () => {
    expect(pruefeSatz(null).satz).toBeNull();
    expect(pruefeSatz({ titel: "T", karten: [] }).satz).toBeNull();
    expect(ausText("{kaputt").fehler).toEqual(["Das ist kein gültiges JSON."]);
  });

  it("zeigt im Editor Fehler je Karte und bereinigt leere Fakten", () => {
    const s = { ...BEISPIEL, karten: [...BEISPIEL.karten, neueKarte(BEISPIEL.karten)] };
    expect(Object.keys(pruefeEditor(s).karten)).toEqual([String(s.karten.length - 1)]);
    expect(bereinigt(s)).toBeNull();
    const ok = { ...BEISPIEL, karten: [{ ...BEISPIEL.karten[0], fakten: ["a", "", "  "] }] };
    expect(bereinigt(ok)?.karten[0].fakten).toEqual(["a"]);
    expect(pruefeEditor({ ...BEISPIEL, titel: " " }).satz).toBe("Titel fehlt");
  });

  it("macht einen Dateinamen aus dem Titel", () => {
    expect(dateiname({ ...BEISPIEL, titel: "Größen & Einheiten" })).toBe("karteikarten_groessen-einheiten.json");
    expect(dateiname({ ...BEISPIEL, titel: "???" }, "pdf")).toBe("karteikarten_satz.pdf");
  });

  it("verteilt sechs Karten je Seite und färbt je Thema", () => {
    expect(seiten([1, 2, 3, 4, 5, 6, 7]).map(s => s.length)).toEqual([6, 1]);
    const f = themenFarben(BEISPIEL.karten);
    expect(farbe(f, BEISPIEL.karten[0])).toEqual(farbe(f, BEISPIEL.karten[1]));
    expect(farbe(f, BEISPIEL.karten[0])).not.toEqual(farbe(f, BEISPIEL.karten[3]));
  });

  it("die KI-Vorlage liest sich trotz Anleitung ein", () => {
    expect(pruefeSatz(kiVorlage()).satz?.titel).toBe(BEISPIEL.titel);
  });
});

describe("Karteikarten: Word", () => {
  it("baut ein Raster je Seite mit Seitenumbruch dazwischen", async () => {
    const satz = { ...BEISPIEL, karten: [...BEISPIEL.karten, { ...BEISPIEL.karten[0], id: "x" }] };
    const zip = await JSZip.loadAsync(await (await kartenDocx(satz)).arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    expect((xml.match(/<w:tbl>/g) ?? []).length).toBe(2);
    expect((xml.match(/w:type="page"/g) ?? []).length).toBe(1);
    expect(xml).toContain("VULKANE");
    expect(xml).toContain("Mauna Loa");
  });
});
