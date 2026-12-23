/** Streich-Geste im Pixelgitter: Zeiger (Maus, Finger) und Tastatur. */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Gitter } from "@/components/bilder/Codieren";
import { VORSCHRIFT_1 } from "@/lib/bilder/codieren";

const aufbau = () => {
  const malen = vi.fn();
  render(<Gitter pixel={new Array(64).fill(0)} v={VORSCHRIFT_1} malen={malen} />);
  const knopf = (n: number) => screen.getByRole("button", { name: new RegExp(`^Pixel ${n}:`) });
  return { malen, knopf };
};

describe("Gitter", () => {
  it("malt beim Drücken und beim Darüberfahren, bis losgelassen wird", () => {
    const { malen, knopf } = aufbau();
    fireEvent.pointerEnter(knopf(3));
    expect(malen).not.toHaveBeenCalled();
    fireEvent.pointerDown(knopf(1));
    fireEvent.pointerEnter(knopf(2));
    fireEvent.pointerUp(window);
    fireEvent.pointerEnter(knopf(3));
    expect(malen.mock.calls).toEqual([[0], [1]]);
  });

  it("malt per Tastatur, aber bei Mausklick nicht doppelt", () => {
    const { malen, knopf } = aufbau();
    fireEvent.click(knopf(1), { detail: 0 });
    expect(malen.mock.calls).toEqual([[0]]);
    fireEvent.pointerDown(knopf(2));
    fireEvent.click(knopf(2), { detail: 1 });
    expect(malen.mock.calls).toEqual([[0], [1]]);
  });
});
