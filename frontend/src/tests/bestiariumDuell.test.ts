import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { computerZug, deckGueltig, legen, neuesDuell, passen, rundenStand, summe, wertAn, type Duell, type Stufe } from "@/lib/bestiarium/duell";
import { zufallAus } from "@/lib/bestiarium/welt";

/** Duell mit festen Händen: Arena, Rätselstein, Zauberkreis; Heimatort Zauberkreis; Seite 0 beginnt. */
function brett(hand0: string[], hand1: string[]): Duell {
  const d = neuesDuell(KARTEN.slice(0, 12).map(k => k.id), KARTEN.slice(12, 24).map(k => k.id), () => 0.3,
    { orte: ["arena", "stein", "kreis"], heim: 2, beginnt: 0 });
  d.seiten[0].hand = hand0; d.seiten[0].stapel = [];
  d.seiten[1].hand = hand1; d.seiten[1].stapel = [];
  return d;
}

describe("Drei Orte: Regeln", () => {
  it("Beispiel aus dem Designplan: Rudel, Segen, Fluch", () => {
    let d = brett(["cerberos", "wolpertinger", "sphinx", "phoenix"], ["troll", "thoth", "imp", "golem"]);
    d = legen(d, { karte: "cerberos", ort: 0 });
    d = legen(d, { karte: "troll", ort: 0 });
    d = legen(d, { karte: "wolpertinger", ort: 0 });
    d = legen(d, { karte: "thoth", ort: 1 });
    d = legen(d, { karte: "sphinx", ort: 1 });
    d = legen(d, { karte: "imp", ort: 1 }); // Fluch auf die Sphinx
    expect(wertAn(d, 0, 0, 0)).toBe(11); // Cerberos 9 + 2
    expect(wertAn(d, 0, 0, 1)).toBe(4); // Wolpertinger 2 + 2
    expect(summe(d, 0, 0)).toBe(15);
    expect(summe(d, 0, 1)).toBe(8);
    expect(wertAn(d, 1, 0, 0)).toBe(7); // Sphinx 9 − 2
    expect(summe(d, 1, 1)).toBe(15); // Thoth 9 + Imp 5 + 1
    expect(rundenStand(d).orte).toEqual([0, 1, -1]);
    d = legen(d, { karte: "phoenix", ort: 2 });
    expect(rundenStand(d).sieger).toBe(0);
  });

  it("Wildnis +2 am Heimatort, höchstens zwei Karten je Seite und Ort", () => {
    let d = brett(["dryad", "brownie", "banshee"], ["golem", "troll", "imp"]);
    d = legen(d, { karte: "dryad", ort: 2 });
    expect(wertAn(d, 2, 0, 0)).toBe(7); // Magie 5 + 2
    d = legen(d, { karte: "golem", ort: 0 });
    d = legen(d, { karte: "brownie", ort: 2 });
    d = legen(d, { karte: "troll", ort: 0 });
    expect(() => legen(d, { karte: "banshee", ort: 2 })).toThrow();
  });

  it("Volk versetzt beim Ausspielen eine eigene Karte", () => {
    let d = brett(["cerberos", "troll", "x".slice(0, 0) || "golem"], ["imp", "banshee", "dryad"]);
    d = legen(d, { karte: "cerberos", ort: 1 });
    d = legen(d, { karte: "imp", ort: 2 });
    d = legen(d, { karte: "troll", ort: 2, kniff: { von: 1, i: 0, nach: 0 } });
    expect(d.feld[0][0].map(g => g.id)).toEqual(["cerberos"]);
    expect(d.feld[1][0]).toEqual([]);
  });

  it("Passen, Rundenende, Spuk und Siegpunkte", () => {
    let d = brett(["golem", "cerberos", "troll", "brownie"], ["banshee", "dryad", "imp", "thoth"]);
    d = legen(d, { karte: "golem", ort: 0 }); // Arena 9
    d = legen(d, { karte: "banshee", ort: 0 }); // Geist verliert die Arena
    d = legen(d, { karte: "cerberos", ort: 1 }); // Stein 3
    d = passen(d);
    d = passen(d); // Seite 0 passt mit Arena und Stein vorn
    expect(d.runde).toBe(2);
    expect(d.seiten[0].punkte).toBe(1);
    expect(d.seiten[1].hand).toContain("banshee"); // Spuk: zurück auf die Hand
    expect(d.seiten[0].ablage).toEqual(expect.arrayContaining(["golem", "cerberos"]));
    expect(d.amZug).toBe(1); // die Verliererseite beginnt
  });

  it("Passen gibt nur den Zug ab, erst zwei Pässe in Folge enden die Runde", () => {
    let d = brett(["golem", "cerberos", "troll", "brownie"], ["banshee", "dryad", "imp", "thoth"]);
    d = passen(d); // Seite 0 passt
    expect(d.amZug).toBe(1);
    d = legen(d, { karte: "banshee", ort: 0 }); // Seite 1 legt: kein zweiter Pass in Folge
    expect(d.amZug).toBe(0);
    d = legen(d, { karte: "golem", ort: 0 }); // Seite 0 darf wieder legen
    expect(d.seiten[0].passt).toBe(false);
    d = passen(d); // Seite 1 passt
    d = legen(d, { karte: "cerberos", ort: 1 });
    expect(d.runde).toBe(1);
    d = passen(d); // Seite 1 passt
    expect(d.runde).toBe(1);
    d = passen(d); // Seite 0 passt gleich danach: zwei in Folge
    expect(d.runde).toBe(2);
  });

  it("Deckregel: 12 Karten, höchstens 24 Sterne", () => {
    const einStern = KARTEN.filter(k => k.sterne === 1).slice(0, 12).map(k => k.id);
    expect(deckGueltig(einStern)).toBe(true);
    const drei = KARTEN.filter(k => k.sterne === 3).slice(0, 12).map(k => k.id);
    expect(deckGueltig(drei)).toBe(false);
    expect(deckGueltig(einStern.slice(0, 11))).toBe(false);
  });
});

/** Zufälliges gültiges Deck aus der ganzen Kartenliste. */
function zufallsDeck(rnd: () => number): string[] {
  for (;;) {
    const ids: string[] = [];
    let sterne = 0;
    while (ids.length < 12) {
      const k = KARTEN[Math.floor(rnd() * KARTEN.length)];
      if (ids.includes(k.id) || sterne + k.sterne > 24 - (11 - ids.length)) continue;
      ids.push(k.id); sterne += k.sterne;
    }
    if (deckGueltig(ids)) return ids;
  }
}

function spiele(a: Stufe | "zufall", b: Stufe | "zufall", seed: string) {
  const rnd = zufallAus(seed);
  let d = neuesDuell(zufallsDeck(rnd), zufallsDeck(rnd), rnd);
  const start = d.amZug;
  for (let n = 0; n < 200 && !d.ende; n++) {
    const wer = d.amZug === 0 ? a : b;
    const z = wer === "zufall"
      ? (() => { const h = d.seiten[d.amZug].hand; const o = [0, 1, 2].filter(o => d.feld[o][d.amZug].length < 2); return h.length && o.length && rnd() > 0.1 ? { karte: h[Math.floor(rnd() * h.length)], ort: o[Math.floor(rnd() * o.length)] } : null; })()
      : computerZug(d, wer, rnd);
    d = z ? legen(d, z) : passen(d);
  }
  return { ende: d.ende, start };
}

describe("Drei Orte: Computergegner", () => {
  it("jedes Duell endet", () => {
    for (let i = 0; i < 30; i++) expect(spiele("mittel", "mittel", `e${i}`).ende).toBeDefined();
  });
  it("Nachdenken schlägt Zufall deutlich", () => {
    let siege = 0;
    for (let i = 0; i < 60; i++) if (spiele("mittel", "zufall", `z${i}`).ende === "sieg0") siege++;
    expect(siege).toBeGreaterThan(45);
  });
  it("wer beginnt, hat keinen großen Vorteil", () => {
    let starterSiege = 0, entschieden = 0;
    for (let i = 0; i < 120; i++) {
      const { ende, start } = spiele("mittel", "mittel", `s${i}`);
      if (ende === "remis") continue;
      entschieden++;
      if ((ende === "sieg0") === (start === 0)) starterSiege++;
    }
    const quote = starterSiege / entschieden;
    if (process.env.MESSEN) throw new Error("STARTER " + quote + " " + entschieden);
    expect(quote).toBeGreaterThan(0.35);
    expect(quote).toBeLessThan(0.65);
  });
});
