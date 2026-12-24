/** Gerenderte Bilder der Muskeln: jeder sichtbare Punkt hat einen Namen, jeder Muskel ist irgendwo zu sehen. */
import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { idBei, nummern } from "@/lib/anatomie/bild";
import { FLEISCH, marken } from "@/lib/anatomie/druck/marken";
import { ansichtVon, GRUPPEN, gruppeVon, ladeAnsicht, spielbar, TEILE_MUSKELN, wo, zielVon, type SchichtBild } from "@/lib/anatomie/muskeln/ansichten";
import { teil } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const IDS = GRUPPEN.flatMap(g => g.ansichten.map(a => a.id));
const bilder = new Map<string, SchichtBild[]>(await Promise.all(IDS.map(async id => [id, await ladeAnsicht(id)] as const)));

const punkte = (b: PixelBild) => {
  const jeNr = new Uint32Array(b.teile.length + 1);
  for (const id of b.ids) jeNr[id]++;
  const m = new Map<string, number>();
  b.teile.forEach((t, i) => m.set(t.teil, (m.get(t.teil) ?? 0) + jeNr[i + 1]));
  return m;
};
/** Mitte eines Muskels in einer Schicht */
const mitte = (ort: string, id: string, seite?: "links" | "rechts") => {
  const { bild } = bilder.get(ansichtVon(ort))!.find(s => s.id === ort)!;
  const nr = new Set(nummern(bild, `musculus-${id}`, seite));
  let x = 0, y = 0, n = 0;
  bild.ids.forEach((k, i) => { if (nr.has(k)) { x += i % bild.breite; y += Math.floor(i / bild.breite); n++; } });
  expect(n, `${id} in ${ort}`).toBeGreaterThan(0);
  return { x: x / n, y: y / n };
};
const steigt = (w: number[]) => expect([...w].sort((a, b) => a - b)).toEqual(w);

describe.each(IDS)("Muskelbild %s", id => {
  const schichten = bilder.get(id)!;

  it("hat gleich große Schichten von außen bis zu den Knochen", () => {
    expect(schichten.length).toBeGreaterThan(1);
    steigt(schichten.slice(0, -1).map(s => Number(s.id.slice(id.length + 1))));
    expect(schichten.at(-1)).toMatchObject({ id: `${id}-0`, name: "Knochen" });
    expect(new Set(schichten.map(s => `${s.bild.breite}×${s.bild.hoehe}`)).size).toBe(1);
    // Unter der letzten Muskelschicht sind keine Muskeln mehr.
    expect(schichten.at(-1)!.bild.teile.filter(t => teil(t.teil).muskel)).toEqual([]);
  });

  it("nennt jeden sichtbaren Punkt und gibt nur paarigen Teilen eine Seite", () => {
    for (const { id: ort, bild } of schichten) {
      expect(bild.ids.reduce((a, n) => Math.max(a, n), 0), ort).toBe(bild.teile.length);
      expect(bild.teile.filter(t => !teil(t.teil)), ort).toEqual([]);
      // Die beiden Ohrmuscheln sind im Modell ein Stück.
      expect(bild.teile.filter(t => t.teil !== "auricula" && (teil(t.teil).anzahl === 2) !== !!t.seite), ort).toEqual([]);
      expect(bild.ids.every((n, i) => (n > 0) === (bild.farben[i * 4 + 3] === 255)), ort).toBe(true);
    }
  });
});

describe("Muskelbilder zusammen", () => {
  it("zeigen jeden benannten Muskel gut antippbar in mindestens einer Ansicht", () => {
    expect(TEILE_MUSKELN.filter(t => !wo[t.id]).map(t => t.id)).toEqual([]);
    const groesste = (id: string) => punkte(bilder.get(ansichtVon(wo[id]![0]))!.find(s => s.id === wo[id]![0])!.bild).get(id)!;
    expect(TEILE_MUSKELN.filter(t => groesste(t.id) < 30).map(t => `${t.id} ${groesste(t.id)}`)).toEqual([]);
  });

  it("stimmen mit dem Verzeichnis überein: je Ansicht die Schicht, in der ein Teil am größten ist", () => {
    const zahl = new Map([...bilder.values()].flat().map(s => [s.id, punkte(s.bild)]));
    for (const t of TEILE_MUSKELN) {
      const beste = IDS.map(id => bilder.get(id)!.map(s => ({ ort: s.id, n: zahl.get(s.id)!.get(t.id) ?? 0 })).reduce((a, b) => (b.n > a.n ? b : a)))
        .filter(b => b.n >= 12).sort((a, b) => b.n - a.n || (a.ort < b.ort ? -1 : 1));
      expect(wo[t.id], t.id).toEqual(beste.map(b => b.ort));
    }
  });

  it("gehen aus der Liste in der eigenen Körperregion auf", () => {
    const ansicht = (id: string) => ansichtVon(zielVon(`musculus-${id}`)!);
    for (const id of ["masseter", "buccinator", "zygomaticus-major", "orbicularis-oris"]) expect(gruppeVon(ansicht(id)).id, id).toBe("kopf");
    for (const id of ["palmaris-longus", "extensor-digitorum", "supraspinatus"]) expect(gruppeVon(ansicht(id)).id, id).toBe("arm");
    expect(["trapezius", "flexor-digitorum-longus", "splenius-capitis"].map(ansicht)).toEqual(["ruecken", "unterschenkel-hinten", "nacken"]);
  });

  it("haben links und rechts richtig", () => {
    for (const id of ["pectoralis-major", "sartorius", "deltoideus"]) {
      expect(mitte("koerper-vorn-1", id, "links").x).toBeGreaterThan(mitte("koerper-vorn-1", id, "rechts").x);
    }
    for (const id of ["latissimus-dorsi", "gluteus-maximus", "gastrocnemius"]) {
      expect(mitte("koerper-hinten-1", id, "links").x).toBeLessThan(mitte("koerper-hinten-1", id, "rechts").x);
    }
  });

  it("zeigen die Muskeln in der richtigen Reihenfolge", () => {
    const x = (ort: string, ids: string[]) => ids.map(id => mitte(ort, id).x);
    const y = (ort: string, ids: string[]) => ids.map(id => mitte(ort, id).y);
    steigt(y("koerper-vorn-1", ["occipitofrontalis", "orbicularis-oculi", "orbicularis-oris", "platysma", "pectoralis-major", "obliquus-externus-abdominis", "rectus-femoris", "tibialis-anterior"]));
    steigt(y("koerper-hinten-1", ["trapezius", "latissimus-dorsi", "gluteus-maximus", "gastrocnemius"]));
    steigt(y("ruecken-2", ["rhomboideus-minor", "rhomboideus-major", "serratus-posterior-inferior"]));
    // Linker Unterarm, Handfläche nach vorn: Daumenseite (Speiche) rechts im Bild
    steigt(x("unterarm-innen-1", ["flexor-carpi-ulnaris", "palmaris-longus", "flexor-carpi-radialis", "brachioradialis"]));
    // Linke Hand, Handfläche zu uns, Finger oben: Daumen links
    steigt(x("hand-innen-1", ["abductor-pollicis-brevis", "abductor-digiti-minimi-manus"]));
    // Linkes Bein von vorn: außen ist rechts im Bild
    steigt(x("oberschenkel-vorn-2", ["vastus-medialis", "vastus-lateralis"]));
    steigt(x("oberschenkel-hinten-2", ["biceps-femoris", "semitendinosus"]));
    // Fußsohle links, Zehen oben: Großzehe links im Bild
    steigt(x("fuss-sohle-1", ["abductor-hallucis", "flexor-digitorum-brevis", "abductor-digiti-minimi-pedis"]));
  });

  it("bleiben zusammen unter 3 MB", () => {
    expect(IDS.reduce((s, id) => s + statSync(`src/lib/anatomie/muskeln/bilder/${id}.json`).size, 0)).toBeLessThan(3e6);
  });
});

describe("Gruppen der Muskeln", () => {
  it("finden sich über die Ansicht und lohnen sich je nach Klasse zum Spielen", () => {
    expect(gruppeVon("nacken").id).toBe("hals");
    const namen = (klasse: 6 | 8 | 10) => GRUPPEN.filter(g => spielbar(g, klasse)).map(g => g.id);
    expect(namen(6)).toEqual(expect.arrayContaining(["koerper", "bein"]));
    expect(namen(10)).toEqual(expect.arrayContaining(["koerper", "kopf", "hals", "rumpf", "arm", "hand", "bein", "fuss"]));
  });

  it("beschriften in den Muskelschichten nur Muskeln, Sehnen und Knorpel", () => {
    for (const s of [...bilder.values()].flat()) {
      const mit = s.bild.teile.map(t => t.teil).filter(id => !s.ohne.includes(id));
      expect(mit.every(id => (s.name === "Knochen" ? teil(id).system === "skelett" : TEILE_MUSKELN.includes(teil(id)))), s.id).toBe(true);
    }
  });
});

describe("Schilder an den Muskeln", () => {
  it("sitzen im eigenen Teil und im Fleisch statt auf der Sehne, sobald genug Fleisch zu sehen ist", () => {
    const falsch: string[] = [];
    let geprueft = 0;
    for (const { bild, id } of [...bilder.values()].flat()) {
      const { sehne, ids, breite, teile } = bild;
      const fleisch = new Uint32Array(teile.length + 1);
      ids.forEach((nr, i) => { if (!sehne![i]) fleisch[nr]++; });
      for (const m of marken(bild, 10)) {
        const x = Math.floor(m.x), y = Math.floor(m.y), nr = idBei(bild, x, y);
        if (teile[nr - 1]?.teil !== m.id) falsch.push(`${id}: ${m.id} daneben`);
        else if (fleisch[nr] >= FLEISCH) {
          geprueft++;
          if (sehne![y * breite + x]) falsch.push(`${id}: ${m.id} auf der Sehne`);
        }
      }
    }
    expect(falsch).toEqual([]);
    expect(geprueft).toBeGreaterThan(500);
  });
});
