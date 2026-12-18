// Lexis Rundgänge für stadt: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/stadt/Stadtentwicklung";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/stadt/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);
// Die Sim meldet keine Ereignisse an Lexi (Quiz und Aufbau nutzen keinen festen Zähler).
const EREIGNISSE: string[] = [];

describe("lexi.json: stadt", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
