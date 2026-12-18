/**
 * Das Energiebuch: die Zahlen stammen aus der Welt, das Diagramm zeigt sie nur.
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Energiebuch, energieKnoten } from "@/components/physik/baukasten/Energiebuch";
import { klingeln } from "@/components/physik/baukasten/klang";
import type { Bilanz } from "@/lib/physik/kern/welt";

const bilanz: Bilanz = { quelle: 1000, verbraucht: 960, licht: 864, aufgenommen: 400, waerme: 700, innen: 40 };

describe("Energiebuch", () => {
  it("teilt die Energie auf, ohne etwas zu verlieren", () => {
    const k = Object.fromEntries(energieKnoten(bilanz).map(n => [n.id, n.wert]));
    expect(k.innen + k.elektrisch).toBeCloseTo(k.quelle, 6);
    expect(k.geraet + k.licht).toBeCloseTo(k.elektrisch, 6);
    expect(k.aufgenommen + k.verloren).toBeCloseTo(k.licht, 6);
  });

  it("zeigt die Wirkungsgrade je Stufe und den Auslöser im Vergleich", () => {
    const { getByText } = render(<Energiebuch bilanz={bilanz} ausloeser={0.5} />);
    expect(getByText("96,0 %")).toBeTruthy();
    expect(getByText("90,0 %")).toBeTruthy();
    expect(getByText(/2000-Fache/)).toBeTruthy();
  });

  it("rechnet bei leerer Bilanz nicht durch null", () => {
    const leer: Bilanz = { quelle: 0, verbraucht: 0, licht: 0, aufgenommen: 0, waerme: 0, innen: 0 };
    const { container } = render(<Energiebuch bilanz={leer} />);
    expect(container.textContent).not.toMatch(/NaN|Infinity/);
  });

  it("bleibt ohne Audio still, statt zu werfen", () => {
    expect(() => klingeln(880)).not.toThrow();
  });
});
