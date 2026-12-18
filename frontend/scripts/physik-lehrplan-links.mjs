// Schreibt den Link »Physiklabor« an jede Lehrplan-Karte (Physik), die zu einem Kapitel
// aus src/lib/physik/lehrplan.ts gehört. Idempotent. Astronomie bleibt ohne Link.
// Aufruf: node scripts/physik-lehrplan-links.mjs   (Node ≥ 22 liest die .ts-Datei direkt)
import { readFileSync, writeFileSync } from "node:fs";
import { KAPITEL } from "../src/lib/physik/lehrplan.ts";

const datei = new URL("../public/curriculum/physik_thueringen.json", import.meta.url);
const roh = readFileSync(datei, "utf8");
const eol = roh.includes("\r\n") ? "\r\n" : "\n";
const j = JSON.parse(roh);
let geschrieben = 0, ohne = 0;
for (const plan of j.lehrplaene) {
  for (const k of plan.karten) {
    const kap = KAPITEL.find(x => x.lernbereich === k.lernbereich);
    if (!kap) { if (k.bereich !== "Astronomie") ohne++; continue; }
    const link = { type: "simulation", ref_id: "physik", url: null, label: `${kap.icon} Physiklabor · ${kap.titel}` };
    const andere = (k.links ?? []).filter(l => !(l.type === "simulation" && l.ref_id === "physik"));
    k.links = [...andere, link];
    geschrieben++;
  }
}
// Die Datei ist ein-zeilig (kompakt) gespeichert; so bleibt der Diff klein.
const indent = /^\{\r?\n( +)"/.exec(roh)?.[1].length;
const text = indent ? JSON.stringify(j, null, indent).replace(/\n/g, eol) : JSON.stringify(j);
writeFileSync(datei, text + (roh.endsWith("\n") ? eol : ""));
console.log(`${geschrieben} Karten verlinkt, ${ohne} ohne Kapitel (ohne Astronomie).`);
