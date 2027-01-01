// Lexis Rundgang für Tiefblau: gültig, und was er nennt, gibt es wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { AUFTRAEGE } from "@/lib/tiefblau/auftraege";
import modul from "@/module/tiefblau/modul.json";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/tiefblau/lexi.json"), "utf8")));

describe("lexi.json: tiefblau", () => {
  it("ohne Fehler, ein Überblick ohne Ort und ohne Ereignisse", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.map(r => [r.id, r.ort])).toEqual([["ueberblick", undefined]]);
    expect(datei.rundgaenge[0].schritte.every(s => !s.bei)).toBe(true);
    expect(AUFTRAEGE[0].titel).toBe("Dicke Luft");
  });
  it("die Station bietet genau die Aufträge an, die es gibt", () => {
    expect(modul.station.config["auftrag?"].split("|")).toEqual(AUFTRAEGE.map(a => a.id));
  });
});
