// @vitest-environment node
import { describe, expect, it } from "vitest";
import { neuerHaushalt, STANDARD } from "@/lib/mikroskop/modell";
import { F } from "@/lib/mikroskop/palette";
import { BREIT, HOCH, neuesBild } from "@/lib/mikroskop/raster";
import {
  fortschritt, fuelleTextur, kippwinkel, neueTextur, SCHNITT_SICHT, streifen, zeichneSchnitt, B_ANFANG, B_ENDE,
} from "@/lib/mikroskop/schnitt";
import { TEIL_NR } from "@/lib/mikroskop/teile";
import { neueWelt } from "@/lib/mikroskop/welt";
import { sichtBei } from "@/lib/mikroskop/zoom";

describe("Schnitt", () => {
  it("kippt gleichmäßig von 0 auf 90 Grad", () => {
    expect(kippwinkel(0)).toBe(0);
    expect(kippwinkel(1)).toBeCloseTo(Math.PI / 2, 10);
    for (let i = 1; i <= 100; i++) expect(kippwinkel(i / 100)).toBeGreaterThanOrEqual(kippwinkel((i - 1) / 100));
    expect([fortschritt(B_ANFANG), fortschritt(B_ENDE)]).toEqual([0, 1]);
  });

  it("zeigt erst die Fläche unter der Linie, am Ende nur die Schnittfläche", () => {
    const vorher = streifen(0), nachher = streifen(1);
    expect(vorher.flaeche[1] - vorher.flaeche[0]).toBe(0);
    expect(vorher.unterseite).toEqual([0, 2500]);
    expect(nachher.flaeche).toEqual([-65, 65]);
    expect(nachher.unterseite[1] - nachher.unterseite[0]).toBe(0);
  });

  it("geht bei 2,5 mm ohne Sprung in die Pixelwelt über", () => {
    const welt = neueWelt(), textur = neueTextur(), schnitt = neuesBild(), direkt = neuesBild();
    const z = { u: STANDARD, h: neuerHaushalt(), t: 0, gewaehlt: 0, ruhig: true };
    fuelleTextur(textur, welt, z);
    zeichneSchnitt(schnitt, SCHNITT_SICHT, textur, () => 0x448833, [-14000, 14000]);
    welt.zeichne(direkt, SCHNITT_SICHT, z);
    const anders = schnitt.farbe.reduce((n, c, i) => n + (c === direkt.farbe[i] ? 0 : 1), 0);
    expect(anders / direkt.farbe.length).toBeLessThanOrEqual(.03);
  });

  it("zeigt auf dem ganzen Weg genau eine Mittelrippe und unten keine zweite", () => {
    const welt = neueWelt(), textur = neueTextur(), bild = neuesBild();
    fuelleTextur(textur, welt, { u: STANDARD, h: neuerHaushalt(), t: 0, gewaehlt: 0, ruhig: true });
    for (let p = .02; p < .97; p += .05) {
      const b = B_ANFANG * Math.pow(B_ENDE / B_ANFANG, p), s = sichtBei(b);
      zeichneSchnitt(bild, { x: s.x * 1e6, y: s.y * 1e6, b: b * 1e6 }, textur, () => 0x448833, [-14425, 14117]);
      // zusammenhängende Spalten mit Mittelrippe: höchstens ein Block
      const spalten = Array.from({ length: BREIT }, (_, x) => {
        for (let y = 0; y < HOCH; y++) if (bild.teil[y * BREIT + x] === TEIL_NR.mr) return true;
        return false;
      });
      expect(spalten.filter((da, x) => da && !spalten[x - 1]).length, `p=${p.toFixed(2)}`).toBeLessThanOrEqual(1);
      // Orange gibt es nur im Siebteil der Rippe
      bild.farbe.forEach((c, i) => { if (c === F.zucker1 && !spalten[i % BREIT]) throw new Error(`Orange neben der Rippe bei p=${p.toFixed(2)}`); });
    }
  });
});
