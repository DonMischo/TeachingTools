import { describe, expect, it } from "vitest";
import { karteMit, SPIELBARE_REGIONEN, KARTEN } from "@/lib/bestiarium/daten";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { betreten, gangIn, raumWert, verliesFuer, type Verlies } from "@/lib/bestiarium/verlies";
import { ANGREIFER_MAX } from "@/lib/bestiarium/verlies";
import {
  WAECHTER_VERSUCHE, anzahlFunde, fundStatus, fundstellen, freigabeAb, hebeFund, hinterhaltAbgewehrt, hinterhaltKampf, minispielStufe, verliesTiefe,
  waechterSpiel, waechterStand, waechterVerloren, weckeWaechter,
} from "@/lib/bestiarium/verliesFunde";
import { KAMPF_ARTEN, KEIN_KAMPF, sammelFuer } from "@/lib/gebaeude/kampf";
import { ankunft, stationsZustaende, verliesPlan, verliesSaat, verliesStil } from "@/lib/bestiarium/verliesKarte";
import { stellen, weltFuer } from "@/lib/bestiarium/weltbau";
const kannSpielen = (k: { id: string }) => k.id !== "mimic";
import type { BiotopArt } from "@/lib/bestiarium/umland";

const welt = weltFuer("verlieskarte");
const wesenIn = (region: string) => KARTEN.filter(k => k.region === region && kannSpielen(k));
const alle: Verlies[] = SPIELBARE_REGIONEN.flatMap(region => stellen(welt, region).filter(x => x.tat === "verlies")
  .flatMap(st => [0, 1].map(mal => verliesFuer(welt.saat, region, st.nr, st.art, wesenIn(region), mal, 1 + (st.nr % 3))!).filter(Boolean)));

describe("Verlies als Karte: Stil, Saat, Plan", () => {
  it("es gibt Verliese zum Prüfen, und jedes bekommt einen Stil", () => {
    expect(alle.length).toBeGreaterThan(10);
    for (const v of alle) expect(["hoehle", "antike", "pilze", "burg", "viktorianisch"]).toContain(verliesStil(v));
  });
  it("Stil nach Gegend: Burg und Gruft als Säle, Höhlen als Höhle, Ruinen als Tempel", () => {
    expect(verliesStil({ region: "castle", art: "hoehleneingang" })).toBe("burg");
    expect(verliesStil({ region: "graveyard", art: "ruinenbogen" })).toBe("viktorianisch");
    expect(verliesStil({ region: "caves", art: "tropfstein" })).toBe("hoehle");
    expect(verliesStil({ region: "village", art: "ruinenbogen" as BiotopArt })).toBe("antike");
    expect(verliesStil({ region: "forest", art: "dickicht" })).toBe("pilze");
  });
  it("Saat und Plan sind fest je Verlies; der Plan hat eine Station je Begegnung und je Ader", () => {
    for (const v of alle.filter((_, i) => i % 4 === 0)) {   // jeder vierte: Pläne bauen ist teuer
      expect(verliesSaat(v.key)).toBe(verliesSaat(v.key));
      const { plan } = verliesPlan(v);
      expect(plan.ebenen).toHaveLength(1);
      expect(plan.ebenen[0].raeume.length, v.key).toBe(v.raeume.length + anzahlFunde(v));
    }
  });
  it("Zustände und Ankunft: Begegnungen der Reihe nach, Adern danach, Tor erst nach der letzten Begegnung", () => {
    expect(stationsZustaende(3, 1, ["bereit", "gesperrt", "gehoben"])).toEqual(["geloest", "offen", "gelesen", "info", "gelesen", "gelesen"]);
    expect(ankunft({ art: "raum", raum: 1 }, 3, 1)).toEqual({ art: "kampf", raum: 1 });
    expect(ankunft({ art: "raum", raum: 2 }, 3, 1)).toEqual({ art: "reihenfolge", naechste: 1 });
    expect(ankunft({ art: "raum", raum: 0 }, 3, 1)).toEqual({ art: "nichts" });
    expect(ankunft({ art: "raum", raum: 4 }, 3, 1)).toEqual({ art: "ader", nr: 1 });
    expect(ankunft({ art: "ziel" }, 3, 2)).toEqual({ art: "reihenfolge", naechste: 2 });
    expect(ankunft({ art: "ziel" }, 3, 3)).toEqual({ art: "innerstes" });
  });
});

describe("Adern im Verlies: Fortschritt, Zufall, Hinterhalt", () => {
  const funde = (v: Verlies, mal = 0) => fundstellen(v, mal, verliesTiefe(v), karteMit);
  it("eine bis drei Adern, über den Gang verteilt und nie vor der ersten Begegnung", () => {
    for (const v of alle) {
      const m = anzahlFunde(v);
      expect(m).toBeGreaterThanOrEqual(1); expect(m).toBeLessThanOrEqual(3);
      let vorher = 0;
      for (let f = 0; f < m; f++) { const ab = freigabeAb(v, f); expect(ab).toBeGreaterThanOrEqual(1); expect(ab).toBeLessThanOrEqual(Math.max(1, v.raeume.length - 1)); expect(ab).toBeGreaterThanOrEqual(vorher); vorher = ab; }
    }
  });
  it("Spaß-Verliese: eine Ader ohne Hinterhalt; sonst ist ein Teil der Adern bewacht", () => {
    let bewacht = 0, gesamt = 0;
    for (const v of alle) for (const mal of [0, 1, 2]) for (const f of funde(v, mal)) {
      if (v.spass) expect(f.hinterhalt).toBeNull(); else { gesamt++; if (f.hinterhalt) bewacht++; }
    }
    expect(alle.some(v => v.spass)).toBe(true);
    expect(bewacht).toBeGreaterThan(0); expect(bewacht).toBeLessThan(gesamt);
  });
  it("der Hinterhalt ist stärker als die Begegnung an der Stelle: eine Karte mehr (höchstens sechs) und mindestens so viel Kampfwert", () => {
    let geprueft = 0;
    for (const v of alle) for (const f of funde(v)) {
      if (!f.hinterhalt) continue;
      const stelle = Math.min(v.raeume.length - 1, f.ab), r = v.raeume[stelle];
      const w = (ids: string[]) => ids.reduce((n, id) => n + raumWert(karteMit(id), v.haupt, v.neben), 0);
      expect(f.hinterhalt.angreifer.length).toBe(Math.min(ANGREIFER_MAX, r.angreifer.length + 1));
      expect(w(f.hinterhalt.angreifer), v.key).toBeGreaterThanOrEqual(w(r.angreifer));
      expect(new Set(f.hinterhalt.angreifer).size).toBe(f.hinterhalt.angreifer.length);
      geprueft++;
    }
    expect(geprueft).toBeGreaterThan(5);
  });
  it("fest je Verlies, Besuch und Ader; ein anderer Besuch kann anders ausfallen", () => {
    const v = alle.find(x => !x.spass && x.raeume.length >= 5)!;
    expect(funde(v, 0)).toEqual(funde(v, 0));
    expect(alle.some(x => JSON.stringify(funde(x, 0)) !== JSON.stringify(funde(x, 3)))).toBe(true);
  });

  const stark = (v: Verlies) => KARTEN.filter(k => kannSpielen(k)).sort((a, b) => raumWert(b, v.haupt, v.neben) - raumWert(a, v.haupt, v.neben)).slice(0, 20).map(k => k.id);
  const imGang = (v: Verlies, raum: number, deck: string[]): Stand => { const s = betreten(leererStand(), v.key, deck, v.stufe); return { ...s, verlies: { ...s.verlies!, raum } }; };

  it("nur außerhalb des Verlieses gesperrt; im Gang gleich bereit oder bewacht, auch vor den Begegnungen", () => {
    const v = alle.find(x => !x.spass && x.raeume.length >= 3)!;
    const f = funde(v)[0];
    expect(fundStatus(leererStand(), v, f)).toBe("gesperrt");   // nicht betreten
    expect(["bereit", "hinterhalt"]).toContain(fundStatus(imGang(v, 0, stark(v)), v, f));
    expect(["bereit", "hinterhalt"]).toContain(fundStatus(imGang(v, f.ab, stark(v)), v, f));
  });
  it("unbewachte Ader: Material kommt einmal in die Tasche; danach ist sie leer", () => {
    const v = alle.find(x => funde(x).some(f => !f.hinterhalt))!;
    const f = funde(v).find(x => !x.hinterhalt)!;
    const s0 = imGang(v, v.raeume.length, stark(v));
    const r = hebeFund(s0, v, f);
    expect(r.stoffe).toEqual([f.material]);
    expect(r.stand.tasche.filter(x => x === f.material).length).toBe(s0.tasche.filter(x => x === f.material).length + 1);
    expect(fundStatus(r.stand, v, f)).toBe("gehoben");
    expect(hebeFund(r.stand, v, f).stoffe).toEqual([]);   // nichts doppelt
    expect(hebeFund(s0, v, { ...f, nr: 99 }).stoffe).toEqual([]);   // unbekannte Ader
  });
  it("bewachte Ader lässt sich nicht einfach abbauen; der Hinterhalt gibt bei Sieg Material und Beute, bei Niederlage nur verbrauchte Karten", () => {
    const v = alle.find(x => !x.spass && funde(x).some(f => f.hinterhalt))!;
    const f = funde(v).find(x => x.hinterhalt)!;
    const deck = stark(v);
    const s0 = imGang(v, Math.max(f.ab, v.raeume.length), deck);
    expect(fundStatus(s0, v, f)).toBe("hinterhalt");
    expect(hebeFund(s0, v, f).stoffe).toEqual([]);
    // Niederlage: eine einzelne schwache Karte
    const schwach = KARTEN.filter(k => kannSpielen(k)).sort((a, b) => raumWert(a, v.haupt, v.neben) - raumWert(b, v.haupt, v.neben))[0].id;
    const sd: Stand = { ...s0, verlies: { ...s0.verlies!, deck: [schwach, ...deck] } };
    const v1 = hinterhaltKampf(sd, v, f, [schwach], karteMit);
    expect(v1.ergebnis.sieg).toBe(false);
    expect(v1.stoffe).toEqual([]);
    expect(gangIn(v1.stand, v.key)!.verbraucht).toContain(schwach);
    expect(fundStatus(v1.stand, v, f)).toBe("hinterhalt");
    // Sieg: die stärksten Karten, so viele wie erlaubt
    const erlaubt = f.hinterhalt!.angreifer.length + 1;
    const sieg = hinterhaltKampf(sd, v, f, deck.slice(0, erlaubt), karteMit);
    expect(sieg.ergebnis.sieg).toBe(true);
    expect(sieg.stoffe).toEqual([f.material, f.beute]);
    const g = gangIn(sieg.stand, v.key)!;
    expect(g.funde).toContain(f.nr); expect(g.besiegt).toContain(f.nr);
    expect(fundStatus(sieg.stand, v, f)).toBe("gehoben");
    // eingesetzte Karten sind danach nicht mehr zu haben
    expect(hinterhaltKampf(sieg.stand, v, f, deck.slice(0, erlaubt), karteMit).stoffe).toEqual([]);
    // fremde Karten und zu viele Karten zählen nicht
    expect(hinterhaltKampf(sd, v, f, [...deck, "gibtsnicht"].slice(0, erlaubt + 2), karteMit).ergebnis.sieg).toBe(false);
  });
});

describe("Minispiele im Verlies: Erz im Takt, Wächter der Adern", () => {
  const funde = (v: Verlies, mal = 0) => fundstellen(v, mal, verliesTiefe(v), karteMit);
  const stark = (v: Verlies) => KARTEN.filter(k => kannSpielen(k)).sort((a, b) => raumWert(b, v.haupt, v.neben) - raumWert(a, v.haupt, v.neben)).slice(0, 20).map(k => k.id);
  const imGang = (v: Verlies, raum: number): Stand => { const s = betreten(leererStand(), v.key, stark(v), v.stufe); return { ...s, verlies: { ...s.verlies!, raum } }; };

  it("die Stufe der Minispiele folgt der Einstufung des Verlieses", () => {
    expect(minispielStufe({ spass: true, schwere: "episch" })).toBe("leicht");
    expect(minispielStufe({ schwere: "normal" })).toBe("leicht");
    expect(minispielStufe({ schwere: "schwer" })).toBe("mittel");
    expect(minispielStufe({ schwere: "episch" })).toBe("schwer");
    expect(minispielStufe({ schwere: "legendaer" })).toBe("schwer");
  });
  it("jeder Wächter spielt fest eines der Stationsspiele; nicht alle dasselbe", () => {
    const arten = new Set<string>();
    for (const v of alle) for (const f of funde(v)) {
      expect(waechterSpiel(v, f.nr)).toBe(waechterSpiel(v, f.nr));
      expect(KAMPF_ARTEN).toContain(waechterSpiel(v, f.nr));
      arten.add(waechterSpiel(v, f.nr));
    }
    expect(arten.size).toBeGreaterThan(2);
  });
  it("»keins« ist kein Minispiel: weder Kampf noch Sammelspiel", () => {
    expect(KAMPF_ARTEN as string[]).not.toContain(KEIN_KAMPF);
    expect(sammelFuer(KEIN_KAMPF)).toBeNull();
  });
  it("eine Ader mit wachem Wächter ist eine Station mit Gegner", () => {
    expect(stationsZustaende(2, 0, ["hinterhalt", "hinterhalt", "bereit"], [true, false, false]))
      .toEqual(["offen", "gelesen", "offen", "info", "info"]);
    // ein wacher Eintrag an einer schon gehobenen Ader zählt nicht
    expect(stationsZustaende(1, 1, ["gehoben"], [true])).toEqual(["geloest", "gelesen"]);
  });
  it("Wächter wacht beim Abbau auf; drei Versuche im Minispiel, ein Sieg bringt Material und Beute ohne Karten", () => {
    const v = alle.find(x => !x.spass && funde(x).some(f => f.hinterhalt))!;
    const f = funde(v).find(x => x.hinterhalt)!;
    const s0 = imGang(v, v.raeume.length);
    expect(waechterStand(s0, v, f)).toBeNull();
    expect(hinterhaltAbgewehrt(s0, v, f).stoffe).toEqual([]);   // schläft noch: nichts abzuwehren
    const s1 = weckeWaechter(s0, v, f);
    expect(waechterStand(s1, v, f)).toBe(0);
    expect(weckeWaechter(s1, v, f)).toBe(s1);   // schon wach
    const v1 = waechterVerloren(s1, v, f);
    expect(v1.uebrig).toBe(WAECHTER_VERSUCHE - 1);
    expect(waechterStand(v1.stand, v, f)).toBe(1);
    expect(weckeWaechter(v1.stand, v, f)).toBe(v1.stand);   // Aufwachen setzt die Fehlversuche nicht zurück
    const sieg = hinterhaltAbgewehrt(v1.stand, v, f);
    expect(sieg.stoffe).toEqual([f.material, f.beute]);
    const g = gangIn(sieg.stand, v.key)!;
    expect(g.funde).toContain(f.nr); expect(g.besiegt).toContain(f.nr);
    expect(g.verbraucht).toEqual(gangIn(s0, v.key)!.verbraucht);   // keine Karte verbraucht
    expect(g.wach?.[f.nr]).toBeUndefined();
    expect(fundStatus(sieg.stand, v, f)).toBe("gehoben");
    expect(hinterhaltAbgewehrt(sieg.stand, v, f).stoffe).toEqual([]);   // nichts doppelt
  });
  it("nach dem dritten Fehlversuch entscheiden die Karten; ohne Wächter gibt es nichts zu wecken", () => {
    const v = alle.find(x => !x.spass && funde(x).some(f => f.hinterhalt))!;
    const f = funde(v).find(x => x.hinterhalt)!;
    let s = weckeWaechter(imGang(v, v.raeume.length), v, f);
    const uebrig: number[] = [];
    for (let i = 0; i < WAECHTER_VERSUCHE + 1; i++) { const r = waechterVerloren(s, v, f); s = r.stand; uebrig.push(r.uebrig); }
    expect(uebrig).toEqual([2, 1, 0, 0]);
    expect(waechterStand(s, v, f)).toBe(WAECHTER_VERSUCHE);
    expect(hinterhaltAbgewehrt(s, v, f).stoffe).toEqual([]);
    expect(fundStatus(s, v, f)).toBe("hinterhalt");   // der Kampf mit Karten bleibt
    const erlaubt = f.hinterhalt!.angreifer.length + 1;
    expect(hinterhaltKampf(s, v, f, stark(v).slice(0, erlaubt), karteMit).ergebnis.sieg).toBe(true);
    const frei = alle.flatMap(x => funde(x).map(fu => ({ v: x, f: fu }))).find(x => !x.f.hinterhalt)!;
    const sf = imGang(frei.v, 0);
    expect(weckeWaechter(sf, frei.v, frei.f)).toBe(sf);
    expect(waechterStand(sf, frei.v, frei.f)).toBeNull();
  });
});
