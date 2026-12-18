// Lexis Rundgänge für leviathan: Die Sim hat keine Blätter (ort) und meldet keine Ereignisse.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/leviathan/lexi.json"), "utf8")));
// Keine Blätter: jeder Rundgang gilt für das ganze Spiel.
const ORTE: string[] = [];
// Die Sim meldet nichts an Lexi (kein melden-Aufruf mit festem Ereignis).
const EREIGNISSE: string[] = [];

describe("lexi.json: leviathan", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
