import { describe, expect, it } from "vitest";
import {
  anteil, beenden, chancenNachRuhe, flaeche, fortsetzen, pausieren, plane, restMs, schritt, starten, verlaengern, waehleTier, wuerfleStufe,
  zusammenfassen, type Plan, type Zustand,
} from "@/lib/ruhesafari/logik";
import { standard } from "@/lib/ruhesafari/einstellungen";
import { SAVANNE } from "@/lib/ruhesafari/szenen/savanne";
import { FANTASIE } from "@/lib/ruhesafari/szenen/fantasie";
import type { Einstellungen } from "@/lib/ruhesafari/typen";

const LEISE = 30;
const LAUT = 80;
const TAKT = 250;

/** Falsche Uhr: läuft in Schritten von TAKT ms und füttert einen festen Pegel. */
function laufe(z: Zustand, plan: Plan, bisMs: number, pegel: number, zufall = () => 0): Zustand {
  let n = z;
  const start = n.letzteZeit ?? 0;
  for (let t = start + TAKT; t <= bisMs; t += TAKT) n = schritt(n, { jetzt: t, pegel }, plan, SAVANNE, zufall);
  return n;
}

function aufbau(mehr: Partial<Einstellungen> = {}, zufall = () => 0) {
  const plan = plane({ ...standard(), minuten: null, ...mehr });
  return { plan, z: starten(plan, 0, zufall) };
}

describe("Ruhe-Safari: lange Ruhe lockt Seltenes", () => {
  const c = { ungewoehnlich: 0.25, selten: 0.08, episch: 0.02 };
  it("am Anfang wie eingestellt, nach 10 min doppelt, nach 20 min dreifach, dann nicht mehr", () => {
    expect(chancenNachRuhe(c, 0)).toEqual(c);
    expect(chancenNachRuhe(c, 10 * 60_000).episch).toBeCloseTo(0.04, 9);
    expect(chancenNachRuhe({ ungewoehnlich: 0.1, selten: 0.05, episch: 0.01 }, 20 * 60_000).selten).toBeCloseTo(0.15, 9);
    // Standardwerte stoßen dreifach an die Obergrenze: Häufiges bleibt bei 10 %
    const s3 = chancenNachRuhe(c, 20 * 60_000);
    expect(s3.ungewoehnlich + s3.selten + s3.episch).toBeCloseTo(0.9, 9);
    expect(chancenNachRuhe(c, 60 * 60_000)).toEqual(chancenNachRuhe(c, 20 * 60_000));
    expect(chancenNachRuhe(c, 5 * 60_000).ungewoehnlich).toBeGreaterThan(c.ungewoehnlich);
  });
  it("Häufiges bleibt möglich, das Verhältnis der Stufen bleibt", () => {
    const hoch = { ungewoehnlich: 0.6, selten: 0.3, episch: 0.1 };
    const r = chancenNachRuhe(hoch, 30 * 60_000);
    expect(r.ungewoehnlich + r.selten + r.episch).toBeCloseTo(0.9, 9);
    expect(r.selten / r.episch).toBeCloseTo(3, 9);
  });
  it("nach »zu laut« beginnt die Serie neu, also auch der Bonus", () => {
    const { plan, z } = aufbau();
    const ruhig = laufe(z, plan, 120_000, LEISE);
    expect(ruhig.serieMs).toBeGreaterThan(100_000);
    expect(laufe(ruhig, plan, 140_000, LAUT).serieMs).toBe(0);
  });
});

describe("Ruhe-Safari: Platz in der Szene", () => {
  it("Tiere stehen nie übereinander; ist der Lebensraum voll, kommt ein anderes Tier", () => {
    // fester Zufall (zehn Saaten): ohne Ausweichen landeten alle Wiesentiere auf demselben Fleck
    let summe = 0;
    for (let s0 = 1; s0 <= 10; s0++) {
      let saat = s0;
      const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
      const plan = plane({ ...standard(), minuten: null, tierAbstandS: 10, ersteTierMinS: 1, ersteTierMaxS: 1 });
      let z = starten(plan, 0, zufall);
      for (let t = TAKT; t <= 400_000; t += TAKT) z = schritt(z, { jetzt: t, pegel: LEISE }, plan, FANTASIE, zufall);
      summe += z.tiere.length;
      const k = z.tiere.map(s => flaeche(FANTASIE.tiere.find(t => t.id === s.tierId)!, s.x, s.y));
      let paare = 0;
      for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) {
        const a = k[i], b = k[j];
        if (Math.min(a.r, b.r) > Math.max(a.l, b.l) && Math.min(a.u, b.u) > Math.max(a.o, b.o)) paare++;
      }
      expect(paare, `Saat ${s0}`).toBe(0);
      expect(z.tiere.length, `Saat ${s0}`).toBeGreaterThanOrEqual(FANTASIE.tiere.length - 6);
    }
    // im Mittel finden fast alle Platz; wer keinen findet (Wiese voll), kommt erst gar nicht
    expect(summe / 10).toBeGreaterThanOrEqual(FANTASIE.tiere.length - 3.5);
  });
});

describe("Ruhe-Safari: erstes Tier und Takt", () => {
  it("das erste Tier kommt nach 10 s Ruhe, wenn der Zufall klein ist", () => {
    const { plan, z } = aufbau();
    expect(laufe(z, plan, 9_750, LEISE).tiere).toHaveLength(0);
    expect(laufe(z, plan, 10_000, LEISE).tiere).toHaveLength(1);
  });

  it("das erste Tier kommt spätestens nach 20 s", () => {
    const fast1 = () => 0.999;
    const { plan, z } = aufbau({}, fast1);
    expect(laufe(z, plan, 19_500, LEISE, fast1).tiere).toHaveLength(0);
    expect(laufe(z, plan, 20_000, LEISE, fast1).tiere).toHaveLength(1);
  });

  it("danach kommt etwa alle 5 Minuten Ruhe ein weiteres Tier", () => {
    const { plan, z } = aufbau();
    expect(laufe(z, plan, 10_000 + 299_750, LEISE).tiere).toHaveLength(1);
    expect(laufe(z, plan, 10_000 + 300_000, LEISE).tiere).toHaveLength(2);
  });

  it("der Takt ist einstellbar", () => {
    const { plan, z } = aufbau({ tierAbstandS: 60 });
    expect(laufe(z, plan, 10_000 + 60_000, LEISE).tiere).toHaveLength(2);
  });

  it("kein Tier kommt doppelt, und noch nie gesehene haben Vorrang", () => {
    const { plan, z } = aufbau({ tierAbstandS: 10 });
    const n = laufe(z, plan, 10_000 + 10_000 * 4, LEISE);
    const ids = n.tiere.map(t => t.tierId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("die gewürfelte Stufe bestimmt die Seltenheit", () => {
    const { z } = aufbau();
    const chancen = { ungewoehnlich: 0.3, selten: 0.1, episch: 0.05 };
    expect(wuerfleStufe(chancen, 0.01)).toBe("episch");
    expect(wuerfleStufe(chancen, 0.1)).toBe("selten");
    expect(wuerfleStufe(chancen, 0.3)).toBe("ungewoehnlich");
    expect(wuerfleStufe(chancen, 0.5)).toBe("haeufig");
    expect(waehleTier(SAVANNE, z, chancen, () => 0.01)?.seltenheit).toBe("episch");
    expect(waehleTier(SAVANNE, z, chancen, () => 0.5)?.seltenheit).toBe("haeufig");
  });

  it("ist die Stufe schon ganz in der Szene, kommt die nächst häufigere", () => {
    const { z } = aufbau();
    const episch = SAVANNE.tiere.find(t => t.seltenheit === "episch")!;
    const mitEpisch = { ...z, tiere: [{ nr: 1, tierId: episch.id, x: 0.5, y: 0.9, gespiegelt: false, seit: 0 }] };
    expect(waehleTier(SAVANNE, mitEpisch, { ungewoehnlich: 0, selten: 0, episch: 1 }, () => 0)?.seltenheit).toBe("selten");
  });
});

describe("Ruhe-Safari: zu laut, Karenz und Erholung", () => {
  it("ein Ausschlag kürzer als die Karenz ändert nichts", () => {
    const { plan, z } = aufbau();
    const n = laufe(laufe(z, plan, 5_000, LEISE), plan, 7_750, LAUT);
    expect(n.lage).toBe("ruhig");
  });

  it("ab 3 s über der Grenze trübt sich die Szene", () => {
    const { plan, z } = aufbau();
    const n = laufe(laufe(z, plan, 5_000, LEISE), plan, 8_000, LAUT);
    expect(n.lage).toBe("zuLaut");
    expect(n.truebSeit).toBe(8_000);
  });

  it("die Karenz ist einstellbar", () => {
    const { plan, z } = aufbau({ karenzS: 1 });
    expect(laufe(laufe(z, plan, 5_000, LEISE), plan, 6_000, LAUT).lage).toBe("zuLaut");
  });

  it("nach »zu laut« braucht es 15 s Ruhe, bis es wieder klar ist", () => {
    const { plan, z } = aufbau();
    const laut = laufe(laufe(z, plan, 5_000, LEISE), plan, 10_000, LAUT);
    const fast = laufe(laut, plan, 10_000 + 14_750, LEISE);
    expect(fast.lage).toBe("erholung");
    const klar = laufe(laut, plan, 10_000 + 15_250, LEISE);
    expect(klar.lage).toBe("ruhig");
    expect(klar.truebSeit).toBeNull();
  });

  it("wird es in der Erholung wieder lange laut, geht es zurück zu »zu laut«", () => {
    const { plan, z } = aufbau();
    const laut = laufe(laufe(z, plan, 5_000, LEISE), plan, 10_000, LAUT);
    const erholt = laufe(laut, plan, 15_000, LEISE);
    expect(laufe(erholt, plan, 18_000, LAUT).lage).toBe("zuLaut");
  });

  it("»Tiere laufen weg« leert die Szene, »Szene pausiert« lässt sie stehen", () => {
    const weg = aufbau({ zuLaut: "weglaufen" });
    const mitTier = laufe(weg.z, weg.plan, 12_000, LEISE);
    expect(mitTier.tiere).toHaveLength(1);
    const geflohen = laufe(mitTier, weg.plan, 15_000, LAUT);
    expect(geflohen.tiere).toHaveLength(0);
    expect(geflohen.geflohen).toHaveLength(1);

    const pause = aufbau({ zuLaut: "pause" });
    const bleibt = laufe(laufe(pause.z, pause.plan, 12_000, LEISE), pause.plan, 15_000, LAUT);
    expect(bleibt.tiere).toHaveLength(1);
  });

  it("während es zu laut ist, kommen keine Tiere", () => {
    const { plan, z } = aufbau();
    const n = laufe(laufe(z, plan, 2_000, LEISE), plan, 60_000, LAUT);
    expect(n.tiere).toHaveLength(0);
  });

  it("die Empfindlichkeit verschiebt den Pegel", () => {
    const { plan, z } = aufbau({ empfindlichkeit: 20 });
    // 40 + 20 = 60 liegt über der Grenze für Einzelarbeit (55)
    expect(laufe(z, plan, 4_000, 40).lage).toBe("zuLaut");
  });
});

describe("Ruhe-Safari: Nachsicht", () => {
  const nachsicht = { an: true, anzahl: 2, fensterMin: 5 };
  const ausschlag = (z: Zustand, plan: Plan, ab: number) =>
    laufe(laufe(z, plan, ab + 3_000, LAUT), plan, ab + 8_000, LEISE);

  it("ist aus, wenn nichts eingestellt ist", () => {
    const { plan, z } = aufbau();
    expect(ausschlag(z, plan, 0).lage).not.toBe("ruhig");
  });

  it("verzeiht zwei Ausrutscher je 5 Minuten, der dritte trübt die Szene", () => {
    const { plan, z } = aufbau({ nachsicht });
    const eins = ausschlag(z, plan, 0);
    expect(eins.lage).toBe("ruhig");
    expect(eins.ausrutscher).toHaveLength(1);
    const zwei = ausschlag(eins, plan, 8_000);
    expect(zwei.lage).toBe("ruhig");
    const drei = laufe(zwei, plan, 16_000 + 3_000, LAUT);
    expect(drei.lage).toBe("zuLaut");
  });

  it("nach Ablauf des Fensters wird wieder verziehen", () => {
    const { plan, z } = aufbau({ nachsicht });
    const zwei = ausschlag(ausschlag(z, plan, 0), plan, 8_000);
    const spaeter = laufe(zwei, plan, 6 * 60_000, LEISE);
    expect(ausschlag(spaeter, plan, 6 * 60_000).lage).toBe("ruhig");
  });
});

describe("Ruhe-Safari: Zeit, Phasen, Pause", () => {
  it("endet nach der eingestellten Dauer", () => {
    const plan = plane({ ...standard(), minuten: 5 });
    const z = starten(plan, 0, () => 0);
    expect(laufe(z, plan, 299_750, LEISE).lage).toBe("ruhig");
    expect(laufe(z, plan, 300_000, LEISE).lage).toBe("fertig");
  });

  it("ohne Zeitlimit endet es nie von selbst", () => {
    const { plan, z } = aufbau();
    const n = laufe(z, plan, 3 * 3_600_000, LEISE);
    expect(n.lage).toBe("ruhig");
    expect(restMs(n, plan)).toBeNull();
  });

  it("Phasen laufen nacheinander mit eigenem Ziel", () => {
    // feste Grenzen (ohne Abzug des Grundrauschens), damit die Pegel unten eindeutig sind
    const plan = plane({
      ...standard(), phasenAn: true, rauschfilter: { band: "sprache", grundrauschen: false, browser: false },
      phasen: [{ name: "Still", minuten: 1, ziel: "stumm" }, { name: "Partner", minuten: 1, ziel: "partner" }],
    });
    expect(plan.phasen.map(p => p.grenze)).toEqual([45, 65]);
    const z = starten(plan, 0, () => 0);
    // 60 ist für »Stumm« zu laut …
    const still = laufe(z, plan, 30_000, 60);
    expect(still.lage).toBe("zuLaut");
    // … in der Partnerphase aber in Ordnung
    const partner = laufe(laufe(z, plan, 60_000, LEISE), plan, 100_000, 60);
    expect(partner.phase).toBe(1);
    expect(partner.lage).toBe("ruhig");
    expect(laufe(partner, plan, 120_000, 60).lage).toBe("fertig");
  });

  it("in der Pause steht die Zeit, danach geht es ohne Sprung weiter", () => {
    const plan = plane({ ...standard(), minuten: 5 });
    const z = laufe(starten(plan, 0, () => 0), plan, 60_000, LEISE);
    const p = laufe(pausieren(z), plan, 600_000, LAUT);
    expect(p.phaseMs).toBe(60_000);
    expect(p.lage).toBe("ruhig");
    const weiter = laufe(fortsetzen(p, 600_000), plan, 660_000, LEISE);
    expect(weiter.phaseMs).toBe(120_000);
  });

  it("+5 min verlängert, −1 min kürzt, aber nicht unter die gelaufene Zeit", () => {
    const plan = plane({ ...standard(), minuten: 5 });
    const z = laufe(starten(plan, 0, () => 0), plan, 240_000, LEISE);
    expect(restMs(z, plan)).toBe(60_000);
    const mehr = verlaengern(z, plan, 300_000);
    expect(restMs(mehr, plan)).toBe(360_000);
    const weniger = verlaengern(verlaengern(z, plan, -60_000), plan, -60_000);
    expect(restMs(weniger, plan)).toBe(0);
    expect(anteil(mehr, plan)).toBeCloseTo(240 / 600);
  });

  it("»Zeit im Ruhebereich« zählt laute Zeit nicht mit", () => {
    const plan = plane({ ...standard(), minuten: 5, zeitModus: "ruhe" });
    const z = laufe(laufe(starten(plan, 0, () => 0), plan, 60_000, LEISE), plan, 120_000, LAUT);
    expect(z.phaseMs).toBe(60_000);
    const uhr = plane({ ...standard(), minuten: 5, zeitModus: "uhr" });
    const u = laufe(laufe(starten(uhr, 0, () => 0), uhr, 60_000, LEISE), uhr, 120_000, LAUT);
    expect(u.phaseMs).toBe(120_000);
  });

  it("geplanter Start wartet, bis die Zeit da ist", () => {
    const plan = plane({ ...standard(), minuten: 5 });
    const z = starten(plan, 0, () => 0, 120_000);
    expect(laufe(z, plan, 119_750, LEISE).lage).toBe("idle");
    const los = laufe(z, plan, 120_000, LEISE);
    expect(los.lage).toBe("ruhig");
    expect(los.phaseMs).toBe(0);
  });

  it("beenden führt zum Abschluss mit Zusammenfassung", () => {
    const { plan, z } = aufbau({ tierAbstandS: 60 });
    const n = laufe(laufe(z, plan, 130_000, LEISE), plan, 140_000, LAUT);
    const f = beenden(n);
    expect(f.lage).toBe("fertig");
    const s = zusammenfassen(f, SAVANNE);
    expect(s.ruheMinuten).toBe(2);
    expect(s.laengsteSerieMinuten).toBe(2);
    expect(s.tiere.length).toBe(3);
    expect(s.sichtungen).toBe(3);
  });
});
