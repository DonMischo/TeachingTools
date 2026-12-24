/** Niere: Teilchenbilanz im Nephron, was zurückgeht, Trinkregler, und die Bilder mit ihren Teilen. */
import { describe, expect, it } from "vitest";
import { mitTeilchen, ort, zeichneGlas, zeichneNephron, zeichneSchnitt, MARK_AB, RAHMEN } from "@/lib/anatomie/niere/bildNiere";
import { anfang, GRENZEN, imRohr, schritt, STOFFE, type Zustand } from "@/lib/anatomie/niere/filter";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const lauf = (n: number, trinken = 2, s: Zustand = anfang(7)) => {
  for (let i = 0; i < n; i++) s = schritt(s, trinken);
  return s;
};

describe("Nephron-Modell", () => {
  it("nichts geht verloren: gefiltert = zurück + im Rohr + Urin, bei jedem Schritt und auch beim Umstellen", () => {
    let s = anfang(3);
    for (let i = 0; i < 900; i++) {
      s = schritt(s, Math.floor(i / 100) % 5);
      for (const art of STOFFE) expect(s.zurueck[art] + imRohr(s, art) + s.urin[art]).toBe(s.filtriert[art]);
    }
    expect(s.urin.wasser).toBeGreaterThan(0);
  });

  it("ist fest gesät", () => {
    expect(lauf(200)).toEqual(lauf(200));
  });

  it("Glukose kommt ganz zurück, Wasser und Salze fast ganz, Harnstoff etwa zur Hälfte", () => {
    const s = lauf(3000);
    expect(s.urin.glukose).toBe(0);
    expect(s.teilchen.filter(t => t.art === "glukose" && !t.zurueck && t.u >= GRENZEN[1])).toEqual([]);
    const imUrin = (a: "wasser" | "salz" | "harnstoff") => s.urin[a] / (s.urin[a] + s.zurueck[a]);
    expect(imUrin("wasser")).toBeLessThan(0.1);
    expect(imUrin("salz")).toBeLessThan(0.1);
    expect(imUrin("harnstoff")).toBeGreaterThan(0.4);
    expect(imUrin("harnstoff")).toBeLessThan(0.6);
  });

  it("wer mehr trinkt, hat mehr Wasser im Urin", () => {
    const urin = [0, 1, 2, 3, 4].map(t => lauf(3000, t).urin.wasser);
    expect(urin).toEqual([...urin].sort((a, b) => a - b));
    expect(urin[4]).toBeGreaterThan(urin[0] * 3);
  });
});

const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));
const mitteX = (b: PixelBild, teil: string) => {
  let x = 0, n = 0;
  b.ids.forEach((id, i) => { if (id && b.teile[id - 1].teil === teil) { x += i % b.breite; n++; } });
  return x / n;
};

describe("Nierenbilder", () => {
  const schnitt = zeichneSchnitt(), nephron = zeichneNephron();

  it("haben nur bekannte Teile", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    expect([...namen(schnitt), ...namen(nephron)].filter(n => !bekannt.has(n))).toEqual([]);
  });

  it("linke Niere von vorn: Gefäße und Becken liegen zur Körpermitte, also links von der Rinde", () => {
    for (const t of ["arteria-renalis", "vena-renalis", "pelvis-renalis", "ureter"]) {
      expect(mitteX(schnitt, t)).toBeLessThan(mitteX(schnitt, "cortex-renalis"));
    }
    for (const t of ["capsula-fibrosa-renis", "pyramis-renalis", "calix-renalis"]) expect(namen(schnitt)).toContain(t);
  });

  it("der Rahmen reicht von der Rinde ins Mark", () => {
    const bei = (y: number) => schnitt.teile[schnitt.ids[y * schnitt.breite + RAHMEN.x0 + 6] - 1]?.teil;
    const spalte = new Set(Array.from({ length: RAHMEN.y1 - RAHMEN.y0 }, (_, i) => bei(RAHMEN.y0 + i)));
    expect(spalte).toContain("cortex-renalis");
    expect(spalte).toContain("pyramis-renalis");
  });

  it("Nierenkörperchen und gewundene Kanälchen in der Rinde, die Henle-Schleife tief im Mark", () => {
    expect(ort(0).y).toBeLessThan(MARK_AB);
    expect(ort((GRENZEN[2] + GRENZEN[3]) / 2).y).toBeLessThan(MARK_AB);
    expect(ort((GRENZEN[1] + GRENZEN[2]) / 2).y).toBeGreaterThan(MARK_AB + 80);
    expect(ort(1).y).toBeGreaterThan(230);
  });

  it("die Teilchen ändern keine Nummern und sind schnell gezeichnet", () => {
    let s = lauf(330);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) expect(mitTeilchen(nephron, (s = schritt(s, 2))).ids).toBe(nephron.ids);
    expect((performance.now() - t0) / 20).toBeLessThan(40);
  });

  it("das Glas: mehr getrunken, mehr Flüssigkeit und heller", () => {
    const inhalt = (t: number) => {
      const { farben } = zeichneGlas(t);
      let n = 0, hell = 0;
      for (let i = 0; i < farben.length; i += 4) if (farben[i] > farben[i + 2] + 20) { n++; hell += farben[i] + farben[i + 1] + farben[i + 2]; }
      return { n, hell: hell / n };
    };
    const alle = [0, 1, 2, 3, 4].map(inhalt);
    for (let t = 1; t < 5; t++) {
      expect(alle[t].n).toBeGreaterThan(alle[t - 1].n);
      expect(alle[t].hell).toBeGreaterThan(alle[t - 1].hell);
    }
  });
});
