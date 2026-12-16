import { describe, expect, it } from "vitest";
import { KARTEN, karteMit, SPIELBARE_REGIONEN } from "@/lib/bestiarium/daten";
import { beuteKarte, gewinnKarte, leererStand, schenkKarte, tauschen, zuHaben } from "@/lib/bestiarium/stand";
import { deckGueltig } from "@/lib/bestiarium/duell";
import { besteDeck, gegnerDeck, HUETER_VORSPRUNG, hueterAusruestung, hueterMass, duellGroesse, kraftVergleich, STERN_PROZENT, studiertVon, trainerAusruestung, trainerDrei, trainerGegnerAusruestung, trainerSchwere, trainerSterne, TRAINER_STERNE } from "@/lib/bestiarium/deck";
import { HART_STERNE, hueterZuschlag, sterneZuschlag } from "@/lib/bestiarium/schwierigkeit";
import { wahlAnteile } from "@/lib/bestiarium/ortwahl";
import { fokusText, HUETER_FOKUS, HUETER_RANG, PRUEFUNG_FOKUS, PRUEFUNG_PLUS, kannDuell, kiFuerRang, TRAINER, trainerBeute, trainerLohnSterne, wesenFokus, wesenRang } from "@/lib/bestiarium/gegner";
import { DORFLEUTE, KARTEN_DER_REGIONEN } from "@/lib/bestiarium/welt";
import { GEBIET_STUFE, KARTEN_MAX, STUFEN } from "@/lib/bestiarium/stufen";

describe("Gegner mit Stufe und Schwerpunkt", () => {
  it("jede Stufe hat ein Deck in ihrer Größe, gültig mit 2 Sternen je Karte", () => {
    for (const st of STUFEN) {
      for (const region of ["village", "forest", "castle"]) {
        const d = gegnerDeck(region, null, false, st.nr);
        expect(d.length, `${region} ${st.nr}`).toBe(st.karten);
        // Trainer: Sterne je Karte und Dreisterne wie die Obergrenze ihrer Stufe; Hüter nach TRAINER_STERNE +0,3; nie mehr als drei je Karte
        const sterne = (ids: string[]) => ids.reduce((n, id) => n + (KARTEN.find(k => k.id === id)?.sterne ?? 0), 0);
        expect(deckGueltig(d, 999, st.karten), `${region} ${st.nr}`).toBe(true);
        expect(sterne(d), `${region} ${st.nr}`).toBeLessThanOrEqual(Math.round(st.karten * trainerSterne(st.nr)));
        expect(d.filter(id => karteMit(id)?.sterne === 3).length, `${region} ${st.nr}`).toBeLessThanOrEqual(trainerDrei(st.nr));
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

describe("Trainer spielen so stark wie eine Spielerin ihrer Stufe", () => {
  const sterne = (d: string[]) => d.reduce((n, id) => n + (karteMit(id)?.sterne ?? 0), 0) / d.length;
  // Gebiete, die eine Spielerin der Stufe erreicht hat: je Stufe drei, Lehrlinge die ersten drei
  const basis = SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_"));
  const erreicht = (nr: number) => new Set<string>(basis.filter(r => (GEBIET_STUFE[r] ?? 5) <= nr));
  it("innerhalb einer Stufe sind die Leute im dritten Gebiet schwerer als im ersten: mehr Sterne und Dreisterne-Karten", () => {
    expect(trainerSchwere("village", 1)).toBe(0);
    expect(trainerSchwere("waters", 1)).toBe(1);
    expect(trainerSchwere("city", 2)).toBe(0.5);
    expect(trainerSterne(2)).toBe(STUFEN[1].sterneSchnitt);
    expect(trainerSterne(2, 0)).toBeLessThan(trainerSterne(2));
    // Geselle: 0 bis 3 Dreisterne-Karten, wie die Spielerin der Stufe höchstens
    expect([0, 0.5, 1].map(x => trainerDrei(2, x))).toEqual([0, 2, 3]);
    expect(trainerDrei(5, 1, 30)).toBe(30);
    expect(trainerGegnerAusruestung(3, 0.5)).toBeGreaterThan(trainerGegnerAusruestung(3));
    expect(trainerGegnerAusruestung(2, 0, 1)).toBeGreaterThan(trainerGegnerAusruestung(2, 0, 0));
    // +0,1 Sterne je Karte auf Lehrling, +0,25 auf Erzmeister; ein Stern ist STERN_PROZENT wert
    expect(trainerAusruestung(1, 1) - trainerAusruestung(1, 0)).toBe(Math.round(0.1 * STERN_PROZENT));
    expect(trainerAusruestung(5, 1) - trainerAusruestung(5, 0)).toBe(Math.round(0.25 * STERN_PROZENT));
    expect(trainerAusruestung(3, 0, 0.5)).toBeGreaterThan(trainerAusruestung(3, 0));
  });
  it("Trainer spielen etwa gleich stark wie eine Spielerin ihrer Stufe, mit Dreisterne-Karten bis zur Grenze der Stufe", () => {
    const verh: number[] = [];
    for (const [key, t] of Object.entries(TRAINER)) {
      const st = STUFEN[t.rang - 1], n = st.karten, region = key.split(":")[0], schwere = trainerSchwere(region, t.rang);
      const gd = gegnerDeck(region, null, false, t.rang, t.fokus, n, undefined, st.nr, 0, schwere);
      expect(gd.filter(id => karteMit(id)?.sterne === 3).length, key).toBeLessThanOrEqual(trainerDrei(t.rang, schwere, n));
      expect(sterne(gd), key).toBeLessThanOrEqual(Math.round(n * trainerSterne(t.rang, schwere)) / n + 1e-9);
      // die Spielerin: das stärkste Deck aus den Karten der Gebiete, die sie erreicht hat (Dreisterne nur so viele, wie die Stufe erlaubt:
      // aus Verliesen und von Hütern dieser Gebiete), ein Viertel studiert, Ausrüstung wie ein Trainer derselben Stufe
      const pool = KARTEN.filter(k => erreicht(st.nr).has(k.herkunft ?? k.region)).map(k => k.id);
      const mein = besteDeck(pool, undefined, Math.floor(n * st.sterneSchnitt), n, st.dreiMax);
      const v = kraftVergleich(gd, mein, { studiert: mein.slice(0, Math.round(n / 4)), prozent: trainerAusruestung(t.rang),
        studiertGegner: studiertVon(gd, { rang: t.rang, schluessel: key }), prozentGegner: trainerGegnerAusruestung(t.rang, 0, schwere) }).verhaeltnis;
      expect(v, key).toBeGreaterThanOrEqual(0.85);
      expect(v, key).toBeLessThanOrEqual(1.3);
      verh.push(v);
    }
    console.log("Trainer/Spielerin: min", Math.min(...verh).toFixed(2), "max", Math.max(...verh).toFixed(2), "Schnitt", (verh.reduce((a, b) => a + b, 0) / verh.length).toFixed(2));
  });
});

describe("Lohn der Trainer: eine Karte ihrer Region", () => {
  it("leichtere geben eine Einstern-, stärkere eine Zweistern-Karte, aus ihrer eigenen Region (Hauptstadt: Dorf)", () => {
    expect(trainerLohnSterne("village:baeckerin")).toBe(1);
    expect(trainerLohnSterne("waters:mueller")).toBe(2);
    expect(trainerLohnSterne("moor:steinkundiger")).toBe(2);
    const s = leererStand();
    for (const key of Object.keys(TRAINER)) {
      const id = trainerBeute(key, s, () => 0.3);
      if (!id) continue;
      const k = karteMit(id)!, ort = key.split(":")[0], r = ort === "city" ? "village" : (KARTEN_DER_REGIONEN[ort] ? ort : null);
      expect(k.sterne, key).toBeLessThanOrEqual(2);
      if (r) expect([k.region, k.herkunft], key).toContain(r);
    }
    // man bekommt bevorzugt eine, die man noch nicht hat
    const erste = trainerBeute("village:baeckerin", s, () => 0)!;
    expect(trainerBeute("village:baeckerin", schenkKarte(s, erste).stand, () => 0)).not.toBe(erste);
  });
});

describe("Hüter sind stärker als eine Spielerin ihrer Stufe", () => {
  it("auch gegen eine gut vorbereitete Spielerin (alles studiert, beste Ausrüstung der Stufe) etwas stärker", () => {
    const basis = SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_"));
    for (const [region, rang] of Object.entries(HUETER_RANG)) {
      const st = STUFEN[rang - 1], n = st.karten;
      const gd = gegnerDeck(region, null, true, rang, undefined, n, undefined, st.nr, 0);
      const gebiete = new Set<string>(basis.filter(r => (GEBIET_STUFE[r] ?? 5) <= st.nr));
      const mein = besteDeck(KARTEN.filter(k => gebiete.has(k.herkunft ?? k.region)).map(k => k.id), undefined, Math.floor(n * st.sterneSchnitt), n, st.dreiMax);
      const opt = { studiertGegner: studiertVon(gd, { hueter: true, rang, schluessel: region }), prozentGegner: hueterAusruestung(gd, rang) };
      const gut = kraftVergleich(gd, mein, { ...opt, studiert: mein, prozent: trainerAusruestung(rang, 1) }).verhaeltnis;
      const normal = kraftVergleich(gd, mein, { ...opt, studiert: mein.slice(0, Math.round(n / 4)), prozent: trainerAusruestung(rang) }).verhaeltnis;
      expect(gut, region).toBeGreaterThanOrEqual(HUETER_VORSPRUNG - 0.02);
      expect(normal, region).toBeGreaterThan(1.2);
      // Siegesserie und schwerer Modus legen noch etwas drauf
      expect(hueterAusruestung(gd, rang, 0.25), region).toBeGreaterThan(hueterAusruestung(gd, rang));
    }
  });
});

describe("Hüter über der Spielerin", () => {
  const drei = (ids: string[]) => ids.filter(id => karteMit(id)?.sterne === 3).length;
  it("bringt so viele Karten wie sie, mit den Dreisterne-Karten der Stufe darunter", () => {
    expect(hueterMass(2, 1)).toEqual({ darueber: true, stufe: 1 });
    for (const rang of [2, 3, 4, 5]) {
      const meine = rang - 1, n = STUFEN[meine - 1].karten;
      const d = gegnerDeck("forest", null, true, rang, undefined, n, undefined, meine);
      expect(d.length, `Rang ${rang}`).toBe(n);
      expect(drei(d), `Rang ${rang}`).toBeLessThanOrEqual(STUFEN[meine - 1].dreiMax + 2);
    }
  });
  it("auf ihrer Stufe und darunter bleibt er, wie er ist", () => {
    for (const meine of [3, 4]) {
      expect(hueterMass(3, meine)).toEqual({ darueber: false, stufe: 3 });
      expect(gegnerDeck("forest", null, true, 3, undefined, 24, undefined, meine)).toHaveLength(24);
    }
  });
});

describe("Die ersten Hüter lassen dem Lehrling eine Wahl", () => {
  const gebiete = new Set(["village", "forest", "waters"]);
  const pool = KARTEN.filter(k => k.id !== "mimic" && gebiete.has(k.herkunft ?? k.region)).map(k => k.id);
  it("auch ohne Ausrüstung darf er gegen jeden Hüter der Stufe 1 und die erste Prüfung mindestens einen Ort wählen", () => {
    for (const [ort, fokus, plus] of [["village", HUETER_FOKUS.village, 0], ["forest", HUETER_FOKUS.forest, 0], ["waters", HUETER_FOKUS.waters, 0], ["city", PRUEFUNG_FOKUS[0], PRUEFUNG_PLUS]] as const) {
      for (const n of [STUFEN[0].karten, STUFEN[0].kartenMax]) {
        const mein = besteDeck(pool, undefined, n * STUFEN[0].sterneSchnitt, n, STUFEN[0].dreiMax);
        const gd = gegnerDeck(ort, null, true, 2, fokus, mein.length, undefined, 1, plus);
        const w = wahlAnteile(mein.slice(0, duellGroesse(mein.length, gd.length)), gd, {
          gegnerMind: 1, studiert: mein.slice(0, n / 2), studiertGegner: studiertVon(gd, { rang: 2, schluessel: `hueter:${ort}` }),
          prozentGegner: hueterAusruestung(gd, hueterMass(2, 1).stufe, plus),
        }, undefined, () => 0.9);
        expect(w.ich, `${ort} ${n}`).toBeGreaterThanOrEqual(1);
      }
    }
  });
  it("die Siegesserie zählt gegen Lehrlinge nicht, der schwere Modus schon", () => {
    const serie = { lauf: [1, 1, 1, 1, 1] as (0 | 1)[] };
    expect(sterneZuschlag(serie)).toBeGreaterThan(0);
    expect(hueterZuschlag(serie, 1)).toBe(0);
    expect(hueterZuschlag({ ...serie, schwer: true }, 1)).toBe(HART_STERNE);
    expect(hueterZuschlag(serie, 2)).toBe(sterneZuschlag(serie));
  });
});

describe("Dreisterne-Karten gibt es nur einmal", () => {
  const drei = KARTEN.find(k => k.sterne === 3)!.id, zwei = KARTEN.find(k => k.sterne === 2)!.id;
  it("ein zweiter Gewinn, eine Beute oder ein Tausch bringt keine Kopie", () => {
    let s = gewinnKarte(leererStand(), drei, 1).stand;
    s = gewinnKarte(s, drei, 2).stand;
    s = schenkKarte(s, drei).stand;
    expect(s.kopien?.[drei]).toBeUndefined();
    expect(zuHaben(s, drei)).toBe(false);
    expect(beuteKarte([drei], s, () => 0)).toBeNull();
    // Zweisterne bleiben, wie sie sind: doppelt und tauschbar
    let z = gewinnKarte(gewinnKarte(leererStand(), zwei, 1).stand, zwei, 2).stand;
    expect(z.kopien?.[zwei]).toBe(1);
    z = tauschen({ ...z, karten: { ...z.karten, [drei]: "getroffen" } }, zwei, drei);
    expect(z.kopien?.[drei]).toBeUndefined();
  });
});
