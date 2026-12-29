// Lexis Rundgänge für die KI-Werkstatt: Orte sind echte Reiter, `bei` nur für Ereignisse, die die Sim meldet
// (melden.geloest("neuron", true) in Neuron.tsx, melden.erkundet(…, "texte") in Sprachmodell.tsx, "erkannt" in Zeichnen.tsx, "zerlegen" in Sprachmodell.tsx,
// die Aufträge aus netzauftraege.ts in NetzBauen.tsx).
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { KI_REITER } from "@/components/ki/KiWerkstatt";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src", "module", "ki", "lexi.json"), "utf8")));
const MELDUNGEN = new Set(["geloest:zerlegen", "geloest:neuron", "geloest:netz-lernen", "erkundet:texte", "erkundet:erkannt"]);

describe("lexi.json der KI-Werkstatt", () => {
  it("ohne Fehler und mit Überblick", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.find(r => r.id === "ueberblick")?.ort).toBeUndefined();
  });
  it("jeder Ort ist ein Reiter", () => {
    for (const r of datei.rundgaenge) if (r.ort) expect(KI_REITER, r.id).toContain(r.ort);
  });
  it("jedes `bei` wird gemeldet", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(MELDUNGEN, `${r.id}/${s.id}`).toContain(s.bei);
  });
});
