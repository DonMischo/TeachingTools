/**
 * Legt eine neue Simulation an — ein Ordner, ein Manifest, kein zentraler Eintrag:
 *
 *   npm run neu-sim <slug> -- --titel "Nachbarzahlen" [--icon 🔢] [--fach Mathematik,Informatik] [--farbe "#0ea5e9"]
 *
 * Schreibt modul.json, Komponente, lib/<slug>/sitzung.ts, einen Test und den Eintrag in
 * features.yml und erneuert den Modul-Index. Was damit entsteht, läuft sofort überall;
 * Texte und Inhalt ersetzt du danach. Aufbau: docs/sim-integration.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { schreibe } from "./module-index.mjs";

const hier = dirname(fileURLToPath(import.meta.url));
const frontend = resolve(hier, "..");
const wurzel = resolve(frontend, "..");

function abbruch(text) {
  console.error(text);
  process.exit(1);
}

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { titel: { type: "string" }, icon: { type: "string" }, fach: { type: "string" }, farbe: { type: "string" } },
});
const slug = positionals[0];
if (!slug || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug) || slug.length > 40) {
  abbruch('Aufruf: npm run neu-sim <slug> -- --titel "Titel"   (slug: Kleinbuchstaben, Ziffern, Bindestrich)');
}

const gross = slug.split("-").map(t => t[0].toUpperCase() + t.slice(1)).join("");
const klein = gross[0].toLowerCase() + gross.slice(1);
const titel = o.titel ?? gross;
const icon = o.icon ?? "🧪";
const faecher = (o.fach ?? "Mathematik").split(",").map(f => f.trim()).filter(Boolean);

const ziele = {
  manifest: join(frontend, "src", "module", slug, "modul.json"),
  komponente: join(frontend, "src", "components", slug, `${gross}.tsx`),
  sitzung: join(frontend, "src", "lib", slug, "sitzung.ts"),
  test: join(frontend, "src", "tests", `${slug}.test.tsx`),
};
const features = join(wurzel, "features.yml");

// Nichts überschreiben und keine vergebene Kennung nehmen.
const belegt = [...Object.values(ziele), dirname(ziele.komponente), dirname(ziele.sitzung),
  join(frontend, "src", "app", "simulationen", slug)].filter(p => existsSync(p));
if (belegt.length) abbruch(`»${slug}« gibt es schon: ${belegt.join(", ")}`);
const liste = readFileSync(features, "utf8");
if (new RegExp(`^\\s*- id: ${slug}\\r?$`, "m").test(liste)) abbruch(`»${slug}« steht schon in features.yml (andere Kennung wählen).`);
if (!/^simulationen:\r?$/m.test(liste)) abbruch("In features.yml fehlt der Abschnitt »simulationen:«.");

const manifest = {
  $schema: "../modul.schema.json",
  slug,
  titel,
  icon,
  bereich: "simulationen",
  pfad: `/simulationen/${slug}`,
  beschreibung: "Zahlen ausprobieren und üben: Welche Zahl kommt davor, welche danach?",
  farbe: o.farbe ?? "#0ea5e9",
  reihenfolge: 900,
  faecher,
  komponente: `@/components/${slug}/${gross}`,
  ansicht: `@/lib/${slug}/sitzung#${klein}Ansicht`,
  speicher: { maxKB: 16 },
  rechte: { use: { teacher: true, student: true } },
  station: { config: { "reiter?": "ausprobieren|ueben" }, objekt: "computer" },
  hilfe: {
    intro: "Jede Zahl hat einen Vorgänger und einen Nachfolger.",
    sections: [
      { label: "🔍 Ausprobieren", text: "Mit dem Regler eine Zahl wählen und ihre Nachbarn ansehen." },
      { label: "✏️ Üben", text: "Den Nachfolger eintippen und »Prüfen«. Wie viele du gelöst hast, merkt sich dein Konto — auch auf einem anderen Gerät." },
    ],
  },
};

function schreib(ziel, inhalt) {
  mkdirSync(dirname(ziel), { recursive: true });
  writeFileSync(ziel, inhalt, "utf8");
  console.log("neu:", ziel.slice(wurzel.length + 1).replaceAll("\\", "/"));
}

const ersetzt = vorlage => readFileSync(join(hier, "neu-sim", vorlage), "utf8")
  .replaceAll("__SLUG__", slug)
  .replaceAll("__GROSS__", gross)
  .replaceAll("__KLEIN__", klein)
  .replaceAll("__TITEL_TEXT__", JSON.stringify(`${icon} ${titel}`));

schreib(ziele.manifest, JSON.stringify(manifest, null, 2) + "\n");
schreib(ziele.komponente, ersetzt("komponente.tsx.vorlage"));
schreib(ziele.sitzung, ersetzt("sitzung.ts.vorlage"));
schreib(ziele.test, ersetzt("test.tsx.vorlage"));

const nl = liste.includes("\r\n") ? "\r\n" : "\n";
const eintrag = [
  "simulationen:",
  `  - id: ${slug}`,
  `    name: ${JSON.stringify(titel)}`,
  "    kann:",
  "      - Reiter »Ausprobieren« (Zahl mit Vorgänger und Nachfolger) und »Üben«, der Übungsstand wandert mit dem Konto",
].join(nl);
writeFileSync(features, liste.replace(/^simulationen:(?=\r?$)/m, () => eintrag), "utf8");
console.log("neu: features.yml → simulationen →", slug);

schreibe();
console.log(`
Fertig. Als Nächstes:
  1. npx vitest run src/tests/${slug} src/tests/module
  2. docker restart hauspokal-api hauspokal-frontend   (Manifeste werden beim Start gelesen, Frontend baut neu)
  3. Texte (modul.json, features.yml), README.md und den Inhalt der Komponente anpassen.`);
