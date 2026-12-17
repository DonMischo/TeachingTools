// Jede lexi.json einer Sim muss die Prüfung bestehen, ohne dass etwas weggeworfen wird.
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { pruefeLexi } from "@/lib/lexi/rundgang";
import { BLAETTER } from "@/components/bilder/DigitaleBilder";
import { featureAusPfad } from "@/lib/begleiterin";
import { MODUL } from "@/module/register";

const ORDNER = join(process.cwd(), "src", "module");
const slugs = readdirSync(ORDNER, { withFileTypes: true })
  .filter(e => e.isDirectory() && existsSync(join(ORDNER, e.name, "lexi.json")))
  .map(e => e.name);

/** Ereignisse, die eine Sim wirklich meldet; hier die von Digitale Bilder (siehe DigitaleBilder.tsx → melden). */
const BILDER_EREIGNISSE = new Set([
  "geloest:speicher", "geloest:decodieren", "geloest:codieren", "geloest:endungen", "geloest:irfan", "geloest:echt",
  "geloest:netpbm-P1", "geloest:netpbm-P2", "geloest:netpbm-P3",
  "erkundet:blatt", "erkundet:zoom", "erkundet:geheim", "erkundet:packen", "erkundet:funksprueche",
]);

describe("lexi.json der Sims", () => {
  it.each(slugs)("%s: Lexi findet die Rundgänge auch unter der Adresse der Seite", slug => {
    expect(featureAusPfad(MODUL[slug].pfad)).toBe(slug);
  });

  it("es gibt mindestens eine", () => { expect(slugs.length).toBeGreaterThan(0); });

  it.each(slugs)("%s: ohne Fehler, weder Tags noch fremde Felder", slug => {
    const roh = JSON.parse(readFileSync(join(ORDNER, slug, "lexi.json"), "utf8"));
    const { datei, fehler } = pruefeLexi(roh);
    expect(fehler).toEqual([]);
    expect(datei.rundgaenge.length).toBeGreaterThan(0);
    // Der Schluss wird gelesen, er schaltet nie von selbst weiter
    for (const r of datei.rundgaenge) expect(r.schritte[r.schritte.length - 1].bei, `${slug}/${r.id}`).toBeUndefined();
    // Nichts wurde stillschweigend verändert: dieselben Schritte wie in der Datei
    expect(datei.rundgaenge.map(r => r.schritte.length)).toEqual(roh.rundgaenge.map((r: { schritte: unknown[] }) => r.schritte.length));
  });
});

describe("lexi.json von Digitale Bilder", () => {
  const { datei } = pruefeLexi(JSON.parse(readFileSync(join(ORDNER, "bildformate", "lexi.json"), "utf8")));

  it("jeder Ort ist ein Blatt der Sim", () => {
    const blaetter = BLAETTER.map(b => b.id as string);
    for (const r of datei.rundgaenge) if (r.ort) expect(blaetter, r.id).toContain(r.ort);
  });

  it("jedes `bei` ist ein Ereignis, das die Sim meldet", () => {
    for (const r of datei.rundgaenge) for (const s of r.schritte) if (s.bei) expect(BILDER_EREIGNISSE, `${r.id}/${s.id}`).toContain(s.bei);
  });

  it("kein Rundgang endet auf einem Schritt, der von selbst weitergeht (es braucht einen Schluss)", () => {
    for (const r of datei.rundgaenge) expect(r.schritte[r.schritte.length - 1].bei, r.id).toBeUndefined();
  });

  it("mehrere Schritte gehen von selbst weiter, sonst bewirkt der Schalter nichts", () => {
    const mitBei = datei.rundgaenge.flatMap(r => r.schritte).filter(s => s.bei);
    expect(mitBei.length).toBeGreaterThanOrEqual(5);
  });
});
