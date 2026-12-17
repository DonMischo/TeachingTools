/** Lexis Rundgänge: Orte sind echte Reiter, jedes `bei` ist ein Ereignis, das die Sim meldet. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/pcbau/PcWerkstatt";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/pcbau/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);
const EREIGNISSE = ["tippen", "vergessen", "gemerkt", "unsichtbar", "ton", "kaputt"].map(x => `geloest:evas-${x}`);

describe("lexi.json: pcbau", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.find(r => r.id === "ueberblick")?.ort).toBeUndefined();
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
