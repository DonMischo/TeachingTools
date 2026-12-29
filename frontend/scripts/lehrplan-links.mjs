// Schreibt Links auf Simulationen an die Lehrplan-Karten (Mathematik 2026, MBI, Astronomie).
// Neue Sim? Zeile ergänzen und aufrufen: node scripts/lehrplan-links.mjs
// Idempotent; schon vorhandene Links bleiben. Physik außer Astronomie: physik-lehrplan-links.mjs.
import { readFileSync, writeFileSync } from "node:fs";

const ZIELE = {
  mathematik: {
    brueche: ["m2026-56-56-zahl-17", "m2026-56-56-zahl-18", "m2026-56-56-zahl-19", "m2026-56-56-zahl-21", "m2026-56-56-zahl-26"],
    zahlenbereiche: ["m2026-56-56-zahl-20", "m2026-78-zahl-01", "m2026-78-zahl-34", "m2026-78-zahl-35"],
    quadratisch: ["m2026-78-zahl-27", "m2026-78-zahl-28", "m2026-910-fkt-04"],
    lgs: ["m2026-910-zahl-03"],
    aehnlichkeit: ["m2026-56-56-gr-04", "m2026-910-geo-01", "m2026-910-geo-03", "m2026-910-geo-04", "m2026-910-geo-05", "m2026-910-geo-06"],
    strahlensaetze: ["m2026-910-geo-05", "m2026-910-geo-06"],
    koerper: ["m2026-910-geo-07"],
  },
  mbi: {
    suche: ["mbi2026-56-info-01", "mbi2026-56-info-02", "mbi2026-56-info-03", "mbi2026-56-info-04", "mbi2026-56-info-05", "mbi2026-56-info-06", "mbi2026-78-info-01"],
    markieren: ["mbi2026-56-info-07", "mbi2026-56-gest-02"],
    schreibwerkstatt: ["mbi2026-56-gest-03"],
    bildformate: ["mbi2026-56-gest-10"],
    pixel: ["mbi2026-56-gest-10"],
    stellenwert: ["mbi2026-56-gest-09"],
    klikk: ["mbi2026-910-ges-10"],
    tabelle: ["mbi2026-78-daten-02", "mbi2026-78-daten-06"],
    akte: ["mbi2026-78-daten-09", "mbi2026-78-daten-12", "mbi2026-78-daten-13", "mbi2026-78-daten-14", "mbi2026-78-daten-15-gy"],
  },
  physik: {
    sonnensystem: ["rs2026-78-astro-17", "rs2026-78-astro-18", "rs2026-910-astro-02", "gy2026-78-astro-17", "gy2026-78-astro-18", "gy2026-910-astro-02",
      "rs2026-78-astro-06", "rs2026-78-astro-07", "rs2026-78-astro-08", "rs2026-78-astro-09", "rs2026-78-astro-10", "rs2026-78-astro-11", "rs2026-78-astro-12", "rs2026-78-astro-13",
      "gy2026-78-astro-06", "gy2026-78-astro-07", "gy2026-78-astro-08", "gy2026-78-astro-09", "gy2026-78-astro-10", "gy2026-78-astro-11", "gy2026-78-astro-12", "gy2026-78-astro-13"],
    anatomie: ["rs2026-78-opt-10", "rs2026-78-opt-11", "rs2026-78-opt-12", "rs2026-78-opt-13", "rs2026-78-opt-14",
      "gy2026-78-opt-11", "gy2026-78-opt-12", "gy2026-78-opt-13", "gy2026-78-opt-14", "gy2026-78-opt-15"],
    atommodelle: ["rs2026-910-elek-05", "gy2026-78-elek-05"],
    sterne: ["04", "06", "08", "11", "12", "13", "16"].flatMap(n => [`rs2026-910-astro-${n}`, `gy2026-910-astro-${n}`]),
    klima: ["rs2026-910-wellen-15", "rs2026-910-wellen-16", "rs2026-910-wellen-17", "rs2026-910-wellen-18", "rs2026-910-wellen-19", "rs2026-910-wellen-20",
      "gy2026-910-astro-18", "gy2026-910-astro-19", "gy2026-910-astro-20", "gy2026-910-astro-21", "gy2026-910-astro-22", "gy2026-910-astro-23"],
  },
};

for (const [fach, sims] of Object.entries(ZIELE)) {
  const datei = new URL(`../public/curriculum/${fach}_thueringen.json`, import.meta.url);
  const roh = readFileSync(datei, "utf8");
  const j = JSON.parse(roh);
  if (JSON.stringify(j) !== roh) throw new Error(`${fach}: Datei ist nicht einzeilig gespeichert`);
  const karten = new Map(j.lehrplaene.flatMap(l => l.karten).map(k => [k.id, k]));
  let neu = 0;
  for (const [slug, ids] of Object.entries(sims)) {
    const m = JSON.parse(readFileSync(new URL(`../src/module/${slug}/modul.json`, import.meta.url), "utf8"));
    for (const id of ids) {
      const k = karten.get(id);
      if (!k) throw new Error(`${fach}: Karte ${id} fehlt`);
      if (k.links?.some(l => l.type === "simulation" && l.ref_id === slug)) continue;
      k.links = [...(k.links ?? []), { type: "simulation", ref_id: slug, url: null, label: `${m.icon} ${m.titel}` }];
      neu++;
    }
  }
  writeFileSync(datei, JSON.stringify(j));
  console.log(`${fach}: ${neu} Links ergänzt`);
}
