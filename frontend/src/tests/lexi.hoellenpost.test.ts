/** Lexis Rundgänge für die Höllenpost: Orte sind echte Blätter, jedes `bei` ist ein gemeldetes Ereignis. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER, HOELLENPOST_EREIGNISSE } from "@/components/hoellenpost/Hoellenpost";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/hoellenpost/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);

describe("lexi.json: hoellenpost", () => {
  it("ohne Fehler und mit Überblick ohne Ort", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.find(r => r.id === "ueberblick")?.ort).toBeUndefined();
  });
  it("jedes Blatt hat einen Rundgang, jeder Ort ist ein Blatt", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(ORTE, r.id).toContain(r.ort);
    for (const b of ORTE) expect(datei.rundgaenge.some(r => r.ort === b), b).toBe(true);
  });
  it("jedes `bei` ist ein Ereignis, das die Sim meldet", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(HOELLENPOST_EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });
  it("der Schluss geht nie von selbst weiter, und mehrere Schritte haben ein `bei`", () => {
    for (const r of datei.rundgaenge) expect(r.schritte[r.schritte.length - 1].bei, r.id).toBeUndefined();
    expect(datei.rundgaenge.flatMap(r => r.schritte).filter(s => s.bei).length).toBeGreaterThanOrEqual(3);
  });
});
