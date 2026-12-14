import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { leererStand, mitStufe, versteckt } from "@/lib/bestiarium/stand";
import { STANDARD_SAAT, truhen, weltFuer } from "@/lib/bestiarium/weltbau";
import { gebietStufe } from "@/lib/bestiarium/stufen";
import { aufdecken, aufgedeckt, BLOCK, istEntdeckt, markierungen, mimikEntlarvt, sichten, VOLL_AB, weltLayout } from "@/lib/bestiarium/weltkarte";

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
  it("Ab 94 % gilt eine Karte als ganz erkundet: 100 %, und Markierungen in unerreichten Ecken erscheinen", () => {
    const k = welt.orte.village;
    const alle: string[] = [];
    for (let by = 0; by < Math.ceil(k.hoehe / BLOCK); by++) for (let bx = 0; bx < Math.ceil(k.breite / BLOCK); bx++) alle.push(`${bx},${by}`);
    const mit = (n: number, ohne?: string) => ({ ...leererStand(), entdeckt: { village: alle.filter(b => b !== ohne).slice(0, n) } });
    const knapp = Math.floor(alle.length * (VOLL_AB - 0.01));
    expect(aufgedeckt(mit(knapp), welt, "village")).toBeLessThan(1);
    expect(aufgedeckt(mit(Math.ceil(alle.length * VOLL_AB)), welt, "village")).toBe(1);
    // eine Truhe in einem nie gesehenen Block: erst ab der Schwelle markiert
    const truhe = truhen(welt, "village")[0];
    const block = `${Math.floor(truhe.p[0] / BLOCK)},${Math.floor(truhe.p[1] / BLOCK)}`;
    expect(markierungen(welt, mit(knapp, block), "village").some(m => m.id === truhe.schluessel)).toBe(false);
    expect(markierungen(welt, mit(alle.length - 1, block), "village").some(m => m.id === truhe.schluessel)).toBe(true);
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
  it("Layout: je Zeile eine Stufe der Leute, die leichteste oben, die Hauptstadt vorn", () => {
    const l = weltLayout(welt);
    const zeilen = new Map<number, Set<number>>();
    for (const [r, [, y]] of Object.entries(l)) zeilen.set(y, (zeilen.get(y) ?? new Set<number>()).add(gebietStufe(r)));
    const stufen = [...zeilen.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => { expect(s.size).toBe(1); return [...s][0]; });
    expect(stufen).toEqual([...stufen].sort((a, b) => a - b));
    expect(new Set(stufen).size).toBe(stufen.length);
    expect(l.city).toEqual([0, 0]);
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
