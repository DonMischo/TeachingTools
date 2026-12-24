/** Das Blatt »Fortpflanzung«: drei Stufen, Regler, Austausch, Meldung nach einem Zyklus. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Fortpflanzung from "@/components/anatomie/organe/Fortpflanzung";

const erkundet = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/hooks/useSimStand", () => ({ useSimMelden: () => ({ erkundet, geloest: vi.fn(), gespielt: vi.fn() }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const stelle = (name: string, wert: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: `${wert}` } });

describe("Fortpflanzung", () => {
  it("zeigt beide Organbilder und den Weg mit Stationen", () => {
    render(<Fortpflanzung />);
    klick("Weg der Eizelle");
    expect(screen.getByText(/^Eierstock: Beim Eisprung/)).toBeTruthy();
    klick("⏭ Nächste Station");
    expect(screen.getByText(/^Trichter/)).toBeTruthy();
    klick("männliche Organe");
    expect(screen.getByRole("img", { name: "Männliche Geschlechtsorgane im Schnitt" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Weg der Spermien" })).toBeTruthy();
    expect(screen.getByText(/intergeschlechtlich/)).toBeTruthy();
  });

  it("meldet einmal, wenn der Zyklus bis zum Ende durchgespielt ist", () => {
    render(<Fortpflanzung />);
    klick("2 Zyklus");
    erkundet.mockClear();
    klick("mit Befruchtung");
    stelle("Tag", 14);
    expect(erkundet).not.toHaveBeenCalledWith("Einen Zyklus durchgespielt", "fortpflanzung");
    stelle("Tag", 28);
    stelle("Tag", 27);
    stelle("Tag", 28);
    expect(erkundet.mock.calls.filter(c => c[1] === "fortpflanzung")).toHaveLength(1);
    expect(screen.getByText(/Die Blutung bleibt aus/)).toBeTruthy();
    stelle("Länge des Zyklus", 21);
    expect(screen.getByText("Tag 7")).toBeTruthy();
    expect(screen.queryByText(/^FSH/)).toBeNull();
  });

  it("vor der Geburt: Werte, Maßstab passend zur Zeichnung und der Austausch", () => {
    render(<Fortpflanzung />);
    klick("3 Vor der Geburt");
    stelle("Wochen nach der Befruchtung", 4);
    expect(screen.getByText("etwa 45 g")).toBeTruthy();
    expect(screen.getByText(/14\. Schwangerschaftswoche/)).toBeTruthy();
    expect(parseFloat(screen.getByTestId("massstab").style.width)).toBeCloseTo((5 * 13 / 260) * 100);
    klick("Austausch ansehen");
    expect(screen.queryByText(/Darum ist Alkohol/)).toBeNull();
    klick("Alkohol");
    expect(screen.getByText(/Darum ist Alkohol/)).toBeTruthy();
  });
});
