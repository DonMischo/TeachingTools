/**
 * Eine Sim soll sich herausnehmen lassen. Was mehrere brauchen, liegt in `components/bausteine` und
 * `lib/bausteine`; greift eine Sim doch in den Ordner einer anderen, steht das in ihrem Manifest
 * unter `braucht` (docs/sim-integration.md §9).
 */
// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type Manifest = { slug: string; komponente?: string; ansicht?: string; station?: { komponente?: string }; braucht?: string[] };

const src = path.resolve(__dirname, "..");
const dateien = readdirSync(src, { recursive: true, encoding: "utf8" })
  .map(f => f.replace(/\\/g, "/"))
  .filter(f => /\.tsx?$/.test(f) && !f.startsWith("tests/") && !f.endsWith(".gen.ts"));
const manifeste: Manifest[] = readdirSync(path.join(src, "module"), { withFileTypes: true })
  .filter(e => e.isDirectory())
  .map(e => JSON.parse(readFileSync(path.join(src, "module", e.name, "modul.json"), "utf8")));

const ordner = (f: string) => f.split("/").slice(0, 2).join("/");

/** Ordner → Sims, denen er gehört: `components|lib/<slug>` und wohin das Manifest zeigt. */
const heim = new Map<string, string[]>();
for (const m of manifeste) {
  const eigene = new Set([`components/${m.slug}`, `lib/${m.slug}`]);
  for (const pfad of [m.komponente, m.ansicht, m.station?.komponente]) {
    const treffer = pfad?.match(/^@\/((?:components|lib)\/[^/#]+)\//);
    if (treffer) eigene.add(treffer[1]);
  }
  for (const d of eigene) if (dateien.some(f => f.startsWith(`${d}/`))) heim.set(d, [...(heim.get(d) ?? []), m.slug]);
}

function importe(datei: string): string[] {
  const text = readFileSync(path.join(src, datei), "utf8");
  return [...text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)].flatMap(([, ziel]) =>
    ziel.startsWith("@/") ? [ziel.slice(2)] : ziel.startsWith(".") ? [path.posix.join(path.posix.dirname(datei), ziel)] : []);
}

describe("Bausteine und Abhängigkeiten", () => {
  it("Bausteine greifen in keine Sim", () => {
    const falsch = dateien
      .filter(f => f.split("/")[1] === "bausteine")
      .flatMap(f => importe(f).filter(z => heim.has(ordner(z))).map(z => `${f} → ${z}`));
    expect(falsch).toEqual([]);
  });

  it("jedes Manifest nennt unter »braucht« genau die Sims, aus deren Ordnern es importiert", () => {
    const gefunden = new Map<string, Set<string>>(manifeste.map(m => [m.slug, new Set<string>()]));
    for (const datei of dateien) {
      const eigene = heim.get(ordner(datei));
      if (!eigene) continue;
      for (const ziel of importe(datei)) {
        const fremde = heim.get(ordner(ziel));
        if (!fremde || eigene.some(s => fremde.includes(s))) continue;
        // Teilen sich mehrere den Zielordner, genügt der erste Name.
        for (const s of eigene) gefunden.get(s)!.add(fremde[0]);
      }
    }
    const soll = Object.fromEntries([...gefunden].filter(([, s]) => s.size).map(([slug, s]) => [slug, [...s].sort()]));
    const ist = Object.fromEntries(manifeste.filter(m => m.braucht?.length).map(m => [m.slug, [...m.braucht!].sort()]));
    expect(ist).toEqual(soll);
  });
});
