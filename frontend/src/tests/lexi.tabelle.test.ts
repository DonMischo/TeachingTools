// Lexis Rundgänge für tabelle: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/tabelle/Tabelle";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/tabelle/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);
// Was die Sim wirklich meldet (useMeldungen in useBlatt.ts, Faelle.tsx)
const EREIGNISSE: string[] = [
  "geaendert:zahl", "erkundet:formel", "erkundet:anker", "erkundet:kopieren", "erkundet:kreis",
  "geloest:taschengeld", "geloest:klassenkasse", "geloest:notenschnitt",
];

describe("lexi.json: tabelle", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
