import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { ALLE, computerWahl, orteAus, vergleichsStufe, wahlAnteile } from "@/lib/bestiarium/ortwahl";
import { DINGE, wahlBonus } from "@/lib/bestiarium/gegenstaende";
import { gegnerDeck, deckKraft } from "@/lib/bestiarium/deck";
import { leererStand } from "@/lib/bestiarium/stand";

const kraftig = (k: (typeof KARTEN)[number]) => k.werte.phy + k.werte.mag + k.werte.int + k.werte.elu + k.werte.soc;
const sortiert = [...KARTEN].sort((a, b) => kraftig(b) - kraftig(a));
const stark = sortiert.slice(0, 12).map(k => k.id);
const schwach = sortiert.slice(-12).map(k => k.id);
const mittel = sortiert.slice(Math.floor(sortiert.length / 2), Math.floor(sortiert.length / 2) + 12).map(k => k.id);
const zufallMuenze = (wert: number) => () => wert;

describe("Ortswahl: Vergleich der Decks, Wahlen ergeben immer drei", () => {
  it("fünf Stufen: Aufteilung 3:0, 2:1, Münze, 1:2, 0:3", () => {
    const stufen = new Map<number, [number, number]>();
    for (const [eigen, gegner] of [[stark, schwach], [mittel, schwach], [mittel, mittel], [schwach, stark], [schwach, mittel], [mittel, stark], [stark, mittel]]) {
      const a = wahlAnteile(eigen, gegner, {}, undefined, zufallMuenze(0.9));
      expect(a.ich + a.gegner, `Summe`).toBe(3);
      expect(a.stufe).toBe(vergleichsStufe(eigen, gegner));   // dasselbe Maß wie die Anzeige »Gegnerdeck: ebenbürtig …«
      stufen.set(a.stufe, [a.ich, a.gegner]);
    }
    if (stufen.has(1)) expect(stufen.get(1)).toEqual([3, 0]);
    if (stufen.has(2)) expect(stufen.get(2)).toEqual([2, 1]);
    if (stufen.has(4)) expect(stufen.get(4)).toEqual([1, 2]);
    if (stufen.has(5)) expect(stufen.get(5)).toEqual([0, 3]);
    expect(stufen.size).toBeGreaterThanOrEqual(3);
  });
  it("ebenbürtig: Münzwurf, 50 : 50, der Gewinner wählt zwei, der andere einen", () => {
    let zwei = 0, z = 99;
    const zufall = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < 2000; i++) {
      const a = wahlAnteile(mittel, mittel, {}, undefined, zufall);
      expect(a.stufe).toBe(3);
      expect(a.muenze).toBe(true);
      expect([a.ich, a.gegner].sort()).toEqual([1, 2]);
      if (a.ich === 2) zwei++;
    }
    expect(zwei / 2000).toBeGreaterThan(0.45);
    expect(zwei / 2000).toBeLessThan(0.55);
  });
  it("Prozent aus der Ausrüstung verschieben den Vergleich, ganze Wahlen kommen vom Gegner, Summe bleibt drei", () => {
    const ohne = wahlAnteile(mittel, mittel, {}, undefined, zufallMuenze(0.9));
    const mit = wahlAnteile(mittel, mittel, { prozent: 30 }, undefined, zufallMuenze(0.9));
    expect(mit.verhaeltnis).toBeLessThan(ohne.verhaeltnis);
    expect(mit.ich).toBeGreaterThanOrEqual(ohne.ich);
    const voll = wahlAnteile(mittel, mittel, { voll: 1 }, undefined, zufallMuenze(0.1));   // Münze: ich 1 → mit der ganzen Wahl 2
    expect(voll.ich + voll.gegner).toBe(3);
    expect(voll.ich).toBe(2);
    const ganz = wahlAnteile(stark, schwach, { voll: 2 });
    expect(ganz).toMatchObject({ ich: 3, gegner: 0 });
  });
  it("Lexis Lesezeichen (legendär) schenkt eine ganze Wahl; Ausrüstung zählt zusammen", () => {
    expect(DINGE.lesezeichen.wahl?.voll).toBe(1);
    const s = { ...leererStand(), ausruestung: ["lesezeichen", "denkerkrone"] };
    expect(wahlBonus(s)).toEqual({ prozent: 24, voll: 1 });
  });
  it("Orte: Wahlen abwechselnd, Doppelte einmal, immer genau drei verschiedene", () => {
    const z = () => 0.3;
    for (const [a, b] of [[[], []], [["arena"], []], [["arena", "kreis"], ["pfad"]], [["arena"], ["arena"]], [["arena"], ["stein", "pfad"]]] as const) {
      const o = orteAus([...a], [...b], z);
      expect(new Set(o).size).toBe(3);
      expect(ALLE.filter(x => o.includes(x))).toEqual(o);
    }
    // Die Seite mit mehr Wahlen kommt zuerst: Wollen beide »arena«, bleibt es bei einer, die zweite Wahl rückt nach
    expect(orteAus(["arena", "kreis"], ["arena"], z, 0)).toEqual(expect.arrayContaining(["arena", "kreis"]));
  });
  it("Computer wählt, wo sein Deck am stärksten ist; Schwerpunkt zuerst", () => {
    const w = computerWahl(stark, 2);
    expect(w).toHaveLength(2);
    expect(computerWahl(stark, 0)).toEqual([]);
    expect(computerWahl(stark, 1, "soc")[0]).toBe("markt");
    expect(deckKraft(gegnerDeck("village", null, false, 1))).toBeGreaterThan(0);
  });
});
