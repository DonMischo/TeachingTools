/**
 * Baut frontend/src/lib/musik/daten/*.json aus saat/ (Kennung, Ort, Verknüpfungen), texte/ (geprüfte Texte)
 * und medien.json (Nachweise für Bild und Ton). Bricht ab, wenn etwas fehlt oder ein Verweis ins Leere geht.
 *   node data/musik_kompendium/bauen.mjs
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url)), ziel = join(hier, "../../frontend/src/lib/musik");
const json = p => JSON.parse(readFileSync(p, "utf8"));
const zeilen = f => readFileSync(join(hier, "saat", `${f}.txt`), "utf8").split(/\r?\n/).filter(z => z && !/^[#@]/.test(z)).map(z => z.split("|"));
const liste = s => (s ? s.split(",").filter(Boolean) : []), zahl = s => (s ? Number(s) : null);
const texte = Object.assign({}, ...readdirSync(join(hier, "texte")).filter(f => f.endsWith(".json")).map(f => json(join(hier, "texte", f))));
const medien = existsSync(join(hier, "medien.json")) ? json(join(hier, "medien.json")) : {};

const instrumente = zeilen("instrumente").map(([id, name, klasse, spielart, regionen, ort, lat, lon]) =>
  ({ art: "instrument", id, name, klasse, spielart, regionen: liste(regionen), ort, lat: +lat, lon: +lon, ...texte[id], ...medien[id] }));
const stile = zeilen("stile").map(([id, name, regionen, ort, von, bis, , , instr]) =>
  ({ art: "stil", id, name, regionen: liste(regionen), ort, von: zahl(von), bis: zahl(bis), instrumente: liste(instr), ...texte[id], ...medien[id] }));
const epochen = zeilen("epochen").map(([id, name, region, von, bis, , instr, st]) =>
  ({ art: "epoche", id, name, regionen: [region], ort: "", von: +von, bis: zahl(bis), instrumente: liste(instr), stile: liste(st), ...texte[id], ...medien[id] }));

const begriffe = [...readFileSync(join(ziel, "begriffe.ts"), "utf8").matchAll(/^ {2}b\("([a-z-]+)"/gm)].map(m => m[1]);
const ids = [...instrumente, ...stile, ...epochen].map(e => e.id).concat(begriffe), bekannt = new Set(ids), fehler = [];
if (bekannt.size !== ids.length) fehler.push("doppelt: " + ids.filter((x, i) => ids.indexOf(x) !== i));
const muss = { instrument: ["jahr", "seit", "kurz", "was", "klang", "geschichte", "verwandt", "quellen"], stil: ["zeit", "kurz", "was", "merkmale", "hintergrund", "personen", "verwandt", "quellen"], epoche: ["zeit", "kurz", "was", "merkmale", "stationen", "woher", "quellen"] };
for (const e of [...instrumente, ...stile, ...epochen]) {
  for (const f of muss[e.art]) if (e[f] === undefined || e[f] === "") fehler.push(`${e.id}: ${f} fehlt`);
  const verweise = [...JSON.stringify(e).matchAll(/\[\[([^\]|]+)/g)].map(m => m[1]).concat(e.verwandt ?? [], e.instrumente ?? [], e.stile ?? []);
  for (const v of verweise) if (!bekannt.has(v)) fehler.push(`${e.id}: Verweis auf unbekannt »${v}«`); else if (v === e.id) fehler.push(`${e.id}: verweist auf sich selbst`);
}
if (fehler.length) { console.error(fehler.join("\n") + `\n${fehler.length} Fehler`); if (!process.argv.includes("--trotzdem")) process.exit(1); }
mkdirSync(join(ziel, "daten"), { recursive: true });
for (const [n, l] of Object.entries({ instrumente, stile, epochen })) writeFileSync(join(ziel, "daten", `${n}.json`), JSON.stringify(l, null, 1) + "\n");
console.log(`${instrumente.length} Instrumente, ${stile.length} Richtungen, ${epochen.length} Epochen, ${begriffe.length} Begriffe`);
