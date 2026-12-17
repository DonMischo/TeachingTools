// Lexis Rundgänge für die Diagramm-Werkstatt: Orte sind die Modi. Die Sim meldet keine Ereignisse an Lexi (kein `bei`).
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { DIAGRAMM_MODI } from "@/components/diagramme/DiagrammWerkstatt";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "diagramme", "lexi.json"), "utf8")));

describe("lexi.json der Diagramm-Werkstatt", () => {
  it("ohne Fehler und mit Überblick", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.find(r => r.id === "ueberblick")?.ort).toBeUndefined();
  });
  it("jeder Ort ist ein Modus", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(DIAGRAMM_MODI, r.id).toContain(r.ort);
  });
  it("kein `bei`", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) expect(s.bei, `${r.id}/${s.id}`).toBeUndefined();
  });
});
