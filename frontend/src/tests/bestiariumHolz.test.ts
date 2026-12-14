import { describe, expect, it } from "vitest";
import { HOLZ_MS, holzDa, holzHolen, holzStellen } from "@/lib/bestiarium/gegenstaende";
import { leererStand } from "@/lib/bestiarium/stand";
import { weltFuer } from "@/lib/bestiarium/weltbau";

describe("Feuerholz wächst im Wald nach", () => {
  const welt = weltFuer();
  it("Karten mit Bäumen haben zwei bis fünf feste Stellen, jede neben einem Baum, Stumpf oder Stamm", () => {
    for (const ort of ["forest", "village", "castle", "dark_forest"]) {
      const k = welt.orte[ort], st = holzStellen(ort, k, []);
      expect(st.length, ort).toBeGreaterThanOrEqual(2);
      expect(st.length, ort).toBeLessThanOrEqual(5);
      expect(holzStellen(ort, k, [])).toEqual(st);   // fest je Karte
      for (const { p: [x, y] } of st) {
        let baum = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (k.raster[y + dy]?.[x + dx] === "T") baum = true;
        expect(baum || k.objekte.some(o => ["stumpf", "stamm"].includes(o.art) && Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 3), `${ort} ${x},${y}`).toBe(true);
      }
    }
  });
  it("in Innenräumen liegt kein Feuerholz", () => {
    const innen = Object.entries(welt.orte).find(([, k]) => k.innen)!;
    expect(holzStellen(innen[0], innen[1], [])).toEqual([]);
  });
  it("aufheben steckt Holz ein; erst nach HOLZ_MS liegt an der Stelle wieder welches", () => {
    let s = leererStand();
    expect(holzDa(s, "forest:holz0", 1000)).toBe(true);
    s = holzHolen(s, "forest:holz0", 1000);
    expect(s.tasche).toEqual(["holz"]);
    expect(holzDa(s, "forest:holz0", 1000 + HOLZ_MS - 1)).toBe(false);
    expect(holzHolen(s, "forest:holz0", 2000).tasche).toEqual(["holz"]);   // noch nichts nachgewachsen
    expect(holzDa(s, "forest:holz0", 1000 + HOLZ_MS)).toBe(true);
    expect(holzHolen(s, "forest:holz0", 1000 + HOLZ_MS).tasche).toEqual(["holz", "holz"]);
  });
});
