/** Die Knochenliste der Sim »Anatomie«: Anzahl, eindeutige Namen, Pflichtfelder. */
import { describe, expect, it } from "vitest";
import { KNOCHEN } from "@/lib/anatomie/knochen";
import type { Region } from "@/lib/anatomie/typen";

const summe = (r: Region) => KNOCHEN.filter(k => k.region === r).reduce((s, k) => s + k.anzahl, 0);
const eindeutig = (werte: string[]) => expect(werte.filter((w, i) => werte.indexOf(w) !== i)).toEqual([]);

describe("Knochen", () => {
  it("zählt 206", () => {
    expect(KNOCHEN.reduce((s, k) => s + k.anzahl, 0)).toBe(206);
  });

  it.each([
    ["schaedel", 22], ["hals", 1], ["gehoerknoechelchen", 6], ["wirbelsaeule", 26], ["brustkorb", 25],
    ["schulter-arm", 10], ["hand", 54], ["becken-bein", 10], ["fuss", 52],
  ] as [Region, number][])("hat in der Region %s %i Knochen", (region, anzahl) => {
    expect(summe(region)).toBe(anzahl);
  });

  it("hat je Hand 27, je Fuß 26 und eine Wirbelsäule aus 24 Wirbeln, Kreuz- und Steißbein", () => {
    for (const [region, je] of [["hand", 27], ["fuss", 26]] as const) {
      const teile = KNOCHEN.filter(k => k.region === region);
      expect(teile).toHaveLength(je);
      expect(teile.every(k => k.anzahl === 2)).toBe(true);
    }
    const ids = KNOCHEN.filter(k => k.region === "wirbelsaeule").map(k => k.id);
    expect(ids.filter(i => i.startsWith("vertebra-"))).toHaveLength(24);
    expect(ids).toContain("os-sacrum");
    expect(ids).toContain("os-coccygis");
  });

  it("hat eindeutige Kennungen, Namen und Texte", () => {
    eindeutig(KNOCHEN.map(k => k.id));
    eindeutig(KNOCHEN.map(k => k.de));
    eindeutig(KNOCHEN.map(k => k.la));
    eindeutig(KNOCHEN.map(k => k.text));
    // Alltagsnamen dürfen weder einem deutschen Namen noch einem anderen Alltagsnamen gleichen
    eindeutig([...KNOCHEN.map(k => k.de), ...KNOCHEN.flatMap(k => (k.alltag ? [k.alltag] : []))]);
  });

  it("füllt jeden Eintrag vollständig aus", () => {
    for (const k of KNOCHEN) {
      expect(k.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(k.de, k.id).not.toBe("");
      expect(k.la, k.id).not.toBe("");
      expect(k.text.length, k.id).toBeGreaterThanOrEqual(25);
      expect(k.text.length, k.id).toBeLessThanOrEqual(240);
      expect(k.text.endsWith("."), k.id).toBe(true);
      expect(k.system).toBe("skelett");
      expect(k.ebene).toBe("knochen");
      expect([6, 8, 10]).toContain(k.klasse);
    }
  });
});
