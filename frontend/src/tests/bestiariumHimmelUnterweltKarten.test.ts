import { describe, expect, it } from "vitest";
import { himmelLand } from "@/components/bestiarium/umlandBild";
import { HIMMELSTORE } from "@/lib/bestiarium/himmel";
import { UNTERWELT_WESEN } from "@/lib/bestiarium/unterwelt";
import { begehbar, DORFLEUTE, erreichbar, KARTEN_DER_REGIONEN, plaetze, type Punkt, type RegionKarte } from "@/lib/bestiarium/welt";
import { STANDARD_SAAT, weltFuer } from "@/lib/bestiarium/weltbau";

const index = (k: RegionKarte, [x, y]: Punkt) => y * k.breite + x;

describe("Himmel: schwebende Wege über der Leere", () => {
  const k = KARTEN_DER_REGIONEN.sky;

  it("erreicht man vom Start aus alles Begehbare: Stein, Tor, Leute und den Ausgang", () => {
    const da = erreichbar(k);
    for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) if (begehbar(k, [x, y])) expect(da[index(k, [x, y])], `${x},${y}`).toBe(1);
    const tor = HIMMELSTORE.find(t => t.ort === "sky")!;
    const ziele: Punkt[] = [k.stein!, [tor.x + 1, tor.y + 1], ...DORFLEUTE.sky.map(l => l.p), ...(k.ausgaenge ?? []).map(a => a.p)];
    for (const p of ziele) expect(da[index(k, p)], p.join()).toBe(1);
  });

  it("ist zum großen Teil Luft, und beide Gebiete haben Platz für Wesen und Fundstücke", () => {
    const luft = k.raster.join("").split("").filter(z => z === "T").length;
    expect(luft / (k.breite * k.hoehe)).toBeGreaterThan(0.45);
    expect(plaetze(k, "clouds").length).toBeGreaterThan(100);
    expect(plaetze(k, "heavens").length).toBeGreaterThan(100);
  });

  it("zeigt im Umland nur Land, wo man hinkommt (oder Wolkenbüsche daneben), der Kern bleibt wie gemalt", () => {
    const w = weltFuer(STANDARD_SAAT).orte.sky, land = himmelLand(w), da = erreichbar(w);
    const [kx, ky, kb, kh] = w.kern!;
    for (let y = 0; y < w.hoehe; y++) for (let x = 0; x < w.breite; x++) {
      const i = y * w.breite + x, imKern = x >= kx && y >= ky && x < kx + kb && y < ky + kh;
      if (da[i]) expect(land[i], `${x},${y}`).toBe(1);   // nie über der Luft laufen
      if (imKern) expect(land[i], `${x},${y}`).toBe(w.raster[y][x] === "T" ? 0 : 1);
    }
  });
});

describe("Unterwelt: drei Reiche", () => {
  const k = KARTEN_DER_REGIONEN.underworld;

  it("liegen von West nach Ost: griechisch, Hel, Hölle; in Hel ist Wasser gefroren, in der Hölle Glut", () => {
    expect(k.hel_ab).toBeLessThan(k.glut_ab!);
    const spalten = (von: number, bis: number) => k.raster.some(z => z.slice(von, bis).includes("~"));
    expect(spalten(0, k.hel_ab!)).toBe(true);           // Styx
    expect(spalten(k.hel_ab!, k.glut_ab!)).toBe(true);  // Eis
    expect(spalten(k.glut_ab!, k.breite)).toBe(true);   // Glut
  });

  it("setzt die nordischen Wesen nach Hel und die Teufel in die Hölle", () => {
    expect(UNTERWELT_WESEN.garm).toBe("gericht");
    expect(UNTERWELT_WESEN.nidhoggr).toBe("gericht");
    expect(UNTERWELT_WESEN.cerberos).toBe("styx");
    for (const w of ["devil", "demon", "lilith"]) expect(UNTERWELT_WESEN[w]).toBe("abgrund");
  });

  it("lässt Leute, Stein und Rückweg erreichbar", () => {
    const da = erreichbar(k);
    for (const p of [k.stein!, ...DORFLEUTE.underworld.map(l => l.p), ...(k.tueren ?? []).map(t => t.p)]) expect(da[index(k, p)], p.join()).toBe(1);
  });
});
