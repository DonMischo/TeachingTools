import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { REITER } from "@/components/algo/Algorithmen";

// Algorithmen-Werkstatt meldet nichts über useStandMelden/melden: kein `bei` erlaubt.
const EREIGNISSE = new Set<string>();
const { datei } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "algo", "lexi.json"), "utf8")));

describe("lexi.json von Algorithmen-Werkstatt", () => {
  it("jeder Ort ist ein Reiter der Sim", () => {
    const ids = REITER.map(r => r.id as string);
    for (const r of datei.rundgaenge) if (r.ort) expect(ids, r.id).toContain(r.ort);
  });
  it("jedes `bei` ist ein gemeldetes Ereignis", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });
  it("es gibt einen Überblick ohne Ort", () => {
    expect(datei.rundgaenge.some(r => r.id === "ueberblick" && !r.ort)).toBe(true);
  });
});
