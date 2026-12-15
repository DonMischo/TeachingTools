import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { gegnerDeck, trainerDrei, trainerSterne } from "@/lib/bestiarium/deck";
import { DINGE, KOEDER_REZEPTE, rezeptFehlt, schmieden, sortiment, verkaufen } from "@/lib/bestiarium/gegenstaende";
import { HUETER_RANG, TRAINER } from "@/lib/bestiarium/gegner";
import { istFinster } from "@/lib/bestiarium/licht";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { gebietStufe } from "@/lib/bestiarium/stufen";
import { DORFLEUTE } from "@/lib/bestiarium/welt";
import { REISE_STOFFE, ZUGAENGE, rufusHinweise, stoffAusQuelle, stoffErhalten, stoffQuelleText } from "@/lib/bestiarium/zugang";

const mit = (x: Partial<Stand>): Stand => ({ ...leererStand(), ...x });
const regionVon = (q: (typeof REISE_STOFFE)[number]["quelle"]) => ("trainer" in q ? q.trainer.split(":")[0] : q.verlies);

describe("Besondere Stoffe für den Reisebedarf", () => {
  it("jedes gefertigte Stück Reisebedarf braucht genau einen besonderen Stoff, den kein Händler führt und den man nicht verkauft", () => {
    const gefertigt = ZUGAENGE.filter(z => KOEDER_REZEPTE.some(r => r.ergebnis === z.ding)).map(z => z.ding);
    expect(REISE_STOFFE.map(r => r.fuer).sort()).toEqual(gefertigt.sort());
    const laeden = (["waren", "ausruestung", "schaetze", "grund"] as const).flatMap(l => sortiment(l));
    for (const r of REISE_STOFFE) {
      expect(KOEDER_REZEPTE.find(x => x.ergebnis === r.fuer)?.zutaten[r.stoff], r.stoff).toBe(1);
      expect(DINGE[r.stoff]?.einmalig, r.stoff).toBe(true);
      expect(laeden).not.toContain(r.stoff);
      expect(verkaufen(mit({ tasche: [r.stoff] }), r.stoff).tasche).toEqual([r.stoff]);
    }
  });
  it("die Quelle liegt in einem leichteren Gebiet als das Ziel, und Trainer gibt es dort wirklich", () => {
    for (const r of REISE_STOFFE) {
      const ziel = ZUGAENGE.find(z => z.ding === r.fuer)!.region;
      expect(gebietStufe(regionVon(r.quelle)), `${r.stoff} für ${ziel}`).toBeLessThan(gebietStufe(ziel));
      if ("trainer" in r.quelle) {
        expect(TRAINER[r.quelle.trainer], r.quelle.trainer).toBeDefined();
        const [region, id] = r.quelle.trainer.split(":");
        expect(DORFLEUTE[region]?.some(n => n.id === id), r.quelle.trainer).toBe(true);
      } else expect(HUETER_RANG[r.quelle.verlies]).toBeDefined();
    }
  });
  it("ohne den Stoff lässt sich das Stück nicht bauen, mit ihm schon; danach gibt die Quelle ihn nicht mehr", () => {
    const r = REISE_STOFFE.find(x => x.fuer === "moorschuhe")!;
    const rezept = KOEDER_REZEPTE.find(x => x.ergebnis === "moorschuhe")!;
    const gewoehnlich = Object.entries(rezept.zutaten).flatMap(([id, n]) => (id === r.stoff ? [] : Array(n).fill(id)));
    const ohne = mit({ taler: 100, tasche: gewoehnlich });
    expect(rezeptFehlt(ohne, rezept).map(f => f.id)).toEqual([r.stoff]);
    const { stand, stoff } = stoffErhalten(ohne, r.quelle);
    expect(stoff).toBe(r.stoff);
    expect(stoffErhalten(stand, r.quelle).stoff).toBeNull();                 // nicht doppelt
    const fertig = schmieden(stand, "moorschuhe");
    expect(fertig.tasche).toContain("moorschuhe");
    expect(stoffAusQuelle(fertig, r.quelle)).toBeNull();                     // gebaut: braucht man nicht mehr
    expect(stoffAusQuelle(mit({}), { trainer: "village:schmied" })).toBeNull(); // andere Trainer geben keinen
  });
  it("Rufus sagt, wo es die Stoffe gibt, und was schon da ist", () => {
    const leer = rufusHinweise(mit({}), "de");
    expect(leer.length).toBe(3);
    expect(leer.every(z => z.startsWith("📍"))).toBe(true);
    expect(leer.join(" ")).toContain("Finsterwald");
    const mitHarz = rufusHinweise(mit({ tasche: ["kiefernharz"] }), "de");
    expect(mitHarz[0]).toMatch(/^✅/);
    const alles = mit({ gefertigt: REISE_STOFFE.map(r => r.fuer) });
    expect(rufusHinweise(alles, "de")).toEqual([]);
    for (const r of REISE_STOFFE) expect(stoffQuelleText(r, "en").length).toBeGreaterThan(10);
  });
});

describe("Höhlen sind finster", () => {
  it("nur die Höhlen", () => {
    expect(istFinster("caves")).toBe(true);
    expect(["village", "forest", "mountains", undefined].map(istFinster)).toEqual([false, false, false, false]);
  });
});

describe("Wilde Wesen bauen ihr Deck wie ein Trainer ihrer Stufe", () => {
  it("es selbst ist dabei, Sterne und Dreisterne im Rahmen eines Trainers", () => {
    for (const k of KARTEN.filter(x => x.region === "forest" && x.sterne >= 2).slice(0, 8)) for (const rang of [1, 2, 3]) {
      const d = gegnerDeck("forest", k.id, false, rang, undefined, 12, undefined, 1, 0, 0.5);
      expect(d).toContain(k.id);
      const sterne = d.reduce((n, id) => n + (KARTEN.find(x => x.id === id)?.sterne ?? 0), 0);
      expect(sterne).toBeLessThanOrEqual(Math.round(d.length * Math.min(3, trainerSterne(rang, 0.5))));
      expect(d.filter(id => KARTEN.find(x => x.id === id)?.sterne === 3).length).toBeLessThanOrEqual(Math.max(trainerDrei(rang, 0.5, d.length), k.sterne === 3 ? 1 : 0));
      expect(gegnerDeck("forest", k.id, false, rang, undefined, 12, undefined, 1, 0, 0.5)).toEqual(d);   // fest
    }
  });
});
