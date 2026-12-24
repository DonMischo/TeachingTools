/** Das Blatt »Zahn«: drei Stufen, Tag belegen, Aufgabe, Loch. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Zahn from "@/components/anatomie/organe/Zahn";
import { FRAGEN } from "@/lib/anatomie/zahn/fragen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const knopf = (name: string) => screen.getByRole("button", { name });
const lege = (zeit: number) => {
  fireEvent.change(screen.getByRole("combobox", { name: "Uhr" }), { target: { value: String(zeit) } });
  fireEvent.click(knopf("dazulegen"));
};

describe("Zahn", () => {
  it("Aufbau: Backenzahn und Schneidezahn", () => {
    render(<Zahn />);
    expect(screen.getByRole("img", { name: "Backenzahn im Längsschnitt" })).toBeTruthy();
    fireEvent.click(knopf("Schneidezahn"));
    expect(screen.getByRole("img", { name: "Schneidezahn im Längsschnitt" })).toBeTruthy();
  });

  it("die Aufgabe prüft die Verteilung der drei Bonbons", () => {
    render(<Zahn />);
    fireEvent.click(knopf("2 Zucker und Säure"));
    fireEvent.click(knopf("Prüfen"));
    expect(screen.getByText(/genau 3 Bonbons/)).toBeTruthy();
    for (const t of [600, 900, 1020]) lege(t);
    fireEvent.click(knopf("Prüfen"));
    expect(screen.getByText(/Noch nicht/)).toBeTruthy();
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getAllByRole("button", { name: /entfernen/ })[0]);
    for (let i = 0; i < 3; i++) lege(780);
    fireEvent.click(knopf("Prüfen"));
    expect(screen.getByText(/Gelöst/)).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Der Tag" })).getAllByRole("listitem")).toHaveLength(6);
  });

  it("die Uhr lässt sich schrittweise stellen", () => {
    render(<Zahn />);
    fireEvent.click(knopf("2 Zucker und Säure"));
    const regler = screen.getByRole("slider", { name: "Uhrzeit" });
    fireEvent.click(knopf("⏭ 15 Minuten"));
    expect(regler.getAttribute("aria-valuetext")).toBe("6:15 Uhr");
    fireEvent.change(regler, { target: { value: "430" } });
    expect(screen.getByText(/Säureangriff/)).toBeTruthy();
  });

  it("Loch: Regler durch die Stufen und Füllung", () => {
    render(<Zahn />);
    fireEvent.click(knopf("3 Ein Loch entsteht"));
    fireEvent.change(screen.getByRole("slider"), { target: { value: "1" } });
    expect(screen.getByRole("img", { name: "Backenzahn: weißer Fleck" })).toBeTruthy();
    fireEvent.click(knopf("🦷 Füllung zeigen"));
    expect(screen.getByRole("img", { name: "Backenzahn: mit Füllung" })).toBeTruthy();
  });

  it("falsche Antworten geben einen Hinweis", () => {
    render(<Zahn />);
    fireEvent.click(knopf(FRAGEN[0].antworten[0]));
    expect(screen.getByText(/Noch nicht/)).toBeTruthy();
  });
});
