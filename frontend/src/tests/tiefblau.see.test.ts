// @vitest-environment node
import { describe, expect, it } from "vitest";
import { auftragNach } from "@/lib/tiefblau/auftraege";
import { GROESSEN, regelGilt } from "@/lib/tiefblau/automatik";
import { bereit, THEMEN } from "@/lib/tiefblau/forschung";
import { geraeteIn } from "@/lib/tiefblau/etappen";
import { befehle, geraetAufstellen, weiter } from "@/lib/tiefblau/lauf";
import { alleAtome, gespeichert, STUNDE, TAG } from "@/lib/tiefblau/schritt";
import { antworten, FUNK, laderaum, naechstesBoot, SEEGANG, seekarte, zufall } from "@/lib/tiefblau/see";
import { molmasse, type Atom } from "@/lib/tiefblau/stoffe";
import type { Befehl, Seegang, Zustand } from "@/lib/tiefblau/typen";
import { materialbuch, ROH } from "@/lib/tiefblau/werkstatt";
import { bau } from "./tiefblau.spieler";

const neu = (saat = 1, stufe: Seegang = "rau") => auftragNach("offen").start({ saat, stufe });
const bis = (z: Zustand, t: number) => { while (z.t < t && !z.ende) weiter(z); return z; };
type OhneZeit<T> = T extends unknown ? Omit<T, "t"> : never;
const tu = (z: Zustand, b: OhneZeit<Befehl>) => befehle(z, { ...b, t: z.t } as Befehl);
/** Genug Luft für die erste Woche */
const versorgt = (z: Zustand) => { z.lager.CaOH2 *= 3; geraetAufstellen(z, "waescher", "klasse"); geraetAufstellen(z, "elektrolyseur", "schlaf"); geraetAufstellen(z, "luefter", "klasse"); return z; };
const energieStimmt = (z: Zustand, start: Zustand) => {
  const e = z.energie, ein = e.geliefert + e.nahrung + e.reaktion + z.zufuhr.waerme;
  expect(Math.abs(ein - e.meer - e.chemisch - (gespeichert(z) - gespeichert(start)))).toBeLessThan(1e-6 * Math.abs(ein));
};

describe("Die Seekarte", () => {
  it("gleiche Nummer, gleiches Wetter; andere Nummer, anderes Wetter", () => {
    expect(seekarte(7, "rau")).toEqual(seekarte(7, "rau"));
    expect(seekarte(7, "rau")).not.toEqual(seekarte(8, "rau"));
  });
  it("jede Lage ist zwei Tage vorher angekündigt, und keine überschneidet sich mit der nächsten", () => {
    for (const stufe of Object.keys(SEEGANG) as Seegang[]) for (let saat = 1; saat <= 40; saat++) {
      const k = seekarte(saat, stufe);
      expect(k.length).toBeGreaterThan(8);
      k.forEach((w, i) => {
        const vorher = (w.stoerung.von - w.warnung) / TAG;
        expect(vorher).toBeGreaterThan(1.5); expect(vorher).toBeLessThan(3);
        expect(w.stoerung.von % STUNDE + w.stoerung.bis % STUNDE).toBe(0);
        if (i) expect(w.stoerung.von).toBeGreaterThan(k[i - 1].stoerung.bis);
        if (i < 2) expect(w.stoerung.kuehlung ?? 1).toBeGreaterThanOrEqual(1);
      });
    }
  });
  it("der Zufall verteilt sich gleichmäßig", () => {
    const x = Array.from({ length: 4000 }, (_, i) => zufall(1 + i % 40, i));
    expect(x.reduce((a, b) => a + b) / x.length).toBeCloseTo(0.5, 1);
    expect(Math.min(...x)).toBeGreaterThanOrEqual(0); expect(Math.max(...x)).toBeLessThan(1);
  });
});

describe("Boot und Festland", () => {
  it("das Boot bringt, was bestellt ist, und nimmt niemanden ohne Einladung mit", () => {
    const mit = (kisten: Record<string, number>, einladen: boolean) => { const z = neu(); expect(tu(z, { art: "bestellen", kisten, einladen })).toBeNull(); return bis(z, naechstesBoot(z) + 300); };
    const leer = mit({}, false), voll = mit({ essen: 2, metall: 1 }, true);
    expect((voll.lager.Nahrung - leer.lager.Nahrung) * molmasse("Nahrung")).toBeCloseTo(20, 1);
    expect(voll.bau!.roh.metall - leer.bau!.roh.metall).toBeCloseTo(12, 6);
    expect([leer.crew.length, voll.crew.length]).toEqual([3, 4]);
  });
  it("mehr Kisten, als Platz ist, gehen nicht, und der Platz schrumpft", () => {
    const z = neu();
    expect(tu(z, { art: "bestellen", kisten: { essen: laderaum(z) + 1 }, einladen: false })).toMatch(/passen nicht/);
    expect(tu(z, { art: "bestellen", kisten: { essen: -1 }, einladen: false })).not.toBeNull();
    expect(laderaum(z, 100 * TAG)).toBeLessThan(laderaum(z));
  });
  it("im Sturm legt kein Boot an", () => {
    const z = neu(), t = naechstesBoot(z), kalk = z.lager.CaOH2;
    z.stoerungen.push({ von: t - TAG, bis: t + TAG, faktor: 1, text: "Sturm", name: "Sturm", keinBoot: true });
    bis(z, t + 300);
    expect(z.lager.CaOH2).toBe(kalk);
    expect(z.ereignisse.some(e => /dreht um/.test(e.text))).toBe(true);
  });
  it("alle zehn Tage kommt weniger Strom", () => {
    const z = neu(), w = z.strom.versorgung;
    z.t = 10 * TAG - 300; weiter(z);
    expect(z.strom.versorgung).toBeCloseTo(w * (1 - SEEGANG.rau.schwund), 6);
  });
});

describe("Funksprüche", () => {
  const voll = () => { const z = neu(); z.bau!.teile = { platte: 4 }; z.bau!.roh = { metall: 60, kupfer: 40, sand: 40 }; geraetAufstellen(z, "becken", "klasse"); return z; };
  it.each(FUNK.flatMap(f => f.antworten.map(a => [f.id, a.id] as const)))("%s, %s: Atome, Energie und Material bleiben im Buch", (id, wahl) => {
    const z = voll(), start = structuredClone(z), m0 = materialbuch(z, 0);
    z.see!.frage = { id, t: z.t, bis: z.t + TAG };
    expect(tu(z, { art: "antworten", wahl })).toBeNull();
    expect(z.see!.frage).toBeNull();
    for (let i = 0; i < 24; i++) weiter(z);
    const a = alleAtome(start), b = alleAtome(z), m = materialbuch(z, 0);
    for (const k of Object.keys(a) as Atom[]) expect(Math.abs(a[k] - b[k])).toBeLessThan(1e-6 * Math.max(1, a[k]));
    for (const r of ROH) expect(m[r] - z.bau!.geborgen[r]).toBeCloseTo(m0[r] - start.bau!.geborgen[r], 6);
    energieStimmt(z, start);
  });
  it("wer schweigt, bekommt die Standardantwort, und die geht immer", () => {
    for (const f of FUNK) { const s = f.antworten.find(a => a.id === f.sonst)!; expect(s, f.id).toBeDefined(); expect(s.geht, f.id).toBeUndefined(); }
    const z = neu();
    z.see!.frage = { id: "wrack", t: z.t, bis: z.t + 2 * STUNDE };
    bis(z, z.t + 3 * STUNDE);
    expect(z.see!.antworten).toMatchObject([{ id: "wrack", wahl: "nein" }]);
  });
  it("ohne das Nötige geht eine Antwort nicht", () => {
    const z = neu(); z.bau!.roh.kupfer = 0;
    z.see!.frage = { id: "vertrag", t: z.t, bis: z.t + TAG };
    expect(antworten(z, "ja")).toMatch(/fehlt/);
  });
});

describe("Forschung", () => {
  it("braucht Stunden und dann die Frage, erst dann gibt es das Gerät", () => {
    const z = neu();
    expect(tu(z, { art: "forschen", thema: "sabatier" })).not.toBeNull();
    expect(tu(z, { art: "forschen", thema: "stromspeicher" })).toBeNull();
    expect(tu(z, { art: "verstanden", thema: "stromspeicher" })).toMatch(/fehlen/);
    versorgt(z);
    bis(z, 6 * TAG);
    expect(bereit(z, "stromspeicher")).toBe(true);
    expect(geraeteIn(z)).not.toContain("akkubank");
    expect(tu(z, bau("akkubank", "technik"))).not.toBeNull();
    expect(tu(z, { art: "verstanden", thema: "stromspeicher" })).toBeNull();
    expect(tu(z, bau("akkubank", "technik"))).toBeNull();
  });
  it("jedes Thema hat eine beantwortbare Frage und Voraussetzungen, die es gibt", () => {
    for (const t of Object.values(THEMEN)) { expect(t.frage.wahl.map(w => w.id)).toContain(t.frage.richtig); if (t.braucht) expect(THEMEN[t.braucht]).toBeDefined(); }
  });
  it("in der Station erst nach der letzten Etappe", () => expect(befehle(auftragNach("station").start(), { t: 0, art: "forschen", thema: "werkzeug" })).toMatch(/alle Etappen/));
});

describe("Steuerrechner", () => {
  const mit = () => { const z = neu(); geraetAufstellen(z, "steuerrechner", "schlaf"); geraetAufstellen(z, "luefter", "klasse"); return [z, z.geraete.at(-1)!.id] as const; };
  it("UND verlangt beides, ODER eines", () => {
    const [z, id] = mit(), a = { groesse: "akku", ueber: true, wert: 30 } as const, b = { groesse: "stunde", ueber: true, wert: 20 } as const;
    expect(regelGilt(z, { geraet: id, a, verbinden: "und", b })).toBe(false);
    expect(regelGilt(z, { geraet: id, a, verbinden: "oder", b })).toBe(true);
  });
  it("schaltet das Gerät, von Hand geht es dann nicht mehr", () => {
    const [z, id] = mit();
    expect(tu(z, { art: "regel", regel: { geraet: id, a: { groesse: "stunde", ueber: true, wert: 20 } } })).toBeNull();
    for (let i = 0; i < 3; i++) weiter(z);
    expect(z.geraete.find(g => g.id === id)!.laeuft).toBe(false);
    expect(tu(z, { art: "schalten", id, an: true })).toMatch(/Steuerrechner/);
    bis(z, 21 * STUNDE);
    expect(z.geraete.find(g => g.id === id)!.laeuft).toBe(true);
    expect(tu(z, { art: "abbauen", id })).toBeNull();
    expect(z.bau!.regeln).toEqual([]);
  });
  it("ohne Sensor im Raum fehlt der Messwert, und das Gerät bleibt, wie es ist", () => {
    const [z, id] = mit();
    expect(regelGilt(z, { geraet: id, a: { groesse: "CO2", raum: "klasse", ueber: true, wert: 1 } })).toBeNull();
  });
  it("lehnt unvollständige Regeln ab", () => {
    const [z, id] = mit();
    for (const a of [{ groesse: "CO2", ueber: true, wert: 1 }, { groesse: "akku", ueber: true, wert: NaN }, { groesse: "akku", ueber: true, wert: GROESSEN.akku.max + 1 }, { groesse: "quatsch", ueber: true, wert: 1 }, undefined]) expect(tu(z, { art: "regel", regel: { geraet: id, a: a as never } })).toMatch(/nicht vollständig/);
  });
});

describe("Verschleiß", () => {
  it("kündigt sich an, und eine Wartung hilft", () => {
    const z = neu(); geraetAufstellen(z, "luefter", "klasse"); weiter(z);
    const g = z.geraete.at(-1)!;
    bis(z, 13 * STUNDE);
    g.haelt = z.t + 2 * TAG;
    weiter(z); bis(z, 14 * STUNDE);
    expect(g.klappert).toBe(true);
    z.bau!.teile.platine = 1;
    expect(tu(z, { art: "reparieren", id: g.id })).toBeNull();
    expect(g.klappert).toBeUndefined();
    bis(z, 3.5 * TAG);
    expect(g.defekt).toBe(false);
  });
  it("ohne Wartung fällt das Gerät aus, die Werkbank nie", () => {
    const z = neu(); geraetAufstellen(z, "turbine", "klasse"); bis(z, 13 * STUNDE);
    const g = z.geraete.at(-1)!; g.haelt = z.t + STUNDE;
    bis(z, 3 * TAG);
    expect(g.defekt).toBe(true);
    expect(z.geraete[0].haelt).toBeUndefined();
  });
});
