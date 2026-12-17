// Lexis Rundgänge für stellenwert: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/stellenwert/Stellenwert";

const lade = (slug: string) => pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", slug, "lexi.json"), "utf8"))).datei;

const orte: string[] = BLAETTER.map(b => b.id);
// Ereignisse, die die Sim wirklich meldet
const ereignisse = new Set<string>([]);

describe("lexi.json von stellenwert", () => {
  const datei = lade("stellenwert");
  it("hat einen Überblick ohne Ort", () => {
    expect(datei.rundgaenge.find(r => r.id === "ueberblick")?.ort).toBeUndefined();
  });
  it("jeder Ort ist ein Reiter der Sim", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(orte, r.id).toContain(r.ort);
  });
  it("jedes `bei` ist ein gemeldetes Ereignis", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(ereignisse, `${r.id}/${s.id}`).toContain(s.bei);
  });
});
