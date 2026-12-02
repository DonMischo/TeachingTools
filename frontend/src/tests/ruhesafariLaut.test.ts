import { describe, expect, it } from "vitest";
import { Glaetter, Messer, grenzeFuer, kalibriere, pegelAus, type Analysator } from "@/lib/ruhesafari/laut";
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

describe("Ruhe-Safari: Einstellungen", () => {
  it("füllt Fehlendes mit Vorgaben und begrenzt Werte", () => {
    const e = bereinigen({ karenzS: 999, stil: "aquarell", nachsicht: { an: true } });
    expect(e.karenzS).toBe(30);
    expect(e.stil).toBe("svg");
    expect(e.nachsicht).toEqual({ an: true, anzahl: 2, fensterMin: 5 });
    expect(e.erholungS).toBe(15);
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
