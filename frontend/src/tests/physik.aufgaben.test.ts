/**
 * Aufgaben: jede ist mit ihrer Musterlösung lösbar (drei Sterne), und ein
 * leerer Tisch löst keine.
 */
import { describe, expect, it } from "vitest";
import { AUFGABEN, aufgabe, pruefe } from "@/lib/physik/aufgaben";
import { KAPITEL } from "@/lib/physik/lehrplan";
import { neuerAufbau } from "@/lib/physik/kern/modell";

describe("Aufgaben", () => {
  it("haben eindeutige Ids und gehören zu einem Kapitel des Lehrplans", () => {
    expect(new Set(AUFGABEN.map(a => a.id)).size).toBe(AUFGABEN.length);
    for (const a of AUFGABEN) expect(KAPITEL.some(k => k.id === a.kapitel), a.id).toBe(true);
  });

  for (const a of AUFGABEN) {
    it(`»${a.titel}« ist mit der Musterlösung zu lösen`, () => {
      const p = pruefe(a, a.loesung());
      const offen = p.punkte.filter(x => !x.ok).map(x => `${x.stufe}: ${x.text}`);
      expect(offen, `offen: ${offen.join(" | ")}`).toEqual([]);
      expect(p.sterne).toBe(3);
      expect(p.erreicht).not.toBeNull();
    });
    it(`»${a.titel}« bleibt auf dem leeren Tisch ungelöst`, () => {
      expect(pruefe(a, a.start()).sterne).toBe(0);
    });
  }

  it("vergibt Sterne stufenweise", () => {
    const a = aufgabe("licht-an")!;
    // Mit sechs Teilen: gelöst, aber nicht sparsam.
    const viel = a.loesung();
    const mehr = { ...viel, teile: [...viel.teile, ...viel.teile.map((t, i) => ({ ...t, id: `x${i}` }))] };
    // Die doppelten Teile liegen auf denselben Stellen — dem Stromkreis tut das nichts.
    expect(pruefe(a, mehr).sterne).toBeLessThan(3);
  });

  it("verletzte Regeln nehmen alle Sterne", () => {
    const a = aufgabe("strom-ohne-batterie")!;
    const mit = a.loesung();
    const bat = { ...mit, teile: [...mit.teile, { id: "b", art: "batterie" as const, pos: { x: 1, y: 1 }, winkel: 0, werte: {} }] };
    expect(pruefe(a, bat).sterne).toBe(0);
  });

  it("der Prüfer ändert den Aufbau nicht", () => {
    const a = aufgabe("licht-an")!;
    const aufbau = a.loesung();
    const vorher = JSON.stringify(aufbau);
    pruefe(a, aufbau);
    expect(JSON.stringify(aufbau)).toBe(vorher);
    expect(pruefe(a, neuerAufbau()).sterne).toBe(0);
  });
});
