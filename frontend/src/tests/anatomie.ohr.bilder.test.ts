import { describe, expect, it } from "vitest";
import rampen from "@/lib/anatomie/rampen.json";
import { AUGE_TEILE } from "@/lib/anatomie/auge/teile";
import { KNOCHEN } from "@/lib/anatomie/knochen";
import { MUSKELN } from "@/lib/anatomie/muskeln";
import { zeichneMittelohr } from "@/lib/anatomie/ohr/mittelohr";
import { zeichneOhr } from "@/lib/anatomie/ohr/schnitt";
import { TEILE_INNEN } from "@/lib/anatomie/ohr/teileInnen";
import { TEILE_OHR } from "@/lib/anatomie/ohr/teileOhr";
import type { PixelBild } from "@/lib/anatomie/typen";

/** Gehören zu den Innenohrbildern (teileInnen.ts), werden hier nur benutzt. */
const INNEN = ["scala-vestibuli", "scala-tympani", "lamina-basilaris"];
const KNOECHEL = ["malleus", "incus", "stapes", "ligamenta-ossiculorum", "musculus-tensor-tympani", "musculus-stapedius"];
const STUFEN = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];

const ohr = zeichneOhr();
const mit = STUFEN.map(a => zeichneMittelohr({ auslenkung: a, knoechel: true }));
const ohne = zeichneMittelohr({ auslenkung: 1, knoechel: false });
const bilder: [string, PixelBild][] = [["Übersicht", ohr], ["Mittelohr", mit[4]], ["Mittelohr ganz außen", mit[0]], ["Mittelohr ganz innen", mit[8]], ["ohne Knöchelchen", ohne]];

const erlaubt = new Set(Object.values(rampen).flat().map(h => h.toLowerCase()));
const ton = (b: PixelBild, i: number) => "#" + [0, 1, 2].map(k => b.farben[i * 4 + k].toString(16).padStart(2, "0")).join("");
const teilBei = (b: PixelBild, i: number) => (b.ids[i] ? b.teile[b.ids[i] - 1].teil : "");

function zaehle(b: PixelBild) {
  const aus = new Map<string, { n: number; toene: Set<string> }>();
  b.ids.forEach((_, i) => {
    const teil = teilBei(b, i);
    if (!teil) return;
    const e = aus.get(teil) ?? { n: 0, toene: new Set<string>() };
    e.n++; e.toene.add(ton(b, i)); aus.set(teil, e);
  });
  return aus;
}

/** Liegt ein Punkt von `a` neben einem Punkt von `b` (Achternachbarschaft)? */
function beruehrt(bild: PixelBild, a: string, b: string) {
  return bild.ids.some((_, i) => teilBei(bild, i) === a
    && [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => teilBei(bild, i + dy * bild.breite + dx) === b)));
}

/** Mittlere Spalte eines Teils in einer Zeile. */
function mitte(b: PixelBild, teil: string, zeile: number) {
  const xs = Array.from({ length: b.breite }, (_, x) => x).filter(x => teilBei(b, zeile * b.breite + x) === teil);
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

describe.each(bilder)("Ohrbild %s", (_, b) => {
  it("hat die richtige Größe", () => {
    expect([b.breite, b.hoehe, b.ids.length, b.farben.length]).toEqual([320, 240, 320 * 240, 320 * 240 * 4]);
  });

  it("nennt jeden sichtbaren Punkt", () => {
    const bekannt = new Set([...TEILE_OHR, ...KNOCHEN, ...AUGE_TEILE, ...MUSKELN].map(t => t.id).concat(INNEN));
    expect([...zaehle(b).keys()].filter(t => !bekannt.has(t))).toEqual([]);
  });

  it("ist genau dort durchsichtig, wo nichts ist, und nutzt nur Rampenfarben", () => {
    const falsch = Array.from(b.ids).filter((id, i) => (b.farben[i * 4 + 3] === 0) !== (id === 0) || (id !== 0 && !erlaubt.has(ton(b, i))));
    expect(falsch.length).toBe(0);
  });

  it("hat keine einfarbigen Flächen", () => {
    expect([...zaehle(b)].filter(([, e]) => e.n > 400 && e.toene.size < 3).map(([t]) => t)).toEqual([]);
  });
});

describe("Ohrbilder zusammen", () => {
  it("zeigen jedes Teil der Liste mit mindestens acht Punkten", () => {
    const zahlen = [ohr, mit[4]].map(zaehle);
    expect(TEILE_OHR.filter(t => !zahlen.some(z => (z.get(t.id)?.n ?? 0) >= 8)).map(t => t.id)).toEqual([]);
  });

  it("halten die Kette in jeder Stellung zusammen", () => {
    const paare = [["malleus", "membrana-tympanica"], ["malleus", "incus"], ["incus", "stapes"], ["stapes", "fenestra-vestibuli"]];
    const offen = mit.flatMap((b, k) => paare.filter(([p, q]) => !beruehrt(b, p, q)).map(p => `${STUFEN[k]}: ${p.join(" / ")}`));
    expect(offen).toEqual([]);
    expect(paare.filter(([p, q]) => !beruehrt(ohr, p, q))).toEqual([]);
  });

  it("bewegen Trommelfell und rundes Fenster gegenläufig", () => {
    const fell = mit.map(b => mitte(b, "membrana-tympanica", 136)), fenster = mit.map(b => mitte(b, "fenestra-cochleae", 182));
    for (let k = 1; k < STUFEN.length; k++) {
      expect(fell[k]).toBeGreaterThan(fell[k - 1]);
      expect(fenster[k]).toBeLessThan(fenster[k - 1]);
    }
  });

  it("lassen ohne Knöchelchen die Höhle leer", () => {
    expect(KNOECHEL.filter(t => zaehle(ohne).has(t))).toEqual([]);
    expect(mitte(ohne, "membrana-tympanica", 136)).toBeGreaterThan(mitte(mit[4], "membrana-tympanica", 136) + 4);
    expect(Math.abs(mitte(ohne, "fenestra-cochleae", 182) - mitte(mit[4], "fenestra-cochleae", 182))).toBeLessThan(1);
  });

  it("sind bei gleichen Angaben gleich", () => {
    for (const [a, b] of [[ohr, zeichneOhr()], [mit[6], zeichneMittelohr({ auslenkung: 0.5, knoechel: true })]]) {
      expect(b.ids).toEqual(a.ids);
      expect(b.farben).toEqual(a.farben);
    }
  });

  it("passen zu den Teilen der Innenohrbilder", () => {
    const beide = [...TEILE_OHR, ...TEILE_INNEN];
    expect(beide.map(t => t.id).filter((id, i, alle) => alle.indexOf(id) !== i)).toEqual([]);
    expect(beide.map(t => t.de).filter((de, i, alle) => alle.indexOf(de) !== i)).toEqual([]);
    expect(INNEN.filter(id => !TEILE_INNEN.some(t => t.id === id))).toEqual([]);
  });

  it("haben saubere Teiledaten", () => {
    const fremd = new Set([...KNOCHEN, ...AUGE_TEILE].map(t => t.id));
    expect(TEILE_OHR.filter(t => fremd.has(t.id)).map(t => t.id)).toEqual([]);
    expect(new Set(TEILE_OHR.map(t => t.id)).size).toBe(TEILE_OHR.length);
    expect(new Set(TEILE_OHR.map(t => t.de)).size).toBe(TEILE_OHR.length);
    expect(TEILE_OHR.filter(t => t.text.length < 25 || t.text.length > 240 || !t.text.endsWith(".")).map(t => t.id)).toEqual([]);
  });
});
