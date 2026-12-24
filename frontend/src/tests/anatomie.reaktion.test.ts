/** Reaktionsrennen: Ablauf der Messung, Grenzen, Median, Stationen mit ihren Zeiten und Linien. */
import { describe, expect, it } from "vitest";
import { ANFANG, median, messen, wartezeit, type Messung, type Sinn } from "@/lib/anatomie/reaktion/messen";
import { aufLinie, BEISPIEL, etappeBei, etappen, stelle, type Stueck } from "@/lib/anatomie/reaktion/strecke";

/** Ein Versuch: Signal bei 5000, gedrückt `ms` später. */
function versuch(m: Messung, ms: number): Messung {
  m = messen(m, { art: "start" });
  m = messen(m, { art: "an" });
  m = messen(m, { art: "gemalt", zeit: 5000 });
  return messen(m, { art: "druck", zeit: 5000 + ms });
}
const hoeren = messen(ANFANG, { art: "sinn", sinn: "hoeren" });

describe("Messung", () => {
  it("wartet zwischen 1,2 und 3,5 s", () => {
    expect(wartezeit(0)).toBe(1200);
    expect(wartezeit(1)).toBe(3500);
  });

  it("zählt nur mögliche Zeiten", () => {
    expect(versuch(ANFANG, 139).letzte).toEqual({ art: "frueh" });
    expect(versuch(ANFANG, 140).zeiten.sehen).toEqual([140]);
    expect(versuch(hoeren, 104).letzte).toEqual({ art: "frueh" });
    expect(versuch(hoeren, 105).zeiten.hoeren).toEqual([105]);
    expect(versuch(ANFANG, 1500).zeiten.sehen).toEqual([1500]);
    expect(versuch(ANFANG, 1501).letzte).toEqual({ art: "verpasst" });
    expect(versuch(ANFANG, 1501).zeiten.sehen).toEqual([]);
  });

  it("ein Druck vor dem Signal ist zu früh, auch beim schon geplanten Ton", () => {
    const vorLicht = messen(messen(ANFANG, { art: "start" }), { art: "druck", zeit: 9000 });
    expect(vorLicht).toMatchObject({ phase: "bereit", letzte: { art: "frueh" } });
    const vorTon = messen(messen(hoeren, { art: "start", signal: 5000 }), { art: "druck", zeit: 4000 });
    expect(vorTon.letzte).toEqual({ art: "frueh" });
    // ein verspätetes »gemalt« nach dem Abbruch ändert nichts mehr
    expect(messen(vorLicht, { art: "gemalt", zeit: 1 })).toBe(vorLicht);
  });

  it("nimmt nach fünf Versuchen den mittleren und beginnt dann neu, je Sinn getrennt", () => {
    let m = ANFANG;
    for (const ms of [310, 250, 100, 280, 240]) m = versuch(m, ms);
    expect(median(m.zeiten.sehen)).toBeNull();
    m = versuch(m, 900);
    expect(median(m.zeiten.sehen)).toBe(280);
    m = versuch(messen(m, { art: "sinn", sinn: "hoeren" }), 200);
    expect(m.zeiten.sehen).toHaveLength(5);
    expect(m.zeiten.hoeren).toEqual([200]);
    m = messen(messen(m, { art: "sinn", sinn: "sehen" }), { art: "start" });
    expect(m.zeiten.sehen).toEqual([]);
  });
});

describe("Stationen", () => {
  const faelle: [Sinn, number][] = [["sehen", 140], ["sehen", 251], ["sehen", 1500], ["hoeren", 105], ["hoeren", BEISPIEL.hoeren]];

  it("ergeben genau die gemessene Zeit; dem Gehirn bleibt der Rest", () => {
    for (const [sinn, ms] of faelle) {
      const liste = etappen(sinn, ms);
      expect(liste.reduce((s, e) => s + e.ms, 0)).toBe(ms);
      expect(liste.map(e => e.ms).filter((_, i) => liste[i].id !== "gehirn")).toEqual(sinn === "sehen" ? [30, 20, 6, 14, 50] : [2, 13, 6, 14, 50]);
      expect(liste.find(e => e.id === "gehirn")!.ms).toBeGreaterThanOrEqual(20);
      liste.forEach((e, i) => expect(e.ab).toBe(liste.slice(0, i).reduce((s, x) => s + x.ms, 0)));
    }
    const liste = etappen("sehen", 250);
    expect([etappeBei(liste, 0), etappeBei(liste, 30), etappeBei(liste, 250)]).toEqual([0, 1, 5]);
  });

  it("das Signal springt nicht: Jede Linie beginnt, wo die vorige im selben Bild endet", () => {
    for (const sinn of ["sehen", "hoeren"] as const) {
      const stuecke: Stueck[] = etappen(sinn, 250).flatMap(e => e.stuecke);
      // vom Auge bzw. Ohr an; die Lichtstrahlen davor enden ebenfalls auf der Netzhaut
      stuecke.slice(1).forEach((s, i) => {
        if (s.bild === stuecke[i].bild) expect(s.punkte[0]).toEqual(stuecke[i].punkte[stuecke[i].punkte.length - 1]);
      });
      for (const e of etappen(sinn, 250)) expect(e.stuecke.reduce((s, x) => s + x.anteil, 0)).toBeCloseTo(1);
    }
  });

  it("Punkte auf der Linie gehen nach Länge", () => {
    expect(aufLinie([[0, 0], [10, 0], [10, 30]], 0.5)).toEqual([10, 10]);
    const hals = etappen("sehen", 250)[3];
    expect(stelle(hals, 0).stueck).toBe(hals.stuecke[0]);
    expect(stelle(hals, 1)).toEqual({ stueck: hals.stuecke[2], v: 1 });
  });
});
