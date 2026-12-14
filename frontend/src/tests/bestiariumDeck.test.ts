import { describe, expect, it } from "vitest";
import { karteMit, KARTEN } from "@/lib/bestiarium/daten";
import { deckGueltig } from "@/lib/bestiarium/duell";
import { aktuellesDeck, besteDeck, gegnerDeck, startkarten } from "@/lib/bestiarium/deck";
import { leererStand, mitStufe } from "@/lib/bestiarium/stand";

describe("Bestiarium-Decks", () => {
  it("Startkarten: 12 Ein-Stern-Karten aus dem Dorf, keine Duell-Wesen, mehrere Klassen", () => {
    const s = startkarten("village");
    expect(deckGueltig(s)).toBe(true);
    const ks = s.map(id => karteMit(id)!);
    expect(ks.every(k => (k.herkunft ?? k.region) === "village" && k.sterne === 1 && k.begegnung !== "duel")).toBe(true);
    expect(new Set(ks.map(k => k.klasse)).size).toBeGreaterThanOrEqual(4);
  });
  it("aktuelles Deck nimmt nur eigene Karten und bleibt gültig", () => {
    let s = leererStand();
    expect(aktuellesDeck(s)).toBeNull();
    for (const id of startkarten("village")) s = mitStufe(s, id, "getroffen");
    const d = aktuellesDeck(s)!;
    expect(deckGueltig(d)).toBe(true);
    s = { ...s, deck: [...d].reverse() };
    expect(aktuellesDeck(s)).toEqual([...d].reverse());
    s = { ...s, deck: ["gibtsnicht", ...d.slice(1)] };
    expect(aktuellesDeck(s)).not.toContain("gibtsnicht");
  });
  it("Gegnerdecks sind gültig, enthalten das Wesen und sind je Wesen fest", () => {
    for (const k of KARTEN.filter(k => k.region === "village" && k.begegnung === "duel")) {
      const d = gegnerDeck("village", k.id);
      expect(deckGueltig(d, 99), k.id).toBe(true);   // Größe und Einzigartigkeit; die Sterne der Gegner folgen ihrer Stufe, nicht der Spielergrenze
      expect(d).toContain(k.id);
      expect(gegnerDeck("village", k.id)).toEqual(d);
    }
    expect(deckGueltig(gegnerDeck("village", null, true), 99)).toBe(true);
  });
  it("bestes Deck hält die Sterngrenze auch bei lauter Drei-Sterne-Karten", () => {
    const d = besteDeck(KARTEN.map(k => k.id));
    expect(deckGueltig(d)).toBe(true);
  });

  it("auch kleine Regionen haben volle Gegnerdecks", () => {
    for (const region of ["mythic_forest", "dark_forest"]) {
      expect(deckGueltig(gegnerDeck(region, null, true), 99), region).toBe(true);
      for (const k of KARTEN.filter(k => k.region === region && (k.begegnung === "duel" || k.begegnung === "legendary_duel")))
        expect(deckGueltig(gegnerDeck(region, k.id), 99), k.id).toBe(true);
    }
  });
});

import { STUDIERT_ANTEIL, studiertVon } from "@/lib/bestiarium/deck";
import { neuesDuell, wertAn, besterWert as bester } from "@/lib/bestiarium/duell";
import { ORTE as DUELLORTE } from "@/lib/bestiarium/duell";
describe("Gegner mit studierten Karten", () => {
  const deck = KARTEN.slice(0, 20).map(k => k.id);
  it("Hüter haben alle Karten studiert, Trainer einen Teil nach Stufe, fest je Gegner", () => {
    expect(studiertVon(deck, { hueter: true, schluessel: "x" }).sort()).toEqual([...deck].sort());
    const anteil = (rang: number) => studiertVon(deck, { rang, schluessel: "city:wache" }).length / deck.length;
    expect([1, 2, 3, 4, 5].map(anteil)).toEqual([1, 2, 3, 4, 5].map(r => Math.round(deck.length * STUDIERT_ANTEIL[r]) / deck.length));
    expect(anteil(1)).toBeLessThan(anteil(5));
    expect(studiertVon(deck, { rang: 3, schluessel: "a" })).toEqual(studiertVon(deck, { rang: 3, schluessel: "a" }));
    expect(studiertVon(deck, { rang: 3, schluessel: "a" })).not.toEqual(studiertVon(deck, { rang: 3, schluessel: "b" }));
    for (const id of studiertVon(deck, { rang: 3, schluessel: "a" })) expect(deck).toContain(id);
  });
  it("im Duell zählt eine studierte Karte des Gegners an ihrem besten Ort +1, wie bei der Spielerin", () => {
    const eigene = KARTEN.slice(30, 42).map(k => k.id), gegner = KARTEN.slice(0, 12).map(k => k.id);
    const ohne = neuesDuell(eigene, gegner, () => 0.3, { beginnt: 0 });
    const mit = neuesDuell(eigene, gegner, () => 0.3, { beginnt: 0, studiertGegner: gegner });
    // gleiche Karte, gleicher Ort: Mit studierter Karte liegt der Wert genau eins höher, wenn der Ort zu ihrem besten Wert passt
    const karte = KARTEN.find(k => gegner.includes(k.id))!;
    const ort = (["arena", "kreis", "stein", "pfad", "markt"] as const).find(o => DUELLORTE[o].wert === bester(karte))!;
    const auf = (d: typeof ohne) => ({ ...d, orte: [ort, ort, ort] as typeof d.orte, feld: [[[], [{ id: karte.id, fluch: 0 }]], [[], []], [[], []]] as typeof d.feld });
    expect(wertAn(auf(mit), 0, 1, 0)).toBe(wertAn(auf(ohne), 0, 1, 0) + 1);
  });
});
