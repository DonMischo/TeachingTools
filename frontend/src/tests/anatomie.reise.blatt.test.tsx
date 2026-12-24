/** Blatt »Reise eines Blutkörperchens«: wählen mit Knopf und Taste, liefern, Umweg, Meldungen. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Reise from "@/components/anatomie/adern/Reise";

const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
vi.mock("@/hooks/useSimStand", () => ({ useSimMelden: () => melden }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
// Wenig Bewegung: Das Blutkörperchen springt von Halt zu Halt.
beforeEach(() => vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} })));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const druecke = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const geladen = () => screen.findByRole("img", { name: "Ausschnitt um dein Blutkörperchen" }, { timeout: 10000 });

describe("Reise", () => {
  it("liefert den Sauerstoff ohne Umweg, auch mit den Zifferntasten", async () => {
    render(<Reise />);
    await geladen();
    fireEvent.keyDown(window, { key: "2" });
    druecke(/^3 Schlüsselbein/);
    druecke(/^1 Oberarm/);
    expect(screen.getByText(/Angekommen: linker Bizeps/)).toBeTruthy();
    expect(melden.geloest).toHaveBeenCalledExactlyOnceWith("blutreise", true, "Sauerstoff in den linken Bizeps geliefert");
    expect(screen.getByRole("img", { name: /Nahbild/ })).toBeTruthy();
    druecke(/Zurück zum Herzen/);
    expect(screen.getByText(/Geschafft/)).toBeTruthy();
    expect(screen.getByText(/120 Tage/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "linker Bizeps ✓" })).toBeTruthy();
    expect(melden.erkundet).toHaveBeenCalledExactlyOnceWith("Eine Runde durch den Körper gereist", "blutreise");
    druecke(/Nächster Auftrag/);
    expect(screen.getByText(/den linken Wadenmuskel/)).toBeTruthy();
  });

  it("zählt nach falschem Abbiegen eine zweite Runde und meldet den Umweg", async () => {
    render(<Reise />);
    await geladen();
    druecke(/^1 /);
    expect(screen.getByText(/Hier wolltest du nicht hin/)).toBeTruthy();
    expect(screen.getByText(/Umdrehen kann/)).toBeTruthy();
    expect(melden.geloest).not.toHaveBeenCalled();
    druecke(/Zurück zum Herzen/);
    expect(screen.getByText("Runde 2")).toBeTruthy();
    druecke(/^2 /);
    druecke(/^3 /);
    druecke(/^1 /);
    expect(melden.geloest).toHaveBeenCalledExactlyOnceWith("blutreise", false, "Sauerstoff in den linken Bizeps geliefert mit 1 Umweg");
  });

  it("vergisst den Umweg auch nach »Von vorn« nicht", async () => {
    render(<Reise />);
    await geladen();
    druecke(/^1 /);
    druecke(/Von vorn/);
    expect(screen.getByText("Runde 2")).toBeTruthy();
    druecke(/^2 /);
    druecke(/^3 /);
    druecke(/^1 /);
    expect(melden.geloest).toHaveBeenCalledExactlyOnceWith("blutreise", false, "Sauerstoff in den linken Bizeps geliefert mit 1 Umweg");
  });

  it("fährt mit Bewegung von selbst und lässt sich vorspulen", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    render(<Reise />);
    await geladen();
    druecke(/^2 /);
    expect(screen.queryByRole("button", { name: /^1 / })).toBeNull();
    expect(screen.getByRole("button", { name: /Pause/ })).toBeTruthy();
    druecke(/Schneller/);
    expect(screen.getByRole("button", { name: /^4 / })).toBeTruthy();
  });
});
