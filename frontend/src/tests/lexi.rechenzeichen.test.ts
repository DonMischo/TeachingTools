// Lexis Rundgänge für rechenzeichen: Orte und Ereignisse gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { ZEICHEN } from "@/components/rechenzeichen/Rechenzeichen";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/rechenzeichen/lexi.json"), "utf8")));
const ORTE: string[] = ZEICHEN.map(z => z.id);
// Rechenzeichen.tsx meldet erkundet(…, `zeichen-<id>`) mit zusammengesetztem Zähler, kein Schritt wartet darauf: leer
const EREIGNISSE: string[] = [];

describe("lexi.json: rechenzeichen", () => {
  it("ohne Fehler, mit Überblick; Orte und Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
    for (const r of datei.rundgaenge) {
      if (r.ort) expect(ORTE, r.id).toContain(r.ort);
      for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
    }
  });
});
