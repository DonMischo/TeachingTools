import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import { ELEMENTE, alleRichtig, pruefeElement } from "@/lib/schreibwerkstatt/elemente";
import { aktuellerSchritt, FEHLER_BROWSER, FEHLER_STILL, tabellen, UEBUNGEN, uebungFertig } from "@/lib/schreibwerkstatt/uebungen";
import { konzeptDokument } from "@/lib/schreibwerkstatt/konzept";
import { markdownVon, schreibErweiterungen } from "@/lib/schreibwerkstatt/editor";
import { gliederung } from "@/lib/schreibwerkstatt/gliederung";

const uebung = (id: string) => UEBUNGEN.find(u => u.id === id)!;

describe("Übungen", () => {
  it("jede Übung beginnt mit einem ersten offenen Schritt", () => {
    for (const u of UEBUNGEN) {
      expect(u.schritte.length).toBeGreaterThan(0);
      expect(uebungFertig(u, u.start())).toBe(false);
      expect(aktuellerSchritt(u, u.start())).toBe(0);
    }
  });

  it("Tabelle: Schritt für Schritt bis fertig", () => {
    const u = uebung("tabelle");
    const d = u.start();
    expect(tabellen(d.text)).toEqual([]);
    d.text += "\n\n| A | B |\n| --- | --- |\n| 1 | 2 |";
    expect(aktuellerSchritt(u, d)).toBe(1);
    d.text = "# T\n\n| Figur | Fähigkeit | Leben |\n| --- | --- | --- |\n| Kim | klettert | 3 |\n| Rex | rollt | 5 |\n| Pip | fliegt |  |";
    expect(aktuellerSchritt(u, d)).toBe(3);
    d.text = d.text.replace("|  |", "| 2 |");
    expect(uebungFertig(u, d)).toBe(true);
  });

  it("Vorlage: nur die Einstellungen der Vorlage zählen", () => {
    const u = uebung("vorlage");
    const d = u.start();
    d.stile.h1 = { ...d.stile.h1, schrift: "georgia", farbe: "dunkelblau" };
    expect(aktuellerSchritt(u, d)).toBe(1);
    d.stile.h2.farbe = "gruen";
    d.stile.text = { ...d.stile.text, schrift: "verdana", groesse: "gross" };
    expect(uebungFertig(u, d)).toBe(true);
    // Kapitel löschen reicht nicht
    const k = u.start();
    k.text = "Nur Text";
    k.stile.h1 = { ...k.stile.h1, schrift: "georgia", farbe: "dunkelblau" };
    expect(u.schritte[0].ok(k)).toBe(false);
  });

  it("Gliedern: aus Zeilen werden Kapitel und Abschnitte, mit Verzeichnis", () => {
    const u = uebung("gliedern");
    const d = u.start();
    d.text = d.text.replace("Idee\n", "# Idee\n").replace("Figuren\n", "# Figuren\n").replace("Regeln\n", "# Regeln\n")
      .replace("Kater Kim\n", "## Kater Kim\n").replace("Hund Rex\n", "## Hund Rex\n");
    expect(aktuellerSchritt(u, d)).toBe(2);
    d.inhaltsverzeichnis = true;
    expect(uebungFertig(u, d)).toBe(true);
  });

  it("Rechtschreibung: die richtigen Fassungen lösen, ein Rest nicht", () => {
    const u = uebung("rechtschreibung");
    let d = u.start();
    for (const f of [...FEHLER_BROWSER, ...FEHLER_STILL]) expect(d.text).toContain(f.falsch);
    for (const f of FEHLER_BROWSER) d.text = d.text.replace(f.falsch, f.richtig);
    expect(aktuellerSchritt(u, d)).toBe(1);
    expect(u.schritte[1].offen!(d)).toBe(FEHLER_STILL.length);
    for (const f of FEHLER_STILL.slice(0, 4)) d.text = d.text.replace(f.falsch, f.richtig);
    expect(u.schritte[1].offen!(d)).toBe(1);
    d.text = d.text.replace(FEHLER_STILL[4].falsch, FEHLER_STILL[4].richtig);
    expect(uebungFertig(u, d)).toBe(true);
    d = u.start();
    expect(u.schritte[0].offen!(d)).toBe(3);
  });
});

describe("Textelemente", () => {
  it("jedes Element hat genau eine richtige Antwort unter den Möglichkeiten", () => {
    for (const e of ELEMENTE) expect(e.optionen.filter(o => o === e.richtig)).toHaveLength(1);
  });
  it("Prüfung braucht Element und Eigenschaft", () => {
    const e = ELEMENTE[0];
    expect(pruefeElement(e, { art: e.art })).toBe(false);
    expect(pruefeElement(e, { art: e.art, eigenschaft: e.richtig })).toBe(true);
    expect(alleRichtig(Object.fromEntries(ELEMENTE.map(x => [x.id, { art: x.art, eigenschaft: x.richtig }])))).toBe(true);
  });
});

describe("Gliederung und Gerüst", () => {
  it("Kapitel und Abschnitte werden nummeriert, Zäune und Ebene 3 zählen nicht mit", () => {
    const g = gliederung("# Eins\n\n## A\n\n### tief\n\n## B\n\n```\n# kein Kapitel\n```\n\n# **Zwei**");
    expect(g.map(p => `${p.nummer} ${p.text}`)).toEqual(["1 Eins", "1.1 A", "1.2 B", "2 Zwei"]);
  });
  it("das Spielkonzept hat fünf Kapitel und eine Tabelle, die der Editor behält", () => {
    const d = konzeptDokument();
    expect(gliederung(d.text).filter(p => p.ebene === 1)).toHaveLength(5);
    const e = new Editor({ extensions: schreibErweiterungen(), content: d.text });
    const md = markdownVon(e);
    expect(tabellen(md)).toHaveLength(1);
    expect(markdownVon(new Editor({ extensions: schreibErweiterungen(), content: md }))).toBe(md);
    e.destroy();
  });
});
