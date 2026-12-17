// Lexis Rundgänge für gleichungswaage: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { MODES } from "@/components/waage/Gleichungswaage";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/gleichungswaage/lexi.json"), "utf8")));
const ORTE: string[] = MODES.map(b => b.id);
// Was die Sim wirklich meldet (RechnenModus.tsx:151, ZahlenModus.tsx:321, VariablenModus.tsx:257, ChemieModus.tsx:372)
const EREIGNISSE: string[] = ["geloest:rechnen-fuellen", "geloest:zahlen", "geloest:variablen", "geloest:chemie"];

describe("lexi.json: gleichungswaage", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
