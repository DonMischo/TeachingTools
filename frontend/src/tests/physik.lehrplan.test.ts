/**
 * Lehrplan ↔ Labor: jede Karte des Thüringer Lehrplans Physik 2026 (RS und GY),
 * außer Astronomie, gehört zu einem Kapitel — und jedes Kapitel zu einem Lernbereich.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BAUPLAENE } from "@/lib/physik/kern/bauplan";
import { KAPITEL, istGeplant, kapitelFuerKarte, teilName } from "@/lib/physik/lehrplan";

interface Karte { id: string; block: string; klasse: number; bereich: string; lernbereich: string; titel: string }
const datei = JSON.parse(readFileSync(join(process.cwd(), "public/curriculum/physik_thueringen.json"), "utf8")) as {
  lehrplaene: { id: string; karten: Karte[] }[];
};
const karten = datei.lehrplaene
  .flatMap(l => l.karten.map(k => ({ ...k, plan: l.id })))
  .filter(k => k.bereich !== "Astronomie");

describe("Lehrplan ↔ Labor", () => {
  it("liest beide Lehrpläne (RS und GY)", () => {
    expect(datei.lehrplaene.map(l => l.id).sort()).toEqual(["gy2026", "rs2026"]);
    expect(karten.length).toBeGreaterThan(200);
  });

  it("jede Karte außer Astronomie gehört zu einem Kapitel", () => {
    const lose = karten.filter(k => !kapitelFuerKarte(k)).map(k => `${k.id} (${k.bereich} / ${k.lernbereich})`);
    expect(lose).toEqual([]);
  });

  it("jedes Kapitel mit Lernbereich trifft Karten, und der Block stimmt", () => {
    for (const k of KAPITEL.filter(k => k.lernbereich)) {
      const treffer = karten.filter(c => c.lernbereich === k.lernbereich);
      expect(treffer.length, k.id).toBeGreaterThan(0);
      for (const c of treffer) {
        const soll = c.plan === "rs2026" ? (k.blockRS ?? k.block) : k.block;
        expect(c.block, `${k.id}: ${c.id}`).toBe(soll);
      }
    }
  });

  it("Kapitel-Kennungen sind eindeutig, 5/6 sind Platzhalter ohne Lernbereich", () => {
    const ids = KAPITEL.map(k => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const k of KAPITEL.filter(k => k.block === "5/6")) expect(k.lernbereich).toBeUndefined();
  });

  it("jeder vorhandene Bauplan existiert; vorgemerkte tragen ein ~", () => {
    const echt = new Set(BAUPLAENE.map(b => b.id));
    for (const k of KAPITEL) {
      if (istGeplant(k.bauplan)) continue;
      expect(echt.has(teilName(k.bauplan)), `${k.id}: Bauplan ${k.bauplan}`).toBe(true);
    }
  });

  it("»da« heißt: keine vorgemerkten Teile und kein vorgemerkter Bauplan", () => {
    for (const k of KAPITEL.filter(k => k.stand === "da")) {
      expect(k.bauteile.filter(istGeplant), k.id).toEqual([]);
      expect(istGeplant(k.bauplan), k.id).toBe(false);
    }
  });
});
