/** Größen & Einheiten melden geöffnete Größen und Umrechnungen an die Sitzung (nur Erkunden). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Groessen from "@/components/groessen/Groessen";
import { groessenAnsicht } from "@/lib/groessen/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Größen in der Sitzung", () => {
  it("protokolliert die Größe und eine Umrechnung", () => {
    vi.useFakeTimers();
    render(<Groessen />);
    fireEvent.click(screen.getByRole("button", { name: /^\S+ Fläche$/ }));
    fireEvent.change(screen.getByLabelText("Zahl"), { target: { value: "2,5" } });
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(daten.log[0].text).toEqual(expect.stringMatching(/^Größe angesehen: .* Fläche$/));
    expect(daten.log.at(-1).text).toMatch(/^Umgerechnet: 2,5 \S+$/);
    expect(aktuell).toBe("🔁 Umrechnen");
    const a = groessenAnsicht();
    expect(a.spalten[1].wert(daten)).toBe(1);
    expect(a.geschafft!(daten, "flaeche")).toBe(true);
  });
});
