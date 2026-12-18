// Speichern → Öffnen → Speichern: Datei und Editor-Text bleiben Zeichen für Zeichen gleich.
import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import { alsDatei, ausDatei, leeresDokument, titelVon, type Dokument } from "@/lib/schreibwerkstatt/datei";
import { STANDARD_STILE } from "@/lib/schreibwerkstatt/vorlagen";
import { markdownVon, schreibErweiterungen } from "@/lib/schreibwerkstatt/editor";

const TEXT = [
  "# Mein Spiel",
  "",
  "Ein **starkes** Spiel mit *Tempo* und ~~Fehlern~~.",
  "",
  "## Figuren",
  "",
  "- Kim, die Kletterin",
  "- Rex, der Rollende",
  "",
  "1. Erstens",
  "2. Zweitens",
  "",
  "> Ein Zitat aus dem Buch.",
  "",
  "| Figur | Fähigkeit | Leben |",
  "| --- | --- | --- |",
  "| Kim | klettert | 3 |",
  "| Rex | rollt | 5 |",
  "",
  "---",
  "",
  "### Regeln",
  "",
  "Letzter Absatz.",
].join("\n");

const dok = (): Dokument => {
  const stile = STANDARD_STILE();
  stile.h1 = { schrift: "georgia", groesse: "gross", farbe: "dunkelblau" };
  stile.text = { schrift: "verdana", groesse: "klein", farbe: "gruen" };
  return { titel: "Mein Spielkonzept: \"Level 1\"", inhaltsverzeichnis: true, stile, text: TEXT };
};

describe("Datei der Schreibwerkstatt", () => {
  it("speichern → öffnen gibt dasselbe Dokument, nochmal speichern dieselben Zeichen", () => {
    const d = dok();
    const datei = alsDatei(d);
    expect(ausDatei(datei)).toEqual(d);
    expect(alsDatei(ausDatei(datei))).toBe(datei);
  });

  it("Schriften, Größen und Farben der Vorlagen überleben", () => {
    const zurueck = ausDatei(alsDatei(dok()));
    expect(zurueck.stile.h1).toEqual({ schrift: "georgia", groesse: "gross", farbe: "dunkelblau" });
    expect(zurueck.stile.text).toEqual({ schrift: "verdana", groesse: "klein", farbe: "gruen" });
    expect(zurueck.inhaltsverzeichnis).toBe(true);
  });

  it("der Kopfblock steht vorn und der Text bleibt lesbares Markdown", () => {
    const datei = alsDatei(dok());
    expect(datei.startsWith("---\ntitel: ")).toBe(true);
    expect(datei).toContain("\n---\n# Mein Spiel\n");
  });

  it("eine Datei ohne Kopfblock ist nur Text, die Vorlagen sind Standard", () => {
    const d = ausDatei("# Nur Text\r\n\r\nZwei Zeilen\r\n");
    expect(d.text).toBe("# Nur Text\n\nZwei Zeilen");
    expect(d.stile).toEqual(STANDARD_STILE());
    expect(d.inhaltsverzeichnis).toBe(false);
  });

  it("unbekannte Werte und fremde Zeilen fallen auf den Standard zurück", () => {
    const d = ausDatei("---\ntitel: x\nstile:\n  h1:\n    schrift: comicsans\n    farbe: rot\n    quatsch: 1\n---\nText");
    expect(d.stile.h1).toEqual({ ...STANDARD_STILE().h1, farbe: "rot" });
    expect(d.text).toBe("Text");
  });

  it("ein Text mit Dreifachstrich und Doppelpunkten stört den Kopfblock nicht", () => {
    const d: Dokument = { ...leeresDokument(), titel: "a: b", text: "---\nstile:\n  h1:\n    farbe: rot\n---\nEnde" };
    const zurueck = ausDatei(alsDatei(d));
    expect(zurueck.text).toBe(d.text);
    expect(zurueck.stile.h1.farbe).toBe("schwarz");
    expect(zurueck.titel).toBe("a: b");
  });

  it("der Titel kommt aus dem Kopfblock, sonst aus der ersten Überschrift", () => {
    expect(titelVon({ ...leeresDokument(), titel: "Mein Titel" })).toBe("Mein Titel");
    expect(titelVon({ ...leeresDokument(), text: "Vorwort\n\n# Erstes Kapitel" })).toBe("Erstes Kapitel");
    expect(titelVon(leeresDokument())).toBe("");
  });
});

describe("Editor-Text (TipTap + Markdown)", () => {
  const baue = (md: string) => {
    const editor = new Editor({ extensions: schreibErweiterungen(), content: md });
    return editor;
  };

  it("Text → Editor → Text ist ein Fixpunkt, auch mit Tabelle, Listen, Zitat und Bild", () => {
    const mitBild = `${TEXT}\n\n![Ein Bild](data:image/png;base64,iVBORw0KGgo=)`;
    for (const md of [TEXT, mitBild]) {
      const e1 = baue(md);
      const a = markdownVon(e1);
      const e2 = baue(a);
      expect(markdownVon(e2)).toBe(a);
      expect(a).toContain("| Kim | klettert | 3 |");
      expect(a).toContain("# Mein Spiel");
      e1.destroy(); e2.destroy();
    }
  });

  it("speichern → öffnen → speichern ist mit dem Editor in der Mitte identisch", () => {
    const e = baue(TEXT);
    const d: Dokument = { ...dok(), text: markdownVon(e) };
    const datei = alsDatei(d);
    const e2 = baue(ausDatei(datei).text);
    expect(alsDatei({ ...ausDatei(datei), text: markdownVon(e2) })).toBe(datei);
    e.destroy(); e2.destroy();
  });

  it("Tabellen bekommen Zeilen und Spalten dazu und verlieren sie wieder", () => {
    const e = baue("| A | B |\n| --- | --- |\n| 1 | 2 |");
    e.commands.focus("start");
    e.commands.setTextSelection(e.state.doc.content.size - 4);
    e.commands.addRowAfter();
    e.commands.addColumnAfter();
    const md = markdownVon(e);
    expect(md.split("\n").filter(z => z.startsWith("|")).length).toBe(4); // Kopf, Trenner, 2 Zeilen
    expect(md.split("\n")[0].split("|").length).toBe(5); // 3 Spalten
    e.commands.deleteRow();
    e.commands.deleteColumn();
    expect(markdownVon(e).split("\n").filter(z => z.startsWith("|")).length).toBe(3);
    e.destroy();
  });

  it("Unterstreichen und Textfarbe gibt es nicht (Markdown kann sie nicht speichern)", () => {
    const e = baue("Hallo");
    expect(e.schema.marks.underline).toBeUndefined();
    expect(e.schema.marks.textStyle).toBeUndefined();
    e.destroy();
  });
});

describe("Bilder im Text", () => {
  const src = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
  it("Platzhalter kürzen und holen die Bilder verlustfrei zurück", async () => {
    const { kuerzeBilder, holeBilder, zaehleBilder } = await import("@/lib/schreibwerkstatt/bilder");
    const md = `Text\n\n![Eins](${src})\n\n![Zwei](${src}x)\n`;
    const k = kuerzeBilder(md);
    expect(k.text).toBe("Text\n\n![Eins](bild:1)\n\n![Zwei](bild:2)\n");
    expect(holeBilder(k.text, k.bilder)).toBe(md);
    expect(zaehleBilder(md)).toBe(2);
    expect(holeBilder("![x](bild:9)", k.bilder)).toBe("![x](bild:9)");
  });
  it("große Bilder werden auf 800 px Breite verkleinert, kleine bleiben", async () => {
    const { passeGroesse } = await import("@/lib/schreibwerkstatt/bilder");
    expect(passeGroesse(1600, 1000)).toEqual({ breite: 800, hoehe: 500 });
    expect(passeGroesse(400, 300)).toEqual({ breite: 400, hoehe: 300 });
  });
});

describe("Word-Export", () => {
  it("erzeugt Absätze mit Formatvorlagen aus dem Dokument, Verzeichnis und Tabelle", async () => {
    const { docxBloecke, stilXml } = await import("@/lib/schreibwerkstatt/exporte");
    const e = new Editor({ extensions: schreibErweiterungen(), content: TEXT });
    const d = { ...dok(), text: markdownVon(e) };
    const bloecke = await docxBloecke(e.getJSON() as never, d, async () => null);
    const xml = bloecke.map(b => (b.art === "xml" ? b.xml : "")).join("");
    expect(xml).toContain('<w:pStyle w:val="Title"/>');
    expect(xml).toContain('<w:pStyle w:val="Heading1"/>');
    expect(xml).toContain('<w:pStyle w:val="Heading2"/>');
    expect(xml).toContain('<w:pStyle w:val="Quote"/>');
    expect(xml).toContain("<w:tbl>");
    expect(xml).toContain("TOCHeading");
    expect(xml).toContain("1.1  Figuren");
    const stile = stilXml(d.stile);
    expect(stile).toContain('w:styleId="Heading1"');
    expect(stile).toContain('w:ascii="Georgia"'); // Überschrift 1 in Georgia
    expect(stile).toContain('w:val="1E3A8A"');
    e.destroy();
  });
});
