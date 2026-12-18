// Lexis Rundgänge für stromkreis: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/stromkreis/lexi.json"), "utf8")));
// Stromkreis.tsx: useLexiOrt(wasser ? "wasser" : "werkbank")
const ORTE: string[] = ["werkbank", "wasser"];
// Die Sim meldet keine Ereignisse für Rundgang-Schritte
const EREIGNISSE: string[] = [];

describe("lexi.json: stromkreis", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
