import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MusterEditor } from "@/components/pixel/MusterEditor";

describe("Muster-Editor", () => {
  it("Klick schaltet leer → a → b, Speichern liefert das Muster", () => {
    const speichern = vi.fn();
    render(<MusterEditor start={null} farbeA="#000000" farbeB="#ffffff" speichern={speichern} schliessen={() => {}} />);
    fireEvent.change(screen.getByLabelText("Breite"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Höhe"), { target: { value: "1" } });
    const feld = screen.getByRole("button", { name: /Feld 2, 1/ });
    fireEvent.pointerDown(feld); fireEvent.pointerUp(feld);
    fireEvent.pointerDown(feld); fireEvent.pointerUp(feld);
    fireEvent.pointerDown(screen.getByRole("button", { name: /Feld 1, 1/ }));
    fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(speichern.mock.calls[0][0].zeilen).toEqual(["ab"]);
  });
});
