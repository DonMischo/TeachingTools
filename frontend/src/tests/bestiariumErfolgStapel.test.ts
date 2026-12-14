import { describe, expect, it } from "vitest";
import { ERFOLGE, stapele, type ErfolgDef } from "@/lib/bestiarium/erfolge";
import "@/lib/bestiarium/erfolgeListe";
import { leererStand } from "@/lib/bestiarium/stand";

const T = (x: string) => ({ de: x, en: x });
/** Leiter wie in erfolgeListe: Schwellen 1, 10, 50 auf einer Zahl */
const leiter = (zahl: number): ErfolgDef[] => [1, 10, 50].map(ab => ({
  id: `siege_${ab}`, name: T(`${ab}`), text: T(`${ab}`), icon: "⚔️", reihe: "siege",
  pruefe: () => zahl >= ab, fortschritt: () => ({ hat: Math.min(zahl, ab), ziel: ab }),
}));
const einzeln: ErfolgDef = { id: "bett", name: T("Bett"), text: T("Bett"), icon: "🛏️", pruefe: () => false };
const mit = (erfolge?: Record<string, number>) => ({ ...leererStand(), erfolge });
const geheim: ErfolgDef = { id: "vampir", name: T("Vampir"), text: T("Vampir"), icon: "🧛", geheim: true, pruefe: () => false };

describe("Erfolge als Stapel", () => {
  it("eine Leiter wird ein Stapel: obenauf die höchste errungene Stufe, als Nächstes die folgende", () => {
    const [st] = stapele(leiter(12), mit({ siege_1: 100, siege_10: 200 }));
    expect(st.key).toBe("siege");
    expect(st.alle.map(e => e.id)).toEqual(["siege_1", "siege_10", "siege_50"]);
    expect(st.errungen.map(e => e.id)).toEqual(["siege_1", "siege_10"]);
    expect(st.oben.id).toBe("siege_10");
    expect(st.naechster?.id).toBe("siege_50");
  });
  it("noch nichts errungen: obenauf die erste Stufe; alles errungen: kein Nächster", () => {
    expect(stapele(leiter(0), mit())[0].oben.id).toBe("siege_1");
    const voll = stapele(leiter(60), mit({ siege_1: 1, siege_10: 1, siege_50: 1 }))[0];
    expect(voll.oben.id).toBe("siege_50");
    expect(voll.naechster).toBeUndefined();
  });
  it("Einzelne bleiben einzeln, geheime fehlen bis errungen, errungene Stapel stehen vorn", () => {
    const defs = [einzeln, geheim, ...leiter(3)];
    expect(stapele(defs, mit()).map(s => s.key)).toEqual(["bett", "siege"]);
    expect(stapele(defs, mit({ siege_1: 5, vampir: 9 })).map(s => s.key)).toEqual(["vampir", "siege", "bett"]);
  });
  it("die Liste des Spiels: Leitern, Stufen und Gebiete sind gestapelt", () => {
    const keys = stapele(ERFOLGE, mit()).map(s => s.key);
    for (const reihe of ["karten", "siege", "stufe", "komplett"]) expect(keys).toContain(reihe);
    expect(keys.some(k => /^karten_\d+$/.test(k))).toBe(false);
    expect(keys.length).toBeLessThan(ERFOLGE.filter(e => !e.geheim).length / 2);
  });
});
