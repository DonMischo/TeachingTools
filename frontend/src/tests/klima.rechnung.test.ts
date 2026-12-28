import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import * as d from "@/lib/klima/diagramm";
import * as eis from "@/lib/klima/eisplanet";
import * as h from "@/lib/klima/haushalt";
import * as kippen from "@/lib/klima/kippen";
import * as k from "@/lib/klima/kontinent";
import * as r from "@/lib/klima/raten";
import * as ra from "@/lib/klima/raster";
import { STATIONEN, station } from "@/lib/klima/stationen";
import * as st from "@/lib/klima/strahlen";
import * as w from "@/lib/klima/wache";
import * as z from "@/lib/klima/zukunft";

describe("Strahlungshaushalt", () => {
  it("trifft den heutigen Haushalt der Erde", () => {
    const t = h.gleichgewicht(h.HEUTE), f = h.fluesse(h.HEUTE, t);
    expect(h.albedo(h.HEUTE)).toBeCloseTo(0.294, 2);
    expect(t).toBeGreaterThan(14.5); expect(t).toBeLessThan(16);
    expect([f.zurueckLuft, f.zurueckBoden, f.luftNimmt, f.bodenNimmt].map(Math.round)).toEqual([75, 25, 80, 160]);
    expect(f.insAll).toBeCloseTo(240, 0);
    // Boden: rein = raus
    expect(f.bodenNimmt + f.gegen - f.bodenStrahlt - f.verdunstung - f.luftWarm).toBeCloseTo(0, 6);
  });
  it("kommt ohne Treibhausgase auf −18 °C", () => expect(h.gleichgewicht({ ...h.HEUTE, gase: 0 })).toBeCloseTo(-18, 0));
  it("pendelt sich ein und hält die Anteile auf 100 %", () => {
    expect(h.schritt({ ...h.HEUTE, gase: 34 }, 15, 200)).toBeCloseTo(h.gleichgewicht({ ...h.HEUTE, gase: 34 }), 1);
    for (const v of [0, 40, 100]) expect(Object.values(h.stelleAnteil(h.HEUTE_FLAECHEN, "eis", v)).reduce((a, b) => a + b)).toBeCloseTo(100, 6);
    const nurEis = h.stelleAnteil(h.HEUTE_FLAECHEN, "eis", 100);
    expect(h.stelleAnteil(nurEis, "eis", 50).meer).toBeCloseTo(10, 6);
  });
  it("jeder Auftrag ist lösbar und am Anfang offen", () => {
    const loesung: Record<string, Partial<h.Regler>> = { ohne: { gase: 0 }, plus: { gase: 33 }, ausgleich: { flaechen: h.stelleAnteil(h.HEUTE_FLAECHEN, "eis", 23) }, wald: { flaechen: h.stelleAnteil(h.HEUTE_FLAECHEN, "eis", 4) }, jung: { gase: 45 } };
    for (const a of h.AUFTRAEGE) {
      const start = { ...h.HEUTE, ...a.start }, ziel = { ...start, ...loesung[a.id] };
      expect(a.erfuellt(start, h.gleichgewicht(h.HEUTE)), a.id).toBe(false);
      expect(a.erfuellt(ziel, h.gleichgewicht(ziel)), a.id).toBe(true);
    }
  });
});

describe("Eisplanet", () => {
  const heute = eis.ruhe(eis.WARM, eis.START_STEUER);
  it("hat heute Polkappen und ist rund 13 °C warm", () => {
    expect(eis.mittel(heute)).toBeGreaterThan(12); expect(eis.mittel(heute)).toBeLessThan(15);
    expect(eis.zustand(heute)).toBe("polkappen");
    expect(heute[0]).toBeCloseTo(heute[eis.GUERTEL - 1], 6);
  });
  it("wird bei doppeltem CO₂ 2,5 bis 4 °C wärmer", () => {
    const plus = eis.mittel(eis.ruhe(heute, { sonne: 100, co2: 560 })) - eis.mittel(heute);
    expect(plus).toBeGreaterThan(2.5); expect(plus).toBeLessThan(4);
  });
  it("friert bei schwächerer Sonne zu und taut bei derselben Sonne nicht wieder auf", () => {
    const zu = eis.ruhe(heute, { sonne: 92, co2: 280 });
    expect(eis.zustand(zu)).toBe("schneeball");
    expect(eis.zustand(eis.ruhe(zu, eis.START_STEUER))).toBe("schneeball");
    expect(eis.zustand(eis.ruhe(zu, { sonne: 94, co2: 130000 }))).not.toBe("schneeball");
  });
  it("die Schleife hat zwei Äste", () => {
    const s = eis.schleife([90, 100, 130], "sonne", eis.START_STEUER);
    expect(s[1].hin - s[1].zurueck).toBeGreaterThan(40);
    expect(s[0].hin).toBeCloseTo(s[0].zurueck, 0); expect(s[2].hin).toBeCloseTo(s[2].zurueck, 0);
  });
});

describe("CO₂ von 1750 bis 2200", () => {
  it("folgt der Messung und trifft die Erwärmung", () => {
    const v = z.verlauf({ bis: 2050, ziel: 0 });
    for (const [j, c] of z.CO2_MESSUNG) expect(z.bei(v, j).co2).toBeCloseTo(c, 5);
    for (const [j, t] of z.T_MESSUNG) expect(Math.abs(z.bei(v, j).temperatur - t), String(j)).toBeLessThan(0.2);
  });
  it("gleicher Ausstoß heißt steigendes CO₂, Null heißt stehende Temperatur", () => {
    const gleich = z.verlauf({ bis: 2030, ziel: 100 }), nul = z.verlauf({ bis: 2050, ziel: 0 });
    expect(z.bei(gleich, 2100).co2).toBeGreaterThan(550);
    expect(z.bei(nul, 2150).co2).toBeLessThan(z.bei(nul, 2050).co2);
    expect(Math.abs(z.bei(nul, 2200).temperatur - z.bei(nul, 2050).temperatur)).toBeLessThan(0.25);
  });
  it("jede Frage hat eine Lösung", () => {
    const plaene: z.Plan[] = [{ bis: 2030, ziel: 100 }, { bis: 2050, ziel: 0 }, { bis: 2078, ziel: 0 }];
    z.FRAGEN.forEach((f, i) => expect(f.erfuellt(plaene[i], z.verlauf(plaene[i])), f.id).toBe(true));
  });
});

describe("Strahlen und Luft", () => {
  it("Anteile ergeben eins, reine Luft lässt Wärme durch", () => {
    for (const s of st.STRAHLEN) { const x = st.schicksal(s.id, st.STOFFE.map(a => a.id)); expect(x.durch + x.gestreut + x.aufgenommen).toBeCloseTo(1, 9); }
    expect(st.schicksal("ir15", ["n2"]).durch).toBe(1);
    expect(st.schicksal("ir15", ["n2", "co2"]).durch).toBeLessThan(0.001);
    expect(st.schicksal("blau", ["n2"]).gestreut).toBeGreaterThan(3 * st.schicksal("rot", ["n2"]).gestreut);
    expect(st.schicksal("uvb", ["o3"]).durch).toBeLessThan(0.06);
  });
});

describe("Stationen und Diagramme", () => {
  it("Monatswerte passen zu den angegebenen Jahreswerten", () => {
    for (const s of STATIONEN) {
      expect(s.t, s.name).toHaveLength(12); expect(s.p, s.name).toHaveLength(12);
      expect(Math.abs(d.mittelT(s) - s.jahrT), s.name).toBeLessThan(0.1);
      expect(Math.abs(d.summeP(s) - s.jahrP), s.name).toBeLessThan(5);
    }
  });
  it("liest Halbkugel, Regenzeit und trockene Monate", () => {
    expect(d.halbkugel(station("kapstadt"))).toBe("sued"); expect(d.halbkugel(station("erfurt"))).toBe("nord"); expect(d.halbkugel(station("manaus"))).toBe("aequator");
    expect(d.regenzeit(station("athen"))).toBe("winter"); expect(d.regenzeit(station("mumbai"))).toBe("sommer"); expect(d.regenzeit(station("assuan"))).toBe("kaum");
    expect(d.aride(station("athen"))).toEqual([3, 4, 5, 6, 7, 8, 9]); expect(d.aride(station("erfurt"))).toEqual([]);
  });
  it("staucht über 100 mm und rechnet zurück", () => {
    expect(d.hoeheP(60)).toBe(30); expect(d.hoeheP(300)).toBe(60);
    for (const mm of [0, 40, 100, 250, 768]) expect(d.mmZu(d.hoeheP(mm))).toBeCloseTo(mm, 6);
  });
});

describe("Kontinent", () => {
  it("jede Suche ist lösbar, aber nicht überall", () => {
    for (const s of k.SUCHEN) {
      let ja = 0, land = 0;
      for (let b = -54; b < 76; b += 2) for (let km = 0; km < k.KM; km += 60) {
        const p = { breite: b, km }, l = k.lage(p), g = s.gebirge ?? "keins";
        if (l) { land++; if (s.passt(k.werteBei(p, g)!, p, l, g)) ja++; }
      }
      expect(ja, s.id).toBeGreaterThan(3); expect(ja / land, s.id).toBeLessThan(0.15);
    }
  });
  it("nennt zu jeder Suche einen echten Ort, der dazu passt", () => {
    for (const s of k.SUCHEN) {
      const o = station(s.echt), p = { breite: o.breite, km: 100 };
      // Manaus hat einen trockenen Monat, Mumbai liegt auf 19° Nord, Erfurt hat mehr Regen als die Suche verlangt.
      if (s.id === "wald") { expect(k.vegetation(o, o.breite)).toBe("regenwald"); expect(d.aride(o).length).toBeLessThan(2); continue; }
      if (s.id === "monsun") { expect(o.p[6]).toBeGreaterThan(7 * o.p[0]); continue; }
      if (s.id === "schatten") { expect(o.warum).toContain("Regenschatten"); continue; }
      expect(s.passt(o, p, { west: 10, ost: 3000 } as k.Lage, "keins"), s.id).toBe(true);
    }
  });
  it("zeigt alle Zonen und auf dem Meer nichts", () => {
    const da = new Set<string>();
    for (const g of ["keins", "west", "ost"] as const) for (let b = -54; b < 76; b++) for (let km = 0; km < k.KM; km += 90) { const v = k.werteBei({ breite: b, km }, g); if (v) da.add(k.vegetation(v, b)); }
    expect([...da].sort()).toEqual(Object.keys(k.ZONEN).sort());
    expect(k.werteBei({ breite: 0, km: 10 }, "keins")).toBeNull();
  });
});

describe("Kippen", () => {
  it("verstärkt oder bremst nach den Vorzeichen", () => {
    expect(Object.fromEntries(kippen.KREISLAEUFE.map(x => [x.id, kippen.verstaerkt(x.pfeile)]))).toEqual({ eis: true, dampf: true, strahlung: false, frost: true, meer: true, stein: false });
    for (const x of kippen.KREISLAEUFE) { expect(x.pfeile).toHaveLength(x.groessen.length); expect(kippen.runde(x, 1).at(-1)! > 0).toBe(kippen.verstaerkt(x.pfeile)); }
  });
  it("Schwellen sind geordnet", () => { for (const e of kippen.KIPPELEMENTE) { expect(e.von).toBeLessThanOrEqual(e.ab); expect(e.ab).toBeLessThanOrEqual(e.bis); } });
});

describe("Wo bin ich?", () => {
  let raster: ra.Raster;
  beforeAll(async () => {
    const typ = new Uint8Array(await sharp("public/karten/welt-klima-globus.png").resize(ra.B, ra.H, { kernel: "nearest" }).extractChannel(0).raw().toBuffer());
    raster = { typ, meer: ra.meerAbstand(typ) };
  });
  it("Entfernung zum Meer stimmt ungefähr", () => {
    const km = (id: string) => raster.meer[ra.feld(station(id).breite, station(id).laenge)];
    expect(km("ulanbator")).toBeGreaterThan(1200); expect(km("dublin")).toBeLessThan(80); expect(km("erfurt")).toBeGreaterThan(300); expect(km("erfurt")).toBeLessThan(450);
  });
  it("richtige Antworten grenzen ein und schließen den Ort nie aus", () => {
    for (const s of STATIONEN) {
      const alle = d.summe([...r.maske(raster, s, [])]), rest = r.maske(raster, s, ["halbkugel", "klima", "meer"]);
      expect(rest[ra.feld(s.breite, s.laenge)], s.name).toBe(1);
      expect(d.summe([...rest]) / alle, s.name).toBeLessThan(0.25);
    }
  });
  it("wertet Klima und Nähe", () => {
    const s = station("dublin");
    expect(r.werte(s, s, raster, 3).gesamt).toBe(100);
    const paris = r.werte(s, { breite: 48.8, laenge: 2.3 }, raster, 3);
    expect(paris.klima).toBe("gleich"); expect(paris.gesamt).toBeGreaterThan(85);
    expect(r.werte(s, { breite: 0, laenge: -30 }, raster, 0).klima).toBe("meer");
    expect(r.entfernung({ breite: 0, laenge: 0 }, { breite: 0, laenge: 180 })).toBeCloseTo(Math.PI * 6371, 0);
  });
  it("zieht fünf verschiedene Orte", () => { const o = r.ziehe(w.wuerfel(3)); expect(new Set(o.map(x => x.id)).size).toBe(r.RUNDEN); });
});

describe("Planetenwache", () => {
  const spiele = (f: (s: w.Spiel) => w.Hebel) => Array.from({ length: 20 }, (_, i) => { let s = w.neuesSpiel(w.wuerfel(i + 1)); while (!s.vorbei) s = w.ziehe(s, f(s)); return w.wertung(s); }).sort((a, b) => a - b)[10];
  it("Nichtstun verliert, rechtzeitig Handeln gewinnt", () => {
    expect(spiele(() => 0)).toBeLessThan(55);
    expect(spiele(s => { const m = eis.mittel(s.t); return m < 10 ? 2 : m > 18 ? -2 : 0; })).toBeGreaterThan(70);
  });
  it("Kraft reicht nicht ewig, das Spiel endet nach 24 Runden", () => {
    let s = w.neuesSpiel(w.wuerfel(1));
    for (let i = 0; i < 30; i++) s = w.ziehe(s, 2, true);
    expect(s.runde).toBe(w.RUNDEN); expect(s.kraft).toBe(0); expect(s.russ).toBe(0); expect(s.verlauf).toHaveLength(w.RUNDEN);
  });
});

describe("Planetenwache: Startzahlen", () => {
  it("zieht nur Ereignisfolgen, bei denen Abwarten nicht reicht", () => {
    for (let i = 0; i < 6; i++) {
      const saat = w.neueSaat(w.wuerfel(100 + i));
      expect(w.ohneEingriff(saat), `Saat ${saat}`).toBeLessThan(45);
    }
  });
});
