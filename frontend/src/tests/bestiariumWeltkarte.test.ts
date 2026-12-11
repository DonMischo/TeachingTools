import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { leererStand, mitStufe, versteckt } from "@/lib/bestiarium/stand";
import { STANDARD_SAAT, truhen, weltFuer } from "@/lib/bestiarium/weltbau";
import { aufdecken, aufgedeckt, istEntdeckt, markierungen, mimikEntlarvt, sichten, weltLayout } from "@/lib/bestiarium/weltkarte";

const welt = weltFuer(STANDARD_SAAT);

describe("Weltkarte", () => {
  it("Aufdecken: Blöcke rund um die Figur, zweimal an derselben Stelle ändert nichts", () => {
    const s0 = leererStand();
    const p: [number, number] = [20, 20];
    const s1 = aufdecken(s0, welt, "village", p);
    expect(istEntdeckt(s1, "village", p)).toBe(true);
    expect(istEntdeckt(s1, "village", [welt.orte.village.breite - 1, 0])).toBe(false);
    expect(aufgedeckt(s1, welt, "village")).toBeGreaterThan(0);
    expect(aufdecken(s1, welt, "village", p)).toBe(s1);
  });
  it("Innenräume haben keinen Nebel", () => {
    const s = aufdecken(leererStand(), welt, "village-haus0", [5, 5]);
    expect(s.entdeckt).toBeUndefined();
  });
  it("Layout: jede erreichbare Region bekommt einen eigenen Platz", () => {
    const l = weltFuer(STANDARD_SAAT) && weltLayout(welt);
    const felder = Object.values(l).map(p => p.join(","));
    expect(new Set(felder).size).toBe(felder.length);
    expect(Object.keys(l)).toEqual(expect.arrayContaining(["city", "village"]));
  });
  it("Markierungen nur auf aufgedecktem Gelände; Mimik erst nach dem Entlarven", () => {
    const tr = truhen(welt, "village");
    const mimik = tr.find(x => x.mimik) ?? tr[0];
    expect(markierungen(welt, leererStand(), "village")).toEqual([]);
    let s = aufdecken(leererStand(), welt, "village", mimik.p);
    const vorher = markierungen(welt, s, "village").find(m => m.id === mimik.schluessel);
    expect(vorher?.art).toBe("truhe");
    s = mimikEntlarvt(s, mimik.schluessel);
    expect(markierungen(welt, s, "village").find(m => m.id === mimik.schluessel)?.art).toBe("mimik");
    s = { ...s, truhen: [mimik.schluessel] };   // besiegt oder geöffnet: keine Markierung mehr
    expect(markierungen(welt, s, "village").find(m => m.id === mimik.schluessel)).toBeUndefined();
  });
  it("gesehene Wesen werden markiert, getroffene nicht", () => {
    const wesen = KARTEN.find(k => k.region === "village" && !versteckt(k))!;
    const p: [number, number] = [20, 20];
    let s = aufdecken(leererStand(), welt, "village", p);
    s = sichten(s, wesen.id, "village", p);
    expect(sichten(s, wesen.id, "village", p)).toBe(s);
    expect(markierungen(welt, s, "village").filter(m => m.art === "wesen").map(m => m.id)).toEqual([wesen.id]);
    expect(markierungen(welt, mitStufe(s, wesen.id, "getroffen"), "village").some(m => m.art === "wesen")).toBe(false);
  });
});
