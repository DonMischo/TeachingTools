import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Sammlung } from "@/components/ruhesafari/Sammlung";
import { STILE } from "@/components/ruhesafari/stile";
import { SAVANNE } from "@/lib/ruhesafari/szenen/savanne";

const stil = Object.values(STILE)[0];
const gesehen = { [SAVANNE.tiere[0].id]: 1, [SAVANNE.tiere[1].id]: 2 };

describe("Ruhe-Safari: Sammlung in der Szene", () => {
  it("zugeklappt nur ein Symbol mit Zähler, Klick klappt auf", () => {
    const um = vi.fn();
    render(<Sammlung szene={SAVANNE} gesehen={gesehen} stil={stil} offen={false} onUmschalten={um} onBuch={() => {}} />);
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /2 von 10 gesehen/ }));
    expect(um).toHaveBeenCalled();
  });

  it("aufgeklappt die ganze Liste der Szene, Tierbuch und Zuklappen", () => {
    const buch = vi.fn();
    const um = vi.fn();
    render(<Sammlung szene={SAVANNE} gesehen={gesehen} stil={stil} offen onUmschalten={um} onBuch={buch} />);
    expect(screen.getByRole("list", { name: "Tiersammlung" }).querySelectorAll("li")).toHaveLength(SAVANNE.tiere.length);
    fireEvent.click(screen.getByTitle("Tierbuch öffnen"));
    fireEvent.click(screen.getByTitle("Tiersammlung zuklappen"));
    expect(buch).toHaveBeenCalled();
    expect(um).toHaveBeenCalled();
  });
});
