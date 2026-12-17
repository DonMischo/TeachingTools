// Lexis Rundgänge für schichten: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { REITER } from "@/components/schichten/Schichtenmodell";

const lade = (slug: string) => pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", slug, "lexi.json"), "utf8"))).datei;

const orte: string[] = REITER.map(r => r.id);
// Ereignisse, die die Sim wirklich meldet
const ereignisse = new Set<string>(["geloest:fehlersuche"]);

describe("lexi.json von schichten", () => {
  const datei = lade("schichten");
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
