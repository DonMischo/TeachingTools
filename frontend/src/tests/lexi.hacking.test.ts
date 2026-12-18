// Lexis Rundgänge für hacking: Orte gibt es wirklich (die Bauteile), Ereignisse gibt es keine.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BAUTEIL_IDS } from "@/components/hacking/Hacking";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/hacking/lexi.json"), "utf8")));
const ORTE: string[] = BAUTEIL_IDS;
// Die Sim meldet nur gespielt (Hacking.tsx), kein geloest oder erkundet mit festem Id: deshalb keine Ereignisse
const EREIGNISSE: string[] = [];

describe("lexi.json: hacking", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    expect(datei.rundgaenge.length).toBeLessThanOrEqual(20);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
