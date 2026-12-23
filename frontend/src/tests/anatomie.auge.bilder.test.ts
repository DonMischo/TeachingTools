import { describe, expect, it } from "vitest";
import rampen from "@/lib/anatomie/rampen.json";
import { zeichneAussen } from "@/lib/anatomie/auge/aussen";
import { AUGE_NORMAL, masse, zeichneAugapfel, zeichneSchnitt } from "@/lib/anatomie/auge/schnitt";
import { AUGE_TEILE } from "@/lib/anatomie/auge/teile";
import { zeichneVorn } from "@/lib/anatomie/auge/vorn";
import type { PixelBild } from "@/lib/anatomie/typen";

const KNOCHEN_IDS = ["os-frontale", "maxilla", "os-sphenoidale"];
const KASTEN = { breite: 200, hoehe: 150, pxProMm: 5, mitteX: 88, mitteY: 75 };
const schnitt = zeichneSchnitt(), aussen = zeichneAussen(), vorn = zeichneVorn({ pupille: 4, iris: "blau" });
const bilder: [string, PixelBild, number, number][] = [
  ["Schnitt", schnitt, 320, 240], ["Außenansicht", aussen, 320, 240], ["von vorn", vorn, 240, 144],
  ["Augapfel", zeichneAugapfel(AUGE_NORMAL, KASTEN), 200, 150],
];
const erlaubt = new Set(Object.values(rampen).flat().map(h => h.toLowerCase()));
const ton = (b: PixelBild, i: number) => "#" + [0, 1, 2].map(k => b.farben[i * 4 + k].toString(16).padStart(2, "0")).join("");

/** Je Teil: Zahl der Punkte und die benutzten Töne. */
function zaehle(b: PixelBild) {
  const aus = new Map<string, { n: number; toene: Set<string> }>();
  b.ids.forEach((id, i) => {
    if (!id) return;
    const teil = b.teile[id - 1].teil;
    const e = aus.get(teil) ?? { n: 0, toene: new Set<string>() };
    e.n++; e.toene.add(ton(b, i)); aus.set(teil, e);
  });
  return aus;
}

describe.each(bilder)("Augenbild %s", (_, b, breite, hoehe) => {
  it("hat die richtige Größe", () => {
    expect([b.breite, b.hoehe, b.ids.length, b.farben.length]).toEqual([breite, hoehe, breite * hoehe, breite * hoehe * 4]);
  });

  it("nennt jeden sichtbaren Punkt", () => {
    const bekannt = new Set([...AUGE_TEILE.map(t => t.id), ...KNOCHEN_IDS]);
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

describe("Augenbilder zusammen", () => {
  it("zeigen jedes Teil der Liste mit mindestens sechs Punkten", () => {
    const zahlen = [schnitt, aussen, vorn].map(zaehle);
    expect(AUGE_TEILE.filter(t => !zahlen.some(z => (z.get(t.id)?.n ?? 0) >= 6)).map(t => t.id)).toEqual([]);
  });

  it("zeichnen die Pupille so groß wie verlangt", () => {
    for (const pupille of [2, 4, 8]) {
      const b = zeichneVorn({ pupille, iris: "braun" });
      const xs = Array.from(b.ids.keys()).filter(i => b.ids[i] && b.teile[b.ids[i] - 1].teil === "pupilla").map(i => i % b.breite);
      expect(Math.abs(Math.max(...xs) - Math.min(...xs) + 1 - pupille * 7)).toBeLessThanOrEqual(1);
    }
  });

  it("machen die Linse beim Nahsehen dicker", () => {
    const dicke = (akkommodation: number) => {
      const b = zeichneSchnitt({ ...AUGE_NORMAL, akkommodation });
      const zeile = 124 * b.breite;
      return Array.from({ length: b.breite }, (_, x) => b.ids[zeile + x]).filter(id => id && /^(lens|capsula-lentis)$/.test(b.teile[id - 1].teil)).length;
    };
    expect(dicke(1)).toBeGreaterThan(dicke(0) + 3);
  });

  it("verschieben beim längeren Augapfel die Netzhaut nach hinten", () => {
    expect(masse({ ...AUGE_NORMAL, laenge: 27 }).netzhautX).toBeGreaterThan(masse(AUGE_NORMAL).netzhautX + 2);
    const rechts = (laenge: number) => {
      const b = zeichneAugapfel({ ...AUGE_NORMAL, laenge }, KASTEN);
      return Math.max(...Array.from(b.ids.keys()).filter(i => b.ids[i] && b.teile[b.ids[i] - 1].teil === "retina").map(i => i % b.breite));
    };
    expect(rechts(27)).toBeGreaterThan(rechts(24) + 10);
  });

  it("liefern bei gleicher Eingabe dasselbe Bild", () => {
    expect(zeichneSchnitt().farben).toEqual(schnitt.farben);
    expect(zeichneVorn({ pupille: 4, iris: "blau" }).farben).toEqual(vorn.farben);
  });

  it("haben eindeutige Namen und brauchbare Texte", () => {
    expect(new Set(AUGE_TEILE.map(t => t.de)).size).toBe(AUGE_TEILE.length);
    expect(AUGE_TEILE.filter(t => t.text.length < 25 || t.text.length > 240 || !t.text.endsWith("."))).toEqual([]);
  });
});
