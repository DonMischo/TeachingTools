// Wilson-Zyklus als Blockbild: Maße und Filmdrehbuch (ohne Grafikkarte prüfbar)
import { describe, expect, it } from "vitest";
import { hoch, naht, STUETZEN, tiefeBei } from "@/lib/wilson/drei/masse";
import { FILM, FILM_DAUER, filmBei } from "@/lib/wilson/drei/film";
import { ZYKLUS } from "@/lib/wilson/modell";

describe("Maße des Blocks", () => {
  it("Tiefe → Höhe im Raum und zurück", () => {
    for (const z of [-8, -1, 0, 4, 15, 90, 160, 410, 660]) expect(tiefeBei(hoch(z))).toBeCloseTo(z, 6);
    for (let i = 1; i < STUETZEN.length; i++) expect(hoch(STUETZEN[i][0])).toBeLessThan(hoch(STUETZEN[i - 1][0]));
  });
  it("die Bruchlinie beginnt an der Schnittfläche genau in der Mitte und bleibt weit im Block", () => {
    expect(naht(0)).toBeCloseTo(0, 6);
    for (let z = 0; z < 3300; z += 50) expect(Math.abs(naht(z))).toBeLessThan(800);
  });
});

describe("Film", () => {
  it("läuft vorwärts durch den ganzen Zyklus", () => {
    let t = -1;
    for (let s = 0; s < FILM_DAUER; s += 0.25) { const f = filmBei(s); expect(f.t).toBeGreaterThanOrEqual(t); t = f.t; }
    expect(filmBei(0).t).toBe(0);
    expect(t).toBeGreaterThan(ZYKLUS * 0.95);
    expect(t).toBeLessThanOrEqual(ZYKLUS);
  });
  it("beginnt nach dem Ende von vorn", () => {
    expect(filmBei(FILM_DAUER + 3)).toEqual(filmBei(3));
  });
  it("lässt genug Zeit zum Lesen (höchstens 15 Zeichen je Sekunde)", () => {
    for (const a of FILM) expect(a.text.length / a.dauer, a.text).toBeLessThan(15);
  });
});
