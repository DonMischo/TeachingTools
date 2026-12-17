import { describe, expect, it } from "vitest";
import { erzeuge } from "@/lib/gelaende/gelaende";
import { besterPunkt, baubar } from "@/lib/stadt/hilfen";
import { STILE, type Stil } from "@/lib/stadt/modell";
import { BAUPLAENE, lageRegeln, pruefeOrt } from "@/lib/stadt/bauen";
import { flussAbstand } from "@/lib/stadt/standort";

const g = erzeuge({ art: "flusstal", seed: 12, fluss: true, relief: 1 });
const markt = besterPunkt(g, 600, p => (baubar(g, p, 5) ? -Math.abs(flussAbstand(g, p) - 250) : -1e9))!;

describe("Baupläne und Lageregeln", () => {
  it("jeder Bauplan kann die Pflicht-Orte seiner Stufen auch anbieten", () => {
    for (const s of STILE) {
      const p = BAUPLAENE[s.id];
      p.stufen.forEach((st, k) => {
        for (const b of st.braucht) expect(p.orte.some(o => o.bau === b && o.stufe <= k), `${s.id}: ${b}`).toBe(true);
      });
      expect(p.stufen[0].ab).toBe(0);
    }
  });

  it("Lageregeln: Mühle nur am Wasser, steiler Markt wirkt schwächer", () => {
    const fern = besterPunkt(g, 300, p => (baubar(g, p, 10) ? flussAbstand(g, p) : -1e9))!;
    expect(pruefeOrt(g, "europaeisch", "muehle", fern, [{ bau: "markt", p: markt }]).erlaubt).toBe(false);
    expect(pruefeOrt(g, "europaeisch", "markt", markt, []).faktor).toBe(1);
    const steil = besterPunkt(g, 300, p => (baubar(g, p, 45) && !baubar(g, p, 9) ? -Math.abs(flussAbstand(g, p) - 250) : -1e9))!;
    expect(pruefeOrt(g, "europaeisch", "markt", steil, []).faktor).toBeLessThan(1);
  });

  it("Lageregeln stehen vorab als Text bereit", () => {
    for (const s of ["europaeisch", "hafen"] as Stil[]) for (const o of BAUPLAENE[s].orte) expect(lageRegeln(s, o.bau).soll.every(t => t.length > 5)).toBe(true);
  });
});
