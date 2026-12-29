// Lexis Rundgänge für zellteilung: Jeder Ort ist ein Blatt, jedes Ereignis meldet die Sim wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { BLAETTER } from "@/components/zellteilung/Zellteilung";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { AUFGABEN } from "@/lib/zellteilung/sitzung";

const lies = (datei: string) => JSON.parse(readFileSync(join(process.cwd(), "src/module/zellteilung", datei), "utf8"));
const { datei, fehler } = pruefeLexi(lies("lexi.json"));
const EREIGNISSE: string[] = [...AUFGABEN.map(a => `geloest:${a.id}`), ...["geschwister", "gelege", "vonhand"].map(z => `erkundet:${z}`), "geaendert:paare", "geaendert:tausch", "geaendert:tauschstelle"];

describe("lexi.json: zellteilung", () => {
  it("ohne Fehler, ein Überblick und je Blatt ein Rundgang; Ereignisse stimmen", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => !r.ort).map(r => r.id)).toEqual(["ueberblick"]);
    expect(datei.rundgaenge.flatMap(r => r.ort ?? [])).toEqual(BLAETTER.map(b => b.id));
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });
  it("die Station kennt genau die Blätter", () => {
    expect(lies("modul.json").station.config["reiter?"].split("|")).toEqual(BLAETTER.map(b => b.id));
  });
});
