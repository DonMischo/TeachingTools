// Lexis Rundgänge für die Schreibwerkstatt: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { UEBUNGEN } from "@/lib/schreibwerkstatt/uebungen";

const datei = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "schreibwerkstatt", "lexi.json"), "utf8"))).datei;

const orte = ["schreiben", "spick", "uebung-elemente", ...UEBUNGEN.map(u => `uebung-${u.id}`)];
// Ereignisse, die die Sim wirklich meldet (Schreibwerkstatt.tsx, Schreibblatt.tsx, Uebungen.tsx, Elemente.tsx)
const ereignisse = new Set([
  ...["bild", "speichern", "oeffnen", "word", "pdf", "vorlage", "markdown", "verzeichnis", "kapitel"].map(z => `erkundet:${z}`),
  ...["elemente", ...UEBUNGEN.map(u => u.id)].map(i => `geloest:${i}`),
]);

describe("lexi.json der Schreibwerkstatt", () => {
  it("wird ohne Fehler gelesen und hat Rundgänge", () => {
    expect(datei.rundgaenge.length).toBeGreaterThan(0);
  });
  it("jeder Ort ist ein Blatt der Sim", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(orte, r.id).toContain(r.ort);
  });
  it("jedes `bei` ist ein gemeldetes Ereignis, der letzte Schritt hat keins", () => {
    for (const r of datei.rundgaenge) {
      for (const s of r.schritte) if (s.bei) expect(ereignisse, `${r.id}/${s.id}`).toContain(s.bei);
      expect(r.schritte[r.schritte.length - 1].bei, r.id).toBeUndefined();
    }
  });
});
