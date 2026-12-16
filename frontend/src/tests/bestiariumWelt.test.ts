import { describe, expect, it } from "vitest";
import { KARTEN, karteMit, SPIELBARE_REGIONEN, type Karte } from "@/lib/bestiarium/daten";
import { besteDeck, trainerAusruestung } from "@/lib/bestiarium/deck";
import { sterneMax, sterneVerdient, STUFEN, stufeVon } from "@/lib/bestiarium/stufen";
import { besterWert, DECK_STERNE, deckGueltig, legen, neuesDuell, passen, summe, wertAn, wuerfleRegeln, type Duell, type OrtArt } from "@/lib/bestiarium/duell";
import { begegnungBeimErscheinen, besucht, gewinnKarte, leererStand, mitStufe, RITUAL_PAUSE_MS, SUCH_PAUSE_MS, versteckt, vorlageLoeschen, vorlageSpeichern, type Stand } from "@/lib/bestiarium/stand";
import { BIOTOP, erweitere, RAND } from "@/lib/bestiarium/umland";
import { begehbar, DORFLEUTE, erreichbar, KARTEN_DER_REGIONEN, ORTE, STADT } from "@/lib/bestiarium/welt";
import { achtel, brauchtGeruecht, durchsuche, imFreien, rufe, sichtbareWesen, spuersinn, stellen, STELLEN_TAT, truhen, UNTERWEGS, weltFuer, wesenPlan, wittert } from "@/lib/bestiarium/weltbau";
import { ordne, ORDNUNG } from "@/components/bestiarium/Ordnung";
import { mimikMoeglich, mimikNimmt, mimikRang, tarnungVon, versteck3d, versteckTaler } from "@/lib/bestiarium/mimik";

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

  it("Truhen stehen erreichbar im Umland; in jeder Region außer dem Friedhof sitzt mindestens eine Mimik", () => {
    for (const region of SPIELBARE_REGIONEN) {
      const liste = truhen(welt, region);
      expect(liste.length, region).toBeGreaterThanOrEqual(3);
      for (const tr of liste) expect(da(region, tr.p), `${region}: ${tr.schluessel}`).toBe(true);
      expect(liste.some(tr => tr.mimik), region).toBe(mimikMoeglich(region));
      expect(liste.some(tr => !tr.mimik), region).toBe(true);
      expect(new Set(liste.map(tr => tr.tarnung)).size, region).toBe(1);   // eine Tarnung je Gegend
    }
    expect(truhen(welt, STADT)).toEqual([]);
    expect(karteMit("mimic")?.name.de).toBe("Mimik");
  });

  it("Mimiken passen sich der Gegend an: Tarnung, Rang, Hort und Strafe wachsen mit der Stufe", () => {
    expect(tarnungVon("village")).toBe("fass");
    expect(tarnungVon("caves")).toBe("lore");
    expect(tarnungVon("mountains")).toBe("rucksack");
    expect(tarnungVon("castle")).toBe("truhe");
    expect(mimikRang("village")).toBe(1);
    expect(mimikRang("caves")).toBe(3);
    expect(versteckTaler(10, "caves")).toBe(30);
    expect(mimikNimmt(100, 3)).toBeGreaterThan(mimikNimmt(100, 1));
    expect(mimikNimmt(4, 5)).toBe(4);
    expect(versteck3d("truhe", true)).toBe("mimik");
    expect(versteck3d("lore", false)).toBe("tarn_lore");
    expect(versteck3d("lore", true)).toBe("mimik_lore");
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
      // kleine Dörfer (unter 14 Wesen) zeigen mindestens so viele, wie nach Abzug von sechs übrig bleiben, große mehr als fünf.
      // Gezählt wird, wer überhaupt draußen sein kann (keine Drei-Sterne-Wesen): In der Unterwelt sind das nur wenige
      const n = ws.filter(imFreien).length;
      if (n < 14) expect(draussen.length, region).toBeGreaterThanOrEqual(Math.min(5, n - 6)); else expect(draussen.length, region).toBeGreaterThan(Math.min(5, n - 6));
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
    // Nach einem Gerücht steht das Wesen fest an seinem Platz. Nennt das Gerücht ein Versteck, zeigt es sich erst, wenn man es untersucht.
    const plan = wesenPlan(welt, "village", ws);
    // Dreisterne-Wesen zeigen sich draußen nie, auch nicht nach einem Gerücht (nur im Verlies und beim Hüter)
    for (const k of ws.filter(x => x.sterne === 3)) expect(sichtbareWesen(welt, "village", ws, mitStufe(leererStand(), k.id, "geruecht"), () => true).some(x => x.karte.id === k.id), k.id).toBe(false);
    const seltene = ws.filter(k => k.sterne === 2);
    const imKern = seltene.find(k => { const h = plan.heim.get(k.id)!; return h.ort === "village" && !h.art; })!;
    const amVersteck = seltene.find(k => !!plan.heim.get(k.id)!.art)!;
    expect(imKern && amVersteck).toBeTruthy();
    const mitKern = sichtbareWesen(welt, "village", ws, mitStufe(leererStand(), imKern.id, "geruecht"), () => true, {}, new Set(), 7, new Set([plan.heim.get(imKern.id)!.standort]));
    const gezeigt = mitKern.find(x => x.karte.id === imKern.id)!;
    expect(gezeigt.fest).toBe(true);                                   // auch wenn der Standort ruht und andere umziehen (Epoche 7)
    expect(gezeigt.p).toEqual(plan.heim.get(imKern.id)!.p);
    const s1 = mitStufe(leererStand(), amVersteck.id, "geruecht");
    expect(sichtbareWesen(welt, "village", ws, s1, () => true).some(x => x.karte.id === amVersteck.id)).toBe(false);
    const nr = plan.heim.get(amVersteck.id)!.standort;
    const fund = durchsuche(welt, "village", ws, s1, nr, () => true);
    expect(fund).toMatchObject({ art: "wesen", neu: false });
    const s2: Stand = { ...s1, erschienen: { [amVersteck.id]: nr } };
    for (const epoche of [0, 3, 11]) {
      const da = sichtbareWesen(welt, "village", ws, s2, () => true, {}, new Set(), epoche).find(x => x.karte.id === amVersteck.id)!;
      expect(da.p).toEqual(plan.standorte[nr].p);                       // bleibt, wo es sich gezeigt hat
    }
    // gewonnen: Es verlässt die Stelle
    expect(gewinnKarte(s2, amVersteck.id).stand.erschienen?.[amVersteck.id]).toBeUndefined();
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
    d = passen(d);   // ich passe zum ersten Mal: noch kein Ende, ein Pass des Gegners allein reicht nicht
    expect(d.rundenSieger).toEqual([]);
    d = passen(d);   // Gegner passt wieder
    d = passen(d);   // ich passe zum zweiten Mal in Folge: Runde zu Ende
    expect(d.rundenSieger).toEqual([0]);
    expect(d.letzte?.runde).toBe(1);
    expect(d.letzte?.feld[1][0].map(g => g.id)).toEqual([k]);
    expect(d.letzte?.summen[1][0]).toBeGreaterThan(0);
    expect(d.letzte?.orte).toEqual([-1, 0, -1]);
    expect(d.feld[1][0]).toEqual([]);   // das laufende Brett ist schon leer für die nächste Runde
  });

  it("Sterne wachsen langsam: Studieren und Siege über starke Wesen, gedeckelt auf die Stufe", () => {
    const s0 = leererStand();
    expect(sterneMax(s0)).toBe(DECK_STERNE);
    let s: Stand = { ...s0, siegeStark: 7 };
    for (const k of KARTEN.slice(0, 9)) s = mitStufe(s, k.id, "studiert");
    expect(sterneVerdient(s).summe).toBe(3 + 2);
    // Stufe 1: höchstens zwei Sterne je Karte im Schnitt, verdiente Sterne ändern daran nichts
    expect(sterneMax(s)).toBe(DECK_STERNE);
    expect(sterneMax({ ...s, siegeStark: 300 })).toBe(DECK_STERNE);
    // Stufe 2 (drei Hüter besiegt): verdiente Sterne füllen bis 2,25 je Karte auf (18 Karten: 36 Basis, höchstens 40)
    const s2: Stand = { ...s, hueter: ["village", "forest", "mythic_forest", "pruefung:1"] };
    expect(sterneMax({ ...s2, siegeStark: 0 }, 18)).toBe(36 + 3);   // 9 studierte Karten = 3 Sterne
    expect(sterneMax({ ...s2, siegeStark: 300 }, 18)).toBe(40);
  });

  it("mehr Karten und Sterne mit der Stufe: 12, 18, 24, 30, 36 Karten, 2 bis 5 je Ort, Sterne wachsen mit", () => {
    expect(STUFEN.map(x => x.karten)).toEqual([12, 18, 24, 30, 36]);
    expect(STUFEN.map(x => x.proOrt)).toEqual([2, 3, 4, 5, 5]);
    expect(STUFEN.map(x => x.sterneMax)).toEqual([36, 54, 72, 90, 108]);
    expect(STUFEN.map(x => x.sterneBasis)).toEqual([24, 36, 48, 60, 72]);
    expect(STUFEN.map(x => x.kartenMax)).toEqual([18, 24, 30, 36, 36]);
    // Die Stufe hängt nur an den Hütern: drei Hüter und die Prüfung je Stufe (die letzte Stufe: alle spielbaren Hüter und vier Prüfungen)
    expect(STUFEN.map(x => x.ab)).toEqual([0, 4, 8, 12, 17]);
    expect(stufeVon({ ...leererStand(), trainer: Array.from({ length: 20 }, (_, i) => "t" + i), grosse: ["g"] }).nr).toBe(1);
    expect(stufeVon({ ...leererStand(), hueter: ["x", "y", "z"] }).nr).toBe(1);
    const s: Stand = { ...leererStand(), hueter: ["x", "y", "z", "w"] };
    expect(stufeVon(s).nr).toBe(2);
    expect(stufeVon({ ...s, hueter: ["a", "b", "c", "d", "e", "f", "g", "h"] }).nr).toBe(3);
    expect(stufeVon({ ...s, hueter: Array.from({ length: 17 }, (_, i) => "h" + i) }).nr).toBe(5);
    // Stufe 2: Grundzahl 36 Sterne, auch ohne verdiente
    expect(sterneMax(s)).toBe(36);
    const ids = KARTEN.map(k => k.id);
    const d18 = besteDeck(ids, undefined, 40, 18);
    expect(d18.length).toBe(18);
    expect(deckGueltig(d18, 40, 18)).toBe(true);
    expect(deckGueltig(d18)).toBe(false);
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

import { aufstieg, fortschritt, gebietStufe, kartenLimit, kartenSchritte, SCHRITTE, START_KARTEN, trainerInStufe, trainerStufe } from "@/lib/bestiarium/stufen";
import { aktuellesDeck, aufstellung, aufstellungGueltig, duellGroesse, eigeneKarten, gegnerDeck, gegnerStufe, kartenFuer, kraftVergleich } from "@/lib/bestiarium/deck";
import { TRAINER, trainerBesiegt, trainerListe } from "@/lib/bestiarium/gegner";
import { abgestimmtesDeck, aussicht, begegnungen, betreten, deckWert, freieKarten, gangIn, hoechstwert, raumErgebnis, raumKampf, raumWert, SCHWERE, SCHWEREN, schwereVon, stufenHoechst, verlassen, verliesDeck, verliesFuer, verliesGroesse, vorschlag, zweiterWert, type Schwere } from "@/lib/bestiarium/verlies";

describe("Kartenlimit: Trainer der Stufe, jede Karte kostet mehr (1, 2, 4, 8, 12, 16)", () => {
  const mitKarten = (n: number, extra: Partial<Stand> = {}) => {
    let s: Stand = { ...leererStand(), ...extra };
    for (const k of KARTEN.slice(0, n)) s = mitStufe(s, k.id, "getroffen");
    return s;
  };
  /** n Trainer aus den Gebieten dieser Stufe */
  const trainerDerStufe = (nr: number, n: number) => Object.keys(TRAINER).filter(k => trainerStufe(k) === nr).slice(0, n);
  it("die Staffel: erste Karte 1 Trainer, zweite 2 insgesamt, dann 4, 8, 12, 16", () => {
    expect(SCHRITTE).toEqual([1, 2, 4, 8, 12, 16]);
    expect(START_KARTEN).toBe(12);
    const limit = (n: number) => kartenLimit(mitKarten(30, { trainer: trainerDerStufe(1, n) }));
    expect([0, 1, 2, 3, 4, 7, 8, 11, 12, 15, 16].map(limit)).toEqual([12, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18]);
    expect(kartenSchritte(0)).toBe(0);
    expect(kartenSchritte(16)).toBe(6);
  });
  it("Sammeln, Duelle gegen Wesen und Hüter heben das Limit nicht, jeder Trainer zählt einmal", () => {
    expect(kartenLimit(mitKarten(60, { siege: 100, siegeStark: 50 }))).toBe(12);
    expect(kartenLimit(mitKarten(20, { hueter: ["village", "forest"] }))).toBe(12);
    const t = trainerDerStufe(1, 2);
    expect(kartenLimit(mitKarten(20, { trainer: [...t, ...t] }))).toBe(14);
  });
  it("Trainer anderer Stufen zählen nicht: So lässt sich am Anfang nichts abgrasen", () => {
    const spaet = trainerDerStufe(2, 12);
    expect(spaet.length).toBeGreaterThanOrEqual(12);
    expect(kartenLimit(mitKarten(30, { trainer: spaet }))).toBe(12);
    expect(trainerInStufe(mitKarten(1, { trainer: spaet }), 2)).toBe(12);
  });
  it("jede Stufe hat genug Trainer für die ganze Staffel, über ihre Gebiete verteilt und von unterschiedlicher Stärke", () => {
    for (const nr of [1, 2, 3] as const) {
      const liste = Object.keys(TRAINER).filter(k => trainerStufe(k) === nr);
      expect(liste.length, `Stufe ${nr}`).toBeGreaterThanOrEqual(SCHRITTE[SCHRITTE.length - 1]);
      const orte = new Set(liste.map(k => k.split(":")[0]));
      expect(orte.size, `Stufe ${nr}: Gebiete`).toBeGreaterThanOrEqual(3);
      expect(new Set(liste.map(k => TRAINER[k].rang)).size, `Stufe ${nr}: Stärken`).toBeGreaterThanOrEqual(2);
    }
    expect(gebietStufe("city")).toBe(1);
    expect(gebietStufe("village")).toBe(1);
    expect(gebietStufe("castle")).toBe(2);
    expect(gebietStufe("mountains")).toBe(3);
    expect(gebietStufe("mythic_forest")).toBe(4);   // Endspiel-Gebiet
  });
  it("Lehrling: bis 18 Karten, mehr erst nach dem Hüter des dritten Gebiets", () => {
    const voll = mitKarten(40, { trainer: trainerDerStufe(1, 16), hueter: ["village", "forest"] });
    expect(stufeVon(voll).nr).toBe(1);
    expect(kartenLimit(voll)).toBe(18);
    expect(fortschritt(voll)).toMatchObject({ limit: 18, leute: 16, hueter: 2, voll: true, naechste: null });
    expect(aufstieg(voll)).toMatchObject({ fehlt: 2 });   // der dritte Hüter und die Stufenprüfung
    const geselle = { ...voll, hueter: ["village", "forest", "mythic_forest", "pruefung:1"] };
    expect(stufeVon(geselle).nr).toBe(2);
    expect(kartenLimit(geselle)).toBe(18);                                           // die neue Stufe beginnt bei 18; die 16 Trainer der ersten zählen nicht mehr
    expect(fortschritt(geselle)).toMatchObject({ leute: 0, naechste: 1, voll: false });
    expect(kartenLimit({ ...geselle, trainer: [...(geselle.trainer ?? []), ...trainerDerStufe(2, 4)] })).toBe(21);
  });
  it("ein Spielstand mit vielen Trainern der ersten Stufe: Lehrling mit 16 Karten, kein Aufstieg", () => {
    const s = mitKarten(30, { trainer: ["baeckerin", "schmied", "baeuerin", ...trainerDerStufe(1, 9)], hueter: ["village"] });
    expect(trainerListe(s.trainer).slice(0, 3)).toEqual(["village:baeckerin", "village:schmied", "village:baeuerin"]);   // alter Spielstand wird übersetzt
    expect(trainerBesiegt(s.trainer, "village:schmied")).toBe(true);
    expect(trainerBesiegt(s.trainer, "waters:baeckerin")).toBe(false);               // die Bäckerin an den Seen ist jemand anderes
    expect(stufeVon(s).nr).toBe(1);
    const n = kartenFuer(s);
    expect(n).toBe(kartenLimit(s));
    expect(n).toBeGreaterThanOrEqual(15);
    expect(sterneMax(s, n)).toBe(n * 2);                                             // 2 Sterne je Karte zum Start
    const deck = aktuellesDeck(s)!;
    expect(deck.length).toBe(n);
    expect(deckGueltig(deck, sterneMax(s, n), n)).toBe(true);
  });
  it("ein selbst gebautes Deck bleibt gültig, wenn das Limit steigt (zwölf Karten bis zum Limit)", () => {
    const s0 = mitKarten(30);
    const zwoelf = besteDeck(eigeneKarten(s0), undefined, 24, 12);
    const s = { ...s0, deck: zwoelf, trainer: trainerDerStufe(1, 4) };
    expect(kartenLimit(s)).toBe(15);
    expect(aktuellesDeck(s)).toEqual(zwoelf);
    expect(aktuellesDeck({ ...s, deck: zwoelf.slice(0, 11) })!.length).toBe(15);     // zu klein: das automatische Deck in voller Größe
  });
});

describe("Faires Duell: Aufstellung wählen, dann Stärke vergleichen", () => {
  const sammlung = (n: number, extra: Partial<Stand> = {}) => {
    let s: Stand = { ...leererStand(), ...extra };
    for (const k of KARTEN.filter(x => x.region === "village" && x.sterne <= 2).slice(0, n)) s = mitStufe(s, k.id, "getroffen");
    return s;
  };
  it("beide Seiten bringen gleich viele Karten mit; gegen ein kleines Gegnerdeck wählt man nur so viele", () => {
    expect(duellGroesse(16, 9)).toBe(9);
    expect(duellGroesse(16, 16)).toBe(16);
    expect(duellGroesse(14, 16)).toBe(14);       // höhere Stufe: Der Gegner hat wenige mehr
    expect(duellGroesse(16, 12, 10)).toBe(10);   // im Verlies: nur noch zehn unverbrauchte Karten
    const erste = (n: number) => Object.keys(TRAINER).filter(k => trainerStufe(k) === 1).slice(0, n);
    const s = sammlung(30, { trainer: erste(8) });   // acht Trainer der ersten Stufe: 16 Karten
    const deck = aktuellesDeck(s)!;
    expect(deck.length).toBe(16);
    for (const n of [8, 9, 12, 16]) {
      const a = aufstellung(s, n)!;
      expect(a.length).toBe(n);
      expect(aufstellungGueltig(s, a, n)).toBe(true);
      if (n < 16) expect(a.every(id => deck.includes(id)), `${n}: aus dem eigenen Deck`).toBe(true);
    }
    // gesperrte Karten (im Verlies verbraucht) kommen nicht hinein
    const gesperrt = deck.slice(0, 5);
    const ohne = aufstellung(s, 12, undefined, gesperrt)!;
    expect(ohne.some(id => gesperrt.includes(id))).toBe(false);
    expect(aufstellungGueltig(s, [...ohne.slice(0, 11), gesperrt[0]], 12, gesperrt)).toBe(false);
  });
  it("verglichen werden die Karten, die antreten: Ein großes Deck macht einen Hüter nicht schwächer", () => {
    // der Fall aus dem Spieltest: viele Karten im Deck, der Hüter mit weniger, aber starken Karten wirkte »schwächer«
    const s = sammlung(40, { trainer: Object.keys(TRAINER).filter(k => trainerStufe(k) === 1).slice(0, 16), hueter: ["village"] });   // 16 Trainer: das volle Band bis 18
    const deck = aktuellesDeck(s)!;
    expect(deck.length).toBe(18);
    const hueter = gegnerDeck("forest", null, true, 2, undefined, deck.length, undefined, 1);
    expect(hueter.length).toBe(18);              // Geselle gegen Lehrling: so viele wie du (hueterMass)
    const klein = gegnerDeck("forest", null, true, 2, undefined, deck.length, 14, 1);   // Hüter mit nur 14 Karten (maxKarten)
    const n = duellGroesse(deck.length, klein.length);
    const meine = aufstellung(s, n)!;
    expect(meine.length).toBe(n);
    // mit allen 18 Karten gegen 14 gerechnet sähe der Hüter schwächer aus als mit der Aufstellung, die antritt
    expect(kraftVergleich(klein, deck).verhaeltnis).toBeLessThan(kraftVergleich(klein, meine).verhaeltnis);
    expect(gegnerStufe(klein, meine)).toBeGreaterThanOrEqual(gegnerStufe(klein, deck));
    // studierte Karten und Ausrüstung zählen für dich
    expect(kraftVergleich(klein, meine, { studiert: meine }).verhaeltnis).toBeLessThan(kraftVergleich(klein, meine).verhaeltnis);
    expect(kraftVergleich(klein, meine, { prozent: 20 }).verhaeltnis).toBeLessThan(kraftVergleich(klein, meine).verhaeltnis);
  });
  it("Trainer: Lehrlinge spielen mit schwächeren Karten als Meister; die Hauptstadt nimmt Karten aus dem Dorf und seinen Nachbarn", () => {
    const sterne = (ids: string[]) => ids.reduce((x, id) => x + karteMit(id)!.sterne, 0) / ids.length;
    const lehrling = gegnerDeck("village", null, false, 1, "phy", 12);
    expect(lehrling.length).toBe(12);
    expect(sterne(lehrling)).toBeLessThanOrEqual(STUFEN[0].sterneSchnitt);   // so viele, wie eine Spielerin der Stufe auch hat
    // über alle Schwerpunkte gemittelt (ein einzelnes Deck hängt von der zufälligen Auswahl ab): Meister spielen stärkere Karten
    const mittel = (r: number, e?: number) => (["phy", "mag", "int", "elu", "soc"] as const).reduce((x, w) => x + sterne(gegnerDeck("village", null, false, r, w, 12, undefined, e)), 0) / 5;
    // Sterne: höchstens zwei (Trainer haben keine Dreisterne); Meister bringen mehr Ausrüstung mit
    expect(mittel(3, 3)).toBeGreaterThanOrEqual(mittel(1));
    expect(trainerAusruestung(3)).toBeGreaterThan(trainerAusruestung(1));
    const stadt = gegnerDeck("city", null, false, 1, "elu", 12);
    expect(stadt.every(id => ["village", "forest", "castle", "graveyard", "waters"].includes(karteMit(id)!.herkunft ?? karteMit(id)!.region))).toBe(true);   // herkunft: Wesen in Kulturdörfern
  });
  it("Vorlagen: speichern, überschreiben, löschen; eine Vorlage wird auf die Größe des Duells gebracht", () => {
    let s = sammlung(30);
    const a = aufstellung(s, 12)!;
    s = vorlageSpeichern(s, "  Tarnung 12 ", a);
    s = vorlageSpeichern(s, "Tarnung 12", a.slice(0, 10));
    expect(s.vorlagen).toEqual([{ name: "Tarnung 12", karten: a.slice(0, 10) }]);
    expect(vorlageSpeichern(s, " ", a).vorlagen!.length).toBe(1);                  // ohne Namen nichts
    const neun = aufstellung(s, 9, s.vorlagen![0].karten)!;
    expect(neun.length).toBe(9);
    expect(neun.every(id => a.slice(0, 10).includes(id))).toBe(true);              // aus der Vorlage, überzählige weggelassen
    const zwoelf = aufstellung(s, 12, s.vorlagen![0].karten)!;
    expect(a.slice(0, 10).every(id => zwoelf.includes(id))).toBe(true);            // die Vorlage ganz, der Rest aufgefüllt
    expect(aufstellungGueltig(s, zwoelf, 12)).toBe(true);
    expect(vorlageLoeschen(s, "Tarnung 12").vorlagen).toEqual([]);
  });
});

describe("Begegnungen, Verstecke, Rituale", () => {
  const ws = wesenIn("village");
  it("die Begegnung steht mit dem Erscheinen fest: Noch einmal ansprechen würfelt nicht neu, erst nach einem Sieg", () => {
    const wechselnd = KARTEN.filter(k => k.begegnung === "by_alignment_roll" && k.aliSpanne && k.aliSpanne[0] <= -2 && k.aliSpanne[1] >= 2);
    expect(wechselnd.length).toBeGreaterThan(3);
    let anders = 0;
    for (const k of wechselnd) {
      const s = leererStand();
      const erste = begegnungBeimErscheinen(k, s, "probe");
      for (let i = 0; i < 5; i++) expect(begegnungBeimErscheinen(k, s, "probe")).toBe(erste);
      for (let zeit = 1; zeit <= 12; zeit++) if (begegnungBeimErscheinen(k, { ...s, begegnet: { [k.id]: zeit * 1000 } }, "probe") !== erste) { anders++; break; }
    }
    expect(anders).toBeGreaterThan(0);   // nach einem Sieg kann es eine andere Begegnung sein
  });
  it("jedes Versteck ist eine Stelle zum Untersuchen; die Marke steht neben dem Standplatz auf begehbarem Boden", () => {
    for (const region of SPIELBARE_REGIONEN) {
      const st = stellen(welt, region);
      expect(st.length, region).toBeGreaterThan(5);
      const plan = wesenPlan(welt, region, wesenIn(region));
      for (const x of st) {
        expect(plan.standorte[x.nr].p).toEqual(x.p);
        expect(plan.standorte[x.nr].art).toBe(x.art);
        expect(begehbar(welt.orte[region], x.marke), `${region} ${x.nr}`).toBe(true);
        if (STELLEN_TAT[x.art]) expect(x.tat).toBe(STELLEN_TAT[x.art]);
      }
      // jede Region hat ein Verlies und einen Feuerplatz (notfalls übernimmt ein anderes Versteck die Rolle)
      expect(st.some(x => x.tat === "verlies"), region).toBe(true);
      expect(st.some(x => x.tat === "feuer"), region).toBe(true);
    }
  });
  it("Suchen stöbert seltene Wesen auf, von denen man nichts gehört hat; danach ruht die Stelle", () => {
    const st = stellen(welt, "village");
    let gefunden = 0, nichts = 0;
    for (const x of st) {
      let s = leererStand();
      for (let versuch = 0; versuch < 6; versuch++) {
        const f = durchsuche(welt, "village", ws, s, x.nr, () => true, new Set(), 1_000_000 * (versuch + 1));
        expect(f.art).not.toBe("ruht");
        if (f.art === "wesen") {
          expect(f.neu).toBe(true);
          expect(brauchtGeruecht(f.karte)).toBe(true);
          expect(f.karte.begegnung).not.toBe("legendary_duel");
          gefunden++;
          break;
        }
        nichts++;
        s = { ...s, gesucht: besucht(s.gesucht, `village:${x.nr}`, 1_000_000 * (versuch + 1)) };
        expect(durchsuche(welt, "village", ws, s, x.nr, () => true, new Set(), 1_000_000 * (versuch + 1) + SUCH_PAUSE_MS - 1).art).toBe("ruht");
      }
    }
    expect(gefunden).toBeGreaterThan(st.length / 2);
    expect(nichts).toBeGreaterThan(0);
    // fest je Stelle und Versuch
    expect(durchsuche(welt, "village", ws, leererStand(), st[0].nr, () => true)).toEqual(durchsuche(welt, "village", ws, leererStand(), st[0].nr, () => true));
  });
  it("Rituale rufen Legenden mit einem oder zwei Sternen (Dreisterne nie), das Feuer immer, danach eine Pause", () => {
    const mitLegende = SPIELBARE_REGIONEN.filter(r => wesenIn(r).some(k => k.begegnung === "legendary_duel" && k.sterne < 3));
    expect(mitLegende.length).toBeGreaterThan(2);
    const ohne = SPIELBARE_REGIONEN.find(r => !mitLegende.includes(r));
    if (ohne) { const f = stellen(welt, ohne).find(x => x.tat === "feuer"); if (f) expect(rufe(welt, ohne, wesenIn(ohne), leererStand(), f.nr, "feuer", () => true).art).toBe("still"); }
    for (const region of mitLegende.slice(0, 3)) {
      const w = wesenIn(region);
      const feuer = stellen(welt, region).find(x => x.tat === "feuer") ?? stellen(welt, region)[0];
      const r = rufe(welt, region, w, leererStand(), feuer.nr, "feuer", () => true);
      expect(r.art, region).toBe("wesen");
      if (r.art !== "wesen") continue;
      expect(r.karte.sterne < 3 && r.karte.begegnung === "legendary_duel").toBe(true);
      const s: Stand = { ...leererStand(), ritual: besucht(undefined, `${region}:${feuer.nr}`, 5000) };
      expect(rufe(welt, region, w, s, feuer.nr, "feuer", () => true, new Set(), 5000 + RITUAL_PAUSE_MS - 1).art).toBe("ruht");
      // steht das Wesen noch da, antwortet es wieder (ohne neues Ritual)
      expect(rufe(welt, region, w, { ...s, erschienen: { [r.karte.id]: feuer.nr } }, feuer.nr, "feuer", () => true, new Set(), 6000)).toEqual(r);
    }
    // der Stein ins Wasser wird nicht immer erhört
    const quellen = SPIELBARE_REGIONEN.flatMap(region => stellen(welt, region).filter(x => x.tat === "stein").map(x => rufe(welt, region, wesenIn(region), leererStand(), x.nr, "stein", () => true).art));
    expect(quellen).toContain("wesen");
    expect(quellen).toContain("still");
  });
});

describe("Verliese: mit dem Deck hinein, Begegnungen werden schwerer, im Innersten ein Duell", () => {
  const alleVerliese = (stufe: number, male = [0, 1, 2]) => SPIELBARE_REGIONEN.flatMap(region => stellen(welt, region).filter(x => x.tat === "verlies")
    .flatMap(st => male.map(mal => ({ region, st, mal, v: verliesFuer(welt.saat, region, st.nr, st.art, wesenIn(region), mal, stufe)! })))
    .filter(x => x.v));   // Regionen ohne starkes Wesen (kleine Kulturdörfer) haben keine Verliese: die Stelle bleibt ein Versteck

  it("Größe nach Stufe: als Lehrling 7 bis 15 Angreifer (so viele Karten, wie man auf der Stufe dabeihat), Spaß-Verliese noch kleiner", () => {
    expect([1, 2, 3, 4, 5].map(verliesDeck)).toEqual([15, 21, 27, 33, 36]);
    expect(verliesGroesse(1)).toEqual({ von: 7, bis: 15 });
    expect(verliesGroesse(2)).toEqual({ von: 9, bis: 21 });
    expect(verliesGroesse(4).bis).toBe(33);
    for (const stufe of [1, 2, 3]) {
      const { von, bis } = verliesGroesse(stufe);
      const groessen = new Set<number>();
      for (const { v } of alleVerliese(stufe)) {
        expect(v.stufe).toBe(stufe);
        expect(v.karten).toBe(v.raeume.reduce((n, r) => n + r.angreifer.length, 0));
        if (v.spass) expect(v.karten).toBe(Math.max(4, von - 2));
        else { expect(v.karten).toBeGreaterThanOrEqual(von); expect(v.karten).toBeLessThanOrEqual(bis); groessen.add(v.karten); }
      }
      expect(Math.min(...groessen), `Stufe ${stufe}`).toBeLessThanOrEqual(von + Math.ceil((bis - von) * 0.1) + 1);   // Dreisterne-Wesen im Innersten: nie die kleinsten
      expect(Math.max(...groessen), `Stufe ${stufe}`).toBeGreaterThanOrEqual(bis - 2);
    }
  });
  it("Begegnungen: erst eine Karte, dann mehr (höchstens sechs), und jede ist mindestens so schwer wie die davor", () => {
    expect(begegnungen(8)).toEqual([1, 2, 2, 3]);
    expect(begegnungen(18)).toEqual([1, 2, 3, 3, 4, 5]);
    expect(begegnungen(36)).toEqual([1, 2, 3, 3, 4, 5, 6, 6, 6]);
    for (let n = 1; n <= 36; n++) expect(begegnungen(n).reduce((a, b) => a + b, 0)).toBe(n);
    for (const { v, region, st } of alleVerliese(1)) {
      const staerken = v.raeume.map((_, i) => raumErgebnis(v, i, [], karteMit).sein);
      for (let i = 1; i < v.raeume.length; i++) {
        expect(v.raeume[i].angreifer.length, `${region} ${st.nr}`).toBeGreaterThanOrEqual(v.raeume[i - 1].angreifer.length);
        expect(staerken[i], `${region} ${st.nr} Begegnung ${i}`).toBeGreaterThanOrEqual(staerken[i - 1]);
      }
      expect(v.raeume[0].angreifer.length).toBe(1);
      const alle = v.raeume.flatMap(r => r.angreifer);
      expect(new Set(alle).size).toBe(alle.length);
      expect(alle).not.toContain(v.boss.id);
      // tiefer drin sind auch die einzelnen Karten stärker
      const schnitt = (r: { angreifer: string[] }) => r.angreifer.reduce((n, id) => n + raumWert(karteMit(id), v.haupt, v.neben), 0) / r.angreifer.length;
      if (v.raeume.length >= 3) expect(schnitt(v.raeume[v.raeume.length - 1])).toBeGreaterThanOrEqual(schnitt(v.raeume[0]));
    }
  });
  it("Wertung: Anspruch (Hauptwert plus halber Nebenwert aller Angreifer) gemessen am Höchstwert beider Werte, daraus normal bis legendär", () => {
    expect([0, 0.33, 0.34, 0.48, 0.62, 0.9].map(schwereVon)).toEqual(["normal", "normal", "schwer", "episch", "legendaer", "legendaer"]);
    expect(SCHWEREN.map(x => SCHWERE[x].name.en)).toEqual(["Normal", "Hard", "Epic", "Legendary"]);
    // Höchstwert: die 18 höchsten Kampfwerte der spielbaren Welt in diesem Wertepaar
    const beste = KARTEN.filter(k => (SPIELBARE_REGIONEN as readonly string[]).includes(k.region) && k.id !== "mimic").map(k => raumWert(k, "phy", "mag")).sort((a, b) => b - a).slice(0, 18).reduce((a, b) => a + b, 0);
    expect(hoechstwert("phy", "mag", 18)).toBe(beste);
    expect(hoechstwert("phy", "mag", 24)).toBeGreaterThan(beste);
    const zahl: Record<Schwere, number> = { normal: 0, schwer: 0, episch: 0, legendaer: 0 };
    let spass = 0;
    const jeSchwere: Record<Schwere, number[]> = { normal: [], schwer: [], episch: [], legendaer: [] };
    for (const { v, region, st, mal } of alleVerliese(1)) {
      expect(v.haupt).toBe(besterWert(v.boss));
      expect(v.neben).toBe(zweiterWert(v.boss));
      const alle = v.raeume.flatMap(r => r.angreifer).map(id => karteMit(id)!);
      expect(v.summeHaupt).toBe(alle.reduce((n, k) => n + k.werte[v.haupt], 0));
      expect(v.summeNeben).toBe(alle.reduce((n, k) => n + k.werte[v.neben], 0));
      expect(v.anspruch).toBe(alle.reduce((n, k) => n + raumWert(k, v.haupt, v.neben), 0));
      expect(v.hoechst).toBe(stufenHoechst(v.haupt, v.neben, 1));
      expect(v.wertung).toBeCloseTo(v.anspruch / v.hoechst, 10);
      if (v.spass) { spass++; expect(v.schwere).toBe("normal"); expect(v.boss.sterne).toBe(2); expect(v.rang).toBe(1); continue; }
      expect(v.schwere).toBe(schwereVon(v.wertung));
      zahl[v.schwere]++;
      jeSchwere[v.schwere].push(v.karten);
      // das Duell im Innersten: normal und schwer auf deiner Stufe, episch eine, legendär zwei darüber
      // (ein Dreisterne-Wesen spielt eine Stufe höher, außer bei legendären Verliesen, die schon zwei darüber liegen)
      expect(v.rang).toBe(Math.min(5, 1 + (v.schwere === "legendaer" ? 2 : v.schwere === "episch" ? 1 : 0) + (v.schwere !== "legendaer" && (v.boss.sterne >= 3 || v.legendaer) ? 1 : 0)));
      expect(verliesFuer(welt.saat, region, st.nr, st.art, wesenIn(region), mal, 1)).toEqual(v);   // fest je Welt, Stelle, Besuch und Stufe
    }
    for (const x of SCHWEREN) expect(zahl[x], x).toBeGreaterThan(0);
    expect(spass).toBeGreaterThan(0);
    expect(zahl.normal).toBeGreaterThanOrEqual(zahl.legendaer * 0.9);           // leichte sind nicht seltener als die schwersten (die tiefen Gebiete haben mehr starke Wesen, daher etwas Spielraum)
    const mittel = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mittel(jeSchwere.legendaer)).toBeGreaterThan(mittel(jeSchwere.episch));
    expect(mittel(jeSchwere.episch)).toBeGreaterThan(mittel(jeSchwere.schwer));
    expect(mittel(jeSchwere.schwer)).toBeGreaterThan(mittel(jeSchwere.normal));
    expect(Math.max(...jeSchwere.normal)).toBeLessThanOrEqual(11);               // normale Verliese: wenige Angreifer
    expect(Math.min(...jeSchwere.legendaer)).toBeGreaterThanOrEqual(12);         // legendäre: mindestens vier Fünftel des Decks der Stufe (15)
  });
  it("mit 16 Karten im Deck: normale Verliese schafft ein gewöhnliches Deck, für epische und legendäre braucht es ein abgestimmtes", () => {
    // Sammlung eines Lehrlings im zweiten Gebiet: 40 Karten mit einem oder zwei Sternen aus Dorf und Wald
    const sammlung = KARTEN.filter(k => ["village", "forest"].includes(k.herkunft ?? k.region) && k.sterne <= 2).sort((a, b) => a.id.localeCompare(b.id)).filter((_, i) => i % 3 === 0).slice(0, 40).map(k => k.id);
    const gewoehnlich = sammlung.slice(0, 16);
    const ergebnis: Record<Schwere, { gewoehnlich: number; abgestimmt: number; n: number }> = { normal: { gewoehnlich: 0, abgestimmt: 0, n: 0 }, schwer: { gewoehnlich: 0, abgestimmt: 0, n: 0 }, episch: { gewoehnlich: 0, abgestimmt: 0, n: 0 }, legendaer: { gewoehnlich: 0, abgestimmt: 0, n: 0 } };
    for (const { v } of alleVerliese(1)) {
      if (v.spass) { expect(aussicht(v, gewoehnlich).art).not.toBe("zuSchwach"); continue; }
      const gut = abgestimmtesDeck(v, sammlung, 16, 32);
      expect(gut.length).toBe(16);
      expect(gut.reduce((n, id) => n + karteMit(id)!.sterne, 0)).toBeLessThanOrEqual(32);
      expect(deckWert(v, gut)).toBeGreaterThanOrEqual(deckWert(v, gewoehnlich));
      const e = ergebnis[v.schwere];
      e.n++;
      if (aussicht(v, gewoehnlich).art !== "zuSchwach") e.gewoehnlich++;
      if (aussicht(v, gut).art !== "zuSchwach") e.abgestimmt++;
    }
    expect(ergebnis.normal.abgestimmt).toBe(ergebnis.normal.n);                               // jedes normale Verlies ist mit 16 Karten zu schaffen
    expect(ergebnis.normal.gewoehnlich / ergebnis.normal.n).toBeGreaterThan(0.8);
    expect(ergebnis.schwer.abgestimmt / ergebnis.schwer.n).toBeGreaterThan(0.8);
    expect(ergebnis.episch.abgestimmt).toBeGreaterThan(0);
    expect(ergebnis.legendaer.gewoehnlich / ergebnis.legendaer.n).toBeLessThan(0.25);         // legendäre: kaum je mit einem beliebigen Deck
    expect(ergebnis.legendaer.abgestimmt / ergebnis.legendaer.n).toBeLessThan(ergebnis.schwer.abgestimmt / ergebnis.schwer.n);
  });
  it("Begegnung: nur Karten aus dem mitgebrachten Deck, höchstens eine mehr als die Angreifer, Gleichstand reicht, Eingesetztes ist verbraucht", () => {
    const region = "village", w = wesenIn(region);
    const { st } = alleVerliese(1, [0]).find(x => x.region === region && !x.v.spass && x.v.schwere !== "legendaer")!;
    const v = verliesFuer(welt.saat, region, st.nr, st.art, w, 0, 1)!;
    let s: Stand = leererStand();
    for (const k of w.filter(x => x.sterne <= 2).slice(0, 60)) s = mitStufe(s, k.id, "getroffen");
    const deck = abgestimmtesDeck(v, eigeneKarten(s), 16, 32);
    const fremd = eigeneKarten(s).find(id => !deck.includes(id))!;
    expect(raumKampf(s, v, [deck[0]], karteMit).stand).toBe(s);                               // ohne Gang kein Kampf
    s = betreten(s, v.key, deck, 1);
    expect(gangIn(s, v.key)).toEqual({ key: v.key, raum: 0, verbraucht: [], deck, stufe: 1 });
    expect(freieKarten(gangIn(s, v.key), [])).toEqual(deck);
    // eine Karte, die nicht im Deck ist, zählt nicht: auch wenn man sie besitzt
    expect(raumKampf(s, v, [fremd], karteMit).stand).toBe(s);
    const wert = (id: string) => raumWert(karteMit(id), v.haupt, v.neben);
    const stark = [...deck].sort((a, b) => wert(b) - wert(a));
    // zu viele Karten: gilt nicht
    expect(raumKampf(s, v, stark.slice(0, 3), karteMit).stand).toBe(s);
    // zu schwach: verloren, die Karte ist trotzdem verbraucht
    const sein = raumErgebnis(v, 0, [], karteMit).sein;
    const zuSchwach = [...stark].reverse().find(id => wert(id) < sein);
    if (zuSchwach) {
      const r = raumKampf(s, v, [zuSchwach], karteMit);
      expect(r.ergebnis.sieg).toBe(false);
      expect(gangIn(r.stand, v.key)).toMatchObject({ raum: 0, verbraucht: [zuSchwach] });
    }
    // studierte Karten zählen +1
    expect(raumWert(karteMit(stark[0]), v.haupt, v.neben, true)).toBe(wert(stark[0]) + 1);
    expect(deckWert(v, deck, deck)).toBe(deckWert(v, deck) + deck.length);
    // Begegnung für Begegnung mit dem Vorschlag: sparsam, nie mehr als erlaubt, und es reicht bis ins Innerste
    expect(aussicht(v, deck).art).not.toBe("zuSchwach");
    for (let raum = 0; raum < v.raeume.length; raum++) {
      const gang = gangIn(s, v.key)!;
      const frei = freieKarten(gang, deck);
      const wahl = vorschlag(v, raum, frei)!;
      const e = raumErgebnis(v, raum, wahl, karteMit);
      expect(e.sieg, `Begegnung ${raum}`).toBe(true);
      expect(wahl.length).toBeLessThanOrEqual(e.erlaubt);
      // sparsam: Mit einer Karte weniger aus der Auswahl reicht es nicht mehr
      for (const id of wahl) expect(raumErgebnis(v, raum, wahl.filter(x => x !== id), karteMit).sieg).toBe(false);
      const r = raumKampf(s, v, wahl, karteMit);
      expect(gangIn(r.stand, v.key)!.raum).toBe(raum + 1);
      expect(wahl.every(id => gangIn(r.stand, v.key)!.verbraucht.includes(id))).toBe(true);
      s = r.stand;
    }
    expect(vorschlag(v, 0, [])).toBeNull();
    // im Innersten: ein gewöhnliches Duell mit dem ganzen Deck (nichts ist dafür verbraucht), andere Karten stehen nicht zur Wahl
    const gang = gangIn(s, v.key)!;
    expect(gang.raum).toBe(v.raeume.length);
    const boss = gegnerDeck(region, v.boss.id, false, v.rang, v.haupt, gang.deck!.length, undefined, 1);
    expect(boss[0]).toBe(v.boss.id);
    if (v.rang === 1) expect(boss.length).toBe(16);                                           // normal und schwer: gleich viele Karten wie du
    const gesperrt = eigeneKarten(s).filter(id => !gang.deck!.includes(id));
    const n = duellGroesse(gang.deck!.length, boss.length, eigeneKarten(s).length - gesperrt.length);
    expect(n).toBe(16);
    expect(aufstellung(s, n, undefined, gesperrt)!.slice().sort()).toEqual([...deck].sort());
    expect(verlassen(s).verlies).toBeUndefined();
    // ein anderes Verlies betreten beendet den Gang
    expect(betreten(s, "forest:0", deck, 1).verlies).toEqual({ key: "forest:0", raum: 0, verbraucht: [], deck, stufe: 1 });
  });
});
