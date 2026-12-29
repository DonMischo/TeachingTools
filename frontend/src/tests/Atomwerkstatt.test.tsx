/**
 * Die eigene Simulation »Atommodelle«: alle fünf Reiter lassen sich öffnen.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Atomwerkstatt from "@/components/atome/Atomwerkstatt";

describe("Atomwerkstatt", { timeout: 40_000 }, () => {
  it("zeigt die fünf Reiter mit ihrem Inhalt", () => {
    render(<Atomwerkstatt />);
    // Start: Atommodelle mit Bor und kleinem Raster.
    expect(screen.getByText(/Bor — /)).toBeTruthy();
    fireEvent.click(screen.getByTitle("26 Eisen"));
    expect(screen.getByText(/Eisen — /)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Verbindungen/ }));
    expect(screen.getByText(/Valenzstrichformel/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Lewis-Labor/ }));
    expect(screen.getByLabelText(/Lewis-Labor/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "CH₄" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Kräfte zwischen Molekülen/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Teilchenmodell/ }));
    expect(screen.getByLabelText("Temperatur")).toBeTruthy();
    expect(screen.getByText(/Wasser ist bei 20 °C flüssig/)).toBeTruthy();
    // Jeder Reiter des Teilchenmodells rendert — auch im Augenblick des Wechsels.
    fireEvent.click(screen.getByRole("button", { name: /Trennen/ }));
    expect(screen.getByText(/Destillation — nach Siedetemperatur/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Diffusion & Osmose/ }));
    expect(screen.getByText(/Konzentrationsprofil/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Osmose \(Zuckerwasser\)/ }));
    expect(screen.getByText(/Pegel links/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Reaktion/ }));
    expect(screen.getByText("2 H₂ + O₂ → 2 H₂O")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Zusammenhalt/ }));
    expect(screen.getAllByText("Van-der-Waals-Kräfte").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Von nah ansehen/ }));
    expect(screen.getByRole("img", { name: /Zwei Moleküle Pentan/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Drei Kräfte/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Ethanol/ }));
    expect(screen.getByText(/C₂H₅OH · 26 Elektronen · Wasserstoffbrücke/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Gitter/ }));
    expect(screen.getByRole("img", { name: /Metallgitter Kupfer/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bronze" }));
    expect(screen.getByLabelText("Anteil Zinn")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "🧂 Salz in Wasser" }));
    expect(screen.getByText(/Trockenes Salz berührt beide Elektroden/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Wasser dazu/ }));
    expect(screen.getByRole("img", { name: /Kochsalz in Wasser/ })).toBeTruthy();
  });
});
