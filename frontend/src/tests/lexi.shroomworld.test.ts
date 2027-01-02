// Lexis Rundgänge für ShroomWorld: gültig, und jedes Ereignis kann das Spiel wirklich melden.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { ERFOLGE } from "@/lib/shroomworld/fortschritt";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/shroomworld/lexi.json"), "utf8")));
/** Kennungen aus dem Pilzführer des Spiels (src/sim/field_guide.gd), soweit Lexi sie braucht */
const SEITEN = ["white_rot", "fruiting", "mycorrhiza"];

describe("lexi.json: shroomworld", () => {
  it("ohne Fehler, auf jedem Blatt zu haben", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.map(r => [r.id, r.ort])).toEqual([["ueberblick", undefined], ["holz", undefined], ["tausch", undefined]]);
  });
  it("wartet nur auf Ereignisse, die das Spiel meldet", () => {
    const moeglich = new Set([...SEITEN.map(s => `erkundet:${s}`), ...Object.keys(ERFOLGE).map(e => `geloest:${e}`)]);
    const bei = datei.rundgaenge.flatMap(r => r.schritte).flatMap(s => s.bei ?? []);
    expect(bei.length).toBe(4);
    expect(bei.filter(b => !moeglich.has(b))).toEqual([]);
  });
});
