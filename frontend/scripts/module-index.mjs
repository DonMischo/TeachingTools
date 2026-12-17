/**
 * Schreibt aus src/module/<slug>/modul.json drei Dateien, die ein Bündler
 * lesen kann (zur Laufzeit lässt sich kein Ordner durchsuchen):
 *
 *   src/module/daten.gen.ts   nur die Manifeste (Karten, Fächer, Pfade)
 *   src/module/index.gen.ts   je Modul die Ladefunktion für Komponente und Ansicht
 *   src/module/standalone.gen.ts  die Komponenten der Offline-Datei ("standalone": true)
 *   src/module/lexi.gen.ts    je Modul mit lexi.json (Lexis Rundgänge) die Ladefunktion
 *
 * Alle sind eingecheckt; src/tests/module.index.test.ts fällt, wenn sie alt sind.
 * Läuft vor `next dev`/`next build`/`build:standalone`, von Hand: node scripts/module-index.mjs
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));
export const ORDNER = resolve(hier, "..", "src", "module");

const KOPF = "// Erzeugt von scripts/module-index.mjs — nicht von Hand ändern.\n";

export function manifeste(ordner = ORDNER) {
  return readdirSync(ordner, { withFileTypes: true })
    .filter(e => e.isDirectory() && existsSync(join(ordner, e.name, "modul.json")))
    .map(e => e.name)
    .sort()
    .map(name => JSON.parse(readFileSync(join(ordner, name, "modul.json"), "utf8")));
}

const s = JSON.stringify;

export function erzeuge(ordner = ORDNER) {
  const module = manifeste(ordner);

  const daten = KOPF
    + 'import type { Modul } from "./typen";\n'
    + module.map((m, i) => `import m${i} from ${s(`./${m.slug}/modul.json`)};\n`).join("")
    + "\nexport const MANIFESTE = [\n"
    + module.map((_, i) => `  m${i},\n`).join("")
    + "] as unknown as Modul[];\n";

  const laden = (feld) => module
    .filter(m => feld(m))
    .map(m => `  ${s(m.slug)}: () => import(${s(feld(m))}),\n`)
    .join("");

  const ansichten = module
    .filter(m => m.ansicht)
    .map(m => {
      const [pfad, name] = m.ansicht.split("#");
      return `  ${s(m.slug)}: () => import(${s(pfad)}).then(m => m.${name}()),\n`;
    })
    .join("");

  const index = KOPF
    + 'import type { ComponentType } from "react";\n'
    + 'import type { SitzungAnsicht } from "@/lib/sitzung/typen";\n\n'
    + "// eslint-disable-next-line @typescript-eslint/no-explicit-any\n"
    + "export type Lade = () => Promise<{ default: ComponentType<any> }>;\n\n"
    + "export const LADEN: Record<string, Lade> = {\n" + laden(m => m.komponente) + "};\n\n"
    + "/** Nur wo die Station eine andere Komponente öffnet als die Seite. */\n"
    + "export const STATION_LADEN: Record<string, Lade> = {\n" + laden(m => m.station?.komponente) + "};\n\n"
    + "export const ANSICHT_LADEN: Record<string, () => Promise<SitzungAnsicht>> = {\n" + ansichten + "};\n";

  const offline = module.filter(m => m.standalone);
  const standalone = KOPF
    + 'import type { ComponentType } from "react";\n'
    + offline.map((m, i) => `import k${i} from ${s(m.komponente)};\n`).join("")
    + "\n// eslint-disable-next-line @typescript-eslint/no-explicit-any\n"
    + "export const STANDALONE_KOMPONENTEN: Record<string, ComponentType<any>> = {\n"
    + offline.map((m, i) => `  ${s(m.slug)}: k${i},\n`).join("")
    + "};\n";

  const lexi = module.filter(m => existsSync(join(ordner, m.slug, "lexi.json")));
  const lexiDatei = KOPF
    + "/** Lexis Rundgänge je Sim (lexi.json), erst beim Öffnen von Lexi geladen. */\n"
    + "export const LEXI_LADEN: Record<string, () => Promise<{ default: unknown }>> = {\n"
    + lexi.map(m => `  ${s(m.slug)}: () => import(${s(`./${m.slug}/lexi.json`)}),\n`).join("")
    + "};\n";

  return { "daten.gen.ts": daten, "index.gen.ts": index, "standalone.gen.ts": standalone, "lexi.gen.ts": lexiDatei };
}

export function schreibe(ordner = ORDNER) {
  const geschrieben = [];
  for (const [datei, inhalt] of Object.entries(erzeuge(ordner))) {
    const ziel = join(ordner, datei);
    // Nur bei Änderung schreiben: sonst baut server-wrapper.js bei jedem Start neu.
    if (existsSync(ziel) && readFileSync(ziel, "utf8").replace(/\r\n/g, "\n") === inhalt) continue;
    writeFileSync(ziel, inhalt, "utf8");
    geschrieben.push(datei);
  }
  return geschrieben;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const g = schreibe();
  console.log(g.length ? `Module: ${g.join(", ")} neu geschrieben.` : "Module: Index ist aktuell.");
}
