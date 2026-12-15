import { describe, expect, it } from "vitest";
import { KARTEN, REGIONEN, SPIELBARE_REGIONEN, texteLaden } from "@/lib/bestiarium/daten";
import { EREIGNISSE, freieWesen, istTat, lockenGeht } from "@/lib/bestiarium/ereignisse";
import { DINGE, KOEDER_REZEPTE } from "@/lib/bestiarium/gegenstaende";
import { HUETER_RANG, TRAINER } from "@/lib/bestiarium/gegner";
import { istFinster } from "@/lib/bestiarium/licht";
import { stueckFuer } from "@/lib/bestiarium/klang";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { gebietStufe, STUFEN } from "@/lib/bestiarium/stufen";
import { RITUAL_DING, RITUAL_STUFE, RITUALKREIS_MITTE, UNTERWELT, UNTERWELT_ANKUNFT, UNTERWELT_WESEN } from "@/lib/bestiarium/unterwelt";
import { begehbar, DORFLEUTE, KARTEN_DER_REGIONEN, NACHBARN, reiseZiele, type Punkt } from "@/lib/bestiarium/welt";
import { reisestoffFuer, zugangFehlt } from "@/lib/bestiarium/zugang";

const mit = (x: Partial<Stand>): Stand => ({ ...leererStand(), ...x });
const UW = KARTEN_DER_REGIONEN[UNTERWELT];
const FRIEDHOF = KARTEN_DER_REGIONEN.graveyard;

describe("Unterwelt (Stufe 5)", () => {
  it("ist eine eigene Region der Stufe 5 mit den Wesen, die bisher auf dem Friedhof wohnten", () => {
    expect(SPIELBARE_REGIONEN).toContain(UNTERWELT);
    expect(gebietStufe(UNTERWELT)).toBe(5);
    const unten = KARTEN.filter(k => k.region === UNTERWELT);
    expect(unten.map(k => k.id).sort()).toEqual(Object.keys(UNTERWELT_WESEN).sort());
    for (const k of unten) {
      expect(k.herkunft, k.id).toBe("graveyard");
      expect(Object.keys(REGIONEN[UNTERWELT].gebiete), k.id).toContain(k.gebiet);
      expect(Object.keys(UW.gebiete), k.id).toContain(k.gebiet);
    }
    // Auf dem Friedhof bleibt keiner zurück, und keiner wohnt mehr im alten Gebiet »underworld«
    expect(KARTEN.filter(k => k.region === "graveyard" && (k.id in UNTERWELT_WESEN || k.gebiet === "underworld"))).toEqual([]);
    expect(Object.keys(FRIEDHOF.gebiete)).not.toContain("underworld");
  });

  it("lädt die geprüften Texte ihrer Wesen aus dem Friedhof", async () => {
    const texte = await texteLaden(UNTERWELT);
    for (const id of Object.keys(UNTERWELT_WESEN)) expect(texte[id]?.spur, id).toBeTruthy();
  });

  it("braucht für Stufe 5 alle Hüter der Stufen darunter, nicht den eigenen", () => {
    const darunter = SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_") && gebietStufe(r) < 5);
    expect(STUFEN[4].ab).toBe(darunter.length + 4);   // dazu die vier Stufenprüfungen
    expect(darunter).not.toContain(UNTERWELT);
    expect(STUFEN.map(s => s.ab)).toEqual([...STUFEN.map(s => s.ab)].sort((a, b) => a - b));
  });

  it("hat eine begehbare Karte mit Stein, Rückweg, Leuten, Hüterin und Trainern", () => {
    expect(begehbar(UW, UW.start)).toBe(true);
    expect(begehbar(UW, UNTERWELT_ANKUNFT)).toBe(true);
    expect(UW.stein && begehbar(UW, UW.stein)).toBe(true);
    const zurueck = UW.tueren?.find(t => t.ziel === "graveyard");
    expect(zurueck && begehbar(UW, zurueck.p)).toBe(true);
    expect(zurueck?.an && begehbar(FRIEDHOF, zurueck.an as Punkt)).toBe(true);
    const leute = DORFLEUTE[UNTERWELT];
    for (const n of leute) expect(begehbar(UW, n.p), n.id).toBe(true);
    expect(leute.some(n => n.id === "hueter")).toBe(true);
    expect(HUETER_RANG[UNTERWELT]).toBe(5);
    const trainer = Object.entries(TRAINER).filter(([k]) => k.startsWith(`${UNTERWELT}:`));
    expect(trainer.length).toBeGreaterThanOrEqual(2);
    for (const [k, tr] of trainer) {
      expect(tr.rang, k).toBe(5);
      expect(leute.some(n => n.id === k.split(":")[1]), k).toBe(true);
    }
    expect(istFinster(UNTERWELT)).toBe(true);
    expect(stueckFuer(UNTERWELT)).toBe("verlies");
  });

  it("hat keinen Weg am Kartenrand: Man kommt nur durch den Ritualkreis hinein", () => {
    expect(NACHBARN[UNTERWELT]).toEqual([]);
    for (const [r, n] of Object.entries(NACHBARN)) expect(n, r).not.toContain(UNTERWELT);
    expect(UW.ausgaenge ?? []).toEqual([]);
    const alle = mit({ hueter: SPIELBARE_REGIONEN.filter(r => r !== UNTERWELT) });
    expect(reiseZiele(alle, "graveyard").map(z => z.region)).not.toContain(UNTERWELT);
  });

  it("der Ritualkreis liegt begehbar auf dem Friedhof und braucht Totenkerzen", () => {
    const kreis = FRIEDHOF.objekte.find(o => o.art === "ritualkreis");
    expect(kreis).toBeTruthy();
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) expect(begehbar(FRIEDHOF, [kreis!.x + dx, kreis!.y + dy])).toBe(true);
    expect([kreis!.x + 1, kreis!.y + 1]).toEqual(RITUALKREIS_MITTE);
    expect(RITUAL_STUFE).toBe(5);
    expect(zugangFehlt(mit({}), UNTERWELT)?.ding).toBe(RITUAL_DING);
    expect(zugangFehlt(mit({ tasche: [RITUAL_DING] }), UNTERWELT)).toBeNull();
    // Totenkerzen macht Rufus aus Grabwachs, und das gibt es im Innersten der Bergverliese
    expect(DINGE[RITUAL_DING]?.art).toBe("reise");
    expect(KOEDER_REZEPTE.find(r => r.id === RITUAL_DING)?.zutaten).toHaveProperty("grabwachs");
    expect(reisestoffFuer(RITUAL_DING)?.quelle).toEqual({ verlies: "mountains" });
  });

  it("Kerberos wacht am Tor und kommt nur, wenn man ihm einen Honigkuchen hinwirft", () => {
    const e = EREIGNISSE.find(x => x.wesen === "cerberos")!;
    expect(e.ort).toBe(UNTERWELT);
    expect(istTat(e)).toBe(true);
    expect(begehbar(UW, e.p!)).toBe(true);
    expect(freieWesen(UNTERWELT).map(k => k.id)).not.toContain("cerberos");
    expect(lockenGeht(mit({}), e)).toMatchObject({ ok: false, grund: "koeder" });
    expect(lockenGeht(mit({ tasche: [e.koeder!] }), e).ok).toBe(true);
  });
});
