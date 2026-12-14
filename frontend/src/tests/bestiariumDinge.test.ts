import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { neuesDuell, summe, type Duell } from "@/lib/bestiarium/duell";
import { anlegen, BONUS_GRENZE, DINGE, duellBonus, fundstuecke, kaufen, PLAETZE, PLATZ, getragen, platzVon, SELTENHEITEN, sortiment, stapel, verkaufen, verkaufspreis } from "@/lib/bestiarium/gegenstaende";
import { begleiterRadius, begleiterWaehlen, leererStand, mitStufe } from "@/lib/bestiarium/stand";
import { DORFLEUTE, gegenstandPlaetze, KARTEN_DER_REGIONEN, ORTE, wesenPlaetze } from "@/lib/bestiarium/welt";
import TEXTE from "@/lib/bestiarium/texte/village.json";

describe("Gegenstände: Seltenheit, Tasche, Händler", () => {
  it("jede Seltenheit kommt vor, und seltenere Stücke sind mehr wert", () => {
    for (const s of SELTENHEITEN) expect(Object.values(DINGE).some(d => d.seltenheit === s), s).toBe(true);
    const mittel = (s: string) => { const l = Object.values(DINGE).filter(d => d.seltenheit === s); return l.reduce((n, d) => n + d.preis, 0) / l.length; };
    for (let i = 1; i < SELTENHEITEN.length; i++) expect(mittel(SELTENHEITEN[i])).toBeGreaterThan(mittel(SELTENHEITEN[i - 1]));
  });

  it("die Tasche stapelt gleiche Gegenstände und zeigt Seltenes zuerst", () => {
    const l = stapel(["brot", "perle", "brot", "phoenixfeder", "brot"]);
    expect(l[0]).toEqual({ id: "phoenixfeder", anzahl: 1 });
    expect(l.find(x => x.id === "brot")?.anzahl).toBe(3);
  });

  it("verkaufen bringt den halben Wert, kaufen kostet den ganzen und geht nur mit genug Talern", () => {
    let s = { ...leererStand(), tasche: ["perle", "perle"] };
    s = verkaufen(s, "perle");
    expect(s.taler).toBe(verkaufspreis("perle"));
    expect(s.tasche).toEqual(["perle"]);
    expect(kaufen(s, "drachenschild")).toBe(s);
    s = kaufen({ ...s, taler: DINGE.lederhandschuhe.preis }, "lederhandschuhe");
    expect(s.taler).toBe(0);
    expect(s.tasche).toContain("lederhandschuhe");
    expect(verkaufen(s, "gibtsnicht")).toBe(s);
  });

  it("Gaben für Wesen lassen sich beim Händler immer nachkaufen", () => {
    const waren = sortiment("waren");
    for (const tx of Object.values(TEXTE as unknown as Record<string, { hilfe?: { gegenstand: string } }>)) if (tx.hilfe) expect(waren, tx.hilfe.gegenstand).toContain(tx.hilfe.gegenstand);
  });
});

describe("Ausrüstung im Duell", () => {
  it("ein Stück je Platz, nur aus der Tasche; ein neues ersetzt das alte; verkauft man das letzte, ist es abgelegt", () => {
    let s = { ...leererStand(), tasche: ["lederhandschuhe", "zauberkreide", "raetselbuch", "filzschuhe", "brot", "rundschild"] };
    for (const id of ["lederhandschuhe", "zauberkreide", "raetselbuch", "filzschuhe", "brot", "knueppel"]) s = anlegen(s, id);   // Brot ist keine Ausrüstung, Knüppel nicht in der Tasche
    expect(s.ausruestung).toEqual(["lederhandschuhe", "zauberkreide", "raetselbuch", "filzschuhe"]);
    expect(Object.keys(getragen(s)).sort()).toEqual(["fokus", "fuesse", "hand", "kopf"]);
    // gleicher Platz (Hand): das Schild ersetzt die Handschuhe
    s = anlegen(s, "rundschild");
    expect(s.ausruestung).toContain("rundschild");
    expect(s.ausruestung).not.toContain("lederhandschuhe");
    expect(s.ausruestung!.length).toBeLessThanOrEqual(PLAETZE);
    s = verkaufen(s, "zauberkreide");
    expect(s.ausruestung).not.toContain("zauberkreide");
    s = anlegen(s, "rundschild");
    expect(s.ausruestung).not.toContain("rundschild");
  });

  it("jeder Platz gehört zu einem Wert und Ort, seine Stücke zu genau diesem Ort", () => {
    for (const [p, info] of Object.entries(PLATZ)) {
      const stuecke = Object.keys(DINGE).filter(id => platzVon(id) === p);
      expect(stuecke.length, p).toBeGreaterThanOrEqual(p === "talisman" ? 1 : 4);
      for (const id of stuecke) expect(DINGE[id].bonus?.ort === (info.ort ?? "alle"), id).toBe(true);
    }
  });

  it("der Bonus je Ort ist gedeckelt, das legendäre Lesezeichen wirkt überall", () => {
    const s = { ...leererStand(), tasche: [], ausruestung: ["drachenschild", "rundschild", "lesezeichen"] };
    const b = duellBonus(s);
    expect(b.arena).toBe(BONUS_GRENZE);
    expect(b.markt).toBe(1);
  });

  it("zählt nur für die Spielerin und nur an Orten, an denen eine ihrer Karten liegt", () => {
    const deck = KARTEN.slice(0, 12).map(k => k.id);
    const d: Duell = neuesDuell(deck, deck, () => 0.3, { orte: ["arena", "kreis", "stein"], bonus: { arena: 2 } });
    expect(summe(d, 0, 0)).toBe(0);
    d.feld[0][0].push({ id: deck[0], fluch: 0 });
    d.feld[0][1].push({ id: deck[0], fluch: 0 });
    expect(summe(d, 0, 0) - summe(d, 0, 1)).toBe(2);
    d.feld[1][0].push({ id: deck[1], fluch: 0 });
    d.feld[1][1].push({ id: deck[1], fluch: 0 });
    expect(summe(d, 1, 0)).toBe(summe(d, 1, 1));
  });
});

describe("Streuung und Begleiter", () => {
  it("Fundstücke liegen begehbar, nie bei Leuten, Wesen oder Gaben, und untereinander weit gestreut", () => {
    for (const [region, k] of Object.entries(KARTEN_DER_REGIONEN)) {
      const wesen = wesenPlaetze(k, region, KARTEN.filter(w => w.region === region));
      const belegt = [...wesen.values()];
      const funde = fundstuecke(region, k, belegt);
      expect(funde.length, region).toBeGreaterThanOrEqual(3);
      for (const f of funde) {
        expect(".:*u".includes(k.raster[f.p[1]][f.p[0]]), `${region} ${f.p}`).toBe(true);
        expect(DINGE[f.gegenstand]?.art).toBe("ware");
        for (const n of DORFLEUTE[region] ?? []) expect(Math.hypot(n.p[0] - f.p[0], n.p[1] - f.p[1]), `${region}: Fund bei ${n.id}`).toBeGreaterThanOrEqual(2);
        for (const w of belegt) expect(Math.hypot(w[0] - f.p[0], w[1] - f.p[1])).toBeGreaterThanOrEqual(2);
        for (const g of funde) if (g !== f) expect(Math.hypot(g.p[0] - f.p[0], g.p[1] - f.p[1])).toBeGreaterThanOrEqual(2.5);
      }
    }
  });

  it("Gaben und Wesen stehen nicht auf oder direkt neben Dorfleuten", () => {
    const dorf = ORTE.village;
    const wesen = wesenPlaetze(dorf, "village", KARTEN.filter(w => w.region === "village"));
    const dinge = gegenstandPlaetze(dorf, "village", TEXTE as unknown as Parameters<typeof gegenstandPlaetze>[2], wesen);
    for (const n of DORFLEUTE.village) {
      for (const p of wesen.values()) expect(Math.hypot(n.p[0] - p[0], n.p[1] - p[1]), n.id).toBeGreaterThanOrEqual(1.5);
      for (const d of dinge.filter(x => !x.ort)) expect(Math.hypot(n.p[0] - d.p[0], n.p[1] - d.p[1]), n.id).toBeGreaterThanOrEqual(1.5);
    }
  });

  it("Begleiter: nur gesammelte Wesen, seltenere reichen weiter", () => {
    const eins = KARTEN.find(k => k.sterne === 1 && k.begegnung !== "legendary_duel")!, drei = KARTEN.find(k => k.sterne === 3 && k.begegnung !== "legendary_duel")!;
    const legende = KARTEN.find(k => k.begegnung === "legendary_duel")!;
    expect(begleiterRadius(eins)).toBeLessThan(begleiterRadius(drei));
    expect(begleiterRadius(drei)).toBeLessThan(begleiterRadius(legende));
    let s = leererStand();
    expect(begleiterWaehlen(s, eins.id)).toBe(s);
    s = begleiterWaehlen(mitStufe(s, eins.id, "getroffen"), eins.id);
    expect(s.begleiter).toBe(eins.id);
    expect(begleiterWaehlen(s, eins.id).begleiter).toBeUndefined();
  });
});
