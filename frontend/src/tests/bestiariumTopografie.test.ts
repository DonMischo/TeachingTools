import { describe, expect, it } from "vitest";
import { gelaendeFuer, STUFEN_HOEHE } from "@/components/bestiarium/drei/szene";
import { EREIGNISSE } from "@/lib/bestiarium/ereignisse";
import { begehbar, DORFLEUTE, erreichbar, KARTEN_DER_REGIONEN, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";
import { STANDARD_SAAT, weltFuer } from "@/lib/bestiarium/weltbau";

// Höhenstufen, Klippen und Treppen (scripts/bestiarium/topografie.py, docs/bestiarium-topografie-iso.md). Pilot: der Wald.
const MIT_STUFEN = Object.entries(KARTEN_DER_REGIONEN).filter(([, k]) => k.stufen);
const stufe = (k: RegionKarte, x: number, y: number) => +k.stufen![Math.max(0, Math.min(k.hoehe - 1, y))][Math.max(0, Math.min(k.breite - 1, x))];
const kante = (k: RegionKarte, x: number, y: number) => {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (stufe(k, x + dx, y + dy) < stufe(k, x, y)) return true;
  return false;
};
const geradeDurch = (k: RegionKarte, x: number, y: number) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) => {
  const u: Punkt = [x + dx, y + dy], o: Punkt = [x - dx, y - dy];
  return stufe(k, ...u) === stufe(k, x, y) - 1 && stufe(k, ...o) === stufe(k, x, y)
    && begehbar(k, u) && begehbar(k, o) && !kante(k, ...u) && !kante(k, ...o);
});

describe("Topografie: Stufen, Klippen und Treppen", () => {
  it("hat der Wald Stufen, mindestens zwei Höhen und Treppen", () => {
    const k = KARTEN_DER_REGIONEN.forest;
    expect(k.stufen).toBeDefined();
    expect(new Set(k.stufen!.join("")).size).toBeGreaterThanOrEqual(2);
    expect(k.raster.join("")).toContain("/");
  });

  for (const [region, k] of MIT_STUFEN) describe(region, () => {
    it("hat Stufen in der Größe des Rasters, nie ein Sprung über mehr als eine Stufe", () => {
      expect(k.stufen!.length).toBe(k.hoehe);
      for (const z of k.stufen!) expect(z).toMatch(new RegExp(`^[0-3]{${k.breite}}$`));
      for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++)
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(stufe(k, x, y) - stufe(k, x + dx, y + dy), `${x},${y}`).toBeLessThanOrEqual(1);
    });

    it("sperrt jede Stufenkante, außer an Treppen, und jede Treppe führt geradeaus hinauf", () => {
      for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
        const z = k.raster[y][x];
        if (kante(k, x, y)) expect(z === "/" || !begehbar(k, [x, y]), `${x},${y} ${z}`).toBe(true);
        // »K« gab es vorher schon als Grundriss mancher Bauwerke (Gruft, Falltür): nur neue Klippen zählen
        else expect((z === "K" && k.raster_eben?.[y][x] !== "K") || z === "/", `${x},${y} ${z} ohne Kante`).toBe(false);
        if (z === "/") expect(geradeDurch(k, x, y), `Treppe ${x},${y}`).toBe(true);
      }
    });

    it("erreicht Leute, Ereignisorte, Türen und Ausgänge (auch mit Umland)", () => {
      const w = weltFuer(STANDARD_SAAT).orte[region], [dx, dy] = w.kern!, da = erreichbar(w);
      const ziele: Punkt[] = [...(DORFLEUTE[region] ?? []).map(l => l.p), ...EREIGNISSE.filter(e => e.ort === region && e.p).map(e => e.p!),
        ...(k.tueren ?? []).map(t => t.p), k.start, ...(k.stein ? [k.stein] : [])];
      for (const [x, y] of ziele) {
        expect(begehbar(k, [x, y]) && !kante(k, x, y), `${x},${y} eben und begehbar`).toBe(true);
        expect(da[(y + dy) * w.breite + x + dx], `${x},${y} erreichbar`).toBe(1);
      }
    });

    it("trägt die Stufen ins Umland (dort Stufe 0) und hebt das 3D-Gelände", () => {
      const w = weltFuer(STANDARD_SAAT).orte[region], [dx, dy] = w.kern!;
      expect(w.stufen!.length).toBe(w.hoehe);
      expect(w.stufen!.every(z => z.length === w.breite)).toBe(true);
      expect(w.stufen![0]).toMatch(/^0+$/);
      const h = gelaendeFuer(w, region, false);
      let hoch: Punkt | null = null;
      for (let y = 0; y < k.hoehe && !hoch; y++) for (let x = 0; x < k.breite; x++) if (stufe(k, x, y) >= 1 && !kante(k, x, y)) { hoch = [x, y]; break; }
      expect(h(hoch![0] + dx + 0.5, hoch![1] + dy + 0.5)).toBeCloseTo(STUFEN_HOEHE, 2);
      expect(h(1.5, 1.5)).toBe(0);
    });

    it("lässt begehbare Felder abseits der Kanten im 3D-Gelände eben auf ihrer Stufe", () => {
      const w = weltFuer(STANDARD_SAAT).orte[region], [dx, dy] = w.kern!;
      const h = gelaendeFuer(w, region, false);
      const schief: string[] = [];
      for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
        if (!begehbar(k, [x, y]) || kante(k, x, y)) continue;
        const soll = stufe(k, x, y) * STUFEN_HOEHE, ist = h(x + dx + 0.5, y + dy + 0.5);
        if (Math.abs(ist - soll) > 0.06) schief.push(`${x},${y}: ${ist.toFixed(2)} statt ${soll}`);
      }
      expect(schief).toEqual([]);
    });
  });
});
