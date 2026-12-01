import { describe, expect, it } from "vitest";
import { akkordToene, tonName, tonZuMidi, tonFarbe, schritteGesamt, zeichenAnzeige, teilBei, ZEICHEN } from "@/lib/playalong/typen";
import {
  indexiere, istZuEnde, naechsterEinsatz, rasterImFenster, schlaegeSeit, sichtbar, taktstriche,
  versatzAus, vorzaehlImFenster, wickle, type Transport,
} from "@/lib/playalong/zeit";
import { EINGEBAUT, muster } from "@/lib/playalong/stuecke";
import { grooveSchlaege, GROOVES } from "@/lib/playalong/klang";
import type { Stueck } from "@/lib/playalong/typen";

const klein: Stueck = {
  titel: "Test", tempo: 120, zaehler: 4, raster: 2, takte: 2, teile: [{ name: "A", ab: 0 }, { name: "B", ab: 1 }],
  stimmen: [
    { id: "a", name: "A", art: "koerper", stufe: 1, noten: [[0, "st", 1], [4, "kl", 1]] },
    { id: "b", name: "B", art: "boomwhacker", stufe: 1, noten: [[8, "C4", 4]] },
  ],
};

describe("Uhr", () => {
  it("nimmt die schnellste Probe", () => {
    // Server ist 1000 ms voraus; die langsame Probe ist schief
    const v = versatzAus([
      { t0: 0, t1: 200, s: 1180 },
      { t0: 500, t1: 510, s: 1505 },
    ]);
    expect(v).toBe(1000);
    expect(versatzAus([])).toBeNull();
  });
});

describe("Transport", () => {
  const tr: Transport = { laeuft: true, start: 10_000, tempo: 120, ab: 0, schleife: null, vor: 4 };

  it("zählt Schläge seit dem Start, negativ beim Vorzählen", () => {
    expect(schlaegeSeit(tr, 10_000)).toBe(0);
    expect(schlaegeSeit(tr, 11_000)).toBe(2);
    expect(schlaegeSeit(tr, 9_500)).toBe(-1);
    expect(schlaegeSeit({ laeuft: false }, 99)).toBe(0);
  });

  it("wickelt in der Schleife zurück", () => {
    const s = { ab: 0, schleife: [4, 8] as [number, number] };
    expect(wickle(s, 3)).toBe(3);
    expect(wickle(s, 8)).toBe(4);
    expect(wickle(s, 13)).toBe(5);
    expect(wickle({ ab: 2, schleife: null }, 3)).toBe(5);
  });

  it("liefert die Rasterpunkte im Fenster und hört am Stückende auf", () => {
    // 120 bpm, raster 2 → alle 250 ms ein Schritt
    const r = rasterImFenster(tr, 2, 10_000, 11_000, 8);
    expect(r.map(x => x.t)).toEqual([10_000, 10_250, 10_500, 10_750]);
    expect(rasterImFenster(tr, 2, 13_700, 20_000, 8).map(x => x.pos)).toEqual([7.5]);
    expect(istZuEnde(klein, tr, 8)).toBe(true);
  });

  it("vorzählen: vier Klicks vor dem Start", () => {
    const v = vorzaehlImFenster(tr, 0, 10_000);
    expect(v.map(x => [x.nr, x.t])).toEqual([[1, 8000], [2, 8500], [3, 9000], [4, 9500]]);
  });
});

describe("Noten finden", () => {
  const idx = indexiere(klein);
  const tr = { ab: 0, schleife: null };

  it("zeigt, was vor und hinter der Stelle liegt", () => {
    const s = sichtbar(klein, idx, tr, 1, 4, 1);
    expect(s.map(x => [x.stimme, x.note[1], x.du])).toEqual([[0, "st", -1], [0, "kl", 1], [1, "C4", 3]]);
    expect(s[2].laenge).toBe(2);
  });

  it("findet den nächsten Einsatz einer Stimme", () => {
    expect(naechsterEinsatz(klein, idx, tr, 1, 0)).toBe(4);
    expect(naechsterEinsatz(klein, idx, tr, 1, 4.5)).toBeNull();
    expect(naechsterEinsatz(klein, idx, { ab: 0, schleife: [0, 8] }, 0, 6)).toBe(2);
  });

  it("Taktstriche tragen Takt und Schlag", () => {
    expect(taktstriche(klein, tr, 3.5, 1, 0)).toEqual([{ du: 0.5, takt: 1, schlag: 0 }]);
  });
});

describe("Töne und Akkorde", () => {
  it("liest Tonnamen deutsch und englisch", () => {
    expect(tonZuMidi("C4")).toBe(60);
    expect(tonZuMidi("F#4")).toBe(66);
    expect(tonZuMidi("Fis4")).toBe(66);
    expect(tonZuMidi("H3")).toBe(59);
    expect(tonZuMidi("quatsch")).toBeNull();
    expect(tonName("F#4")).toBe("Fis");
    expect(tonName("A#4")).toBe("B");
    expect(tonFarbe("C5")).toBe(tonFarbe("C4"));
  });

  it("baut Akkorde", () => {
    expect(akkordToene("C")).toEqual([60, 64, 67]);
    expect(akkordToene("Am")).toEqual([69, 72, 76]);
    expect(akkordToene("Hm")).toEqual([71, 74, 78]);
    expect(akkordToene("G7")).toEqual([67, 71, 74, 77]);
    expect(akkordToene("F#m")).toEqual([66, 69, 73]);
    expect(akkordToene("Cmaj7")).toEqual([60, 64, 67, 71]);
    expect(akkordToene("X")).toBeNull();
  });

  it("zeigt Zeichen mit Icon und Farbe", () => {
    expect(zeichenAnzeige("koerper", "kl").icon).toBe("👏");
    expect(zeichenAnzeige("boomwhacker", "G3").icon).toBe("G");
    expect(teilBei(klein, 1)?.name).toBe("B");
  });
});

describe("Kurzschrift und eingebaute Stücke", () => {
  it("liest die Kurzschrift", () => {
    expect(muster("st . kl:2 | . C4", 8)).toEqual([[8, "st", 1], [10, "kl", 2], [13, "C4", 1]]);
  });

  // Dieselben Regeln wie zeichen_fehler in api/playalong_stueck.py — sonst
  // lehnt der Live-Raum ein eingebautes Stück ab.
  const TON = /^([A-H])(#|b|is|es)?([2-6])$/;
  const AKKORD = /^([A-H])(#|b|is|es)?(m(?!aj)|moll)?(maj7|7|sus4|sus2|dim|aug)?$/;
  const gueltig = (art: string, z: string) =>
    art === "koerper" || art === "perkussion" || art === "becher" ? ZEICHEN[art].some(x => x.id === z)
      : art === "boomwhacker" ? TON.test(z) && tonZuMidi(z) != null
      : art === "akkord" ? AKKORD.test(z) && akkordToene(z) != null
      : z.length > 0 && z.length <= 8;

  it.each(EINGEBAUT.map(e => [e.id, e.stueck] as const))("%s ist gültig und hat Einsätze im Stück", (_, s) => {
    expect(GROOVES.some(g => g.id === s.groove)).toBe(true);
    const gesamt = schritteGesamt(s);
    for (const st of s.stimmen) {
      expect(st.noten.length).toBeGreaterThan(0);
      for (const n of st.noten) {
        expect(n[0]).toBeLessThan(gesamt);
        expect(n[0] + n[2]).toBeLessThanOrEqual(gesamt);
        expect(gueltig(st.art, n[1]), `${st.name}: ${n[1]}`).toBe(true);
      }
    }
    expect(new Set(s.stimmen.map(x => x.id)).size).toBe(s.stimmen.length);
    expect(s.stimmen.every(x => /^[a-z0-9-]{1,24}$/.test(x.id))).toBe(true);
    expect(JSON.stringify(s).length).toBeLessThan(64000);
  });
});

describe("Grooves", () => {
  it("jeder Groove außer »aus« macht in einem 4/4-Takt etwas", () => {
    for (const g of GROOVES) {
      let n = 0;
      for (let schlag = 0; schlag < 4; schlag++) for (let sub = 0; sub < 4; sub++) n += grooveSchlaege(g.id, schlag, sub, 4).length;
      if (g.id === "aus") expect(n).toBe(0);
      else expect(n).toBeGreaterThan(3);
    }
  });
});
