// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AUFTRAEGE, auftragNach, sterne, zielZeit } from "@/lib/tiefblau/auftraege";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { befehle, istLauf, rechne, weiter, zurueck, type Lauf } from "@/lib/tiefblau/lauf";
import { alleAtome, anteil, celsius, gespeichert, KAPSEL_CO2, schritt, STUNDE, TAG } from "@/lib/tiefblau/schritt";
import { ATMUNG, atome, type Atom, type Reaktion } from "@/lib/tiefblau/stoffe";
import type { Befehl, Zustand } from "@/lib/tiefblau/typen";
import { bau, regel, SPIELER } from "./tiefblau.spieler";

const auftrag = AUFTRAEGE[0];
const spiele = (...b: Befehl[]) => rechne({ auftrag: auftrag.id, befehle: b, t: zielZeit(auftrag) });
const wann = (z: Zustand, k: string) => (z.ereignisse.find(e => e.schluessel === k)?.t ?? Infinity) / TAG;

/** Alles, was gebaut werden kann, ohne auf Bauteile zu achten: für die Bilanzprüfung. */
const volleStation = () => {
  const z = auftragNach("allein").start();
  z.material = 1000;
  z.strom.versorgung = 40_000;
  z.lager.CaCO3 = 500;
  for (const g of auftragNach("allein").geraete) for (const r of z.raeume) expect(befehle(z, bau(g, r.id))).toBeNull();
  return z;
};

describe("Reaktionen", () => {
  const alle: [string, Reaktion][] = [["Atmung", ATMUNG],
    ...Object.values(GERAETE).flatMap(g => (g.reaktion ? [[g.name, g.reaktion] as [string, Reaktion]] : []))];
  it.each(alle)("%s geht Atom für Atom auf", (_, r) => {
    const a = atome(r.hinein), b = atome(r.heraus);
    for (const k of Object.keys(a) as Atom[]) expect(b[k]).toBeCloseTo(a[k], 9);
  });
});

describe("Erhaltung über den ganzen Auftrag", () => {
  const faelle: [string, () => Zustand][] = [["leere Station", auftrag.start], ["volle Station", volleStation],
    ["Kalk geht mittendrin aus", () => { const z = volleStation(); z.lager.CaOH2 = 100; z.geraete = z.geraete.filter(g => g.art !== "kalkofen"); return z; }],
    ["Hunger: das Lager ist leer", () => { const z = auftrag.start(); z.lager.Nahrung = 100; return z; }]];
  it.each(faelle)("%s: kein Atom entsteht oder verschwindet", (_, start) => {
    const z = start(), vorher = alleAtome(z);
    for (let i = 0; i < 6 * 288; i++) schritt(z);
    const nachher = alleAtome(z);
    for (const k of Object.keys(vorher) as Atom[]) expect(Math.abs(nachher[k] - vorher[k])).toBeLessThan(1e-6 * Math.max(1, vorher[k]));
    for (const n of Object.values(z.lager)) expect(n).toBeGreaterThanOrEqual(0);
  });
  it.each(faelle)("%s: die Energiebilanz stimmt", (_, start) => {
    const z = start(), vorher = gespeichert(z);
    for (let i = 0; i < 6 * 288; i++) schritt(z);
    const e = z.energie, ein = e.geliefert + e.nahrung + e.reaktion;
    expect(Math.abs(ein - e.meer - e.chemisch - (gespeichert(z) - vorher))).toBeLessThan(1e-6 * ein);
  });
  it("der Kalk ist im dritten Fall wirklich ausgegangen", () => {
    const z = faelle[2][1]();
    for (let i = 0; i < 2 * 288; i++) schritt(z);
    expect(z.lager.CaOH2).toBe(0);
    expect(z.ereignisse.some(e => e.schluessel === "kalk")).toBe(true);
  });
});

describe("Auftrag 1: Dicke Luft", () => {
  it("wer nichts tut, scheitert an Kohlenstoffdioxid, bevor der Sauerstoff knapp wird", () => {
    const z = spiele();
    expect(z.ende).toBe("kapsel");
    expect(z.ereignisse.at(-1)!.text).toContain("Kohlenstoffdioxid");
    expect(wann(z, "co2-1")).toBeGreaterThan(0.5);
    expect(wann(z, "co2-3")).toBeLessThan(wann(z, "o2-16"));
    expect(z.raeume.every(r => anteil(r, "O2") > 0.16)).toBe(true);
  });
  it("Sauerstoff herstellen hilft nicht: gleiches Ende, obwohl genug davon da ist", () => {
    const z = spiele(bau("elektrolyseur", "klasse"), bau("luefter", "klasse"));
    expect(z.ende).toBe("kapsel");
    expect(z.raeume.every(r => anteil(r, "O2") > 0.2)).toBe(true);
  });
  it("nur messen oder nur lüften reicht nicht", () => {
    expect(spiele(bau("sensor", "schlaf"), bau("luefter", "klasse")).ende).toBe("kapsel");
  });
  it("Wäscher mit Lüfter: drei Sterne sind drin, das Material reicht samt Sensor", () => {
    const z = spiele(bau("sensor", "schlaf"), bau("waescher", "technik", TAG), bau("luefter", "klasse", TAG));
    expect(z.ende).toBe("geschafft");
    expect(sterne(auftrag, z, true)).toEqual([true, true, true]);
    expect(z.material).toBeGreaterThanOrEqual(0);
  });
  it("Wäscher in der letzten Ecke ohne Lüfter: geschafft, aber schlechtere Luft", () => {
    const z = spiele(bau("waescher", "technik", TAG));
    expect(z.ende).toBe("geschafft");
    expect(sterne(auftrag, z, true)).toEqual([true, false, true]);
  });
  it("wer erst bei Kopfschmerzen reagiert, kann es noch schaffen", () => {
    const z = spiele(bau("waescher", "klasse", 3 * TAG), bau("luefter", "klasse", 3 * TAG));
    expect(z.ende).toBe("geschafft");
    expect(z.co2Spitze).toBeLessThan(KAPSEL_CO2);
  });
  it("Lösung und Fehlschlag bleiben bei erträglicher Temperatur", () => {
    for (const z of [spiele(), spiele(bau("waescher", "technik", TAG), bau("luefter", "klasse", TAG))]) {
      for (const r of z.raeume) { expect(celsius(r.temperatur)).toBeGreaterThan(16); expect(celsius(r.temperatur)).toBeLessThan(28); }
      expect(z.ereignisse.some(e => e.art === "waerme")).toBe(false);
    }
  });
});

describe.each(AUFTRAEGE.filter(a => !a.frei).map(a => [a.titel, a] as const))("Testspieler in »%s«", (_, a) => {
  it.each(SPIELER[a.id].map(s => [s.name, s] as const))("%s", (_, s) => {
    const z = rechne({ auftrag: a.id, befehle: s.befehle, t: zielZeit(a) });
    expect(z.ende).toBe(s.ende);
    if (s.grund) expect(z.ereignisse.at(-1)!.text).toContain(s.grund);
    if (s.gut !== undefined) expect(sterne(a, z, true)[1]).toBe(s.gut);
    // Jeder Befehl der Testspieler muss wirklich gegangen sein: Bauteile, Plätze, Schwellen.
    const probe = a.start();
    for (const b of [...s.befehle].sort((x, y) => x.t - y.t)) { while (probe.t < b.t && !probe.ende) weiter(probe); if (!probe.ende) expect(befehle(probe, b)).toBeNull(); }
  });
});

describe("Regler", () => {
  const a = auftragNach("regler");
  it("Schwellen müssen in der richtigen Reihenfolge liegen", () => {
    const z = a.start();
    expect(befehle(z, regel("g3", 0.21, 0.2))).toMatch(/unter »aus«/);
    expect(befehle(z, regel("g4", 20, 24))).toMatch(/über »aus«/);
    expect(befehle(z, regel("g3", 0.2, 0.9))).toMatch(/geht nicht/);
    expect(befehle(z, regel("g1", 0.2, 0.21))).toMatch(/keinen Regler/);
    expect(befehle(auftrag.start(), regel("g1", 0.2, 0.21))).not.toBeNull();
  });
  it("ein verschlissener Schalter lässt sich reparieren, abbauen ist keine Gratis-Reparatur", () => {
    const z = rechne({ auftrag: a.id, befehle: [], t: TAG }), g = z.geraete[2], vorher = z.material;
    expect(g.defekt).toBe(true);
    expect(befehle(structuredClone(z), { t: z.t, art: "abbauen", id: "g3" })).toBeNull();
    const ab = structuredClone(z);
    befehle(ab, { t: z.t, art: "abbauen", id: "g3" });
    expect(ab.material).toBe(vorher + GERAETE.elektrolyseur.material - 2);
    expect(befehle(z, { t: z.t, art: "reparieren", id: "g3" })).toBeNull();
    expect(g.defekt).toBe(false);
    expect(z.material).toBe(vorher - 2);
  });
});

describe("Regeln und Läufe", () => {
  it("Bauteile sind begrenzt, beim Abbauen kommen sie zurück", () => {
    const z = auftrag.start();
    expect(befehle(z, bau("elektrolyseur", "technik"))).toBeNull();
    expect(befehle(z, bau("waescher", "technik"))).toBeNull();
    expect(befehle(z, bau("tauscher", "technik"))).toMatch(/Es fehlen Bauteile/);
    expect(befehle(z, bau("waescher", "technik"))).toMatch(/schon/);
    expect(befehle(z, { t: 0, art: "abbauen", id: "g1" })).toBeNull();
    expect(z.material).toBe(auftrag.start().material - GERAETE.waescher.material);
  });
  it("ohne Strom steht alles, und die Station meldet es", () => {
    const z = auftrag.start();
    z.strom = { ...z.strom, versorgung: 30, akku: 0 };
    befehle(z, bau("waescher", "technik"));
    schritt(z);
    expect(z.geraete[0].laeuft).toBe(false);
    expect(z.ereignisse.some(e => e.schluessel === "strom")).toBe(true);
  });
  it("derselbe Lauf ergibt dieselbe Station, Stück für Stück oder nachgerechnet", () => {
    const l: Lauf = { auftrag: auftrag.id, t: 2 * TAG, befehle: [bau("sensor", "schlaf", 5 * STUNDE), bau("waescher", "klasse", TAG)] };
    const z = auftrag.start();
    let i = 0;
    while (z.t < l.t) { while (i < 2 && l.befehle[i].t <= z.t) befehle(z, l.befehle[i++]); weiter(z); }
    expect(rechne(l)).toEqual(z);
  });
  it("Zurückspulen wirft spätere Befehle weg", () => {
    const l: Lauf = { auftrag: auftrag.id, t: 3 * TAG, befehle: [bau("sensor", "schlaf", TAG), bau("waescher", "klasse", 2 * TAG)] };
    const r = zurueck(l, 1.5 * TAG);
    expect(r.befehle).toHaveLength(1);
    expect(rechne(r).t).toBe(1.5 * TAG);
  });
  it("kaputte Speicherstände werden erkannt", () => {
    expect(istLauf({ auftrag: auftrag.id, befehle: [], t: 0 })).toBe(true);
    for (const x of [null, {}, { auftrag: "gibt-es-nicht", befehle: [], t: 0 }, { auftrag: auftrag.id, befehle: [], t: NaN }, { auftrag: auftrag.id, befehle: [{}], t: 0 }]) expect(istLauf(x)).toBe(false);
  });
});
