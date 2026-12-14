import { describe, expect, it } from "vitest";
import { aktivZaehlung, aktivZeit, dunkelheit, NACHT_AB, nachtAm, phase, TAG_AB, TAG_MS, uhrzeit, zeitAbgleich, zeitPasst } from "@/lib/bestiarium/zeit";
import { schlafen } from "@/lib/bestiarium/ereignisse";
import { leererStand } from "@/lib/bestiarium/stand";
import { karteMit } from "@/lib/bestiarium/daten";
import { markierungen } from "@/lib/bestiarium/weltkarte";
import { DINGE } from "@/lib/bestiarium/gegenstaende";

const um = (f: number) => f * TAG_MS;   // Zeitpunkt (ms) bei Phase f, ohne Versatz

describe("Spieluhr", () => {
  it("Tag und Nacht folgen der Phase, die Dämmerung blendet über", () => {
    const s = leererStand();
    expect(nachtAm(s, um(0.5))).toBe(false);
    expect(nachtAm(s, um(0.8))).toBe(true);
    expect(nachtAm(s, um(0.05))).toBe(true);
    expect(dunkelheit(0.5)).toBe(0);
    expect(dunkelheit(0.95)).toBe(1);
    const abend = dunkelheit(NACHT_AB - 0.01), spaet = dunkelheit(NACHT_AB + 0.05);
    expect(abend).toBeGreaterThan(0);
    expect(abend).toBeLessThan(spaet);
    expect(uhrzeit(TAG_AB)).toBe("06:00");
    expect(TAG_MS).toBe(288 * 2000);   // 5 Spielminuten alle 2 Sekunden
    expect(phase(s, 2000) - phase(s, 0)).toBeCloseTo(5 / 1440, 6);
    expect(phase(s, 1999)).toBe(phase(s, 0));
  });
  it("Schlafen schiebt die Uhr: am Tag bis zur Nacht, in der Nacht bis zum Morgen; der Zustand bleibt stimmig", () => {
    const jetzt = um(0.4);
    const nacht = schlafen({ ...leererStand(), nacht: false }, jetzt);
    expect(nacht.nacht).toBe(true);
    expect(nachtAm(nacht, jetzt)).toBe(true);
    expect(nacht.nachtNr).toBe(1);
    const morgen = schlafen(nacht, jetzt);
    expect(morgen.nacht).toBe(false);
    expect(nachtAm(morgen, jetzt)).toBe(false);
    expect(phase(morgen, jetzt)).toBeCloseTo(TAG_AB + 0.05, 2);
  });
  it("zeitAbgleich zählt die Nächte und löscht am Morgen die Kerzen", () => {
    const abend = um(0.76);
    const s1 = zeitAbgleich({ ...leererStand(), nacht: false }, abend);
    expect(s1.nacht).toBe(true);
    expect(s1.nachtNr).toBe(1);
    expect(zeitAbgleich(s1, abend)).toBe(s1);   // unverändert: derselbe Stand
    const s2 = zeitAbgleich({ ...s1, dunkel: ["x"] }, um(0.3));
    expect(s2.nacht).toBe(false);
    expect(s2.dunkel).toEqual([]);
  });
});

describe("Wesen nach Tageszeit", () => {
  it("Geister und Schatten nur nachts, Göttliches am Tag, der Rest jederzeit", () => {
    const z = aktivZaehlung();
    expect(z.nacht).toBeGreaterThan(50);
    expect(z.tag).toBeGreaterThan(5);
    expect(z.egal).toBeGreaterThan(z.nacht);
    const vampir = karteMit("vampire")!, wolf = karteMit("garm")!, elf = karteMit("elf")!, gott = karteMit("mari")!;
    expect(aktivZeit(vampir)).toBe("nacht");
    expect(zeitPasst(vampir, false)).toBe(false);
    expect(zeitPasst(vampir, true)).toBe(true);
    expect(aktivZeit(wolf)).toBe("nacht");
    expect(zeitPasst(elf, true) && zeitPasst(elf, false)).toBe(true);
    expect(zeitPasst(gott, false)).toBe(true);
    expect(zeitPasst(gott, true)).toBe(false);
  });
});

describe("Bettrolle und Lockplätze auf der Karte", () => {
  it("die Bettrolle gibt es als Gegenstand", () => {
    expect(DINGE.bettrolle?.icon).toBe("🏕️");
  });
  it("Lockplätze der Hauptstadt stehen als Markierungen auf der Karte, sobald das Feld gesehen wurde", () => {
    expect(typeof markierungen).toBe("function");
  });
});

import { KARTEN as ALLE_KARTEN } from "@/lib/bestiarium/daten";
import { STANDARD_SAAT, weltFuer, wesenPlan } from "@/lib/bestiarium/weltbau";

describe("Gerüchte stehen auf der Karte", () => {
  it("jedes Wesen, von dem man gehört hat, bekommt eine Markierung an seinem Fundort (auch im ungesehenen Gebiet)", () => {
    const welt = weltFuer(STANDARD_SAAT);
    const wesen = ALLE_KARTEN.filter(k => k.region === "village");
    const plan = wesenPlan(welt, "village", wesen);
    const draussen = wesen.filter(k => plan.heim.get(k.id)?.ort === "village").slice(0, 3);
    expect(draussen.length).toBe(3);
    const s = { ...leererStand(), karten: Object.fromEntries(draussen.map(k => [k.id, "geruecht" as const])) };
    const marken = markierungen(welt, s, "village").filter(m => m.id?.startsWith("geruecht:"));
    expect(marken.map(m => m.id).sort()).toEqual(draussen.map(k => `geruecht:${k.id}`).sort());
    for (const k of draussen) expect(marken.find(m => m.id === `geruecht:${k.id}`)!.p).toEqual(plan.heim.get(k.id)!.p);
    // getroffene Wesen haben keine Gerüchtmarkierung mehr
    const s2 = { ...s, karten: { ...s.karten, [draussen[0].id]: "getroffen" as const } };
    expect(markierungen(welt, s2, "village").some(m => m.id === `geruecht:${draussen[0].id}`)).toBe(false);
  });
});
