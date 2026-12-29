/** SCHLUND: gleiche Regeln wie der Server, weiches Abspielen, Spiel allein. */
import { describe, expect, it } from "vitest";
import { Allein } from "@/lib/schlund/allein";
import { Feld, type Nachricht } from "@/lib/schlund/feld";
import { TAKT, Welt } from "@/lib/schlund/welt";
import vergleich from "./schlund.vergleich.json";

describe("Arena", () => {
  it("rechnet wie die Python-Fassung", () => {
    const w = new Welt(vergleich.saat); w.botsAuf(8);
    for (const s of vergleich.stand) {
      while (w.takt < s.t) { w.schritt(); w.neu = []; }
      expect(w.sterne.size).toBe(s.sterne);
      const h = w.lage(); expect(h.map(x => x[0])).toEqual(s.h.map(x => x[0]));
      h.forEach((x, i) => x.forEach((v, k) => expect(Math.abs(v - s.h[i][k])).toBeLessThan(.11)));
    }
  });
});

const n = (t: number, x: number, mehr: Partial<Nachricht> = {}): Nachricht => ({ typ: "l", t, h: [[1, x, 0, 10, 0]], w: 100, ph: "frei", rest: 0, ...mehr });

describe("Feld", () => {
  it("läuft weich zwischen zwei Lagen und nimmt Sterne erst weg, wenn es so weit ist", () => {
    const f = new Feld(); f.nimm(n(0, 0, { voll: [[9, 1, 1, 0]], wer: { 1: ["A", false] }, ich: 1 }));
    for (let t = 1; t <= 6; t++) f.nimm(n(t, t, t === 6 ? { e: [["-", 9, 1]] } : {}));
    const orte: number[] = []; let mit = true;
    for (let i = 0; i < 120; i++) { f.rechne(1 / 60); orte.push(f.sichtbar[0].x); if (i === 0) mit = f.sterne.has(9); }
    expect(mit).toBe(true);
    expect(orte.every((x, i) => !i || x >= orte[i - 1] - 1e-9)).toBe(true);
    expect(Math.max(...orte.map((x, i) => (i ? x - orte[i - 1] : 0)))).toBeLessThan(1);
  });
  it("wartet auf den vollen Stand", () => { const f = new Feld(); f.nimm(n(3, 1, { e: [["+", 5, 0, 0, 1]] })); f.rechne(.1); expect(f.sterne.size).toBe(0); expect(f.sichtbar).toEqual([]); });
  it("merkt sich, wer einen verschluckt hat, bis man zurück ist", () => {
    const f = new Feld(); f.nimm(n(0, 0, { voll: [], ich: 1 })); f.nimm(n(1, 0, { h: [], e: [["f", 2, 1, 0, 0, 10]] })); for (let i = 0; i < 30; i++) f.rechne(.02);
    expect(f.frass).toBe(2); f.nimm(n(2, 0, { e: [["r", 1]] })); for (let i = 0; i < 60; i++) f.rechne(.02); expect(f.frass).toBeNull();
  });
});

describe("Spiel allein", () => {
  it("läuft bis zum Ende, steuerbar und mit Rangliste", () => {
    const f = new Feld(), a = new Allein(f, () => 5); a.neu(true, 20);
    f.rechne(0); const von = f.sichtbar.find(q => q.id === f.ich)!; expect(von).toBeTruthy();
    a.steuere(von.x > 0 ? -1 : 1, 0, false); let weg = 0;
    for (let i = 0; i < 25 / TAKT; i++) { a.rechne(TAKT); f.rechne(TAKT); const q = f.sichtbar.find(q => q.id === f.ich); if (q) weg = Math.max(weg, Math.abs(q.x - von.x)); }
    expect(weg).toBeGreaterThan(10); expect(f.phase).toBe("ende"); expect(f.rang).toHaveLength(8); expect(f.rang.some(r => r[0] === "Du")).toBe(true); expect(f.hoch).toBeGreaterThanOrEqual(10);
  });
});
