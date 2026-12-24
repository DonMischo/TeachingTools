/** Gehirn-Blatt: Stationen weitergehen, Spiel, Rindenkarte und Stoß. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Gehirn from "@/components/anatomie/adern/Gehirn";
import { SITUATIONEN, TAETIGKEITEN } from "@/lib/anatomie/gehirn/arbeit";
import { FRAGEN } from "@/lib/anatomie/gehirn/fragen";
import { name, teil } from "@/lib/anatomie/teile";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
vi.mock("@/hooks/useSimStand", () => ({ useSimMelden: () => melden }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const knopf = (n: string | RegExp) => screen.getByRole("button", { name: n });

describe("Blatt Gehirn", () => {
  it("meldet eine verfolgte Tätigkeit genau einmal", () => {
    render(<Gehirn />);
    for (let i = 1; i < TAETIGKEITEN[0].stationen.length; i++) fireEvent.click(knopf("Weiter ▶"));
    fireEvent.click(knopf("◀ Zurück"));
    fireEvent.click(knopf("Weiter ▶"));
    expect(melden.erkundet).toHaveBeenCalledTimes(1);
  });

  it("Spiel: falsche Antwort gibt einen Hinweis, mit einem Fehler gilt es als gelöst", () => {
    render(<Gehirn />);
    fireEvent.click(knopf(/Spiel:/));
    const liste = () => within(screen.getByRole("group", { name: "Stellen und Teile" }));
    const tippe = (id: string) => fireEvent.click(liste().getByRole("button", { name: name(teil(id), "alltag") }));
    tippe("cerebellum");
    expect(screen.getByText(new RegExp(SITUATIONEN[0].hinweis))).toBeTruthy();
    for (const s of SITUATIONEN) tippe(s.teil);
    expect(melden.geloest).toHaveBeenCalledWith("gehirn", true, expect.any(String));
  });

  it("Karte und Stoß reagieren auf die Wahl", () => {
    render(<Gehirn />);
    fireEvent.click(knopf("2 Fühlen und Bewegen"));
    fireEvent.click(knopf("Lippen"));
    expect(screen.getByRole("img", { name: /hervorgehoben: Lippen/ })).toBeTruthy();
    fireEvent.click(knopf("3 Gut verpackt"));
    fireEvent.click(knopf("ohne Hirnwasser"));
    fireEvent.click(knopf("Stoß"));
    expect(screen.getByText("Ohne Hirnwasser stößt das Gehirn an den Knochen.")).toBeTruthy();
  });

  it("die richtigen Antworten stehen nicht alle an derselben Stelle", () => {
    expect(new Set(FRAGEN.map(f => f.richtig)).size).toBeGreaterThan(1);
    for (const f of FRAGEN) expect(f.falsch[f.richtig]).toBe("");
  });
});
