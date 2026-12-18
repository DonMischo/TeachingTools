// Lexis Rundgänge für wfc: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/wfc/Wellenkollaps";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/wfc/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);
// Was die Sim wirklich meldet (Buehne.tsx: beim fertigen Lauf; TexturSynthese.tsx: bei fertiger Textur)
const EREIGNISSE: string[] = ["erkundet:fertig", "erkundet:texturen"];

describe("lexi.json: wfc", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
