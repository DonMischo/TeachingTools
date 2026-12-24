/** Blatt »Röntgen-Detektiv«: Hinweis, Lösung, Blickfrage, Ende mit einer Meldung. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Roentgen from "@/components/anatomie/skelett/Roentgen";
import { fall } from "@/lib/anatomie/roentgen/faelle";
import { beginne } from "@/lib/anatomie/roentgen/runde";

const geloest = vi.fn();
vi.mock("@/hooks/useSimStand", () => ({ useSimMelden: () => ({ geloest, gespielt: vi.fn(), erkundet: vi.fn() }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

function zufall() {
  let saat = 5;
  return () => (saat = (saat * 16807) % 2147483647) / 2147483647;
}
beforeEach(() => { geloest.mockClear(); vi.spyOn(Math, "random").mockImplementation(zufall()); });
afterEach(() => { cleanup(); vi.mocked(Math.random).mockRestore(); });

const knopf = (name: string) => screen.getByRole("button", { name });
const wort = (id: string) => fall(id).name.alltag;
const BLICK = { vorn: "von vorn", seite: "von der Seite", oben: "von oben" };

describe("Röntgen-Detektiv", () => {
  it("Hinweis zum gewählten falschen Teil, nach dem zweiten Fehler die Lösung", async () => {
    const a = beginne(6, zufall()).aufgaben[0];
    const falsch = a.wahl.filter(id => id !== a.fall);
    render(<Roentgen />);
    expect((await screen.findByRole("img")).getAttribute("aria-label")).toMatch(/etwa \d+ cm hoch/);
    fireEvent.click(knopf(wort(falsch[0])));
    expect(screen.getByRole("status").textContent).toContain(fall(falsch[0]).merkmal);
    expect((knopf(`✗ ${wort(falsch[0])}`) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(knopf(wort(falsch[1])));
    expect(screen.getByText(fall(a.fall).merkmal)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "von oben" })).toBeNull();
    expect(await screen.findByRole("img", { name: /pink umrandet/ })).toBeTruthy();
    expect(document.activeElement).toBe(knopf("Weiter"));
  });

  it("fragt die Blickrichtung nur bei mehreren Bildern und meldet am Ende einmal", () => {
    const { aufgaben } = beginne(6, zufall());
    render(<Roentgen />);
    let max = 0;
    for (const a of aufgaben) {
      fireEvent.click(knopf(wort(a.fall)));
      const mehr = fall(a.fall).blicke.length > 1;
      max += mehr ? 2 : 1;
      expect(!!screen.queryByRole("button", { name: "von oben" })).toBe(mehr);
      if (mehr) fireEvent.click(knopf(BLICK[a.blick]));
      expect(geloest).not.toHaveBeenCalled();
      fireEvent.click(knopf("Weiter"));
    }
    expect(screen.getByRole("heading", { name: `${max} von ${max} Punkten` })).toBeTruthy();
    expect(geloest).toHaveBeenCalledTimes(1);
    expect(geloest).toHaveBeenCalledWith("roentgen", true, `Röntgen-Detektiv: ${max} von ${max} Punkten`);
    fireEvent.click(knopf(`✓ ${wort(aufgaben[0].fall)}`));
    expect(screen.getByText(fall(aufgaben[0].fall).merkmal)).toBeTruthy();
    fireEvent.click(knopf("Neue Runde"));
    expect(screen.getByRole("heading", { name: "Was hängt hier?" })).toBeTruthy();
    expect(geloest).toHaveBeenCalledTimes(1);
  });
});
