/** GTA zu Fuß meldet Aufträge, Verstöße, Führerschein und Erfolge an die Sitzung. */
import { describe, expect, it } from "vitest";
import { LEER, verbuche } from "@/lib/verkehr/missionen";
import { leererVerkehrStand, mitFortschritt, neuTexte, verkehrAnsicht } from "@/lib/verkehr/sitzung";
import { mitLog } from "@/lib/simStand";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Verkehr im Sitzungsstand", () => {
  it("meldet einen geschafften Auftrag und loggt ihn", () => {
    const r = verbuche(LEER, { typ: "ort", name: "lidl" });
    expect(r.neu).toContain("lidl");
    let s = mitFortschritt(leererVerkehrStand(), r.f, 15);
    for (const t of neuTexte(r.neu, r.neueErfolge)) s = mitLog(s, t, true);
    const a = verkehrAnsicht();
    expect(a.geschafft!(s, "lidl")).toBe(true);
    expect(a.spalten.find(x => x.id === "karma")!.wert(s)).toBe(15);
    const log = a.log!(s) as LogEintrag[];
    expect(log.at(-1)).toMatchObject({ text: "Auftrag geschafft: Einkaufen bei Lidl", ok: true });
  });

  it("zählt schwere Verstöße", () => {
    const r = verbuche(LEER, { typ: "meldung", id: "rot", t: 1 });
    const s = mitFortschritt(leererVerkehrStand(), r.f, -20);
    expect(verkehrAnsicht().spalten.find(x => x.id === "schwere")!.wert(s)).toBe(1);
  });
});
