// Lexis Rundgänge für akte: Jeder Ort ist ein Blatt, jedes Ereignis meldet die Sim wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { BLAETTER } from "@/components/akte/Akte";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { AUFGABEN } from "@/lib/akte/sitzung";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/akte/lexi.json"), "utf8")));
const EREIGNISSE: string[] = [
  ...AUFGABEN.map(a => `geloest:${a.id}`), "erkundet:frei",
];

describe("lexi.json: akte", () => {
  it("ohne Fehler, ein Überblick und je Blatt ein Rundgang; Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => !r.ort).map(r => r.id)).toEqual(["ueberblick"]);
    expect(datei.rundgaenge.flatMap(r => r.ort ?? [])).toEqual(BLAETTER.map(b => b.id));
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });
});
