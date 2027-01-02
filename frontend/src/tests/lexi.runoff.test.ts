// Lexis Rundgänge für Runoff: gültig, und jedes Ereignis kann das Spiel wirklich melden.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { ereignisName, pruefeLexi } from "@/lib/lexi/rundgang";
import { FARBEN, KAPITEL, lies, neues, TATEN, ZETTEL } from "@/lib/runoff/fortschritt";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/runoff/lexi.json"), "utf8")));

describe("lexi.json: runoff", () => {
  it("ohne Fehler, auf jedem Blatt zu haben", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.map(r => [r.id, r.ort])).toEqual([["ueberblick", undefined], ["planen", undefined], ["brief", undefined]]);
  });
  it("wartet nur auf Ereignisse, die das Spiel meldet", () => {
    const alles = { kapitel: Object.keys(KAPITEL), farben: Object.keys(FARBEN), taten: Object.keys(TATEN), zettel: ZETTEL };
    const moeglich = new Set(neues(lies(null), alles).map(e => ereignisName(e.art, e.id)));
    const bei = datei.rundgaenge.flatMap(r => r.schritte).flatMap(s => s.bei ?? []);
    expect(bei).toHaveLength(3);
    expect(bei.filter(b => !moeglich.has(b))).toEqual([]);
  });
});
