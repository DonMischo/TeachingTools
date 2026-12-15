import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Karteikarten from "@/components/karteikarten/Karteikarten";

describe("Karteikarten-Builder: Oberfläche", () => {
  it("zeigt das Beispiel, die Vorschau und prüft JSON", async () => {
    localStorage.clear();
    render(<Karteikarten />);
    await waitFor(() => expect(screen.getAllByLabelText("Thema").length).toBe(6));
    expect(screen.getByText(/6 Karten · 1 A4-Seite/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /Vorschau/ }));
    expect(screen.getAllByText("Schildvulkan").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("tab", { name: /JSON/ }));
    fireEvent.change(screen.getByLabelText("JSON"), { target: { value: '{"titel":"X","karten":[{"thema":"","fakten":[]}]}' } });
    fireEvent.click(screen.getByText(/Übernehmen/));
    expect((await screen.findByRole("alert")).textContent).toContain("Karte 1: 'thema' fehlt");

    fireEvent.change(screen.getByLabelText("JSON"), { target: { value: '{"titel":"Neu","karten":[{"thema":"A","fakten":["x"]}]}' } });
    fireEvent.click(screen.getByText(/Übernehmen/));
    await waitFor(() => expect(screen.getAllByLabelText("Thema").length).toBe(1));
    expect(JSON.parse(localStorage.getItem("tt-karteikarten-satz")!).titel).toBe("Neu");
  });
});
