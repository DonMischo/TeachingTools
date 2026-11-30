import { describe, expect, it } from "vitest";
import { dlaAnsicht, haufenFertig, leererDlaStand } from "@/lib/dla/sitzung";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Fraktales Wachstum: Stand für die Sitzung", () => {
  it("zählt fertige Haufen je Reiter und schreibt die Einstellung in den Verlauf", () => {
    let s = haufenFertig(leererDlaStand(), { raum: false, anzahl: 50_000, haftung: 1, saat: "punkt", d: 1.7123 });
    s = haufenFertig(s, { raum: true, anzahl: 20_000, haftung: 0.5, saat: "kreis", d: null });
    expect(s.haufen).toEqual({ flaeche: 1, raum: 1 });
    expect(s.dim.flaeche).toBe(1.71);
    const a = dlaAnsicht();
    const log = a.log!(s as never) as LogEintrag[];
    expect(log[0].text).toBe("🌿 Fläche (2D): 50.000 Teilchen, Haftung 1, Keim Punkt → D = 1,71");
    expect(log[1].text).toMatch(/Raum \(3D\).*Keim Kreis$/);
    expect(a.spalten.find(x => x.id === "haufen-2d")!.wert(s as never)).toBe(1);
  });
});
