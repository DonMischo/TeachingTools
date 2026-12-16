import { weltFuer } from "@/lib/bestiarium/weltbau";
import { describe, expect, it } from "vitest";
import { KARTEN, karteMit, type Karte } from "@/lib/bestiarium/daten";
import { abgeben, aufheben, begegnungsArt, leererStand, mischen, mitStufe, zaehlen } from "@/lib/bestiarium/stand";
import { ankunftAmStein, begehbar, erreichbar, DORFLEUTE, gebietVon, gegenstandPlaetze, KARTEN_DER_REGIONEN, ORTE, regionVon, reiseZiele, STADT, steinZiele, unterwegs, weg, wegOffen, WEGWEISER, wesenOrte, wesenPlaetze } from "@/lib/bestiarium/welt";
import TEXTE from "@/lib/bestiarium/texte/village.json";
import { spielbar } from "@/components/bestiarium/Bestiarium";
import { plaetze } from "@/components/bestiarium/drei/szene";
import { stueckFuer } from "@/lib/bestiarium/klang";

const dorf = KARTEN_DER_REGIONEN.village;
const dorfWesen = KARTEN.filter(k => k.region === "village");
const texte = TEXTE as unknown as Parameters<typeof gegenstandPlaetze>[2];

describe("Bestiarium-Daten", () => {
  it("hat keine FSK-16-Karten und eindeutige ids", () => {
    expect(KARTEN.some(k => k.fsk === 16)).toBe(false);
    expect(new Set(KARTEN.map(k => k.id)).size).toBe(KARTEN.length);
  });
  it("jedes Dorf-Wesen ist geprüft, hat Texte und zwei Quizfragen", () => {
    for (const k of dorfWesen) {
      expect(k.geprueft, k.id).toBe(true);
      expect(texte[k.id]?.quiz.length, k.id).toBe(2);
    }
  });
});

describe("Stand", () => {
  it("Stufen steigen nur", () => {
    let s = mitStufe(leererStand(), "brownie", "getroffen");
    s = mitStufe(s, "brownie", "geruecht");
    expect(s.karten.brownie).toBe("getroffen");
    s = mitStufe(s, "brownie", "studiert");
    expect(zaehlen(s, "village")).toMatchObject({ getroffen: 1, studiert: 1 });
  });
  it("Gegenstände: einmal aufheben, abgeben nur, was man hat", () => {
    let s = aufheben(leererStand(), "village:x", "brei");
    s = aufheben(s, "village:x", "brei");
    expect(s.tasche).toEqual(["brei"]);
    expect(abgeben(s, "milch")).toBe(s);
    expect(abgeben(s, "brei").tasche).toEqual([]);
  });
  it("wechselnde Gesinnung: ab +2 Hilfe, ab −2 Duell, sonst Rätsel", () => {
    const k = { ...karteMit("brownie")!, begegnung: "by_alignment_roll", aliSpanne: [-2, 2] } as Karte;
    expect(begegnungsArt(k, () => 0)).toBe("duel");
    expect(begegnungsArt(k, () => 0.5)).toBe("riddle");
    expect(begegnungsArt(k, () => 0.99)).toBe("help");
  });
  it("mischen merkt sich die richtige Antwort", () => {
    const { liste, richtig } = mischen(["a", "b", "c"], () => 0);
    expect(liste[richtig]).toBe("a");
  });
});

describe("Dorfkarte", () => {
  it("Start ist begehbar, Weg findet um Häuser herum", () => {
    expect(begehbar(dorf, dorf.start)).toBe(true);
    const p = weg(dorf, dorf.start, [43, 35]);
    expect(p.at(-1)).toEqual([43, 35]);
    for (const q of p) expect(begehbar(dorf, q)).toBe(true);
  });
  it("jedes Wesen hat einen eigenen, erreichbaren Platz", () => {
    const orte = wesenPlaetze(dorf, "village", dorfWesen);
    expect(orte.size).toBe(dorfWesen.length);
    const schluessel = [...orte.values()].map(p => p.join(","));
    expect(new Set(schluessel).size).toBe(schluessel.length);
    for (const p of orte.values()) {
      expect(begehbar(dorf, p)).toBe(true);
      expect(weg(dorf, dorf.start, p).length).toBeGreaterThan(0);
    }
  });
  it("Gegenstände liegen erreichbar und für jede Bitte einer", () => {
    const orte = wesenPlaetze(dorf, "village", dorfWesen);
    const dinge = gegenstandPlaetze(dorf, "village", texte, orte);
    const mitHilfe = dorfWesen.filter(k => texte[k.id]?.hilfe).length;
    expect(dinge.length).toBe(mitHilfe);
    for (const d of dinge) {
      if (d.ort) {   // liegt im passenden Raum (Hammer in der Schmiede …): dort erreichbar
        const raum = ORTE[d.ort];
        expect(raum, d.ort).toBeDefined();
        expect(erreichbar(raum)[d.p[1] * raum.breite + d.p[0]], `${d.schluessel} in ${d.ort}`).toBe(1);
      } else expect(weg(dorf, dorf.start, d.p).length).toBeGreaterThan(0);
    }
  });
  it("unterwegs sind höchstens 12 ungetroffene Wesen, Gerüchte zuerst", () => {
    const gerucht = dorfWesen.filter(k => spielbar(k, texte[k.id])).at(-1)!;
    const s = mitStufe(leererStand(), gerucht.id, "geruecht");
    const u = unterwegs("village", dorfWesen, s, k => spielbar(k, texte[k.id]));
    expect(u.length).toBe(12);
    expect(u[0].id).toBe(gerucht.id);
  });
});

describe("Regionen und Reisen", () => {
  it("jede spielbare Karte: Start, Wegweiser und Leute erreichbar", () => {
    for (const [region, k] of Object.entries(KARTEN_DER_REGIONEN)) {
      expect(begehbar(k, k.start)).toBe(true);
      const ziele = [WEGWEISER[region], ...(DORFLEUTE[region] ?? []).map(n => n.p)];
      for (const p of ziele) {
        expect(p, `${region} ${p}`).toBeTruthy();
        expect(weg(k, k.start, p).length, `${region} ${p}`).toBeGreaterThan(0);
      }
      expect(DORFLEUTE[region]?.some(n => n.id === "hueter"), region).toBe(true);
    }
  });

  it("jedes Wesen jeder Region steht in seinem eigenen Gebiet", () => {
    for (const [region, k] of Object.entries(KARTEN_DER_REGIONEN)) {
      const ws = KARTEN.filter(w => w.region === region);
      const orte = wesenPlaetze(k, region, ws);
      expect(orte.size, region).toBe(ws.length);
      for (const w of ws) expect(gebietVon(k, orte.get(w.id)!), `${region} ${w.id}`).toBe(w.gebiet);
    }
  });

  it("der Wald öffnet sich erst nach dem Dorfhüter", () => {
    const s = leererStand();
    expect(reiseZiele(s, "village").find(z => z.region === "forest")?.offen).toBe(false);
    const nach = { ...s, hueter: ["village"] };
    const wald = reiseZiele(nach, "village").find(z => z.region === "forest");
    expect(wald).toMatchObject({ offen: true, gebaut: true });
    // zurück ins Dorf geht immer
    expect(reiseZiele(nach, "forest").find(z => z.region === "village")).toMatchObject({ offen: true, gebaut: true });
    // Nachbarn des Waldes erst nach der Waldhüterin
    expect(reiseZiele(nach, "forest").find(z => z.region === "dark_forest")?.offen).toBe(false);
  });
});

describe("Welt aus einem Stück: Hauptstadt, Wege, Steine, Innenräume", () => {
  it("neue Spielstände beginnen bei Lexi in der Großen Bibliothek", () => {
    const s = leererStand();
    expect(ORTE[s.ort!]).toBeTruthy();
    expect(regionVon(s.ort!)).toBe(STADT);
    expect(DORFLEUTE[s.ort!]?.some(n => n.id === "lexi")).toBe(true);
  });

  it("jeder Ausgang ist vom Start erreichbar und führt auf ein begehbares Feld der Nachbarkarte, von dem es zurückgeht", () => {
    for (const [ort, k] of Object.entries(ORTE)) {
      for (const a of k.ausgaenge ?? []) {
        expect(weg(k, k.start, a.p).length, `${ort} → ${a.ziel}`).toBeGreaterThan(0);
        const drueben = ORTE[a.ziel];
        expect(begehbar(drueben, a.an), `${ort} → ${a.ziel} Ankunft`).toBe(true);
        expect(drueben.ausgaenge?.some(z => z.ziel === ort), `${a.ziel} → ${ort}`).toBe(true);
        expect(weg(drueben, a.an, drueben.start).length, `${a.ziel}: vom Eingang zum Start`).toBeGreaterThan(0);
      }
    }
  });

  it("jede Region und die Hauptstadt haben einen erreichbaren Teleportstein mit Ankunftsfeld", () => {
    for (const ort of [STADT, ...Object.keys(KARTEN_DER_REGIONEN)]) {
      const k = ORTE[ort];
      expect(k.stein, ort).toBeTruthy();
      const an = ankunftAmStein(k);
      expect(begehbar(k, an), ort).toBe(true);
      if (an.join() !== k.start.join()) expect(weg(k, k.start, an).length, ort).toBeGreaterThan(0);
    }
  });

  it("Steine: die Hauptstadt geht immer, Regionen erst nach dem Berühren", () => {
    const s = leererStand();
    expect(steinZiele(s, "village").find(z => z.ort === STADT)?.aktiv).toBe(true);
    expect(steinZiele(s, STADT).find(z => z.ort === "village")?.aktiv).toBe(false);
    expect(steinZiele({ ...s, steine: ["village"] }, STADT).find(z => z.ort === "village")?.aktiv).toBe(true);
    // der eigene Stein steht mit in der Liste, als »hier«
    expect(steinZiele(s, "village").filter(z => z.hier).map(z => z.ort)).toEqual(["village"]);
  });

  it("Wege: Stadt und Dorf sind immer verbunden, der Wald erst nach dem Dorfhüter", () => {
    const s = leererStand();
    expect(wegOffen(s, STADT, "village")).toBe(true);
    expect(wegOffen(s, "village", STADT)).toBe(true);
    expect(wegOffen(s, "village", "forest")).toBe(false);
    expect(wegOffen({ ...s, hueter: ["village"] }, "village", "forest")).toBe(true);
  });

  it("jede Tür ist erreichbar, führt in einen Raum mit begehbarem Start und wieder hinaus", () => {
    let raeume = 0;
    for (const [ort, k] of Object.entries(ORTE)) {
      if (k.innen || k.region) continue;   // Innenräume und Höhlen im Berg sind selbst die Ziele
      for (const tu of k.tueren ?? []) {
        if (KARTEN_DER_REGIONEN[tu.ziel]) continue;   // Tür in eine andere Region (Unterwelt → Friedhof): eigener Test in bestiariumUnterwelt
        raeume++;
        expect(weg(k, k.start, tu.p).length, `${ort}: Tür ${tu.ziel}`).toBeGreaterThan(0);
        const raum = ORTE[tu.ziel];
        expect(raum?.innen ?? raum?.stimmung, tu.ziel).toBeTruthy();   // ein Raum oder eine Höhle im Berg
        expect(begehbar(raum, raum.start), tu.ziel).toBe(true);
        const hinaus = raum.tueren![0];
        expect(hinaus.ziel).toBe(ort);
        expect(weg(raum, raum.start, hinaus.p).length, `${tu.ziel}: hinaus`).toBeGreaterThan(0);
        expect(begehbar(k, hinaus.an!), `${tu.ziel}: Ankunft draußen`).toBe(true);
      }
    }
    expect(raeume).toBeGreaterThan(20);
  });

  it("auch ohne über ein Türfeld zu laufen, kommt man in jeder Karte vom Start zum Stein (kein ungewolltes Betreten)", () => {
    for (const ort of [STADT, ...Object.keys(KARTEN_DER_REGIONEN)]) {
      const k = ORTE[ort];
      const tueren = new Set((k.tueren ?? []).map(tu => tu.p.join(",")));
      const an = ankunftAmStein(k);
      if (an.join() === k.start.join() || tueren.has(k.start.join(","))) continue;
      const pfad = weg(k, k.start, an, tueren);
      expect(pfad.length, ort).toBeGreaterThan(0);
      for (const p of pfad) expect(tueren.has(p.join(",")), `${ort} ${p}`).toBe(false);
    }
  });

  it("Stockwerke: jede Treppe führt ins Nachbargeschoss und von dort zurück; hohe Häuser haben mehr Geschosse", () => {
    let treppen = 0;
    for (const [ort, k] of Object.entries(ORTE)) {
      if (!k.innen) continue;
      expect(begehbar(k, k.start), ort).toBe(true);
      for (const tu of k.tueren ?? []) {
        if (!tu.treppe) continue;
        treppen++;
        const drueben = ORTE[tu.ziel];
        expect(drueben?.innen, `${ort} → ${tu.ziel}`).toBeTruthy();
        expect(drueben.region).toBe(k.region);
        expect(begehbar(drueben, tu.an!), `${ort} → ${tu.ziel} Ankunft`).toBe(true);
        expect(drueben.tueren?.some(z => z.ziel === ort && z.treppe === (tu.treppe === "auf" ? "ab" : "auf")), `${tu.ziel} → ${ort}`).toBe(true);
        if (tu.p.join() !== k.start.join()) expect(weg(k, k.start, tu.p).length, `${ort}: zur Treppe`).toBeGreaterThan(0);
      }
    }
    expect(treppen).toBeGreaterThan(60);
    // ein vierstöckiges Fachwerkhaus der Stadt hat drei Obergeschosse, ein zweistöckiges eins
    const stadt = ORTE[STADT].objekte as { art: string; stock?: number; innen?: string }[];
    const hoch = stadt.filter(o => o.innen === "wohnhaus" && o.stock === 4).length;
    if (hoch) expect(Object.keys(ORTE).filter(o => /^city-wohnhaus\d+-og3$/.test(o)).length).toBe(hoch);
  });

  it("Leute in Stadt und Innenräumen stehen erreichbar", () => {
    for (const [ort, leute] of Object.entries(DORFLEUTE)) {
      const k = ORTE[ort];
      expect(k, ort).toBeTruthy();
      for (const n of leute) expect(weg(k, k.start, n.p).length, `${ort} ${n.id}`).toBeGreaterThan(0);
    }
  });

  it("Wesen wohnen draußen oder in einem Haus ihres Gebiets, jedes an einem eigenen erreichbaren Platz", () => {
    for (const region of Object.keys(KARTEN_DER_REGIONEN)) {
      const ws = KARTEN.filter(w => w.region === region);
      const orte = wesenOrte(region, ws);
      expect(orte.size, region).toBe(ws.length);
      const belegt = new Set<string>();
      for (const w of ws) {
        const o = orte.get(w.id)!;
        const k = ORTE[o.ort];
        const schluessel = `${o.ort}:${o.p}`;
        expect(belegt.has(schluessel), schluessel).toBe(false);
        belegt.add(schluessel);
        expect(begehbar(k, o.p), `${w.id} in ${o.ort}`).toBe(true);
        expect(weg(k, k.start, o.p).length, `${w.id} in ${o.ort}`).toBeGreaterThan(0);
        if (o.ort !== region) expect(k.gebiet, `${w.id} in ${o.ort}`).toBe(w.gebiet);
      }
    }
    const dorf = wesenOrte("village", KARTEN.filter(w => w.region === "village"));
    expect([...dorf.values()].filter(o => o.ort !== "village").length).toBeGreaterThan(8);
  });
});

describe("3D-Ansicht und Klang", () => {
  // Namen aus scripts/bestiarium/modelle/baue.py (alles())
  const BAUSATZ = new Set(["rund1", "rund2", "rund3", "schlank1", "schlank2", "weide1", "tanne1", "tanne2", "tanne3", "tot1", "tot2", "busch1", "busch2", "fels1", "fels2",
    ...[3, 4, 5].flatMap(b => [`markise${b}`, ...[2, 3, 4].flatMap(st => [0, 1].map(g => `fw${b}${st}${g}`))]),
    "kathedrale", "bibliothek", "rathaus", "gildenhaus", "stadttor", "mauer", "mauerecke", "turm", "ruine", "scheune", "muehle", "steinhaus", "brunnen", "stand", "stein",
    "fass", "kiste", "sack", "grab1", "grab2", "gruft", "falltuer", "ritualkreis", "statue", "zaun", "stumpf", "stamm", "bruecke", "brueckenkopf",
    "m_tisch", "m_tafel", "m_stuhl", "m_thron", "m_bett", "m_schrank", "m_kommode", "m_regal", "m_theke", "m_kamin", "m_ofen", "m_pflanze", "m_saeule",
    "m_pult", "m_altar", "m_kirchenbank", "m_sarkophag", "m_muehlstein", "m_bogen", "m_kerze", "m_buecher", "m_geschirr", "m_leuchter", "m_treppe", "m_treppe_ab",
    // Verstecke im Umland, Truhen, Burgstadt
    "uralt", "baumhoehle", "wurzelhoehle", "hohlstamm", "hoehleneingang", "felsnadel", "steinkreis", "pilzring", "quelle", "dickicht", "ruinenbogen", "kristall", "tropfstein",
    "truhe", "mimik", "burg", "wehrturm", "fahne", "fachwerk1", "fachwerk2","wueste_turm","meer_leuchtturm","meer_mast","eis_iglu","eis_haus","himmel_turm","himmel_haus","regen_tempel", "laterne", "karren", "heu", "kornfeld", "kai",
    // Gebirge
    "gipfel1", "gipfel2", "findling", "berghoehle", "stollen", "berghuette", "steinmann", "wegweiser", "bergkiefer", "schneetanne", "gipfelkreuz", "lagerfeuer",
    // Handwerkshäuser der Hauptstadt: entstehen im Browser (drei/handwerk3d.ts), nicht im Bausatz
    "hw_schmiede", "hw_handwerker", "hw_gerberei", "hw_muehle", "hw_baeckerei",
    // Bergdorf in Japan: ebenfalls im Browser gebaut (drei/japan3d.ts)
    "jp_minka", "jp_minka4", "jp_schrein", "jp_schrein4", "jp_teehaus", "jp_pagode", "jp_torii", "jp_laterne"]);

  it("jeder Ort setzt nur Modelle aus dem Bausatz, und nichts Hohes steht auf einem begehbaren Feld", () => {
    for (const [ort, k] of [...Object.entries(ORTE), ...Object.entries(weltFuer("probe").orte)]) {
      const liste = plaetze(ort, k, 1);
      expect(liste.length, ort).toBeGreaterThan(0);
      for (const p of liste) {
        expect(BAUSATZ.has(p.modell) || /^kb_/.test(p.modell), `${ort}: ${p.modell}`).toBe(true);   // kb_: Bauformen der Kulturdörfer (drei/kultur3d.ts)
        if (/^(rund|schlank|weide|tanne|tot|fachwerk|fw|hw_|jp_(minka|schrein|teehaus|pagode)|kb_(rundhaus|speicher|stelzenhaus|flachhaus|moschee|tempelturm|jurte|blockhaus|tipi|langhaus|hofhaus|baobab)|scheune|muehle|steinhaus|turm|wueste_|meer_|eis_|himmel_|regen_|m_)/.test(p.modell) && !/^m_(bogen|kerze|buecher|geschirr|leuchter|treppe)/.test(p.modell)) {
          expect(begehbar(k, [Math.floor(p.x), Math.floor(p.z)]), `${ort}: ${p.modell} bei ${p.x},${p.z}`).toBe(false);
        }
      }
    }
  });

  it("sparsam setzt weniger Bäume als fein, aber dieselben Gebäude", () => {
    const fein = plaetze("forest", ORTE.forest, 1), sparsam = plaetze("forest", ORTE.forest, 0);
    expect(sparsam.length).toBeLessThan(fein.length);
    const haeuser = (l: typeof fein) => l.filter(p => /^(fw|scheune)/.test(p.modell)).length;
    expect(haeuser(sparsam)).toBe(haeuser(fein));
  });

  it("die Musik folgt dem Ort", () => {
    expect(stueckFuer("city")).toBe("aldermark_tag");
    expect(stueckFuer("city-bibliothek0", true)).toBe("aldermark_nacht");
    expect(stueckFuer("forest")).toBe("forest_tag");
    expect(stueckFuer("graveyard", true)).toBe("graveyard_nacht");
    expect(stueckFuer("graveyard-gruft0", false)).toBe("graveyard_tag");
    expect(stueckFuer("caves")).toBe("verlies");
  });
});

import { handwerkTeile } from "@/components/bestiarium/drei/handwerk3d";
describe("Handwerkshäuser", () => {
  it("jedes der fünf Häuser hat Wände, ein Dach und Zubehör als 3D-Teile", () => {
    const teile = handwerkTeile();
    for (const haus of ["schmiede", "handwerker", "gerberei", "muehle", "baeckerei"]) {
      for (const teil of ["wand", "dach", "ding"]) {
        const g = teile.get(`hw_${haus}_${teil}`);
        expect(g, `${haus}_${teil}`).toBeDefined();
        expect(g!.getAttribute("position").count, `${haus}_${teil}`).toBeGreaterThan(0);
        expect(g!.getAttribute("color").count).toBe(g!.getAttribute("position").count);
      }
    }
  });
  it("die Stadtkarte setzt sie: Schmiede, Bäckerei, Handwerker, Gerberei, Mühle", () => {
    const typen = (ORTE.city.objekte as { art: string; typ?: string }[]).filter(o => o.art === "bau").map(o => o.typ);
    for (const t of ["schmiede", "baeckerei", "handwerker", "gerberei", "muehle"]) expect(typen, t).toContain(t);
  });
});

import { blickZu } from "@/components/bestiarium/lauf";
import { REIHEN } from "@/components/bestiarium/FigurWahl";
describe("Blickrichtung der Spielfigur", () => {
  it("acht Richtungen: die vier geraden und die vier Diagonalen, jede mit einer Reihe im Figurenbogen", () => {
    expect(blickZu(1, 0)).toBe("rechts");
    expect(blickZu(-1, 0.2)).toBe("links");
    expect(blickZu(0, -1)).toBe("hoch");
    expect(blickZu(0.1, 1)).toBe("runter");
    expect(blickZu(1, 1)).toBe("runter-rechts");
    expect(blickZu(-1, 1)).toBe("runter-links");
    expect(blickZu(1, -1)).toBe("hoch-rechts");
    expect(blickZu(-0.8, -1)).toBe("hoch-links");
    for (const b of ["links", "rechts", "hoch", "runter", "runter-rechts", "runter-links", "hoch-rechts", "hoch-links"] as const) expect(REIHEN.indexOf(b), b).toBeGreaterThanOrEqual(0);
    expect(REIHEN.length).toBe(8);
  });
});

describe("Aus der Tür treten: nie auf die Tür", () => {
  it("jeder Ausgang eines Hauses führt auf ein begehbares Feld, das nicht die Tür selbst ist (sonst betritt man das Haus gleich wieder)", () => {
    let geprueft = 0;
    for (const [ort, k] of Object.entries(ORTE)) {
      if (!k.innen) continue;
      for (const t of k.tueren ?? []) {
        if (t.treppe) continue;
        const aussen = ORTE[t.ziel];
        if (!aussen || !t.an) continue;
        const tuer = (aussen.tueren ?? []).find(x => x.ziel === ort);
        expect(tuer, `${ort}: Außentür`).toBeDefined();
        expect(begehbar(aussen, t.an), `${ort}: Ankunft ${t.an}`).toBe(true);
        expect(t.an.join() === tuer!.p.join(), `${ort}: Ankunft liegt auf der Tür ${t.an}`).toBe(false);
        geprueft++;
      }
    }
    expect(geprueft).toBeGreaterThan(30);
  });
});

describe("Türen liegen dort, wo das Haus seine Tür zeigt", () => {
  it("die Tür steht auf dem Feld unter der gemalten Haustür (nicht daneben, nicht im Wasser oder Wald)", () => {
    const TUER_BEI: Record<string, [number, number]> = { haus: [2, 4], hof: [2, 4], bibliothek: [1, 3], muehle: [1, 4], turm: [1, 4], gruft: [0, 2], berghuette: [1, 2] };
    let n = 0;
    for (const [ort, k] of Object.entries(ORTE)) {
      if (k.innen) continue;
      for (const o of k.objekte as { art: string; x: number; y: number }[]) {
        const tb = TUER_BEI[o.art];
        if (!tb) continue;
        const soll: [number, number] = [o.x + tb[0], o.y + tb[1]];
        const tuer = (k.tueren ?? []).find(t => Math.abs(t.p[0] - soll[0]) <= 3 && Math.abs(t.p[1] - soll[1]) <= 3);
        if (!tuer) continue;
        expect(tuer.p, `${ort}: ${o.art} bei ${o.x},${o.y}`).toEqual(soll);
        expect(begehbar(k, soll), `${ort}: Tür ${soll} begehbar`).toBe(true);
        n++;
      }
    }
    expect(n).toBeGreaterThan(8);
  });
});
