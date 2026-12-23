import { describe, expect, it } from "vitest";
import {
  beschrifte, entpacke, entpackeFarbig, flecken, idBei, inLinse, maske, nummern, packe, sichtbar, treffer, umriss,
} from "@/lib/anatomie/bild";
import rampen from "@/lib/anatomie/rampen.json";
import type { IdBild, TeilImBild } from "@/lib/anatomie/typen";

/** Bild aus Zeilen: ».« = nichts, »1« … »9« = Nummer. */
function bild(zeilen: string[], teile: TeilImBild[] = [{ teil: "a" }]): IdBild {
  const breite = zeilen[0].length;
  return { breite, hoehe: zeilen.length, ids: Uint16Array.from(zeilen.join(""), z => Number(z) || 0), teile };
}

describe("packen", () => {
  it("kommt unverändert zurück, auch über Zeilenenden und bei langen Läufen", () => {
    const ids = new Uint16Array(320 * 240);
    ids.fill(300, 100, 40_000);
    ids[ids.length - 1] = 2;
    const b: IdBild = { breite: 320, hoehe: 240, ids, teile: [{ teil: "a", seite: "links" }] };
    const g = packe(b);
    expect(g.laeufe.length).toBeLessThan(40);
    const zurueck = entpacke(g);
    expect(zurueck).toEqual(b);
  });

  it("schreibt Läufe als zwei LEB128-Zahlen (Nummer, Länge)", () => {
    // 200 × Nummer 1: 0x01, dann 200 = 0xC8 0x01
    const g = packe({ breite: 200, hoehe: 1, ids: new Uint16Array(200).fill(1), teile: [] });
    expect([...atob(g.laeufe)].map(z => z.charCodeAt(0))).toEqual([1, 200, 1]);
  });
});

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
  it("färbt jeden Pixel nach Gewebe und Tonstufe, zwei Pixel je Byte", () => {
    const b = bild(["12.", "211"], [{ teil: "femur" }, { teil: "patella" }]);
    // Tonstufen 0, 5, – / 3, 1, 4: das obere Halbbyte ist der erste Pixel
    const farbig = entpackeFarbig({ ...packe(b), gewebe: ["knochen", "sehne"], toene: btoa(String.fromCharCode(0x05, 0x03, 0x14)) });
    const hex = [...Array(6)].map((_, i) => farbig.farben[i * 4 + 3]
      && `#${[0, 1, 2].map(k => farbig.farben[i * 4 + k].toString(16).padStart(2, "0")).join("")}`);
    expect(hex).toEqual([rampen.knochen[0], rampen.sehne[5], 0, rampen.sehne[3], rampen.knochen[1], rampen.knochen[4]]);
    expect([...farbig.ids]).toEqual([...b.ids]);
  });
});
