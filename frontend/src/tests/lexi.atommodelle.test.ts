// Lexis Rundgänge für atommodelle: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { REITER } from "@/components/atome/Atomwerkstatt";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/atommodelle/lexi.json"), "utf8")));
const ORTE: string[] = REITER.map(r => r[0]);
// Die Sim meldet keine melden.geloest/erkundet-Ereignisse; ihr Stand läuft über useSimStand (atomEreignis).
const EREIGNISSE: string[] = [];

describe("lexi.json: atommodelle", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
