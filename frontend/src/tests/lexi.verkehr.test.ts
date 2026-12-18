// Lexis Rundgänge für verkehr: eine Sim ohne Blätter und ohne Ereignisse, also keine Orte.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/verkehr/lexi.json"), "utf8")));
// Die Stadt hat keine Blätter (kein `ort`), und die Komponente meldet nichts an Lexi
const ORTE: string[] = [];
const EREIGNISSE: string[] = [];

describe("lexi.json: verkehr", () => {
  it("ohne Fehler, mit Überblick ohne Ort; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
