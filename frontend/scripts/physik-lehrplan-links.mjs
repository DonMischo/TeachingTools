// Schreibt den Link »Physiklabor« an jede Lehrplan-Karte (Physik), die zu einem Kapitel
// aus src/lib/physik/lehrplan.ts gehört. Idempotent. Astronomie bleibt ohne Link.
// Aufruf: node scripts/physik-lehrplan-links.mjs   (Node ≥ 22 liest die .ts-Datei direkt)
import { readFileSync, writeFileSync } from "node:fs";
import { KAPITEL } from "../src/lib/physik/lehrplan.ts";

// Karten, für die das Labor nichts Eigenes hat: optische Industrie, Bildkonstruktion, Kamera und Auge
const OHNE = new Set(["rs2026-78-opt-08", "rs2026-78-opt-12", "rs2026-78-opt-13", "gy2026-78-opt-09", "gy2026-78-opt-13", "gy2026-78-opt-14"]);

const datei = new URL("../public/curriculum/physik_thueringen.json", import.meta.url);
const roh = readFileSync(datei, "utf8");
const eol = roh.includes("\r\n") ? "\r\n" : "\n";
const j = JSON.parse(roh);
let geschrieben = 0, ohne = 0;
for (const plan of j.lehrplaene) {
  for (const k of plan.karten) {
    const kap = KAPITEL.find(x => x.lernbereich === k.lernbereich);
    if (!kap) { if (k.bereich !== "Astronomie") ohne++; continue; }
    if (OHNE.has(k.id)) {
      const rest = (k.links ?? []).filter(l => l.ref_id !== "physik");
      if (rest.length) k.links = rest; else delete k.links;
      continue;
    }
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
