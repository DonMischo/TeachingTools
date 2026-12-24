/** Die fünf Experimentierblätter zum Auge: öffnen, ablesen, prüfen, melden. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import BlinderFleck from "@/components/anatomie/auge/BlinderFleck";
import Brille from "@/components/anatomie/auge/Brille";
import Farbsehen from "@/components/anatomie/auge/Farbsehen";
import HellDunkel from "@/components/anatomie/auge/HellDunkel";
import NahUndFern from "@/components/anatomie/auge/NahUndFern";
import { SimMelden } from "@/hooks/useSimStand";
import { simuliere } from "@/lib/anatomie/auge/farbsehen";
import { punkteTafel, TAFEL_FORM, TAFEL_GRUND } from "@/lib/anatomie/auge/farbbilder";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

function oeffne(Blatt: () => React.ReactNode) {
  const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
  render(<SimMelden.Provider value={melden}><Blatt /></SimMelden.Provider>);
  return melden;
}
const regler = (name: string) => screen.getByRole("slider", { name });
const stelle = (name: string, wert: number) => fireEvent.change(regler(name), { target: { value: String(wert) } });
const knopf = (name: string | RegExp) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });

describe("Nah und fern", () => {
  it("der Abstand ändert die Ablesung, gemeldet wird nur einmal", () => {
    const melden = oeffne(NahUndFern);
    stelle("Abstand der Kerze", 100);
    expect(screen.getAllByText("sehr weit weg").length).toBeGreaterThan(0);
    expect(screen.getByText("entspannt")).toBeTruthy();
    stelle("Abstand der Kerze", 0);
    expect(screen.getByText("angespannt")).toBeTruthy();
    expect(screen.getByText(/Zu nah!/)).toBeTruthy();
    expect(melden.erkundet).toHaveBeenCalledTimes(1);
  });
  it("Aufgabe: erst unscharf mit Tipp, dann scharf", () => {
    const melden = oeffne(NahUndFern);
    knopf("40 cm");
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("schaerfe", false, expect.stringContaining("unscharf"));
    expect(screen.getByText(/hinter der Netzhaut treffen/)).toBeTruthy();
    stelle("Brechkraft der Linse", 2.5);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("schaerfe", true, expect.any(String));
  });
});

describe("Brille", () => {
  it("falsche Brille gibt einen Tipp, die richtige wird gemeldet", () => {
    const melden = oeffne(Brille);
    stelle("Brille", 2);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("brille", false, expect.any(String));
    expect(screen.getByText(/mehr Minus/)).toBeTruthy();
    stelle("Brille", -3.75);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("brille", true, expect.stringContaining("Auge A"));
    expect(screen.getByText(/ist kurzsichtig/)).toBeTruthy();
  });
  it("das kurze Auge braucht eine Sammellinse", () => {
    const melden = oeffne(Brille);
    knopf("Auge C");
    expect(screen.getByText(/nur mit Anstrengung/)).toBeTruthy();
    stelle("Brille", 3.5);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("brille", true, expect.any(String));
  });
});

describe("Weitere Blätter", () => {
  it("Hell und dunkel: die Pupille folgt", () => {
    oeffne(HellDunkel);
    knopf("Sternennacht");
    expect(screen.getByText("7,6 mm")).toBeTruthy();
    knopf("Sonne am Strand");
    expect(screen.getByText("2,2 mm")).toBeTruthy();
    knopf(/Taschenlampe/);
  });
  it("Blinder Fleck: meldet den Fund", () => {
    const melden = oeffne(BlinderFleck);
    knopf("linkes Auge testen");
    knopf("Punkt ist weg!");
    expect(melden.erkundet).toHaveBeenCalledWith("Blinden Fleck gefunden", "fleck");
  });
  it("Farbsehen: Sehart wählen und Tafel auflösen", () => {
    oeffne(Farbsehen);
    expect(screen.getByText(/Das ist kein Sehtest/)).toBeTruthy();
    knopf(/Rotblindheit/);
    expect(screen.getByText("L fehlt")).toBeTruthy();
    knopf("Auflösen");
    expect(screen.getByText("Versteckt ist ein Herz.")).toBeTruthy();
  });
  it("in der Punktetafel sehen Form und Grund bei Grünschwäche gleich aus, sonst nicht", () => {
    const px = (h: string) => new Uint8ClampedArray([1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).concat(255));
    TAFEL_GRUND.forEach((g, i) => {
      const abstand = (a: Uint8ClampedArray, b: Uint8ClampedArray) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      expect(abstand(px(g), px(TAFEL_FORM[i]))).toBeGreaterThan(60);
      expect(abstand(simuliere(px(g), "deutan"), simuliere(px(TAFEL_FORM[i]), "deutan"))).toBeLessThan(5);
    });
    expect(punkteTafel("stern").breite).toBe(192);
  });
});
