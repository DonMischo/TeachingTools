/** Gehirn-Blatt: Stationen und Bilder passen zusammen, Rindenanteile, Auftrieb und Stoß-Modell. */
import { beforeAll, describe, expect, it } from "vitest";
import { entpacke, nummern, type GerendertesBild } from "@/lib/anatomie/bild";
import { GEWICHT_IM_WASSER, handZuRumpf, SITUATIONEN, stoss, STUECKE, TAETIGKEITEN, type Blick } from "@/lib/anatomie/gehirn/arbeit";
import { mitArealen, zeigeStation } from "@/lib/anatomie/gehirn/bildGehirn";
import { zeichneKopf, zeichneSchichten } from "@/lib/anatomie/gehirn/bildHuellen";
import { markiere, zeichneKreuzung, zeichneRinde, type Stueck } from "@/lib/anatomie/gehirn/bildRinde";
import links from "@/lib/anatomie/organe/bilder/gehirn-links.json";
import mitte from "@/lib/anatomie/organe/bilder/gehirn-mitte.json";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const bekannt = new Set(TEILE.map(t => t.id));
const unbekannt = (b: PixelBild) => b.teile.map(t => t.teil).filter(t => !bekannt.has(t));
const punkte = (b: PixelBild, nrs: number[]) => b.ids.reduce((n, id) => n + (nrs.includes(id) ? 1 : 0), 0);

let ansichten: Record<Blick, PixelBild>;
beforeAll(async () => {
  const lade = async (j: unknown) => entpacke((j as GerendertesBild[])[0]);
  ansichten = { links: mitArealen(await lade(links), "links"), mitte: mitArealen(await lade(mitte), "mitte") };
});

describe("Wer macht was?", () => {
  it("jede sichtbare Station und jede Spielfrage ist in ihrer Ansicht zu treffen", () => {
    const sichtbar = [...TAETIGKEITEN.flatMap(t => t.stationen).filter(s => !s.innen), ...SITUATIONEN.map(s => ({ teil: s.teil, blick: "links" as const }))];
    for (const s of sichtbar) expect(punkte(ansichten[s.blick], nummern(ansichten[s.blick], s.teil)), s.teil).toBeGreaterThan(80);
    for (const t of TAETIGKEITEN) {
      expect(t.stationen.length).toBeGreaterThanOrEqual(4);
      expect(t.stationen.length).toBeLessThanOrEqual(6);
      for (const s of t.stationen) expect(bekannt.has(s.teil), s.teil).toBe(true);
    }
  });

  it("die aktive Stelle ändert die Farben, nie die Nummern", () => {
    const [a, b] = TAETIGKEITEN[0].stationen;
    const bild = zeigeStation(ansichten.links, b, [a], a, 1);
    expect(bild.ids).toBe(ansichten.links.ids);
    expect(bild.farben).not.toEqual(ansichten.links.farben);
    expect(unbekannt(ansichten.links)).toEqual([]);
  });
});

describe("Rindenkarte", () => {
  it("Anteile ergeben 100 und zeigen viel Platz für Hände und Lippen", () => {
    const von = (n: string) => STUECKE.find(s => s.name === n)!;
    for (const a of ["fuehlen", "bewegen"] as const) {
      expect(STUECKE.reduce((n, s) => n + s[a], 0)).toBe(100);
      expect(handZuRumpf(a)).toBeGreaterThan(3);
      expect(von("Lippen")[a] + von("Kiefer und Zunge")[a]).toBeGreaterThan(von("Rumpf")[a] + von("Bein")[a]);
    }
    expect(von("Rumpf").bewegen).toBeLessThan(von("Rumpf").fuehlen);
    for (const n of ["Finger", "Daumen", "Lippen"]) expect(von(n).bewegen).toBeGreaterThan(von(n).fuehlen);
  });

  it("jedes Stück ist im Bild, Finger breiter als der Rumpf, und lässt sich hervorheben", () => {
    const bild = zeichneRinde("bewegen");
    const flaeche = STUECKE.map((_, k) => punkte(bild, bild.teile.flatMap((t: Stueck, i) => (t.abschnitt === k ? [i + 1] : []))));
    expect(Math.min(...flaeche)).toBeGreaterThan(20);
    expect(flaeche[5]).toBeGreaterThan(flaeche[2] * 2);
    expect(markiere(bild, 5).farben).not.toEqual(bild.farben);
    expect(unbekannt(bild)).toEqual([]);
    expect(unbekannt(zeichneKreuzung(0))).toEqual([]);
  });
});

describe("Verpackung", () => {
  it("im Hirnwasser drücken nur etwa 45 g", () => {
    expect(GEWICHT_IM_WASSER).toBeGreaterThan(40);
    expect(GEWICHT_IM_WASSER).toBeLessThan(50);
  });

  it("mit Hirnwasser bleibt das Gehirn frei, ohne stößt es an; beides kommt zur Ruhe", () => {
    const weit = (w: number[]) => Math.max(...w.map(Math.abs));
    expect(weit(stoss(true))).toBeLessThan(0.5);
    expect(weit(stoss(false))).toBe(1);
    for (const w of [stoss(true), stoss(false)]) expect(Math.abs(w[w.length - 1])).toBeLessThan(0.05);
  });

  it("der Kopf zeigt dasselbe Gehirn; nur ohne Hirnwasser rutscht es weit", async () => {
    const roh = await entpacke((links as unknown as GerendertesBild[])[0]);
    // vorderster Punkt des Großhirns
    const vorn = (b: PixelBild) => Math.min(...[...b.ids.keys()].filter(i => b.ids[i] > 0 && b.teile[b.ids[i] - 1].teil === "cortex-cerebri").map(i => i % b.breite));
    const ruhe = zeichneKopf(roh, true, 0);
    expect(unbekannt(ruhe)).toEqual([]);
    expect(vorn(ruhe) - vorn(zeichneKopf(roh, true, Math.max(...stoss(true))))).toBeLessThanOrEqual(2);
    expect(vorn(ruhe) - vorn(zeichneKopf(roh, false, 1))).toBeGreaterThanOrEqual(5);
  });

  it("zeigt die Schichten von außen nach innen", () => {
    const bild = zeichneSchichten();
    expect(unbekannt(bild)).toEqual([]);
    const oben = (t: string) => Math.floor(bild.ids.findIndex((id, i) => i % 320 === 160 && id > 0 && bild.teile[id - 1].teil === t) / 320);
    const reihe = ["integumentum-capitis", "calvaria", "dura-mater", "arachnoidea-mater", "liquor-cerebrospinalis", "pia-mater", "cortex-cerebri", "substantia-alba"].map(oben);
    expect(reihe).toEqual([...reihe].sort((a, b) => a - b));
  });
});
