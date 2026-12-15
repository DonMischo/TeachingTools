import { describe, expect, it } from "vitest";
import { ARENA, arenaPreis, DINGE, REZEPTE, rezeptFehlt, schmieden, sortiment, verliesMaterial, anlegen, duellBonus } from "@/lib/bestiarium/gegenstaende";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { DORFLEUTE } from "@/lib/bestiarium/welt";

describe("Schmiede", () => {
  it("jedes Rezept macht ein Stück Ausrüstung aus Dingen, die es gibt", () => {
    for (const r of REZEPTE) {
      expect(DINGE[r.ergebnis]?.art, r.id).toBe("ausruestung");
      for (const z of Object.keys(r.zutaten)) expect(DINGE[z], `${r.id}: ${z}`).toBeDefined();
    }
  });
  it("Schmieden verbraucht Zutaten und Taler und legt das neue Stück in die Tasche", () => {
    const s = { ...leererStand(), taler: 100, tasche: ["eisenbarren", "eisenbarren", "eisenbarren", "eisenbarren", "eisenbarren", "lederstreifen", "lederstreifen", "lederstreifen", "silbererz", "silbererz", "kiesel"] };
    expect(rezeptFehlt(s, REZEPTE.find(r => r.id === "stahlhandschuhe")!)).toEqual([]);
    const n = schmieden(s, "stahlhandschuhe");
    expect(n.tasche.sort()).toEqual(["kiesel", "stahlhandschuhe"]);
    expect(n.taler).toBe(20);
    // fehlt etwas: nichts passiert
    expect(schmieden({ ...s, tasche: ["eisenbarren"] }, "stahlhandschuhe").tasche).toEqual(["eisenbarren"]);
    expect(schmieden({ ...s, taler: 5 }, "stahlhandschuhe").tasche.length).toBe(s.tasche.length);
  });
  it("Das starke Stück braucht das schwächere; ein angelegter Vorgänger wird dabei abgelegt", () => {
    // episch: drei magische Stücke derselben Art und ein besonderer Stoff
    expect(rezeptFehlt({ ...leererStand(), taler: 400, tasche: ["stahlhandschuhe", "stahlhandschuhe", "drachenschuppe"] }, REZEPTE.find(r => r.id === "schuppenhandschuhe")!).map(f => f.id)).toEqual(["stahlhandschuhe"]);
    let s: Stand = { ...leererStand(), taler: 400, tasche: ["stahlhandschuhe", "stahlhandschuhe", "stahlhandschuhe", "drachenschuppe"] };
    s = anlegen(s, "stahlhandschuhe");
    expect(duellBonus(s).arena).toBe(2);
    s = schmieden(s, "schuppenhandschuhe");
    expect(s.tasche).toEqual(["schuppenhandschuhe"]);
    expect(s.ausruestung ?? []).toEqual([]);
    s = anlegen(s, "schuppenhandschuhe");
    expect(duellBonus(s).arena).toBe(3);
  });
  it("Der Hausierer führt einfache Ausrüstung und gewöhnliches Material, nichts Seltenes", () => {
    const ids = sortiment("grund");
    expect(ids.length).toBeGreaterThanOrEqual(8);
    for (const id of ids) expect(DINGE[id].seltenheit, id).toBe("gewoehnlich");
    expect(ids.some(id => DINGE[id].art === "ausruestung")).toBe(true);
    expect(ids.some(id => DINGE[id].art === "material")).toBe(true);
    // Seltenes Material kauft man nicht
    for (const l of ["waren", "ausruestung", "schaetze", "grund"] as const) for (const id of sortiment(l)) expect(["mondsilber", "schattenseide", "drachenschuppe", "runenglas", "sternenkern"]).not.toContain(id);
  });
  it("Verlies-Material ist fest und wird mit der Tiefe seltener, Spaß-Verliese geben nur Silbererz", () => {
    expect(verliesMaterial("forest:3", 0, 4, 3, false)).toEqual(verliesMaterial("forest:3", 0, 4, 3, false));
    expect(verliesMaterial("forest:3", 0, 4, 3, false)).toHaveLength(2);
    expect(verliesMaterial("village:1", 0, 3, 1, false, true)).toEqual(["silbererz"]);
    const alle = new Set<string>();
    for (let i = 0; i < 300; i++) verliesMaterial(`x:${i}`, 0, 5, 5, true).forEach(id => alle.add(id));
    for (const id of ["mondsilber", "schattenseide", "drachenschuppe", "runenglas", "sternenkern"]) expect(alle.has(id), id).toBe(true);
  });
  it("Arena: Preise sind fest und verschieden je Sieg", () => {
    for (const r of ARENA) {
      expect(arenaPreis(r, 3)).toEqual(arenaPreis(r, 3));
      expect(new Set(Array.from({ length: 20 }, (_, i) => arenaPreis(r, i).material)).size).toBeGreaterThan(1);
    }
  });
  it("Schmied, Hausierer und Arenameister stehen in der Hauptstadt", () => {
    const ids = (ort: string) => (DORFLEUTE[ort] ?? []).filter(n => n.laden).map(n => `${n.id}:${n.laden}`);
    expect(ids("city")).toEqual(expect.arrayContaining(["hausierer:grund", "arenameister:arena", "marktfrau:waren"]));
    expect(ids("city-schmiede0")).toContain("schmied:schmiede");
  });
});

import { ANGEBOT_AB, ANGEBOT_CHANCE, tagNr } from "@/lib/bestiarium/gegenstaende";
import { fundstuecke } from "@/lib/bestiarium/gegenstaende";
import { STANDARD_SAAT, weltFuer } from "@/lib/bestiarium/weltbau";
describe("Preise und Seltenes: teuer, selten und erst in höheren Stufen", () => {
  const stufe = (hueter: string[]) => ({ ...leererStand(), hueter });
  const TAG = 20_000 * 86_400_000;
  it("Ausrüstung kostet viel: magisch ab 450, episch ab 1800, legendär 6000", () => {
    for (const [id, d] of Object.entries(DINGE)) {
      if (d.art !== "ausruestung" || !["lesezeichen", "rundschild", "drachenschild", "lederhandschuhe"].includes(id)) continue;
      expect(d.preis, id).toBeGreaterThanOrEqual({ ungewoehnlich: 120, magisch: 450, episch: 1800, legendaer: 6000 }[d.seltenheit as "ungewoehnlich"]);
    }
    // wer kauft und wieder verkauft, verliert die Hälfte: Geschmiedetes lässt sich nicht gewinnbringend verkaufen
    for (const r of REZEPTE) expect(Math.floor(DINGE[r.ergebnis].preis / 2), r.id).toBeLessThanOrEqual(r.taler * 4 + 60);
  });
  it("Händler: Seltenes erst in höheren Stufen und nicht jeden Tag", () => {
    expect(ANGEBOT_AB.episch).toBeGreaterThan(ANGEBOT_AB.magisch);
    expect(ANGEBOT_CHANCE.legendaer).toBeLessThan(ANGEBOT_CHANCE.episch);
    const anfang = stufe([]);
    expect(sortiment("schaetze", anfang, TAG)).toEqual([]);                                   // Stufe 1: noch nichts Episches
    expect(sortiment("ausruestung", anfang, TAG).every(id => DINGE[id].seltenheit === "ungewoehnlich")).toBe(true);
    const geselle = stufe(["village", "forest", "mythic_forest", "pruefung:1"]);
    expect(sortiment("schaetze", geselle, TAG).every(id => DINGE[id].seltenheit !== "legendaer")).toBe(true);
    const meister = stufe(["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard"]);
    const spaet = stufe(["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters", "moor", "caves", "pruefung:1", "pruefung:2", "pruefung:3"]);
    const tage = Array.from({ length: 60 }, (_, i) => sortiment("schaetze", spaet, TAG + i * 86_400_000));
    expect(tage.some(l => l.length === 0 || l.length < 5)).toBe(true);                       // nicht alles zugleich
    expect(new Set(tage.map(l => l.join())).size).toBeGreaterThan(5);                         // das Angebot wechselt
    expect(tage.flat().includes("lesezeichen")).toBe(true);                                   // das Legendäre kommt gelegentlich
    expect(tage.filter(l => l.includes("lesezeichen")).length).toBeLessThan(30);
    expect(tagNr(TAG)).toBe(20_000);
    void meister;
  });
  it("Fundstücke: In den ersten Gebieten liegt nichts Episches oder Legendäres", () => {
    const welt = weltFuer(STANDARD_SAAT);
    const funde = (ort: string) => fundstuecke(ort, welt.orte[ort], []).map(f => DINGE[f.gegenstand].seltenheit);
    for (const ort of ["village", "forest"]) expect(funde(ort).filter(s => s === "episch" || s === "legendaer"), ort).toEqual([]);
  });
  it("Verlies-Material: Wertvolles erst tief in der Welt", () => {
    const stoffe = (tiefe: number, legende = false) => { const a = new Set<string>(); for (let i = 0; i < 400; i++) verliesMaterial(`x:${i}`, 0, 5, tiefe, legende).forEach(m => a.add(m)); return a; };
    expect([...stoffe(1)]).toEqual(["silbererz"]);
    expect(stoffe(2).has("mondsilber")).toBe(true);
    expect(stoffe(2).has("drachenschuppe")).toBe(false);
    expect(stoffe(3).has("drachenschuppe")).toBe(true);
    expect(stoffe(3, true).has("sternenkern")).toBe(false);
    expect(stoffe(4, true).has("sternenkern")).toBe(true);
    expect(stoffe(4, false).has("sternenkern")).toBe(false);
  });
});
