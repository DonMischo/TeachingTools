/** Nervenzelle: Schwelle und Leitung, die Synapse als Teilchenmodell, die Bilder. */
import { describe, expect, it } from "vitest";
import { mitSynapse, zeichneSynapse } from "@/lib/anatomie/nervenzelle/bildSynapse";
import { mitImpulsen, zeichneBahnen, zeichneZelle } from "@/lib/anatomie/nervenzelle/bildZelle";
import { AXON_IM_MODELL_KM, dauer, frequenz, lage, LAUF_ANFANG, reize, RINGE, VERGROESSERUNG, weiter } from "@/lib/anatomie/nervenzelle/impuls";
import {
  anfang, besetzt, BOTEN, feuert, schicke, schritt, SPALT, type Stoff, type Zustand,
} from "@/lib/anatomie/nervenzelle/synapse";
import { TEILE_JE } from "@/components/anatomie/adern/Nervenzelle";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

describe("Impuls", () => {
  it("unter der Schwelle keiner, darüber von 10 bis 100 je Sekunde", () => {
    expect([0, 3, 4, 7, 10].map(frequenz)).toEqual([0, 0, 10, 55, 100]);
  });
  it("1 m: mit Hülle 10 ms, ohne 1 s", () => {
    expect(dauer(1, true)).toBeCloseTo(0.01);
    expect(dauer(1, false)).toBe(1);
  });
  it("Tennisball statt Zellkörper: 1400-fach, das Axon 1,4 km", () => {
    expect(VERGROESSERUNG).toBeCloseTo(1400);
    expect(AXON_IM_MODELL_KM).toBeCloseTo(1.4);
  });
  it("mit Hülle springt er von Ring zu Ring und ist eher am Ende", () => {
    for (let t = 0; t < 1.3; t += 0.05) expect(RINGE).toContain(lage(t, true));
    expect(lage(1.2, true)!).toBeGreaterThan(lage(1.2, false)!);
  });
  it("Dauerreiz: je stärker, desto mehr Impulse", () => {
    const zahl = (reiz: number) => {
      let l = reize(LAUF_ANFANG, reiz);
      for (let i = 0; i < 80; i++) l = weiter(l, 0.07, reiz, true);
      return l.reize.length;
    };
    expect(zahl(10)).toBeGreaterThan(zahl(5));
  });
});

const lauf = (saat: number, stoff: Stoff, schritte: number, mitImpuls = true) => {
  let s = anfang(saat, stoff);
  if (mitImpuls) s = schicke(s);
  const alle: Zustand[] = [];
  for (let i = 0; i < schritte; i++) alle.push(s = schritt(s));
  return alle;
};
const SAATEN = [1, 2, 3, 7, 11, 23];

describe("Synapse", () => {
  it.each(["keiner", "ahmt", "besetzt", "haelt"] as const)("%s: Botenstoff bleibt erhalten und im Spalt, ein Teilchen je Empfänger", stoff => {
    let s = schicke(anfang(5, stoff));
    for (let i = 0; i < 2000; i++) {
      if (i % 300 === 299) s = schicke(s);
      s = schritt(s);
      const bote = s.teilchen.filter(t => t.art === "bote");
      expect(s.blaeschen.reduce((n, b) => n + b.voll, 0) + bote.length + s.vorrat).toBe(BOTEN);
      expect(s.teilchen.every(t => t.x >= SPALT.x0 && t.x <= SPALT.x1 && t.y >= SPALT.oben && t.y <= SPALT.unten)).toBe(true);
      const an = s.teilchen.filter(t => t.an !== null).map(t => t.an);
      expect(new Set(an).size).toBe(an.length);
    }
  });
  it("gleicher Startwert, gleicher Ablauf", () => {
    expect(lauf(3, "keiner", 100).at(-1)).toEqual(lauf(3, "keiner", 100).at(-1));
  });
  it("ohne Stoff feuert die nächste Zelle nach einem Impuls, ohne Impuls nicht", () => {
    for (const saat of SAATEN) {
      expect(lauf(saat, "keiner", 300).some(feuert)).toBe(true);
      expect(lauf(saat, "keiner", 100, false).some(s => feuert(s) || s.freigesetzt > 0)).toBe(false);
    }
  });
  it("besetzte Empfänger: sie feuert nicht", () => {
    for (const saat of SAATEN) expect(lauf(saat, "besetzt", 400).some(feuert)).toBe(false);
  });
  it("aufgehaltene Rückgabe: sie ist länger erregt als sonst", () => {
    const dauerErregt = (saat: number, stoff: Stoff) => lauf(saat, stoff, 600).filter(feuert).length;
    for (const saat of SAATEN) expect(dauerErregt(saat, "haelt")).toBeGreaterThan(dauerErregt(saat, "keiner"));
  });
  it("Nachahmer: sie feuert ohne Impuls", () => {
    for (const saat of SAATEN) {
      const s = lauf(saat, "ahmt", 200, false);
      expect(s.some(feuert)).toBe(true);
      expect(s.every(z => z.freigesetzt === 0)).toBe(true);
    }
    expect(besetzt(anfang(1, "besetzt"))).toBe(0);
  });
});

const imBild = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(i => b.teile[i - 1].teil));

describe("Bilder", () => {
  const zelle = zeichneZelle(), bahnen = zeichneBahnen(), synapse = zeichneSynapse();
  it("jeder Teileknopf hat sein Teil im Bild, und alle sind bekannt", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    for (const [bild, stufe] of [[zelle, "aufbau"], [bahnen, "erregung"], [synapse, "synapse"]] as const) {
      expect(TEILE_JE[stufe].filter(id => id !== "neurotransmitter" && !imBild(bild).has(id))).toEqual([]);
      expect([...imBild(bild), ...TEILE_JE[stufe]].filter(id => !bekannt.has(id))).toEqual([]);
    }
  });
  it("Bewegtes ändert keine Nummern und ist schnell", () => {
    const zustand = lauf(2, "haelt", 40).at(-1)!;
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) {
      expect(mitSynapse(synapse, zustand).ids).toBe(synapse.ids);
      expect(mitImpulsen(bahnen, [{ x: 100, mitHuelle: false, staerke: 1 }]).ids).toBe(bahnen.ids);
    }
    expect((performance.now() - t0) / 20).toBeLessThan(60);
  });
});
