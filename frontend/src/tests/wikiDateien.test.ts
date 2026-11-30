import { describe, expect, it } from "vitest";
import { seiteAusMarkdown, seitenAusJson } from "@/components/wiki/wikiDateien";

describe("Wiki-Dateien", () => {
  it("nimmt den Titel aus der ersten Überschrift, sonst aus dem Dateinamen", () => {
    expect(seiteAusMarkdown("Text\n# Anleitung Beamer\nmehr", "x.md").titel).toBe("Anleitung Beamer");
    expect(seiteAusMarkdown("nur Text\r\nzweite", "Mein Tipp.md")).toEqual({ titel: "Mein Tipp", kategorie: "", inhalt: "nur Text\nzweite" });
  });

  it("liest Vorlage, einzelne Seite und Array", () => {
    const seite = { titel: "A", kategorie: "K", inhalt: "# A" };
    expect(seitenAusJson(JSON.stringify({ seiten: [seite] }))).toEqual([seite]);
    expect(seitenAusJson(JSON.stringify(seite))).toEqual([seite]);
    expect(seitenAusJson(JSON.stringify([{ titel: "B" }]))).toEqual([{ titel: "B", kategorie: "", inhalt: "" }]);
  });

  it("lehnt Einträge ohne Titel ab", () => {
    expect(() => seitenAusJson(JSON.stringify({ seiten: [{ inhalt: "x" }] }))).toThrow("titel");
  });
});
