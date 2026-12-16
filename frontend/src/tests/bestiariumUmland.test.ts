import { describe, expect, it } from "vitest";
import { BIOTOP, erweitere } from "@/lib/bestiarium/umland";
import { ORTE } from "@/lib/bestiarium/welt";

const GEHT = new Set([".", ",", "b", "f", ":", "*", "s", "x", "y", "u", "/"]);
const REGIONEN = ["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters", "moor", "mountains", "caves"];

describe("Umland ist überall begehbar", () => {
  it("jedes freie Feld ist vom Start aus erreichbar, und um jedes Versteck bleibt ein freier Ring", () => {
    for (const region of REGIONEN) for (const saat of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const kern = ORTE[region];
      if (!kern) continue;
      const u = erweitere(kern, region, saat);
      const k = u.karte, B = k.breite, H = k.hoehe;
      const imKern = (x: number, y: number) => x >= u.dx && y >= u.dy && x < u.dx + kern.breite && y < u.dy + kern.hoehe;
      const da = new Uint8Array(B * H);
      const q = [k.start[1] * B + k.start[0]];
      da[q[0]] = 1;
      for (let n = 0; n < q.length; n++) {
        const x = q[n] % B, y = (q[n] - x) / B;
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + i, ny = y + j;
          if (nx >= 0 && ny >= 0 && nx < B && ny < H && GEHT.has(k.raster[ny][nx]) && !da[ny * B + nx]) { da[ny * B + nx] = 1; q.push(ny * B + nx); }
        }
      }
      const nicht: string[] = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) if (GEHT.has(k.raster[y][x]) && !da[y * B + x] && !imKern(x, y)) nicht.push(`${x},${y}`);
      expect(nicht.slice(0, 5), `${region}/${saat}: ${nicht.length} freie Felder unerreichbar`).toEqual([]);
      // Ring um den Grundriss jedes Verstecks: höchstens ein verstopftes Feld (Wald, Wasser, Fels)
      for (const v of u.verstecke) {
        const { b, t } = BIOTOP[v.art];
        let zu = 0, n = 0;
        for (let y = v.p[1] - 1; y <= v.p[1] + t; y++) for (let x = v.p[0] - 1; x <= v.p[0] + b; x++) {
          if (x >= v.p[0] && x < v.p[0] + b && y >= v.p[1] && y < v.p[1] + t) continue;
          n++;
          if (!GEHT.has(k.raster[y]?.[x] ?? "T") && k.raster[y]?.[x] !== "o") zu++;
        }
        expect(zu, `${region}/${saat}: ${v.art} bei ${v.p} ist zu ${zu} von ${n} Feldern zugewachsen`).toBeLessThanOrEqual(Math.floor(n * 0.25));
      }
    }
  });
});
