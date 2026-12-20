// Lexis Rundgänge für synthforge: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { REITER } from "@/components/synthforge/Synthforge";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/synthforge/lexi.json"), "utf8")));
const ORTE: string[] = REITER.map(([id]) => id);
// Was die Sim wirklich meldet (Klang.tsx: erkundet, geaendert)
const EREIGNISSE: string[] = ["erkundet:instrumente", "erkundet:wellen", "erkundet:effekte", "erkundet:toene", "erkundet:stuecke", "geaendert:klaviatur", "geaendert:notenrolle", "geaendert:mischpult"];

describe("lexi.json: synthforge", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
