import { describe, expect, it } from "vitest";
import {
  abstandZurGrenze, ampm, dauerText, minuteGezogen, norm, sprechen, stundeGezogen, teilVon, text12, zahlWort,
  zeigerWinkel, ziffern, ziffern12, zeitAus,
} from "@/lib/uhrzeit/zeit";
import { ARTEN, STUFEN, erzeuge, gleichAufDerUhr, pruefe, type Aufgabe, type Stufe } from "@/lib/uhrzeit/aufgaben";
import { AKTIVITAETEN } from "@/lib/uhrzeit/aktivitaeten";
import {
  VORLAGEN, ausVorlage, aendern, hinzufuegen, laeuft, naechster, passend, restAnteil, ueberlappen, zustand,
} from "@/lib/uhrzeit/plan";

/** Fester Zufall, damit die Aufgaben in jedem Lauf gleich sind. */
const seed = (s: number) => () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);

describe("Zeit", () => {
  it("Zeiger: der Stundenzeiger wandert mit den Minuten", () => {
    expect(zeigerWinkel(zeitAus(3, 0))).toEqual({ stunde: 90, minute: 0 });
    expect(zeigerWinkel(zeitAus(3, 30))).toEqual({ stunde: 105, minute: 180 });
    expect(zeigerWinkel(zeitAus(15, 30))).toEqual({ stunde: 105, minute: 180 });
    expect(zeigerWinkel(0)).toEqual({ stunde: 0, minute: 0 });
  });

  it("Anzeige: 24 Stunden und AM/PM, auch Mitternacht und Mittag", () => {
    expect(ziffern(zeitAus(7, 5))).toBe("07:05");
    expect(text12(zeitAus(15, 30))).toBe("3:30 PM");
    expect(text12(0)).toBe("12:00 AM");
    expect(text12(zeitAus(12, 0))).toBe("12:00 PM");
    expect(ziffern12(zeitAus(23, 59))).toBe("11:59");
    expect(ampm(zeitAus(11, 59))).toBe("AM");
    expect(ampm(zeitAus(12, 0))).toBe("PM");
  });

  it("Sprechen: Viertel, halb und die Thüringer Form", () => {
    const z = (h: number, m: number) => zeitAus(h, m);
    expect(sprechen(z(3, 0))).toBe("drei Uhr");
    expect(sprechen(z(13, 0))).toBe("ein Uhr");
    expect(sprechen(z(3, 15))).toBe("Viertel nach drei");
    expect(sprechen(z(3, 15), "viertel")).toBe("viertel vier");
    expect(sprechen(z(3, 30))).toBe("halb vier");
    expect(sprechen(z(3, 45))).toBe("Viertel vor vier");
    expect(sprechen(z(3, 45), "viertel")).toBe("dreiviertel vier");
    expect(sprechen(z(3, 25))).toBe("fünf vor halb vier");
    expect(sprechen(z(11, 50))).toBe("zehn vor zwölf");
    expect(sprechen(z(12, 45))).toBe("Viertel vor eins");
    expect(sprechen(z(3, 23))).toBe("drei Uhr dreiundzwanzig");
    expect(sprechen(z(15, 30), "digital")).toBe("fünfzehn Uhr dreißig");
    expect(zahlWort(21)).toBe("einundzwanzig");
  });

  it("Tagesteil: von Nacht bis Abend, Nacht über Mitternacht", () => {
    expect(teilVon(zeitAus(7, 30)).id).toBe("morgen");
    expect(teilVon(zeitAus(10, 0)).id).toBe("vormittag");
    expect(teilVon(zeitAus(12, 30)).id).toBe("mittag");
    expect(teilVon(zeitAus(16, 0)).id).toBe("nachmittag");
    expect(teilVon(zeitAus(19, 0)).id).toBe("abend");
    expect(teilVon(zeitAus(23, 0)).id).toBe("nacht");
    expect(teilVon(zeitAus(2, 0)).id).toBe("nacht");
    expect(abstandZurGrenze(zeitAus(9, 10))).toBe(10);
  });

  it("Zeiger ziehen: Minutenzeiger über die 12 ändert die Stunde", () => {
    expect(minuteGezogen(zeitAus(3, 50), 30)).toBe(zeitAus(4, 5));
    expect(minuteGezogen(zeitAus(4, 5), 330)).toBe(zeitAus(3, 55));
    expect(minuteGezogen(zeitAus(3, 10), 90, 5)).toBe(zeitAus(3, 15));
    expect(minuteGezogen(zeitAus(23, 55), 30)).toBe(zeitAus(0, 5));
  });

  it("Zeiger ziehen: Stundenzeiger behält Minuten und Vor-/Nachmittag", () => {
    expect(stundeGezogen(zeitAus(15, 0), 120)).toBe(zeitAus(16, 0));
    expect(stundeGezogen(zeitAus(15, 30), 135)).toBe(zeitAus(16, 30));
    expect(stundeGezogen(zeitAus(3, 0), 0)).toBe(zeitAus(0, 0));
    expect(stundeGezogen(zeitAus(15, 0), 0)).toBe(zeitAus(12, 0));
  });

  it("Dauer in Worten und Rundung über Mitternacht", () => {
    expect(dauerText(45)).toBe("45 Minuten");
    expect(dauerText(60)).toBe("1 Stunde");
    expect(dauerText(90)).toBe("1 Stunde 30 Minuten");
    expect(norm(-10)).toBe(1430);
    expect(norm(1450)).toBe(10);
  });
});

describe("Aufgaben", () => {
  const stufen: Stufe[] = [1, 2, 3, 4, 5];

  it("jede Art auf jeder Stufe: genau eine richtige, unterscheidbare Antworten", () => {
    const rng = seed(7);
    for (const { id: art } of ARTEN) for (const stufe of stufen) for (let i = 0; i < 60; i++) {
      const a: Aufgabe = erzeuge(art, stufe, rng);
      expect(a.art).toBe(art);
      if (a.art === "stellen") {
        expect(gleichAufDerUhr(a.start, a.zeit)).toBe(false);
        expect(pruefe(a, a.zeit)).toBe(true);
        expect(pruefe(a, a.zeit + 720)).toBe(true); // auf der Uhr gleich
        continue;
      }
      expect(a.optionen).toContain(a.loesung);
      expect(a.optionen.length, `${art} ${stufe}`).toBeGreaterThanOrEqual(2);
      expect(new Set<unknown>(a.optionen).size).toBe(a.optionen.length);
      expect(a.optionen.filter(o => pruefe(a, o))).toHaveLength(1);
      if (typeof a.loesung === "number") {
        const nums = a.optionen as number[];
        // keine zwei Antworten, die man nur über AM/PM trennen könnte
        for (let x = 0; x < nums.length; x++) for (let y = x + 1; y < nums.length; y++) {
          expect(gleichAufDerUhr(nums[x], nums[y]), `${art} ${stufe}: ${nums}`).toBe(false);
        }
      }
    }
  });

  it("die Stufen bleiben auf ihrem Raster (volle Stunden, halbe, Viertel, 5 Minuten)", () => {
    const rng = seed(3);
    for (const stufe of [1, 2, 3, 4] as Stufe[]) {
      const raster = STUFEN[stufe - 1].schritt;
      for (let i = 0; i < 80; i++) {
        const a = erzeuge("lesen", stufe, rng);
        if (a.art !== "lesen") throw new Error();
        for (const o of a.optionen) expect(raster, `${stufe}: ${o % 60}`).toContain(o % 60);
      }
    }
  });

  it("Tageszeit-Aufgaben liegen nicht auf der Grenze, die Tätigkeit passt zur Zeit", () => {
    const rng = seed(11);
    for (let i = 0; i < 100; i++) {
      const t = erzeuge("tagesteil", 4, rng);
      if (t.art !== "tagesteil") throw new Error();
      expect(abstandZurGrenze(t.zeit)).toBeGreaterThanOrEqual(30);
      expect(t.loesung).toBe(teilVon(t.zeit).id);
      const a = erzeuge("aktivitaet", 3, rng);
      if (a.art !== "aktivitaet") throw new Error();
      const akt = AKTIVITAETEN.find(x => x.id === a.loesung)!;
      expect(a.zeit).toBeGreaterThanOrEqual(akt.fenster![0]);
      expect(a.zeit).toBeLessThanOrEqual(akt.fenster![1]);
      for (const o of a.optionen.filter(o => o !== a.loesung)) {
        const f = AKTIVITAETEN.find(x => x.id === o)!.fenster!;
        expect(a.zeit < f[0] - 90 || a.zeit > f[1] + 90).toBe(true);
      }
    }
  });

  it("AM/PM und Wartezeit rechnen richtig", () => {
    const rng = seed(5);
    for (let i = 0; i < 60; i++) {
      const p = erzeuge("ampm", 2, rng);
      if (p.art !== "ampm") throw new Error();
      expect(p.loesung).toBe(ampm(p.zeit));
      const s = erzeuge("spanne", 3, rng);
      if (s.art !== "spanne") throw new Error();
      expect(s.loesung).toBe(norm(s.zeit + s.minuten));
    }
  });
});

describe("Tagesplan", () => {
  it("rückt Beginn und Dauer in den Tag", () => {
    expect(passend(-20, 3)).toEqual({ start: 0, dauer: 5 });
    expect(passend(1435, 60)).toEqual({ start: 1380, dauer: 60 });
    expect(passend(452, 22)).toEqual({ start: 450, dauer: 20 });
  });

  it("fügt sortiert ein, ändert und erkennt Überlappung", () => {
    let p = hinzufuegen([], "schule", 480, 60, "a");
    p = hinzufuegen(p, "aufwachen", 390, 10, "b");
    expect(p.map(e => e.id)).toEqual(["b", "a"]);
    expect(ueberlappen(p).size).toBe(0);
    p = aendern(p, "b", { start: 470, dauer: 30 });
    expect([...ueberlappen(p)].sort()).toEqual(["a", "b"]);
  });

  it("jetzt, als Nächstes und Restzeit", () => {
    const p = ausVorlage(VORLAGEN[0]);
    const kurz = (m: number) => laeuft(p, m)?.akt;
    expect(kurz(6 * 60 + 35)).toBe("aufwachen");
    expect(kurz(5 * 60)).toBeUndefined();
    expect(naechster(p, 5 * 60)?.akt).toBe("aufwachen");
    const e = laeuft(p, 6 * 60 + 35)!;
    expect(restAnteil(e, 6 * 60 + 35)).toBeCloseTo(0.5);
    expect(zustand(e, 6 * 60 + 5)).toBe("gleich");
    expect(zustand(e, 6 * 60 + 35)).toBe("jetzt");
    expect(zustand(e, 6 * 60 + 40)).toBe("vorbei");
  });

  it("die Vorlagen kennen nur vorhandene Bausteine und überlappen nicht", () => {
    for (const v of VORLAGEN) {
      const p = ausVorlage(v);
      for (const e of p) expect(AKTIVITAETEN.some(a => a.id === e.akt), `${v.id}: ${e.akt}`).toBe(true);
      expect([...ueberlappen(p)], v.id).toEqual([]);
      expect(new Set(p.map(e => e.id)).size).toBe(p.length);
    }
  });
});
