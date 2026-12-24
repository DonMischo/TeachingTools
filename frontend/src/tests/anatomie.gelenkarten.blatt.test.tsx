/** Blatt »Gelenkarten«: Regler je Art, Vorführen bei wenig Bewegung, Zuordnungsaufgabe. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Gelenkarten from "@/components/anatomie/skelett/Gelenkarten";
import { art, AUFGABEN } from "@/lib/anatomie/gelenk/arten";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const bewegung = (wenig: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: wenig, addEventListener() {}, removeEventListener() {} }));
beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  bewegung(false);
});
afterEach(cleanup);

// Die Chips stehen vor der Zuordnungsaufgabe, die dieselben Namen trägt.
const klick = (n: string) => fireEvent.click(screen.getAllByRole("button", { name: n })[0]);

describe("Gelenkarten", () => {
  it("je Art so viele Regler wie Achsen, gesperrte Bewegungen mit Grund", () => {
    render(<Gelenkarten />);
    expect(screen.getAllByRole("slider")).toHaveLength(3);
    klick("Scharniergelenk");
    expect(screen.getAllByRole("slider")).toHaveLength(1);
    expect(screen.getByText("Die Rolle liegt in einer Rinne.", { exact: false })).toBeTruthy();
  });

  it("bei wenig Bewegung springt Vorführen durch die Endstellungen", () => {
    bewegung(true);
    render(<Gelenkarten />);
    klick("Zapfengelenk");
    const wert = () => screen.getByRole("slider").getAttribute("aria-valuetext");
    const gesehen = [1, 2, 3].map(() => { klick("▶ Vorführen"); return wert(); });
    expect(gesehen).toEqual(["60°", "-60°", "0°"]);
    bewegung(false);
  });

  it("die Körperbeispiele öffnen die Karte zum Knochen", () => {
    render(<Gelenkarten />);
    fireEvent.click(within(screen.getByRole("region", { name: "Hier im Körper" })).getAllByRole("button")[0]);
    expect(screen.getByRole("region", { name: "Gewähltes Teil" })).toBeTruthy();
  });

  it("Zuordnen mit Begründung bis zum Ende, dann von vorn", () => {
    render(<Gelenkarten />);
    const aufgabe = within(screen.getByRole("region", { name: "Gelenke zuordnen" }));
    AUFGABEN.forEach((a, i) => {
      expect(aufgabe.getByText(a.wo)).toBeTruthy();
      fireEvent.click(aufgabe.getByRole("button", { name: art(i ? a.art : "ei").name }));
      expect(aufgabe.getByRole("status").textContent).toContain(a.grund);
      if (i < AUFGABEN.length - 1) fireEvent.click(aufgabe.getByRole("button", { name: "Weiter" }));
    });
    expect(aufgabe.getByText("Du hast 7 von 8 richtig zugeordnet.")).toBeTruthy();
    fireEvent.click(aufgabe.getByRole("button", { name: "Nochmal" }));
    expect(aufgabe.getByText("1 von 8")).toBeTruthy();
  });
});
