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
    d = passen(d);
    d = passen(d);
    d = passen(d); // Seite 0 passt zweimal in Folge, mit Arena und Stein vorn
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
    d = passen(d); // Seite 0 passt zum ersten Mal in Folge: noch kein Ende
    expect(d.runde).toBe(1);
    d = passen(d); // Seite 1 passt wieder
    d = passen(d); // Seite 0 passt zum zweiten Mal in Folge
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
    expect(siege).toBeGreaterThan(36);   // klar über der Hälfte von 60; Auffüllen der Hand und das sofortige Ende bei leerer Hand in Runde 3 nützen auch dem Zufallsspieler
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

describe("Nachziehen vor der nächsten Runde", () => {
  it("wer sechs Karten gespielt hat, bekommt die restlichen vier; wer wenig gespielt hat, mindestens zwei", () => {
    const zwoelf = KARTEN.slice(0, 12).map(x => x.id);
    const gegner = KARTEN.slice(12, 24).map(x => x.id);
    let d = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
    expect(d.seiten[0].hand.length).toBe(9);   // wer beginnt, hat eine mehr
    // Seite 0 legt je 2 Karten an zwei Orten (4; alle drei Orte in Runde 1 wären schon der schnelle Sieg), Seite 1 passt gleich;
    // dann endet die Runde über Pässe
    const ids = [...d.seiten[0].hand];
    let n = 0;
    for (let i = 0; i < 4 && !d.ende; i++) {
      d = legen(d, { karte: ids[n++], ort: Math.floor(i / 2) });
      d = passen(d);   // Seite 1 passt
    }
    expect(d.seiten[0].stapel.length).toBe(3);
    const stapelVorher = [...d.seiten[0].stapel];
    while (d.runde === 1 && !d.ende) d = passen(d);
    expect(d.runde).toBe(2);
    expect(d.seiten[0].stapel.length).toBe(0);                       // der ganze Stapel kam auf die Hand
    expect(d.seiten[0].hand.length).toBe(9 - 4 + 3);                  // 5 übrig + 3 nachgezogen
    // Seite 1 hat nichts gespielt: Hand 8 (voll), zieht mindestens 2 nach
    expect(d.seiten[1].hand.length).toBe(8 + 2);
    // Das Duell merkt sich die nachgezogenen Karten (das Brett spielt sie einzeln in die Hand): die letzten der Hand, in Zugreihenfolge
    expect(d.gezogen?.[0]).toEqual(stapelVorher);
    expect(d.seiten[0].hand.slice(-3)).toEqual(stapelVorher);
    expect(d.gezogen?.[1]).toHaveLength(2);
    expect(d.seiten[1].hand.slice(-2)).toEqual(d.gezogen?.[1]);
  });
});

import { kniffeNach, proOrtVon } from "@/lib/bestiarium/duell";
describe("Runde 3 und Kniff", () => {
  it("Runde 3: Wer keine Karte mehr hat, verliert nicht sofort: Der andere darf noch bis zu zwei Karten legen, dann wird gewertet", () => {
    const zwoelf = KARTEN.slice(0, 12).map(x => x.id), gegner = KARTEN.slice(12, 24).map(x => x.id);
    let d = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
    d = { ...d, runde: 3, seiten: [{ ...d.seiten[0], hand: [d.seiten[0].hand[0]], stapel: [] }, { ...d.seiten[1], stapel: [] }] };
    d = legen(d, { karte: d.seiten[0].hand[0], ort: 0 });   // Seite 0 legt ihre letzte Karte
    expect(d.seiten[0].hand.length).toBe(0);
    expect(d.ende).toBeUndefined();
    expect(d.amZug).toBe(1);
    d = legen(d, { karte: d.seiten[1].hand[0], ort: 1 });   // erste Karte des Gegners
    expect(d.ende).toBeUndefined();
    expect(d.amZug).toBe(1);                                 // Seite 0 kann nicht mehr: Seite 1 ist wieder dran
    d = legen(d, { karte: d.seiten[1].hand[0], ort: 2 });   // zweite Karte: jetzt wird gewertet
    expect(d.ende).toBeDefined();
    expect(d.seiten[1].hand.length).toBeGreaterThan(0);      // die gesparten Karten bleiben nicht ungenutzt verloren: Er hat sie gespielt, bis das Limit griff
    // in Runde 1 geht es mit leerer Hand einfach weiter
    let e = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
    e = { ...e, seiten: [{ ...e.seiten[0], hand: [e.seiten[0].hand[0]], stapel: [] }, e.seiten[1]] };
    e = legen(e, { karte: e.seiten[0].hand[0], ort: 0 });
    expect(e.ende).toBeUndefined();
    expect(e.nachspiel).toBeUndefined();
  });
  it("Hat eine Seite für Runde 3 gar keine Karten mehr, gewinnt die andere die Runde kampflos", () => {
    const zwoelf = KARTEN.slice(0, 12).map(x => x.id), gegner = KARTEN.slice(12, 24).map(x => x.id);
    let d = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
    d = { ...d, runde: 2, seiten: [{ ...d.seiten[0], hand: [], stapel: [] }, { ...d.seiten[1] }] };
    for (let i = 0; i < 12 && d.runde === 2 && !d.ende; i++) d = passen(d);
    expect(d.ende).toBe("sieg1");
    expect(d.rundenSieger.at(-1)).toBe(1);
    expect(d.letzte?.runde).toBe(3);
    // beide ohne Karten: die Runde endet unentschieden
    let e = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
    e = { ...e, runde: 2, seiten: [{ ...e.seiten[0], hand: [], stapel: [] }, { ...e.seiten[1], hand: [], stapel: [] }] };
    for (let i = 0; i < 12 && e.runde === 2 && !e.ende; i++) e = passen(e);
    expect(e.ende).toBe("remis");
  });
  it("Kniff wird nur angeboten, wenn nach dem Legen noch ein Platz frei ist", () => {
    const zwoelf = KARTEN.slice(0, 12).map(x => x.id), gegner = KARTEN.slice(12, 24).map(x => x.id);
    const d = neuesDuell(zwoelf, gegner, () => 0.4, { beginnt: 0 });
    const cap = proOrtVon(d, 0);
    const voll = (n: number) => Array.from({ length: cap }, (_, i) => ({ id: zwoelf[(n * cap + i) % 12], fluch: 0 }));
    // Orte 0 und 1 voll, Ort 2 hat nur einen freien Platz: Wer dort legt, kann nichts mehr versetzen
    const brett = { ...d, feld: [[voll(0), []], [voll(1), []], [voll(2).slice(0, cap - 1), []]] as typeof d.feld };
    expect(kniffeNach(brett, 0, 2)).toEqual([]);
    // Legt man an einen vollen-Rand-Ort mit Platz an anderer Stelle, bleibt ein Ziel
    const brett2 = { ...d, feld: [[voll(0).slice(0, cap - 1), []], [voll(1), []], [voll(2).slice(0, cap - 2), []]] as typeof d.feld };
    expect(kniffeNach(brett2, 0, 2).length).toBeGreaterThan(0);
  });
});

import { heimVon } from "@/lib/bestiarium/duell";
import { karteMit } from "@/lib/bestiarium/daten";
describe("Heimatort der Wildnis: der erste gewählte Ort", () => {
  it("Wildnis bekommt +2 am Heimatort der eigenen Seite, nicht am Heimatort des Gegners; ohne Wahl gilt der geloste", () => {
    const wild = KARTEN.find(x => x.klasse === "wild")!.id;
    const rest = KARTEN.filter(x => x.id !== wild).slice(0, 11).map(x => x.id);
    const orte: ["arena", "kreis", "stein"] = ["arena", "kreis", "stein"];
    const duell = (heimOrte?: ["arena" | "kreis" | "stein" | undefined, "arena" | "kreis" | "stein" | undefined]) =>
      neuesDuell([wild, ...rest], [wild, ...rest.slice().reverse()], () => 0.4, { orte, beginnt: 0, heim: 2, heimOrte });
    const d = duell(["kreis", "arena"]);
    expect(heimVon(d, 0)).toBe(1);
    expect(heimVon(d, 1)).toBe(0);
    const mitWild = (ort: number) => {
      let x = { ...d, seiten: [{ ...d.seiten[0], hand: [wild] }, d.seiten[1]] as typeof d.seiten };
      x = legen(x, { karte: wild, ort });
      return wertAn(x, ort, 0, 0) - karteMit(wild)!.werte[ORTE_WERT[orte[ort]]];
    };
    expect(mitWild(1)).toBe(2);   // eigener Heimatort (Zauberkreis)
    expect(mitWild(0)).toBe(0);   // Heimatort des Gegners zählt nicht für mich
    expect(mitWild(2)).toBe(0);
    // keine Wahl: der geloste Ort (heim = 2) gilt für beide Seiten
    const e = duell(undefined);
    expect([heimVon(e, 0), heimVon(e, 1)]).toEqual([2, 2]);
    expect(heimVon(duell([undefined, "stein"]), 0)).toBe(2);
  });
});
const ORTE_WERT = { arena: "phy", kreis: "mag", stein: "int" } as const;

describe("Fluch bleibt an der Karte, auch beim Versetzen (beide Seiten gleich)", () => {
  it("meine verfluchte Karte behält den Fluch nach dem Kniff, ebenso die verfluchte Karte des Gegners", () => {
    const schatten = KARTEN.find(x => x.klasse === "shadow")!.id, volk = KARTEN.find(x => x.klasse === "folk")!.id;
    const andere = KARTEN.filter(x => !["shadow", "folk"].includes(x.klasse)).slice(0, 24).map(x => x.id);
    const start = () => {
      const d = neuesDuell([volk, schatten, ...andere.slice(0, 10)], [volk, schatten, ...andere.slice(10, 20)], () => 0.4, { beginnt: 0, orte: ["arena", "kreis", "stein"] });
      return { ...d, seiten: [{ ...d.seiten[0], hand: [andere[0], volk, schatten] }, { ...d.seiten[1], hand: [andere[10], volk, schatten] }] as typeof d.seiten };
    };
    // Gegner verflucht meine Karte, ich versetze sie
    let d = start();
    d = legen(d, { karte: andere[0], ort: 0 });
    d = legen(d, { karte: schatten, ort: 0 });
    expect(d.feld[0][0][0].fluch).toBe(-2);
    d = legen(d, { karte: volk, ort: 2, kniff: { von: 0, i: 0, nach: 1 } });
    expect(d.feld[1][0][0]).toMatchObject({ id: andere[0], fluch: -2 });
    // Ich verfluche seine Karte, er versetzt sie
    d = start();
    d = { ...d, amZug: 1 };
    d = legen(d, { karte: andere[10], ort: 0 });
    d = legen(d, { karte: schatten, ort: 0 });
    expect(d.feld[0][1][0].fluch).toBe(-2);
    d = legen(d, { karte: volk, ort: 2, kniff: { von: 0, i: 0, nach: 1 } });
    expect(d.feld[1][1][0]).toMatchObject({ id: andere[10], fluch: -2 });
  });
});

import { kniffZielFrei } from "@/lib/bestiarium/duell";
describe("Kniff-Ziel bei größerem Platz je Ort", () => {
  it("bei 3 (und 4, 5) Karten je Ort darf man an einen Ort mit Karten versetzen, solange nach dem Legen noch Platz ist", () => {
    const eigene = KARTEN.slice(0, 12).map(x => x.id), gegner = KARTEN.slice(12, 24).map(x => x.id);
    for (const cap of [2, 3, 4, 5]) {
      const d0 = neuesDuell(eigene, gegner, () => 0.4, { beginnt: 0, proOrt: [cap, cap] });
      const mit = (n: number[]) => ({ ...d0, feld: n.map(c => [Array.from({ length: c }, (_, i) => ({ id: eigene[i], fluch: 0 })), []]) as typeof d0.feld });
      // Karte liegt an Ort 0 (von); die Volk-Karte kommt an Ort 2. Ziel Ort 1 hat cap − 1 Karten: frei. Mit cap Karten: voll.
      expect(kniffZielFrei(mit([1, cap - 1, 0]), 0, 2, 0, 1), `cap ${cap} Ziel mit ${cap - 1}`).toBe(true);
      expect(kniffZielFrei(mit([1, cap, 0]), 0, 2, 0, 1), `cap ${cap} Ziel voll`).toBe(false);
      // Ziel ist der Ort der neuen Karte: Dort belegt sie einen Platz
      expect(kniffZielFrei(mit([1, 0, cap - 2]), 0, 2, 0, 2), `cap ${cap} eigener Ort mit ${cap - 2}`).toBe(true);
      expect(kniffZielFrei(mit([1, 0, cap - 1]), 0, 2, 0, 2), `cap ${cap} eigener Ort mit ${cap - 1}`).toBe(false);
      expect(kniffZielFrei(mit([1, 0, 0]), 0, 2, 0, 0)).toBe(false);   // nicht an den eigenen Ort zurück
    }
  });
});

describe("Schneller Sieg: alle drei Orte in der ersten Runde", () => {
  const staerke = (id: string) => { const w = KARTEN.find(k => k.id === id)!.werte; return w.phy + w.mag + w.int + w.elu + w.soc; };
  const sortiert = [...KARTEN].sort((a, b) => staerke(b.id) - staerke(a.id)).map(k => k.id);
  const stark = sortiert.slice(0, 12), schwach = sortiert.slice(-12);
  /** setzt auf jeden Ort je eine Karte beider Seiten und lässt beide passen, bis die Runde zu Ende ist */
  const ersteRunde = (eigene: string[], gegner: string[]) => {
    let d = neuesDuell(eigene, gegner, () => 0.4, { beginnt: 0 });
    d = { ...d, feld: [0, 1, 2].map(o => [[{ id: eigene[o], fluch: 0 }], [{ id: gegner[o], fluch: 0 }]]) as typeof d.feld };
    for (let i = 0; i < 12 && !d.ende && d.runde === 1; i++) d = passen(d);
    return d;
  };
  it("Wer in Runde 1 alle drei Orte hält, hat gewonnen: nur ein Rundenpunkt, aber das Duell ist entschieden", () => {
    const d = ersteRunde(stark, schwach);
    expect(d.rundenSieger).toEqual([0]);
    expect(d.seiten[0].punkte).toBe(1);
    expect(d.ende).toBe("sieg0");
    expect(d.schnell).toBe(true);
    const spiegel = ersteRunde(schwach, stark);
    expect(spiegel.ende).toBe("sieg1");
    expect(spiegel.schnell).toBe(true);
  });
  it("zwei von drei Orten reichen nicht: Das Duell geht in die zweite Runde", () => {
    let d = neuesDuell(stark, schwach, () => 0.4, { beginnt: 0 });
    d = { ...d, feld: [[[{ id: stark[0], fluch: 0 }], [{ id: schwach[0], fluch: 0 }]], [[{ id: stark[1], fluch: 0 }], [{ id: schwach[1], fluch: 0 }]], [[{ id: schwach[2], fluch: 0 }], [{ id: stark[2], fluch: 0 }]]] as typeof d.feld };
    for (let i = 0; i < 12 && !d.ende && d.runde === 1; i++) d = passen(d);
    expect(d.rundenSieger).toEqual([0]);
    expect(d.ende).toBeUndefined();
    expect(d.runde).toBe(2);
    expect(d.schnell).toBeUndefined();
  });
});
