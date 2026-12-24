/** Gerenderte Bilder der Organe, Adern und Nerven: jeder sichtbare Punkt hat einen Namen, jedes Teil ist irgendwo gut zu sehen. */
import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ADERN_SAMMLUNG, NERVEN_SAMMLUNG } from "@/lib/anatomie/adern/ansichten";
import { nummern } from "@/lib/anatomie/bild";
import { NACHGEBAUT_ADERN } from "@/lib/anatomie/gefaesse";
import { NACHGEBAUT_NERVEN } from "@/lib/anatomie/nerven";
import { NACHGEBAUT_ORGANE } from "@/lib/anatomie/organe";
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { ansichtVon, type Sammlung, type SchichtBild } from "@/lib/anatomie/sammlung";
import { teil } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const SAMMLUNGEN: [string, Sammlung, string][] = [
  ["Organe", ORGAN_SAMMLUNG, "organe"], ["Adern", ADERN_SAMMLUNG, "adern"], ["Nerven", NERVEN_SAMMLUNG, "adern"],
];
const ansichten = SAMMLUNGEN.flatMap(([, s, ordner]) => s.gruppen.flatMap(g => g.ansichten.map(a => ({ a, s, ordner }))));
const bilder = new Map<string, SchichtBild[]>(await Promise.all(ansichten.map(async ({ a, s }) => [a.id, await s.lade(a.id)] as const)));

const punkte = (b: PixelBild) => {
  const jeNr = new Uint32Array(b.teile.length + 1);
  for (const id of b.ids) jeNr[id]++;
  const m = new Map<string, number>();
  b.teile.forEach((t, i) => m.set(t.teil, (m.get(t.teil) ?? 0) + jeNr[i + 1]));
  return m;
};
const zahl = new Map([...bilder.values()].flat().map(s => [s.id, punkte(s.bild)]));
/** Mitte eines Teils in einer Schicht */
const mitte = (ort: string, id: string, seite?: "links" | "rechts") => {
  const { bild } = bilder.get(ansichtVon(ort))!.find(s => s.id === ort)!;
  const nr = new Set(nummern(bild, id, seite));
  let x = 0, y = 0, n = 0;
  bild.ids.forEach((k, i) => { if (nr.has(k)) { x += i % bild.breite; y += Math.floor(i / bild.breite); n++; } });
  expect(n, `${id} in ${ort}`).toBeGreaterThan(0);
  return { x: x / n, y: y / n };
};
const steigt = (w: number[]) => expect([...w].sort((a, b) => a - b)).toEqual(w);
const x = (ort: string, ids: string[]) => ids.map(id => mitte(ort, id).x);
const y = (ort: string, ids: string[]) => ids.map(id => mitte(ort, id).y);

describe.each(ansichten.map(({ a }) => [a.id, a] as const))("Bild %s", (id, a) => {
  const schichten = bilder.get(id)!;

  it("hat zu jeder Schicht einen Namen, alle Schichten sind gleich groß", () => {
    expect(schichten.map(s => s.id)).toEqual(a.stufen!.map((_, i) => `${id}-${i + 1}`));
    expect(new Set(schichten.map(s => `${s.bild.breite}×${s.bild.hoehe}`)).size).toBe(1);
  });

  it("nennt jeden sichtbaren Punkt und gibt nur paarigen Teilen eine Seite", () => {
    for (const { id: ort, bild } of schichten) {
      expect(bild.ids.reduce((m, n) => Math.max(m, n), 0), ort).toBe(bild.teile.length);
      expect(bild.teile.filter(t => !teil(t.teil)), ort).toEqual([]);
      expect(bild.teile.filter(t => (teil(t.teil).anzahl === 2) !== !!t.seite), ort).toEqual([]);
      expect(bild.ids.every((n, i) => (n > 0) === (bild.farben[i * 4 + 3] === 255)), ort).toBe(true);
    }
  });
});

describe.each(SAMMLUNGEN)("%s zusammen", (_, s, ordner) => {
  const ids = s.gruppen.flatMap(g => g.ansichten.map(a => a.id));

  it("zeigen jedes benannte Teil gut antippbar in mindestens einer Ansicht", () => {
    expect(s.teile.filter(t => !s.wo[t.id]).map(t => t.id)).toEqual([]);
    expect(s.teile.map(t => [t.id, zahl.get(s.wo[t.id]![0])!.get(t.id)!] as const).filter(([, n]) => n < 30)).toEqual([]);
  });

  it("stimmen mit dem Verzeichnis überein: je Ansicht die Schicht, in der ein Teil am größten ist", () => {
    for (const t of s.teile) {
      const beste = ids.map(id => bilder.get(id)!.map(b => ({ ort: b.id, n: zahl.get(b.id)!.get(t.id) ?? 0 })).reduce((a, b) => (b.n > a.n ? b : a)))
        .filter(b => b.n >= 12).sort((a, b) => b.n - a.n || (a.ort < b.ort ? -1 : 1));
      expect(s.wo[t.id], t.id).toEqual(beste.map(b => b.ort));
    }
  });

  it("beschriften keine Knochen und lohnen sich zum Spielen", () => {
    for (const b of ids.flatMap(id => bilder.get(id)!)) {
      expect(b.bild.teile.filter(t => teil(t.teil).system === "skelett" && !b.ohne.includes(t.teil)), b.id).toEqual([]);
    }
    // In Klasse 6 sind erst wenige Nerven beschriftet, das Spiel mit Nerven beginnt in Klasse 8.
    for (const klasse of s === NERVEN_SAMMLUNG ? [8, 10] as const : [6, 8, 10] as const) expect(s.gruppen.filter(g => s.spielbar(g, klasse)).length, `Klasse ${klasse}`).toBeGreaterThan(0);
  });

  it("bleiben unter 3 MB", () => {
    expect(ids.reduce((n, id) => n + statSync(`src/lib/anatomie/${ordner}/bilder/${id}.json`).size, 0)).toBeLessThan(3e6);
  });
});

describe("Lage der Organe", () => {
  it("stimmt von vorn und von hinten", () => {
    // Von vorn liegt die linke Körperseite rechts im Bild.
    steigt(x("rumpf-vorn-3", ["vesica-biliaris", "gaster"]));
    steigt(x("rumpf-vorn-4", ["duodenum", "splen"]));
    steigt(y("rumpf-vorn-2", ["pulmo", "hepar", "intestinum-tenue", "vesica-urinaria"]));
    expect(mitte("rumpf-vorn-5", "ren", "links").x).toBeGreaterThan(mitte("rumpf-vorn-5", "ren", "rechts").x);
    expect(mitte("rumpf-hinten-2", "ren", "links").x).toBeLessThan(mitte("rumpf-hinten-2", "ren", "rechts").x);
    // Die rechte Niere liegt tiefer als die linke.
    expect(mitte("harnwege-vorn-2", "ren", "rechts").y).toBeGreaterThan(mitte("harnwege-vorn-2", "ren", "links").y);
  });

  it("ordnet Herzräume, Klappen, Darm und Hirnlappen richtig", () => {
    steigt(x("herz-schnitt-1", ["atrium-dextrum", "ventriculus-sinister"]));
    steigt(y("herz-vorn-1", ["arcus-aortae", "atrium-dextrum", "vena-cava-inferior"]));
    steigt(x("darm-vorn-2", ["colon-ascendens", "colon-descendens"]));
    steigt(y("darm-vorn-2", ["colon-transversum", "colon-ascendens", "caecum", "rectum"]));
    steigt(x("gehirn-links-1", ["lobus-frontalis", "gyrus-praecentralis", "gyrus-postcentralis", "lobus-parietalis", "lobus-occipitalis"]));
    steigt(y("gehirn-mitte-1", ["corpus-callosum", "mesencephalon", "pons", "medulla-oblongata"]));
  });

  it("gibt dem rechten Lungenflügel drei Lappen und dem linken zwei", () => {
    const lappen = (ansicht: string) => bilder.get(ansicht)![0].bild.teile.map(t => t.teil).sort();
    expect(lappen("lunge-rechts-aussen")).toEqual(["lobus-inferior-pulmonis", "lobus-medius-pulmonis", "lobus-superior-pulmonis"]);
    expect(lappen("lunge-links-aussen")).toEqual(["lobus-inferior-pulmonis", "lobus-superior-pulmonis"]);
  });
});

describe("Lage der Adern und Nerven", () => {
  it("stimmt am ganzen Körper", () => {
    steigt(y("adern-koerper-vorn-3", ["arteria-carotis-communis", "arteria-brachialis", "arteria-iliaca-communis", "arteria-femoralis", "arteria-tibialis-anterior"]));
    steigt(y("nerven-koerper-hinten-2", ["plexus-brachialis", "nervus-ischiadicus", "nervus-tibialis"]));
    expect(mitte("adern-koerper-vorn-1", "vena-saphena-magna", "links").x).toBeGreaterThan(mitte("adern-koerper-vorn-1", "vena-saphena-magna", "rechts").x);
  });

  it("stimmt an Arm und Hand", () => {
    // Linker Unterarm, Handfläche nach vorn: Daumenseite rechts im Bild
    steigt(x("adern-unterarm-3", ["arteria-ulnaris", "arteria-radialis"]));
    steigt(x("nerven-unterarm-1", ["nervus-ulnaris", "nervus-medianus"]));
  });
});

describe("Nachgebaute Teile", () => {
  it("haben alle einen Eintrag", () => {
    expect([...NACHGEBAUT_ORGANE, ...NACHGEBAUT_ADERN, ...NACHGEBAUT_NERVEN].filter(id => !teil(id))).toEqual([]);
  });
});
