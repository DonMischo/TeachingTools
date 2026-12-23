/**
 * Lehrplan-Karten verlinken auf Simulationen: Jede verlinkte Sim muss es geben —
 * sonst endet der Klick auf der Curriculum-Seite in einer Fehlermeldung.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type Link = { type: string; ref_id: string | null };
type Karte = { id: string; links?: Link[] };
const ordner = join(process.cwd(), "public/curriculum");
const module = join(process.cwd(), "src/module");
const sims = new Set(
  readdirSync(module)
    .map(s => join(module, s, "modul.json"))
    .filter(existsSync)
    .map(p => JSON.parse(readFileSync(p, "utf8")) as { slug: string; bereich: string })
    .filter(m => m.bereich === "simulationen")
    .map(m => m.slug),
);

describe("Lehrplan-Links", () => {
  it.each(readdirSync(ordner).filter(d => d.endsWith(".json")))("%s: jede verlinkte Simulation existiert", datei => {
    const j = JSON.parse(readFileSync(join(ordner, datei), "utf8")) as { lehrplaene: { karten: Karte[] }[] };
    const links = j.lehrplaene.flatMap(l => l.karten).flatMap(k => (k.links ?? []).filter(l => l.type === "simulation").map(l => ({ id: k.id, sim: l.ref_id })));
    expect(links.length).toBeGreaterThan(50);
    expect(links.filter(l => !l.sim || !sims.has(l.sim))).toEqual([]);
  });
});
