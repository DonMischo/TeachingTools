/** Abakus: Kugeln schieben (Lage) und Bedienung per Tastatur. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Abakus, { lageInReihe } from "@/components/simulationen/Abakus";

vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: vi.fn() }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));

afterEach(() => { localStorage.clear(); });

describe("lageInReihe", () => {
  const ruhe = lageInReihe(3, null);

  it("Ruhelage: links ab 0, rechts um den freien Weg versetzt", () => {
    expect(ruhe).toEqual([0, 30, 60, 390, 420, 450, 480, 510, 540, 570]);
  });

  it("nach links schieben nimmt die Kugeln davor mit", () => {
    expect(lageInReihe(3, { i: 5, x: 200 })).toEqual([0, 30, 60, 140, 170, 200, 480, 510, 540, 570]);
  });

  it("nach rechts ziehen nimmt die Kugeln danach mit", () => {
    expect(lageInReihe(3, { i: 1, x: 300 })).toEqual([0, 300, 330, 390, 420, 450, 480, 510, 540, 570]);
  });
});

describe("Abakus bedienen", () => {
  const reihe = () => screen.getByRole("slider", { name: "Reihe 10" });
  const wert = () => reihe().getAttribute("aria-valuenow");

  it("Pfeiltasten, Home und End verschieben Kugeln", () => {
    render(<Abakus />);
    fireEvent.keyDown(reihe(), { key: "ArrowLeft" });
    fireEvent.keyDown(reihe(), { key: "ArrowUp" });
    expect(wert()).toBe("2");
    expect(reihe().getAttribute("aria-valuetext")).toBe("2 Kugeln links, Wert 2");
    fireEvent.keyDown(reihe(), { key: "ArrowRight" });
    expect(wert()).toBe("1");
    fireEvent.keyDown(reihe(), { key: "End" });
    expect(wert()).toBe("10");
    fireEvent.keyDown(reihe(), { key: "Home" });
    fireEvent.keyDown(reihe(), { key: "ArrowDown" });
    expect(wert()).toBe("0");
  });

  it("Schieben legt die Kugel um, der Klick danach zählt nicht", () => {
    render(<Abakus />);
    const kugel = screen.getByLabelText("Reihe 10, Kugel 3");
    // jsdom kennt kein PointerEvent, deshalb MouseEvent mit Zeiger-Namen (sonst fehlt clientX).
    const zeiger = (art: string, clientX: number) => fireEvent(kugel, new MouseEvent(art, { bubbles: true, clientX }));
    zeiger("pointerdown", 500);
    zeiger("pointermove", 300);
    zeiger("pointerup", 300);
    expect(wert()).toBe("3");
    fireEvent.click(kugel);
    expect(wert()).toBe("3");
  });

  it("Klicken geht weiterhin", () => {
    render(<Abakus />);
    fireEvent.click(screen.getByLabelText("Reihe 10, Kugel 3"));
    expect(wert()).toBe("3");
  });
});
