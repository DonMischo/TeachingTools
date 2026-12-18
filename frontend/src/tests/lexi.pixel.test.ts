// Lexis Rundgänge für pixel: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/pixel/lexi.json"), "utf8")));
// Das Studio hat zwei Ansichten (PixelStudio.tsx), ein nur angesehenes Beispiel hat den Ort "ansehen" ohne eigene Rundgänge; der Test importiert die Komponente nicht
const ORTE: string[] = ["bibliothek", "editor"];
// Die Komponente meldet nichts an Lexi (kein bei)
const EREIGNISSE: string[] = [];
const QUELLE = readFileSync(join(process.cwd(), "src/components/pixel/PixelStudio.tsx"), "utf8");

describe("lexi.json: pixel", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });

  it("PixelStudio ruft den Hook mit den beiden Orten auf", () => {
    expect(QUELLE).toContain('useLexiOrt(!offen ? "bibliothek" : offen.fremd ? "ansehen" : "editor");');
  });
});
