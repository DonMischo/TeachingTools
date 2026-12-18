/**
 * Die erste Kette läuft von der Kugel bis zur Glocke — ohne dass jemand eingreift.
 * Jede Station ist ein Ereignis, und sie folgen in der Reihenfolge der Ursachen.
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter, type LaborEreignis } from "@/lib/physik/kern/ereignis";
import type { Aufbau } from "@/lib/physik/kern/modell";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

function laufe(aufbau: Aufbau, sekunden: number) {
  const welt = new Welt(aufbau);
  const beo = new Beobachter(aufbau);
  const ereignisse: LaborEreignis[] = [];
  for (let i = 0; i < sekunden / TAKT; i++) {
    welt.schritt();
    ereignisse.push(...beo.beobachte(welt));
  }
  return { welt, ereignisse };
}

const kette = () => bauplan("kettenreaktion")!.aufbau;
const id = (a: Aufbau, art: string) => a.teile.find(t => t.art === art)!.id;

describe("Kettenreaktion", () => {
  it("läuft von der Kugel bis zur Glocke, in der Reihenfolge der Ursachen", () => {
    const a = kette();
    const { ereignisse } = laufe(a, 8);
    const erste = (pr: (e: LaborEreignis) => boolean) => ereignisse.find(pr);
    const stationen = [
      erste(e => e.art === "stoss" && e.von === id(a, "kugel") && e.nach === id(a, "brett")),
      erste(e => e.art === "kontakt" && e.von === id(a, "schalter")),
      erste(e => e.art === "strom" && e.von === id(a, "strahler")),
      erste(e => e.art === "licht" && e.von === id(a, "bimetall")),
      erste(e => e.art === "waerme" && e.von === id(a, "bimetall")),
      erste(e => e.art === "kontakt" && e.von === id(a, "bimetall")),
      erste(e => e.art === "stoss" && [e.von, e.nach].includes(id(a, "glocke"))),
      erste(e => e.art === "schwingung" && e.von === id(a, "glocke")),
    ];
    expect(stationen.every(Boolean)).toBe(true);
    const zeiten = stationen.map(e => e!.t);
    for (let i = 1; i < zeiten.length; i++) expect(zeiten[i]).toBeGreaterThanOrEqual(zeiten[i - 1]);
    // Die Kugel fällt in gut einer Drittelsekunde, die Wärme braucht Sekunden.
    expect(zeiten[0]).toBeLessThan(0.6);
    expect(zeiten[5]).toBeGreaterThan(1);
  });

  it("rechnet die Glocke vor: λ = c / f", () => {
    const a = kette();
    const { ereignisse } = laufe(a, 6);
    const klang = ereignisse.find(e => e.art === "schwingung")!;
    expect(klang.titel).toBe("Glocke klingt");
    expect(klang.werte.find(w => w.name === "Wellenlänge in Luft")!.wert).toBeCloseTo(343 / 880, 4);
    expect(klang.rechnung.formel).toBe("λ = c / f");
  });

  it("bleibt still, wenn die Kugel fehlt", () => {
    const a = kette();
    const ohne: Aufbau = { ...a, teile: a.teile.filter(t => t.art !== "kugel") };
    const { ereignisse } = laufe(ohne, 6);
    expect(ereignisse.filter(e => e.art !== "stoss")).toEqual([]);
  });

  it("buchte alle Energie: Quelle = Verbrauch + Innenverlust, Licht ≤ Verbrauch", () => {
    const { welt } = laufe(kette(), 6);
    const e = welt.energie();
    expect(e.quelle).toBeGreaterThan(100);
    expect(e.quelle).toBeCloseTo(e.verbraucht + e.innen, 1);
    expect(e.licht).toBeLessThanOrEqual(e.verbraucht + 1e-6);
    expect(e.aufgenommen).toBeLessThanOrEqual(e.licht + 1e-6);
    // Alles, was als Wärme anfällt, stammt aus Strom oder aufgenommenem Licht.
    expect(e.waerme).toBeLessThanOrEqual(e.quelle + 1e-6);
  });

  it("schließt nur den Taster, den etwas berührt", () => {
    const a = kette();
    const { welt } = laufe(a, 0.2);
    expect(welt.teilWert(id(a, "schalter"), "geschlossen")).toBe(0);
  });
});
