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
    expect(ks.every(k => k.region === "village" && k.sterne === 1 && k.begegnung !== "duel")).toBe(true);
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
      expect(deckGueltig(d), k.id).toBe(true);
      expect(d).toContain(k.id);
      expect(gegnerDeck("village", k.id)).toEqual(d);
    }
    expect(deckGueltig(gegnerDeck("village", null, true))).toBe(true);
  });
  it("bestes Deck hält die Sterngrenze auch bei lauter Drei-Sterne-Karten", () => {
    const d = besteDeck(KARTEN.map(k => k.id));
    expect(deckGueltig(d)).toBe(true);
  });

  it("auch kleine Regionen haben volle Gegnerdecks", () => {
    for (const region of ["mythic_forest", "dark_forest"]) {
      expect(deckGueltig(gegnerDeck(region, null, true)), region).toBe(true);
      for (const k of KARTEN.filter(k => k.region === region && (k.begegnung === "duel" || k.begegnung === "legendary_duel")))
        expect(deckGueltig(gegnerDeck(region, k.id)), k.id).toBe(true);
    }
  });
});
