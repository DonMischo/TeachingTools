/**
 * Pins, Karte und Zeitleiste: was man auf dem Bildschirm sieht, wenn eine Kette läuft.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { EreignisKarte, Pins, Zeitleiste } from "@/components/physik/baukasten/Ereignisse";
import type { LaborEreignis } from "@/lib/physik/kern/ereignis";

const stoss: LaborEreignis = {
  nr: 1, t: 0.5, art: "stoss", ort: { x: 0, y: 1 }, von: "k", nach: "b", titel: "Kugel trifft Brett",
  werte: [{ name: "Aufprallgeschwindigkeit", wert: 3.1, einheit: "m/s" }],
  rechnung: { formel: "E = ½·m·v²", eingesetzt: "½ · 0,200 kg · (3,10 m/s)²", ergebnis: "0,961 J" },
};
const strom: LaborEreignis = {
  nr: 2, t: 1.2, art: "strom", ort: { x: 0.4, y: 1 }, von: "l", titel: "Strom fließt durch Lampe",
  werte: [], rechnung: { formel: "P = U·I", eingesetzt: "12,0 V · 3,00 A", ergebnis: "36,0 W" },
};
const blick = { mitte: { x: 0, y: 1 }, skala: 300, breite: 800, hoehe: 500 };

describe("Pins", () => {
  it("setzt je Ereignis einen Knopf an die Stelle und meldet den Klick", () => {
    const waehle = vi.fn();
    const { getByRole } = render(<Pins ereignisse={[stoss, strom]} blick={blick} jetzt={2} gewaehlt={null} onWaehle={waehle} />);
    const pin = getByRole("button", { name: /Stoß: Kugel trifft Brett, bei 0,500 s/ });
    // Weltpunkt (0 | 1) liegt in der Mitte des Bildes; der Pin sitzt darüber.
    expect(pin.style.left).toBe("400px");
    fireEvent.click(pin);
    expect(waehle).toHaveBeenCalledWith(1);
  });

  it("zeigt Pins außerhalb des Bildes nicht", () => {
    const weit = { ...stoss, nr: 3, ort: { x: 50, y: 1 } };
    const { queryByRole } = render(<Pins ereignisse={[weit]} blick={blick} jetzt={0} gewaehlt={null} onWaehle={() => {}} />);
    expect(queryByRole("button")).toBeNull();
  });

  it("markiert den gewählten", () => {
    const { getByRole } = render(<Pins ereignisse={[stoss]} blick={blick} jetzt={9} gewaehlt={1} onWaehle={() => {}} />);
    expect(getByRole("button", { name: /Stoß/ }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Karte", () => {
  it("zeigt Werte und die Rechnung mit eingesetzten Zahlen", () => {
    const { getByText } = render(<EreignisKarte ereignis={stoss} spulbar onSpule={() => {}} onZu={() => {}} />);
    expect(getByText("Kugel trifft Brett")).toBeTruthy();
    expect(getByText("E = ½·m·v²")).toBeTruthy();
    expect(getByText(/½ · 0,200 kg/)).toBeTruthy();
    expect(getByText(/= 0,961 J/)).toBeTruthy();
    expect(getByText(/Aufprallgeschwindigkeit/)).toBeTruthy();
  });

  it("spult zurück, solange das geht", () => {
    const spule = vi.fn();
    const { getByRole, rerender } = render(<EreignisKarte ereignis={stoss} spulbar onSpule={spule} onZu={() => {}} />);
    fireEvent.click(getByRole("button", { name: /zurückspulen/ }));
    expect(spule).toHaveBeenCalledTimes(1);
    rerender(<EreignisKarte ereignis={stoss} spulbar={false} onSpule={spule} onZu={() => {}} />);
    expect((getByRole("button", { name: /zurückspulen/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Zeitleiste", () => {
  it("stellt die Ereignisse nebeneinander und springt zur gewählten Zeit", () => {
    const waehle = vi.fn(), springe = vi.fn();
    const { getByRole, getByLabelText } = render(
      <Zeitleiste ereignisse={[stoss, strom]} jetzt={2} gewaehlt={null} spulbar onWaehle={waehle} onSpringe={springe} />,
    );
    fireEvent.click(getByRole("button", { name: /Strom fließt durch Lampe/ }));
    expect(waehle).toHaveBeenCalledWith(2);
    fireEvent.change(getByLabelText("Zurückspulen auf Zeit"), { target: { value: "1" } });
    expect(springe).toHaveBeenCalledWith(1);
  });

  it("sagt, wenn nicht mehr gespult werden kann", () => {
    const { getByText, queryByLabelText } = render(
      <Zeitleiste ereignisse={[]} jetzt={1} gewaehlt={null} spulbar={false} onWaehle={() => {}} onSpringe={() => {}} />,
    );
    expect(getByText(/Spulen geht nicht mehr/)).toBeTruthy();
    expect(queryByLabelText("Zurückspulen auf Zeit")).toBeNull();
  });
});
