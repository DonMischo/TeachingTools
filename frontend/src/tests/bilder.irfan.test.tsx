/** IrfanView-Trainer: vollständige Menüs mit roten Dreiecken, Ausschneiden/Einfügen, Auto-Korrektur. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { neuesRaster } from "@/lib/bilder/raster";

vi.mock("@/components/bilder/bildLaden", async orig => ({
  ...(await orig<typeof import("@/components/bilder/bildLaden")>()),
  useBild: () => neuesRaster(64, 64, [120, 90, 60]),
  browserDatei: async () => null,
  RasterBild: (p: { onMouseDown?: unknown; onMouseMove?: unknown; onMouseUp?: unknown; onClick?: unknown }) =>
    <div data-testid="bild" onMouseDown={p.onMouseDown as never} onMouseMove={p.onMouseMove as never} onMouseUp={p.onMouseUp as never} onClick={p.onClick as never} />,
}));

import IrfanTrainer from "@/components/bilder/IrfanTrainer";

afterEach(cleanup);

const menue = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("IrfanView-Trainer", () => {
  it("zeigt volle Menüs, Wichtiges mit rotem Dreieck, Nicht-Nachgebautes meldet sich", () => {
    render(<IrfanTrainer />);
    menue("Bild");
    const auto = screen.getByRole("menuitem", { name: /Auto-Korrektur/ });
    expect(auto.textContent).toContain("▶");
    expect(screen.getByRole("menuitem", { name: /Farbe ersetzen/ })).toBeTruthy();
    const effekte = screen.getByRole("menuitem", { name: /Effekte/ });
    expect(effekte.textContent).not.toContain("▶");
    fireEvent.click(effekte);
    expect(screen.getByText(/im Nachbau nicht/)).toBeTruthy();
  });

  it("Auto-Korrektur per Umschalt+U erfüllt den Auftrag", () => {
    render(<IrfanTrainer />);
    fireEvent.keyDown(screen.getByLabelText(/IrfanView-Nachbau/), { key: "U", shiftKey: true });
    expect(screen.getByText(/✅ Lass IrfanView die Farben/)).toBeTruthy();
  });

  it("Markierung erstellen 200 × 200, ausschneiden, einfügen", async () => {
    render(<IrfanTrainer />);
    menue("Bearbeiten");
    expect((screen.getByRole("menuitem", { name: /Ausschneiden - Markierung/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("menuitem", { name: /Markierung erstellen/ }));
    fireEvent.change(screen.getByLabelText(/Breite/), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText(/Höhe/), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.getByText(/Markierung: 0, 0; 20 x 20/)).toBeTruthy();
    const fenster = screen.getByLabelText(/IrfanView-Nachbau/);
    fireEvent.keyDown(fenster, { key: "x", ctrlKey: true });
    expect(screen.getByText(/✅ Markiere ein Stück und schneide/)).toBeTruthy();
    // ohne Markierung ersetzt Einfügen das ganze Bild — mit neuer Markierung kommt es an deren Ecke
    menue("Bearbeiten");
    fireEvent.click(screen.getByRole("menuitem", { name: /Markierung erstellen/ }));
    fireEvent.change(screen.getByLabelText(/Links/), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await act(async () => { fireEvent.keyDown(fenster, { key: "v", ctrlKey: true }); });
    expect(screen.getByText(/✅ Kopiere ein Stück/)).toBeTruthy();
  });
});
