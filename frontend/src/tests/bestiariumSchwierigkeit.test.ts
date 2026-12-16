import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { besteDeck, deckKraft, gegnerDeck, studiertVon, trainerAusruestung, TRAINER_STERNE } from "@/lib/bestiarium/deck";
import { deckGueltig } from "@/lib/bestiarium/duell";
import { wahlAnteile } from "@/lib/bestiarium/ortwahl";
import { lohnFaktor, merkeDuell, sterneZuschlag, zaehltFuersLimit, zuschlag } from "@/lib/bestiarium/schwierigkeit";
import { dreiMax, sterneMax, STUFEN } from "@/lib/bestiarium/stufen";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";

const REGIONEN_JE_STUFE = [["village", "forest", "waters"], ["dark_forest", "castle", "graveyard"], ["moor", "caves", "mountains"], ["mythic_forest", "desert", "sea", "rainforest"]];
/** Hüter, die zur Stufe n gehören: alle Hüter der Stufen darunter und je Stufe die Prüfung */
const stufe = (n: number): Stand => ({ ...leererStand(), hueter: REGIONEN_JE_STUFE.slice(0, n - 1).flatMap((r, i) => [...r, `pruefung:${i + 1}`]) });
const sterne = (ids: string[]) => ids.reduce((x, id) => x + (KARTEN.find(k => k.id === id)?.sterne ?? 0), 0);

describe("Sternengrenzen je Stufe", () => {
  it("Schnitt 2,0 / 2,25 / 2,5 / 2,75 / 3 und Dreisterne-Plätze 2 / 3 / 5 / 7 / unbegrenzt", () => {
    expect(STUFEN.map(s => s.sterneSchnitt)).toEqual([2, 2.25, 2.5, 2.75, 3]);
    expect(STUFEN.map(s => s.dreiMax)).toEqual([2, 3, 5, 7, Infinity]);
    expect(dreiMax(stufe(1))).toBe(2);
    expect(dreiMax(stufe(2))).toBe(3);
  });
  it("verdiente Sterne bringen auf Stufe 1 nichts, ab Stufe 2 füllen sie bis zum Schnitt auf", () => {
    const viele = (s: Stand): Stand => ({ ...s, siegeStark: 99, karten: Object.fromEntries(KARTEN.slice(0, 60).map(k => [k.id, "studiert" as const])) });
    expect(sterneMax(viele(stufe(1)), 12)).toBe(24);
    expect(sterneMax(viele(stufe(2)), 18)).toBe(40);   // 18 × 2,25 = 40,5
    expect(sterneMax(viele(stufe(5)), 36)).toBe(108);
    expect(sterneMax(stufe(2), 18)).toBe(36);          // ohne verdiente Sterne: zwei je Karte
  });
  it("das beste Deck hält die Dreisterne-Grenze ein, und ein Deck mit zu vielen Dreisternern ist ungültig", () => {
    const alle = KARTEN.filter(k => !k.fsk).map(k => k.id);
    const d = besteDeck(alle, undefined, 36, 12, 2);
    expect(d.filter(id => KARTEN.find(k => k.id === id)?.sterne === 3).length).toBeLessThanOrEqual(2);
    expect(deckGueltig(d, 36, 12, 2)).toBe(true);
    const drei = KARTEN.filter(k => k.sterne === 3).slice(0, 3).map(k => k.id);
    const rest = KARTEN.filter(k => k.sterne === 1).slice(0, 9).map(k => k.id);
    expect(deckGueltig([...drei, ...rest], 36, 12, 2)).toBe(false);
    expect(deckGueltig([...drei, ...rest], 36, 12, 3)).toBe(true);
  });
});

describe("Gegner werden mit der Stufe stärker", () => {
  it("Trainerkurve steigt über alle Stufen, Hüter spielen stärker als Trainer ihrer Stufe", () => {
    expect(TRAINER_STERNE).toEqual([1.8, 2.25, 2.5, 2.75, 3]);
    const summe = (rang: number) => ((["phy", "mag", "int", "elu", "soc"] as const).reduce((x, w) => x + sterne(gegnerDeck("mountains", null, false, rang, w, 12, undefined, rang)), 0));
    expect(summe(1)).toBeLessThan(summe(3));
    expect(summe(3)).toBeLessThan(summe(5));
    const h = gegnerDeck("forest", null, true, 3, undefined, 12, undefined, 3), t = gegnerDeck("forest", null, false, 3, "phy", 12, undefined, 3);
    // Hüter haben alle Karten studiert: Ihre Kraft liegt über der eines Trainers derselben Stufe
    expect(deckKraft(h, undefined, h)).toBeGreaterThan(deckKraft(t, undefined, studiertVon(t, { rang: 3, schluessel: "x" })));
  });
  it("der Zuschlag hebt die Sterne des Gegnerdecks an (Trainer: als Ausrüstung, Dreisterne haben sie nicht)", () => {
    const kern = KARTEN.find(k => k.region === "village" && k.sterne === 1)!.id;
    const ohne = gegnerDeck("village", kern, false, 3, "phy", 12, undefined, 3, 0), mit = gegnerDeck("village", kern, false, 3, "phy", 12, undefined, 3, 0.75);
    expect(sterne(mit)).toBeGreaterThan(sterne(ohne));
    expect(trainerAusruestung(3, 0, 0.75)).toBeGreaterThan(trainerAusruestung(3, 0, 0));
  });
  it("im schweren Modus sind mehr Karten der Trainer studiert", () => {
    const deck = KARTEN.slice(0, 12).map(k => k.id);
    expect(studiertVon(deck, { rang: 2, schluessel: "x", plus: 0.15 }).length).toBeGreaterThan(studiertVon(deck, { rang: 2, schluessel: "x" }).length);
  });
});

describe("Siegesserie, Belohnung und Ortswahl", () => {
  it("fünf Siege in Folge: +0,75 Sterne; vier von fünf: +0,375; drei von fünf: nichts; zu wenige Duelle: nichts", () => {
    let s = leererStand();
    for (let i = 0; i < 4; i++) s = merkeDuell(s, "sieg0");
    expect(zuschlag(s)).toBe(0);                    // noch keine fünf Duelle
    s = merkeDuell(s, "sieg0");
    expect(zuschlag(s)).toBeCloseTo(0.75, 5);
    s = merkeDuell(s, "sieg1");
    expect(zuschlag(s)).toBeCloseTo(0.375, 5);
    s = merkeDuell(merkeDuell(s, "sieg1"), "sieg1");
    expect(zuschlag(s)).toBe(0);
    expect(s.lauf!.length).toBe(5);
    expect(sterneZuschlag({ lauf: [1, 1, 1, 1, 1], schwer: true })).toBeCloseTo(1, 5);
  });
  it("gegen deutlich schwächere Gegner weniger Taler, im schweren Modus mehr; Trainer zählen dann nicht fürs Limit", () => {
    expect(lohnFaktor(0.7, false)).toBe(0.5);
    expect(lohnFaktor(0.9, false)).toBe(0.75);
    expect(lohnFaktor(1.1, false)).toBe(1);
    expect(lohnFaktor(1.1, true)).toBe(1.5);
    // die ersten Hüter: auch gut ausgerüstet die vollen Taler
    expect(lohnFaktor(0.8, false, true)).toBe(1);
    expect(lohnFaktor(0.8, true, true)).toBe(1.5);
    expect(zaehltFuersLimit(0.8)).toBe(false);
    expect(zaehltFuersLimit(0.85)).toBe(true);
  });
  it("Menschen behalten mindestens eine Ortswahl, auch gegen ein viel schwächeres Deck", () => {
    const stark = besteDeck(KARTEN.filter(k => !k.fsk).map(k => k.id), undefined, 36, 12);
    const schwach = KARTEN.filter(k => k.sterne === 1).slice(0, 12).map(k => k.id);
    expect(wahlAnteile(stark, schwach, {}, undefined, () => 0.9).gegner).toBe(0);
    const a = wahlAnteile(stark, schwach, { gegnerMind: 1 }, undefined, () => 0.9);
    expect(a.gegner).toBe(1);
    expect(a.ich).toBe(2);
  });
});

import { HUETER_RANG, TRAINER } from "@/lib/bestiarium/gegner";
import { reiseZiele } from "@/lib/bestiarium/welt";
import { deckMin } from "@/lib/bestiarium/deck";

describe("Mythischer Wald als Endspiel-Gebiet", () => {
  it("er liegt in der letzten Stufe, seine Hüterin und Trainer sind stark, und sein Weg öffnet sich erst nach dem Gebirgshüter", () => {
    expect(HUETER_RANG.mythic_forest).toBe(5);
    expect(Object.entries(TRAINER).filter(([k]) => k.startsWith("mythic_forest:")).every(([, t]) => t.rang >= 4)).toBe(true);
    const offen = (hueter: string[]) => reiseZiele({ ...leererStand(), hueter }, "forest").find(z => z.region === "mythic_forest")?.offen ?? false;
    expect(offen(["village", "forest", "dark_forest"])).toBe(false);
    expect(offen(["village", "forest", "mountains"])).toBe(true);
  });
  it("das Mindestdeck ist der Beginn des Bandes der Stufe, aber nie mehr, als man besitzt", () => {
    const karten = Object.fromEntries(KARTEN.slice(0, 40).map(k => [k.id, "getroffen" as const]));
    expect(deckMin({ ...leererStand(), karten })).toBe(12);
    expect(deckMin({ ...leererStand(), karten, hueter: ["village", "forest", "waters", "pruefung:1"] })).toBe(18);
    expect(deckMin({ ...leererStand(), karten: Object.fromEntries(KARTEN.slice(0, 14).map(k => [k.id, "getroffen" as const])), hueter: ["village", "forest", "waters", "pruefung:1"] })).toBe(14);
  });
});
