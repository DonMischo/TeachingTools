/** Blatt »Kamera und Auge«: Zahlen, Strahlengang, Foto und Aufgabe. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import KameraAuge from "@/components/anatomie/linse/KameraAuge";
import { SimMelden } from "@/hooks/useSimStand";
import { KASTEN, SENSOR_X, strahlengang, zeichneFoto, zeichneGeraet } from "@/lib/anatomie/linse/geraete";
import { AUGEN, GLAESER, abweichung, fleck, weichRadius, type Einstellung } from "@/lib/anatomie/linse/geraeteOptik";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const kamera = (hub: number): Einstellung => ({ geraet: "kamera", hub });
const auge = (akk: number, laenge = AUGEN.normal, brille = 0): Einstellung => ({ geraet: "auge", akk, laenge, brille });

describe("Zahlen", () => {
  it("Kamera: Blume scharf bei 12,5 mm, Baum bei 0 mm; das andere ist dann unscharf", () => {
    expect(fleck(kamera(12.5), "blume")).toBeCloseTo(0);
    expect(fleck(kamera(0), "baum")).toBeCloseTo(0);
    expect(weichRadius(kamera(12.5), "baum")).toBeGreaterThan(4);
    expect(weichRadius(kamera(0), "blume")).toBeGreaterThan(4);
  });
  it("Auge: flach für den Baum, runder für die Blume", () => {
    expect(weichRadius(auge(0), "baum")).toBe(0);
    expect(weichRadius(auge(0), "blume")).toBeGreaterThan(4);
    expect(weichRadius(auge(4), "blume")).toBe(0);
    expect(weichRadius(auge(4), "baum")).toBeGreaterThan(4);
  });
  it("fehlsichtig ohne Brille: kurz sieht die Blume, nicht den Baum; weit strengt sich für beides an", () => {
    const stufen = Array.from({ length: 49 }, (_, i) => i / 4);
    const scharfBei = (laenge: number, ziel: "blume" | "baum") => stufen.filter(a => abweichung(auge(a, laenge), ziel) === 0);
    expect(scharfBei(AUGEN.kurz, "blume")).toContain(0.25);
    expect(scharfBei(AUGEN.kurz, "baum")).toEqual([]);
    expect(Math.min(...scharfBei(AUGEN.weit, "baum"))).toBeGreaterThan(2);
    expect(Math.min(...scharfBei(AUGEN.weit, "blume"))).toBeGreaterThan(Math.max(...scharfBei(AUGEN.normal, "blume")) + 2);
  });
  it("kurzsichtig bleibt der Baum unscharf, die Zerstreuungslinse hilft; weitsichtig die Sammellinse", () => {
    expect(abweichung(auge(0, AUGEN.kurz), "baum")).toBe(-1);
    expect(abweichung(auge(0, AUGEN.kurz, GLAESER.zerstreuung), "baum")).toBe(0);
    expect(abweichung(auge(0, AUGEN.weit), "baum")).toBe(1);
    expect(abweichung(auge(0, AUGEN.weit, GLAESER.sammel), "baum")).toBe(0);
  });
});

describe("Bilder", () => {
  it("jedes Strahlenbündel trifft sich in seinem Punkt, scharf heißt auf dem Sensor", () => {
    for (const e of [kamera(0), kamera(12.5), auge(4), auge(0, AUGEN.kurz, GLAESER.zerstreuung)]) {
      const weg = strahlengang(e);
      for (const s of weg.strahlen) {
        const alle = [...s.punkte, ...s.gestrichelt];
        const [a, z] = [alle[alle.length - 2], alle[alle.length - 1]], [fx, fy] = weg.scharf[s.ziel];
        expect(Math.abs((z[0] - a[0]) * (fy - a[1]) - (z[1] - a[1]) * (fx - a[0])) / Math.hypot(z[0] - a[0], z[1] - a[1])).toBeLessThan(0.6);
      }
    }
    expect(strahlengang(kamera(12.5)).scharf.blume[0]).toBeCloseTo(SENSOR_X);
    expect(strahlengang(kamera(12.5)).scharf.baum[0]).toBeLessThan(SENSOR_X - 5);
    expect(strahlengang(kamera(0)).scharf.blume[0]).toBeGreaterThan(SENSOR_X + 5);
  });
  it("die Mittelstrahlen treffen die Netzhaut höchstens 2,6 mm neben der Achse, nicht den blinden Fleck", () => {
    for (const laenge of Object.values(AUGEN)) for (const brille of Object.values(GLAESER)) for (const akk of [0, 4, 6, 12]) {
      for (const s of strahlengang(auge(akk, laenge, brille)).strahlen.filter((_, i) => i % 3 === 1)) {
        const [, y] = s.punkte[s.punkte.length - 1];
        expect(Math.abs(y - KASTEN.mitteY) / KASTEN.pxProMm).toBeLessThanOrEqual(2.6);
      }
    }
  });
  it("Foto: gedreht ist um 180° gedreht, jede Schicht wird für sich weich", () => {
    const a = zeichneFoto({ blume: 0, baum: 6, gedreht: false }), g = zeichneFoto({ blume: 0, baum: 6, gedreht: true });
    const px = (b: typeof a, x: number, y: number) => [...b.farben.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 3)];
    expect(px(g, 159 - 30, 119 - 20)).toEqual(px(a, 30, 20));
    const scharf = zeichneFoto({ blume: 0, baum: 0, gedreht: false });
    expect(px(a, 58, 58)).toEqual(px(scharf, 58, 58));                                       // Blütenmitte bleibt
    expect(a.farben).not.toEqual(scharf.farben);
    expect(zeichneGeraet(auge(0, AUGEN.kurz, GLAESER.zerstreuung)).farben.length).toBe(320 * 160 * 4);
  });
});

describe("Blatt", () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(cleanup);

  const knopf = (name: string | RegExp) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });
  const stelle = (name: string, wert: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(wert) } });

  it("Kamera und Auge: Tipp mit Grund, dann erst Blume, dann Baum", () => {
    const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
    render(<SimMelden.Provider value={melden}><KameraAuge /></SimMelden.Provider>);
    knopf("Prüfen");
    expect(screen.getByText(/hinter dem Sensor: Die Linse muss weiter nach vorn/)).toBeTruthy();
    expect(melden.geloest).toHaveBeenLastCalledWith("kamera-auge", false, expect.any(String));
    stelle("Linse nach vorn", 12.5);
    knopf("Prüfen");
    stelle("Linse nach vorn", 0);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("kamera-auge", true, expect.stringContaining("Kamera"));
    knopf(/Auge$/);
    knopf("Prüfen");
    expect(screen.getByText(/Die Linse muss runder werden/)).toBeTruthy();
    stelle("Wölbung der Linse", 4);
    knopf("Prüfen");
    stelle("Wölbung der Linse", 0);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("kamera-auge", true, expect.stringContaining("Auge"));
    knopf("kurzsichtig");
    stelle("Wölbung der Linse", 0);
    knopf("Prüfen");                                     // die nahe Blume geht ohne Brille
    expect(screen.getByText(/✓ Blume scharf/)).toBeTruthy();
    knopf("Prüfen");
    expect(screen.getByText(/Probiere eine Zerstreuungslinse/)).toBeTruthy();
  });
});
