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

/** Dateien außerhalb einer Sim, die Sims einbinden dürfen. Wer eine Sim löscht, räumt auch hier auf. */
const WIRTE = [
  "app/", "lib/api.ts", "lib/erfolge/", "lib/karteikarten/",
  ...["begleiterin", "exitgame", "fragmente", "gebaeude", "szene", "timeline", "vorlagen"].map(n => `components/${n}/`),
];
/** Dateien einer Sim, denen man es am Namen nicht ansieht. */
const GEHOERT: Record<string, string> = { "lib/feuerwehr.ts": "quadratisch", "lib/herleitung.ts": "vierecke", "lib/kiosk.ts": "prozent" };

const camel = (s: string) => s.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
const namen = (slug: string) => [...new Set([slug, camel(slug), slug.replace(/-/g, "")])];

/** Ordner → Sims, denen er gehört: `components|lib/<slug>` und wohin das Manifest zeigt. */
const heim = new Map<string, string[]>();
for (const m of manifeste) {
  const eigene = new Set(namen(m.slug).flatMap(n => [`components/${n}`, `lib/${n}`]));
  for (const pfad of [m.komponente, m.ansicht, m.station?.komponente]) {
    const treffer = pfad?.match(/^@\/((?:components|lib)\/[^/#]+)\//);
    if (treffer) eigene.add(treffer[1]);
  }
  for (const d of eigene) if (dateien.some(f => f.startsWith(`${d}/`))) heim.set(d, [...(heim.get(d) ?? []), m.slug]);
}

/** Lose Dateien: `lib/<slug>.ts`, `lib/<slug>-….ts`, `lib/<slug>Xyz.ts`. Der längste Name gewinnt. */
const nachLaenge = manifeste.flatMap(m => namen(m.slug).map(n => [n, m.slug])).sort((a, b) => b[0].length - a[0].length);
function sims(datei: string): string[] | undefined {
  if (GEHOERT[datei]) return [GEHOERT[datei]];
  const imOrdner = heim.get(datei.split("/").slice(0, 2).join("/"));
  if (imOrdner) return imOrdner;
  const lose = datei.match(/^lib\/([^/]+?)(\.tsx?)?$/)?.[1];
  const treffer = lose && nachLaenge.find(([n]) => lose === n || (lose.startsWith(n) && /^[-A-Z]/.test(lose.slice(n.length))));
  return treffer ? [treffer[1]] : undefined;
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
      .flatMap(f => importe(f).filter(z => sims(z)).map(z => `${f} → ${z}`));
    expect(falsch).toEqual([]);
  });

  it("von außen greift nur ein bekannter Wirt in eine Sim", () => {
    const falsch = dateien
      .filter(f => !sims(f) && f.split("/")[1] !== "bausteine" && !WIRTE.some(w => f.startsWith(w)))
      .flatMap(f => importe(f).filter(z => sims(z)).map(z => `${f} → ${z}`));
    expect(falsch).toEqual([]);
  });

  it("jedes Manifest nennt unter »braucht« genau die Sims, aus deren Ordnern es importiert", () => {
    const gefunden = new Map<string, Set<string>>(manifeste.map(m => [m.slug, new Set<string>()]));
    for (const datei of dateien) {
      const eigene = sims(datei);
      if (!eigene) continue;
      for (const ziel of importe(datei)) {
        const fremde = sims(ziel);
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
