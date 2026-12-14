import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { gesperrtBis, gewinnKarte, leererStand, RESPAWN_MS, tauschen } from "@/lib/bestiarium/stand";
import { STANDARD_SAAT, sichtbareWesen, weltFuer } from "@/lib/bestiarium/weltbau";

const welt = weltFuer(STANDARD_SAAT);
const wesen = KARTEN.filter(k => k.region === "village");
const alle = () => true;

describe("Respawn, doppelte Karten, Tausch", () => {
  it("erste Karte ist getroffen, jede weitere eine Kopie; die Zeit des Treffens wird gemerkt", () => {
    const a = gewinnKarte(leererStand(), "kobold", 1000);
    expect(a.doppelt).toBe(false);
    expect(a.stand.karten.kobold).toBe("getroffen");
    expect(a.stand.kopien).toBeUndefined();
    expect(gesperrtBis(a.stand, "kobold")).toBe(1000 + RESPAWN_MS);
    const b = gewinnKarte(a.stand, "kobold", 5000);
    expect(b.doppelt).toBe(true);
    expect(b.stand.kopien).toEqual({ kobold: 1 });
    expect(gewinnKarte(b.stand, "kobold", 9000).stand.kopien).toEqual({ kobold: 2 });
  });
  it("Tausch: eine Kopie geht, die neue Karte kommt; ohne Kopie passiert nichts", () => {
    let s = leererStand();
    s = gewinnKarte(gewinnKarte(s, "a", 1).stand, "a", 2).stand;
    expect(tauschen(s, "b", "c")).toBe(s);
    const t = tauschen(s, "a", "c");
    expect(t.kopien).toEqual({});
    expect(t.karten.c).toBe("getroffen");
    // schon vorhandene Karte: wird selbst zur Kopie
    const u = tauschen(gewinnKarte(gewinnKarte(t, "d", 3).stand, "d", 4).stand, "d", "c");
    expect(u.kopien).toEqual({ c: 1 });
  });
  it("gesperrte Wesen zeigen sich nicht; gesammelte kommen nach der Sperre wieder, aber nach den ungetroffenen", () => {
    const frei = sichtbareWesen(welt, "village", wesen, leererStand(), alle);
    expect(frei.length).toBeGreaterThan(0);
    const erstes = frei[0].karte.id;
    expect(sichtbareWesen(welt, "village", wesen, leererStand(), alle, {}, new Set([erstes])).some(w => w.karte.id === erstes)).toBe(false);
    const s = gewinnKarte(leererStand(), erstes).stand;
    // gesammelt und gesperrt: weg; nicht mehr gesperrt: wieder da
    expect(sichtbareWesen(welt, "village", wesen, s, alle, {}, new Set([erstes])).some(w => w.karte.id === erstes)).toBe(false);
    // ohne Sperre sind mindestens so viele Wesen unterwegs wie mit ihr; der gesammelte Standort-Platzhalter rückt nach
    const mit = sichtbareWesen(welt, "village", wesen, s, alle, {}, new Set([erstes]));
    const danach = sichtbareWesen(welt, "village", wesen, s, alle);
    expect(danach.length).toBeGreaterThanOrEqual(mit.length);
  });
});

import { WANDER_MS, WESEN_ABSTAND, streuen, wandere } from "@/lib/bestiarium/weltbau";
import { begehbar } from "@/lib/bestiarium/welt";

describe("Wesen ziehen umher", () => {
  it("kleine Schritte bleiben im Umkreis auf begehbaren Feldern und sind fest je Takt", () => {
    const k = welt.orte.village;
    const w = sichtbareWesen(welt, "village", wesen, leererStand(), alle).find(x => x.ort === "village")!;
    const orte = new Set<string>();
    for (let takt = 0; takt < 40; takt++) {
      const p = wandere(k, w.p, w.karte.id, takt);
      expect(Math.max(Math.abs(p[0] - w.p[0]), Math.abs(p[1] - w.p[1]))).toBeLessThanOrEqual(2);
      expect(p.join() === w.p.join() || begehbar(k, p)).toBe(true);
      expect(wandere(k, w.p, w.karte.id, takt)).toEqual(p);
      orte.add(p.join());
    }
    expect(orte.size).toBeGreaterThan(1);
  });
  it("mit jeder Epoche ziehen Wesen um, und nie stehen zwei auf oder neben demselben Feld", () => {
    const stand = (e: number) => sichtbareWesen(welt, "village", wesen, leererStand(), alle, {}, new Set(), e).filter(x => x.ort === "village");
    const k = welt.orte.village;
    const ids = new Set<string>();
    for (const e of [0, 1, 2, 3, 7]) {
      const liste = stand(e);
      for (const x of liste) ids.add(x.karte.id + x.p.join());
      for (let takt = 0; takt < 30; takt++) {
        const feld = streuen(k, liste.map(w => ({ id: w.karte.id, p: w.p })), takt);
        const ps = [...feld.values()];
        for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
          expect(Math.max(Math.abs(ps[i][0] - ps[j][0]), Math.abs(ps[i][1] - ps[j][1])), `Epoche ${e} Takt ${takt}`).toBeGreaterThanOrEqual(WESEN_ABSTAND);
        }
      }
    }
    // über die Epochen kommen mehr verschiedene (Wesen, Platz)-Paare vor als in einer einzigen
    expect(ids.size).toBeGreaterThan(stand(0).length);
    expect(WANDER_MS).toBeGreaterThan(0);
  });
});

describe("Wesen, mit denen man zu tun hat, bleiben stehen", () => {
  it("ein stilles Wesen behält sein Feld in jedem Takt, die anderen weichen ihm aus", () => {
    const k = welt.orte.village;
    const w = sichtbareWesen(welt, "village", wesen, leererStand(), alle).filter(x => x.ort === "village").slice(0, 3);
    const stillP = w[0].p;
    for (let takt = 0; takt < 40; takt++) {
      const aus = streuen(k, w.map((x, i) => ({ id: x.karte.id, p: x.p, still: i === 0 })), takt);
      expect(aus.get(w[0].karte.id)).toEqual(stillP);
      for (const x of w.slice(1)) {
        const p = aus.get(x.karte.id)!;
        expect(Math.max(Math.abs(p[0] - stillP[0]), Math.abs(p[1] - stillP[1]))).toBeGreaterThanOrEqual(WESEN_ABSTAND);
      }
    }
  });
});

import { hausVon, HAUS_BEWOHNER, wesenPlan } from "@/lib/bestiarium/weltbau";
describe("Häuser", () => {
  it("höchstens zwei Bewohner je Haus, alle Stockwerke zusammen", () => {
    expect(hausVon("village-haus3-og2")).toBe("village-haus3");
    expect(hausVon("village-haus3")).toBe("village-haus3");
    let drinnen = 0;
    for (const region of ["village", "forest", "castle", "waters"]) {
      const plan = wesenPlan(welt, region, KARTEN.filter(k => k.region === region));
      const proHaus = new Map<string, number>();
      for (const h of plan.heim.values()) if (h.ort !== region) { drinnen++; proHaus.set(hausVon(h.ort), (proHaus.get(hausVon(h.ort)) ?? 0) + 1); }
      for (const [haus, n] of proHaus) expect(n, `${region} ${haus}`).toBeLessThanOrEqual(HAUS_BEWOHNER);
      // und auf jedem Stockwerk höchstens ein Wesen
      const proStock = new Map<string, number>();
      for (const h of plan.heim.values()) if (h.ort !== region) proStock.set(h.ort, (proStock.get(h.ort) ?? 0) + 1);
      for (const [ort, n] of proStock) expect(n, `${region} ${ort}`).toBeLessThanOrEqual(1);
    }
    expect(drinnen).toBeGreaterThan(0);
  });
});

describe("Standorte ruhen nach einer Begegnung", () => {
  it("an einem Standort mit Begegnung zeigt sich niemand, auch nicht das nächste Wesen der Reihe", () => {
    const alle0 = sichtbareWesen(welt, "village", wesen, leererStand(), alle);
    const w = alle0.find(x => x.ort === "village" && x.nr !== undefined)!;
    const ohne = sichtbareWesen(welt, "village", wesen, leererStand(), alle, {}, new Set(), 0, new Set([w.nr!]));
    expect(ohne.some(x => x.nr === w.nr)).toBe(false);
    expect(ohne.some(x => x.p.join() === w.p.join())).toBe(false);
    // ein Wesen aus dem Standort gesammelt und gesperrt: ruht der Standort, rückt auch das nächste nicht nach
    const stand = gewinnKarte(leererStand(), w.karte.id).stand;
    const danach = sichtbareWesen(welt, "village", wesen, stand, alle, {}, new Set([w.karte.id]), 0, new Set([w.nr!]));
    expect(danach.some(x => x.nr === w.nr)).toBe(false);
  });
});

import { beuteKarte, schenkKarte } from "@/lib/bestiarium/stand";
describe("Beute von Trainern und Mimiken", () => {
  it("bevorzugt eine neue Karte aus dem Deck, sonst eine Kopie; schenken setzt keine Wartezeit", () => {
    const deck = KARTEN.slice(0, 12).map(k => k.id);
    let s = leererStand();
    for (const id of deck.slice(0, 11)) s = gewinnKarte(s, id, 1).stand;   // elf besessen, eine fehlt
    for (let i = 0; i < 20; i++) expect(beuteKarte(deck, s, () => i / 20)).toBe(deck[11]);
    const g = schenkKarte(s, deck[11]);
    expect(g.doppelt).toBe(false);
    expect(g.stand.karten[deck[11]]).toBe("getroffen");
    expect(g.stand.begegnet?.[deck[11]]).toBeUndefined();   // kein Respawn-Timer für das Wesen
    // alles besessen: eine Kopie
    const h = schenkKarte(g.stand, deck[3]);
    expect(h.doppelt).toBe(true);
    expect(h.stand.kopien?.[deck[3]]).toBe(1);
    expect(beuteKarte(deck, g.stand, () => 0.5)).not.toBeNull();
    // die eigene Karte der Mimik zählt nicht als Beute
    expect(beuteKarte(["mimic"], s, () => 0, ["mimic"])).toBeNull();
    expect(beuteKarte([], s, () => 0)).toBeNull();
  });
});

describe("Leute streifen um ihren Platz", () => {
  it("auf Karten draußen bleiben sie im Umkreis auf begehbaren Feldern und stehen nie auf Türen oder Ausgängen", () => {
    let geprueft = 0;
    for (const ort of ["village", "city", "forest", "castle"]) {
      const k = welt.orte[ort];
      const leute = welt.leute[ort] ?? [];
      const gesperrt = [...(k.tueren ?? []).map(t => t.p), ...(k.ausgaenge ?? []).map(a => a.p)];
      for (const n of leute) {
        const radius = n.laden ? 1 : 2;
        const orte = new Set<string>();
        for (let takt = 0; takt < 30; takt++) {
          const p = wandere(k, n.p, n.id, takt, radius, q => gesperrt.every(g => Math.max(Math.abs(g[0] - q[0]), Math.abs(g[1] - q[1])) >= 1));
          expect(Math.max(Math.abs(p[0] - n.p[0]), Math.abs(p[1] - n.p[1])), `${ort} ${n.id}`).toBeLessThanOrEqual(radius);
          expect(p.join() === n.p.join() || begehbar(k, p), `${ort} ${n.id} ${p}`).toBe(true);
          expect(gesperrt.some(g => g[0] === p[0] && g[1] === p[1]), `${ort} ${n.id} auf Tür`).toBe(false);
          orte.add(p.join());
        }
        geprueft++;
        expect(orte.size, `${ort} ${n.id}`).toBeGreaterThanOrEqual(1);
      }
    }
    expect(geprueft).toBeGreaterThan(5);
  });
});

import { streife, STREIF_RADIUS } from "@/lib/bestiarium/weltbau";
describe("Wesen streifen Schritt für Schritt und stehen der Spielfigur nicht im Weg", () => {
  const k = welt.orte.village;
  const liste = sichtbareWesen(welt, "village", wesen, leererStand(), alle).filter(x => x.ort === "village").slice(0, 4);
  const d = (a: number[], b: number[]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  it("jeder Takt ist höchstens ein Schritt, sie bleiben bei ihrem Standort und rasten oft", () => {
    let pos = new Map(liste.map(w => [w.karte.id, w.p] as const));
    let rasten = 0, schritte = 0, umkehr = 0;
    const letzterSchritt = new Map<string, [number, number]>();
    const entfernt = new Set<string>();
    for (let takt = 0; takt < 120; takt++) {
      const neu = streife(k, liste.map(w => ({ id: w.karte.id, p: pos.get(w.karte.id)!, heim: w.p })), takt);
      for (const w of liste) {
        const a = pos.get(w.karte.id)!, b = neu.get(w.karte.id)!;
        expect(d(a, b)).toBeLessThanOrEqual(1);
        expect(d(b, w.p)).toBeLessThanOrEqual(STREIF_RADIUS);
        if (d(a, b) === 0) rasten++;
        else {
          schritte++;
          const s: [number, number] = [b[0] - a[0], b[1] - a[1]], vor = letzterSchritt.get(w.karte.id);
          // Hin und Her: ein Schritt genau zurück, direkt nach dem Schritt davor
          if (vor && vor[0] === -s[0] && vor[1] === -s[1]) umkehr++;
          letzterSchritt.set(w.karte.id, s);
        }
        entfernt.add(b.join());
      }
      const ps = [...neu.values()];
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) expect(d(ps[i], ps[j])).toBeGreaterThanOrEqual(WESEN_ABSTAND);
      pos = neu;
    }
    expect(rasten).toBeGreaterThan(schritte * 0.2);   // kurze Pausen
    expect(schritte).toBeGreaterThan(rasten * 0.1);   // aber sie bewegen sich
    expect(umkehr, "zielstrebig statt Zappeln: kaum Schritte direkt zurück").toBeLessThan(schritte * 0.15);
    expect(entfernt.size).toBeGreaterThan(liste.length * 3);
  });
  it("Das Feld um die Spielfigur ist frei: Wer zu nah steht, geht weg, und keiner betritt es", () => {
    const w0 = liste[0];
    const spieler: [number, number] = [w0.p[0] + 1, w0.p[1]];
    let p: [number, number] = w0.p;
    let weg = false;
    for (let takt = 0; takt < 60; takt++) {
      const neu = streife(k, [{ id: w0.karte.id, p, heim: w0.p }], takt, [], spieler).get(w0.karte.id)!;
      if (takt > 0 && d(neu, spieler) >= 2) weg = true;
      if (d(p, spieler) >= 2) expect(d(neu, spieler), `Takt ${takt}`).toBeGreaterThanOrEqual(2);   // betritt das Feld nicht
      p = neu;
    }
    expect(weg).toBe(true);
  });
  it("Wer im Gespräch ist, bleibt stehen", () => {
    const w0 = liste[0];
    for (let takt = 0; takt < 30; takt++) expect(streife(k, [{ id: w0.karte.id, p: w0.p, heim: w0.p, still: true }], takt).get(w0.karte.id)).toEqual(w0.p);
  });
});
