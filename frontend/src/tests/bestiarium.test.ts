import { describe, expect, it } from "vitest";
import { KARTEN, karteMit, type Karte } from "@/lib/bestiarium/daten";
import { abgeben, aufheben, begegnungsArt, leererStand, mischen, mitStufe, zaehlen } from "@/lib/bestiarium/stand";
import { begehbar, DORFLEUTE, gebietVon, gegenstandPlaetze, KARTEN_DER_REGIONEN, reiseZiele, unterwegs, weg, WEGWEISER, wesenPlaetze } from "@/lib/bestiarium/welt";
import TEXTE from "@/lib/bestiarium/texte/village.json";
import { spielbar } from "@/components/bestiarium/Bestiarium";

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
    for (const d of dinge) expect(weg(dorf, dorf.start, d.p).length).toBeGreaterThan(0);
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
