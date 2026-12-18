// Lexis Rundgänge für pse: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/pse/lexi.json"), "utf8")));
// Die Reiter sind der Typ `Modus` im Periodensystem (kein Konstanten-Array): die Ids stehen hier
// und werden unten gegen den Quelltext geprüft.
const ORTE: string[] = ["nachschlagen", "modelle", "rallye"];
const quelle = readFileSync(join(process.cwd(), "src/components/pse/Periodensystem.tsx"), "utf8");
// Was die Sim wirklich meldet: Antworten und Rundenende laufen über useSimStand (rallyeEreignis), kein melden.geloest.
const EREIGNISSE: string[] = [];

describe("lexi.json: pse", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const o of ORTE) expect(quelle, o).toMatch(new RegExp(`"${o}"`));
    expect(quelle).toMatch(/type Modus = "nachschlagen" \| "modelle" \| "rallye";/);
    expect(quelle).toMatch(/useLexiOrt\(modus\)/);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
