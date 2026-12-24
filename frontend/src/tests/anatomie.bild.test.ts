import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  beschrifte, entpacke, flecken, idBei, inLinse, maske, nummern, sichtbar, treffer, umriss,
} from "@/lib/anatomie/bild";
import rampen from "@/lib/anatomie/rampen.json";
import type { IdBild, PixelBild, TeilImBild } from "@/lib/anatomie/typen";

/** Bild aus Zeilen: ».« = nichts, »1« … »9« = Nummer. */
function bild(zeilen: string[], teile: TeilImBild[] = [{ teil: "a" }]): IdBild {
  const breite = zeilen[0].length;
  return { breite, hoehe: zeilen.length, ids: Uint16Array.from(zeilen.join(""), z => Number(z) || 0), teile };
}

describe("treffen", () => {
  const b = bild(["11....", "11....", "......"]);

  it("liest die Nummer und außerhalb 0", () => {
    expect(idBei(b, 1, 1)).toBe(1);
    expect(idBei(b, 6, 0)).toBe(0);
    expect(idBei(b, -1, 0)).toBe(0);
  });

  it("nimmt daneben das nächste Teil innerhalb der Toleranz", () => {
    expect(treffer(b, 3, 0, 2)).toBe(1);
    expect(treffer(b, 4, 0, 2)).toBe(0);
    expect(treffer(b, 3, 2, 2)).toBe(0); // Abstand √5 > 2
  });

  it("ein winziges Teil gewinnt gegen ein großes, aber nur auf 2 Punkte", () => {
    const zeilen = Array.from({ length: 10 }, () => "1".repeat(20).split(""));
    zeilen[5][10] = "2";
    const gross = bild(zeilen.map(z => z.join("")), [{ teil: "a" }, { teil: "b" }]);
    expect(treffer(gross, 12, 5, 6)).toBe(2);
    expect(treffer(gross, 13, 5, 6)).toBe(1);
    expect(treffer(gross, 12, 5, 1)).toBe(1);
  });
});

describe("flecken", () => {
  it("gibt Rahmen, Punktzahl und einen Anker im Teil (auch bei einem Ring)", () => {
    const b = bild(["11111", "1...1", "1...1", "1...1", "11111"]);
    const [f] = flecken(b);
    expect(f).toMatchObject({ nr: 1, punkte: 16, x0: 0, y0: 0, x1: 4, y1: 4 });
    expect(idBei(b, f.ankerX, f.ankerY)).toBe(1);
  });

  it("setzt den Anker dorthin, wo das Teil am dicksten ist", () => {
    const b = bild(["111....", "1111111", "111...."]);
    const [f] = flecken(b);
    expect([f.ankerX, f.ankerY]).toEqual([1, 1]);
  });
});

describe("hervorheben", () => {
  const b = bild(["....", ".12.", "...."], [{ teil: "a", seite: "links" }, { teil: "a", seite: "rechts" }]);

  it("findet die Nummern eines Teils, auf Wunsch nur eine Seite", () => {
    expect(nummern(b, "a")).toEqual([1, 2]);
    expect(nummern(b, "a", "rechts")).toEqual([2]);
    expect(nummern(b, "x")).toEqual([]);
  });

  it("Umriss liegt außen neben dem Teil, die Maske darauf", () => {
    const u = umriss(b, new Set([1])).map(p => `${p.x},${p.y}`).sort();
    expect(u).toEqual(["0,1", "1,0", "1,2", "2,1"]);
    expect([...maske(b, new Set([2]))]).toEqual([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  });
});

describe("Linse", () => {
  const linse = { x: 10, y: 10, r: 5 };
  it("ist ein Kreis, darin sieht man eine Schicht tiefer", () => {
    expect(inLinse(linse, 13, 14)).toBe(true);
    expect(inLinse(linse, 14, 14)).toBe(false);
    expect(sichtbar(2, 0, linse, 10, 10)).toBe(1);
    expect(sichtbar(2, 0, linse, 30, 10)).toBe(0);
    expect(sichtbar(2, 1, linse, 10, 10)).toBe(1); // unter der letzten liegt nichts
    expect(sichtbar(2, 0, null, 10, 10)).toBe(0);
  });
});

describe("beschrifte", () => {
  type P = { x: number; y: number };
  const dreh = (a: P, b: P, c: P) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const kreuzen = (a: P, b: P, c: P, d: P) => dreh(a, b, c) * dreh(a, b, d) < 0 && dreh(c, d, a) * dreh(c, d, b) < 0;

  const eintraege = Array.from({ length: 14 }, (_, i) => ({ nr: i + 1, x: (i * 137) % 320, y: (i * 61) % 90 + 60 }));
  const aus = beschrifte(eintraege, 240, 30, 320);

  it("verteilt gleichmäßig auf beide Seiten, die linken Anker nach links", () => {
    const links = aus.filter(a => a.seite === "l");
    expect(links).toHaveLength(7);
    const x = (nr: number) => eintraege[nr - 1].x;
    expect(Math.max(...links.map(a => x(a.nr)))).toBeLessThanOrEqual(Math.min(...aus.filter(a => a.seite === "r").map(a => x(a.nr))));
  });

  it("hält Abstand, bleibt im Bild und kreuzt in keiner Spalte", () => {
    for (const seite of ["l", "r"] as const) {
      const spalte = aus.filter(a => a.seite === seite).sort((a, b) => a.y - b.y);
      spalte.forEach((a, i) => {
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeLessThanOrEqual(240);
        if (i) expect(a.y - spalte[i - 1].y).toBeGreaterThanOrEqual(30 - 1e-6);
      });
      const kante = seite === "l" ? 0 : 320;
      for (const a of spalte) for (const b of spalte) {
        if (a !== b) expect(kreuzen({ x: kante, y: a.y }, eintraege[a.nr - 1], { x: kante, y: b.y }, eintraege[b.nr - 1])).toBe(false);
      }
    }
  });

  it("rückt zusammen, wenn es nicht anders passt", () => {
    const eng = beschrifte(eintraege, 60, 30, 320);
    expect(eng.every(a => a.y >= 0 && a.y <= 60)).toBe(true);
  });
});

describe("anatomie: gerendertes Bild (scripts/anatomie)", () => {
  const packe = (bytes: number[]) => deflateSync(Uint8Array.from(bytes)).toString("base64");
  const hex = (b: PixelBild) => Array.from(b.ids, (_, i) => b.farben[i * 4 + 3]
    && `#${[0, 1, 2].map(k => b.farben[i * 4 + k].toString(16).padStart(2, "0")).join("")}`);

  it("färbt jeden Pixel nach Gewebe und Tonstufe, Sehne ab 6", async () => {
    const teile = [{ teil: "femur" }, { teil: "patella" }];
    // Zeilen »12.« und »211«: Läufe über das Zeilenende hinweg, danach die Tonstufen ohne den leeren Punkt
    const b = await entpacke({
      breite: 3, hoehe: 2, teile, gewebe: ["knochen", "muskel"],
      daten: packe([1, 1, 2, 1, 0, 1, 2, 1, 1, 2, /**/ 0, 5, 9, 1, 4]),
    });
    expect([...b.ids]).toEqual([1, 2, 0, 2, 1, 1]);
    expect(b.teile).toBe(teile);
    expect(hex(b)).toEqual([rampen.knochen[0], rampen.muskel[5], 0, rampen.sehne[3], rampen.knochen[1], rampen.knochen[4]]);
  });

  it("liest Nummern und Längen über 127 als LEB128-Zahlen", async () => {
    // 200 × nichts (200 = 0xC8 0x01), dann 2 × Nummer 300 (0xAC 0x02)
    const b = await entpacke({ breite: 101, hoehe: 2, teile: [], gewebe: Array(300).fill("knochen"), daten: packe([0, 200, 1, 172, 2, 2, /**/ 5, 5]) });
    expect([b.ids[199], b.ids[200], b.ids[201]]).toEqual([0, 300, 300]);
  });
});
