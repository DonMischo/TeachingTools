// Lexis Rundgänge für strukturformeln: die Sim hat keine Blätter, also gibt es keine Orte und keine Ereignisse.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/strukturformeln/lexi.json"), "utf8")));
// Strukturformeln.tsx hat keine Blätter, deshalb keine Orte
const ORTE: string[] = [];
// Die Sim meldet keine Ereignisse für Rundgang-Schritte
const EREIGNISSE: string[] = [];

describe("lexi.json: strukturformeln", () => {
  it("ohne Fehler, mit Überblick; keine Orte und Ereignisse", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
