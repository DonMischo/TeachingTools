// Lexis Rundgänge für sonnensystem: Orte gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/sonnensystem/Sonnensystem";
import { HIMMELSAUFGABEN } from "@/lib/sonnensystem/himmelsaufgaben";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/sonnensystem/lexi.json"), "utf8")));
const ORTE: string[] = BLAETTER.map(b => b.id);
// Gelöst meldet der Himmelsteil selbst, verstellte Regler meldet Lexi über data-lexi.
const EREIGNISSE: string[] = [
  ...HIMMELSAUFGABEN.map(a => `geloest:${a.id}`),
  ...["mond-bahn", "uhrzeit", "regie-knoten", "jahr-tag", "jahr-ort", "jahr-neigung"].map(k => `geaendert:${k}`),
];

describe("lexi.json: sonnensystem", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
