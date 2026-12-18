// Lexis Rundgänge für physik: die Ereignisse, auf die Schritte warten, meldet das Labor wirklich.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";

const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/physik/lexi.json"), "utf8")));
const baukasten = readFileSync(join(process.cwd(), "src/components/physik/baukasten/Baukasten.tsx"), "utf8");

describe("lexi.json: physik", () => {
  it("ohne Fehler, mit Überblick", () => {
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.filter(r => r.id === "ueberblick" && !r.ort)).toHaveLength(1);
  });
  it("jedes »bei« wird im Baukasten gemeldet", () => {
    for (const r of datei.rundgaenge) {
      for (const s of r.schritte) {
        if (!s.bei) continue;
        const [art, kennung] = s.bei.split(":");
        expect(baukasten, `${r.id}/${s.id}`).toContain(`ereignisName("${art}", "${kennung}")`);
      }
    }
  });
  it("jeder Bauplan, den ein Schritt nennt, gibt es", async () => {
    const { BAUPLAENE } = await import("@/lib/physik/kern/bauplan");
    const namen = BAUPLAENE.map(b => b.name);
    for (const r of datei.rundgaenge) for (const s of r.schritte) {
      for (const m of `${s.text} ${s.achte ?? ""}`.matchAll(/Bauplan »([^«]+)«|»([^«]+)« und tippe/g)) {
        const n = m[1] ?? m[2];
        expect(namen, `${r.id}/${s.id}: ${n}`).toContain(n);
      }
    }
  });
});
