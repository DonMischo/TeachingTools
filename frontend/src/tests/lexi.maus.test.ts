import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { REITER } from "@/components/maus/MausFuehrerschein";

// Die Maus-Sim meldet nichts an Lexi: kein `bei` erlaubt.
const EREIGNISSE = new Set<string>();

describe("lexi.json von Maus-Führerschein", () => {
  const { datei } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "maus", "lexi.json"), "utf8")));
  it("jeder Ort ist ein Reiter", () => {
    const ids = REITER.map(r => r.id as string);
    for (const r of datei.rundgaenge) if (r.ort) expect(ids, r.id).toContain(r.ort);
  });
  it("jedes `bei` ist ein gemeldetes Ereignis", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });
});
