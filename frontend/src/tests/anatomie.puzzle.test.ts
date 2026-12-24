/** Puzzle: jeder Brettpunkt hat einen Besitzer, fertig ist genau das Brett, Toleranz, Spiegel, Runde. */
import { describe, expect, it } from "vitest";
import { baue, toleranz, versuch, zusammensetzen, type Puzzle } from "@/lib/anatomie/puzzle/brett";
import { KITS, stueckName, type KitId } from "@/lib/anatomie/puzzle/kits";
import { ladePuzzle } from "@/lib/anatomie/puzzle/laden";
import { anfang, bilanz, zug } from "@/lib/anatomie/puzzle/runde";

const daten = new Map(await Promise.all(KITS.map(async k => {
  const [brett, bilder] = await ladePuzzle(k.ansicht);
  return [k.id, { kit: k, bilder, puzzle: baue(k, brett, bilder) }] as const;
})));
const p = (id: KitId): Puzzle => daten.get(id)!.puzzle;
const ohneBesitzer = (q: Puzzle) => q.brett.ids.reduce((n, id, i) => n + (id && !q.eigner[i] ? 1 : 0), 0);

describe.each(KITS.map(k => k.id))("Bausatz %s", id => {
  const { kit, bilder, puzzle } = daten.get(id)!;

  it("nimmt jedes Bild genau einmal und hat für alles Namen", () => {
    expect(puzzle.lagen.map(l => l.id)).toEqual(bilder.map(b => b.id));
    for (const gruppe of Object.values(kit.gruppen ?? {})) for (const s of gruppe) expect(bilder.map(b => b.id)).toContain(s);
    const gruppiert = Object.values(kit.gruppen ?? {}).flat();
    if (kit.gruppen) expect(gruppiert.sort()).toEqual(bilder.map(b => b.id).sort());
    expect(puzzle.stuecke.has(kit.start)).toBe(true);
    for (const s of puzzle.stuecke.keys()) {
      for (const namen of ["alltag", "fach"] as const) {
        const n = stueckName(s, namen);
        expect(n.name && n.text).toBeTruthy();
      }
    }
  });

  it("kennt die Besitzer der Brettpunkte und ist fertig gleich dem Brett", () => {
    // nur beim Schädel: die kleinen Knochen der Augenhöhle
    expect(ohneBesitzer(puzzle)).toBeLessThan(id === "schaedel" ? 600 : 1);
    expect(zusammensetzen(puzzle, new Set(puzzle.stuecke.keys()), { vorlage: true })).toEqual(puzzle.brett.farben);
  });
});

it("malt unfertig nur, was gesetzt ist, mit den Farben des Bretts, wo es vorn liegt", () => {
  const q = p("fuss");
  const farben = zusammensetzen(q, new Set(["calcaneus"]));
  const fersenbein = q.lagen.find(l => l.id === "calcaneus")!;
  const bei = (f: Uint8ClampedArray, i: number) => [...f.subarray(i * 4, i * 4 + 4)];
  let verdeckt = 0;
  q.eigner.forEach((e, i) => {
    if (e === "calcaneus") expect(bei(farben, i)).toEqual(bei(q.brett.farben, i));
    if (e !== "talus" || !q.stuecke.get("calcaneus")!.maske.ids[i]) return;
    const x = (i % q.brett.breite) - fersenbein.x, y = Math.floor(i / q.brett.breite) - fersenbein.y;
    expect(bei(farben, i)).toEqual(bei(fersenbein.bild.farben, y * fersenbein.bild.breite + x));
    verdeckt++;
  });
  expect(verdeckt).toBeGreaterThan(1000);
});

it("hat die verlangten Stückzahlen", () => {
  expect(KITS.map(k => p(k.id).stuecke.size)).toEqual([14, 33, 18, 17, 9]);
});

it("zeigt ohne Vorlage nur Gesetztes, mit Vorlage den Schattenriss", () => {
  const belegt = (f: Uint8ClampedArray) => f.filter((v, i) => i % 4 === 3 && v > 0).length;
  const brett = belegt(p("hand").brett.farben);
  expect(belegt(zusammensetzen(p("hand"), new Set()))).toBe(0);
  expect(belegt(zusammensetzen(p("hand"), new Set(), { vorlage: true }))).toBe(brett);
  const eins = belegt(zusammensetzen(p("hand"), new Set(["os-capitatum"])));
  expect(eins).toBeGreaterThan(300);
  expect(eins).toBeLessThan(brett / 10);
});

describe("Ein Wurf", () => {
  const femur = p("knochen").stuecke.get("femur-links")!;
  const { x, y } = femur.mitte;

  it("zählt innerhalb der Toleranz, schwer etwas großzügiger", () => {
    const wurf = (ab: number, schwer: boolean) => versuch(p("knochen"), "femur-links", x, y + ab, schwer, false).art;
    expect(wurf(14, false)).toBe("richtig");
    expect(wurf(16, false)).toBe("daneben");
    expect(wurf(16, true)).toBe("richtig");
    expect(toleranz(true)).toBe(18);
  });

  it("zählt getippt auch auf dem Schaft, gezogen nicht", () => {
    const { ids, breite } = femur.maske;
    const unten = [...ids.keys()].filter(i => ids[i] && Math.floor(i / breite) === Math.round(y) + 50)[0];
    const [px, py] = [unten % breite, Math.floor(unten / breite)];
    expect(versuch(p("knochen"), "femur-links", px, py, false, true).art).toBe("richtig");
    expect(versuch(p("knochen"), "femur-links", px, py, false, false).art).toBe("daneben");
  });

  it("merkt die falsche Bildseite und sagt sonst die Richtung", () => {
    const gegen = p("knochen").stuecke.get("femur-rechts")!.mitte;
    expect(gegen.x).toBeLessThan(x); // seine linke Seite liegt rechts im Bild
    expect(versuch(p("knochen"), "femur-links", gegen.x, gegen.y, false, false).art).toBe("spiegel");
    expect(versuch(p("knochen"), "femur-links", x, y + 100, false, false)).toEqual({ art: "daneben", richtung: "weiter oben" });
    expect(versuch(p("knochen"), "femur-links", x - 100, y, false, false)).toEqual({ art: "daneben", richtung: "weiter rechts im Bild" });
  });
});

it("führt die Runde: Startstück zählt nicht, Fehler verderben den ersten Versuch", () => {
  let r = anfang(["a", "b", "c", "d"], "a", () => 0);
  expect([...r.haufen].sort()).toEqual(["b", "c", "d"]);
  expect(r.gesetzt).toEqual(["a"]);
  r = zug(r, "b", false);
  for (const id of ["b", "c", "d"]) r = zug(r, id, true);
  expect(r.haufen).toEqual([]);
  expect(bilanz(r)).toEqual({ gesamt: 3, erste: 2, muehsam: ["b"] });
});
