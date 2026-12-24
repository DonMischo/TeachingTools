/** Das Blatt »Nervenzelle«: drei Stufen, Reiz, Synapse, Aufgaben. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Nervenzelle from "@/components/anatomie/adern/Nervenzelle";
import { Einstellungen, STANDARD } from "@/components/anatomie/Einstellungen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  // wenig Bewegung: Es läuft nichts von selbst, die Knöpfe springen.
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Nervenzelle", () => {
  it("Aufbau: ein Teileknopf öffnet die Karte", () => {
    render(<Nervenzelle />);
    klick("Axonhügel");
    expect(screen.getByRole("region", { name: "Gewähltes Teil" })).toBeTruthy();
  });

  it("Erregung: unter der Schwelle kein Impuls, darüber mehr Zacken bei mehr Reiz", () => {
    render(<Nervenzelle />);
    klick("2 Erregung");
    const reiz = screen.getByRole("slider", { name: "Reiz" });
    fireEvent.change(reiz, { target: { value: "3" } });
    klick("Einmal reizen");
    expect(screen.getByText("Unter der Schwelle: kein Impuls")).toBeTruthy();
    expect(screen.getByRole("img", { name: "kein Impuls" })).toBeTruthy();
    fireEvent.change(reiz, { target: { value: "10" } });
    expect(screen.getByRole("img", { name: "10 gleich hohe Zacken" })).toBeTruthy();
    expect(screen.getByRole("table").textContent).toContain("10 ms");
    expect(screen.getByRole("table").textContent).toContain("1 s");
    expect(screen.queryByText("+30 mV")).toBeNull();
  });

  it("Millivolt nur in Klasse 10", () => {
    render(<Einstellungen.Provider value={{ ...STANDARD, klasse: 10 }}><Nervenzelle /></Einstellungen.Provider>);
    klick("2 Erregung");
    expect(screen.getByText("+30 mV")).toBeTruthy();
  });

  it("Synapse: ein Impuls lässt die nächste Zelle feuern, besetzte Empfänger verhindern es", () => {
    render(<Nervenzelle />);
    klick("3 Synapse");
    expect(screen.getByText("Nächste Zelle feuert nicht")).toBeTruthy();
    klick("Impuls schicken");
    expect(screen.getByText("✓ Nächste Zelle feuert")).toBeTruthy();
    klick("besetzt die Empfänger");
    klick("Impuls schicken");
    for (let i = 0; i < 10; i++) klick("⏭ Schritt");
    expect(screen.getByText("Nächste Zelle feuert nicht")).toBeTruthy();
  });
});
