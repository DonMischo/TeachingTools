// Lexis Rundgänge für stochastik: Orte gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { ALLE } from "@/components/stochastik/Stochastik";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/stochastik/lexi.json"), "utf8")));
const ORTE: string[] = [...ALLE];
// Was die Sim wirklich meldet: nichts. Die Sim meldet kein melden.geloest mit festem Namen.
const EREIGNISSE: string[] = [];

describe("lexi.json: stochastik", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
