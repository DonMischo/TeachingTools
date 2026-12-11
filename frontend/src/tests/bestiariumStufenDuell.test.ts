import { describe, expect, it } from "vitest";
import { abstandZu } from "@/lib/bestiarium/stufen";
import { wahlAnteile } from "@/lib/bestiarium/ortwahl";
import { duellRegeln } from "@/components/bestiarium/DuellBrett";
import { KARTEN } from "@/lib/bestiarium/daten";

describe("Menschen über deiner Stufe", () => {
  it("zwei Stufen darüber lehnen ab, eine Stufe darüber tritt an, darunter und gleich wie bisher", () => {
    expect(abstandZu(1, 3)).toBe("zuhoch");
    expect(abstandZu(1, 5)).toBe("zuhoch");
    expect(abstandZu(1, 2)).toBe("eins");
    expect(abstandZu(2, 2)).toBe("gleich");
    expect(abstandZu(3, 1)).toBe("unten");
  });
  it("eine Stufe darüber: Regeln der höheren Stufe (3 Karten je Ort für Stufe 2), sonst die kleinere", () => {
    expect(duellRegeln([], [], 1, 2, true).proOrt).toBe(3);
    expect(duellRegeln([], [], 1, 2, false).proOrt).toBe(2);
    expect(duellRegeln([], [], 2, 2, true).proOrt).toBe(3);
    expect(duellRegeln([], [], 3, 2, true).proOrt).toBe(3);
  });
  it("eine Stufe darüber: der Mensch bekommt mindestens eine der drei Ortswahlen, auch bei viel schwächerem Deck", () => {
    const ids = KARTEN.slice(0, 12).map(k => k.id);
    const schwach = KARTEN.filter(k => k.sterne === 1).slice(0, 12).map(k => k.id);
    const ohne = wahlAnteile(ids, schwach, {}, undefined, () => 0.9);
    const mit = wahlAnteile(ids, schwach, { gegnerMind: 1 }, undefined, () => 0.9);
    expect(ohne.gegner).toBeLessThanOrEqual(mit.gegner);
    expect(mit.gegner).toBeGreaterThanOrEqual(1);
    expect(mit.ich + mit.gegner).toBe(3);
  });
});

import { spieleAutomatisch } from "@/lib/bestiarium/autoduell";
import { neuesDuell } from "@/lib/bestiarium/duell";
import { besteDeck } from "@/lib/bestiarium/deck";

describe("Autospiel", () => {
  it("eine KI spielt ein Duell bis zum Ende, und ein starkes Deck schlägt ein schwaches fast immer", () => {
    const alle = KARTEN.filter(k => !k.fsk).map(k => k.id);
    const stark = besteDeck(alle, undefined, 36, 12);
    const schwach = KARTEN.filter(k => k.sterne === 1).sort((a, b) => a.werte.phy + a.werte.mag - b.werte.phy - b.werte.mag).slice(0, 12).map(k => k.id);
    let siege = 0;
    for (let i = 0; i < 12; i++) {
      let n = 0;
      const zufall = () => { n = (n * 1664525 + 1013904223 + i * 7919) % 4294967296; return n / 4294967296; };
      const d = neuesDuell(stark, schwach, zufall, { proOrt: [3, 3], handZiel: [10, 10] });
      const erg = spieleAutomatisch(d, "leicht", "schwer", zufall);
      expect(erg.duell.ende).toBeDefined();
      expect(erg.zuege).toBeLessThan(600);
      expect(["sieg0", "sieg1", "remis"]).toContain(erg.ende);
      expect(erg.runden.length).toBeGreaterThanOrEqual(1);   // ein Schnellsieg (alle drei Orte in Runde 1) endet früh
      if (erg.ende === "sieg0") siege++;
    }
    expect(siege).toBeGreaterThanOrEqual(9);
  });
});
