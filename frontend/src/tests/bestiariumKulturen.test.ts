import { existsSync } from "fs";
import { describe, expect, it } from "vitest";
import { KULTUR_HAEUSER, KULTUR_KLEIN } from "@/components/bestiarium/drei/kultur3d";
import { DORFLEUTE, KARTEN_DER_REGIONEN, begehbar, erreichbar } from "@/lib/bestiarium/welt";
import { KULTUR_LEUTE, ROLLEN, TRAINER_ROLLEN } from "@/lib/bestiarium/kulturleute";
import { TRAINER, HUETER_RANG } from "@/lib/bestiarium/gegner";
import { KARTEN } from "@/lib/bestiarium/daten";
import { entlastung, GEBAUT, KULTURDOERFER, kulturAnspruch, kulturdorfVon, kulturStufe, WESEN_JE_DORF } from "@/lib/bestiarium/kulturen";

const FREMD = ["Europe", "Modern folklore", "Modern games"];

describe("Kulturdörfer: Wesen wohnen bei ihrer Kultur", () => {
  it("jede nicht europäische Karte gehört zu genau einem Dorf; Europa und neue Sagen bleiben, wo sie sind", () => {
    for (const k of KARTEN) {
      const d = kulturdorfVon(k);
      if (FREMD.includes(k.kultur)) expect(d, k.id).toBeNull();
      else { expect(d, `${k.id} (${k.kultur})`).not.toBeNull(); expect(KULTURDOERFER.map(x => x.region)).toContain(d); }
    }
    const summe = Object.values(WESEN_JE_DORF).reduce((n, l) => n + l.length, 0);
    expect(summe).toBe(KARTEN.filter(k => !FREMD.includes(k.kultur)).length);
  });
  it("Ostasien teilt sich: Japan und China (mit Korea und Vietnam), beide mit genug Wesen", () => {
    const ostasien = KARTEN.filter(k => k.kultur === "East Asia");
    expect(ostasien.filter(k => kulturdorfVon(k) === "village_japan").length + ostasien.filter(k => kulturdorfVon(k) === "village_china").length).toBe(ostasien.length);
    expect(kulturdorfVon(KARTEN.find(k => k.id === "kitsune-human-form")!)).toBe("village_japan");
    expect(kulturdorfVon(KARTEN.find(k => k.id === "jiangshi")!)).toBe("village_china");
    expect(kulturdorfVon(KARTEN.find(k => k.id === "dokkaebi")!)).toBe("village_china");
  });
  it("jedes Dorf hat genug Wesen für ein Spiel (mindestens 20), keines ist übervoll", () => {
    for (const d of KULTURDOERFER) { const n = WESEN_JE_DORF[d.region].length; expect(n, d.region).toBeGreaterThanOrEqual(20); expect(n, d.region).toBeLessThanOrEqual(80); }
  });
  it("Stufen 2 bis 4 nach Anspruch: ein schwereres Dorf liegt nie auf einer niedrigeren Stufe, und jede Stufe kommt vor", () => {
    const sortiert = [...KULTURDOERFER].sort((a, b) => kulturAnspruch(a.region) - kulturAnspruch(b.region));
    let vorher = 0;
    for (const d of sortiert) { const s = kulturStufe(d.region); expect(s).toBeGreaterThanOrEqual(2); expect(s).toBeLessThanOrEqual(4); expect(s).toBeGreaterThanOrEqual(vorher); vorher = s; }
    expect(new Set(KULTURDOERFER.map(d => kulturStufe(d.region)))).toEqual(new Set([2, 3, 4]));
  });
  it("Dörfer haben Nachbarn, Dachfarben und eine Bauweise; die Regionen sind einmalig", () => {
    expect(new Set(KULTURDOERFER.map(d => d.region)).size).toBe(KULTURDOERFER.length);
    for (const d of KULTURDOERFER) { expect(d.nachbarn.length).toBeGreaterThan(0); expect(d.dach.length).toBeGreaterThan(0); expect(d.bauweise.de.length).toBeGreaterThan(10); }
  });
  it("alle neun Dörfer sind gebaut; wer umzieht, kommt aus Dorf, Wald oder Gewässer, hat geprüfte Texte und ein Gebiet im Dorf; die übrigen bleiben", () => {
    expect(GEBAUT.sort()).toEqual(KULTURDOERFER.map(d => d.region).sort());
    for (const d of KULTURDOERFER) {
      const hier = KARTEN.filter(k => k.region === d.region);
      expect(hier.length, d.region).toBeGreaterThanOrEqual(4);
      for (const k of hier) { expect(kulturdorfVon(k), k.id).toBe(d.region); expect(["village", "forest", "waters"], k.id).toContain(k.herkunft); expect(k.geprueft, k.id).toBe(true); expect(["wald", "schrein", "farm", "homes", "teich"], k.id).toContain(k.gebiet); }
    }
    // Wesen aus Friedhof, Burg, Gebirge und den übrigen Landschaften bleiben dort
    for (const k of KARTEN.filter(x => ["graveyard", "castle", "mountains", "caves", "moor", "dark_forest", "mythic_forest"].includes(x.region))) expect(k.herkunft, k.id).toBeUndefined();
    expect(entlastung().village).toBeGreaterThan(30);   // bei vollem Ausbau verliert das europäische Dorf mehr als ein Viertel seiner Wesen
  });

  it("jedes gebaute Dorf ist vollständig: bekannte Bauformen, fünf Dorfleute auf erreichbaren Feldern, Hüterbild, vier Trainer auf der Stufe des Dorfs", () => {
    const BEKANNT = new Set<string>([...KULTUR_HAEUSER, "pagode", "minka", "schrein", "teehaus"]);
    const ZUBEHOER = new Set<string>([...KULTUR_KLEIN, "torii", "steinlaterne"]);
    for (const d of KULTURDOERFER) {
      const k = KARTEN_DER_REGIONEN[d.region];
      expect(k, d.region).toBeTruthy();
      for (const o of k.objekte as { art: string; typ?: string }[]) {
        if (o.art === "bau") expect(BEKANNT.has(o.typ!), `${d.region}: Bauform ${o.typ}`).toBe(true);
        else expect(ZUBEHOER.has(o.art), `${d.region}: Zubehör ${o.art}`).toBe(true);
      }
      const leute = DORFLEUTE[d.region];
      if (d.region === "village_japan") expect(leute, d.region).toHaveLength(5);   // Japan hat eigene Rollen (von Hand gebaut)
      else expect(leute?.map(n => n.id), d.region).toEqual(ROLLEN);
      const ok = erreichbar(k);
      for (const n of leute) { expect(begehbar(k, n.p), `${d.region}/${n.id}`).toBe(true); expect(ok[n.p[1] * k.breite + n.p[0]], `${d.region}/${n.id} erreichbar`).toBeGreaterThan(0); }
      const huter = leute.find(n => n.id === "hueter")!;
      expect(existsSync(`public/challenge/pixel/npcs/${huter.figur}_idle_1.png`), huter.figur).toBe(true);
      expect(HUETER_RANG[d.region]).toBe(Math.min(5, kulturStufe(d.region) + 1));
      if (d.region !== "village_japan") for (const r of TRAINER_ROLLEN) { expect(TRAINER[`${d.region}:${r}`]?.rang, `${d.region}:${r}`).toBe(kulturStufe(d.region)); expect(KULTUR_LEUTE[d.region][r].spruch?.de.length).toBeGreaterThan(10); }
      for (const datei of ["", "_oben", "_boden", "_wasser", "_rand"]) expect(existsSync(`public/bestiarium/karten/${d.region}${datei}.${datei === "_boden" ? "jpg" : "png"}`), `${d.region}${datei}`).toBe(true);
    }
  });
});
