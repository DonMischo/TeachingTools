import { describe, expect, it } from "vitest";
import { stamm, tokens, istFuellwort } from "@/lib/suche/wort";
import { parseAnfrage } from "@/lib/suche/anfrage";
import { krabbeln, erreichbar } from "@/lib/suche/krabbeln";
import { baueIndex, nachschlagen } from "@/lib/suche/index";
import { suche, pageRank, STANDARD_GEWICHTE } from "@/lib/suche/ranking";
import type { Seite } from "@/lib/suche/typen";

const s = (id: string, o: Partial<Seite>): Seite => ({
  id, domain: "a.example", pfad: id, titel: id, text: "", links: [], datum: "2024-01-01", art: "artikel",
  lizenz: "unbekannt", autor: null, zweck: "erklaeren", stand: "ok", ...o,
});

describe("Wortstamm", () => {
  it("fasst Einzahl, Mehrzahl und Fälle zusammen", () => {
    expect(stamm("Igeln")).toBe("igel");
    expect(stamm("Igels")).toBe("igel");
    expect(stamm("Bienen")).toBe(stamm("Biene"));
    expect(stamm("Mäuse")).toBe(stamm("Maus"));
    expect(stamm("Fahrräder")).toBe(stamm("Fahrrad"));
    expect(stamm("Winters")).toBe(stamm("Winter"));
  });
  it("lässt kurze Wörter in Ruhe", () => {
    expect(stamm("Eis")).toBe("eis");
    expect(stamm("Mond")).toBe("mond");
  });
  it("tokens behält Reihenfolge und Füllwörter", () => {
    expect(tokens("Igel sind keine Nagetiere.")).toEqual(["igel", "sind", stamm("keine"), stamm("Nagetiere")]);
    expect(stamm("Nagetier")).toBe(stamm("Nagetiere"));
  });
  it("kennt Füllwörter", () => {
    expect(istFuellwort("wie")).toBe(true);
    expect(istFuellwort("Igel")).toBe(false);
  });
});

describe("Anfrage lesen", () => {
  it("trennt Wörter und wirft Füllwörter weg", () => {
    const a = parseAnfrage("Wie lange schlafen Igel");
    expect(a.gruppen.map(g => g[0].stamme[0])).toEqual(["lang", "schlaf", "igel"]);
    expect(a.ignoriert).toEqual(["wie"]);
  });
  it("erkennt Phrase, Minus, site und intitle", () => {
    const a = parseAnfrage('"keine Nagetiere" -computer site:Wissensbuch.example intitle:igel');
    expect(a.gruppen).toHaveLength(1);
    expect(a.gruppen[0][0]).toMatchObject({ phrase: true, stamme: [stamm("keine"), stamm("Nagetiere")] });
    expect(a.ohne.map(m => m.stamme[0])).toEqual([stamm("computer")]);
    expect(a.site).toBe("wissensbuch.example");
    expect(a.imTitel).toEqual(["igel"]);
  });
  it("ODER (groß) verbindet zwei Wörter zu einer Gruppe", () => {
    const a = parseAnfrage("hummel ODER wespe garten");
    expect(a.gruppen).toHaveLength(2);
    expect(a.gruppen[0].map(m => m.stamme[0])).toEqual([stamm("hummel"), stamm("wespe")]);
  });
  it("kleines »oder« ist ein Füllwort und kommt als Hinweis zurück", () => {
    const a = parseAnfrage("hummel oder wespe");
    expect(a.gruppen).toHaveLength(2);
    expect(a.hinweise.join(" ")).toMatch(/ODER/);
  });
  it("eine offene Phrase gilt bis zum Ende", () => {
    const a = parseAnfrage('igel "im winter');
    expect(a.gruppen[1][0]).toMatchObject({ phrase: true });
  });
  it("leere Anfrage hat nichts zu suchen", () => {
    const a = parseAnfrage("   ");
    expect(a.gruppen).toEqual([]);
    expect(a.site).toBeNull();
  });
});

describe("Krabbeln, Index, Ranking", () => {
  const netz: Seite[] = [
    s("start", { titel: "Igel Start", text: "Der Igel ist ein Tier. Mehr beim Igelwinter.", links: ["winter", "shop"] }),
    s("winter", { titel: "Winterschlaf", text: "Igel halten Winterschlaf im Winter.", links: ["start", "alt"], datum: "2025-11-01" }),
    s("alt", { titel: "Igel alt", text: "Igel Igel Igel zählen.", links: ["start"], datum: "2010-01-01" }),
    s("shop", { titel: "Igelhaus kaufen", text: "Igel Haus Rabatt", links: [], anzeige: { gebot: 4 }, art: "shop", zweck: "verkaufen" }),
    s("waise", { titel: "Niemand verlinkt mich", text: "Igel", links: ["start"] }),
  ];

  it("krabbeln folgt Links in Breitenordnung und findet Waisen nicht", () => {
    const schritte = krabbeln(netz, ["start"]);
    expect(schritte.map(x => x.id)).toEqual(["start", "winter", "shop", "alt"]);
    expect(schritte[0].neu).toEqual(["winter", "shop"]);
    expect(erreichbar(netz, ["start"])).not.toContain("waise");
  });

  it("der Index kennt Wörter, Fundstellen und Titel", () => {
    const ix = baueIndex(netz.filter(x => x.id !== "waise"));
    const f = nachschlagen(ix, "Igeln");
    expect(f.map(x => x.id).sort()).toEqual(["alt", "shop", "start", "winter"]);
    expect(f.find(x => x.id === "alt")).toMatchObject({ anzahl: 3, imTitel: true });
    expect(nachschlagen(ix, "wie")).toEqual([]); // Füllwörter stehen nicht im Index
  });

  it("PageRank: wer oft und von wichtigen Seiten verlinkt wird, steht höher", () => {
    const r = pageRank(netz);
    expect(r.get("start")!).toBeGreaterThan(r.get("alt")!);
    expect(Math.max(...r.values())).toBeCloseTo(1, 5);
  });

  const ix = baueIndex(netz.filter(x => x.id !== "waise"));
  it("Treffer brauchen alle Wörter (UND)", () => {
    expect(suche(ix, "igel winterschlaf").treffer.map(t => t.seite.id)).toEqual(["winter"]);
    expect(suche(ix, "igel zebra").treffer).toEqual([]);
  });
  it("Anzeigen stehen getrennt, markiert und nie unter den normalen Treffern", () => {
    const e = suche(ix, "igel");
    expect(e.anzeigen.map(t => t.seite.id)).toEqual(["shop"]);
    expect(e.treffer.map(t => t.seite.id)).not.toContain("shop");
  });
  it("Anzeigen lassen sich ausschalten (Kindersuche)", () => {
    const e = suche(ix, "igel", { anzeigen: false });
    expect(e.anzeigen).toEqual([]);
    expect(e.treffer.map(t => t.seite.id)).not.toContain("shop");
  });
  it("Gewichte ändern die Reihenfolge", () => {
    const nurText = suche(ix, "igel", { gewichte: { titel: 0, text: 10, links: 0, frisch: 0 } }).treffer.map(t => t.seite.id);
    const nurLinks = suche(ix, "igel", { gewichte: { titel: 0, text: 0, links: 10, frisch: 0 } }).treffer.map(t => t.seite.id);
    const nurFrisch = suche(ix, "igel", { gewichte: { titel: 0, text: 0, links: 0, frisch: 10 } }).treffer.map(t => t.seite.id);
    expect(nurText[0]).toBe("alt");
    expect(nurLinks[0]).toBe("start");
    expect(nurFrisch[0]).toBe("winter");
  });
  it("gleiche Punkte: feste Reihenfolge nach Id", () => {
    const e = suche(ix, "igel", { gewichte: { titel: 0, text: 0, links: 0, frisch: 0 } });
    expect(e.treffer.map(t => t.seite.id)).toEqual(["alt", "start", "winter"]);
  });
  it("Phrase, Minus, site, intitle und Filter", () => {
    expect(suche(ix, '"igel halten winterschlaf"').treffer.map(t => t.seite.id)).toEqual(["winter"]);
    expect(suche(ix, '"winterschlaf halten"').treffer).toEqual([]);
    expect(suche(ix, "igel -winterschlaf").treffer.map(t => t.seite.id)).not.toContain("winter");
    expect(suche(ix, "igel site:b.example").treffer).toEqual([]);
    expect(suche(ix, "intitle:winterschlaf").treffer.map(t => t.seite.id)).toEqual(["winter"]);
    expect(suche(ix, "igel", { filter: { ab: "2020-01-01" } }).treffer.map(t => t.seite.id).sort()).toEqual(["start", "winter"]);
    expect(suche(ix, "igel", { filter: { art: "shop" } }).treffer).toEqual([]);
    expect(suche(ix, "igel", { filter: { art: "shop" } }).anzeigen.map(t => t.seite.id)).toEqual(["shop"]);
  });
  it("ODER findet beides", () => {
    expect(suche(ix, "winterschlaf ODER haus").anzeigen.map(t => t.seite.id)).toEqual(["shop"]);
    expect(suche(ix, "winterschlaf ODER haus").treffer.map(t => t.seite.id)).toEqual(["winter"]);
  });
  it("jeder Treffer nennt seine Signale (für die Balken)", () => {
    const t = suche(ix, "igel").treffer[0];
    for (const k of ["titel", "text", "links", "frisch"] as const) {
      expect(t.signale[k]).toBeGreaterThanOrEqual(0);
      expect(t.signale[k]).toBeLessThanOrEqual(1);
    }
    expect(STANDARD_GEWICHTE.titel).toBeGreaterThan(0);
  });
});
