// Lexis Rundgänge für den KI-Kompass: Orte sind echte Reiter. Die Sim meldet keine Ereignisse (kein `bei`).
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { KIKOMPASS_REITER } from "@/components/kikompass/KiKompass";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "kikompass", "lexi.json"), "utf8")));
const MELDUNGEN = new Set<string>();

describe("lexi.json des KI-Kompass", () => {
  it("ohne Fehler und mit Überblick", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.find(r => r.id === "ueberblick")?.ort).toBeUndefined();
  });
  it("jeder Ort ist ein Reiter", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(KIKOMPASS_REITER, r.id).toContain(r.ort);
  });
  it("jedes `bei` wird gemeldet", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(MELDUNGEN, `${r.id}/${s.id}`).toContain(s.bei);
  });
});
