// @vitest-environment node
import { describe, expect, it } from "vitest";
import { auftragNach } from "@/lib/tiefblau/auftraege";
import { etappen, geraeteIn } from "@/lib/tiefblau/etappen";
import { THEMEN } from "@/lib/tiefblau/forschung";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { hinweis } from "@/lib/tiefblau/hinweise";
import { bauplaetze, befehle, istLauf, rechne, weiter } from "@/lib/tiefblau/lauf";
import { alleAtome, anteil, einsaetze, gespeichert, STUNDE, TAG } from "@/lib/tiefblau/schritt";
import type { Atom } from "@/lib/tiefblau/stoffe";
import type { Zustand } from "@/lib/tiefblau/typen";
import { vorausschau } from "@/lib/tiefblau/vorausschau";
import { arbeitstempo, materialbuch, ROH, TEILE } from "@/lib/tiefblau/werkstatt";
import { bau, spieleStation, STATION } from "./tiefblau.spieler";

const neu = () => auftragNach("station").start();
const bis = (z: Zustand, t: number) => { while (z.t < t && !z.ende) weiter(z); return z; };
const baue = (z: Zustand, g: Parameters<typeof bau>[0], raum: string) => expect(befehle(z, bau(g, raum, z.t))).toBeNull();

describe("Werkstatt", () => {
  it("ein Gerät braucht erst Teile, dann Hände, dann Zeit", () => {
    const z = neu();
    baue(z, "waescher", "technik");
    expect(z.geraete.some(g => g.art === "waescher")).toBe(false);
    bis(z, 21 * STUNDE);
    expect(z.geraete.some(g => g.art === "waescher")).toBe(false);
    expect(Object.keys(z.bau!.projekte[0].teile)).not.toHaveLength(0);
    bis(z, 3 * TAG);
    expect(z.geraete.some(g => g.art === "waescher")).toBe(true);
    expect(z.bau!.projekte).toHaveLength(0);
  });
  it("kein Kilogramm entsteht oder verschwindet, auch beim Abbauen und Absagen", () => {
    const z = neu(), buch = (x: Zustand) => { const m = materialbuch(x, x.raeume.length - 3); for (const r of ROH) m[r] -= x.bau!.geborgen[r]; return m; };
    const vorher = buch(z);
    z.bau!.etappe = 2;
    baue(z, "waescher", "technik"); baue(z, "sensor", "schlaf"); baue(z, "turbine", "klasse");
    expect(befehle(z, { t: z.t, art: "vorrat", teil: "glas" })).toBeNull();
    expect(befehle(z, { t: z.t, art: "anbauen", raumart: "schlaf", spalte: 0, zeile: 1 })).toBeNull();
    bis(z, 2 * TAG);
    expect(befehle(z, { t: z.t, art: "absagen", id: z.bau!.projekte[0].id })).toBeNull();
    bis(z, 9 * TAG);
    expect(z.raeume).toHaveLength(4);
    expect(befehle(z, { t: z.t, art: "abbauen", id: z.geraete.find(g => g.art === "sensor")!.id })).toBeNull();
    const nachher = buch(z);
    for (const r of ROH) expect(nachher[r]).toBeCloseTo(vorher[r], 6);
    for (const r of ROH) expect(z.bau!.roh[r]).toBeGreaterThanOrEqual(0);
  });
  it("was vorgezogen wird, ist früher fertig", () => {
    const wann = (vor: boolean) => {
      const z = neu();
      baue(z, "waescher", "technik"); baue(z, "luefter", "klasse"); baue(z, "sensor", "schlaf");
      if (vor) expect(befehle(z, { t: z.t, art: "vorziehen", id: z.bau!.projekte[2].id })).toBeNull();
      bis(z, 5 * TAG);
      return z.geraete.find(g => g.art === "sensor")!.gebaut;
    };
    expect(wann(true)).toBeLessThan(wann(false));
  });
  it("fehlt ein Rohstoff, holt ihn die Crew: keine Sackgasse", () => {
    const z = neu();
    z.bau!.roh = { metall: 0, kupfer: 0, sand: 0 };
    z.bau!.teile = {};
    z.boot = null;
    baue(z, "luefter", "klasse");
    z.t = 13 * STUNDE;
    expect(einsaetze(z).some(e => e.arbeit?.was === "bergen")).toBe(true);
    expect(hinweis(z, [])).toMatch(/fehlt/);
    bis(z, 6 * TAG);
    expect(z.geraete.some(g => g.art === "luefter")).toBe(true);
  });
  it("Arbeit kostet Luft: Wer baut, atmet mehr aus", () => {
    const co2 = (z: Zustand) => z.raeume.reduce((n, r) => n + r.luft.CO2, 0);
    const ruhig = neu(), fleissig = neu();
    ruhig.bau!.pauseBis = 9 * TAG;
    baue(fleissig, "turbine", "klasse");
    expect(co2(bis(fleissig, 21 * STUNDE))).toBeGreaterThan(1.1 * co2(bis(ruhig, 21 * STUNDE)));
  });
  it("Lernen macht schneller, schlechte Luft langsamer", () => {
    const z = neu(), r = z.raeume[2], t = arbeitstempo(z, r);
    z.lernstunden = 240;
    expect(arbeitstempo(z, r)).toBeGreaterThan(t);
    r.luft.CO2 = 0.025 * (r.luft.O2 + r.luft.N2);
    expect(arbeitstempo(z, r)).toBeLessThan(t);
  });
  it("vormittags arbeiten kostet Unterricht", () => {
    const lauf = (vormittags: boolean) => { const z = neu(); befehle(z, { t: z.t, art: "schicht", vormittags }); return bis(z, 2 * TAG); };
    expect(lauf(true).lernstunden).toBe(0);
    expect(lauf(false).lernstunden).toBeGreaterThan(10);
  });
  it("die einzige Werkbank bleibt stehen, geplante Geräte zählen für den Platz mit", () => {
    const z = neu();
    expect(befehle(z, { t: z.t, art: "abbauen", id: "g1" })).toMatch(/einzige Werkbank/);
    baue(z, "sensor", "schlaf");
    expect(befehle(z, bau("sensor", "schlaf", z.t))).toMatch(/schon/);
  });
  it("Räume entstehen neben bestehenden, und der Bauplatz ist dann vergeben", () => {
    const z = neu(), tueren = z.tueren.length;
    expect(befehle(z, { t: z.t, art: "anbauen", raumart: "schlaf", spalte: 0, zeile: 1 })).toMatch(/kein Raum/);
    z.bau!.etappe = 1;
    expect(befehle(z, { t: z.t, art: "anbauen", raumart: "garten", spalte: 3, zeile: 1 })).toMatch(/kein Raum/);
    expect(befehle(z, { t: z.t, art: "anbauen", raumart: "schlaf", spalte: 0, zeile: 1 })).toBeNull();
    expect(bauplaetze(z)).not.toContainEqual({ spalte: 0, zeile: 1 });
    bis(z, 7 * TAG);
    expect(z.raeume.at(-1)!.name).toBe("Schlafraum 2");
    expect(z.tueren).toHaveLength(tueren + 1);
  });
  it("in den kurzen Aufträgen gibt es keine Werkstatt", () => {
    const z = auftragNach("dicke-luft").start();
    expect(befehle(z, { t: 0, art: "vorrat", teil: "glas" })).toMatch(/geht hier nicht/);
    expect(befehle(z, { t: 0, art: "anbauen", raumart: "garten", spalte: 3, zeile: 0 })).toMatch(/kein Raum/);
  });
});

describe("Der Druck baut sich auf und ist vorhersehbar", () => {
  it("wer nichts tut, hat gut einen Tag, bis die Crew müde wird, und nie ist Schluss", () => {
    const z = bis(neu(), 14 * TAG), erste = z.ereignisse.find(e => e.schluessel === "co2-1")!.t;
    expect(erste).toBeGreaterThan(1.5 * TAG);
    expect(z.ende).toBeNull();
    expect(z.bau!.hilfen.length).toBeGreaterThan(0);
    expect(z.bau!.etappe).toBe(0);
  });
  it("die Vorausschau trifft genau ein, solange niemand eingreift, und verändert nichts", () => {
    const z = neu();
    baue(z, "sensor", "schlaf"); baue(z, "luefter", "klasse");
    const vorher = structuredClone(z), s = vorausschau(z);
    expect(z).toEqual(vorher);
    const id = z.bau!.projekte[1].id;
    const muede = s.ereignisse.find(e => e.schluessel === "co2-1")!;
    bis(z, muede.t);
    expect(z.ereignisse.at(-1)).toMatchObject({ schluessel: "co2-1", t: muede.t });
    expect(z.geraete.find(g => g.art === "luefter")!.gebaut).toBeLessThanOrEqual(s.fertig[id]);
    expect(s.fertig[id] - z.geraete.find(g => g.art === "luefter")!.gebaut).toBeLessThanOrEqual(300);
  });
  it("die nächste Etappe ist immer schon baubar", () => {
    const z = neu();
    expect(geraeteIn(z)).toContain("elektrolyseur");
    expect(geraeteIn(z)).not.toContain("becken");
    expect(new Set([...etappen().flatMap(e => e.neu), ...Object.values(THEMEN).flatMap(t => t.geraete)])).toEqual(new Set(Object.keys(GERAETE)));
  });
});

describe("Testspieler in der Station", () => {
  const gut = spieleStation(STATION.vorausschauend, 60);
  it("wer vorausplant, schafft alle Etappen ohne Hilfe", () => {
    expect(gut.fehler).toEqual([]);
    expect(gut.z.bau!.etappe).toBe(etappen().length);
    expect(gut.z.bau!.hilfen).toEqual([]);
    expect(gut.z.crew).toHaveLength(8);
    expect(gut.z.t / TAG).toBeGreaterThan(30);
  });
  it("Atome, Energie und Material stimmen über die ganze Partie", () => {
    const a = alleAtome(neu()), b = alleAtome(gut.z), e = gut.z.energie;
    for (const k of Object.keys(a) as Atom[]) expect(Math.abs(a[k] - b[k])).toBeLessThan(1e-6 * Math.max(1, a[k]));
    const ein = e.geliefert + e.nahrung + e.reaktion + gut.z.zufuhr.waerme;
    expect(Math.abs(ein - e.meer - e.chemisch - (gespeichert(gut.z) - gespeichert(neu())))).toBeLessThan(1e-6 * ein);
    const m = materialbuch(gut.z, gut.z.raeume.length - 3), m0 = materialbuch(neu(), 0);
    for (const r of ROH) expect(m[r] - gut.z.bau!.geborgen[r]).toBeCloseTo(m0[r] - neu().bau!.geborgen[r], 5);
  });
  it("die gespeicherten Befehle ergeben nachgerechnet dieselbe Station", () => {
    const l = { auftrag: "station", befehle: gut.befehle, t: gut.z.t };
    expect(istLauf(l)).toBe(true);
    expect(rechne(l)).toEqual(gut.z);
  });
  it.each(["gemuetlich", "verkehrt"])("%s: braucht Hilfe, kommt aber ans Ziel", name => {
    const { z } = spieleStation(STATION[name], 100);
    expect(z.bau!.etappe).toBe(etappen().length);
    expect(z.bau!.hilfen.length).toBeGreaterThan(0);
  });
  it("jede Etappe hat eine Frage mit richtiger Antwort", () => {
    for (const e of etappen()) for (const f of [e.vorhersage, e.erklaerung]) expect(f.wahl.map(w => w.id)).toContain(f.richtig);
  });
  it("die Luft in einem neuen Raum ist frisch", () => expect(anteil(gut.z.raeume.at(-1)!, "O2")).toBeGreaterThan(0.18));
  it("Teile bestehen aus Rohstoffen", () => { for (const t of Object.values(TEILE)) expect(Object.keys(t.roh).length).toBeGreaterThan(0); });
});
