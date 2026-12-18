import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Aufgaben } from "@/components/physik/baukasten/Aufgaben";
import { AUFGABEN, pruefe } from "@/lib/physik/aufgaben";

const basis = { beschaeftigt: false, onWaehle: () => {}, onAlle: () => {}, onPruefe: () => {}, onZu: () => {} };

describe("Aufgaben-Panel", () => {
  it("listet alle Aufgaben mit ihren Sternen und wählt eine aus", () => {
    const onWaehle = vi.fn();
    render(<Aufgaben {...basis} aktiv={null} sterne={{ "licht-an": 2 }} pruefung={null} onWaehle={onWaehle} />);
    expect(screen.getByText(/Licht an/)).toBeTruthy();
    expect(screen.getByLabelText("2 von 3 Sternen")).toBeTruthy();
    fireEvent.click(screen.getByText(/Läute die Glocke/));
    expect(onWaehle).toHaveBeenCalledWith(AUFGABEN.find(a => a.id === "glocke-laeuten"));
  });

  it("zeigt Auftrag und Checkliste, und Prüfen löst aus", () => {
    const a = AUFGABEN[0];
    const p = pruefe(a, a.loesung());
    const onPruefe = vi.fn();
    render(<Aufgaben {...basis} aktiv={a} sterne={{}} pruefung={p} onPruefe={onPruefe} />);
    expect(screen.getByText(/Der Tisch ist leer/)).toBeTruthy();
    expect(screen.getByText("Drei Sterne — stark!")).toBeTruthy();
    expect(screen.getAllByLabelText("erfüllt").length).toBe(p.punkte.length);
    fireEvent.click(screen.getByText(/Prüfen/));
    expect(onPruefe).toHaveBeenCalled();
  });
});
