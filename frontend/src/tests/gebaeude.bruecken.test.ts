import { describe, expect, it } from "vitest";
import { ZELLE, baueFreiPlan, bruckenPflicht, feldMitte, freiWeg, istFrei, type FreiEbene } from "@/lib/gebaeude/frei";

const ebene = (bruecken: FreiEbene["bruecken"]) => ({ bruecken });

describe("Wege über Brücken: geradeaus über das ganze Deck", () => {
  it("konstruiert: der Zickzack auf dem Deck wird durch zwei Punkte hinter den Enden ersetzt", () => {
    const b = { x: 20, y: 20, winkel: 0.6, lang: 7 };
    const ux = Math.cos(b.winkel), uz = Math.sin(b.winkel);
    const cx = b.x * ZELLE, cz = b.y * ZELLE;
    const P = (t: number, s: number): [number, number] => [cx + ux * t * ZELLE - uz * s * ZELLE, cz + uz * t * ZELLE + ux * s * ZELLE];
    const pfad = [P(-9, 2), P(-6, 1.5), P(-3, 1), P(0, 1.5), P(3, 1), P(5, -2), P(7, -3), P(9, -5)];
    const r = bruckenPflicht(ebene([b]), pfad);
    expect(r.pflicht).toHaveLength(2);
    const [A, B] = r.pflicht;
    expect(A[0]).toBeCloseTo(cx - ux * 4 * ZELLE); expect(A[1]).toBeCloseTo(cz - uz * 4 * ZELLE);
    expect(B[0]).toBeCloseTo(cx + ux * 4 * ZELLE); expect(B[1]).toBeCloseTo(cz + uz * 4 * ZELLE);
    const i = r.pfad.indexOf(A), j = r.pfad.indexOf(B);
    expect(i).toBeGreaterThan(-1); expect(j).toBe(i + 1);   // nichts dazwischen: gerade über die Achse
    expect(r.pfad[0]).toEqual(pfad[0]); expect(r.pfad[r.pfad.length - 1]).toEqual(pfad[pfad.length - 1]);
  });
  it("in Gegenrichtung genauso (Eingang und Ausgang vertauscht)", () => {
    const b = { x: 20, y: 20, winkel: 2.2, lang: 7 };
    const ux = Math.cos(b.winkel), uz = Math.sin(b.winkel), cx = b.x * ZELLE, cz = b.y * ZELLE;
    const P = (t: number, s: number): [number, number] => [cx + ux * t * ZELLE - uz * s * ZELLE, cz + uz * t * ZELLE + ux * s * ZELLE];
    const r = bruckenPflicht(ebene([b]), [P(8, 1), P(5, 1), P(0, 0.5), P(-5, 1), P(-8, 3)]);
    const [A, B] = r.pflicht;
    expect(Math.hypot(A[0] - P(4, 0)[0], A[1] - P(4, 0)[1])).toBeLessThan(1e-6);   // zuerst das Ende, an dem man auftritt
    expect(Math.hypot(B[0] - P(-4, 0)[0], B[1] - P(-4, 0)[1])).toBeLessThan(1e-6);
  });
  it("beginnt oder endet der Weg auf der Brücke oder kreuzt er sie nicht, bleibt er wie er ist", () => {
    const b = { x: 20, y: 20, winkel: 0, lang: 7 };
    const cx = b.x * ZELLE, cz = b.y * ZELLE;
    const auf: [number, number][] = [[cx - 8, cz], [cx - 3, cz], [cx, cz]];
    expect(bruckenPflicht(ebene([b]), auf)).toEqual({ pfad: auf, pflicht: [] });
    const neben: [number, number][] = [[cx - 8, cz + 12], [cx + 8, cz + 12]];
    expect(bruckenPflicht(ebene([b]), neben)).toEqual({ pfad: neben, pflicht: [] });
    expect(bruckenPflicht(ebene(undefined), auf).pfad).toEqual(auf);
  });
  it("auf echten Karten: Wege über jede Brücke laufen über beide Pflichtpunkte, und die liegen auf Land", () => {
    let n = 0;
    for (const art of ["bach", "hoehlebach"] as const) for (let seed = 1; seed <= 25; seed++) {
      const e = baueFreiPlan([5], seed, [art]).ebenen[0];
      for (const b of e.bruecken ?? []) {
        const ux = Math.cos(b.winkel), uy = Math.sin(b.winkel);
        const feld = (t: number, s: number): [number, number] => [Math.floor(b.x + ux * t - uy * s), Math.floor(b.y + uy * t + ux * s)];
        const von = feld(-7, 0.8), nach = feld(7, -0.8);
        if (!istFrei(e, feldMitte(von[0]), feldMitte(von[1])) || !istFrei(e, feldMitte(nach[0]), feldMitte(nach[1]))) continue;
        const weg = freiWeg(e, von, nach).map(([x, y]): [number, number] => [feldMitte(x), feldMitte(y)]);
        if (!weg.length) continue;
        const r = bruckenPflicht(e, weg);
        if (!r.pflicht.length) continue;
        n++;
        expect(r.pflicht).toHaveLength(2);
        for (const [x, z] of r.pflicht) expect(e.wasser?.[Math.floor(z / ZELLE) * e.b + Math.floor(x / ZELLE)] ?? 0, `seed ${seed} ${art}`).toBe(0);
      }
    }
    expect(n).toBeGreaterThan(10);
  });
});
