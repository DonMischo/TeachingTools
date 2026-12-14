import { describe, expect, it } from "vitest";
import { REGIONEN, SPIELBARE_REGIONEN } from "@/lib/bestiarium/daten";
import { gebietStufe } from "@/lib/bestiarium/stufen";
import { begehbar, DORFLEUTE, erreichbar, gebietVon, KARTEN_DER_REGIONEN, NACHBARN, STADT, steinZiele } from "@/lib/bestiarium/welt";
import { leererStand } from "@/lib/bestiarium/stand";

const K = KARTEN_DER_REGIONEN.caves;

describe("Höhlen und Minen", () => {
  it("ist eine eigene Region der dritten Stufe mit Stein, Hüterin und Wegen", () => {
    expect(REGIONEN.caves.name.de).toBe("Höhlen und Minen");
    expect(SPIELBARE_REGIONEN).toContain("caves");
    expect(gebietStufe("caves")).toBe(3);
    expect(K.stein).toBeDefined();
    expect(DORFLEUTE.caves.some(n => n.id === "hueter")).toBe(true);
    expect(NACHBARN.caves).toEqual(expect.arrayContaining(["graveyard", "dark_forest"]));
    expect(K.ausgaenge?.map(a => a.ziel)).toEqual(expect.arrayContaining(["graveyard", "dark_forest"]));
    const ziele = steinZiele(leererStand(), STADT).map(z => z.ort);
    expect(ziele).toContain("caves");
  });

  it("hat Grubengleise in den Minen, auf denen man gehen kann", () => {
    const gleise = K.gleise ?? [];
    expect(gleise.length).toBeGreaterThan(40);
    const da = erreichbar(K);
    for (const [x, y] of gleise) {
      expect(gebietVon(K, [x, y])).toBe("mines");
      // auf einer Lore kann man nicht stehen, sonst ist jedes Gleisfeld begehbar und vom Eingang aus erreichbar
      if (K.objekte.some(o => o.art === "lore" && o.x === x && o.y === y)) continue;
      expect(begehbar(K, [x, y])).toBe(true);
      expect(da[y * K.breite + x]).toBe(1);
    }
  });

  it("Loren stehen auf Gleisen, das Bergwerk versperrt keine Leute und nicht den Stein", () => {
    const gleis = new Set((K.gleise ?? []).map(([x, y]) => `${x},${y}`));
    const loren = K.objekte.filter(o => o.art === "lore");
    expect(loren.length).toBeGreaterThan(0);
    for (const l of loren) expect(gleis.has(`${l.x},${l.y}`)).toBe(true);
    for (const o of K.objekte.filter(o => ["lore", "grubenlampe", "erzhaufen"].includes(o.art))) {
      expect(begehbar(K, [o.x, o.y])).toBe(false);
      expect(DORFLEUTE.caves.some(n => n.p[0] === o.x && n.p[1] === o.y)).toBe(false);
      expect(o.x === K.stein![0] && o.y === K.stein![1]).toBe(false);
    }
    for (const n of DORFLEUTE.caves) expect(begehbar(K, n.p)).toBe(true);
  });
});
