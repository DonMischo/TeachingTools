import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { computerZug, legen, neuesDuell, passen, type Duell, type SeiteNr } from "@/lib/bestiarium/duell";
import { ansicht, aufgabe, kanonischesErgebnis, spiegeln, startDuell, zugAnwenden, type FernDeck, type FernZug } from "@/lib/bestiarium/spielerduell";
import { zufallAus } from "@/lib/bestiarium/welt";

const deck = (von: number, n = 12): FernDeck => ({ karten: KARTEN.slice(von, von + n).map(k => k.id), studiert: KARTEN.slice(von, von + 2).map(k => k.id) });

/** Spielt ein ganzes Duell wie zwei Browser: Wer am Zug ist, wählt auf seiner Ansicht; der Zug geht als FernZug an beide */
function spiele(saat: number, stufen: [number, number] = [2, 2]) {
  const start = startDuell(saat, [deck(0), deck(40)], stufen);
  let a = ansicht(start, 0), b = ansicht(start, 1);
  const zuege: FernZug[] = [];
  const rnd = zufallAus(`test${saat}`);
  for (let n = 0; n < 200 && !a.ende; n++) {
    const wer: SeiteNr = a.amZug === 0 ? 0 : 1;
    const meine = wer === 0 ? a : b;
    expect(meine.amZug).toBe(0);
    const z = rnd() < 0.15 ? null : computerZug(spiegeln(meine), "mittel", rnd);   // computerZug denkt für Seite 1
    const fz: FernZug = z ? { von: wer, art: "legen", karte: z.karte, ort: z.ort, kniff: z.kniff } : { von: wer, art: "passen" };
    zuege.push(fz);
    a = zugAnwenden(a, fz, 0);
    b = zugAnwenden(b, fz, 1);
    // beide Browser sehen dasselbe Duell, nur von ihrer Seite
    expect(spiegeln(b)).toEqual(a);
  }
  return { a, b, zuege };
}

describe("Duell zweier Spielender", () => {
  it("beide bauen aus der Saat dasselbe Startduell", () => {
    const x = startDuell(4711, [deck(0), deck(40)], [2, 4]), y = startDuell(4711, [deck(0), deck(40)], [2, 4]);
    expect(x).toEqual(y);
    expect(x.pvp).toBe(true);
    expect(x.bonus).toBeUndefined();
    expect(x.legende).toBeUndefined();
    // die kleinere Stufe bestimmt Plätze und Hand, für beide gleich
    expect(x.proOrt).toEqual([3, 3]);
    expect(startDuell(4712, [deck(0), deck(40)], [2, 4]).seiten[0].hand).not.toEqual(x.seiten[0].hand);
  });

  it("Spiegeln zweimal ergibt das Original", () => {
    const { a } = spiele(3);
    expect(spiegeln(spiegeln(a))).toEqual(a);
    const s = startDuell(9, [deck(0), deck(40)], [3, 3]);
    expect(spiegeln(spiegeln(s))).toEqual(s);
  });

  it("über viele ganze Duelle laufen beide Ansichten nie auseinander", () => {
    for (let saat = 1; saat <= 12; saat++) {
      const { a, b } = spiele(saat);
      expect(a.ende).toBeDefined();
      expect(b.ende).toBe(a.ende === "sieg0" ? "sieg1" : a.ende === "sieg1" ? "sieg0" : "remis");
      expect(kanonischesErgebnis(b.ende!, 1)).toBe(a.ende);
    }
  });

  it("ein Zug der falschen Seite fällt auf", () => {
    const a = ansicht(startDuell(5, [deck(0), deck(40)], [2, 2]), 0);
    const falsch: FernZug = { von: a.amZug === 0 ? 1 : 0, art: "passen" };
    expect(() => zugAnwenden(a, falsch, 0)).toThrow();
  });

  it("Aufgabe: wer aufgibt, verliert", () => {
    expect(aufgabe({ von: 1, art: "aufgeben" }, 0)).toBe("sieg0");
    expect(aufgabe({ von: 1, art: "aufgeben" }, 1)).toBe("sieg1");
  });

  it("Passregel unter Menschen: gilt für beide Seiten gleich", () => {
    const ids = (v: number) => KARTEN.slice(v, v + 12).map(k => k.id);
    const pass2 = (d: Duell) => passen(passen(d));
    // Seite 1 beginnt: 1 passt, 0 passt, 1 passt zum zweiten Mal → Runde vorbei (ohne pvp bräuchte es Seite 0 zweimal)
    let d = neuesDuell(ids(0), ids(40), () => 0.9, { beginnt: 1, pvp: true });
    d = passen(pass2(d));
    expect(d.runde).toBe(2);
    let o = neuesDuell(ids(0), ids(40), () => 0.9, { beginnt: 1 });
    o = passen(pass2(o));
    expect(o.runde).toBe(1);
    // ein Pass, dann gelegt: Der Zähler beginnt neu
    let e = neuesDuell(ids(0), ids(40), () => 0.9, { beginnt: 0, pvp: true });
    e = passen(e);
    e = legen(e, { karte: e.seiten[1].hand[0], ort: 0 });
    e = passen(e);
    expect(e.runde).toBe(1);
  });
});
