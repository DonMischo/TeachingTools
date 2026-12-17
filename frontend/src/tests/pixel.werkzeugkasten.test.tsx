import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GRUPPEN, WERKZEUGE, Werkzeugkasten, type Malhilfen, type Werkzeug } from "@/components/pixel/Werkzeugkasten";

const lage = { schwebend: false, x: 10, y: 10 };
const hilfen: Malhilfen = { spiegelX: false, spiegelY: false, dither: false };

function kasten(over: Partial<Parameters<typeof Werkzeugkasten>[0]> = {}) {
  const p = { wz: "stift" as Werkzeug, setWz: vi.fn(), standard: "hand" as Werkzeug, setStandard: vi.fn(), hilfen, setHilfen: vi.fn(), lage, setLage: vi.fn(), farben: null, ...over };
  return { ...render(<Werkzeugkasten {...p} />), p };
}

describe("Werkzeugkasten", () => {
  it("jedes Werkzeug steht in genau einer Gruppe", () => {
    const alle = GRUPPEN.flatMap(g => g.werkzeuge);
    expect([...alle].sort()).toEqual(WERKZEUGE.map(w => w.id).sort());
  });

  it("Rechtsklick öffnet die Gruppe, ein Eintrag wählt das Werkzeug", () => {
    const { p } = kasten({ wz: "auswahl" });
    fireEvent.contextMenu(screen.getByRole("button", { name: "Auswahl" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Zauberstab/ }));
    expect(p.setWz).toHaveBeenCalledWith("zauberstab");
  });

  it("der Gruppenknopf bleibt beim ersten Werkzeug, das Dreieck öffnet die anderen", () => {
    kasten({ wz: "ellipse" });
    // fester Knopf: zeigt und wählt immer »Linie«, auch wenn die Ellipse aktiv ist
    expect(screen.getByRole("button", { name: /^Linie/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Formen: weitere Werkzeuge" }));
    const punkte = screen.getAllByRole("menuitemradio");
    expect(punkte.map(b => b.textContent)).toEqual(["LinieL", "RechteckR", "EllipseO", "Formen (Stern, Vieleck, Herz …)P", "3D-Körper (Würfel, Kugel …)K"]);
    expect(punkte.every(b => b.querySelector("svg"))).toBe(true);
    expect(punkte.map(b => b.getAttribute("aria-checked"))).toEqual(["false", "false", "true", "false", "false"]);
  });

  it("Malhilfen schalten Symmetrie und Dither", () => {
    const { p } = kasten();
    fireEvent.click(screen.getByRole("button", { name: /Dither/ }));
    expect(p.setHilfen).toHaveBeenCalledWith({ ...hilfen, dither: true });
  });

  it("lässt sich lösen und wieder andocken", () => {
    const { p, unmount } = kasten();
    fireEvent.click(screen.getByTitle(/schwebendes Fenster/));
    expect(p.setLage).toHaveBeenCalledWith({ ...lage, schwebend: true });
    unmount();
    const b = kasten({ lage: { ...lage, schwebend: true } });
    fireEvent.click(screen.getByTitle(/andocken/));
    expect(b.p.setLage).toHaveBeenCalledWith({ ...lage, schwebend: false });
  });
  it("Strg+Klick macht ein Werkzeug zum Standard für Esc", () => {
    const { p } = kasten();
    fireEvent.click(screen.getByRole("button", { name: "Füllen" }), { ctrlKey: true });
    expect(p.setStandard).toHaveBeenCalledWith("fuellen");
    expect(p.setWz).toHaveBeenCalledWith("fuellen");
    fireEvent.click(screen.getByRole("button", { name: "Radierer" }));
    expect(p.setStandard).toHaveBeenCalledTimes(1);
  });
});
