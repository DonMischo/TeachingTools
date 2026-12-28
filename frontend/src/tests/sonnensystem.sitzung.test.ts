import { describe, expect, it } from "vitest";
import { leererSonnensystemStand, sonnensystemAbgleich, sonnensystemAnsicht } from "@/lib/sonnensystem/sitzung";
import { AUFTRAEGE } from "@/lib/sonnensystem/auftraege";
import type { LogEintrag } from "@/lib/sitzung/typen";

const leer = { erforscht: [], erledigt: [], geloest: [], erfolge: {}, flugzeit: 0 };

describe("Sonnensystem: Stand für die Sitzung", () => {
  it("meldet einen gelösten Auftrag und schreibt ihn in den Verlauf", () => {
    const a = AUFTRAEGE[0];
    let s = sonnensystemAbgleich(leererSonnensystemStand(), leer);
    expect(s.log).toHaveLength(0);
    s = sonnensystemAbgleich(s, { ...leer, erforscht: [a.ziel], erledigt: [a.id], flugzeit: 125 });
    expect(s.erledigt).toEqual([a.id]);
    expect(s.flugMin).toBe(2);
    expect(s.log.map(e => e.text).join("|")).toMatch(/gescannt.*Auftrag/);
    expect(s.log.at(-1)?.ok).toBe(true);

    const ansicht = sonnensystemAnsicht();
    expect(ansicht.geschafft!(s as never, a.id)).toBe(true);
    expect((ansicht.log!(s as never) as LogEintrag[]).length).toBe(2);
    // ohne Änderung bleibt der Stand derselbe
    expect(sonnensystemAbgleich(s, { ...leer, erforscht: [a.ziel], erledigt: [a.id], flugzeit: 130 })).toBe(s);
  });

  it("fasst den Stand vor der Sitzung in einem Eintrag zusammen", () => {
    const s = sonnensystemAbgleich(leererSonnensystemStand(), { ...leer, erforscht: ["erde", "mars"] });
    expect(s.log).toHaveLength(1);
    expect(s.log[0].text).toMatch(/Bisheriger Stand: 2 erforscht/);
  });
});
