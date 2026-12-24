/** Das Blatt »Niere«: drei Stufen, Regler, Zählung, Fragen. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Niere from "@/components/anatomie/organe/Niere";
import { FRAGEN } from "@/lib/anatomie/niere/fragen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const gefiltert = () => Number(screen.getByRole("row", { name: /^Wasser/ }).querySelectorAll("td")[0].textContent);

describe("Niere", () => {
  it("zeigt die Harnwege, sobald das Bild geladen ist, ohne Trinkregler", async () => {
    render(<Niere />);
    expect(await screen.findByRole("img", { name: "Harnwege" })).toBeTruthy();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("Schritt 3: Schritt-Knopf zählt weiter, der Regler ändert das Glas", () => {
    render(<Niere />);
    fireEvent.click(screen.getByRole("button", { name: "3 Ein Nephron" }));
    expect(screen.getByRole("list", { name: "Legende" })).toBeTruthy();
    const vorher = gefiltert();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "⏭ Schritt" })); });
    expect(gefiltert()).toBeGreaterThan(vorher);
    fireEvent.change(screen.getByRole("slider", { name: "Wie viel hast du getrunken?" }), { target: { value: "4" } });
    expect(screen.getByRole("img", { name: "Glas mit Urin: viel und hell" })).toBeTruthy();
  });

  it("die Fragen melden mit Hinweis und Begründung zurück", () => {
    render(<Niere />);
    fireEvent.click(screen.getByRole("button", { name: FRAGEN[0].antworten[1] }));
    expect(screen.getByText(/Noch nicht/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: FRAGEN[0].antworten[0] }));
    expect(screen.getByText(`Richtig. ${FRAGEN[0].grund}`)).toBeTruthy();
  });
});
