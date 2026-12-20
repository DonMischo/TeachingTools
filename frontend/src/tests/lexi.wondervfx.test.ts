// Lexis Rundgänge für wondervfx: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { REITER } from "@/components/wondervfx/Wondervfx";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/wondervfx/lexi.json"), "utf8")));
const ORTE: string[] = REITER.map(([id]) => id);
// Was die Sim wirklich meldet (Wondervfx.tsx, Regler.tsx: erkundet, geaendert)
const EREIGNISSE: string[] = ["erkundet:dinge", "erkundet:kraefte", "erkundet:linsen", "erkundet:speichern", "geaendert:ansicht", "geaendert:bewegung", "geaendert:kurve", "geaendert:mathe"];

describe("lexi.json: wondervfx", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
