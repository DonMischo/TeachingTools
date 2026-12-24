import { describe, expect, it } from "vitest";
import rampen from "@/lib/anatomie/rampen.json";
import { zeichneCorti } from "@/lib/anatomie/ohr/corti";
import { HOERBAHN, zeichneGehirn } from "@/lib/anatomie/ohr/gehirn";
import { OHR_LINKS, OHR_RECHTS, zeichneKopf } from "@/lib/anatomie/ohr/kopf";
import { zeichneLuft } from "@/lib/anatomie/ohr/luft";
import { ortAusX, xAusOrt, zeichneAusgerollt } from "@/lib/anatomie/ohr/schnecke";
import { TEILE_INNEN } from "@/lib/anatomie/ohr/teileInnen";
import type { PixelBild } from "@/lib/anatomie/typen";

/** Teile, die anderswo stehen (Ohr außen, Knochen, Auge). */
const FREMD = ["cochlea", "fenestra-vestibuli", "fenestra-cochleae", "nervus-cochlearis", "lobus-temporalis", "capilli", "auricula", "stapes", "os-temporale", "cutis"];
const corti = (auslenkung: number, haare: "gesund" | "geschaedigt" = "gesund", kanaele = false) => zeichneCorti({ auslenkung, haare, kanaele });
const schnecke = zeichneAusgerollt({ welle: [0] }), ruhig = corti(0), gehirn = zeichneGehirn(), kopf = zeichneKopf();
const bilder: [string, PixelBild, number, number][] = [
  ["ausgerollte Schnecke", schnecke, 320, 160], ["Corti-Organ", ruhig, 320, 240], ["Gehirn", gehirn, 320, 240], ["Kopf", kopf, 200, 200],
];
const erlaubt = new Set(Object.values(rampen).flat().map(h => h.toLowerCase()));
const ton = (b: PixelBild, i: number) => "#" + [0, 1, 2].map(k => b.farben[i * 4 + k].toString(16).padStart(2, "0")).join("");
const teilBei = (b: PixelBild, i: number) => (b.ids[i] ? b.teile[b.ids[i] - 1].teil : "");
const punkte = (b: PixelBild, teil: string) =>
  Array.from(b.ids.keys()).filter(i => teilBei(b, i) === teil).map(i => [i % b.breite, Math.floor(i / b.breite)]);
const mittel = (z: number[]) => z.reduce((a, b) => a + b, 0) / z.length;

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

describe.each(bilder)("Ohrbild %s", (_, b, breite, hoehe) => {
  it("hat die richtige Größe", () => {
    expect([b.breite, b.hoehe, b.ids.length, b.farben.length]).toEqual([breite, hoehe, breite * hoehe, breite * hoehe * 4]);
  });
  it("nennt jeden sichtbaren Punkt", () => {
    const bekannt = new Set([...TEILE_INNEN.map(t => t.id), ...FREMD]);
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

describe("Teile innen", () => {
  it("sind mit mindestens sechs Punkten in einem Bild zu sehen", () => {
    const zahlen = bilder.map(([, b]) => zaehle(b));
    expect(TEILE_INNEN.filter(t => !zahlen.some(z => (z.get(t.id)?.n ?? 0) >= 6)).map(t => t.id)).toEqual([]);
  });
  it("haben eindeutige Namen, brauchbare Texte und Klasse 8 oder 10", () => {
    expect(new Set(TEILE_INNEN.map(t => t.de)).size).toBe(TEILE_INNEN.length);
    expect(new Set(TEILE_INNEN.map(t => t.id)).size).toBe(TEILE_INNEN.length);
    expect(TEILE_INNEN.filter(t => t.text.length < 25 || t.text.length > 240 || !t.text.endsWith(".") || t.klasse === 6)).toEqual([]);
  });
});

describe("Ausgerollte Schnecke", () => {
  const membranY = (b: PixelBild, s: number) =>
    mittel(punkte(b, "lamina-basilaris").filter(([x]) => x === Math.round(xAusOrt(s))).map(p => p[1]));

  it("rechnet Ort und Bildpunkt hin und zurück", () => {
    for (const s of [0, 0.3, 1]) expect(ortAusX(xAusOrt(s))).toBeCloseTo(s);
  });
  it("biegt die Membran an der richtigen Stelle nach oben und unten", () => {
    for (const richtung of [1, -1]) {
      const welle = Array.from({ length: 101 }, (_, i) => (Math.abs(i - 60) < 8 ? richtung : 0));
      const b = zeichneAusgerollt({ welle });
      expect((membranY(schnecke, 0.6) - membranY(b, 0.6)) * richtung).toBeGreaterThan(14);
      expect(Math.abs(membranY(schnecke, 0.2) - membranY(b, 0.2))).toBeLessThan(1);
    }
  });
  it("ist vorn schmal und hinten breit und bewegt die Fenster gegeneinander", () => {
    const dicke = (s: number) => punkte(schnecke, "lamina-basilaris").filter(([x]) => x === Math.round(xAusOrt(s))).length;
    expect(dicke(0.95)).toBeGreaterThan(dicke(0.05) + 4);
    const b = zeichneAusgerollt({ welle: [1] });
    const x = (bild: PixelBild, teil: string) => mittel(punkte(bild, teil).map(p => p[0]));
    expect(x(b, "stapes")).toBeLessThan(x(schnecke, "stapes") - 2);
    expect(x(b, "fenestra-cochleae")).toBeGreaterThan(x(schnecke, "fenestra-cochleae") + 0.5);
  });
  it("leuchtet dort, wo die Hüllkurve hoch ist, ohne die Nummern zu ändern", () => {
    const b = zeichneAusgerollt({ welle: [0], huelle: [1] });
    const i = 80 * 320 + 150;
    expect(ton(b, i)).not.toBe(ton(schnecke, i));
    expect(b.ids).toEqual(schnecke.ids);
  });
});

describe("Corti-Organ", () => {
  /** Neigung der äußeren Bündel: Spitzen (obere Punkte) gegen Fußpunkte (untere). */
  const neigung = (b: PixelBild) => {
    const p = punkte(b, "stereocilia").filter(([x]) => x > 170);
    const oben = Math.min(...p.map(q => q[1])), unten = Math.max(...p.map(q => q[1]));
    return mittel(p.filter(q => q[1] < oben + 3).map(q => q[0])) - mittel(p.filter(q => q[1] > unten - 3).map(q => q[0]));
  };
  it("neigt die Härchen beim Aufschwingen nach außen, beim Abschwingen nach innen", () => {
    expect(neigung(corti(1))).toBeGreaterThan(neigung(ruhig) + 2);
    expect(neigung(corti(-1))).toBeLessThan(neigung(ruhig) - 2);
  });
  it("hebt die Basilarmembran außen um rund acht Punkte und hält sie am Knochen fest", () => {
    const y = (b: PixelBild, x: number) => Math.min(...punkte(b, "lamina-basilaris").filter(p => p[0] === x).map(p => p[1]));
    expect(y(ruhig, 245) - y(corti(1), 245)).toBeGreaterThanOrEqual(7);
    expect(Math.abs(y(ruhig, 115) - y(corti(1), 115))).toBeLessThanOrEqual(1);
  });
  it("öffnet die Kanäle, ohne die Nummern zu ändern", () => {
    const zu = corti(1), offen = corti(1, "gesund", true);
    expect(offen.ids).toEqual(zu.ids);
    expect(offen.farben).not.toEqual(zu.farben);
  });
  it("zeigt geschädigte Härchen flach und lückenhaft", () => {
    const krank = corti(0, "geschaedigt");
    const hoehe = (b: PixelBild) => { const y = punkte(b, "stereocilia").map(p => p[1]); return Math.max(...y) - Math.min(...y); };
    expect(punkte(krank, "stereocilia").length).toBeGreaterThanOrEqual(6);
    expect(punkte(krank, "stereocilia").length).toBeLessThan(punkte(ruhig, "stereocilia").length);
    expect(hoehe(krank)).toBeLessThan(hoehe(ruhig));
    expect(punkte(krank, "cellulae-pilosae-externae").length).toBeLessThan(punkte(ruhig, "cellulae-pilosae-externae").length * 0.75);
  });
});

describe("Hörbahn und Kopf", () => {
  const bei = ([x, y]: [number, number]) => teilBei(gehirn, y * 320 + x);

  it("läuft vom Ohr über alle Stationen zur Hörrinde, der Hauptweg auf die Gegenseite", () => {
    for (const [ohr, links] of [["rechtes Ohr", true], ["linkes Ohr", false]] as const) {
      for (const [art, gegen] of [["Hauptweg", true], ["Nebenweg", false]] as const) {
        const p = HOERBAHN.find(h => h.name === `${ohr}, ${art}`)!.punkte;
        expect(bei(p[0])).toBe("cochlea");
        expect(p[0][0] < 160).toBe(links);
        for (const station of ["nervus-cochlearis", "nuclei-cochleares", "nucleus-olivaris-superior", "colliculus-inferior", "corpus-geniculatum-mediale"]) {
          expect(p.map(bei)).toContain(station);
        }
        expect(bei(p.at(-1)!)).toBe("cortex-auditivus");
        expect(p.at(-1)![0] < 160).toBe(gegen ? !links : links);
      }
    }
  });
  it("hat die Ohren am Kopf, das linke links", () => {
    expect(OHR_LINKS[0]).toBeLessThan(100);
    expect(OHR_RECHTS[0]).toBeGreaterThan(100);
    for (const [x, y] of [OHR_LINKS, OHR_RECHTS]) expect(teilBei(kopf, y * 200 + x)).toBe("auricula");
  });
});

describe("Schall in Luft", () => {
  /** x-Werte des gelben Teilchens in der oberen Zeile. */
  const gelb = (b: PixelBild) => Array.from(b.ids.keys()).filter(i => ton(b, i) === "#ffd64a" && Math.abs(Math.floor(i / 320) - 36) < 4).map(i => i % 320);

  it("ist 320 × 160, überall deckend und ohne Nummern", () => {
    const b = zeichneLuft({ t: 0.3, hz: 440, staerke: 1 });
    expect([b.breite, b.hoehe, b.farben.length]).toEqual([320, 160, 320 * 160 * 4]);
    expect(b.ids.some(Boolean)).toBe(false);
    expect(b.farben.filter((v, i) => i % 4 === 3 && v !== 255).length).toBe(0);
  });
  it("lässt ein Teilchen nur um seine Ruhelage schwingen", () => {
    for (const hz of [100, 440, 2000]) {
      const ruhe = mittel(gelb(zeichneLuft({ t: 0, hz, staerke: 0 })));
      const lagen = Array.from({ length: 40 }, (_, k) => mittel(gelb(zeichneLuft({ t: k / 40 / hz, hz, staerke: 1 }))));
      expect(Math.abs(mittel(lagen) - ruhe)).toBeLessThan(0.5);
      expect(Math.max(...lagen) - Math.min(...lagen)).toBeGreaterThan(3);
    }
  });
});

it("zeichnet bei gleicher Eingabe dasselbe Bild", () => {
  expect(zeichneGehirn().farben).toEqual(gehirn.farben);
  expect(zeichneKopf().farben).toEqual(kopf.farben);
  expect(corti(0).farben).toEqual(ruhig.farben);
  expect(zeichneAusgerollt({ welle: [0] }).farben).toEqual(schnecke.farben);
  expect(zeichneLuft({ t: 1, hz: 300, staerke: 0.5 }).farben).toEqual(zeichneLuft({ t: 1, hz: 300, staerke: 0.5 }).farben);
});

it("misst die Zeit der Bilder (nur zur Kenntnis)", () => {
  const miss = (f: (k: number) => unknown) => { const t = performance.now(); for (let k = 0; k < 5; k++) f(k); return ((performance.now() - t) / 5).toFixed(2); };
  console.log("ms je Bild: ausgerollt", miss(() => zeichneAusgerollt({ welle: [0, 0.8, -0.8, 0], huelle: [0, 1, 0] })),
    "luft", miss(k => zeichneLuft({ t: k / 15, hz: 440, staerke: 1 })), "corti", miss(k => corti(Math.sin(k))), "gehirn", miss(zeichneGehirn));
}, 60_000);
