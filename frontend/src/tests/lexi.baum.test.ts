// Lexis Rundgänge für baum: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BAUM_REITER } from "@/lib/baum/sitzung";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/baum/lexi.json"), "utf8")));
const ORTE: string[] = BAUM_REITER.map(r => r[0]);
// Die DOM-Module melden Reiter, Quiz und Spielende, aber kein »geloest«/»erkundet«-Ereignis für »bei«.
const EREIGNISSE: string[] = [];

describe("lexi.json: baum", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
