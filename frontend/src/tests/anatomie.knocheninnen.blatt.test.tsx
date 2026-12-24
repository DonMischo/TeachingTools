/** Das Blatt »Knochen innen«: vier Stufen, Prüfbank, Heilung, Fragen. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import KnochenInnen from "@/components/anatomie/skelett/KnochenInnen";
import { FRAGEN } from "@/lib/anatomie/knocheninnen/fragen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const klick = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const stelle = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });

describe("Knochen innen", () => {
  it("zeigt beide Knochenarten und die Kraftlinien", () => {
    render(<KnochenInnen />);
    expect(screen.getByRole("img", { name: /Oberschenkelknochen/ })).toBeTruthy();
    klick("Kraftlinien");
    expect(screen.getByText(/Gelb und durchgezogen/)).toBeTruthy();
    klick("Plattenknochen");
    expect(screen.getByRole("img", { name: /Schädeldach/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kraftlinien" })).toBeNull();
  });

  it("die Probe bricht über ihrer Grenze und bleibt kaputt, bis eine neue liegt", () => {
    render(<KnochenInnen />);
    klick("3 Hart und biegsam");
    stelle("Gewicht", 90);
    expect(screen.getByRole("img", { name: /zerbrochen/ })).toBeTruthy();
    stelle("Gewicht", 0);
    expect(screen.getByRole("img", { name: /zerbrochen/ })).toBeTruthy();
    klick("Neue Probe einlegen");
    expect(screen.getByRole("img", { name: /, ganz/ })).toBeTruthy();
    klick("ohne Kalk");
    stelle("Gewicht", 100);
    expect(screen.getByRole("img", { name: /ohne Kalk, ganz/ })).toBeTruthy();
  });

  it("der Zeitregler benennt die Phase, die Reihenfolge hat sechs kurze Schritte", () => {
    render(<KnochenInnen />);
    klick("4 Ein Bruch heilt");
    stelle("Zeit", 50);
    expect(screen.getByRole("slider", { name: "Zeit" }).getAttribute("aria-valuetext")).toBe("Harter Kallus");
    const schritte = screen.getByRole("region", { name: "Reihenfolge" }).querySelectorAll("button");
    expect(schritte.length).toBe(6);
    for (const s of schritte) expect(s.textContent!.length).toBeLessThanOrEqual(28);
  });

  it("die Fragen melden mit Hinweis und Begründung zurück", () => {
    render(<KnochenInnen />);
    klick(FRAGEN[0].antworten[0]);
    expect(screen.getByText(/Noch nicht/)).toBeTruthy();
    klick(FRAGEN[0].antworten[1]);
    expect(screen.getByText(`Richtig. ${FRAGEN[0].grund}`)).toBeTruthy();
  });
});
