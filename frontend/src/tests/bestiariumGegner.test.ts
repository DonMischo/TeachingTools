import { describe, expect, it } from "vitest";
import { KARTEN, karteMit } from "@/lib/bestiarium/daten";
import { deckGueltig } from "@/lib/bestiarium/duell";
import { gegnerDeck, TRAINER_STERNE } from "@/lib/bestiarium/deck";
import { fokusText, HUETER_RANG, kannDuell, kiFuerRang, TRAINER, wesenFokus, wesenRang } from "@/lib/bestiarium/gegner";
import { DORFLEUTE, KARTEN_DER_REGIONEN } from "@/lib/bestiarium/welt";
import { KARTEN_MAX, STUFEN } from "@/lib/bestiarium/stufen";

describe("Gegner mit Stufe und Schwerpunkt", () => {
  it("jede Stufe hat ein Deck in ihrer Größe, gültig mit 2 Sternen je Karte", () => {
    for (const st of STUFEN) {
      for (const region of ["village", "forest", "castle"]) {
        const d = gegnerDeck(region, null, false, st.nr);
        expect(d.length, `${region} ${st.nr}`).toBe(st.karten);
        // Sterne je Karte nach der Stufe des Gegners (TRAINER_STERNE), Hüter +0,3; nie mehr als drei je Karte
        const sterne = (ids: string[]) => ids.reduce((n, id) => n + (KARTEN.find(k => k.id === id)?.sterne ?? 0), 0);
        expect(deckGueltig(d, 999, st.karten), `${region} ${st.nr}`).toBe(true);
        expect(sterne(d), `${region} ${st.nr}`).toBeLessThanOrEqual(Math.round(st.karten * TRAINER_STERNE[st.nr - 1]));
        const h = gegnerDeck(region, null, true, st.nr);
        expect(deckGueltig(h, 999, st.karten), `Hüter ${region} ${st.nr}`).toBe(true);
        expect(sterne(h), `Hüter ${region} ${st.nr}`).toBeLessThanOrEqual(Math.min(st.sterneMax, Math.round(st.karten * (TRAINER_STERNE[st.nr - 1] + 0.3))));
      }
    }
  });
  it("Trainer setzen auf ihren Schwerpunkt: Der Schnitt dieses Werts liegt über dem eines gemischten Decks", () => {
    const schnitt = (ids: string[], w: "phy" | "mag" | "int" | "elu" | "soc") => ids.reduce((n, id) => n + karteMit(id)!.werte[w], 0) / ids.length;
    for (const [id, tr] of Object.entries(TRAINER)) {
      const mit = gegnerDeck("village", null, false, tr.rang, tr.fokus), ohne = gegnerDeck("village", null, false, tr.rang);
      expect(schnitt(mit, tr.fokus), id).toBeGreaterThanOrEqual(schnitt(ohne, tr.fokus));
    }
  });
  it("Trainer sind echte Leute der Welt, mit eigener Stufe und Spruch", () => {
    // Kennung "<ort>:<id>": dieselbe Person-Kennung gibt es auf mehreren Karten (»baeckerin« im Dorf und an den Seen)
    const personen = new Set(Object.entries(DORFLEUTE).flatMap(([ort, liste]) => liste.map(n => `${ort}:${n.id}`)));
    for (const id of Object.keys(TRAINER)) {
      expect(personen.has(id), id).toBe(true);
      expect(id.endsWith(":hueter"), id).toBe(false);
      expect((TRAINER[id]?.spruch.de ?? "").length).toBeGreaterThan(10);
      expect((TRAINER[id]?.spruch.en ?? "").length).toBeGreaterThan(10);
    }
    // in jeder Gegend stehen mindestens zwei Trainer: Zusammen mit den Hütern reicht das für alle Stufen des Kartenlimits
    for (const r of Object.keys(KARTEN_DER_REGIONEN)) expect(Object.keys(TRAINER).filter(id => id.startsWith(r + ":")).length, r).toBeGreaterThanOrEqual(2);
    expect(Object.keys(TRAINER).length + Object.keys(KARTEN_DER_REGIONEN).length).toBeGreaterThanOrEqual(KARTEN_MAX - 12);
    for (const r of Object.keys(KARTEN_DER_REGIONEN)) expect(HUETER_RANG[r], r).toBeGreaterThanOrEqual(1);
  });
  it("Wesen: Stufe nach Sternen, Legenden darüber; Schwerpunkt ist der beste Wert; KI wächst mit der Stufe", () => {
    const duellant = KARTEN.filter(kannDuell);
    expect(duellant.length).toBeGreaterThan(0);
    for (const k of duellant) {
      expect(wesenRang(k)).toBe(k.begegnung === "legendary_duel" ? 4 : Math.min(3, k.sterne));
      expect(karteMit(k.id)!.werte[wesenFokus(k)]).toBe(Math.max(...Object.values(k.werte)));
    }
    expect([1, 2, 3, 4, 5].map(kiFuerRang)).toEqual(["leicht", "mittel", "schwer", "schwer", "schwer"]);
    expect(fokusText("mag", "de")).toContain("Magie");
    expect(fokusText("mag", "en")).toContain("Magic");
  });
});

import { computerZug, legen, neuesDuell, passen, proOrtVon } from "@/lib/bestiarium/duell";
describe("Duelle mit größeren Decks", () => {
  it("18 gegen 30 Karten: je Seite 3 bzw. 5 Karten je Ort, jedes Duell endet, nie mehr als erlaubt auf dem Brett", () => {
    for (const [a, b] of [[2, 4], [1, 3], [3, 5], [5, 5]] as const) {
      const sa = STUFEN[a - 1], sb = STUFEN[b - 1];
      const da = gegnerDeck("village", null, false, a), db = gegnerDeck("forest", null, false, b);
      let d = neuesDuell(da, db, () => 0.37, { proOrt: [sa.proOrt, sb.proOrt], handZiel: [sa.hand, sb.hand], beginnt: 0 });
      expect(d.seiten[0].hand.length + d.seiten[0].stapel.length).toBe(sa.karten);
      expect(proOrtVon(d, 0)).toBe(sa.proOrt);
      let zuege = 0;
      while (!d.ende && zuege++ < 2000) {
        const z = computerZug(d, d.amZug === 0 ? "schwer" : "mittel", () => 0.5);
        d = z ? legen(d, z) : passen(d);
        for (const o of [0, 1, 2]) { expect(d.feld[o][0].length).toBeLessThanOrEqual(sa.proOrt); expect(d.feld[o][1].length).toBeLessThanOrEqual(sb.proOrt); }
      }
      expect(d.ende, `${a} gegen ${b}`).toBeDefined();
    }
  });
});

import { gegnerKarten } from "@/lib/bestiarium/deck";
import { KAMPFLOS_ABSTAND } from "@/lib/bestiarium/duell";
describe("Fairness über die Stufen", () => {
  it("ein stärkerer Gegner bringt höchstens 2 je Stufe, insgesamt höchstens 4 Karten mehr mit; ein schwächerer spielt klein", () => {
    // Wer eine Stufe hat, bringt mindestens das Deck seiner Stufe mit (Geselle 18, Meister 24, Erzmeister 36)
    expect(gegnerKarten(2, 12)).toBe(18);   // Geselle gegen Lehrling
    expect(gegnerKarten(3, 12)).toBe(24);
    expect(gegnerKarten(5, 12)).toBe(36);
    expect(gegnerKarten(3, 18)).toBe(24);
    expect(gegnerKarten(1, 18)).toBe(18);   // Lehrling gegen dein 18er-Deck: gleich viele (18 ist das größte Deck seiner Stufe)
    expect(gegnerKarten(1, 22)).toBe(18);   // … aber nie mehr als das größte Deck seiner Stufe
    expect(gegnerKarten(2, 18)).toBe(18);   // gleiche Stufe: gleich viele
    expect(gegnerKarten(1, 15, 1)).toBe(15); // Lehrling gegen Lehrling mit 15 Karten: gleich viele
    expect(gegnerKarten(2, 18, 1)).toBe(20); // 18 Karten, aber noch Lehrling: Ein Geselle bringt zwei mehr mit
    expect(gegnerKarten(4)).toBe(30);       // ohne eigene Karten gilt die Stufengröße
    for (const region of ["village", "forest"]) {
      const d = gegnerDeck(region, null, false, 2, undefined, 12);
      expect(d.length).toBe(18);   // ein Geselle bringt mindestens das Deck seiner Stufe mit
      expect(new Set(d).size).toBe(18);
    }
  });
  it("Runde 3 ohne Karten: kampflos nur ab drei Karten Abstand, sonst wird gespielt (Nachspiel von höchstens zwei Karten)", () => {
    const zwoelf = KARTEN.slice(0, 12).map(x => x.id), gegner = KARTEN.slice(12, 24).map(x => x.id);
    const aufbau = (kartenGegner: number) => {
      let d = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
      d = { ...d, runde: 2, seiten: [{ ...d.seiten[0], hand: [], stapel: [] }, { ...d.seiten[1], hand: d.seiten[1].hand.slice(0, kartenGegner), stapel: [] }] };
      for (let i = 0; i < 12 && d.runde === 2 && !d.ende; i++) d = passen(d);
      return d;
    };
    const viel = aufbau(KAMPFLOS_ABSTAND);
    expect(viel.ende).toBe("sieg1");
    expect(viel.letzte?.runde).toBe(3);
    const wenig = aufbau(KAMPFLOS_ABSTAND - 1);
    expect(wenig.ende).toBeUndefined();     // es wird gespielt
    expect(wenig.runde).toBe(3);
    expect(wenig.nachspiel).toBe(2);
    expect(wenig.amZug).toBe(1);            // die leere Seite setzt aus
  });
});

import { schwacheDeckGroesse } from "@/lib/bestiarium/gegner";
import { MIN_GEGNER_KARTEN } from "@/lib/bestiarium/deck";
describe("Schwache Wesen mit kleinem Deck", () => {
  it("Ein-Stern-Wesen spielen mit 8 bis 11 Karten, alle anderen ohne Begrenzung", () => {
    const eins = KARTEN.filter(k => k.sterne === 1 && k.begegnung !== "legendary_duel");
    const groessen = new Set(eins.map(k => schwacheDeckGroesse(k)));
    for (const g of groessen) { expect(g).toBeGreaterThanOrEqual(8); expect(g).toBeLessThanOrEqual(11); }
    expect(KARTEN.filter(k => k.sterne >= 2).every(k => schwacheDeckGroesse(k) === undefined)).toBe(true);
    expect(MIN_GEGNER_KARTEN).toBe(8);
  });
  it("gegnerDeck mit maxKarten liefert ein gültiges kleineres Deck, nie unter acht; mit einem 12er-Deck wird das Duell gespielt", () => {
    for (const max of [8, 9, 11]) {
      const d = gegnerDeck("village", null, false, 1, undefined, 12, max);
      expect(d.length).toBe(max);
      expect(deckGueltig(d, max * 2, max)).toBe(true);
    }
    expect(gegnerDeck("village", null, false, 1, undefined, 12, 3).length).toBe(8);   // untere Grenze
    const klein = gegnerDeck("village", null, false, 1, undefined, 12, 8), eigen = gegnerDeck("forest", null, false, 1);
    let d = neuesDuell(eigen, klein, () => 0.4, { beginnt: 0, handZiel: [8, 8], proOrt: [2, 2] });
    expect(d.seiten[1].hand.length + d.seiten[1].stapel.length).toBe(8);
    for (let i = 0; i < 400 && !d.ende; i++) { const z = computerZug(d, "mittel", () => 0.5); d = z ? legen(d, z) : passen(d); }
    expect(d.ende).toBeDefined();
  });
});
