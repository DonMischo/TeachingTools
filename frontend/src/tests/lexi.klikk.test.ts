// Lexis Rundgänge für klikk: Orte gibt es wirklich (jede Phase landet auf einem davon).
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { klikkOrt, ORT_JE_PHASE } from "@/components/klikk/Klikk";
import type { Phase } from "@/lib/klikk/typen";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/klikk/lexi.json"), "utf8")));
const ORTE: string[] = ["anmeldung", "woche", "jonas", "spiegel", "opfer"];
// Keine melden-Aufrufe in Klikk: die Rundgänge laufen nur über den Ort, also keine Ereignisse
const EREIGNISSE: string[] = [];
const PHASEN: Phase[] = ["start", "onboarding", "woche", "morgen", "nacht", "schlaf", "jonas", "spiegel"];

describe("lexi.json: klikk", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });

  it("jede Phase landet auf einem der fünf Orte, und der Perspektivwechsel steht darüber", () => {
    for (const p of PHASEN) expect(ORTE, p).toContain(klikkOrt(p, false));
    for (const p of PHASEN) expect(ORT_JE_PHASE[p], p).toBe(klikkOrt(p, false));
    expect(klikkOrt("woche", true)).toBe("opfer");
    expect(klikkOrt(undefined, false)).toBe("anmeldung");
  });
});
