/** Blatt »Verdauung«: Stationen wählen, Reihenfolge, Zotten umschalten, Labor bis zum Ende. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Verdauung from "@/components/anatomie/organe/Verdauung";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import { STATIONEN } from "@/lib/anatomie/verdauung/weg";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
const melden = vi.hoisted(() => ({ geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() }));
vi.mock("@/hooks/useSimStand", () => ({ useSimMelden: () => melden }));

const bewegung = (wenig: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: wenig, addEventListener() {}, removeEventListener() {} }));
beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  bewegung(false);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); bewegung(false); });

const knopf = (name: string | RegExp) => screen.getByRole("button", { name });

describe("Weg der Nahrung", () => {
  it("die Stationen lassen sich antippen; der Dünndarm wird einmal gemeldet", () => {
    render(<Verdauung />);
    expect(screen.getByRole("slider", { name: "Weg des Bissens" })).toBeTruthy();
    fireEvent.click(knopf("5 Dünndarm"));
    fireEvent.click(knopf("Glatte Wand"));
    expect(screen.getByRole("img", { name: "Nahaufnahme: Dünndarm, glatte Wand" })).toBeTruthy();
    fireEvent.click(knopf("3 Magen"));
    fireEvent.click(knopf("5 Dünndarm"));
    expect(melden.erkundet.mock.calls.filter(c => c[1] === "verdauung")).toHaveLength(1);
  });

  it("der Wechsel ins Labor verliert nichts und meldet nicht doppelt", () => {
    render(<Verdauung />);
    fireEvent.click(knopf("5 Dünndarm"));
    fireEvent.click(knopf("Verdauungslabor"));
    expect(screen.queryByRole("button", { name: "5 Dünndarm" })).toBeNull();
    fireEvent.click(knopf("Weg der Nahrung"));
    expect(knopf("5 Dünndarm").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(knopf("5 Dünndarm"));
    expect(melden.erkundet.mock.calls.filter(c => c[1] === "verdauung")).toHaveLength(1);
  });

  it("bei wenig Bewegung nur durch Antippen", () => {
    bewegung(true);
    render(<Verdauung />);
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.queryByRole("button", { name: "▶ Abspielen" })).toBeNull();
    fireEvent.click(knopf("6 Dickdarm"));
    expect(screen.getByText(/9 Liter Wasser/)).toBeTruthy();
  });

  it("die richtige Reihenfolge wird gemeldet", () => {
    render(<Verdauung />);
    const spiel = within(screen.getByRole("region", { name: "Reihenfolge" }));
    for (const s of STATIONEN) fireEvent.click(spiel.getByRole("button", { name: s.name }));
    expect(melden.geloest).toHaveBeenCalledWith("nahrungsweg", true, expect.any(String));
  });
});

describe("Verdauungslabor", () => {
  it("alle drei Nährstoffe zerlegt: einmal gelöst; Neu füllen setzt zurück", () => {
    bewegung(true);
    render(<Verdauung />);
    fireEvent.click(knopf("Verdauungslabor"));
    const alle = () => within(screen.getByRole("group", { name: /Säfte/ })).getAllByRole("button").forEach(b => fireEvent.click(b));
    for (const stoff of ["Stärke", "Eiweiß", "Fett"]) {
      expect(melden.geloest).not.toHaveBeenCalled();
      fireEvent.click(knopf(stoff));
      alle();
      expect(screen.getByText(/Passt durch die Darmwand/)).toBeTruthy();
    }
    expect(melden.geloest).toHaveBeenCalledTimes(1);
    expect(melden.geloest).toHaveBeenCalledWith("verdauungslabor", true, "Stärke, Eiweiß und Fett vollständig zerlegt");
    fireEvent.click(knopf("Neu füllen"));
    expect(screen.queryByText(/Passt durch die Darmwand/)).toBeNull();
  });

  it("nennt Enzymnamen erst ab Klasse 8", () => {
    render(<Verdauung />);
    fireEvent.click(knopf("Verdauungslabor"));
    fireEvent.click(knopf(/Speichel \(Mund\)/));
    expect(screen.queryByText(/Amylase\./)).toBeNull();
    cleanup();
    render(<Einstellungen.Provider value={{ namen: "alltag", klasse: 8 }}><Verdauung /></Einstellungen.Provider>);
    fireEvent.click(knopf("Verdauungslabor"));
    fireEvent.click(knopf(/Speichel \(Mund\)/));
    expect(screen.getByText(/Amylase\./)).toBeTruthy();
  });
});
