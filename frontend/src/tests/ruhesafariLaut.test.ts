import { describe, expect, it } from "vitest";
import {
  anzeigeAnteil, filterKette, Glaetter, Grundrauschen, Messer, grenzeFuer, kalibriere, pegelAus, PEGEL_BASIS, relativ, type Analysator,
} from "@/lib/ruhesafari/laut";
import { bereinigen, exportieren, importieren, standard } from "@/lib/ruhesafari/einstellungen";

/** Ein Analysator, der Sinus-Puffer mit wählbarer Amplitude liefert. */
function falscherAnalysator() {
  let amplitude = 0;
  const a: Analysator & { setze(x: number): void } = {
    fftSize: 256,
    getFloatTimeDomainData(ziel) {
      for (let i = 0; i < ziel.length; i++) ziel[i] = amplitude * Math.SQRT2 * Math.sin((2 * Math.PI * i) / 32);
    },
    setze(x) { amplitude = x; },
  };
  return a;
}

describe("Ruhe-Safari: Pegel", () => {
  it("rechnet RMS in dBFS + 100", () => {
    expect(pegelAus(new Float32Array(64).fill(0.1))).toBeCloseTo(80);
    expect(pegelAus(new Float32Array(64))).toBe(0);
    expect(pegelAus(new Float32Array(64).fill(1))).toBeCloseTo(100);
  });

  it("glättet über ein Zeitfenster", () => {
    const g = new Glaetter(1000);
    g.neu(0, 10);
    g.neu(500, 30);
    expect(g.wert()).toBe(20);
    expect(g.neu(1600, 50)).toBe(50);
  });

  it("ein einzelnes Husten hebt das Mittel kaum (gemockter Analysator)", () => {
    const a = falscherAnalysator();
    const m = new Messer(a, 2000);
    let glatt = 0;
    let rohMax = 0;
    for (let t = 0; t <= 4000; t += 100) {
      a.setze(t === 3000 ? 0.3 : 0.001); // RMS 0.001 = Pegel 40, Husten = Pegel ~90
      const w = m.messen(t);
      glatt = w.glatt;
      rohMax = Math.max(rohMax, w.roh);
      if (t === 3000) expect(w.glatt).toBeLessThan(grenzeFuer("stumm", { kalibrierung: null }));
    }
    expect(rohMax).toBeGreaterThan(85);
    expect(glatt).toBeLessThan(45);
  });

  it("anhaltender Lärm hebt das Mittel über die Grenze", () => {
    const a = falscherAnalysator();
    const m = new Messer(a, 2000);
    a.setze(0.05);
    let glatt = 0;
    for (let t = 0; t <= 3000; t += 100) glatt = m.messen(t).glatt;
    expect(glatt).toBeGreaterThan(grenzeFuer("partner", { kalibrierung: null }));
  });

  it("kalibriert über den Median und setzt Grenzen relativ zum Raum", () => {
    expect(kalibriere([30, 31, 90, 32, 29])).toBe(31);
    expect(kalibriere([])).toBeNull();
    expect(grenzeFuer("stumm", { kalibrierung: 31 })).toBe(37);
    expect(grenzeFuer("partner", { kalibrierung: 31 })).toBe(51);
    expect(grenzeFuer(58, { kalibrierung: 31 })).toBe(58);
  });
});

describe("Ruhe-Safari: Störgeräusche", () => {
  it("das Grundrauschen ist das untere Zehntel der letzten zwei Minuten", () => {
    const g = new Grundrauschen();
    let boden = 0;
    // 30 s Stille bei 40, dann 30 s Reden bei 60
    for (let t = 0; t <= 60_000; t += 200) boden = g.neu(t, t < 30_000 ? 40 : 60);
    expect(boden).toBe(40);
  });

  it("vergisst alte Stille nach dem Fenster (anderer Raum, Lüfter an)", () => {
    const g = new Grundrauschen(10_000);
    let boden = 0;
    for (let t = 0; t <= 30_000; t += 200) boden = g.neu(t, t < 10_000 ? 30 : 45);
    expect(boden).toBe(45);
  });

  it("Stille liegt nach dem Abzug bei der Basis, Lautes darüber", () => {
    expect(relativ(42, 42)).toBe(PEGEL_BASIS);
    expect(relativ(40, 42)).toBe(PEGEL_BASIS);
    expect(relativ(57, 42)).toBe(PEGEL_BASIS + 15);
  });

  it("mit Grundrauschen gelten die Ziele relativ zur Stille", () => {
    const cfg = { kalibrierung: 50, rauschfilter: { grundrauschen: true } };
    expect(grenzeFuer("stumm", cfg)).toBe(PEGEL_BASIS + 6);
    expect(grenzeFuer("partner", { ...cfg, rauschfilter: { grundrauschen: false } })).toBe(70);
  });

  it("der Balken beginnt bei Stille", () => {
    expect(anzeigeAnteil(PEGEL_BASIS)).toBeLessThan(0.1);
    expect(anzeigeAnteil(95)).toBe(1);
    expect(anzeigeAnteil(10)).toBe(0);
  });

  it("Filter: Brummen = Hochpass, Sprache = Band 300–3400 Hz", () => {
    expect(filterKette("aus")).toEqual([]);
    expect(filterKette("brummen")).toEqual([{ type: "highpass", frequency: 150 }]);
    expect(filterKette("sprache").map(f => f.frequency)).toEqual([300, 3400]);
  });

  it("der Messer liefert das Grundrauschen mit (gemockter Analysator)", () => {
    const a = falscherAnalysator();
    const m = new Messer(a, 1000);
    a.setze(0.001);
    let w = m.messen(0);
    for (let t = 100; t <= 5000; t += 100) w = m.messen(t);
    expect(w.boden).toBeCloseTo(40, 0);
    expect(relativ(w.glatt, w.boden)).toBeCloseTo(PEGEL_BASIS, 0);
  });
});

describe("Ruhe-Safari: Einstellungen", () => {
  it("füllt Fehlendes mit Vorgaben und begrenzt Werte", () => {
    const e = bereinigen({ karenzS: 999, stil: "aquarell", nachsicht: { an: true } });
    expect(e.karenzS).toBe(30);
    expect(e.stil).toBe("svg");
    expect(e.nachsicht).toEqual({ an: true, anzahl: 2, fensterMin: 5 });
    expect(e.erholungS).toBe(15);
  });

  it("übernimmt die alte »selteneChance« als Chance für selten", () => {
    expect(bereinigen({ selteneChance: 0.2 }).chancen).toEqual({ ungewoehnlich: 0.25, selten: 0.2, episch: 0.02 });
    expect(bereinigen({}).rauschfilter).toEqual({ band: "sprache", grundrauschen: true, browser: false });
  });

  it("»ohne Zeitlimit« bleibt erhalten", () => {
    expect(bereinigen({ minuten: null }).minuten).toBeNull();
  });

  it("Export und Import ergeben dieselben Einstellungen, ohne das Mikrofon", () => {
    const e = { ...standard(), karenzS: 5, mikrofonId: "geraet-a", phasenAn: true };
    const text = exportieren(e);
    expect(text).not.toContain("geraet-a");
    const zurueck = importieren(text, { ...standard(), mikrofonId: "geraet-b" });
    expect(zurueck).toEqual({ ...e, mikrofonId: "geraet-b" });
  });

  it("lehnt fremde Dateien mit einer deutschen Meldung ab", () => {
    expect(() => importieren("{kaputt", standard())).toThrow(/kein gültiges JSON/);
    expect(() => importieren('{"karenzS": 3}', standard())).toThrow(/keine Einstellungen/);
  });
});
