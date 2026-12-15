import { describe, expect, it } from "vitest";
import { fensterlicht, himmelAm, tagNr } from "@/lib/bestiarium/fensterlicht";
import { SCHRITTE_JE_TAG, TAG_MS, ZEIT_SCHRITT_MS } from "@/lib/bestiarium/zeit";

// Uhr auf Tag d, Phase f stellen (zeitVersatz 0, jetzt in ms)
const um = (tag: number, f: number) => tag * TAG_MS + Math.round(f * SCHRITTE_JE_TAG) * ZEIT_SCHRITT_MS;
const s = { zeitVersatz: 0 };
const klarerTag = (() => { for (let d = 1; ; d++) if (himmelAm(s, um(d, 0.5)) === "klar") return d; })();
const trueberTag = (() => { for (let d = 1; ; d++) if (himmelAm(s, um(d, 0.5)) !== "klar") return d; })();

describe("Bestiarium: Fensterlicht", () => {
  it("Mittag, klar: kräftige helle Sonne; Neigung wandert über den Tag", () => {
    const mittag = fensterlicht(s, um(klarerTag, 0.45)), morgen = fensterlicht(s, um(klarerTag, 0.2)), abend = fensterlicht(s, um(klarerTag, 0.68));
    expect(mittag.quelle).toBe("sonne");
    expect(mittag.staerke).toBeGreaterThan(0.6);
    expect(morgen.neigung).toBeLessThan(mittag.neigung);
    expect(abend.neigung).toBeGreaterThan(mittag.neigung);
    expect(morgen.farbe[2]).toBeLessThan(mittag.farbe[2]);   // morgens oranger (weniger Blau)
  });

  it("Nacht, klar: Mond, kühl und schwächer als die Sonne", () => {
    const nacht = fensterlicht(s, um(klarerTag, 0.95)), mittag = fensterlicht(s, um(klarerTag, 0.45));
    expect(nacht.quelle).toBe("mond");
    expect(nacht.staerke).toBeLessThan(mittag.staerke);
    expect(nacht.farbe[2]).toBeGreaterThan(nacht.farbe[0]);
  });

  it("Wolken und Regen: kein Strahl, dafür Grauschleier", () => {
    const l = fensterlicht(s, um(trueberTag, 0.45));
    expect(l.quelle).toBe("keine");
    expect(l.staerke).toBe(0);
    expect(l.trueb).toBeGreaterThan(0.5);
  });

  it("das Wetter hängt nur am Spieltag und ist an jedem Tag gleich", () => {
    expect(himmelAm(s, um(7, 0.1))).toBe(himmelAm(s, um(7, 0.9)));
    expect(tagNr(s, um(7, 0.5))).toBe(7);
    const arten = new Set(Array.from({ length: 80 }, (_, d) => himmelAm(s, um(d, 0.5))));
    expect(arten).toEqual(new Set(["klar", "bewoelkt", "regen"]));
  });

  it("Werte bleiben im Rahmen", () => {
    for (let k = 0; k < SCHRITTE_JE_TAG; k += 6) {
      const l = fensterlicht(s, um(3, k / SCHRITTE_JE_TAG));
      expect(l.staerke).toBeGreaterThanOrEqual(0); expect(l.staerke).toBeLessThanOrEqual(1);
      expect(Math.abs(l.neigung)).toBeLessThanOrEqual(1.0001);
      expect(l.trueb).toBeGreaterThanOrEqual(0); expect(l.staub).toBeLessThanOrEqual(1);
    }
  });
});
