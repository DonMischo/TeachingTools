import { describe, expect, it } from "vitest";
import { KARTEN, karteMit, SPIELBARE_REGIONEN, type Karte } from "@/lib/bestiarium/daten";
import { besteDeck, deckSterne } from "@/lib/bestiarium/deck";
import { besterWert, DECK_STERNE, deckGueltig, legen, neuesDuell, passen, summe, wertAn, wuerfleRegeln, type Duell, type OrtArt } from "@/lib/bestiarium/duell";
import { leererStand, mitStufe, versteckt, type Stand } from "@/lib/bestiarium/stand";
import { BIOTOP, erweitere, RAND } from "@/lib/bestiarium/umland";
import { begehbar, DORFLEUTE, erreichbar, KARTEN_DER_REGIONEN, ORTE, STADT } from "@/lib/bestiarium/welt";
import { achtel, brauchtGeruecht, sichtbareWesen, spuersinn, truhen, UNTERWEGS, weltFuer, wesenPlan, wittert } from "@/lib/bestiarium/weltbau";
import { ordne, ORDNUNG } from "@/components/bestiarium/Ordnung";

const welt = weltFuer("probe");
const wesenIn = (region: string) => KARTEN.filter(k => k.region === region && k.id !== "mimic");
const da = (ort: string, p: [number, number]) => { const k = welt.orte[ort]; return !!erreichbar(k)[p[1] * k.breite + p[0]]; };

describe("Umland: prozedurale Landschaft um jede Region", () => {
  it("dieselbe Saat ergibt dieselbe Welt, eine andere Saat eine andere", () => {
    const a = erweitere(KARTEN_DER_REGIONEN.village, "village", "x1"), b = erweitere(KARTEN_DER_REGIONEN.village, "village", "x1"), c = erweitere(KARTEN_DER_REGIONEN.village, "village", "x2");
    expect(a.karte.raster).toEqual(b.karte.raster);
    expect(a.verstecke).toEqual(b.verstecke);
    expect(a.karte.raster).not.toEqual(c.karte.raster);
  });

  it("der handgebaute Kern bleibt unverändert in der Mitte, alle Punkte sind verschoben", () => {
    for (const region of SPIELBARE_REGIONEN) {
      const kern = KARTEN_DER_REGIONEN[region], k = welt.orte[region];
      expect(k.breite).toBe(kern.breite + 2 * RAND);
      expect(k.kern).toEqual([RAND, RAND, kern.breite, kern.hoehe]);
      for (let y = 0; y < kern.hoehe; y++) expect(k.raster[y + RAND].slice(RAND, RAND + kern.breite), `${region} Zeile ${y}`).toBe(kern.raster[y]);
      expect(k.start).toEqual([kern.start[0] + RAND, kern.start[1] + RAND]);
      if (kern.stein) expect(k.stein).toEqual([kern.stein[0] + RAND, kern.stein[1] + RAND]);
    }
  });

  it("jeder Ausgang liegt am neuen Kartenrand, ist zu Fuß erreichbar und führt auf ein erreichbares Feld der Nachbarkarte", () => {
    for (const [ort, k] of Object.entries(welt.orte)) {
      for (const a of k.ausgaenge ?? []) {
        if (KARTEN_DER_REGIONEN[ort]) expect(a.p[0] === 0 || a.p[1] === 0 || a.p[0] === k.breite - 1 || a.p[1] === k.hoehe - 1, `${ort} → ${a.ziel} am Rand`).toBe(true);
        expect(da(ort, a.p), `${ort} → ${a.ziel} erreichbar`).toBe(true);
        const drueben = welt.orte[a.ziel];
        expect(drueben, a.ziel).toBeTruthy();
        expect(begehbar(drueben, a.an) && da(a.ziel, a.an), `${ort} → ${a.ziel} Ankunft ${a.an}`).toBe(true);
        expect(drueben.ausgaenge?.some(z => z.p[0] === a.an[0] && z.p[1] === a.an[1]), `${ort} → ${a.ziel}: Ankunft nicht auf einem Ausgang`).toBeFalsy();
      }
    }
  });

  it("Türen führen hinein und wieder auf ein erreichbares Feld hinaus; Leute und Stein sind erreichbar", () => {
    for (const [ort, k] of Object.entries(welt.orte)) {
      for (const tu of k.tueren ?? []) {
        const ziel = welt.orte[tu.ziel];
        const an = tu.an ?? ziel.start;
        expect(begehbar(ziel, an), `${ort} → ${tu.ziel} Ankunft`).toBe(true);
        if (KARTEN_DER_REGIONEN[tu.ziel]) expect(da(tu.ziel, an), `${ort} → ${tu.ziel} draußen erreichbar`).toBe(true);
      }
      const nachbarErreichbar = (p: [number, number]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => begehbar(k, [p[0] + dx, p[1] + dy]) && da(ort, [p[0] + dx, p[1] + dy]));
      for (const n of welt.leute[ort] ?? []) expect(nachbarErreichbar(n.p), `${ort}: ${n.id}`).toBe(true);
      if (k.stein) expect(nachbarErreichbar(k.stein), `${ort}: Stein`).toBe(true);
    }
    // Leute in den Regionen stehen dort, wo sie im Kern stehen
    expect(welt.leute.village[0].p).toEqual([DORFLEUTE.village[0].p[0] + RAND, DORFLEUTE.village[0].p[1] + RAND]);
    expect(welt.leute[STADT]).toBe(DORFLEUTE[STADT]);
  });

  it("jede Region hat Verstecke im Umland: erreichbar, mit Abstand, außerhalb des Kerns", () => {
    for (const region of SPIELBARE_REGIONEN) {
      const u = welt.umland[region], k = u.karte;
      expect(u.verstecke.length, region).toBeGreaterThanOrEqual(10);
      for (const v of u.verstecke) {
        expect(BIOTOP[v.art], v.art).toBeTruthy();
        expect(da(region, v.platz), `${region}: ${v.art} bei ${v.platz}`).toBe(true);
        const [kx, ky, kb, kh] = k.kern!;
        expect(v.p[0] < kx || v.p[1] < ky || v.p[0] >= kx + kb || v.p[1] >= ky + kh, `${region}: ${v.art} im Kern`).toBe(true);
        expect(k.objekte.some(o => o.art === v.art && o.x === v.p[0] && o.y === v.p[1])).toBe(true);
      }
      for (const a of u.verstecke) for (const b of u.verstecke) if (a !== b) expect(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), region).toBeGreaterThanOrEqual(6);
    }
  });

  it("Truhen stehen erreichbar im Umland; in jeder Region sitzt mindestens eine Mimik", () => {
    for (const region of SPIELBARE_REGIONEN) {
      const liste = truhen(welt, region);
      expect(liste.length, region).toBeGreaterThanOrEqual(3);
      for (const tr of liste) expect(da(region, tr.p), `${region}: ${tr.schluessel}`).toBe(true);
      expect(liste.some(tr => tr.mimik), region).toBe(true);
      expect(liste.some(tr => !tr.mimik), region).toBe(true);
    }
    expect(truhen(welt, STADT)).toEqual([]);
    expect(karteMit("mimic")?.name.de).toBe("Mimik");
  });
});

describe("Wesen suchen: Standorte, Gerüchte, Flucht, Spürsinn", () => {
  const alle = (region: string): Stand => {
    let s = leererStand();
    for (const k of wesenIn(region)) if (brauchtGeruecht(k)) s = mitStufe(s, k.id, "geruecht");
    return s;
  };

  it("jedes Wesen hat ein Zuhause; an einem Standort warten mehrere, es zeigt sich immer nur eines", () => {
    for (const region of SPIELBARE_REGIONEN) {
      const ws = wesenIn(region), plan = wesenPlan(welt, region, ws);
      for (const w of ws) {
        const h = plan.heim.get(w.id);
        expect(h, `${region}: ${w.id}`).toBeTruthy();
        expect(begehbar(welt.orte[h!.ort], h!.p), `${region}: ${w.id} auf ${h!.p}`).toBe(true);
      }
      const sicht = sichtbareWesen(welt, region, ws, alle(region), () => true);
      const draussen = sicht.filter(x => x.ort === region);
      expect(draussen.length, region).toBeLessThanOrEqual(UNTERWEGS);
      expect(draussen.length, region).toBeGreaterThan(Math.min(5, ws.length - 6));
      // locker verteilt: nie zwei Wesen dicht beieinander
      for (const a of draussen) for (const b of draussen) if (a !== b) expect(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), `${region}: ${a.karte.id} / ${b.karte.id}`).toBeGreaterThanOrEqual(5);
      // nichts steht auf Leuten
      for (const x of sicht) for (const n of welt.leute[x.ort] ?? []) expect(x.p[0] === n.p[0] && x.p[1] === n.p[1]).toBe(false);
    }
  });

  it("seltenere Wesen zeigen sich erst nach einem Gerücht", () => {
    const ws = wesenIn("village");
    const ohne = sichtbareWesen(welt, "village", ws, leererStand(), () => true);
    expect(ohne.length).toBeGreaterThan(5);
    expect(ohne.every(x => !brauchtGeruecht(x.karte))).toBe(true);
    const selten = ws.find(k => k.sterne === 3)!;
    const mit = sichtbareWesen(welt, "village", ws, mitStufe(leererStand(), selten.id, "geruecht"), () => true);
    expect(mit.some(x => x.karte.id === selten.id)).toBe(true);
  });

  it("wer gesammelt ist, macht Platz: Am selben Standort zeigt sich das nächste Wesen", () => {
    const ws = wesenIn("village");
    const s0 = alle("village");
    const vorher = sichtbareWesen(welt, "village", ws, s0, () => true).filter(x => x.ort === "village");
    const erstes = vorher[0];
    const nachher = sichtbareWesen(welt, "village", ws, mitStufe(s0, erstes.karte.id, "getroffen"), () => true);
    expect(nachher.some(x => x.karte.id === erstes.karte.id)).toBe(false);
    // die anderen bleiben, wo sie waren
    for (const x of vorher.slice(1)) {
      const neu = nachher.find(n => n.karte.id === x.karte.id);
      if (neu) expect(neu.p).toEqual(x.p);
    }
  });

  it("ein geflohenes Wesen steht an einem anderen, freien Standort", () => {
    const ws = wesenIn("forest");
    const s = alle("forest");
    const vorher = sichtbareWesen(welt, "forest", ws, s, () => true).filter(x => x.ort === "forest");
    const scheu = vorher.find(x => versteckt(x.karte)) ?? vorher[0];
    const nachher = sichtbareWesen(welt, "forest", ws, s, () => true, { [scheu.karte.id]: 1 }).filter(x => x.ort === "forest");
    const neu = nachher.find(x => x.karte.id === scheu.karte.id)!;
    expect(neu.p).not.toEqual(scheu.p);
    expect(neu.geflohen).toBe(true);
    expect(nachher.filter(x => x.p[0] === neu.p[0] && x.p[1] === neu.p[1]).length).toBe(1);
  });

  it("Spürsinn: schwache, feinsinnige Wesen wittern das nächste Wesen und zeigen die Richtung", () => {
    const mit = KARTEN.filter(k => spuersinn(k) > 0);
    expect(mit.length).toBeGreaterThan(40);
    expect(mit.every(k => k.werte.phy <= 4)).toBe(true);
    expect(KARTEN.some(k => spuersinn(k) === 0)).toBe(true);
    expect(wittert([10, 10], [{ p: [10, 2] }, { p: [40, 10] }], 20)).toEqual({ richtung: 0, nah: false });
    expect(wittert([10, 10], [{ p: [13, 13] }], 20)).toEqual({ richtung: 3, nah: true });
    expect(wittert([10, 10], [{ p: [60, 10] }], 20)).toBeNull();
    expect([achtel([0, 0], [5, 0]), achtel([0, 0], [-5, 5]), achtel([0, 0], [0, 9]), achtel([0, 0], [-9, -1])]).toEqual([2, 5, 4, 6]);
  });

  it("Incubus und Succubus sind zwei Wesen mit eigenem Namen", () => {
    expect(karteMit("incubus")?.name.de).toBe("Incubus");
    expect(karteMit("succubus")?.name.de).toBe("Succubus");
  });
});

describe("Duell: Ortsregeln, Lernbonus, Rundenbild, Sterne", () => {
  const eins = (wert: (k: Karte) => boolean) => KARTEN.find(k => k.sterne === 1 && k.klasse !== "wild" && k.klasse !== "beast" && wert(k))!;
  const deck = KARTEN.filter(k => k.sterne === 1).slice(0, 12).map(k => k.id);
  const brett = (regeln: Duell["regeln"], studiert?: string[]) =>
    neuesDuell(deck, deck, () => 0.3, { orte: ["arena", "kreis", "stein"] as [OrtArt, OrtArt, OrtArt], heim: 2, beginnt: 0, regeln, studiert });

  it("Rückenwind zählt die Hälfte eines zweiten Werts dazu, Gegenwind zieht ein Drittel ab, Enge hilft kleinen Wesen", () => {
    const k = karteMit(brett(undefined).seiten[0].hand[0])!;
    const wert = (regeln: Duell["regeln"]) => { const d = legen(brett(regeln), { karte: k.id, ort: 0 }); return wertAn(d, 0, 0, 0); };
    const grund = wert(undefined);
    expect(wert([{ art: "dazu", wert: "soc" }, null, null])).toBe(grund + Math.floor(k.werte.soc / 2));
    expect(wert([{ art: "abzug", wert: "elu" }, null, null])).toBe(grund - Math.floor(k.werte.elu / 3));
    expect(wert([{ art: "eng" }, null, null])).toBe(grund + 1);
    expect(wert([null, { art: "eng" }, null])).toBe(grund);
  });

  it("Stille schaltet Klassenfähigkeiten ab", () => {
    const tiere = KARTEN.filter(k => k.klasse === "beast" && k.sterne === 1).slice(0, 2).map(k => k.id);
    const d0 = neuesDuell([...tiere, ...deck.filter(x => !tiere.includes(x)).slice(0, 10)], deck, () => 0.99, { orte: ["arena", "kreis", "stein"], heim: 2, beginnt: 0 });
    const spiele = (regeln: Duell["regeln"]) => {
      let d: Duell = { ...d0, regeln, seiten: [{ ...d0.seiten[0], hand: [...tiere] }, { ...d0.seiten[1] }] };
      d = legen(d, { karte: tiere[0], ort: 0 });
      d = passen(d);
      d = legen(d, { karte: tiere[1], ort: 0 });
      return summe(d, 0, 0);
    };
    expect(spiele(undefined) - spiele([{ art: "still" }, null, null])).toBe(4);   // zweimal Rudel +2
  });

  it("gewürfelte Regeln: ein oder zwei Orte, nie mit dem Wert des Ortes selbst", () => {
    for (let n = 0; n < 200; n++) {
      const r = wuerfleRegeln(["arena", "kreis", "stein"]);
      const mit = r.filter(Boolean);
      expect(mit.length === 1 || mit.length === 2).toBe(true);
      r.forEach((x, i) => { if (x && (x.art === "dazu" || x.art === "abzug")) expect(x.wert).not.toBe(["phy", "mag", "int"][i]); });
    }
  });

  it("studierte Karten zählen am Ort ihres höchsten Werts +1, nur für die Spielerin", () => {
    const k = eins(x => besterWert(x) === "phy");
    const d = (studiert?: string[]) => {
      const neu = brett(undefined, studiert);
      return legen({ ...neu, seiten: [{ ...neu.seiten[0], hand: [k.id] }, neu.seiten[1]] }, { karte: k.id, ort: 0 });
    };
    expect(wertAn(d([k.id]), 0, 0, 0)).toBe(wertAn(d(), 0, 0, 0) + 1);
    const woanders = (studiert?: string[]) => { const neu = brett(undefined, studiert); return wertAn(legen({ ...neu, seiten: [{ ...neu.seiten[0], hand: [k.id] }, neu.seiten[1]] }, { karte: k.id, ort: 1 }), 1, 0, 0); };
    expect(woanders([k.id])).toBe(woanders());
  });

  it("am Rundenende bleibt ein Bild des Bretts: Karten, Summen, wer welchen Ort hält", () => {
    let d = brett(undefined);
    const k = d.seiten[0].hand[0];
    d = legen(d, { karte: k, ort: 1 });
    d = passen(d);   // Gegner passt
    d = passen(d);   // ich passe: Runde zu Ende
    expect(d.rundenSieger).toEqual([0]);
    expect(d.letzte?.runde).toBe(1);
    expect(d.letzte?.feld[1][0].map(g => g.id)).toEqual([k]);
    expect(d.letzte?.summen[1][0]).toBeGreaterThan(0);
    expect(d.letzte?.orte).toEqual([-1, 0, -1]);
    expect(d.feld[1][0]).toEqual([]);   // das laufende Brett ist schon leer für die nächste Runde
  });

  it("mehr Sterne im Deck durch Fortschritt: Hüter, Siege, studierte und gesammelte Karten", () => {
    const s0 = leererStand();
    expect(deckSterne(s0).max).toBe(DECK_STERNE);
    let s: Stand = { ...s0, hueter: ["village"], siege: 11 };
    for (const k of KARTEN.slice(0, 20)) s = mitStufe(s, k.id, "getroffen");
    for (const k of KARTEN.slice(0, 6)) s = mitStufe(s, k.id, "studiert");
    expect(deckSterne(s).max).toBe(DECK_STERNE + 2 + 2 + 1 + 1);
    expect(deckSterne({ ...s, hueter: ["a", "b", "c", "d", "e", "f", "g", "h", "i"] }).max).toBe(DECK_STERNE + 16);
    const ids = KARTEN.filter(k => k.region === "village").map(k => k.id);
    const stark = besteDeck(ids, undefined, 30);
    expect(deckGueltig(stark, 30)).toBe(true);
    expect(stark.reduce((n, id) => n + karteMit(id)!.sterne, 0)).toBeGreaterThan(DECK_STERNE);
    expect(deckGueltig(stark)).toBe(false);
  });

  it("Karten ordnen: nach Wert absteigend, gefiltert nach Klasse, Sternen und Deck", () => {
    const dorf = KARTEN.filter(k => k.region === "village");
    const stark = ordne(dorf, { ...ORDNUNG, nach: "phy" }, "de");
    for (let i = 1; i < stark.length; i++) expect(stark[i - 1].werte.phy).toBeGreaterThanOrEqual(stark[i].werte.phy);
    expect(ordne(dorf, { ...ORDNUNG, klasse: "spirit", sterne: 2 }, "de").every(k => k.klasse === "spirit" && k.sterne === 2)).toBe(true);
    const im = [dorf[0].id, dorf[3].id];
    expect(ordne(dorf, { ...ORDNUNG, deck: "drin" }, "de", im).map(k => k.id).sort()).toEqual([...im].sort());
    expect(ordne(dorf, { ...ORDNUNG, deck: "draussen" }, "de", im).length).toBe(dorf.length - 2);
    const namen = ordne(dorf, ORDNUNG, "de").map(k => k.name.de ?? k.name.en ?? k.id);
    expect(namen).toEqual([...namen].sort((a, b) => a.localeCompare(b, "de")));
  });

  it("alle Karten der Welt liegen auf Karten, die es gibt", () => {
    expect(Object.keys(welt.orte).sort()).toEqual(Object.keys(ORTE).sort());
  });
});
