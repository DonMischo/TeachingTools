/** Die Rechnungen und Bilder zum Blatt »Verdauung«: Weg, Uhr, Säfte, Zotten, Nahaufnahmen. */
import { describe, expect, it } from "vitest";
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";
import { bindungen, lagen, schale } from "@/lib/anatomie/verdauung/bildLabor";
import { TROPFEN } from "@/lib/anatomie/verdauung/bildDarm";
import { bewegt, mitBissen, pfoertnerOffen, phase, standbild, weite } from "@/lib/anatomie/verdauung/bildVerdauung";
import { FRAGEN } from "@/lib/anatomie/verdauung/fragen";
import {
  aufnahme, KETTE, MOLEKUELE, SAEFTE, voll, wirke, zerlegt, ZOTTEN, type SaftId, type StoffId, type Zustand,
} from "@/lib/anatomie/verdauung/stoffe";
import { ENDE, ort, STATIONEN, stelle, uhr } from "@/lib/anatomie/verdauung/weg";

const STOFF_IDS: StoffId[] = ["staerke", "eiweiss", "fett"];
const nacheinander = (stoff: StoffId, saefte: SaftId[], z = voll()) => saefte.reduce<Zustand>((a, s) => wirke(stoff, a, s).zustand, z);

describe("Verdauungslabor", () => {
  it("in der Reihenfolge des Körpers wird jeder Nährstoff ganz zerlegt", () => {
    for (const s of STOFF_IDS) expect(zerlegt(s, nacheinander(s, SAEFTE.map(x => x.id)))).toBe(true);
  });

  it("kein Saft allein schafft es", () => {
    for (const s of STOFF_IDS) for (const { id } of SAEFTE) expect(zerlegt(s, nacheinander(s, [id, id, id, id]))).toBe(false);
  });

  it("Ketten verlieren keine Bausteine, in jeder Folge von Säften", () => {
    for (const s of ["staerke", "eiweiss"] as const) for (const a of SAEFTE) for (const b of SAEFTE) for (const c of SAEFTE) {
      const z = nacheinander(s, [a.id, b.id, c.id]);
      expect(z.stuecke.reduce((n, k) => n + k, 0)).toBe(KETTE);
      expect(z.stuecke.every(k => k >= 1)).toBe(true);
    }
  });

  it("Speichel macht kürzere Stücke, Bauchspeichel Malzzucker, Darmsaft trennt nur Doppelzucker", () => {
    const nach = nacheinander("staerke", ["speichel"]);
    expect(nach.stuecke.length).toBeGreaterThan(1);
    expect(nach.stuecke).toContain(2);
    expect(nacheinander("staerke", ["speichel", "bauchspeichel"]).stuecke).toEqual([2, 2, 2, 2, 2, 2]);
    expect(wirke("staerke", voll(), "darmsaft").geaendert).toBe(false);
    expect(nacheinander("staerke", ["speichel", "darmsaft"]).stuecke.some(k => k > 2)).toBe(true);
  });

  it("Eiweiß: Magensaft macht Stücke, Bauchspeichel kurze Stücke, Darmsaft einzelne nur aus kurzen", () => {
    const magen = nacheinander("eiweiss", ["magensaft"]);
    expect(Math.max(...magen.stuecke)).toBeGreaterThan(3);
    expect(Math.max(...wirke("eiweiss", magen, "bauchspeichel").zustand.stuecke)).toBeLessThanOrEqual(3);
    expect(wirke("eiweiss", voll(), "darmsaft").geaendert).toBe(false);
    expect(Math.max(...nacheinander("eiweiss", ["bauchspeichel"]).stuecke)).toBeLessThanOrEqual(3);
  });

  it("Galle verteilt nur, Lipase kommt am großen Tropfen nicht fertig", () => {
    const galle = wirke("fett", voll(), "galle");
    expect(galle).toMatchObject({ geaendert: true, schnitt: false, zustand: { gespalten: 0 } });
    expect(galle.zustand.tropfen).toBeGreaterThan(1);
    const gross = nacheinander("fett", Array<SaftId>(10).fill("bauchspeichel"));
    expect(gross.gespalten).toBeGreaterThan(0);
    expect(gross.gespalten).toBeLessThan(MOLEKUELE / 2);
    expect(wirke("fett", galle.zustand, "bauchspeichel").zustand.gespalten).toBe(MOLEKUELE);
  });

  it("wenn nichts passiert, steht ein Grund da", () => {
    for (const s of STOFF_IDS) for (const { id } of SAEFTE) {
      const w = wirke(s, voll(), id);
      expect(w.text.length).toBeGreaterThan(20);
      if (!w.geaendert) expect(w.zustand).toEqual(voll());
    }
    expect(wirke("staerke", voll(), "magensaft").geaendert).toBe(false);
    expect(wirke("eiweiss", voll(), "speichel").geaendert).toBe(false);
  });

  it("die Zotten nehmen in derselben Zeit ein Vielfaches auf, im Maß ihrer Oberfläche", () => {
    expect(aufnahme(150, true)).toBeGreaterThan(4 * aufnahme(150, false));
    expect(aufnahme(1500, true) / aufnahme(1500, false)).toBeCloseTo(ZOTTEN.flaecheMit / ZOTTEN.flaecheGlatt, 0);
  });

  it("die Schale zeigt zerschnittene Ketten auseinandergerückt und bleibt im Bild", () => {
    const einzeln = Array<number>(KETTE).fill(1);
    expect(bindungen([KETTE])).toHaveLength(KETTE - 1);
    expect(bindungen(einzeln)).toHaveLength(0);
    for (const [x, y] of lagen(einzeln)) expect(((x - 120) / 100) ** 2 + ((y - 80) / 62) ** 2).toBeLessThan(1);
    for (const s of STOFF_IDS) expect(schale(s, voll(), nacheinander(s, ["galle", "bauchspeichel"]), 0.2).breite).toBe(240);
  });
});

describe("Weg der Nahrung", () => {
  it("sieben Stationen in der richtigen Reihenfolge, die Linie ohne Lücken", () => {
    expect(STATIONEN.map(s => s.id)).toEqual(["mund", "speiseroehre", "magen", "zwoelffingerdarm", "duenndarm", "dickdarm", "enddarm"]);
    STATIONEN.slice(1).forEach((s, i) => expect(Math.hypot(s.linie[0][0] - STATIONEN[i].linie.at(-1)![0], s.linie[0][1] - STATIONEN[i].linie.at(-1)![1])).toBeLessThan(5));
    expect(stelle(ENDE)).toEqual({ nr: 6, anteil: 1 });
    expect(ort(0, 0)).toEqual(STATIONEN[0].linie[0]);
  });

  it("der Bissen liegt in jeder Schicht auf dem Organ der Station", async () => {
    const lagenBild = await ORGAN_SAMMLUNG.lade("verdauung-vorn");
    const organ = [/lingua|pharynx/, /oesophagus/, /gaster/, /duodenum/, /intestinum-tenue|jejunum|ileum/, /intestinum-crassum|colon|caecum/, /rectum/];
    STATIONEN.forEach((s, nr) => {
      const b = lagenBild[s.schicht].bild;
      let treffer = 0;
      for (let k = 0; k <= 40; k++) {
        const [x, y] = ort(nr, k / 40);
        const id = b.ids[Math.round(y) * b.breite + Math.round(x)];
        if (id && organ[nr].test(b.teile[id - 1].teil)) treffer++;
      }
      // Zwischen den Darmschlingen und am Übergang zum Enddarm liegt der Weg kurz daneben.
      expect(treffer, s.id).toBeGreaterThan(nr === 4 || nr === 6 ? 30 : 35);
    });
    const [x, y] = ort(2, 0.5), basis = lagenBild[1].bild, mit = mitBissen(basis, x, y);
    expect(mit.farben).not.toEqual(basis.farben);
    expect(mit.ids).toBe(basis.ids);
  });

  it("die Uhr zählt die mittleren Verweildauern zusammen", () => {
    expect(uhr(0)).toBe(0);
    expect(uhr(300)).toBeCloseTo(3);
    expect(uhr(500)).toBeCloseTo(7.5);
    expect(uhr(600)).toBeCloseTo(31.5);
    expect(uhr(ENDE)).toBeCloseTo(31.5);
  });

  const bilder = STATIONEN.map(s => standbild(s.id, 0));
  const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));

  it("Nahaufnahmen haben nur bekannte Teile und zeigen die Knöpfe darunter", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    bilder.forEach((b, i) => {
      expect([b.breite, b.hoehe]).toEqual([240, 190]);
      expect([...namen(b)].filter(n => !bekannt.has(n))).toEqual([]);
      for (const id of STATIONEN[i].teile) expect(namen(b), `${STATIONEN[i].id}: ${id}`).toContain(id);
    });
    expect(namen(standbild("duenndarm", 0, false))).not.toContain("villus-intestinalis");
  });

  it("Bewegtes ändert keine Nummern und ist rasch gezeichnet", () => {
    STATIONEN.forEach((s, i) => {
      const t0 = performance.now();
      for (let t = 0; t < 10; t++) expect(bewegt(bilder[i], s.id, t).ids).toBe(bilder[i].ids);
      expect((performance.now() - t0) / 10, s.id).toBeLessThan(40);
    });
    expect(phase("magen", 24)).toBe(0);
  });

  it("die Speiseröhre ist hinter dem Bissen eng, der Pförtner meist zu, die Tröpfchen behalten ihre Fläche", () => {
    expect(weite(100 - 26, 100)).toBeLessThan(2);
    expect(weite(100, 100)).toBeGreaterThan(15);
    expect(Array.from({ length: 12 }, (_, f) => pfoertnerOffen(f)).filter(Boolean)).toHaveLength(3);
    for (const y of [50, 120, 170]) expect(TROPFEN(y).teile * TROPFEN(y).r ** 2).toBe(81);
  });

  it("vier Fragen mit Begründung je falscher Antwort, die richtige nicht immer an derselben Stelle", () => {
    expect(FRAGEN).toHaveLength(4);
    for (const f of FRAGEN) f.falsch.forEach((t, i) => expect(t === "").toBe(i === f.richtig));
    expect(new Set(FRAGEN.map(f => f.richtig)).size).toBeGreaterThan(1);
  });
});
