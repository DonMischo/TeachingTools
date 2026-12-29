// Aufstellung der Menge: niemand geht verloren, Farbige sind genau das Ergebnis, alle stehen auf dem Hof.
import { describe, expect, it } from "vitest";
import { abfrage, beantwortbar, einzelne, EIS, gruppen, HAENDE, kleinste, MERKMALE, mische, MONATE, OFFEN, START, TIERE, vergroebere, WEGE, wenigste, ZIEL_K, type Angaben, type Schutz } from "@/lib/akte/anonym";
import { choreo, haeufchen, HOCH, QUER, ringeMoeglich, UMFRAGE, type Choreo, type Hof } from "@/lib/akte/choreo";
import { FEST, HINWEISE } from "@/lib/akte/fall";
import { frage } from "@/lib/akte/sql/rechnen";

const drauf = (c: Choreo, h: Hof, n: number) => { expect(c.plaetze).toHaveLength(n); expect(new Set(c.plaetze.map(p => p.id)).size).toBe(n); for (const p of c.plaetze) { expect(Math.abs(p.x)).toBeLessThanOrEqual(h.b / 2); expect(Math.abs(p.z)).toBeLessThanOrEqual(h.t / 2); } };
const FRAGEN = [...HINWEISE.map(h => h.ziel.muster), "SELECT * FROM gaeste", "SELECT * FROM staende", "SELECT * FROM besuche", "SELECT klasse, COUNT(*) FROM gaeste GROUP BY klasse", "SELECT staende.name, COUNT(*) FROM gaeste JOIN besuche ON gaeste.gast_id = besuche.gast_id JOIN staende ON besuche.stand_id = staende.stand_id GROUP BY staende.name", "SELECT * FROM gaeste WHERE klasse = 99", "SELECT * FROM gaeste ORDER BY groesse LIMIT 3", "SELECT COUNT(*) FROM gaeste"];

describe.each([["quer", QUER], ["hochkant", HOCH]] as const)("Hof %s", (_, hof) => {
  it.each(FRAGEN)("%s", s => { const e = frage(FEST, s), c = choreo(FEST, e, hof); drauf(c, hof, 60); const drin = new Set(e.zeilen.flatMap(z => z.herkunft.gaeste ?? []).map(i => Number(FEST.tabellen[0].zeilen[i].gast_id))); expect(new Set(c.plaetze.filter(p => p.drin).map(p => p.id))).toEqual(drin); });
  it("ohne Frage stehen alle herum", () => { const c = choreo(FEST, null, hof); drauf(c, hof, 60); expect(c.plaetze.every(p => p.drin)).toBe(true); });
  it("Ringe: jede Person steht in der Lage, die zu ihr passt", () => {
    for (const s of ["SELECT * FROM gaeste WHERE kopf = 'Kappe' AND shirt = 'blau'", HINWEISE[1].ziel.muster, "SELECT * FROM gaeste WHERE NOT kopf = 'Kappe' OR klasse = 7"]) {
      const e = frage(FEST, s); expect(ringeMoeglich(e)).toBe(true); const c = choreo(FEST, e, hof, { ringe: true }); drauf(c, hof, 60);
      for (const p of c.plaetze) { const m = c.ringe.reduce((a, r, k) => a | (Math.hypot(p.x - r.x, p.z - r.z) < r.r ? 1 << k : 0), 0); expect(c.lagen[m], `${s} Nr. ${p.id}`).toBe(p.drin); }
    }
  });
  it("Häufchen fassen alle 240, offen und geschützt", () => { const l = mische(START, .5, .5); for (const s of [OFFEN, { weg: "genau", minuten: "grob", monat: "weg", eis: "weg", tier: "weg", hand: "weg" } as Schutz]) { const db = vergroebere(l.zeilen, s); drauf(haeufchen(gruppen(db), hof, ZIEL_K), hof, 240); } drauf(choreo(vergroebere(l.zeilen, OFFEN), null, hof, { leute: UMFRAGE }), hof, 240); });
});
it("keine Ringe, wenn die Abfrage gar keine Leute kennt", () => expect(ringeMoeglich(frage(FEST, HINWEISE[4].ziel.muster))).toBe(false));
it("ORDER BY stellt der Größe nach von links nach rechts auf", () => { const c = choreo(FEST, frage(FEST, HINWEISE[3].ziel.muster), QUER), g = c.plaetze.filter(p => p.drin).sort((a, b) => a.x - b.x).map(p => Number(FEST.tabellen[0].zeilen[p.id - 1].groesse)); expect(g).toEqual([...g].sort((a, b) => b - a)); });
it("ein Zettel je Zeile im Ergebnis", () => { const e = frage(FEST, HINWEISE[6].ziel.muster), c = choreo(FEST, e, QUER); expect(c.plaetze.reduce((a, p) => a + p.stapel, 0)).toBe(e.zeilen.reduce((a, z) => a + z.anzahl, 0)); });

describe("Anonym?", () => {
  const alle: Angaben[] = []; for (const weg of WEGE) for (const minuten of [1, 15, 16, 60]) for (const hand of HAENDE) alle.push({ weg, minuten, hand, monat: MONATE[(minuten + weg.length) % 12], eis: EIS[minuten % 6], tier: TIERE[weg.length % 5] });
  it("die eigene Zeile bleibt bei jeder Abfrage dabei, und jede Angabe grenzt weiter ein", () => { const l = mische(alle[5], .3, .9), db = vergroebere(l.zeilen, OFFEN); let n = 240; const b: (keyof Angaben)[] = []; for (const m of MERKMALE) { b.push(m.id); const e = frage(db, abfrage(db, b, l.ich)); expect(e.zeilen.some(z => z.werte[0] === l.ich)).toBe(true); expect(e.zeilen.length).toBeLessThanOrEqual(n); n = e.zeilen.length; } });
  it("das Ziel ist mit jeder Eingabe erreichbar", () => { const s: Schutz = { weg: "genau", minuten: "grob", monat: "weg", eis: "weg", tier: "weg", hand: "weg" }; expect(beantwortbar(s)).toBe(true); for (const a of alle) expect(kleinste(gruppen(vergroebere(mische(a, .5, .5).zeilen, s))), JSON.stringify(a)).toBeGreaterThanOrEqual(ZIEL_K); expect(kleinste(gruppen(vergroebere(mische(START, .5, .5).zeilen, OFFEN)))).toBe(1); });
  it("die meisten sind mit sechs Angaben einmalig, und »wenigste« stimmt", () => { const l = mische(START, .5, .5), db = vergroebere(l.zeilen, OFFEN), w = wenigste(db, l.ich); expect(einzelne(db)).toBeGreaterThan(200); if (w) expect(frage(db, abfrage(db, w, l.ich)).zeilen).toHaveLength(1); });
});
