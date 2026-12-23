/** Die drei Blätter zur optischen Bank: bedienen, einmal begründet falsch, dann lösen. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import BildBauen from "@/components/anatomie/linse/BildBauen";
import Schaerfe from "@/components/anatomie/linse/Schaerfe";
import ZweiLinsen from "@/components/anatomie/linse/ZweiLinsen";
import { SimMelden } from "@/hooks/useSimStand";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null); });

function oeffne(Blatt: () => React.ReactNode) {
  const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
  render(<SimMelden.Provider value={melden}><Blatt /></SimMelden.Provider>);
  return melden;
}
const stelle = (name: string, wert: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(wert) } });
const knopf = (name: string | RegExp) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });
const taste = (key: string, mal = 1) => {
  for (let i = 0; i < mal; i++) fireEvent.keyDown(screen.getByRole("group", { name: /Zeichenfläche/ }), { key });
};

describe("Zwei Linsen", () => {
  it("Wölbung ändert f, die Zerstreuungslinse hat ein negatives f", () => {
    const melden = oeffne(ZweiLinsen);
    stelle("Wölbung der Linse", 12);
    expect(screen.getByText("f = 5 cm")).toBeTruthy();
    knopf("Zerstreuungslinse");
    expect(screen.getByText("f = −5 cm")).toBeTruthy();
    expect(melden.erkundet).toHaveBeenCalledTimes(1);
  });
  it("Brennweite messen: erst ein begründeter Hinweis, dann richtig", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);          // f = 5,5 cm
    const melden = oeffne(ZweiLinsen);
    knopf("Aufgabe starten");
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("brennweite", false, expect.any(String));
    expect(screen.getByText(/schon vor dem Schirm getroffen/)).toBeTruthy();
    stelle("Schirm hinter der Linse", 5.5);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("brennweite", true, expect.any(String));
  });
});

describe("Bild bauen", () => {
  it("Zeig es mir: drei Strahlen nacheinander", () => {
    oeffne(BildBauen);
    knopf("Weiter");
    expect(screen.getByText(/^Parallelstrahl:/)).toBeTruthy();
    knopf("Weiter");
    expect(screen.getByText(/entsteht das Bild/)).toBeTruthy();
    knopf("Weiter");
    expect(screen.getByText(/^Brennpunktstrahl:/)).toBeTruthy();
  });
  it("Selbst zeichnen mit der Tastatur: Grund, zwei Strahlen, Bildpunkt", () => {
    const melden = oeffne(BildBauen);       // g = 18 cm, f = 8 cm
    knopf("Selbst zeichnen");
    taste("ArrowDown", 10);                 // 5°
    taste("Enter");
    expect(screen.getByText(/genau waagerecht/)).toBeTruthy();
    taste("ArrowDown", 5);                  // 0°: Parallelstrahl
    taste("Enter");
    expect(screen.getByRole("status").textContent).toContain("Parallelstrahl");
    taste("Enter");                         // 15° stimmt hinten nicht
    expect(screen.getByText(/durch den Brennpunkt F′/)).toBeTruthy();
    taste("ArrowDown", 52);                 // -37°
    taste("Enter");
    taste("ArrowDown", 33);                 // -18°: Mittelpunktstrahl
    taste("Enter");
    taste("ArrowDown", 33);
    taste("Enter");
    expect(screen.getByText(/Tippe jetzt/)).toBeTruthy();
    taste("Enter");
    expect(melden.geloest).toHaveBeenLastCalledWith("strahlen", false, expect.any(String));
    taste("ArrowRight", 17);
    taste("ArrowDown", 10);
    taste("Enter");
    expect(melden.geloest).toHaveBeenLastCalledWith("strahlen", true, expect.any(String));
    expect(screen.getByText(/Getroffen!/)).toBeTruthy();
  });
});

describe("Scharf oder unscharf", () => {
  it("Fälle und Lupe: ein Fall stellt den Schirm gleich scharf", () => {
    oeffne(Schaerfe);
    const schirm = () => screen.getByRole("slider", { name: "Schirm hinter der Linse" }).getAttribute("value");
    expect(schirm()).toBe("12");            // Start: weiter als 2f, scharf
    knopf("zwischen f und 2f");
    expect(schirm()).toBe("24");
    expect(screen.queryByRole("slider", { name: /Linse verschieben/ })).toBeNull();
    knopf("bei f");
    expect(screen.getAllByText("kein Bild").length).toBe(2);
    knopf("näher als f");
    expect(schirm()).toBe("20");
    knopf(/Durch die Linse schauen/);
    expect(screen.getByRole("img", { name: "Blick durch die Linse" })).toBeTruthy();
  });
  it("Aufgabe: Schirm scharf stellen", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);          // g = 12, f = 8, also b = 24
    const melden = oeffne(Schaerfe);
    knopf("Aufgabe starten");
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("scharf", false, expect.any(String));
    expect(screen.getByText(/erst hinter dem Schirm/)).toBeTruthy();
    stelle("Schirm hinter der Linse", 24);
    knopf("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("scharf", true, expect.any(String));
  });
});
