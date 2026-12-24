/** Gerenderte Bilder des Skeletts: Größe, Namen, Seiten, Farben und welcher Knochen wo zu sehen ist. */
import { describe, expect, it } from "vitest";
import { KNOCHEN, KNORPEL } from "@/lib/anatomie/knochen";
import { flecken, nummern } from "@/lib/anatomie/bild";
import { GRUPPEN, gruppeVon, ladeAnsicht, spielbar, wo } from "@/lib/anatomie/skelett/ansichten";
import { zeichneMittelohr } from "@/lib/anatomie/ohr/mittelohr";
import type { PixelBild } from "@/lib/anatomie/typen";
import { ZAEHNE } from "@/lib/anatomie/zaehne";

const IDS = GRUPPEN.flatMap(g => g.ansichten.map(a => a.id));
const bilder = new Map<string, PixelBild>(await Promise.all(IDS.map(async id => [id, await ladeAnsicht(id)] as const)));
const bekannt = new Map([...KNOCHEN, ...KNORPEL, ...ZAEHNE].map(t => [t.id, t]));

const punkte = (b: PixelBild) => {
  const m = new Map<string, number>();
  for (const id of b.ids) if (id) m.set(b.teile[id - 1].teil, (m.get(b.teile[id - 1].teil) ?? 0) + 1);
  return m;
};
/** Mitte eines Teils im Bild */
const mitte = (ansicht: string, teil: string, seite?: "links" | "rechts") => {
  const b = bilder.get(ansicht)!;
  const nr = new Set(nummern(b, teil, seite));
  let x = 0, y = 0, n = 0;
  b.ids.forEach((id, i) => { if (nr.has(id)) { x += i % b.breite; y += Math.floor(i / b.breite); n++; } });
  expect(n, `${teil} in ${ansicht}`).toBeGreaterThan(0);
  return { x: x / n, y: y / n };
};

describe.each(IDS)("Skelettbild %s", id => {
  const b = bilder.get(id)!;

  it("ist vollständig und nennt jeden sichtbaren Punkt", () => {
    expect(b.farben.length).toBe(b.breite * b.hoehe * 4);
    expect(b.ids.reduce((a, n) => Math.max(a, n), 0)).toBe(b.teile.length);
    expect(b.teile.filter(t => !bekannt.has(t.teil))).toEqual([]);
    expect(Array.from(b.ids).filter((n, i) => (n > 0) !== (b.farben[i * 4 + 3] === 255))).toHaveLength(0);
  });

  it("gibt paarigen Teilen eine Seite und den übrigen keine", () => {
    expect(b.teile.filter(t => (bekannt.get(t.teil)!.anzahl === 2) !== !!t.seite)).toEqual([]);
  });

  it("füllt große Teile nicht einfarbig", () => {
    const toene = new Map<number, Set<string>>();
    b.ids.forEach((n, i) => { if (n) toene.set(n, (toene.get(n) ?? new Set()).add(b.farben.slice(i * 4, i * 4 + 3).join())); });
    expect(flecken(b).filter(f => f.punkte > 400 && toene.get(f.nr)!.size < 3)).toEqual([]);
  });
});

describe("Skelettbilder zusammen", () => {
  it("zeigen alle 206 Knochen und 28 Zähne, die Gehörknöchelchen im Bild vom Mittelohr", () => {
    const mittelohr = punkte(zeichneMittelohr({ auslenkung: 0, knoechel: true }));
    const fehlt = [...bekannt.values()].filter(k => !wo[k.id]);
    expect(fehlt.map(k => k.id).sort()).toEqual(["incus", "malleus", "stapes"]);
    expect(fehlt.filter(k => (mittelohr.get(k.id) ?? 0) < 12)).toEqual([]);
  });

  it("stimmen mit dem Verzeichnis überein, die größte Ansicht zuerst", () => {
    const soll: Record<string, string[]> = {};
    const zahl = new Map(IDS.map(id => [id, punkte(bilder.get(id)!)]));
    for (const t of bekannt.keys()) {
      const n = (id: string) => zahl.get(id)!.get(t) ?? 0;
      const da = IDS.filter(id => n(id) >= 12).sort((a, b) => n(b) - n(a) || (a < b ? -1 : 1));
      if (da.length) soll[t] = da;
    }
    expect(wo).toEqual(soll);
  });

  it("haben links und rechts richtig: von vorn liegt links rechts im Bild, von hinten links", () => {
    for (const teil of ["femur", "humerus", "os-parietale", "costa-7"]) {
      expect(mitte("skelett-vorn", teil, "links").x).toBeGreaterThan(mitte("skelett-vorn", teil, "rechts").x);
      expect(mitte("skelett-hinten", teil, "links").x).toBeLessThan(mitte("skelett-hinten", teil, "rechts").x);
    }
  });

  it("zeigen die Knochen in der richtigen Reihenfolge", () => {
    const y = (ansicht: string, ids: string[]) => ids.map(t => mitte(ansicht, t).y);
    const x = (ansicht: string, ids: string[]) => ids.map(t => mitte(ansicht, t).x);
    const steigt = (w: number[]) => expect([...w].sort((a, b) => a - b)).toEqual(w);
    // Wirbelsäule von oben nach unten
    const wirbel = [..."1234567"].map(n => `vertebra-c${n}`).concat(Array.from({ length: 12 }, (_, i) => `vertebra-t${i + 1}`), [..."12345"].map(n => `vertebra-l${n}`));
    steigt(y("wirbelsaeule-seite", [...wirbel, "os-sacrum", "os-coccygis"]));
    steigt(y("brustkorb-vorn", ["costa-1", "costa-3", "costa-5", "costa-7", "costa-12"]));
    // Zähne von der Mitte nach hinten (vorn ist im Bild oben) und auf der richtigen Seite
    for (const [ansicht, kiefer] of [["zaehne-oben", "superior"], ["zaehne-unten", "inferior"]]) {
      const reihe = ZAEHNE.map(z => z.id).filter(id => id.endsWith(kiefer));
      expect(reihe).toHaveLength(7);
      for (const seite of ["links", "rechts"] as const) {
        steigt(reihe.map(id => mitte(ansicht, id, seite).y));
        const nachAussen = reihe.map(id => mitte(ansicht, id, seite).x * ((seite === "links") === (ansicht === "zaehne-oben") ? 1 : -1));
        steigt(nachAussen);
      }
    }
    // Von vorn stehen die oberen Zähne über den unteren.
    expect(mitte("schaedel-vorn", "dens-caninus-superior").y).toBeLessThan(mitte("schaedel-vorn", "dens-caninus-inferior").y);
    // Linke Hand, Finger oben, Handfläche zu uns: Daumen links; auf dem Handrücken umgekehrt
    const finger = [1, 2, 3, 4, 5].map(n => `phalanx-distalis-manus-${n}`);
    steigt(x("hand-innen", finger));
    steigt(x("hand-ruecken", [...finger].reverse()));
    steigt(x("hand-innen", ["os-trapezium", "os-trapezoideum", "os-capitatum", "os-hamatum"]));
    steigt(x("hand-innen", ["os-scaphoideum", "os-lunatum", "os-triquetrum"]));
    steigt(y("hand-innen", ["phalanx-distalis-manus-3", "phalanx-media-manus-3", "phalanx-proximalis-manus-3", "os-metacarpale-3", "os-capitatum", "os-lunatum"]));
    // Linker Fuß von oben: Zehen oben, Kleinzehe außen (links im Bild)
    steigt(x("fuss-oben", [5, 4, 3, 2, 1].map(n => `phalanx-distalis-pedis-${n}`)));
    steigt(x("fuss-oben", ["os-cuneiforme-laterale", "os-cuneiforme-intermedium", "os-cuneiforme-mediale"]));
    steigt(y("fuss-oben", ["phalanx-distalis-pedis-1", "phalanx-proximalis-pedis-1", "os-metatarsale-1", "os-cuneiforme-mediale", "os-naviculare", "talus", "calcaneus"]));
  });

  it("zusammen bleiben unter 1,2 MB", async () => {
    const { statSync } = await import("node:fs");
    const summe = IDS.reduce((s, id) => s + statSync(`src/lib/anatomie/skelett/bilder/${id}.json`).size, 0);
    expect(summe).toBeLessThan(1.2e6);
  });
});

describe("Gruppen", () => {
  it("finden sich über die Ansicht und lohnen sich je nach Klasse zum Spielen", () => {
    expect(gruppeVon("hand-ruecken").id).toBe("hand");
    const namen = (klasse: 6 | 8 | 10) => GRUPPEN.filter(g => spielbar(g, klasse)).map(g => g.id);
    expect(namen(6)).toEqual(expect.arrayContaining(["skelett", "schaedel", "zaehne"]));
    expect(namen(6)).not.toContain("hand");
    expect(namen(10)).toEqual(expect.arrayContaining(["skelett", "schaedel", "wirbelsaeule", "brustkorb", "hand", "fuss"]));
  });
});
