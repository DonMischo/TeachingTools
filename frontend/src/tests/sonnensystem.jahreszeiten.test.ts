/** Jahreszeiten, Mondkunde und die Aufgaben dazu; außerdem: die Erdachse der 3D-Szene lehnt richtig herum. */
import { describe, expect, it } from "vitest";
import { achsKippung, drehwinkel, heliozentrisch, julianischerTag } from "@/lib/sonnensystem/bahnen";
import { KOERPER_NACH_ID } from "@/lib/sonnensystem/daten";
import { sternzeit } from "@/lib/sonnensystem/himmel";
import {
  MONATSANFAENGE, NEIGUNG_ERDE, WENDEPUNKTE, befund, datumsText, deklination, flaechenfaktor, jahreszeit, mittag, neuePost, passt, sonnenabstand,
  sonnenstand, tagAusDatum, tagesenergie, tageslaenge,
} from "@/lib/sonnensystem/jahreszeiten";
import { MONDZIELE, aufDerScheibe, beschienen, blickwinkel, sprung, zimmerPhase, G_ERDE, G_MOND } from "@/lib/sonnensystem/mondkunde";
import {
  FINSTERNIS_AUFGABEN, FINSTERNIS_FRAGEN, HIMMELSAUFGABEN, JAHRES_AUFGABEN, JAHRES_FRAGEN, MOND_AUFGABEN, MOND_FRAGEN,
} from "@/lib/sonnensystem/himmelsaufgaben";
import { ORTE, phase } from "@/lib/sonnensystem/himmel";
import { REGIE_START } from "@/lib/sonnensystem/finsternis";

const JUNI = tagAusDatum(21, 6), DEZEMBER = tagAusDatum(21, 12), MAERZ = tagAusDatum(20, 3);
const ERFURT = 50.98;

describe("Erdachse in der 3D-Szene", () => {
  it("kippt die Nordhalbkugel im Juni zur Sonne und im Dezember von ihr weg", () => {
    const erde = KOERPER_NACH_ID.erde, w = (achsKippung(erde) * Math.PI) / 180;
    const deklinationAus = (iso: string) => {
      // Szene = (x, z, −y); die Achse (0, 1, 0) wird um x gekippt
      const p = heliozentrisch(erde.bahn!, julianischerTag(new Date(iso)));
      const pol = [0, Math.cos(w), Math.sin(w)], zurSonne = [-p[0], -p[2], p[1]];
      return (Math.asin((pol[1] * zurSonne[1] + pol[2] * zurSonne[2]) / Math.hypot(...zurSonne)) * 180) / Math.PI;
    };
    expect(deklinationAus("2026-06-21T08:00Z")).toBeCloseTo(23.4, 0);
    expect(deklinationAus("2026-12-21T20:00Z")).toBeCloseTo(-23.4, 0);
    expect(deklinationAus("2026-03-20T14:00Z")).toBeCloseTo(0, 0);
  });

  it("dreht die Erde nach der Sternzeit", () => {
    const jd = julianischerTag(new Date("2026-06-21T12:00Z"));
    expect((((drehwinkel(KOERPER_NACH_ID.erde, jd) * 180) / Math.PI) % 360 + 360) % 360).toBeCloseTo(sternzeit(jd), 5);
  });
});

describe("Jahreszeiten", () => {
  it("rechnet Tageslänge und Mittagshöhe für Erfurt", () => {
    const s = deklination(JUNI, NEIGUNG_ERDE), w = deklination(DEZEMBER, NEIGUNG_ERDE);
    expect(s).toBeCloseTo(23.44, 1);
    expect(tageslaenge(ERFURT, s)).toBeCloseTo(16.2, 0);
    expect(tageslaenge(ERFURT, w)).toBeCloseTo(7.8, 0);
    expect(mittag(ERFURT, s).hoehe).toBeCloseTo(62.5, 0);
    expect(mittag(ERFURT, w).hoehe).toBeCloseTo(15.6, 0);
  });

  it("gibt zur Tagundnachtgleiche überall zwölf Stunden, ohne Neigung immer", () => {
    for (const breite of [-60, -20, 0, 35, 65]) {
      expect(tageslaenge(breite, deklination(MAERZ, NEIGUNG_ERDE))).toBeCloseTo(12, 0);
      expect(tageslaenge(breite, deklination(JUNI, 0))).toBeCloseTo(12, 5);
    }
  });

  it("kennt Mitternachtssonne, Polarnacht und beide Pole", () => {
    const s = deklination(JUNI, NEIGUNG_ERDE);
    expect(tageslaenge(69.65, s)).toBe(24);
    expect(tageslaenge(-69.65, s)).toBe(0);
    expect(tageslaenge(-89.99, s)).toBe(0);
    expect(tagesenergie(-80, JUNI, NEIGUNG_ERDE)).toBeCloseTo(0);
  });

  it("zeigt: der Abstand macht 7 %, die Achse in Erfurt mehr als das Fünffache", () => {
    const fern = sonnenabstand(tagAusDatum(6, 7)), nah = sonnenabstand(tagAusDatum(3, 1));
    expect(nah / 1e6).toBeCloseTo(147.1, 0);
    expect(fern / 1e6).toBeCloseTo(152.1, 0);
    expect((fern / nah) ** 2).toBeCloseTo(1.07, 2);
    const juni = tagesenergie(ERFURT, JUNI, NEIGUNG_ERDE), dez = tagesenergie(ERFURT, DEZEMBER, NEIGUNG_ERDE);
    expect(juni).toBeCloseTo(11.5, 0);
    expect(juni / dez).toBeGreaterThan(5);
    expect(tagesenergie(ERFURT, JUNI, 0) / tagesenergie(ERFURT, DEZEMBER, 0)).toBeCloseTo(0.936, 1);
  });

  it("führt die Sonne über Osten, Süden, Westen — in Kapstadt über Norden", () => {
    expect(sonnenstand(ERFURT, 0, 6).azimut).toBeCloseTo(90, 0);
    expect(sonnenstand(ERFURT, 0, 12).azimut).toBeCloseTo(180, 0);
    expect(sonnenstand(ERFURT, 0, 18).azimut).toBeCloseTo(270, 0);
    expect(Math.cos((sonnenstand(-33.9, 0, 12).azimut * Math.PI) / 180)).toBeCloseTo(1);
    expect(sonnenstand(ERFURT, 10, 12).hoehe).toBeCloseTo(mittag(ERFURT, 10).hoehe, 5);
  });

  it("verteilt flaches Licht auf mehr Boden", () => {
    expect(flaechenfaktor(90)).toBeCloseTo(1);
    expect(flaechenfaktor(30)).toBeCloseTo(2);
    expect(flaechenfaktor(-1)).toBe(Infinity);
  });

  it("nennt Datum und Jahreszeit auf beiden Halbkugeln", () => {
    expect(datumsText(1)).toBe("1. Januar");
    expect(datumsText(365)).toBe("31. Dezember");
    expect(MONATSANFAENGE[11].tag).toBe(335);
    expect(WENDEPUNKTE.map(w => jahreszeit(w.tag + 5, 50))).toEqual(["Frühling", "Sommer", "Herbst", "Winter"]);
    expect(jahreszeit(tagAusDatum(5, 1), 50)).toBe("Winter");
    expect(jahreszeit(tagAusDatum(5, 1), -30)).toBe("Sommer");
  });
});

describe("Wo bin ich?", () => {
  it("nimmt die richtige Antwort an, eine 15° falsche nicht", () => {
    let s = 7;
    const zufall = () => ((s = (s * 16_807) % 2_147_483_647) / 2_147_483_647);
    for (let i = 0; i < 60; i++) {
      const p = neuePost(zufall, i % 2 ? 1 : 2);
      expect(passt(p, p.breite, p.tag)).toBe(true);
      expect(passt({ ...p, stufe: 1 }, p.breite + 15, p.tag)).toBe(false);
      expect(befund(p.breite, p.tag).richtung).not.toBe("senkrecht");
    }
  });
});

describe("Mondkunde", () => {
  it("setzt Tycho nach unten und das Meer der Gefahren nach rechts oben", () => {
    const z = (id: string) => MONDZIELE.find(m => m.id === id)!;
    expect(aufDerScheibe(z("tycho").breite, z("tycho").laenge).y).toBeLessThan(-0.6);
    const k = aufDerScheibe(z("krisen").breite, z("krisen").laenge);
    expect(k.x).toBeGreaterThan(0.7);
    expect(k.y).toBeGreaterThan(0.2);
  });

  it("beleuchtet beim zunehmenden Mond die rechte, beim abnehmenden die linke Seite", () => {
    expect([beschienen(60, 90), beschienen(-60, 90)]).toEqual([true, false]);
    expect([beschienen(60, 270), beschienen(-60, 270)]).toEqual([false, true]);
    expect(beschienen(0, 180)).toBe(true);
    expect(beschienen(0, 0)).toBe(false);
  });

  it("lässt auf dem Mond sechsmal so hoch springen", () => {
    expect(sprung(0.4, G_ERDE)).toEqual({ hoehe: 0.4, dauer: expect.closeTo(0.571, 2) });
    expect(sprung(0.4, G_MOND).hoehe).toBeCloseTo(2.42, 1);
    expect(sprung(0.4, G_MOND).dauer).toBeCloseTo(3.46, 1);
  });

  it("macht aus dem Drehen im Zimmer die richtige Phase", () => {
    // Handy senkrecht (beta 90): die Rückseite schaut nach Norden (y), alpha dreht nach links
    expect(blickwinkel(0, 90, 0)).toBeCloseTo(90);
    expect(blickwinkel(30, 90, 0)).toBeCloseTo(120);
    // zur Lampe: Neumond; eine Vierteldrehung nach links: zunehmender Halbmond; Rücken zur Lampe: Vollmond
    expect([0, 90, 180, 270].map(d => phase(zimmerPhase(blickwinkel(40 + d, 90, 0), blickwinkel(40, 90, 0))).id))
      .toEqual(["neu", "viertel-1", "voll", "viertel-3"]);
  });
});

describe("Aufgaben", () => {
  it("haben eindeutige Ids, und jede Frage vier verschiedene Antworten", () => {
    expect(new Set(HIMMELSAUFGABEN.map(a => a.id)).size).toBe(HIMMELSAUFGABEN.length);
    for (const f of [...MOND_FRAGEN, ...FINSTERNIS_FRAGEN, ...JAHRES_FRAGEN]) expect(new Set(f.antworten).size, f.id).toBe(4);
  });

  it("sind am Start ungelöst und alle lösbar", () => {
    const loesbar = <Z,>(liste: { id: string; pruefe: (z: Z) => boolean }[], start: Z, wege: Z[]) => {
      for (const a of liste) {
        expect(a.pruefe(start), `${a.id} am Start`).toBe(false);
        expect(wege.some(a.pruefe), `${a.id} lösbar`).toBe(true);
      }
    };
    loesbar(MOND_AUFGABEN, { winkel: 60 }, [0, 90, 180, 315].map(winkel => ({ winkel })));
    loesbar(FINSTERNIS_AUFGABEN, REGIE_START, [
      { mond: 0, knoten: 90, neigung: 5.1, fern: 0.3 }, { mond: 0, knoten: 0, neigung: 5.1, fern: 0 },
      { mond: 0, knoten: 0, neigung: 5.1, fern: 1 }, { mond: 180, knoten: 0, neigung: 5.1, fern: 0.3 },
      { mond: 180, knoten: 8, neigung: 5.1, fern: 0.3 }, { mond: 60, knoten: 90, neigung: 0, fern: 0.3 },
    ]);
    const o = (id: string) => ORTE.find(x => x.id === id)!;
    loesbar(JAHRES_AUFGABEN, { tag: tagAusDatum(1, 5), neigung: NEIGUNG_ERDE, ort: o("erfurt") }, [
      { tag: JUNI, neigung: NEIGUNG_ERDE, ort: o("tromso") }, { tag: MAERZ, neigung: NEIGUNG_ERDE, ort: o("erfurt") },
      { tag: DEZEMBER, neigung: NEIGUNG_ERDE, ort: o("kapstadt") }, { tag: JUNI, neigung: 0, ort: o("erfurt") },
      { tag: JUNI, neigung: 51, ort: o("erfurt") },
    ]);
  });
});
