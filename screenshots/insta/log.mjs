/**
 * Beitrags-Log (insta/log.json): was gibt es als Entwurf, was ist gepostet, welches Werkzeug fehlt noch.
 * Usage: node insta/log.mjs                              Übersicht
 *        node insta/log.mjs gepostet <slug> [JJJJ-MM-TT]  nach dem Posten von Hand eintragen
 */
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const DATEI = path.join(HIER, "log.json");
export const liesLog = () => (existsSync(DATEI) ? JSON.parse(readFileSync(DATEI, "utf8")) : []);
export const schreibLog = log => writeFileSync(DATEI, JSON.stringify(log, null, 2) + "\n");
export const heute = () => new Date().toLocaleDateString("sv-SE");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [befehl, slug, tag = heute()] = process.argv.slice(2);
  const log = liesLog();
  if (befehl === "gepostet") {
    const e = log.find(x => x.slug === slug);
    if (!e) throw new Error(`Kein Entwurf »${slug}« im Log`);
    if (!/^\d{4}-\d\d-\d\d$/.test(tag)) throw new Error("Datum als JJJJ-MM-TT");
    Object.assign(e, { status: "gepostet", gepostet: tag });
    schreibLog(log);
    console.log(`»${e.titel}« als gepostet eingetragen (${tag})`);
  } else if (befehl) {
    throw new Error(`Unbekannter Befehl »${befehl}«`);
  } else {
    for (const s of ["entwurf", "gepostet"]) console.log(`${s}: ${log.filter(e => e.status === s).map(e => `${e.slug} (${e[s]})`).join(", ") || "–"}`);
    const fertig = new Set(log.map(e => e.werkzeug));
    let bereich = "";
    const offen = {};
    for (const z of readFileSync(path.join(HIER, "..", "..", "features.yml"), "utf8").split(/\r?\n/)) {
      const b = z.match(/^(\w+):/), id = z.match(/^ {2}- id: (\S+)/);
      if (b) bereich = b[1];
      if (id && !fertig.has(id[1])) (offen[bereich] ??= []).push(id[1]);
    }
    for (const [b, ids] of Object.entries(offen)) console.log(`offen, ${b}: ${ids.join(", ")}`);
  }
}
