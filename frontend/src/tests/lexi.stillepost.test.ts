/** Lexis Rundgänge für Stille Post 3000: Orte sind echte Blätter, jedes `bei` ist ein gemeldetes Ereignis. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER, STILLEPOST_EREIGNISSE } from "@/components/stillepost/Stillepost";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/stillepost/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);

describe("lexi.json: stillepost", () => {
  it("ohne Fehler", () => {
    expect(fehler).toEqual([]);
  });
  it("jedes Blatt hat einen Rundgang, jeder Ort ist ein Blatt", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(ORTE, r.id).toContain(r.ort);
    for (const b of ORTE) expect(datei.rundgaenge.some(r => r.ort === b), b).toBe(true);
  });
  it("jedes `bei` ist ein Ereignis, das die Sim meldet", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(STILLEPOST_EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });
  it("der Schluss geht nie von selbst weiter", () => {
    for (const r of datei.rundgaenge) expect(r.schritte[r.schritte.length - 1].bei, r.id).toBeUndefined();
  });
});
