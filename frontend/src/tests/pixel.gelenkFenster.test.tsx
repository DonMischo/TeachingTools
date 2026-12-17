import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GelenkFenster } from "@/components/pixel/GelenkFenster";
import { neuesProjekt } from "@/lib/pixel/dokument";

function fenster() {
  const p = neuesProjekt(24, 24);
  const id = p.ebenen[0].id, z = p.zellen[id][0];
  for (let y = 6; y < 20; y++) for (let x = 6; x < 18; x++) z[y * 24 + x] = 1;
  return render(<GelenkFenster p={p} ebene={id} bild={0} schliessen={vi.fn()} erzeugen={vi.fn()} />);
}
const bauplan = () => screen.getByLabelText("Bauplan") as HTMLSelectElement;

describe("GelenkFenster", () => {
  it("der Wechsel zwischen Zweibeiner und Vierbeiner stürzt nicht ab", () => {
    fenster();
    fireEvent.change(bauplan(), { target: { value: "vierbein" } });
    expect(bauplan().value).toBe("vierbein");
    expect(screen.getByRole("button", { name: /Galopp/ })).toBeTruthy();
    fireEvent.change(bauplan(), { target: { value: "zweibein" } });
    expect(bauplan().value).toBe("zweibein");
    expect(screen.queryByRole("button", { name: /Galopp/ })).toBeNull();
  });

  it("mit gewählter Vierbeiner-Bewegung zurück zum Zweibeiner und wieder vor", () => {
    fenster();
    fireEvent.change(bauplan(), { target: { value: "vierbein" } });
    fireEvent.click(screen.getByRole("button", { name: /Grasen/ }));
    fireEvent.change(bauplan(), { target: { value: "zweibein" } });
    fireEvent.change(bauplan(), { target: { value: "vierbein" } });
    expect(bauplan().value).toBe("vierbein");
  });
});
