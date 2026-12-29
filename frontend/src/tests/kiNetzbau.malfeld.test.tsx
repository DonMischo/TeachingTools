/** Das Malfeld von »Dein Netz«: Ein Strich malt immer, ein Tipp auf ein volles Kästchen radiert. */
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Malfeld } from "@/components/ki/netzbau/Malfeld";
import type { Bild } from "@/lib/ki/knn";

let bild: Bild = [];
function Probe() {
  const [b, setB] = useState<Bild>(Array(100).fill(0));
  bild = b;
  return <Malfeld bild={b} onBild={setB} />;
}

it("setzt einen Strich auf vollem Kästchen fort und radiert nur beim Antippen", () => {
  render(<Probe />);
  const feld = screen.getByRole("application");
  feld.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
  const an = (x: number, y: number) => ({ clientX: x * 10 + 5, clientY: y * 10 + 5 });
  const strich = (von: [number, number], bis: [number, number]) => {
    fireEvent.pointerDown(feld, an(...von));
    fireEvent.pointerMove(feld, an(...bis));
    fireEvent.pointerUp(feld);
  };
  const voll = () => bild.flatMap((v, i) => (v ? [i] : []));

  strich([1, 0], [4, 0]);
  expect(voll()).toEqual([1, 2, 3, 4]); // auch ohne Zwischenmeldungen lückenlos
  strich([4, 0], [6, 0]);
  expect(voll()).toEqual([1, 2, 3, 4, 5, 6]);
  fireEvent.pointerDown(feld, an(3, 0));
  fireEvent.pointerUp(feld);
  expect(voll()).toEqual([1, 2, 4, 5, 6]);
});
