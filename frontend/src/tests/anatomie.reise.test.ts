import { describe, expect, it } from "vitest";
import { ANFANG, AUFTRAEGE, KREUZUNGEN, LUNGENRUNDE, START, ZIELE, kreuzung, linie, route, ziel } from "@/lib/anatomie/reise/netz";
import { teil } from "@/lib/anatomie/teile";


describe("Reise eines Blutkörperchens: Adernetz", () => {
  it("führt jede Abzweigung zu einer Kreuzung oder einem Ziel und nennt nur bekannte Adern", () => {
    for (const w of KREUZUNGEN.flatMap(k => k.wahl)) {
      expect(kreuzung(w.zu) ?? ziel(w.zu), w.zu).toBeTruthy();
      expect(teil(w.ader), w.ader).toBeTruthy();
    }
  });

  it("erreicht jedes Ziel auf genau einem Weg", () => {
    for (const z of ZIELE) {
      expect(route(z.id), z.id).not.toBeNull();
      expect(KREUZUNGEN.flatMap(k => k.wahl).filter(w => w.zu === z.id), z.id).toHaveLength(1);
    }
    expect(AUFTRAEGE.every(a => ziel(a))).toBe(true);
    expect(route("nirgends", START)).toBeNull();
  });

  it("schließt jede Runde: Herz, Organ, rechter Vorhof, Lunge, linke Kammer", () => {
    for (const z of ZIELE) {
      const hin = [...ANFANG, ...route(z.id)!.map(w => w.strecke)], ganz = linie([...hin, ...z.heim, ...LUNGENRUNDE]);
      // Zwischen Arterien-Ende und Venen-Anfang liegt das Kapillarnetz: Dort ist die Stelle dieselbe.
      const an = linie(hin).at(-1)!, ab = linie(z.heim)[0];
      expect(Math.hypot(an[0] - ab[0], an[1] - ab[1]), z.id).toBeLessThan(18);
      expect(linie(z.heim).at(-1), z.id).toEqual([expect.closeTo(132, -1), expect.closeTo(150, -1)]);
      expect(ganz.at(-1), z.id).toEqual([156, 163]);
      // Mündungen liegen dicht an der nächsten Ader
      for (const [i, s] of z.heim.slice(1).entries())
        expect(Math.min(...linie([s]).map(q => Math.hypot(q[0] - linie([z.heim[i]]).at(-1)![0], q[1] - linie([z.heim[i]]).at(-1)![1]))), `${z.id} ${s}`).toBeLessThan(12);
    }
  });

  it("schickt das Darmblut als einziges durch die Pfortader und die Leber", () => {
    expect(ZIELE.filter(z => z.heim.includes("v-pfortader")).map(z => z.id)).toEqual(["darm"]);
    expect(ziel("darm")!.heim).toEqual(["v-pfortader", "v-leber", "v-cava-inferior"]);
  });
});
